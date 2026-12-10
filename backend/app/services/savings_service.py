import datetime
import uuid
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models import (
    RemediationLog,
    ApprovalRequest,
    CostRecord,
    CloudResource,
    SavingsRecord,
    utcnow,
)


class SavingsVerificationService:
    """
    Computes counterfactual savings verification comparing 30-day pre-remediation
    baseline expenditure against observed post-remediation billing.
    Explicitly separates estimated savings from verified realized savings.
    """

    @staticmethod
    def verify_remediation(db: Session, remediation_id: str) -> SavingsRecord:
        existing = (
            db.query(SavingsRecord)
            .filter(SavingsRecord.remediation_id == remediation_id)
            .first()
        )
        if existing:
            return existing

        rem = db.query(RemediationLog).filter(RemediationLog.id == remediation_id).first()
        if not rem:
            raise ValueError(f"RemediationLog '{remediation_id}' not found")

        appr = db.query(ApprovalRequest).filter(ApprovalRequest.id == rem.approval_id).first()
        res = db.query(CloudResource).filter(CloudResource.id == rem.resource_id).first()

        exec_date = rem.executed_at or utcnow()
        exec_date_str = exec_date.strftime("%Y-%m-%d")
        pre_start_str = (exec_date - datetime.timedelta(days=30)).strftime("%Y-%m-%d")
        post_end_str = (exec_date + datetime.timedelta(days=30)).strftime("%Y-%m-%d")

        # Measure pre-remediation daily average * 30 from CostRecord if present
        pre_costs = (
            db.query(func.avg(CostRecord.actual_cost))
            .filter(
                CostRecord.resource_id == rem.resource_id,
                CostRecord.date >= pre_start_str,
                CostRecord.date < exec_date_str,
            )
            .scalar()
        )
        post_costs = (
            db.query(func.avg(CostRecord.actual_cost))
            .filter(
                CostRecord.resource_id == rem.resource_id,
                CostRecord.date >= exec_date_str,
                CostRecord.date <= post_end_str,
            )
            .scalar()
        )

        estimated_monthly = appr.estimated_monthly_savings if appr else (res.monthly_cost_usd if res else 100.0)

        if rem.is_dry_run:
            # Dry-run never alters AWS billing, so verified savings must remain 0 / UNDER_EVALUATION
            baseline_monthly = float(pre_costs * 30.0) if pre_costs else float(res.monthly_cost_usd if res else estimated_monthly)
            post_monthly = baseline_monthly
            verified = 0.0
            status = "UNDER_EVALUATION"
            methodology = "Dry-run validation only; live remediation has not executed yet (0 realized savings)."
        else:
            baseline_monthly = float(pre_costs * 30.0) if pre_costs else float(res.monthly_cost_usd if res else estimated_monthly)
            if post_costs is not None:
                post_monthly = float(post_costs * 30.0)
                verified = max(0.0, round(baseline_monthly - post_monthly, 2))
                status = "VERIFIED" if verified > 0 else "DISCREPANCY"
                methodology = "Counterfactual 30d pre-action daily mean vs post-remediation billing lines."
            else:
                # Immediately post-live remediation before next billing cycle clears (~24h lag)
                post_monthly = max(0.0, round(baseline_monthly - estimated_monthly, 2))
                verified = 0.0
                status = "UNDER_EVALUATION"
                methodology = "Live remediation succeeded; awaiting 24-48h AWS Cost Explorer billing settlement."

        variance_pct = (
            round(((verified - estimated_monthly) / estimated_monthly) * 100.0, 1)
            if estimated_monthly > 0
            else 0.0
        )

        rec = SavingsRecord(
            id=f"sav-{uuid.uuid4().hex[:8]}",
            remediation_id=rem.id,
            resource_id=rem.resource_id,
            service=appr.service if appr else (res.service if res else "Amazon EC2"),
            period_start=pre_start_str,
            period_end=post_end_str,
            baseline_monthly_cost=round(baseline_monthly, 2),
            post_remediation_monthly_cost=round(post_monthly, 2),
            estimated_monthly_savings=round(estimated_monthly, 2),
            verified_monthly_savings=round(verified, 2),
            variance_percentage=variance_pct,
            status=status,
            methodology=methodology,
            last_audited_at=utcnow(),
        )
        db.add(rec)
        db.commit()
        db.refresh(rec)
        return rec
