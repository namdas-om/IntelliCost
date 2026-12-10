from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models import CloudResource, Recommendation
from app.schemas import CloudResourceResponse

router = APIRouter(prefix="/resources", tags=["Cloud Resources"])


@router.get("", response_model=List[CloudResourceResponse])
def list_resources(
    account_id: Optional[str] = Query(None),
    service: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(CloudResource)
    if account_id and account_id != "ALL":
        query = query.filter(CloudResource.account_id == account_id)
    if service and service != "ALL":
        query = query.filter(CloudResource.service.ilike(f"%{service}%"))
    if region and region != "ALL":
        query = query.filter(CloudResource.region == region)
    if state and state != "ALL":
        query = query.filter(CloudResource.state == state)

    resources = query.order_by(CloudResource.monthly_cost_usd.desc()).all()

    if search:
        s = search.lower()
        resources = [
            r
            for r in resources
            if s in (r.id or "").lower()
            or s in (r.name or "").lower()
            or s in (r.resource_type or "").lower()
            or s in str(r.configuration or {}).lower()
        ]

    # Join active recommendations cleanly
    active_recs = (
        db.query(Recommendation)
        .filter(Recommendation.status.in_(["PENDING_APPROVAL", "APPROVED"]))
        .all()
    )
    rec_by_resource = {r.resource_id: r for r in active_recs}

    return [
        CloudResourceResponse(
            id=r.id,
            account_id=r.account_id,
            service=r.service,
            resource_type=r.resource_type,
            name=r.name,
            region=r.region,
            state=r.state,
            monthly_cost_usd=round(float(r.monthly_cost_usd or 0.0), 2),
            configuration=r.configuration or {},
            tags=r.tags or {},
            is_synthetic=bool(r.is_synthetic),
            has_optimization=r.id in rec_by_resource,
            optimization_note=rec_by_resource[r.id].evidence if r.id in rec_by_resource else None,
            last_observed_at=r.last_observed_at,
        )
        for r in resources
    ]


@router.get("/{resource_id}", response_model=CloudResourceResponse)
def get_resource(resource_id: str, db: Session = Depends(get_db)):
    r = db.query(CloudResource).filter(CloudResource.id == resource_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Cloud resource not found")
    rec = (
        db.query(Recommendation)
        .filter(
            Recommendation.resource_id == r.id,
            Recommendation.status.in_(["PENDING_APPROVAL", "APPROVED"]),
        )
        .first()
    )
    return CloudResourceResponse(
        id=r.id,
        account_id=r.account_id,
        service=r.service,
        resource_type=r.resource_type,
        name=r.name,
        region=r.region,
        state=r.state,
        monthly_cost_usd=round(float(r.monthly_cost_usd or 0.0), 2),
        configuration=r.configuration or {},
        tags=r.tags or {},
        is_synthetic=bool(r.is_synthetic),
        has_optimization=rec is not None,
        optimization_note=rec.evidence if rec else None,
        last_observed_at=r.last_observed_at,
    )
