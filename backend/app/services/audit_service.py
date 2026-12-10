import uuid
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from app.models import AuditLog, utcnow


def record_audit_log(
    db: Session,
    action: str,
    entity_type: str,
    entity_id: str,
    user_id: Optional[str] = None,
    organization_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
) -> AuditLog:
    entry = AuditLog(
        id=f"aud-{uuid.uuid4().hex[:10]}",
        user_id=user_id,
        organization_id=organization_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details or {},
        ip_address=ip_address,
        timestamp=utcnow(),
    )
    db.add(entry)
    db.flush()
    return entry
