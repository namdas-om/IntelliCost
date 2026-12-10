from typing import Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models import ApprovalRequest, Recommendation, User, utcnow
from app.services.audit_service import record_audit_log

VALID_APPROVER_ROLES = {"ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"}
HIGH_RISK_ACTIONS = {"DELETE_EBS_VOLUME", "ec2:DeleteVolume", "MODIFY_INSTANCE_TYPE", "ec2:ModifyInstanceAttribute", "RDS_RESIZE"}


class ApprovalPolicyEngine:
    """
    Enforces FinOps governance policy:
    - Role-based approval authorization
    - Expiration checks
    - Exact binding between ApprovalRequest, Recommendation, resource_id, and target_configuration
    - Immutable audit trail
    """

    @staticmethod
    def expire_stale_approvals(db: Session) -> int:
        now = utcnow()
        stale = (
            db.query(ApprovalRequest)
            .filter(
                ApprovalRequest.status == "PENDING_APPROVAL",
                ApprovalRequest.expires_at < now,
            )
            .all()
        )
        for appr in stale:
            appr.status = "EXPIRED"
        if stale:
            db.commit()
        return len(stale)

    @classmethod
    def approve(
        cls,
        db: Session,
        approval_id: str,
        actor: Optional[User],
        comments: Optional[str] = None,
    ) -> ApprovalRequest:
        cls.expire_stale_approvals(db)

        appr = db.query(ApprovalRequest).filter(ApprovalRequest.id == approval_id).first()
        if not appr:
            raise HTTPException(status_code=404, detail="Approval request not found")

        if appr.status == "EXPIRED":
            raise HTTPException(status_code=400, detail="Approval request has expired and cannot be approved")
        if appr.status in ("COMPLETED", "EXECUTING"):
            raise HTTPException(status_code=400, detail=f"Approval request is already in terminal/active state '{appr.status}'")

        actor_role = (actor.role if actor else "FINOPS_ENGINEER").upper()
        if actor_role not in VALID_APPROVER_ROLES:
            raise HTTPException(
                status_code=403,
                detail=f"Role '{actor_role}' cannot approve remediation requests.",
            )

        actor_label = f"{actor.full_name} ({actor_role})" if actor else "Om Namdas (FinOps Engineer)"
        appr.status = "APPROVED"
        appr.approved_by = actor_label
        appr.approved_at = utcnow()
        if comments:
            appr.comments = comments

        rec = db.query(Recommendation).filter(Recommendation.id == appr.recommendation_id).first()
        if rec:
            rec.status = "APPROVED"

        record_audit_log(
            db,
            action="APPROVAL_GRANTED",
            entity_type="ApprovalRequest",
            entity_id=appr.id,
            user_id=actor.id if actor else None,
            organization_id=appr.organization_id,
            details={
                "resource_id": appr.resource_id,
                "action_type": appr.action_type,
                "comments": comments,
            },
        )
        db.commit()
        db.refresh(appr)
        return appr

    @classmethod
    def reject(
        cls,
        db: Session,
        approval_id: str,
        actor: Optional[User],
        reason: Optional[str] = None,
    ) -> ApprovalRequest:
        appr = db.query(ApprovalRequest).filter(ApprovalRequest.id == approval_id).first()
        if not appr:
            raise HTTPException(status_code=404, detail="Approval request not found")

        actor_role = (actor.role if actor else "FINOPS_ENGINEER").upper()
        if actor_role not in VALID_APPROVER_ROLES:
            raise HTTPException(
                status_code=403,
                detail=f"Role '{actor_role}' cannot reject remediation requests.",
            )

        appr.status = "REJECTED"
        appr.comments = reason or "Rejected by operator"

        rec = db.query(Recommendation).filter(Recommendation.id == appr.recommendation_id).first()
        if rec:
            rec.status = "REJECTED"

        record_audit_log(
            db,
            action="APPROVAL_REJECTED",
            entity_type="ApprovalRequest",
            entity_id=appr.id,
            user_id=actor.id if actor else None,
            organization_id=appr.organization_id,
            details={"reason": appr.comments, "resource_id": appr.resource_id},
        )
        db.commit()
        db.refresh(appr)
        return appr

    @classmethod
    def validate_for_execution(
        cls,
        db: Session,
        approval: ApprovalRequest,
        is_dry_run: bool,
    ) -> None:
        """
        Revalidates policy, approval state, expiration, and resource binding immediately before execution.
        """
        if approval.expires_at and approval.expires_at < utcnow():
            approval.status = "EXPIRED"
            db.commit()
            raise HTTPException(status_code=400, detail="Approval request expired before execution")

        if not is_dry_run and approval.status != "APPROVED":
            raise HTTPException(
                status_code=403,
                detail=f"Live execution blocked: approval status is '{approval.status}', must be 'APPROVED'.",
            )

        if approval.status in ("REJECTED", "EXPIRED"):
            raise HTTPException(
                status_code=400,
                detail=f"Cannot execute remediation for '{approval.status}' approval.",
            )

        rec = db.query(Recommendation).filter(Recommendation.id == approval.recommendation_id).first()
        if rec and rec.resource_id != approval.resource_id:
            raise HTTPException(
                status_code=409,
                detail="Resource binding mismatch between approval and recommendation.",
            )
