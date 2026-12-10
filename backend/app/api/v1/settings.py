from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_optional_current_user, require_roles
from app.models import Organization, OrganizationSettings, Notification, AuditLog, User, utcnow
from app.schemas import (
    OrganizationSettingsResponse,
    OrganizationSettingsUpdate,
    NotificationResponse,
    AuditLogResponse,
)
from app.services.audit_service import record_audit_log

router = APIRouter(prefix="/settings", tags=["Organization Settings, Notifications & Audit"])


def _get_or_create_settings(db: Session, org_id: Optional[str]) -> OrganizationSettings:
    if not org_id:
        org = db.query(Organization).first()
        org_id = org.id if org else "org-enterprise-1"
    cfg = db.query(OrganizationSettings).filter(OrganizationSettings.organization_id == org_id).first()
    if not cfg:
        cfg = OrganizationSettings(
            id=f"settings-{uuid.uuid4().hex[:8]}",
            organization_id=org_id,
        )
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


@router.get("", response_model=OrganizationSettingsResponse)
def get_settings(
    user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    return _get_or_create_settings(db, user.organization_id if user else None)


@router.put("", response_model=OrganizationSettingsResponse)
def update_settings(
    payload: OrganizationSettingsUpdate,
    user: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
    db: Session = Depends(get_db),
):
    cfg = _get_or_create_settings(db, user.organization_id if user else None)
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(cfg, k, v)
    cfg.updated_at = utcnow()

    record_audit_log(
        db,
        action="SETTINGS_UPDATED",
        entity_type="OrganizationSettings",
        entity_id=cfg.id,
        user_id=user.id if user else None,
        organization_id=cfg.organization_id,
        details=updates,
    )
    db.commit()
    db.refresh(cfg)
    return cfg


@router.get("/notifications", response_model=List[NotificationResponse])
def list_notifications(
    unread_only: bool = False,
    user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Notification)
    if user and user.organization_id:
        query = query.filter(Notification.organization_id == user.organization_id)
    if unread_only:
        query = query.filter(Notification.read == False)
    return query.order_by(Notification.created_at.desc()).limit(50).all()


@router.post("/notifications/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(notification_id: str, db: Session = Depends(get_db)):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.read = True
    db.commit()
    db.refresh(notif)
    return notif


@router.get("/audit-logs", response_model=List[AuditLogResponse])
def list_audit_logs(
    limit: int = 100,
    user: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "AUDITOR"])),
    db: Session = Depends(get_db),
):
    query = db.query(AuditLog)
    if user and user.organization_id:
        query = query.filter(AuditLog.organization_id == user.organization_id)
    return query.order_by(AuditLog.timestamp.desc()).limit(limit).all()
