import csv
import gzip
import io
import datetime
import time
from typing import Optional, Dict, Any, List
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError, NoCredentialsError
from app.core.config import settings
from app.core.logging import logger

BOTO_RETRY_CONFIG = Config(
    retries={"max_attempts": 5, "mode": "adaptive"},
    connect_timeout=5,
    read_timeout=20,
)


class AWSConnectionError(Exception):
    """Raised when AWS STS or service validation fails."""


class AWSClientFactory:
    """
    Manages Boto3 clients with STS AssumeRole for cross-account AWS access.
    Uses temporary credentials, optional ExternalId, adaptive retries, and
    never exposes credentials or logs secret keys.
    """

    @staticmethod
    def get_session(
        role_arn: Optional[str] = None,
        external_id: Optional[str] = None,
        region_name: str = settings.AWS_DEFAULT_REGION,
        strict: bool = False,
    ) -> boto3.Session:
        if not role_arn:
            return boto3.Session(region_name=region_name)

        try:
            sts_client = boto3.client("sts", region_name=region_name, config=BOTO_RETRY_CONFIG)
            params: Dict[str, Any] = {
                "RoleArn": role_arn,
                "RoleSessionName": "IntelliCostFinOpsSession",
                "DurationSeconds": 3600,
            }
            if external_id:
                params["ExternalId"] = external_id

            assumed = sts_client.assume_role(**params)
            creds = assumed["Credentials"]
            return boto3.Session(
                aws_access_key_id=creds["AccessKeyId"],
                aws_secret_access_key=creds["SecretAccessKey"],
                aws_session_token=creds["SessionToken"],
                region_name=region_name,
            )
        except (ClientError, NoCredentialsError) as exc:
            if strict:
                raise AWSConnectionError(f"STS AssumeRole failed: {exc}") from exc
            logger.warning("STS AssumeRole unavailable; using default Boto3 session (%s)", type(exc).__name__)
            return boto3.Session(region_name=region_name)

    @classmethod
    def validate_connection(
        cls,
        role_arn: str,
        external_id: Optional[str] = None,
        region_name: str = settings.AWS_DEFAULT_REGION,
    ) -> Dict[str, Any]:
        """
        Validates STS AssumeRole + GetCallerIdentity without leaking secret material.
        """
        checked_at = datetime.datetime.now(datetime.timezone.utc).isoformat()
        try:
            session = cls.get_session(
                role_arn=role_arn,
                external_id=external_id,
                region_name=region_name,
                strict=True,
            )
            sts = session.client("sts", region_name=region_name, config=BOTO_RETRY_CONFIG)
            identity = sts.get_caller_identity()
            return {
                "valid": True,
                "account_id": identity.get("Account"),
                "caller_arn": identity.get("Arn"),
                "region": region_name,
                "checked_at": checked_at,
                "error": None,
            }
        except (AWSConnectionError, ClientError, NoCredentialsError) as exc:
            return {
                "valid": False,
                "account_id": None,
                "caller_arn": None,
                "region": region_name,
                "checked_at": checked_at,
                "error": str(exc),
            }

    @classmethod
    def get_cost_explorer(cls, role_arn: Optional[str] = None, external_id: Optional[str] = None, region_name: str = "us-east-1"):
        session = cls.get_session(role_arn=role_arn, external_id=external_id, region_name=region_name)
        return session.client("ce", region_name="us-east-1", config=BOTO_RETRY_CONFIG)

    @classmethod
    def get_cloudwatch(cls, role_arn: Optional[str] = None, external_id: Optional[str] = None, region_name: str = settings.AWS_DEFAULT_REGION):
        session = cls.get_session(role_arn=role_arn, external_id=external_id, region_name=region_name)
        return session.client("cloudwatch", region_name=region_name, config=BOTO_RETRY_CONFIG)

    @classmethod
    def get_ec2(cls, role_arn: Optional[str] = None, external_id: Optional[str] = None, region_name: str = settings.AWS_DEFAULT_REGION):
        session = cls.get_session(role_arn=role_arn, external_id=external_id, region_name=region_name)
        return session.client("ec2", region_name=region_name, config=BOTO_RETRY_CONFIG)

    @classmethod
    def get_s3(cls, role_arn: Optional[str] = None, external_id: Optional[str] = None, region_name: str = settings.AWS_DEFAULT_REGION):
        session = cls.get_session(role_arn=role_arn, external_id=external_id, region_name=region_name)
        return session.client("s3", region_name=region_name, config=BOTO_RETRY_CONFIG)

    @classmethod
    def get_rds(cls, role_arn: Optional[str] = None, external_id: Optional[str] = None, region_name: str = settings.AWS_DEFAULT_REGION):
        session = cls.get_session(role_arn=role_arn, external_id=external_id, region_name=region_name)
        return session.client("rds", region_name=region_name, config=BOTO_RETRY_CONFIG)

    @classmethod
    def get_cloudtrail(cls, role_arn: Optional[str] = None, external_id: Optional[str] = None, region_name: str = settings.AWS_DEFAULT_REGION):
        session = cls.get_session(role_arn=role_arn, external_id=external_id, region_name=region_name)
        return session.client("cloudtrail", region_name=region_name, config=BOTO_RETRY_CONFIG)


class AWSDataCollector:
    """
    Read-only AWS telemetry & billing collector supporting:
    - Cost Explorer (paginated)
    - CUR S3 CSV/GZIP exports
    - CloudWatch metrics (explicitly marks unavailable metrics)
    - EC2, EBS, S3, RDS inventory (paginated)
    - CloudTrail audit events
    """

    def __init__(
        self,
        role_arn: Optional[str] = None,
        external_id: Optional[str] = None,
        region: str = settings.AWS_DEFAULT_REGION,
        session: Optional[boto3.Session] = None,
    ):
        self.role_arn = role_arn
        self.external_id = external_id
        self.region = region
        self.session = session or AWSClientFactory.get_session(
            role_arn=role_arn,
            external_id=external_id,
            region_name=region,
        )

    def _client(self, service_name: str, region: Optional[str] = None):
        return self.session.client(
            service_name,
            region_name=region or self.region,
            config=BOTO_RETRY_CONFIG,
        )

    def collect_cost_explorer(
        self,
        start_date: str,
        end_date: str,
        granularity: str = "DAILY",
    ) -> Dict[str, Any]:
        ce = self._client("ce", region="us-east-1")
        records: List[Dict[str, Any]] = []
        errors: List[str] = []
        next_token: Optional[str] = None

        try:
            while True:
                kwargs: Dict[str, Any] = {
                    "TimePeriod": {"Start": start_date, "End": end_date},
                    "Granularity": granularity,
                    "Metrics": ["UnblendedCost", "AmortizedCost", "UsageQuantity"],
                    "GroupBy": [
                        {"Type": "DIMENSION", "Key": "SERVICE"},
                        {"Type": "DIMENSION", "Key": "REGION"},
                    ],
                }
                if next_token:
                    kwargs["NextPageToken"] = next_token

                resp = self._call_with_throttling_retry(lambda: ce.get_cost_and_usage(**kwargs))
                for bucket in resp.get("ResultsByTime", []):
                    date_val = bucket["TimePeriod"]["Start"]
                    for grp in bucket.get("Groups", []):
                        keys = grp.get("Keys", ["Unknown", self.region])
                        service_name = keys[0] if len(keys) > 0 else "Unknown"
                        region_name = keys[1] if len(keys) > 1 else self.region
                        metrics = grp.get("Metrics", {})
                        unblended = metrics.get("UnblendedCost", {})
                        amortized = metrics.get("AmortizedCost", {})
                        usage_q = metrics.get("UsageQuantity", {})
                        amount = float(unblended.get("Amount", 0.0) or 0.0)
                        amort_amt = float(amortized.get("Amount", amount) or amount)
                        records.append(
                            {
                                "date": date_val[:10],
                                "timestamp": date_val,
                                "service": service_name,
                                "region": region_name or self.region,
                                "resource_id": None,  # CE Service/Region grouping has no resource_id; never fabricated
                                "actual_cost": amount,
                                "amortized_cost": amort_amt,
                                "currency": unblended.get("Unit", "USD"),
                                "usage_quantity": float(usage_q.get("Amount", 0.0) or 0.0),
                                "cost_type": "ACTUAL" if amount >= 0 else "CREDIT",
                                "granularity": granularity,
                                "source_provider": "AWS_CE",
                                "is_synthetic": False,
                            }
                        )
                next_token = resp.get("NextPageToken")
                if not next_token:
                    break
        except (ClientError, NoCredentialsError) as exc:
            errors.append(f"Cost Explorer error: {exc}")

        return {
            "records": records,
            "errors": errors,
            "collected_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "freshness_note": "AWS Cost Explorer data typically reflects a 12-24 hour billing delay.",
        }

    def collect_cur_from_s3(self, bucket: str, prefix: str = "", max_files: int = 5) -> Dict[str, Any]:
        """Ingests CSV / GZIP AWS Cost and Usage Report files from S3."""
        s3 = self._client("s3")
        records: List[Dict[str, Any]] = []
        errors: List[str] = []
        files_processed = 0

        try:
            paginator = s3.get_paginator("list_objects_v2")
            for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
                for obj in page.get("Contents", []):
                    key = obj["Key"]
                    if not (key.endswith(".csv") or key.endswith(".csv.gz")):
                        continue
                    if files_processed >= max_files:
                        break
                    body_bytes = s3.get_object(Bucket=bucket, Key=key)["Body"].read()
                    if key.endswith(".gz"):
                        text_data = gzip.decompress(body_bytes).decode("utf-8", errors="replace")
                    else:
                        text_data = body_bytes.decode("utf-8", errors="replace")

                    reader = csv.DictReader(io.StringIO(text_data))
                    for row in reader:
                        line_type = row.get("lineItem/LineItemType", "Usage")
                        cost_type = "CREDIT" if line_type in ("Credit", "Refund", "EdpDiscount") else "ACTUAL"
                        raw_cost = float(row.get("lineItem/UnblendedCost") or 0.0)
                        amort_cost = float(row.get("lineItem/AmortizedCost") or raw_cost)
                        start_ts = row.get("lineItem/UsageStartDate") or datetime.datetime.now(datetime.timezone.utc).isoformat()
                        records.append(
                            {
                                "date": start_ts[:10],
                                "timestamp": start_ts,
                                "service": row.get("lineItem/ProductCode") or "Other",
                                "region": row.get("product/region") or self.region,
                                "resource_id": row.get("lineItem/ResourceId") or None,
                                "actual_cost": raw_cost,
                                "amortized_cost": amort_cost,
                                "currency": row.get("lineItem/CurrencyCode") or "USD",
                                "usage_quantity": float(row.get("lineItem/UsageAmount") or 0.0),
                                "usage_type": row.get("lineItem/UsageType"),
                                "cost_type": cost_type,
                                "granularity": "HOURLY",
                                "source_provider": "AWS_CUR",
                                "is_synthetic": False,
                            }
                        )
                    files_processed += 1
        except (ClientError, NoCredentialsError) as exc:
            errors.append(f"CUR S3 ingestion error: {exc}")

        return {
            "records": records,
            "files_processed": files_processed,
            "errors": errors,
            "collected_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "freshness_note": "AWS CUR exports refresh 1-3 times daily in S3.",
        }

    def collect_ec2_and_ebs(self) -> Dict[str, Any]:
        ec2 = self._client("ec2")
        resources: List[Dict[str, Any]] = []
        errors: List[str] = []

        # EC2 Instances (paginated)
        try:
            inst_paginator = ec2.get_paginator("describe_instances")
            for page in inst_paginator.paginate():
                for res in page.get("Reservations", []):
                    for inst in res.get("Instances", []):
                        tags = {t["Key"]: t["Value"] for t in inst.get("Tags", []) if "Key" in t}
                        resources.append(
                            {
                                "id": inst["InstanceId"],
                                "service": "Amazon EC2",
                                "resource_type": "AWS::EC2::Instance",
                                "name": tags.get("Name") or inst["InstanceId"],
                                "region": self.region,
                                "state": inst.get("State", {}).get("Name", "unknown"),
                                "configuration": {
                                    "instance_type": inst.get("InstanceType"),
                                    "launch_time": inst.get("LaunchTime").isoformat() if inst.get("LaunchTime") else None,
                                    "az": inst.get("Placement", {}).get("AvailabilityZone"),
                                },
                                "tags": tags,
                                "is_synthetic": False,
                            }
                        )
        except (ClientError, NoCredentialsError) as exc:
            errors.append(f"EC2 describe_instances error: {exc}")

        # EBS Volumes (paginated)
        try:
            vol_paginator = ec2.get_paginator("describe_volumes")
            for page in vol_paginator.paginate():
                for vol in page.get("Volumes", []):
                    tags = {t["Key"]: t["Value"] for t in vol.get("Tags", []) if "Key" in t}
                    resources.append(
                        {
                            "id": vol["VolumeId"],
                            "service": "Amazon EBS",
                            "resource_type": "AWS::EBS::Volume",
                            "name": tags.get("Name") or vol["VolumeId"],
                            "region": self.region,
                            "state": vol.get("State", "unknown"),
                            "configuration": {
                                "size_gb": vol.get("Size"),
                                "volume_type": vol.get("VolumeType"),
                                "iops": vol.get("Iops"),
                                "attachments": len(vol.get("Attachments", [])),
                            },
                            "tags": tags,
                            "is_synthetic": False,
                        }
                    )
        except (ClientError, NoCredentialsError) as exc:
            errors.append(f"EC2 describe_volumes error: {exc}")

        # Elastic IPs
        try:
            addrs = ec2.describe_addresses().get("Addresses", [])
            for addr in addrs:
                alloc_id = addr.get("AllocationId") or addr.get("PublicIp")
                if not alloc_id:
                    continue
                is_attached = bool(addr.get("AssociationId") or addr.get("InstanceId"))
                resources.append(
                    {
                        "id": alloc_id,
                        "service": "Amazon EC2",
                        "resource_type": "AWS::EC2::EIP",
                        "name": addr.get("PublicIp") or alloc_id,
                        "region": self.region,
                        "state": "associated" if is_attached else "unassociated",
                        "configuration": {
                            "public_ip": addr.get("PublicIp"),
                            "association_id": addr.get("AssociationId"),
                        },
                        "tags": {},
                        "is_synthetic": False,
                    }
                )
        except (ClientError, NoCredentialsError) as exc:
            errors.append(f"EC2 describe_addresses error: {exc}")

        return {"resources": resources, "errors": errors}

    def collect_s3_and_rds(self) -> Dict[str, Any]:
        s3 = self._client("s3")
        rds = self._client("rds")
        resources: List[Dict[str, Any]] = []
        errors: List[str] = []

        try:
            buckets = s3.list_buckets().get("Buckets", [])
            for b in buckets:
                bname = b["Name"]
                b_region = self.region
                has_lifecycle = False
                try:
                    loc = s3.get_bucket_location(Bucket=bname).get("LocationConstraint")
                    b_region = loc or "us-east-1"
                except ClientError:
                    pass
                try:
                    lc = s3.get_bucket_lifecycle_configuration(Bucket=bname)
                    has_lifecycle = bool(lc.get("Rules"))
                except ClientError:
                    has_lifecycle = False

                resources.append(
                    {
                        "id": bname,
                        "service": "Amazon S3",
                        "resource_type": "AWS::S3::Bucket",
                        "name": bname,
                        "region": b_region,
                        "state": "active",
                        "configuration": {"has_lifecycle": has_lifecycle},
                        "tags": {},
                        "is_synthetic": False,
                    }
                )
        except (ClientError, NoCredentialsError) as exc:
            errors.append(f"S3 list_buckets error: {exc}")

        try:
            rds_paginator = rds.get_paginator("describe_db_instances")
            for page in rds_paginator.paginate():
                for db_inst in page.get("DBInstances", []):
                    resources.append(
                        {
                            "id": db_inst["DBInstanceIdentifier"],
                            "service": "Amazon RDS",
                            "resource_type": "AWS::RDS::DBInstance",
                            "name": db_inst["DBInstanceIdentifier"],
                            "region": self.region,
                            "state": db_inst.get("DBInstanceStatus", "unknown"),
                            "configuration": {
                                "instance_class": db_inst.get("DBInstanceClass"),
                                "engine": db_inst.get("Engine"),
                                "allocated_storage_gb": db_inst.get("AllocatedStorage"),
                                "multi_az": db_inst.get("MultiAZ", False),
                            },
                            "tags": {},
                            "is_synthetic": False,
                        }
                    )
        except (ClientError, NoCredentialsError) as exc:
            errors.append(f"RDS describe_db_instances error: {exc}")

        return {"resources": resources, "errors": errors}

    def collect_cloudwatch_metrics(
        self,
        resource_id: str,
        service: str = "Amazon EC2",
        hours: int = 24,
    ) -> Dict[str, Any]:
        cw = self._client("cloudwatch")
        end_time = datetime.datetime.now(datetime.timezone.utc)
        start_time = end_time - datetime.timedelta(hours=hours)

        if "RDS" in service:
            namespace = "AWS/RDS"
            dim_name = "DBInstanceIdentifier"
            metric_names = ["CPUUtilization", "DatabaseConnections", "FreeStorageSpace"]
        else:
            namespace = "AWS/EC2"
            dim_name = "InstanceId"
            metric_names = ["CPUUtilization", "NetworkOut", "NetworkIn", "DiskReadOps"]

        datapoints_out: List[Dict[str, Any]] = []
        unavailable_metrics: List[str] = []
        errors: List[str] = []

        for metric_name in metric_names:
            try:
                resp = cw.get_metric_statistics(
                    Namespace=namespace,
                    MetricName=metric_name,
                    Dimensions=[{"Name": dim_name, "Value": resource_id}],
                    StartTime=start_time,
                    EndTime=end_time,
                    Period=3600,
                    Statistics=["Average"],
                )
                pts = sorted(resp.get("Datapoints", []), key=lambda x: x["Timestamp"])
                if not pts:
                    unavailable_metrics.append(metric_name)
                for pt in pts:
                    datapoints_out.append(
                        {
                            "resource_id": resource_id,
                            "metric_name": metric_name,
                            "timestamp": pt["Timestamp"],
                            "value": round(float(pt["Average"]), 4),
                            "unit": pt.get("Unit", "None"),
                            "is_available": True,
                            "is_synthetic": False,
                        }
                    )
            except (ClientError, NoCredentialsError) as exc:
                unavailable_metrics.append(metric_name)
                errors.append(f"CloudWatch {metric_name} unavailable: {exc}")

        return {
            "datapoints": datapoints_out,
            "unavailable_metrics": unavailable_metrics,
            "errors": errors,
        }

    def collect_cloudtrail_events(self, resource_id: Optional[str] = None, hours: int = 72) -> Dict[str, Any]:
        ct = self._client("cloudtrail")
        end_time = datetime.datetime.now(datetime.timezone.utc)
        start_time = end_time - datetime.timedelta(hours=hours)
        events_out: List[Dict[str, Any]] = []
        errors: List[str] = []

        try:
            kwargs: Dict[str, Any] = {"StartTime": start_time, "EndTime": end_time, "MaxResults": 25}
            if resource_id:
                kwargs["LookupAttributes"] = [{"AttributeKey": "ResourceName", "AttributeValue": resource_id}]
            resp = ct.lookup_events(**kwargs)
            for ev in resp.get("Events", []):
                events_out.append(
                    {
                        "event_name": ev.get("EventName", "UnknownEvent"),
                        "event_source": ev.get("EventSource", "aws.amazonaws.com"),
                        "user_identity": ev.get("Username") or "aws-iam-principal",
                        "event_time": ev.get("EventTime") or end_time,
                        "resource_id": resource_id,
                        "details": f"CloudTrail event {ev.get('EventName')} recorded on {ev.get('EventSource')}",
                        "is_synthetic": False,
                    }
                )
        except (ClientError, NoCredentialsError) as exc:
            errors.append(f"CloudTrail unavailable: {exc}")

        return {"events": events_out, "errors": errors}

    @staticmethod
    def _call_with_throttling_retry(fn, max_retries: int = 3):
        delay = 0.25
        for attempt in range(max_retries):
            try:
                return fn()
            except ClientError as exc:
                code = exc.response.get("Error", {}).get("Code", "")
                if code in ("Throttling", "ThrottlingException", "RequestLimitExceeded") and attempt < max_retries - 1:
                    time.sleep(delay)
                    delay *= 2
                    continue
                raise
