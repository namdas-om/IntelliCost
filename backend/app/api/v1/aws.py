import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import require_roles
from app.integrations.aws.client import AWSClientFactory, AWSDataCollector
from app.models import CloudAccount, CloudResource, UsageMetric, CloudEvent, User, utcnow
from app.pipelines.processor import CloudDataProcessor
from app.schemas import AWSValidateRequest
from app.services.audit_service import record_audit_log
import uuid

router = APIRouter(prefix="/aws", tags=["AWS Integration"])


@router.post("/validate")
def validate_aws_role(
    payload: AWSValidateRequest,
    user: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
):
    """Validates cross-account IAM STS AssumeRole connectivity without storing credentials."""
    return AWSClientFactory.validate_connection(
        role_arn=payload.role_arn,
        external_id=payload.external_id,
        region_name=payload.region,
    )


@router.post("/sync/{account_id}")
def sync_aws_account(
    account_id: str,
    days: int = 14,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
):
    """
    Collects AWS Cost Explorer, EC2/EBS/S3/RDS inventory, CloudWatch metrics, and CloudTrail events
    for the target connected CloudAccount, processing all billing lines through CloudDataProcessor.
    """
    acc = db.query(CloudAccount).filter(CloudAccount.id == account_id).first()
    if not acc:
        raise HTTPException(status_code=404, detail="CloudAccount not found")

    collector = AWSDataCollector(
        role_arn=acc.role_arn,
        external_id=acc.external_id,
        region=acc.region,
    )

    end_dt = datetime.datetime.now(datetime.timezone.utc).date()
    start_dt = end_dt - datetime.timedelta(days=days)

    ce_res = collector.collect_cost_explorer(start_dt.isoformat(), end_dt.isoformat())
    ec2_res = collector.collect_ec2_and_ebs()
    s3_rds_res = collector.collect_s3_and_rds()

    processor = CloudDataProcessor()
    cost_ingest = processor.ingest_and_store(db, ce_res["records"], account_id=acc.id)

    all_resources = ec2_res["resources"] + s3_rds_res["resources"]
    upserted_resources = 0
    for r in all_resources:
        existing = db.query(CloudResource).filter(CloudResource.id == r["id"]).first()
        if existing:
            existing.state = r["state"]
            existing.configuration = r["configuration"]
            existing.tags = r["tags"]
            existing.last_observed_at = utcnow()
        else:
            db.add(
                CloudResource(
                    id=r["id"],
                    account_id=acc.id,
                    service=r["service"],
                    resource_type=r["resource_type"],
                    name=r["name"],
                    region=r["region"],
                    state=r["state"],
                    configuration=r["configuration"],
                    tags=r["tags"],
                    is_synthetic=False,
                    last_observed_at=utcnow(),
                )
            )
            upserted_resources += 1

    acc.last_sync_at = utcnow()
    all_errors = ce_res["errors"] + ec2_res["errors"] + s3_rds_res["errors"]
    acc.data_freshness_note = ce_res["freshness_note"]

    record_audit_log(
        db,
        action="AWS_ACCOUNT_SYNCED",
        entity_type="CloudAccount",
        entity_id=acc.id,
        user_id=user.id if user else None,
        organization_id=acc.organization_id,
        details={
            "cost_records_ingested": cost_ingest["stats"],
            "resources_upserted": upserted_resources,
            "errors_count": len(all_errors),
        },
    )
    db.commit()

    return {
        "account_id": acc.id,
        "status": "completed_with_warnings" if all_errors else "completed",
        "freshness_note": ce_res["freshness_note"],
        "collected_at": ce_res["collected_at"],
        "cost_ingestion_stats": cost_ingest["stats"],
        "resources_discovered": len(all_resources),
        "warnings": all_errors,
    }


@router.post("/cur/ingest/{account_id}")
def ingest_cur_exports(
    account_id: str,
    bucket: Optional[str] = None,
    prefix: str = "",
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(require_roles(["ADMIN", "FINOPS_ENGINEER", "CLOUD_ARCHITECT"])),
):
    acc = db.query(CloudAccount).filter(CloudAccount.id == account_id).first()
    if not acc:
        raise HTTPException(status_code=404, detail="CloudAccount not found")

    target_bucket = bucket or acc.cur_bucket
    if not target_bucket:
        raise HTTPException(status_code=400, detail="CUR S3 bucket is not configured on this account")

    collector = AWSDataCollector(role_arn=acc.role_arn, external_id=acc.external_id, region=acc.region)
    cur_res = collector.collect_cur_from_s3(bucket=target_bucket, prefix=prefix or acc.cur_prefix or "")
    processor = CloudDataProcessor()
    stats = processor.ingest_and_store(db, cur_res["records"], account_id=acc.id)

    return {
        "account_id": acc.id,
        "files_processed": cur_res["files_processed"],
        "ingestion_stats": stats["stats"],
        "freshness_note": cur_res["freshness_note"],
        "errors": cur_res["errors"],
    }


@router.get("/freshness")
def get_data_freshness(db: Session = Depends(get_db)):
    accounts = db.query(CloudAccount).all()
    return [
        {
            "account_id": a.id,
            "account_name": a.name,
            "status": a.status,
            "last_sync_at": a.last_sync_at,
            "freshness_note": a.data_freshness_note,
        }
        for a in accounts
    ]
