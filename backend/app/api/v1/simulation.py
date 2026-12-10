from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.synthetic.generator import SyntheticDataGenerator

router = APIRouter(prefix="/simulation", tags=["Synthetic Data Engine"])


@router.post("/generate")
def generate_synthetic_data(seed: int = 42, days: int = 90, db: Session = Depends(get_db)):
    generator = SyntheticDataGenerator(seed=seed, days=days)
    stats = generator.generate_all(db, days=days)
    return {
        "status": "success",
        "message": f"{days}-day synthetic cloud dataset verified covering all 10 FinOps scenarios.",
        "is_synthetic": True,
        "records_generated": stats,
    }


@router.post("/export-csv")
def export_synthetic_csv(output_dir: str = "../datasets/synthetic", db: Session = Depends(get_db)):
    generator = SyntheticDataGenerator()
    paths = generator.export_csv(db, output_dir=output_dir)
    return {"status": "exported", "files": paths}
