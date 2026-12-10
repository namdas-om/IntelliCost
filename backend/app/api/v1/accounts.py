import datetime
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_optional_current_user, require_roles
from app.integrations.aws.client import AWSClientFactory
from app.models import CloudAccount, Organization, User, utcnow
from app.schemas import AccountCreate, AccountResponse
from app.services.audit_service import record_audit_log

router = APIRouter(prefix="/accounts", tags=["Cloud Accounts"])


@router.get("", response_model=List[AccountResponse])
def get_accounts(
    user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(CloudAccount).filter(CloudAccount.status != "DISCONNECTED")
    if user and user.organization_id:
        query = query.filter(CloudAccount.organization_id == user.organization_id)
    return query.all()


@router.post("", response_model=AccountResponse)
def connect_account(
    payload: AccountCreate,
    validate_sts: bool = False,
    user: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
    db: Session = Depends(get_db),
):
    org_id = user.organization_id if (user and user.organization_id) else None
    if not org_id:
        org = db.query(Organization).first()
        org_id = org.id if org else "org-enterprise-1"

    status_val = "CONNECTED"
    if validate_sts:
        check = AWSClientFactory.validate_connection(
            role_arn=payload.role_arn,
            external_id=payload.external_id,
            region_name=payload.region or "us-east-1",
        )
        if not check["valid"]:
            status_val = "ERROR"

    new_acc = CloudAccount(
        id=f"acc-{uuid.uuid4().hex[:8]}",
        organization_id=org_id,
        name=payload.name,
        provider="AWS",
        account_id=payload.account_id,
        role_arn=payload.role_arn,
        external_id=payload.external_id,
        region=payload.region or "us-east-1",
        cur_bucket=payload.cur_bucket,
        cur_prefix=payload.cur_prefix,
        status=status_val,
        read_only=True,
        remediation_allowed=bool(payload.remediation_allowed),
        last_sync_at=utcnow(),
    )
    db.add(new_acc)
    record_audit_log(
        db,
        action="CLOUD_ACCOUNT_CONNECTED",
        entity_type="CloudAccount",
        entity_id=new_acc.id,
        user_id=user.id if user else None,
        organization_id=org_id,
        details={"account_id": new_acc.account_id, "region": new_acc.region, "remediation_allowed": new_acc.remediation_allowed},
    )
    db.commit()
    db.refresh(new_acc)
    return new_acc


@router.post("/{id}/validate")
def validate_account_connectivity(id: str, db: Session = Depends(get_db)):
    acc = db.query(CloudAccount).filter(CloudAccount.id == id).first()
    if not acc:
        raise HTTPException(status_code=404, detail="CloudAccount not found")

    res = AWSClientFactory.validate_connection(
        role_arn=acc.role_arn,
        external_id=acc.external_id,
        region_name=acc.region,
    )
    acc.status = "CONNECTED" if res["valid"] else acc.status
    db.commit()
    return {"account_record_id": acc.id, **res}


@router.delete("/{id}")
def disconnect_account(
    id: str,
    user: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER"])),
    db: Session = Depends(get_db),
):
    acc = db.query(CloudAccount).filter(CloudAccount.id == id).first()
    if not acc:
        raise HTTPException(status_code=404, detail="CloudAccount not found")
    if user and user.organization_id and acc.organization_id != user.organization_id:
        raise HTTPException(status_code=403, detail="Cross-organization access denied")

    acc.status = "DISCONNECTED"
    acc.remediation_allowed = False
    record_audit_log(
        db,
        action="CLOUD_ACCOUNT_DISCONNECTED",
        entity_type="CloudAccount",
        entity_id=acc.id,
        user_id=user.id if user else None,
        organization_id=acc.organization_id,
    )
    db.commit()
    return {"status": "disconnected", "id": acc.id}
