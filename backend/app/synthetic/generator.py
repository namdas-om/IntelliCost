import csv
import datetime
import math
import os
import random
from typing import Dict, Any, List, Tuple
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models import (
    Organization,
    OrganizationSettings,
    User,
    CloudAccount,
    CloudResource,
    CostRecord,
    UsageMetric,
    CloudEvent,
    AnomalyRecord,
    RootCauseResult,
    Recommendation,
    ApprovalRequest,
    RemediationLog,
    SavingsRecord,
    ModelVersion,
    Notification,
    utcnow,
)
from app.core.security import hash_password


class SyntheticDataGenerator:
    """
    Generates high-fidelity synthetic cloud billing and telemetry data across
    N>=90 days covering all 10 FinOps scenarios:
      1. Normal cloud expenditure
      2. Sudden EC2 cost spike
      3. Idle EC2 instance
      4. Unused EBS volume
      5. Increasing S3 costs
      6. Unexpected network transfer
      7. Unexpected resource creation
      8. Seasonal expenditure (weekday/weekend cycles)
      9. Gradual cost increase
     10. Sudden usage drop
    """

    def __init__(self, seed: int = 42, days: int = 90):
        self.seed = seed
        self.days = max(30, days)
        self.rng = random.Random(seed)

    def generate_labeled_benchmark(self) -> Tuple[List[str], List[float], List[bool], List[str]]:
        """
        Generates a deterministic labeled synthetic time-series for ML evaluation
        (Precision, Recall, F1, FPR, Detection Latency).
        """
        now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
        dates: List[str] = []
        costs: List[float] = []
        labels: List[bool] = []
        scenarios: List[str] = []

        for day_offset in range(self.days - 1, -1, -1):
            dt = now - datetime.timedelta(days=day_offset)
            dates.append(dt.strftime("%Y-%m-%d"))
            is_weekend = dt.weekday() in (5, 6)
            drift = 1.0 + ((self.days - day_offset) * 0.0018)
            noise = self.rng.uniform(-35.0, 35.0)
            base = (920.0 if is_weekend else 1240.0) * drift + noise

            is_anom = False
            scenario = "normal_seasonal"
            if day_offset == 6:
                base += 1650.0
                is_anom = True
                scenario = "sudden_ec2_spike"
            elif day_offset == 2:
                base += 1180.0
                is_anom = True
                scenario = "unexpected_network_egress"
            elif day_offset == 22:
                base += 1420.0
                is_anom = True
                scenario = "unexpected_resource_creation"
            elif day_offset == 35:
                base *= 0.25
                is_anom = True
                scenario = "sudden_usage_drop"

            costs.append(round(max(50.0, base), 2))
            labels.append(is_anom)
            scenarios.append(scenario)

        return dates, costs, labels, scenarios

    def generate_all(
        self,
        db: Session,
        organization_name: str = "VIT",
        days: int | None = None,
    ) -> Dict[str, int]:
        num_days = days or self.days

        # 1. Organization, Settings & Users
        org = db.query(Organization).first()
        if not org:
            org = Organization(id="org-enterprise-1", name=organization_name)
            db.add(org)
            db.commit()
        elif org.id == "org-enterprise-1" and org.name == "Acme Cloud Enterprises":
            org.name = organization_name
            db.commit()

        org_settings = db.query(OrganizationSettings).filter(OrganizationSettings.organization_id == org.id).first()
        if not org_settings:
            db.add(
                OrganizationSettings(
                    id="settings-enterprise-1",
                    organization_id=org.id,
                    iqr_multiplier=2.0,
                    contamination_rate=0.05,
                    forecast_horizon_days=14,
                    monthly_budget_usd=45000.0,
                    default_dry_run=True,
                )
            )
            db.commit()

        user = db.query(User).filter(User.email == "lead.finops@enterprise.corp").first()
        if not user:
            db.add(
                User(
                    id="usr-928371",
                    email="lead.finops@enterprise.corp",
                    hashed_password=hash_password("demo-password-123"),
                    full_name="Om Namdas",
                    role="FINOPS_ENGINEER",
                    organization_id=org.id,
                )
            )
            db.commit()

        company_user = db.query(User).filter(User.email == "company@enterprise.corp").first()
        if not company_user:
            db.add(
                User(
                    id="usr-company-1",
                    email="company@enterprise.corp",
                    hashed_password=hash_password("company-demo-123"),
                    full_name="VIT Executive Portal",
                    role="VIEWER",
                    organization_id=org.id,
                )
            )
            db.commit()
        elif company_user.full_name == "Acme Executive Portal":
            company_user.full_name = "VIT Executive Portal"
            db.commit()

        # 2. Cloud Accounts (Real AWS + Clearly Marked Multi-Cloud Simulators)
        accounts_data = [
            ("acc-1", "AWS Production (Core-Infra)", "AWS", "123456789012", "us-east-1", True),
            ("acc-2", "AWS Staging & Data Engineering", "AWS", "987654321098", "us-west-2", True),
            ("acc-3", "AWS Sandbox & ML Training", "AWS", "556677889900", "eu-west-1", False),
            ("acc-azure-1", "Microsoft Azure (Simulated Demo)", "AZURE", "sub-vit-azure-01", "eastus", False),
            ("acc-gcp-1", "Google Cloud Platform (Simulated Demo)", "GCP", "vit-gcp-prod-01", "us-central1", False),
            ("acc-openstack-1", "OpenStack Private Cloud (Simulated Demo)", "OPENSTACK", "os-vit-cluster-01", "dc-pune-1", False),
        ]
        accounts = []
        for acc_id, name, provider, ext_acc_id, region, remediation_allowed in accounts_data:
            acc = db.query(CloudAccount).filter(CloudAccount.id == acc_id).first()
            if not acc:
                acc = CloudAccount(
                    id=acc_id,
                    organization_id=org.id,
                    name=name,
                    provider=provider,
                    account_id=ext_acc_id,
                    role_arn=(
                        f"arn:aws:iam::{ext_acc_id}:role/IntelliCostReadOnlyRole"
                        if provider == "AWS"
                        else f"simulated://{provider.lower()}/{ext_acc_id}"
                    ),
                    external_id="intellicost-finops-auth-v1",
                    region=region,
                    status="CONNECTED",
                    read_only=True,
                    remediation_allowed=remediation_allowed,
                    last_sync_at=utcnow(),
                )
                db.add(acc)
                db.commit()
            accounts.append(acc)

        primary_account = accounts[0]
        staging_account = accounts[1]
        sandbox_account = accounts[2]
        azure_account = accounts[3]
        gcp_account = accounts[4]
        openstack_account = accounts[5]

        # 3. Cloud Resources across Providers, Regions & Accounts
        resources_specs = [
            ("i-08a9f4c32e5b7a110", primary_account.id, "Amazon EC2", "AWS::EC2::Instance", "prod-analytics-worker-c5.9xlarge", "us-east-1", "running", 1116.90, {"instance_type": "c5.9xlarge"}),
            ("i-03fa2110c9d78e31b", primary_account.id, "Amazon EC2", "AWS::EC2::Instance", "prod-api-gateway-node", "us-east-1", "running", 367.92, {"instance_type": "r5.2xlarge"}),
            ("i-029ef3112a45bc89d", primary_account.id, "Amazon EC2", "AWS::EC2::Instance", "api-gateway-core-proxy", "us-east-1", "running", 198.56, {"instance_type": "c6g.2xlarge"}),
            ("i-09f123bc8911de45f", sandbox_account.id, "Amazon EC2", "AWS::EC2::Instance", "ml-inference-cluster-node", "eu-west-1", "running", 2240.00, {"instance_type": "p3.8xlarge"}),
            ("vol-0f4b38cd991a021", primary_account.id, "Amazon EBS", "AWS::EBS::Volume", "unattached-db-backup-vol-3tb", "us-east-1", "available", 310.00, {"size_gb": 3000, "volume_type": "io2", "type": "io2"}),
            ("s3-raw-event-telemetry-logs", primary_account.id, "Amazon S3", "AWS::S3::Bucket", "event-telemetry-raw", "us-east-1", "active", 966.00, {"tier": "Standard", "has_lifecycle": False}),
            ("db-staging-aurora-writer", staging_account.id, "Amazon RDS", "AWS::RDS::DBInstance", "staging-aurora-pg", "us-west-2", "available", 350.40, {"instance_class": "db.r5.xlarge", "engine": "aurora-postgresql"}),
            ("eipalloc-03c14a2b910", primary_account.id, "Amazon EC2", "AWS::EC2::EIP", "unused-marketing-demo-ip", "us-east-1", "unassociated", 3.65, {}),
            # Simulated Multi-Cloud Resources
            ("vm-azure-analytics-01", azure_account.id, "Azure Virtual Machines", "Azure::Compute::VM", "vit-azure-etl-worker", "eastus", "running", 540.00, {"vm_size": "Standard_D8s_v4"}),
            ("st-azure-cold-logs", azure_account.id, "Azure Storage", "Azure::Storage::Blob", "vitazureauditblob", "eastus", "active", 185.00, {"tier": "Hot"}),
            ("gce-ml-worker-01", gcp_account.id, "Google Compute Engine", "GCP::Compute::Instance", "vit-gcp-training-vm", "us-central1", "running", 620.00, {"machine_type": "n2-standard-16"}),
            ("gcs-vit-datalake", gcp_account.id, "Google Cloud Storage", "GCP::Storage::Bucket", "vit-datalake-archive", "us-central1", "active", 142.00, {"storage_class": "STANDARD"}),
            ("nova-compute-gpu-01", openstack_account.id, "OpenStack Nova", "OpenStack::Nova::Server", "vit-onprem-nova-gpu", "dc-pune-1", "active", 290.00, {"flavor": "gpu.large"}),
            ("cinder-vol-archive-01", openstack_account.id, "OpenStack Cinder", "OpenStack::Cinder::Volume", "vit-cinder-backup-2tb", "dc-pune-1", "available", 95.00, {"size_gb": 2000}),
        ]

        for res_id, acc_id, svc, res_type, name, region, state, m_cost, config in resources_specs:
            res = db.query(CloudResource).filter(CloudResource.id == res_id).first()
            if not res:
                db.add(
                    CloudResource(
                        id=res_id,
                        account_id=acc_id,
                        service=svc,
                        resource_type=res_type,
                        name=name,
                        region=region,
                        state=state,
                        monthly_cost_usd=m_cost,
                        configuration=config,
                        tags={"Environment": "Production" if acc_id == "acc-1" else "Staging", "Owner": "FinOps"},
                        is_synthetic=True,
                    )
                )
            else:
                res.monthly_cost_usd = m_cost
                res.region = region
                res.account_id = acc_id
        db.commit()

        # 4. 90-Day Cost Records covering all 10 FinOps scenarios
        existing_costs = db.query(CostRecord).filter(CostRecord.account_id == primary_account.id).count()
        max_aws_date = (
            db.query(func.max(CostRecord.date))
            .filter(CostRecord.account_id == primary_account.id, CostRecord.is_synthetic == True)
            .scalar()
        )
        stale_cutoff = (utcnow() - datetime.timedelta(days=2)).strftime("%Y-%m-%d")
        if existing_costs < 60 or (max_aws_date and max_aws_date < stale_cutoff):
            if max_aws_date and max_aws_date < stale_cutoff:
                db.query(CostRecord).filter(
                    CostRecord.account_id.in_([primary_account.id, staging_account.id, sandbox_account.id]),
                    CostRecord.is_synthetic == True,
                ).delete(synchronize_session=False)
                db.commit()
            now = utcnow()
            for day_offset in range(num_days - 1, -1, -1):
                date_dt = now - datetime.timedelta(days=day_offset)
                date_str = date_dt.strftime("%Y-%m-%d")
                is_weekend = date_dt.weekday() in (5, 6)

                # Scenario 1 & 8 & 9: Normal baseline + seasonal weekday/weekend + gradual drift
                drift_factor = 1.0 + ((num_days - day_offset) * 0.002)
                base_spend = (850.0 if is_weekend else 1200.0) * drift_factor + self.rng.uniform(-25.0, 25.0)

                ec2_spend = base_spend * 0.44
                rds_spend = base_spend * 0.23
                s3_spend = base_spend * 0.14
                net_spend = base_spend * 0.11
                ebs_spend = base_spend * 0.08

                # Scenario 2: Sudden EC2 cost spike 6 days ago
                if day_offset == 6:
                    ec2_spend += 1550.0
                # Scenario 6: Unexpected network transfer spike 2 days ago
                if day_offset == 2:
                    net_spend += 980.0
                # Scenario 5: Increasing S3 storage costs over last 14 days
                if day_offset < 14:
                    s3_spend += (14 - day_offset) * 18.0
                # Scenario 7: Unexpected sandbox GPU instance creation 22 days ago
                if day_offset <= 22:
                    sandbox_gpu = 95.0 if day_offset > 15 else 35.0
                else:
                    sandbox_gpu = 18.0
                # Scenario 10: Sudden usage drop on staging 35 days ago
                if day_offset == 35:
                    rds_spend *= 0.25

                services_map = [
                    (primary_account.id, "Amazon EC2", ec2_spend, "i-08a9f4c32e5b7a110", "us-east-1"),
                    (staging_account.id, "Amazon RDS", rds_spend, "db-staging-aurora-writer", "us-west-2"),
                    (primary_account.id, "Amazon S3", s3_spend, "s3-raw-event-telemetry-logs", "us-east-1"),
                    (primary_account.id, "AWS Data Transfer", net_spend, None, "us-east-1"),
                    (primary_account.id, "Amazon EBS", ebs_spend, "vol-0f4b38cd991a021", "us-east-1"),
                    (sandbox_account.id, "Amazon EC2", sandbox_gpu, "i-09f123bc8911de45f", "eu-west-1"),
                ]

                for acc_id, svc, amount, r_id, reg in services_map:
                    rec_id = f"cost-{acc_id}-{date_str}-{svc.replace(' ', '_')}"
                    if not db.query(CostRecord).filter(CostRecord.id == rec_id).first():
                        db.add(
                            CostRecord(
                                id=rec_id,
                                account_id=acc_id,
                                service=svc,
                                resource_id=r_id,
                                region=reg,
                                date=date_str,
                                timestamp=date_dt,
                                granularity="DAILY",
                                actual_cost=round(amount, 2),
                                amortized_cost=round(amount, 2),
                                original_currency="USD",
                                original_cost=round(amount, 2),
                                currency="USD",
                                cost_type="SYNTHETIC",
                                source_provider="SYNTHETIC",
                                is_synthetic=True,
                            )
                        )
            db.commit()

        # 4b. Multi-Cloud Synthetic Cost Records (Azure, GCP, OpenStack)
        if db.query(CostRecord).filter(CostRecord.account_id == azure_account.id).count() < 30:
            now = utcnow()
            for day_offset in range(num_days - 1, -1, -1):
                date_dt = now - datetime.timedelta(days=day_offset)
                date_str = date_dt.strftime("%Y-%m-%d")
                is_weekend = date_dt.weekday() in (5, 6)
                wk_scale = 0.78 if is_weekend else 1.0

                azure_vm = 165.0 * wk_scale + self.rng.uniform(-10.0, 12.0) + (240.0 if day_offset == 3 else 0.0)
                azure_st = 42.0 + self.rng.uniform(-3.0, 4.0)
                gcp_gce = 148.0 * wk_scale + self.rng.uniform(-8.0, 10.0) + (195.0 if day_offset == 4 else 0.0)
                gcp_gcs = 35.0 + self.rng.uniform(-2.0, 3.0)
                os_nova = 92.0 * wk_scale + self.rng.uniform(-5.0, 6.0)
                os_cinder = 28.0 + self.rng.uniform(-1.5, 2.0)

                mc_services = [
                    (azure_account.id, "Azure Virtual Machines", azure_vm, "vm-azure-analytics-01", "eastus"),
                    (azure_account.id, "Azure Storage", azure_st, "st-azure-cold-logs", "eastus"),
                    (gcp_account.id, "Google Compute Engine", gcp_gce, "gce-ml-worker-01", "us-central1"),
                    (gcp_account.id, "Google Cloud Storage", gcp_gcs, "gcs-vit-datalake", "us-central1"),
                    (openstack_account.id, "OpenStack Nova", os_nova, "nova-compute-gpu-01", "dc-pune-1"),
                    (openstack_account.id, "OpenStack Cinder", os_cinder, "cinder-vol-archive-01", "dc-pune-1"),
                ]
                for acc_id, svc, amount, r_id, reg in mc_services:
                    rec_id = f"cost-{acc_id}-{date_str}-{svc.replace(' ', '_')}"
                    if not db.query(CostRecord).filter(CostRecord.id == rec_id).first():
                        db.add(
                            CostRecord(
                                id=rec_id,
                                account_id=acc_id,
                                service=svc,
                                resource_id=r_id,
                                region=reg,
                                date=date_str,
                                timestamp=date_dt,
                                granularity="DAILY",
                                actual_cost=round(amount, 2),
                                amortized_cost=round(amount, 2),
                                original_currency="USD",
                                original_cost=round(amount, 2),
                                currency="USD",
                                cost_type="SYNTHETIC",
                                source_provider="SYNTHETIC",
                                is_synthetic=True,
                            )
                        )
            db.commit()

        # 5. Usage Metrics & CloudTrail Events (if empty)
        if db.query(UsageMetric).count() == 0:
            now = utcnow()
            for hr_offset in range(72, -1, -4):
                ts = now - datetime.timedelta(hours=hr_offset)
                # Idle c5.9xlarge (Scenario 3)
                cpu_idle = 88.4 if hr_offset >= 68 else round(0.3 + self.rng.uniform(0.0, 0.3), 2)
                db.add(UsageMetric(id=f"um-idle-cpu-{hr_offset}", account_id=primary_account.id, resource_id="i-08a9f4c32e5b7a110", metric_name="CPUUtilization", timestamp=ts, value=cpu_idle, unit="Percent", is_synthetic=True))
                db.add(UsageMetric(id=f"um-idle-net-{hr_offset}", account_id=primary_account.id, resource_id="i-08a9f4c32e5b7a110", metric_name="NetworkOut", timestamp=ts, value=0.05 if hr_offset < 68 else 4.2, unit="Gigabytes", is_synthetic=True))

                # Overprovisioned r5.2xlarge
                db.add(UsageMetric(id=f"um-over-cpu-{hr_offset}", account_id=primary_account.id, resource_id="i-03fa2110c9d78e31b", metric_name="CPUUtilization", timestamp=ts, value=round(10.5 + self.rng.uniform(-2.0, 3.5), 2), unit="Percent", is_synthetic=True))

                # Healthy steady proxy c6g.2xlarge (Savings Plan candidate)
                db.add(UsageMetric(id=f"um-steady-cpu-{hr_offset}", account_id=primary_account.id, resource_id="i-029ef3112a45bc89d", metric_name="CPUUtilization", timestamp=ts, value=round(58.0 + self.rng.uniform(-6.0, 8.0), 2), unit="Percent", is_synthetic=True))

                # Overprovisioned RDS
                db.add(UsageMetric(id=f"um-rds-cpu-{hr_offset}", account_id=staging_account.id, resource_id="db-staging-aurora-writer", metric_name="CPUUtilization", timestamp=ts, value=round(11.0 + self.rng.uniform(-2.0, 3.0), 2), unit="Percent", is_synthetic=True))

                # S3 growing storage & egress
                db.add(UsageMetric(id=f"um-s3-sz-{hr_offset}", account_id=primary_account.id, resource_id="s3-raw-event-telemetry-logs", metric_name="StorageBytesGB", timestamp=ts, value=round(32000 + (72 - hr_offset) * 180, 1), unit="Gigabytes", is_synthetic=True))
                db.add(UsageMetric(id=f"um-s3-egress-{hr_offset}", account_id=primary_account.id, resource_id="s3-raw-event-telemetry-logs", metric_name="NetworkOut", timestamp=ts, value=480.0 if hr_offset in (48, 44) else 18.0, unit="Gigabytes", is_synthetic=True))
            db.commit()

        if db.query(CloudEvent).count() == 0:
            now = utcnow()
            events_seed = [
                ("evt-1", primary_account.id, "i-08a9f4c32e5b7a110", "RunInstances", "ec2.amazonaws.com", "arn:aws:iam::123456789012:user/d.morales", "Launched 1x c5.9xlarge without auto-shutdown tag.", 3),
                ("evt-2", primary_account.id, "vol-0f4b38cd991a021", "DetachVolume", "ec2.amazonaws.com", "auto-cleanup-pipeline", "Volume detached after ephemeral host termination; deletion skipped.", 14),
                ("evt-3", sandbox_account.id, "i-09f123bc8911de45f", "RunInstances", "ec2.amazonaws.com", "arn:aws:iam::556677889900:user/ml-train", "Unexpected GPU p3.8xlarge launch in eu-west-1.", 22),
                ("evt-4", staging_account.id, "db-staging-aurora-writer", "ModifyDBInstance", "rds.amazonaws.com", "arn:aws:iam::987654321098:user/ci-deployer", "Scaled staging Aurora cluster writer without downscale schedule.", 5),
            ]
            for eid, acc_id, rid, ename, esrc, uid, det, d_ago in events_seed:
                db.add(
                    CloudEvent(
                        id=eid,
                        account_id=acc_id,
                        resource_id=rid,
                        event_name=ename,
                        event_source=esrc,
                        user_identity=uid,
                        details=det,
                        event_time=now - datetime.timedelta(days=d_ago),
                        is_synthetic=True,
                    )
                )
            db.commit()

        if not db.query(CloudEvent).filter(CloudEvent.id == "evt-5").first():
            now = utcnow()
            mc_events = [
                ("evt-5", azure_account.id, "vm-azure-analytics-01", "Microsoft.Compute/virtualMachines/write", "azure.management.com", "spn-vit-etl-pipeline", "Auto-scaled Azure VMStandard_D8s_v4 cluster for synthetic demo spike.", 3),
                ("evt-6", gcp_account.id, "gce-ml-worker-01", "v1.compute.instances.insert", "compute.googleapis.com", "svc-vit-ml@vit-gcp.iam.gserviceaccount.com", "Provisioned additional n2-standard-16 worker in us-central1 (simulated).", 4),
                ("evt-7", openstack_account.id, "cinder-vol-archive-01", "volume.detach.end", "cinder.vit.private", "admin@openstack.vit", "Detached OpenStack Cinder 2TB volume; pending archive review.", 6),
            ]
            for eid, acc_id, rid, ename, esrc, uid, det, d_ago in mc_events:
                db.add(
                    CloudEvent(
                        id=eid,
                        account_id=acc_id,
                        resource_id=rid,
                        event_name=ename,
                        event_source=esrc,
                        user_identity=uid,
                        details=det,
                        event_time=now - datetime.timedelta(days=d_ago),
                        is_synthetic=True,
                    )
                )
            db.commit()

        # 6. Anomalies & RCA
        anom_seeds = [
            ("anom-9041", primary_account.id, "Amazon EC2", "i-08a9f4c32e5b7a110", 648.2, 82.0, 0.94, "CRITICAL", "INVESTIGATING", "Sudden 690% cost spike on idle compute instance running 0.4% CPU over past 72h.", 1),
            ("anom-9042", primary_account.id, "AWS Data Transfer", "s3-raw-event-telemetry-logs", 512.0, 65.0, 0.89, "CRITICAL", "DETECTED", "Massive inter-region data egress to eu-west-1 outside scheduled pipeline sync.", 2),
            ("anom-9043", primary_account.id, "Amazon EBS", "vol-0f4b38cd991a021", 310.0, 0.0, 0.78, "HIGH", "DETECTED", "Unattached io2 3,000 GB volume accruing provisioned IOPS billing with zero I/O.", 3),
            ("anom-9044", staging_account.id, "Amazon RDS", "db-staging-aurora-writer", 480.0, 195.0, 0.72, "MEDIUM", "RESOLVED", "Nightly batch job left read-replica scale-out policy locked at max capacity.", 4),
            ("anom-9045", primary_account.id, "Amazon S3", "s3-raw-event-telemetry-logs", 390.5, 180.0, 0.65, "MEDIUM", "INVESTIGATING", "Non-current object accumulation without S3 lifecycle expiration rule.", 5),
            ("anom-9046", azure_account.id, "Azure Virtual Machines", "vm-azure-analytics-01", 405.0, 165.0, 0.82, "HIGH", "DETECTED", "[Simulated] Azure VM ETL worker surged 145% above 30-day rolling baseline.", 3),
            ("anom-9047", gcp_account.id, "Google Compute Engine", "gce-ml-worker-01", 343.0, 148.0, 0.74, "MEDIUM", "DETECTED", "[Simulated] Preemptible fallback to on-demand n2-standard-16 workers in us-central1.", 4),
        ]
        for aid, acc_id, svc, rid, act, exp, score, sev, st, summ, d_ago in anom_seeds:
            if not db.query(AnomalyRecord).filter(AnomalyRecord.id == aid).first():
                dev_abs = round(act - exp, 2)
                dev_pct = round(((act - exp) / max(exp, 1.0)) * 100.0, 1)
                db.add(
                    AnomalyRecord(
                        id=aid,
                        account_id=acc_id,
                        service=svc,
                        resource_id=rid,
                        detected_at=utcnow() - datetime.timedelta(days=d_ago),
                        actual_cost=act,
                        expected_cost=exp,
                        deviation_absolute=dev_abs,
                        deviation_percentage=dev_pct,
                        anomaly_score=score,
                        severity=sev,
                        status=st,
                        models_triggered={"isolationForest": round(min(0.99, score + 0.02), 2), "iqrStats": round(score - 0.02, 2), "arimaResidual": round(score, 2)},
                        summary=summ,
                        is_synthetic=True,
                    )
                )
        db.commit()

        # Run RootCauseAnalyzer to populate RCA for anom-9041 if absent
        if not db.query(RootCauseResult).filter(RootCauseResult.anomaly_id == "anom-9041").first():
            from app.ml.root_cause import RootCauseAnalyzer

            rca_data = RootCauseAnalyzer().analyze(
                service="Amazon EC2",
                resource_id="i-08a9f4c32e5b7a110",
                actual_cost=648.2,
                expected_cost=82.0,
                db=db,
            )
            db.add(
                RootCauseResult(
                    id="rca-9041",
                    anomaly_id="anom-9041",
                    probable_cause=rca_data["probable_cause"],
                    confidence_score=rca_data["confidence_score"],
                    category=rca_data["category"],
                    supporting_evidence=rca_data["supporting_evidence"],
                    shap_contributions=rca_data["shap_contributions"],
                    correlated_events=rca_data["correlated_events"],
                    correlated_metrics=rca_data["correlated_metrics"],
                    alternative_explanations=rca_data["alternative_explanations"],
                    recommended_action=rca_data["recommended_action"],
                )
            )
            db.commit()

        # 7. Recommendations & Approvals
        if db.query(Recommendation).count() == 0:
            rec_seeds = [
                ("rec-101", "anom-9041", primary_account.id, "Amazon EC2", "i-08a9f4c32e5b7a110", "EC2 Instance", "Stop or Terminate Idle Analytics Worker", "Instance i-08a9f4c32e5b7a110 (c5.9xlarge) has maintained <0.5% average CPU for 72h.", "Sub-1% CPU, minimal egress, $1.53/hr continuous runtime.", "Execute AWS EC2 StopInstances with dry-run preflight.", "STOP_EC2", 1101.6, "LOW", "NONE", "PENDING_APPROVAL", {"instanceId": "i-08a9f4c32e5b7a110", "currentState": "running", "instanceType": "c5.9xlarge"}, {"instanceId": "i-08a9f4c32e5b7a110", "desiredState": "stopped"}),
                ("rec-102", "anom-9043", primary_account.id, "Amazon EBS", "vol-0f4b38cd991a021", "EBS Volume (io2)", "Delete Unattached Provisioned IOPS Volume", "Volume vol-0f4b38cd991a021 (3,000 GB io2) has been detached for 21 days.", "State=available, 0 attachments, $310/mo idle cost.", "Create safety snapshot and delete unattached EBS volume.", "DELETE_EBS_VOLUME", 310.0, "LOW", "NONE", "PENDING_APPROVAL", {"volumeId": "vol-0f4b38cd991a021", "state": "available", "sizeGb": 3000, "type": "io2"}, {"volumeId": "vol-0f4b38cd991a021", "createPreDeletionSnapshot": True}),
                ("rec-103", None, primary_account.id, "Amazon EC2", "i-03fa2110c9d78e31b", "EC2 Instance", "Right-Size Overprovisioned API Gateway Node", "Production host i-03fa2110c9d78e31b (r5.2xlarge) peaked below 15% CPU.", "Mean CPU ~10.5%, p95 CPU <18%.", "Modify instance type from r5.2xlarge to r5.large.", "MODIFY_INSTANCE_TYPE", 275.94, "MEDIUM", "MINIMAL", "PENDING_APPROVAL", {"instanceId": "i-03fa2110c9d78e31b", "instanceType": "r5.2xlarge"}, {"instanceId": "i-03fa2110c9d78e31b", "instanceType": "r5.large"}),
                ("rec-104", "anom-9045", primary_account.id, "Amazon S3", "s3-raw-event-telemetry-logs", "S3 Bucket", "Enable S3 Intelligent-Tiering & Glacier Lifecycle", "Logs in s3-raw-event-telemetry-logs accumulate in S3 Standard without lifecycle rules.", "No lifecycle policy; cold objects eligible for Glacier IR.", "Apply S3 Lifecycle transitioning objects after 30 days.", "S3_LIFECYCLE", 434.7, "LOW", "NONE", "APPROVED", {"bucket": "s3-raw-event-telemetry-logs", "storageClass": "STANDARD", "transitionDays": 0}, {"bucket": "s3-raw-event-telemetry-logs", "storageClass": "GLACIER_IR", "transitionDays": 30}),
            ]
            for idx, (rid, aid, acc_id, svc, res_id, rtype, title, desc, ev, prop, atype, sav, risk, imp, st, cur_cfg, tgt_cfg) in enumerate(rec_seeds):
                db.add(
                    Recommendation(
                        id=rid,
                        anomaly_id=aid,
                        account_id=acc_id,
                        service=svc,
                        resource_id=res_id,
                        resource_type=rtype,
                        title=title,
                        description=desc,
                        evidence=ev,
                        proposed_action=prop,
                        action_type=atype,
                        estimated_monthly_savings=sav,
                        estimated_annual_savings=round(sav * 12, 2),
                        confidence=0.92,
                        risk=risk,
                        performance_impact=imp,
                        status=st,
                        recovery_strategy="Reversible via AWS console/API or pre-action snapshot.",
                        current_configuration=cur_cfg,
                        target_configuration=tgt_cfg,
                    )
                )
                db.add(
                    ApprovalRequest(
                        id=f"appr-50{idx + 1}",
                        organization_id=org.id,
                        account_id=acc_id,
                        recommendation_id=rid,
                        recommendation_title=title,
                        resource_id=res_id,
                        service=svc,
                        action_type=atype,
                        target_configuration=tgt_cfg,
                        current_configuration=cur_cfg,
                        estimated_monthly_savings=sav,
                        risk=risk,
                        status=st,
                        requested_by="IntelliCost FinOps AI Agent",
                        requested_at=utcnow(),
                        approved_by="Om Namdas" if st == "APPROVED" else None,
                        approved_at=utcnow() if st == "APPROVED" else None,
                        expires_at=utcnow() + datetime.timedelta(days=7),
                    )
                )
            db.commit()

        # 8. Remediation Logs & Verified Savings Records
        if db.query(RemediationLog).count() == 0:
            rem_1 = RemediationLog(
                id="rem-302",
                approval_id="appr-504",
                recommendation_id="rec-104",
                account_id=primary_account.id,
                action_type="ec2:ReleaseAddress",
                resource_id="eipalloc-03c14a2b910",
                is_dry_run=False,
                executed_by="Om Namdas",
                status="SUCCESS",
                execution_details="Unassociated Elastic IP eipalloc-03c14a2b910 released back to AWS pool. Verified state = released.",
                executed_at=utcnow() - datetime.timedelta(days=10),
                duration_ms=680,
                validation_check_passed=True,
                boto3_response_code=200,
                rollback_available=False,
            )
            db.add(rem_1)
            db.commit()

            db.add(
                SavingsRecord(
                    id="sav-701",
                    remediation_id=rem_1.id,
                    resource_id="eipalloc-03c14a2b910",
                    service="Amazon EC2 (Elastic IP)",
                    period_start="2026-10-01",
                    period_end="2026-10-31",
                    baseline_monthly_cost=72.0,
                    post_remediation_monthly_cost=0.0,
                    estimated_monthly_savings=72.0,
                    verified_monthly_savings=72.0,
                    variance_percentage=0.0,
                    status="VERIFIED",
                    methodology="Counterfactual 30d baseline vs AWS CUR billing lines for unattached Elastic IP.",
                    last_audited_at=utcnow(),
                )
            )
            db.commit()

        # 9. Model Versions & Notifications
        if db.query(ModelVersion).count() == 0:
            db.add(
                ModelVersion(
                    id="mv-ensemble-v1",
                    model_name="Ensemble(IF+IQR+ARIMA)",
                    version="1.0.0",
                    parameters={"w_if": 0.40, "w_iqr": 0.30, "w_arima": 0.30, "iqr_multiplier": 2.0, "contamination": 0.05},
                    metrics={},
                    is_active=True,
                )
            )
            db.commit()

        if db.query(Notification).count() == 0:
            db.add(
                Notification(
                    id="notif-1",
                    organization_id=org.id,
                    title="CRITICAL EC2 Anomaly Detected (anom-9041)",
                    message="Instance i-08a9f4c32e5b7a110 spiked +690.5% while idling at 0.4% CPU.",
                    severity="CRITICAL",
                    read=False,
                )
            )
            db.commit()

        return {
            "organizations": db.query(Organization).count(),
            "users": db.query(User).count(),
            "accounts": db.query(CloudAccount).count(),
            "resources": db.query(CloudResource).count(),
            "cost_records": db.query(CostRecord).count(),
            "usage_metrics": db.query(UsageMetric).count(),
            "cloud_events": db.query(CloudEvent).count(),
            "anomalies": db.query(AnomalyRecord).count(),
            "recommendations": db.query(Recommendation).count(),
            "approvals": db.query(ApprovalRequest).count(),
            "remediations": db.query(RemediationLog).count(),
            "savings": db.query(SavingsRecord).count(),
        }

    def export_csv(self, db: Session, output_dir: str = "../datasets/synthetic") -> Dict[str, str]:
        """Exports synthetic CostRecords and UsageMetrics to reproducible CSV datasets."""
        os.makedirs(output_dir, exist_ok=True)
        costs_path = os.path.join(output_dir, "synthetic_cost_records.csv")
        metrics_path = os.path.join(output_dir, "synthetic_usage_metrics.csv")

        costs = db.query(CostRecord).filter(CostRecord.is_synthetic == True).order_by(CostRecord.date.asc()).all()
        with open(costs_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(["id", "account_id", "date", "service", "resource_id", "region", "actual_cost", "currency", "cost_type", "is_synthetic"])
            for c in costs:
                writer.writerow([c.id, c.account_id, c.date, c.service, c.resource_id or "", c.region, c.actual_cost, c.currency, c.cost_type, c.is_synthetic])

        metrics = db.query(UsageMetric).filter(UsageMetric.is_synthetic == True).order_by(UsageMetric.timestamp.asc()).all()
        with open(metrics_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(["id", "resource_id", "metric_name", "timestamp", "value", "unit", "is_synthetic"])
            for m in metrics:
                writer.writerow([m.id, m.resource_id, m.metric_name, m.timestamp.isoformat(), m.value, m.unit, m.is_synthetic])

        return {"cost_records_csv": costs_path, "usage_metrics_csv": metrics_path}
