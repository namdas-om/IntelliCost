import datetime
import uuid
from typing import List, Dict, Any, Optional, Tuple
import pandas as pd
import numpy as np
from sqlalchemy.orm import Session
from app.models import CostRecord


SERVICE_ALIASES: Dict[str, str] = {
    "ec2": "Amazon EC2",
    "amazonec2": "Amazon EC2",
    "amazon elastic compute cloud": "Amazon EC2",
    "ebs": "Amazon EBS",
    "amazonebs": "Amazon EBS",
    "s3": "Amazon S3",
    "amazons3": "Amazon S3",
    "amazonsimplestorageservice": "Amazon S3",
    "rds": "Amazon RDS",
    "amazonrds": "Amazon RDS",
    "amazon relational database service": "Amazon RDS",
    "aws data transfer": "AWS Data Transfer",
    "datatransfer": "AWS Data Transfer",
    "awsdatatransfer": "AWS Data Transfer",
    "cloudwatch": "Amazon CloudWatch",
    "amazoncloudwatch": "Amazon CloudWatch",
}

FX_TO_USD: Dict[str, float] = {
    "USD": 1.0,
    "EUR": 1.08,
    "GBP": 1.27,
    "INR": 1.0 / 86.50,
    "JPY": 0.0066,
    "CAD": 0.72,
    "AUD": 0.65,
}


class CloudDataProcessor:
    """
    Unified 12-stage FinOps Data Processing Engine:
    1. Ingestion
    2. Schema Validation
    3. Duplicate Removal
    4. Missing-Value Handling
    5. Currency Normalization (to USD, preserving original currency/amount)
    6. Timestamp Normalization (UTC ISO / Date YYYY-MM-DD)
    7. Service Normalization
    8. Resource Attribution (preserves None/unattributed without inventing IDs)
    9. Hourly Aggregation
    10. Daily Aggregation
    11. Feature Engineering
    12. Provenance-preserving DB Storage
    """

    @staticmethod
    def normalize_service_name(raw_service: Optional[str]) -> str:
        if not raw_service or not str(raw_service).strip():
            return "Other"
        cleaned = str(raw_service).strip()
        key = cleaned.lower().replace("_", " ").replace("-", " ")
        compact = key.replace(" ", "")
        return SERVICE_ALIASES.get(key) or SERVICE_ALIASES.get(compact) or cleaned

    @staticmethod
    def normalize_currency(amount: float, currency: Optional[str]) -> Tuple[float, str]:
        curr = (currency or "USD").strip().upper()
        rate = FX_TO_USD.get(curr, 1.0)
        return round(float(amount) * rate, 4), curr

    @staticmethod
    def normalize_timestamp(ts_val: Any) -> Tuple[datetime.datetime, str]:
        if isinstance(ts_val, datetime.datetime):
            dt = ts_val.astimezone(datetime.timezone.utc).replace(tzinfo=None) if ts_val.tzinfo else ts_val
            return dt, dt.strftime("%Y-%m-%d")
        s = str(ts_val or "").strip()
        if not s:
            now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
            return now, now.strftime("%Y-%m-%d")
        try:
            parsed = datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))
            dt = parsed.astimezone(datetime.timezone.utc).replace(tzinfo=None) if parsed.tzinfo else parsed
            return dt, dt.strftime("%Y-%m-%d")
        except ValueError:
            date_part = s[:10]
            dt = datetime.datetime.strptime(date_part, "%Y-%m-%d")
            return dt, date_part

    def process_records(self, raw_records: List[Dict[str, Any]], account_id: str) -> Dict[str, Any]:
        if not raw_records:
            return {
                "processed_records": [],
                "daily_aggregates": [],
                "hourly_aggregates": [],
                "features": [],
                "stats": {"raw": 0, "valid": 0, "duplicates_removed": 0, "unattributed_count": 0},
            }

        valid_rows: List[Dict[str, Any]] = []
        seen_keys = set()
        duplicates_removed = 0
        unattributed_count = 0

        for idx, raw in enumerate(raw_records):
            # 2. Schema validation + 4. Missing-value handling
            try:
                raw_cost = float(raw.get("actual_cost", 0.0) if raw.get("actual_cost") is not None else 0.0)
            except (TypeError, ValueError):
                continue

            # 6. Timestamp normalization
            dt, date_str = self.normalize_timestamp(raw.get("timestamp") or raw.get("date"))

            # 7. Service normalization
            service = self.normalize_service_name(raw.get("service"))

            # 8. Resource attribution (never invent fake resource IDs)
            resource_id = raw.get("resource_id")
            if isinstance(resource_id, str):
                resource_id = resource_id.strip() or None
            if resource_id is None:
                unattributed_count += 1

            region = (raw.get("region") or "us-east-1").strip()
            granularity = (raw.get("granularity") or "DAILY").upper()
            cost_type = (raw.get("cost_type") or ("SYNTHETIC" if raw.get("is_synthetic") else "ACTUAL")).upper()
            if raw_cost < 0 and cost_type == "ACTUAL":
                cost_type = "CREDIT"

            # 3. Duplicate removal
            dedup_key = (
                account_id,
                date_str,
                dt.strftime("%Y-%m-%d %H") if granularity == "HOURLY" else date_str,
                service,
                resource_id or "__UNATTRIBUTED__",
                region,
                granularity,
                cost_type,
                round(raw_cost, 4),
            )
            if dedup_key in seen_keys:
                duplicates_removed += 1
                continue
            seen_keys.add(dedup_key)

            # 5. Currency normalization
            usd_cost, orig_curr = self.normalize_currency(raw_cost, raw.get("currency"))
            amort_raw = raw.get("amortized_cost")
            usd_amort = (
                self.normalize_currency(float(amort_raw), orig_curr)[0]
                if amort_raw is not None
                else usd_cost
            )

            valid_rows.append(
                {
                    "account_id": account_id,
                    "service": service,
                    "resource_id": resource_id,
                    "region": region,
                    "date": date_str,
                    "timestamp": dt,
                    "granularity": granularity,
                    "actual_cost": round(usd_cost, 4),
                    "amortized_cost": round(usd_amort, 4),
                    "original_currency": orig_curr,
                    "original_cost": round(raw_cost, 4),
                    "currency": "USD",
                    "cost_type": cost_type,
                    "usage_quantity": float(raw.get("usage_quantity") or 0.0) if raw.get("usage_quantity") is not None else None,
                    "usage_type": raw.get("usage_type"),
                    "source_provider": raw.get("source_provider") or ("SYNTHETIC" if raw.get("is_synthetic") else "AWS_CE"),
                    "is_synthetic": bool(raw.get("is_synthetic", False)),
                }
            )

        # 9 & 10. Hourly & Daily aggregations + 11. Feature Engineering
        df = pd.DataFrame(valid_rows)
        if df.empty:
            return {
                "processed_records": [],
                "daily_aggregates": [],
                "hourly_aggregates": [],
                "features": [],
                "stats": {
                    "raw": len(raw_records),
                    "valid": 0,
                    "duplicates_removed": duplicates_removed,
                    "unattributed_count": 0,
                },
            }

        daily_df = (
            df.groupby("date", as_index=False)["actual_cost"]
            .sum()
            .sort_values("date")
            .reset_index(drop=True)
        )
        daily_df["rolling_7d_mean"] = daily_df["actual_cost"].rolling(window=7, min_periods=1).mean()
        daily_df["rolling_7d_std"] = daily_df["actual_cost"].rolling(window=7, min_periods=1).std().fillna(0.0)
        daily_df["pct_change_1d"] = daily_df["actual_cost"].pct_change().fillna(0.0) * 100.0
        daily_df["day_of_week"] = pd.to_datetime(daily_df["date"]).dt.dayofweek
        daily_df["is_weekend"] = daily_df["day_of_week"].isin([5, 6])

        df["hour_bucket"] = pd.to_datetime(df["timestamp"]).dt.strftime("%Y-%m-%d %H:00")
        hourly_df = (
            df.groupby("hour_bucket", as_index=False)["actual_cost"]
            .sum()
            .sort_values("hour_bucket")
            .reset_index(drop=True)
        )

        return {
            "processed_records": valid_rows,
            "daily_aggregates": daily_df[["date", "actual_cost"]].to_dict(orient="records"),
            "hourly_aggregates": hourly_df.to_dict(orient="records"),
            "features": daily_df.to_dict(orient="records"),
            "stats": {
                "raw": len(raw_records),
                "valid": len(valid_rows),
                "duplicates_removed": duplicates_removed,
                "unattributed_count": unattributed_count,
            },
        }

    def ingest_and_store(self, db: Session, raw_records: List[Dict[str, Any]], account_id: str) -> Dict[str, Any]:
        result = self.process_records(raw_records, account_id=account_id)
        inserted = 0
        for rec in result["processed_records"]:
            res_part = rec["resource_id"] or "unattributed"
            natural_id = f"cost-{account_id}-{rec['date']}-{rec['service'].replace(' ', '_')}-{res_part[:24]}-{rec['granularity']}"
            existing = db.query(CostRecord).filter(CostRecord.id == natural_id).first()
            if existing:
                existing.actual_cost = rec["actual_cost"]
                existing.amortized_cost = rec["amortized_cost"]
                existing.cost_type = rec["cost_type"]
                existing.region = rec["region"]
            else:
                db.add(
                    CostRecord(
                        id=natural_id if len(natural_id) <= 128 else f"cost-{uuid.uuid4().hex[:16]}",
                        **rec,
                    )
                )
                inserted += 1
        db.commit()
        result["stats"]["inserted"] = inserted
        return result
