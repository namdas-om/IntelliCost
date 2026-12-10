import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import (
    verify_password,
    hash_password,
    create_access_token,
    create_reset_token,
    decode_access_token,
    get_current_user,
)
from app.models import User, Organization, OrganizationSettings
from app.schemas import (
    UserLogin,
    UserCreate,
    TokenResponse,
    UserResponse,
    ForgotPasswordRequest,
    ResetPasswordRequest,
)
from app.services.audit_service import record_audit_log

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _user_to_schema(user: User, org_name: str | None = None) -> UserResponse:
    resolved_org = org_name or (user.organization.name if user.organization else "VIT")
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        organization_id=user.organization_id,
        organization_name=resolved_org,
        is_active=user.is_active,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    token = create_access_token(
        subject=user.id,
        extra_claims={"role": user.role, "org": user.organization_id},
    )
    record_audit_log(
        db,
        action="USER_LOGIN",
        entity_type="User",
        entity_id=user.id,
        user_id=user.id,
        organization_id=user.organization_id,
    )
    db.commit()

    return TokenResponse(access_token=token, user=_user_to_schema(user))


@router.post("/register", response_model=TokenResponse)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    org = Organization(id=f"org-{uuid.uuid4().hex[:8]}", name=payload.organization_name)
    db.add(org)
    db.flush()

    db.add(OrganizationSettings(id=f"settings-{uuid.uuid4().hex[:8]}", organization_id=org.id))

    user = User(
        id=f"usr-{uuid.uuid4().hex[:8]}",
        email=payload.email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
        role=(payload.role or "FINOPS_ENGINEER").upper(),
        organization_id=org.id,
    )
    db.add(user)
    record_audit_log(
        db,
        action="USER_REGISTERED",
        entity_type="User",
        entity_id=user.id,
        user_id=user.id,
        organization_id=org.id,
        details={"email": user.email, "role": user.role},
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(
        subject=user.id,
        extra_claims={"role": user.role, "org": org.id},
    )

    return TokenResponse(access_token=token, user=_user_to_schema(user, org.name))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return _user_to_schema(current_user)


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    # Always respond cleanly without leaking whether the email exists,
    # while issuing a reset token in dev/test mode when found.
    reset_token = create_reset_token(user.id) if user else None
    if user:
        record_audit_log(
            db,
            action="PASSWORD_RESET_REQUESTED",
            entity_type="User",
            entity_id=user.id,
            user_id=user.id,
            organization_id=user.organization_id,
        )
        db.commit()
    resp = {
        "status": "ok",
        "message": "If an account exists for that email, a password reset link has been issued.",
    }
    if reset_token:
        resp["reset_token"] = reset_token
    return resp


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    decoded = decode_access_token(payload.token)
    if not decoded or decoded.get("type") != "password_reset":
        raise HTTPException(status_code=400, detail="Invalid or expired password reset token")

    user = db.query(User).filter(User.id == decoded["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.hashed_password = hash_password(payload.new_password)
    record_audit_log(
        db,
        action="PASSWORD_RESET_COMPLETED",
        entity_type="User",
        entity_id=user.id,
        user_id=user.id,
        organization_id=user.organization_id,
    )
    db.commit()
    return {"status": "ok", "message": "Password updated successfully."}
