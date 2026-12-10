from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import require_roles
from app.models import ApprovalRequest, User
from app.schemas import ApprovalResponse, ApprovalActionRequest
from app.services.approval_service import ApprovalPolicyEngine

router = APIRouter(prefix="/approvals", tags=["Human Approvals"])


@router.get("", response_model=List[ApprovalResponse])
def get_approvals(
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    ApprovalPolicyEngine.expire_stale_approvals(db)
    query = db.query(ApprovalRequest)
    if status and status != "ALL":
        query = query.filter(ApprovalRequest.status == status)
    return query.order_by(ApprovalRequest.requested_at.desc()).all()


@router.get("/{id}", response_model=ApprovalResponse)
def get_approval_by_id(id: str, db: Session = Depends(get_db)):
    appr = db.query(ApprovalRequest).filter(ApprovalRequest.id == id).first()
    if not appr:
        raise HTTPException(status_code=404, detail="Approval request not found")
    return appr


@router.post("/{id}/approve", response_model=ApprovalResponse)
def approve_request(
    id: str,
    payload: ApprovalActionRequest,
    actor: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
    db: Session = Depends(get_db),
):
    return ApprovalPolicyEngine.approve(db, approval_id=id, actor=actor, comments=payload.comments)


@router.post("/{id}/reject", response_model=ApprovalResponse)
def reject_request(
    id: str,
    payload: ApprovalActionRequest,
    actor: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
    db: Session = Depends(get_db),
):
    return ApprovalPolicyEngine.reject(
        db,
        approval_id=id,
        actor=actor,
        reason=payload.reason or payload.comments,
    )
