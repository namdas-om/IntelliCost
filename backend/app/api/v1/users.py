from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models import User
from app.schemas import UserResponse, UserUpdateRequest
from app.services.audit_service import record_audit_log

router = APIRouter(prefix="/users", tags=["Users & RBAC"])


def _to_user_response(u: User) -> UserResponse:
    return UserResponse(
        id=u.id,
        email=u.email,
        full_name=u.full_name,
        role=u.role,
        organization_id=u.organization_id,
        organization_name=u.organization.name if u.organization else "Enterprise FinOps",
        is_active=u.is_active,
    )


@router.get("/me", response_model=UserResponse)
def get_my_profile(current_user: User = Depends(get_current_user)):
    return _to_user_response(current_user)


@router.patch("/me", response_model=UserResponse)
def update_my_profile(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name:
        current_user.full_name = payload.full_name
    record_audit_log(
        db,
        action="USER_PROFILE_UPDATED",
        entity_type="User",
        entity_id=current_user.id,
        user_id=current_user.id,
        organization_id=current_user.organization_id,
    )
    db.commit()
    db.refresh(current_user)
    return _to_user_response(current_user)


@router.get("", response_model=List[UserResponse])
def list_organization_users(
    current_user: User = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "AUDITOR"])),
    db: Session = Depends(get_db),
):
    query = db.query(User)
    if current_user and current_user.organization_id:
        query = query.filter(User.organization_id == current_user.organization_id)
    return [_to_user_response(u) for u in query.all()]


@router.patch("/{user_id}/role", response_model=UserResponse)
def update_user_role(
    user_id: str,
    payload: UserUpdateRequest,
    admin_user: User = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER"])),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if admin_user and target.organization_id != admin_user.organization_id:
        raise HTTPException(status_code=403, detail="Cross-organization modification denied")
    if not payload.role:
        raise HTTPException(status_code=400, detail="Role is required")

    target.role = payload.role.upper()
    record_audit_log(
        db,
        action="USER_ROLE_CHANGED",
        entity_type="User",
        entity_id=target.id,
        user_id=admin_user.id if admin_user else None,
        organization_id=target.organization_id,
        details={"new_role": target.role},
    )
    db.commit()
    db.refresh(target)
    return _to_user_response(target)
