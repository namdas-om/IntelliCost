import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import require_roles
from app.models import (
    RemediationLog,
    ApprovalRequest,
    Recommendation,
    CloudAccount,
    CloudResource,
    User,
    utcnow,
)
from app.schemas import RemediationResponse, RemediationExecuteRequest
from app.remediation.executor import RemediationExecutor
from app.services.approval_service import ApprovalPolicyEngine
from app.services.audit_service import record_audit_log
from pydantic import BaseModel
from app.services.savings_service import SavingsVerificationService

router = APIRouter(prefix="/remediation", tags=["Remediation Execution"])


class OverrideExecutionRequest(BaseModel):
    approval_id: str
    is_dry_run: Optional[bool] = True
    override_reason: str


@router.get("/logs", response_model=List[RemediationResponse])
def get_remediation_logs(db: Session = Depends(get_db)):
    return db.query(RemediationLog).order_by(RemediationLog.executed_at.desc()).all()


@router.post("/execute", response_model=RemediationResponse)
def execute_remediation(
    payload: RemediationExecuteRequest,
    actor: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
    db: Session = Depends(get_db),
):
    appr = db.query(ApprovalRequest).filter(ApprovalRequest.id == payload.approval_id).first()
    if not appr:
        raise HTTPException(status_code=404, detail="Approval request not found")

    is_dry_run = payload.is_dry_run if payload.is_dry_run is not None else True

    # Revalidate approval policy, expiration, and resource binding
    ApprovalPolicyEngine.validate_for_execution(db, approval=appr, is_dry_run=is_dry_run)

    # Idempotency check for live execution
    if not is_dry_run:
        existing_live = (
            db.query(RemediationLog)
            .filter(
                RemediationLog.approval_id == appr.id,
                RemediationLog.is_dry_run == False,
                RemediationLog.status == "SUCCESS",
            )
            .first()
        )
        if existing_live:
            return existing_live

    # Resolve target CloudAccount & validate remediation permission
    acc = (
        db.query(CloudAccount).filter(CloudAccount.id == appr.account_id).first()
        if appr.account_id
        else db.query(CloudAccount).first()
    )
    if not is_dry_run and acc and not acc.remediation_allowed:
        raise HTTPException(
            status_code=403,
            detail=f"Account '{acc.name}' is strictly read-only (remediation_allowed=False).",
        )

    res_obj = db.query(CloudResource).filter(CloudResource.id == appr.resource_id).first()
    region = res_obj.region if res_obj else (acc.region if acc else "us-east-1")

    if not is_dry_run:
        appr.status = "EXECUTING"
        db.commit()

    exec_result = RemediationExecutor.execute(
        action_type=appr.action_type,
        resource_id=appr.resource_id,
        target_config=appr.target_configuration or {},
        is_dry_run=is_dry_run,
        role_arn=acc.role_arn if acc else None,
        external_id=acc.external_id if acc else None,
        region=region,
    )

    actor_label = f"{actor.full_name} ({actor.role})" if actor else "Om Namdas (FinOps Engineer)"
    log_entry = RemediationLog(
        id=f"rem-{uuid.uuid4().hex[:8]}",
        approval_id=appr.id,
        recommendation_id=appr.recommendation_id,
        account_id=acc.id if acc else appr.account_id,
        action_type=appr.action_type,
        resource_id=appr.resource_id,
        is_dry_run=is_dry_run,
        executed_by=actor_label,
        status=exec_result["status"],
        execution_details=exec_result["details"],
        executed_at=utcnow(),
        duration_ms=exec_result["duration_ms"],
        validation_check_passed=exec_result["validation_passed"],
        boto3_response_code=exec_result["status_code"],
        error_message=exec_result.get("error_message"),
        rollback_available=exec_result.get("rollback_available", True),
        rollback_configuration=exec_result.get("rollback_configuration", {}),
    )
    db.add(log_entry)

    rec = db.query(Recommendation).filter(Recommendation.id == appr.recommendation_id).first()
    if not is_dry_run:
        if exec_result["success"]:
            appr.status = "COMPLETED"
            if rec:
                rec.status = "COMPLETED"
        else:
            appr.status = "FAILED"
            if rec:
                rec.status = "FAILED"

    record_audit_log(
        db,
        action="REMEDIATION_EXECUTED",
        entity_type="RemediationLog",
        entity_id=log_entry.id,
        user_id=actor.id if actor else None,
        organization_id=appr.organization_id,
        details={
            "approval_id": appr.id,
            "resource_id": appr.resource_id,
            "action_type": appr.action_type,
            "is_dry_run": is_dry_run,
            "status": exec_result["status"],
        },
    )
    db.commit()
    db.refresh(log_entry)

    # Create counterfactual verification tracking record for live execution
    if not is_dry_run and exec_result["success"]:
        SavingsVerificationService.verify_remediation(db, log_entry.id)

    return log_entry


@router.post("/{log_id}/rollback", response_model=RemediationResponse)
def rollback_remediation(
    log_id: str,
    actor: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
    db: Session = Depends(get_db),
):
    orig = db.query(RemediationLog).filter(RemediationLog.id == log_id).first()
    if not orig:
        raise HTTPException(status_code=404, detail="Remediation log not found")
    if not orig.rollback_available or not orig.rollback_configuration:
        raise HTTPException(status_code=400, detail="Rollback is not supported for this remediation action")

    rb_cfg = orig.rollback_configuration
    rb_action = rb_cfg.get("rollback_action")
    if not rb_action:
        raise HTTPException(status_code=400, detail="No automated rollback action defined for this entry")

    acc = db.query(CloudAccount).filter(CloudAccount.id == orig.account_id).first() if orig.account_id else None
    res = RemediationExecutor.execute(
        action_type=rb_action,
        resource_id=orig.resource_id,
        target_config=rb_cfg,
        is_dry_run=orig.is_dry_run,
        role_arn=acc.role_arn if acc else None,
        external_id=acc.external_id if acc else None,
        region=acc.region if acc else "us-east-1",
    )

    orig.status = "ROLLED_BACK"
    appr = db.query(ApprovalRequest).filter(ApprovalRequest.id == orig.approval_id).first()
    if appr:
        appr.status = "ROLLED_BACK"
    rec = db.query(Recommendation).filter(Recommendation.id == orig.recommendation_id).first()
    if rec:
        rec.status = "ROLLED_BACK"

    rb_log = RemediationLog(
        id=f"rem-{uuid.uuid4().hex[:8]}",
        approval_id=orig.approval_id,
        recommendation_id=orig.recommendation_id,
        account_id=orig.account_id,
        action_type=f"ROLLBACK:{rb_action}",
        resource_id=orig.resource_id,
        is_dry_run=orig.is_dry_run,
        executed_by=f"{actor.full_name}" if actor else "Om Namdas",
        status="SUCCESS" if res["success"] else "FAILED",
        execution_details=f"Rollback of {orig.id}: {res['details']}",
        executed_at=utcnow(),
        duration_ms=res["duration_ms"],
        validation_check_passed=res["validation_passed"],
        boto3_response_code=res["status_code"],
        rollback_available=False,
    )
    db.add(rb_log)
    record_audit_log(
        db,
        action="REMEDIATION_ROLLED_BACK",
        entity_type="RemediationLog",
        entity_id=orig.id,
        user_id=actor.id if actor else None,
        details={"rollback_log_id": rb_log.id, "rollback_action": rb_action},
    )
    db.commit()
    db.refresh(rb_log)
    return rb_log


@router.post("/override", response_model=RemediationResponse)
def finops_override_execute(
    payload: OverrideExecutionRequest,
    actor: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
    db: Session = Depends(get_db),
):
    """
    Allows an authorized FinOps Engineer to override pending automated policy gates
    with a mandatory justification reason recorded in the immutable AuditLog.
    """
    if not payload.override_reason or len(payload.override_reason.strip()) < 5:
        raise HTTPException(
            status_code=400,
            detail="A descriptive override_reason (at least 5 characters) is required.",
        )

    appr = db.query(ApprovalRequest).filter(ApprovalRequest.id == payload.approval_id).first()
    if not appr:
        raise HTTPException(status_code=404, detail="Approval request not found")

    is_dry_run = payload.is_dry_run if payload.is_dry_run is not None else True
    actor_label = f"{actor.full_name} ({actor.role})" if actor else "Om Namdas (FINOPS_ENGINEER)"

    # Authorize and stamp override approval
    appr.status = "APPROVED"
    appr.approved_by = f"{actor_label} [SYSTEM OVERRIDE]"
    appr.approved_at = utcnow()
    appr.comments = f"SYSTEM OVERRIDE: {payload.override_reason.strip()}"

    acc = db.query(CloudAccount).filter(CloudAccount.id == appr.account_id).first() if appr.account_id else None
    res_obj = db.query(CloudResource).filter(CloudResource.id == appr.resource_id).first()
    region = res_obj.region if res_obj else (acc.region if acc else "us-east-1")

    exec_result = RemediationExecutor.execute(
        action_type=appr.action_type,
        resource_id=appr.resource_id,
        target_config=appr.target_configuration or {},
        is_dry_run=is_dry_run,
        role_arn=acc.role_arn if acc else None,
        external_id=acc.external_id if acc else None,
        region=region,
    )

    log_entry = RemediationLog(
        id=f"rem-{uuid.uuid4().hex[:8]}",
        approval_id=appr.id,
        recommendation_id=appr.recommendation_id,
        account_id=acc.id if acc else appr.account_id,
        action_type=f"OVERRIDE:{appr.action_type}",
        resource_id=appr.resource_id,
        is_dry_run=is_dry_run,
        executed_by=actor_label,
        status=exec_result["status"],
        execution_details=f"[FINOPS SYSTEM OVERRIDE: {payload.override_reason.strip()}] {exec_result['details']}",
        executed_at=utcnow(),
        duration_ms=exec_result["duration_ms"],
        validation_check_passed=exec_result["validation_passed"],
        boto3_response_code=exec_result["status_code"],
        error_message=exec_result.get("error_message"),
        rollback_available=exec_result.get("rollback_available", True),
        rollback_configuration=exec_result.get("rollback_configuration", {}),
    )
    db.add(log_entry)

    rec = db.query(Recommendation).filter(Recommendation.id == appr.recommendation_id).first()
    if not is_dry_run and exec_result["success"]:
        appr.status = "COMPLETED"
        if rec:
            rec.status = "COMPLETED"

    record_audit_log(
        db,
        action="FINOPS_SYSTEM_OVERRIDE",
        entity_type="RemediationLog",
        entity_id=log_entry.id,
        user_id=actor.id if actor else None,
        organization_id=appr.organization_id,
        details={
            "approval_id": appr.id,
            "resource_id": appr.resource_id,
            "override_reason": payload.override_reason.strip(),
            "is_dry_run": is_dry_run,
        },
    )
    db.commit()
    db.refresh(log_entry)
    return log_entry
