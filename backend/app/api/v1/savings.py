from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.models import SavingsRecord, Recommendation
from app.schemas import SavingsVerificationResponse
from app.services.savings_service import SavingsVerificationService

router = APIRouter(prefix="/savings", tags=["Savings Verification"])


@router.get("/verifications", response_model=List[SavingsVerificationResponse])
def get_savings_verifications(db: Session = Depends(get_db)):
    return db.query(SavingsRecord).order_by(SavingsRecord.last_audited_at.desc()).all()


@router.post("/verify/{remediation_id}", response_model=SavingsVerificationResponse)
def verify_remediation_savings(remediation_id: str, db: Session = Depends(get_db)):
    try:
        return SavingsVerificationService.verify_remediation(db, remediation_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.get("/summary")
def get_savings_summary(db: Session = Depends(get_db)):
    est = float(db.query(func.sum(Recommendation.estimated_monthly_savings)).scalar() or 0.0)
    verified = float(db.query(func.sum(SavingsRecord.verified_monthly_savings)).scalar() or 0.0)
    under_eval = db.query(SavingsRecord).filter(SavingsRecord.status == "UNDER_EVALUATION").count()
    verified_count = db.query(SavingsRecord).filter(SavingsRecord.status == "VERIFIED").count()
    return {
        "estimated_monthly_savings_usd": round(est, 2),
        "verified_monthly_savings_usd": round(verified, 2),
        "verified_records_count": verified_count,
        "under_evaluation_count": under_eval,
    }
