import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.models import (
    CostRecord,
    CloudAccount,
    CloudEvent,
    AnomalyRecord,
    ApprovalRequest,
    CloudResource,
    Recommendation,
    RemediationLog,
    SavingsRecord,
    OrganizationSettings,
    utcnow,
)
from app.schemas import (
    DashboardSummarySchema,
    DailySpendSchema,
    ServiceSpendSchema,
    RegionSpendSchema,
)
from app.ml.arima import ArimaForecaster

router = APIRouter(prefix="/costs", tags=["Cost Analytics & Metrics"])


def _apply_cost_filters(
    query,
    db: Session = None,
    account_id: Optional[str] = None,
    service: Optional[str] = None,
    region: Optional[str] = None,
    days: Optional[int] = None,
):
    if account_id and account_id != "ALL":
        query = query.filter(CostRecord.account_id == account_id)
    if service and service != "ALL":
        query = query.filter(CostRecord.service == service)
    if region and region != "ALL":
        query = query.filter(CostRecord.region == region)
    if days and days > 0:
        anchor_dt = utcnow()
        if db is not None:
            max_date_str = db.query(func.max(CostRecord.date)).scalar()
            if max_date_str:
                try:
                    anchor_dt = datetime.datetime.strptime(max_date_str[:10], "%Y-%m-%d")
                except ValueError:
                    pass
        cutoff = (anchor_dt - datetime.timedelta(days=days)).strftime("%Y-%m-%d")
        query = query.filter(CostRecord.date >= cutoff)
    return query


@router.get("/metrics/summary", response_model=DashboardSummarySchema)
def get_dashboard_summary(
    account_id: Optional[str] = Query(None),
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
):
    max_date_str = db.query(func.max(CostRecord.date)).scalar()
    anchor = utcnow()
    if max_date_str:
        try:
            anchor = datetime.datetime.strptime(max_date_str[:10], "%Y-%m-%d")
        except ValueError:
            pass
    cur_start = (anchor - datetime.timedelta(days=days)).strftime("%Y-%m-%d")
    prev_start = (anchor - datetime.timedelta(days=days * 2)).strftime("%Y-%m-%d")

    cur_q = db.query(func.sum(CostRecord.actual_cost)).filter(CostRecord.date >= cur_start)
    prev_q = db.query(func.sum(CostRecord.actual_cost)).filter(
        CostRecord.date >= prev_start, CostRecord.date < cur_start
    )
    if account_id and account_id != "ALL":
        cur_q = cur_q.filter(CostRecord.account_id == account_id)
        prev_q = prev_q.filter(CostRecord.account_id == account_id)

    total_spend = float(cur_q.scalar() or 0.0)
    prev_spend = float(prev_q.scalar() or 0.0)
    if total_spend == 0.0:
        total_spend = float(db.query(func.sum(CostRecord.actual_cost)).scalar() or 0.0)

    mom_pct = (
        round(((total_spend - prev_spend) / prev_spend) * 100.0, 1)
        if prev_spend > 0
        else 0.0
    )

    # Forecast month-end from daily ARIMA projection
    daily_rows = (
        _apply_cost_filters(
            db.query(CostRecord.date, func.sum(CostRecord.actual_cost)),
            db=db,
            account_id=account_id,
            days=days,
        )
        .group_by(CostRecord.date)
        .order_by(CostRecord.date.asc())
        .all()
    )
    if daily_rows:
        fcst = ArimaForecaster().forecast_and_detect([float(r[1]) for r in daily_rows], forecast_steps=7)
        avg_daily = sum(fcst["forecast_mean"]) / max(len(fcst["forecast_mean"]), 1)
        forecast_month_end = round(avg_daily * 30.0, 2)
    else:
        forecast_month_end = round(total_spend * 1.15, 2)

    potential_savings = float(
        db.query(func.sum(Recommendation.estimated_monthly_savings))
        .filter(Recommendation.status.in_(["PENDING_APPROVAL", "APPROVED"]))
        .scalar()
        or 0.0
    )
    verified_savings = float(db.query(func.sum(SavingsRecord.verified_monthly_savings)).scalar() or 0.0)

    res_q = db.query(CloudResource)
    anom_q = db.query(AnomalyRecord)
    if days < 365:
        anom_cutoff = utcnow() - datetime.timedelta(days=days)
        anom_q = anom_q.filter(AnomalyRecord.detected_at >= anom_cutoff)
    if account_id and account_id != "ALL":
        res_q = res_q.filter(CloudResource.account_id == account_id)
        anom_q = anom_q.filter(AnomalyRecord.account_id == account_id)

    active_res_count = res_q.count()
    anomalies_count = anom_q.count()
    critical_count = anom_q.filter(AnomalyRecord.severity == "CRITICAL").count()
    pending_appr = db.query(ApprovalRequest).filter(ApprovalRequest.status == "PENDING_APPROVAL").count()

    rem_total = db.query(RemediationLog).count()
    rem_ok = db.query(RemediationLog).filter(RemediationLog.status == "SUCCESS").count()
    success_rate = round((rem_ok / rem_total) * 100.0, 1) if rem_total > 0 else 100.0

    return DashboardSummarySchema(
        total_spend_current_month=round(total_spend, 2),
        previous_month_spend=round(prev_spend, 2),
        spend_month_over_month_change_pct=mom_pct,
        forecast_month_end_spend=forecast_month_end,
        potential_monthly_savings=round(potential_savings, 2),
        verified_savings_to_date=round(verified_savings, 2),
        active_resources_count=active_res_count,
        total_anomalies_count=anomalies_count,
        critical_anomalies_count=critical_count,
        pending_approvals_count=pending_appr,
        remediation_success_rate=success_rate,
        data_freshness="Updated from CostRecord ledger; AWS CE lags ~12-24h for live billing.",
    )


@router.get("/trends", response_model=List[DailySpendSchema])
def get_spend_trends(
    account_id: Optional[str] = Query(None),
    service: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    days: int = Query(30, ge=1, le=365),
    granularity: str = Query("DAILY"),
    db: Session = Depends(get_db),
):
    q = _apply_cost_filters(
        db.query(CostRecord.date, func.sum(CostRecord.actual_cost).label("total")),
        db=db,
        account_id=account_id,
        service=service,
        region=region,
        days=days,
    )
    records = q.group_by(CostRecord.date).order_by(CostRecord.date.asc()).all()
    if not records:
        return []

    if granularity.upper() == "MONTHLY":
        monthly_buckets: dict[str, float] = {}
        for d_str, total in records:
            ym = d_str[:7]
            monthly_buckets[ym] = monthly_buckets.get(ym, 0.0) + float(total)
        dates = sorted(monthly_buckets.keys())
        actuals = [monthly_buckets[d] for d in dates]
    else:
        dates = [r[0] for r in records]
        actuals = [float(r[1]) for r in records]

    arima_res = ArimaForecaster().forecast_and_detect(actuals, dates=dates)
    in_sample_expected = arima_res["in_sample_expected"]
    is_anomaly = arima_res["is_anomaly"]

    result = []
    for i in range(len(dates)):
        act = actuals[i]
        exp = in_sample_expected[i] if i < len(in_sample_expected) else act
        result.append(
            DailySpendSchema(
                date=dates[i],
                actual_cost=round(act, 2),
                expected_cost=round(exp, 2),
                lower_bound=round(exp * 0.85, 2),
                upper_bound=round(exp * 1.18, 2),
                is_anomaly=bool(is_anomaly[i] if i < len(is_anomaly) else False),
            )
        )
    return result


@router.get("/services", response_model=List[ServiceSpendSchema])
def get_service_spend(
    account_id: Optional[str] = Query(None),
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
):
    q = _apply_cost_filters(
        db.query(CostRecord.service, func.sum(CostRecord.actual_cost).label("total")),
        db=db,
        account_id=account_id,
        days=days,
    )
    totals = q.group_by(CostRecord.service).order_by(func.sum(CostRecord.actual_cost).desc()).all()
    if not totals:
        return []

    grand_total = sum(float(t[1]) for t in totals) or 1.0
    max_date_str = db.query(func.max(CostRecord.date)).scalar()
    anchor = utcnow()
    if max_date_str:
        try:
            anchor = datetime.datetime.strptime(max_date_str[:10], "%Y-%m-%d")
        except ValueError:
            pass
    mid_cut = (anchor - datetime.timedelta(days=days // 2)).strftime("%Y-%m-%d")

    out: List[ServiceSpendSchema] = []
    for svc_name, total_val in totals:
        res_count = db.query(CloudResource).filter(CloudResource.service == svc_name).count()
        recent_half = float(
            _apply_cost_filters(
                db.query(func.sum(CostRecord.actual_cost)).filter(CostRecord.service == svc_name, CostRecord.date >= mid_cut),
                account_id=account_id,
            ).scalar()
            or 0.0
        )
        prior_half = float(total_val) - recent_half
        trend_pct = round(((recent_half - prior_half) / prior_half) * 100.0, 1) if prior_half > 0 else 0.0
        out.append(
            ServiceSpendSchema(
                service=svc_name,
                cost=round(float(total_val), 2),
                percentage=round((float(total_val) / grand_total) * 100.0, 1),
                trend_percentage=trend_pct,
                resource_count=res_count,
            )
        )
    return out


@router.get("/regions", response_model=List[RegionSpendSchema])
def get_region_spend(
    account_id: Optional[str] = Query(None),
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
):
    q = _apply_cost_filters(
        db.query(CostRecord.region, func.sum(CostRecord.actual_cost).label("total")),
        db=db,
        account_id=account_id,
        days=days,
    )
    totals = q.group_by(CostRecord.region).order_by(func.sum(CostRecord.actual_cost).desc()).all()
    if not totals:
        return []

    grand_total = sum(float(t[1]) for t in totals) or 1.0
    return [
        RegionSpendSchema(
            region=r[0] or "us-east-1",
            cost=round(float(r[1]), 2),
            percentage=round((float(r[1]) / grand_total) * 100.0, 1),
        )
        for r in totals
    ]


@router.get("/forecast")
def get_cost_forecast(
    account_id: Optional[str] = Query(None),
    horizon_days: int = Query(14, ge=1, le=60),
    db: Session = Depends(get_db),
):
    q = _apply_cost_filters(
        db.query(CostRecord.date, func.sum(CostRecord.actual_cost)),
        db=db,
        account_id=account_id,
        days=60,
    )
    records = q.group_by(CostRecord.date).order_by(CostRecord.date.asc()).all()
    if not records:
        return {"horizon_days": horizon_days, "forecast": []}

    dates = [r[0] for r in records]
    actuals = [float(r[1]) for r in records]
    res = ArimaForecaster().forecast_and_detect(actuals, forecast_steps=horizon_days, dates=dates)

    last_dt = datetime.datetime.strptime(dates[-1], "%Y-%m-%d")
    forecast_series = []
    for idx in range(horizon_days):
        f_date = (last_dt + datetime.timedelta(days=idx + 1)).strftime("%Y-%m-%d")
        forecast_series.append(
            {
                "date": f_date,
                "predicted_cost": round(res["forecast_mean"][idx], 2),
                "lower_bound": round(res["forecast_lower"][idx], 2),
                "upper_bound": round(res["forecast_upper"][idx], 2),
            }
        )

    return {
        "model_used": res["model_used"],
        "horizon_days": horizon_days,
        "projected_period_total_usd": round(sum(res["forecast_mean"]), 2),
        "forecast": forecast_series,
    }


@router.get("/budgets")
def get_budget_comparison(
    account_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    settings_row = db.query(OrganizationSettings).first()
    monthly_budget = float(settings_row.monthly_budget_usd if settings_row else 45000.0)

    spend = float(
        _apply_cost_filters(
            db.query(func.sum(CostRecord.actual_cost)),
            db=db,
            account_id=account_id,
            days=30,
        ).scalar()
        or 0.0
    )
    utilization_pct = round((spend / monthly_budget) * 100.0, 1) if monthly_budget > 0 else 0.0

    return {
        "monthly_budget_usd": monthly_budget,
        "current_30d_spend_usd": round(spend, 2),
        "remaining_budget_usd": round(monthly_budget - spend, 2),
        "utilization_percentage": utilization_pct,
        "status": "OVER_BUDGET" if spend > monthly_budget else ("WARNING" if utilization_pct >= 85.0 else "ON_TRACK"),
    }


@router.get("/providers")
def get_provider_spend(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
):
    q = _apply_cost_filters(
        db.query(CloudAccount.provider, func.sum(CostRecord.actual_cost).label("total"))
        .join(CloudAccount, CostRecord.account_id == CloudAccount.id),
        db=db,
        days=days,
    )
    rows = q.group_by(CloudAccount.provider).order_by(func.sum(CostRecord.actual_cost).desc()).all()
    grand_total = sum(float(r[1] or 0.0) for r in rows) or 1.0
    out = []
    for prov, total in rows:
        t = float(total or 0.0)
        res_count = (
            db.query(CloudResource)
            .join(CloudAccount, CloudResource.account_id == CloudAccount.id)
            .filter(CloudAccount.provider == prov)
            .count()
        )
        out.append(
            {
                "provider": prov,
                "cost": round(t, 2),
                "percentage": round((t / grand_total) * 100.0, 1),
                "resource_count": res_count,
            }
        )
    return out


@router.get("/events")
def get_cloud_events(
    provider: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    q = (
        db.query(CloudEvent, CloudAccount.provider, CloudAccount.name)
        .join(CloudAccount, CloudEvent.account_id == CloudAccount.id)
    )
    if provider and provider != "ALL":
        q = q.filter(CloudAccount.provider == provider.upper())
    rows = q.order_by(CloudEvent.event_time.desc()).limit(limit).all()
    return [
        {
            "id": evt.id,
            "account_id": evt.account_id,
            "account_name": acc_name,
            "provider": prov,
            "resource_id": evt.resource_id,
            "event_name": evt.event_name,
            "event_source": evt.event_source,
            "user_identity": evt.user_identity,
            "details": evt.details,
            "event_time": evt.event_time.isoformat() if evt.event_time else None,
            "is_synthetic": bool(evt.is_synthetic),
        }
        for evt, prov, acc_name in rows
    ]

