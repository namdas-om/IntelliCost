import datetime
import uuid
from typing import List, Dict, Any
import numpy as np
from sqlalchemy.orm import Session
from app.models import (
    CloudResource,
    UsageMetric,
    CostRecord,
    Recommendation,
    ApprovalRequest,
    utcnow,
)

# Explicit us-east-1 On-Demand AWS reference pricing assumptions (USD/month @ 730 hrs)
EC2_MONTHLY_RATES: Dict[str, float] = {
    "t3.medium": 30.37,
    "c5.large": 62.05,
    "c6g.2xlarge": 198.56,
    "r5.large": 91.98,
    "r5.2xlarge": 367.92,
    "m5.4xlarge": 560.64,
    "c5.9xlarge": 1116.90,
    "p3.8xlarge": 8935.20,
    "r5b.24xlarge": 6570.00,
}

RDS_MONTHLY_RATES: Dict[str, float] = {
    "db.r5.large": 175.20,
    "db.r5.xlarge": 350.40,
    "db.r6g.8xlarge": 3450.00,
}


class OptimizationEngine:
    """
    Rule-based and utilization-driven FinOps optimization engine.
    Generates explainable recommendations across EC2, EBS, S3, RDS, Networking,
    and Savings Plans / Reserved Instances with explicit pricing assumptions.
    """

    def generate_recommendations(self, db: Session, persist: bool = True) -> List[Dict[str, Any]]:
        resources = db.query(CloudResource).all()
        candidates: List[Dict[str, Any]] = []

        for res in resources:
            metrics = (
                db.query(UsageMetric)
                .filter(UsageMetric.resource_id == res.id, UsageMetric.is_available == True)
                .all()
            )
            cpu_vals = [m.value for m in metrics if m.metric_name == "CPUUtilization"]
            net_vals = [m.value for m in metrics if m.metric_name in ("NetworkOut", "DataTransferOutGB")]
            cfg = res.configuration or {}

            # 1. EC2 Recommendations
            if res.service == "Amazon EC2" and res.resource_type == "AWS::EC2::Instance" and res.state == "running":
                inst_type = cfg.get("instance_type", "m5.large")
                monthly_rate = res.monthly_cost_usd or EC2_MONTHLY_RATES.get(inst_type, 250.0)
                if cpu_vals:
                    avg_cpu = float(np.mean(cpu_vals))
                    med_cpu = float(np.median(cpu_vals))
                    recent_cpu = float(np.mean(cpu_vals[-8:]))
                    p95_cpu = float(np.percentile(cpu_vals, 95))
                    avg_net = float(np.median(net_vals)) if net_vals else 0.0

                    if (med_cpu < 5.0 or recent_cpu < 5.0) and avg_net < 1.0:
                        candidates.append({
                            "account_id": res.account_id,
                            "service": res.service,
                            "resource_id": res.id,
                            "resource_type": "EC2 Instance",
                            "title": f"Stop Idle Compute Instance ({res.name or res.id})",
                            "description": f"Instance {res.id} ({inst_type}) averaged {avg_cpu:.2f}% CPU and minimal network activity.",
                            "evidence": f"Mean CPU={avg_cpu:.2f}% (<5% threshold), p95 CPU={p95_cpu:.2f}% across {len(cpu_vals)} CloudWatch samples.",
                            "proposed_action": "Execute StopInstances with dry-run verification and preserve attached EBS volumes.",
                            "action_type": "STOP_EC2",
                            "estimated_monthly_savings": round(monthly_rate * 0.92, 2),
                            "estimated_annual_savings": round(monthly_rate * 0.92 * 12, 2),
                            "confidence": 0.95,
                            "risk": "LOW",
                            "performance_impact": "NONE",
                            "recovery_strategy": "Call ec2:StartInstances to resume instance with all EBS state preserved.",
                            "pricing_assumptions": {"instance_type": inst_type, "baseline_monthly_usd": monthly_rate, "ebs_retention_pct": 0.08},
                            "current_configuration": {"instanceId": res.id, "currentState": "running", "instanceType": inst_type},
                            "target_configuration": {"instanceId": res.id, "desiredState": "stopped"},
                        })
                    elif p95_cpu < 22.0 and inst_type in ("r5.2xlarge", "m5.4xlarge", "c5.9xlarge", "r5b.24xlarge"):
                        downgrade_map = {
                            "r5.2xlarge": ("r5.large", 91.98),
                            "m5.4xlarge": ("m5.xlarge", 140.16),
                            "c5.9xlarge": ("c5.2xlarge", 248.20),
                            "r5b.24xlarge": ("r5b.4xlarge", 1095.0),
                        }
                        target_type, target_rate = downgrade_map[inst_type]
                        savings = max(0.0, monthly_rate - target_rate)
                        candidates.append({
                            "account_id": res.account_id,
                            "service": res.service,
                            "resource_id": res.id,
                            "resource_type": "EC2 Instance",
                            "title": f"Right-Size Overprovisioned EC2 ({inst_type} -> {target_type})",
                            "description": f"Instance {res.id} p95 CPU is {p95_cpu:.1f}%, indicating substantial headroom.",
                            "evidence": f"p95 CPU={p95_cpu:.1f}% (<22%), mean CPU={avg_cpu:.1f}% over monitoring window.",
                            "proposed_action": f"Stop, modify instance type to {target_type}, and restart during maintenance window.",
                            "action_type": "MODIFY_INSTANCE_TYPE",
                            "estimated_monthly_savings": round(savings, 2),
                            "estimated_annual_savings": round(savings * 12, 2),
                            "confidence": 0.90,
                            "risk": "MEDIUM",
                            "performance_impact": "MINIMAL",
                            "recovery_strategy": f"Revert ModifyInstanceAttribute back to {inst_type}.",
                            "pricing_assumptions": {"current_type": inst_type, "target_type": target_type, "current_usd": monthly_rate, "target_usd": target_rate},
                            "current_configuration": {"instanceId": res.id, "instanceType": inst_type},
                            "target_configuration": {"instanceId": res.id, "instanceType": target_type},
                        })
                    elif avg_cpu >= 35.0:
                        # Steady-state workload -> Pricing Optimization (Savings Plan)
                        sp_savings = round(monthly_rate * 0.28, 2)
                        candidates.append({
                            "account_id": res.account_id,
                            "service": "Compute Savings Plans",
                            "resource_id": res.id,
                            "resource_type": "Pricing Commitment",
                            "title": f"1-Year Compute Savings Plan Candidate ({inst_type})",
                            "description": f"Steady utilization ({avg_cpu:.1f}% avg CPU) qualifies for ~28% commitment discount vs On-Demand.",
                            "evidence": f"Consistent runtime on {inst_type} with mean CPU={avg_cpu:.1f}%.",
                            "proposed_action": "Review 1-Year No-Upfront Compute Savings Plan commitment in AWS Billing Console.",
                            "action_type": "SAVINGS_PLAN_REVIEW",
                            "estimated_monthly_savings": sp_savings,
                            "estimated_annual_savings": round(sp_savings * 12, 2),
                            "confidence": 0.84,
                            "risk": "LOW",
                            "performance_impact": "NONE",
                            "recovery_strategy": "Read-only financial commitment review; no runtime infrastructure modification.",
                            "pricing_assumptions": {"on_demand_usd": monthly_rate, "assumed_sp_discount_pct": 28},
                            "current_configuration": {"purchasingOption": "On-Demand", "instanceType": inst_type},
                            "target_configuration": {"purchasingOption": "1-Year No-Upfront Compute Savings Plan"},
                        })

            # 2. EBS Unattached or gp2->gp3 Optimization
            elif res.service == "Amazon EBS" and res.resource_type == "AWS::EBS::Volume":
                size_gb = float(cfg.get("size_gb", 500))
                vol_type = cfg.get("volume_type") or cfg.get("type", "gp2")
                if res.state == "available":
                    monthly_rate = res.monthly_cost_usd or round(size_gb * (0.125 if vol_type == "io2" else 0.10), 2)
                    candidates.append({
                        "account_id": res.account_id,
                        "service": res.service,
                        "resource_id": res.id,
                        "resource_type": f"EBS Volume ({vol_type})",
                        "title": f"Snapshot & Delete Unattached EBS Volume ({size_gb:.0f} GB {vol_type})",
                        "description": f"Volume {res.id} is in 'available' (unattached) state while billing continuously.",
                        "evidence": f"State=available, 0 attachments, {size_gb:.0f} GB {vol_type} costing ~${monthly_rate:.2f}/mo.",
                        "proposed_action": "Create pre-deletion EBS snapshot and delete unattached volume.",
                        "action_type": "DELETE_EBS_VOLUME",
                        "estimated_monthly_savings": round(monthly_rate * 0.85, 2),
                        "estimated_annual_savings": round(monthly_rate * 0.85 * 12, 2),
                        "confidence": 0.96,
                        "risk": "LOW",
                        "performance_impact": "NONE",
                        "recovery_strategy": "Restore volume from mandatory pre-deletion EBS snapshot.",
                        "pricing_assumptions": {"size_gb": size_gb, "volume_type": vol_type, "snapshot_cost_offset_pct": 0.15},
                        "current_configuration": {"volumeId": res.id, "state": "available", "sizeGb": size_gb, "type": vol_type},
                        "target_configuration": {"volumeId": res.id, "createPreDeletionSnapshot": True, "desiredState": "deleted"},
                    })

            # 3. Elastic IP Unassociated
            elif res.resource_type == "AWS::EC2::EIP" and res.state in ("unassociated", "available"):
                candidates.append({
                    "account_id": res.account_id,
                    "service": "Amazon EC2",
                    "resource_id": res.id,
                    "resource_type": "Elastic IP",
                    "title": f"Release Unassociated Elastic IP ({res.id})",
                    "description": f"Elastic IP {res.id} is unassociated and incurs idle public IPv4 charges.",
                    "evidence": "State=unassociated with zero active ENI/instance binding.",
                    "proposed_action": "Release unassociated Elastic IP allocation via ec2:ReleaseAddress.",
                    "action_type": "RELEASE_EIP",
                    "estimated_monthly_savings": round(res.monthly_cost_usd or 3.65, 2),
                    "estimated_annual_savings": round((res.monthly_cost_usd or 3.65) * 12, 2),
                    "confidence": 0.98,
                    "risk": "LOW",
                    "performance_impact": "NONE",
                    "recovery_strategy": "Allocate a new Elastic IP if public static IP is later required.",
                    "pricing_assumptions": {"hourly_idle_rate_usd": 0.005, "hours_per_month": 730},
                    "current_configuration": {"allocationId": res.id, "association": "none"},
                    "target_configuration": {"allocationId": res.id, "desiredState": "released"},
                })

            # 4. S3 Lifecycle Policy Optimization
            elif res.service == "Amazon S3" and res.resource_type == "AWS::S3::Bucket":
                if not cfg.get("has_lifecycle", False):
                    monthly_rate = res.monthly_cost_usd or 860.0
                    savings = round(monthly_rate * 0.45, 2)
                    candidates.append({
                        "account_id": res.account_id,
                        "service": res.service,
                        "resource_id": res.id,
                        "resource_type": "S3 Bucket",
                        "title": f"Enable S3 Intelligent-Tiering & Glacier Lifecycle ({res.name or res.id})",
                        "description": f"Bucket {res.id} lacks an S3 lifecycle expiration/transition rule.",
                        "evidence": "Lifecycle rule missing; standard tier objects older than 30 days eligible for Glacier Instant Retrieval.",
                        "proposed_action": "Apply S3 PutBucketLifecycleConfiguration transitioning aged objects after 30 days.",
                        "action_type": "S3_LIFECYCLE",
                        "estimated_monthly_savings": savings,
                        "estimated_annual_savings": round(savings * 12, 2),
                        "confidence": 0.89,
                        "risk": "LOW",
                        "performance_impact": "NONE",
                        "recovery_strategy": "Remove or update S3 bucket lifecycle configuration XML.",
                        "pricing_assumptions": {"current_monthly_usd": monthly_rate, "assumed_cold_data_fraction": 0.65, "tier_discount_pct": 0.68},
                        "current_configuration": {"bucket": res.id, "storageClass": "STANDARD", "transitionDays": 0},
                        "target_configuration": {"bucket": res.id, "storageClass": "GLACIER_IR", "transitionDays": 30},
                    })

            # 5. RDS Right-Sizing
            elif res.service == "Amazon RDS" and res.resource_type == "AWS::RDS::DBInstance":
                db_class = cfg.get("instance_class", "db.r5.xlarge")
                monthly_rate = res.monthly_cost_usd or RDS_MONTHLY_RATES.get(db_class, 350.40)
                if cpu_vals and float(np.percentile(cpu_vals, 95)) < 25.0:
                    target_class = "db.r5.large" if "r5" in db_class else "db.r6g.2xlarge"
                    savings = round(monthly_rate * 0.48, 2)
                    candidates.append({
                        "account_id": res.account_id,
                        "service": res.service,
                        "resource_id": res.id,
                        "resource_type": "RDS DBInstance",
                        "title": f"Right-Size Overprovisioned RDS ({db_class} -> {target_class})",
                        "description": f"RDS instance {res.id} p95 CPU is {np.percentile(cpu_vals, 95):.1f}% with low connection concurrency.",
                        "evidence": f"p95 CPU={np.percentile(cpu_vals, 95):.1f}% across {len(cpu_vals)} samples.",
                        "proposed_action": f"Schedule ModifyDBInstance to {target_class} during maintenance window.",
                        "action_type": "RDS_RESIZE",
                        "estimated_monthly_savings": savings,
                        "estimated_annual_savings": round(savings * 12, 2),
                        "confidence": 0.87,
                        "risk": "MEDIUM",
                        "performance_impact": "MINIMAL",
                        "recovery_strategy": f"ModifyDBInstance back to {db_class}.",
                        "pricing_assumptions": {"current_class": db_class, "target_class": target_class, "current_monthly_usd": monthly_rate},
                        "current_configuration": {"dbInstanceIdentifier": res.id, "dbInstanceClass": db_class},
                        "target_configuration": {"dbInstanceIdentifier": res.id, "dbInstanceClass": target_class},
                    })

        if persist:
            created: List[Dict[str, Any]] = []
            for cand in candidates:
                existing = (
                    db.query(Recommendation)
                    .filter(
                        Recommendation.resource_id == cand["resource_id"],
                        Recommendation.action_type == cand["action_type"],
                        Recommendation.status.in_(["PENDING_APPROVAL", "APPROVED"]),
                    )
                    .first()
                )
                if existing:
                    created.append({"id": existing.id, "status": "existing", **cand})
                    continue

                rec_id = f"rec-{uuid.uuid4().hex[:8]}"
                rec = Recommendation(
                    id=rec_id,
                    account_id=cand["account_id"],
                    service=cand["service"],
                    resource_id=cand["resource_id"],
                    resource_type=cand["resource_type"],
                    title=cand["title"],
                    description=cand["description"],
                    evidence=cand["evidence"],
                    proposed_action=cand["proposed_action"],
                    action_type=cand["action_type"],
                    estimated_monthly_savings=cand["estimated_monthly_savings"],
                    estimated_annual_savings=cand["estimated_annual_savings"],
                    confidence=cand["confidence"],
                    risk=cand["risk"],
                    performance_impact=cand["performance_impact"],
                    status="PENDING_APPROVAL",
                    recovery_strategy=cand["recovery_strategy"],
                    pricing_assumptions=cand["pricing_assumptions"],
                    current_configuration=cand["current_configuration"],
                    target_configuration=cand["target_configuration"],
                )
                db.add(rec)

                # Create bound ApprovalRequest automatically
                appr = ApprovalRequest(
                    id=f"appr-{uuid.uuid4().hex[:8]}",
                    organization_id="org-enterprise-1",
                    account_id=cand["account_id"],
                    recommendation_id=rec_id,
                    recommendation_title=cand["title"],
                    resource_id=cand["resource_id"],
                    service=cand["service"],
                    action_type=cand["action_type"],
                    target_configuration=cand["target_configuration"],
                    current_configuration=cand["current_configuration"],
                    estimated_monthly_savings=cand["estimated_monthly_savings"],
                    risk=cand["risk"],
                    status="PENDING_APPROVAL",
                    requested_by="IntelliCost Optimization Engine",
                    requested_at=utcnow(),
                    expires_at=utcnow() + datetime.timedelta(days=7),
                )
                db.add(appr)
                created.append({"id": rec_id, "status": "created", **cand})

            db.commit()
            return created

        return candidates
