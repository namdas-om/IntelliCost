import datetime
from sqlalchemy import (
    Column,
    String,
    Integer,
    Float,
    Boolean,
    DateTime,
    ForeignKey,
    Text,
    JSON,
    Index,
)
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow() -> datetime.datetime:
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=utcnow)

    users = relationship("User", back_populates="organization")
    accounts = relationship("CloudAccount", back_populates="organization")
    settings = relationship("OrganizationSettings", back_populates="organization", uselist=False)


class OrganizationSettings(Base):
    __tablename__ = "organization_settings"

    id = Column(String(64), primary_key=True, index=True)
    organization_id = Column(String(64), ForeignKey("organizations.id"), unique=True, index=True)
    iqr_multiplier = Column(Float, default=2.0)
    contamination_rate = Column(Float, default=0.05)
    forecast_horizon_days = Column(Integer, default=14)
    weight_isolation_forest = Column(Float, default=0.40)
    weight_iqr = Column(Float, default=0.30)
    weight_arima = Column(Float, default=0.30)
    slack_webhook_url = Column(String(512), nullable=True)
    alert_critical = Column(Boolean, default=True)
    alert_high = Column(Boolean, default=True)
    weekly_digest = Column(Boolean, default=True)
    default_currency = Column(String(8), default="USD")
    monthly_budget_usd = Column(Float, default=45000.0)
    default_dry_run = Column(Boolean, default=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    organization = relationship("Organization", back_populates="settings")


class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(64), default="FINOPS_ENGINEER")  # ADMIN, FINOPS_ENGINEER, CLOUD_ARCHITECT, AUDITOR, VIEWER
    is_active = Column(Boolean, default=True)
    organization_id = Column(String(64), ForeignKey("organizations.id"), index=True)
    created_at = Column(DateTime, default=utcnow)

    organization = relationship("Organization", back_populates="users")


class CloudAccount(Base):
    __tablename__ = "cloud_accounts"

    id = Column(String(64), primary_key=True, index=True)
    organization_id = Column(String(64), ForeignKey("organizations.id"), index=True)
    name = Column(String(255), nullable=False)
    provider = Column(String(32), default="AWS")
    account_id = Column(String(64), nullable=False, index=True)
    role_arn = Column(String(512), nullable=False)
    external_id = Column(String(255), nullable=True)
    region = Column(String(64), default="us-east-1")
    cur_bucket = Column(String(255), nullable=True)
    cur_prefix = Column(String(255), nullable=True)
    status = Column(String(32), default="CONNECTED")  # CONNECTED, SYNCING, ERROR, DISCONNECTED
    read_only = Column(Boolean, default=True)
    remediation_allowed = Column(Boolean, default=False)
    data_freshness_note = Column(String(255), default="Cost Explorer has ~24h billing lag; CloudWatch ~5m")
    last_sync_at = Column(DateTime, default=utcnow)
    created_at = Column(DateTime, default=utcnow)

    organization = relationship("Organization", back_populates="accounts")
    resources = relationship("CloudResource", back_populates="account")
    costs = relationship("CostRecord", back_populates="account")
    anomalies = relationship("AnomalyRecord", back_populates="account")


class CloudResource(Base):
    __tablename__ = "cloud_resources"

    id = Column(String(128), primary_key=True, index=True)  # e.g., i-08a9f4c32e
    account_id = Column(String(64), ForeignKey("cloud_accounts.id"), index=True)
    service = Column(String(64), nullable=False, index=True)  # Amazon EC2, Amazon EBS, etc.
    resource_type = Column(String(64), nullable=False)  # AWS::EC2::Instance
    name = Column(String(255), nullable=True)
    region = Column(String(64), default="us-east-1", index=True)
    state = Column(String(32), default="running")
    monthly_cost_usd = Column(Float, default=0.0)
    configuration = Column(JSON, default=dict)
    tags = Column(JSON, default=dict)
    is_synthetic = Column(Boolean, default=False)
    last_observed_at = Column(DateTime, default=utcnow)
    created_at = Column(DateTime, default=utcnow)

    account = relationship("CloudAccount", back_populates="resources")


class CostRecord(Base):
    __tablename__ = "cost_records"

    id = Column(String(128), primary_key=True, index=True)
    account_id = Column(String(64), ForeignKey("cloud_accounts.id"), index=True)
    service = Column(String(64), nullable=False, index=True)
    resource_id = Column(String(128), nullable=True, index=True)
    region = Column(String(64), default="us-east-1", index=True)
    date = Column(String(32), nullable=False, index=True)  # YYYY-MM-DD
    timestamp = Column(DateTime, default=utcnow, index=True)
    granularity = Column(String(16), default="DAILY")  # DAILY, HOURLY
    actual_cost = Column(Float, nullable=False)
    amortized_cost = Column(Float, nullable=True)
    original_currency = Column(String(8), default="USD")
    original_cost = Column(Float, nullable=True)
    currency = Column(String(8), default="USD")
    cost_type = Column(String(32), default="ACTUAL")  # ACTUAL, AMORTIZED, ESTIMATED, CREDIT, REFUND, SYNTHETIC
    usage_quantity = Column(Float, nullable=True)
    usage_type = Column(String(128), nullable=True)
    source_provider = Column(String(32), default="AWS_CE")  # AWS_CE, AWS_CUR, SYNTHETIC
    is_synthetic = Column(Boolean, default=False)

    account = relationship("CloudAccount", back_populates="costs")

    __table_args__ = (
        Index("idx_account_date_service", "account_id", "date", "service"),
    )


class UsageMetric(Base):
    __tablename__ = "usage_metrics"

    id = Column(String(64), primary_key=True, index=True)
    account_id = Column(String(64), ForeignKey("cloud_accounts.id"), nullable=True, index=True)
    resource_id = Column(String(128), nullable=False, index=True)
    metric_name = Column(String(64), nullable=False, index=True)  # CPUUtilization, NetworkOut, etc.
    timestamp = Column(DateTime, nullable=False, index=True)
    value = Column(Float, nullable=False)
    unit = Column(String(32), default="Percent")
    is_available = Column(Boolean, default=True)
    is_synthetic = Column(Boolean, default=False)


class CloudEvent(Base):
    __tablename__ = "cloud_events"

    id = Column(String(64), primary_key=True, index=True)
    account_id = Column(String(64), ForeignKey("cloud_accounts.id"), index=True)
    resource_id = Column(String(128), nullable=True, index=True)
    event_name = Column(String(128), nullable=False, index=True)
    event_source = Column(String(128), nullable=False)
    user_identity = Column(String(255), nullable=True)
    region = Column(String(64), default="us-east-1")
    details = Column(Text, nullable=True)
    raw_event = Column(JSON, default=dict)
    event_time = Column(DateTime, default=utcnow, index=True)
    is_synthetic = Column(Boolean, default=False)


class AnomalyRecord(Base):
    __tablename__ = "anomaly_records"

    id = Column(String(64), primary_key=True, index=True)
    account_id = Column(String(64), ForeignKey("cloud_accounts.id"), index=True)
    service = Column(String(64), nullable=False, index=True)
    resource_id = Column(String(128), nullable=False, index=True)
    detected_at = Column(DateTime, default=utcnow, index=True)
    actual_cost = Column(Float, nullable=False)
    expected_cost = Column(Float, nullable=False)
    deviation_absolute = Column(Float, nullable=False)
    deviation_percentage = Column(Float, nullable=False)
    anomaly_score = Column(Float, nullable=False)  # 0.0 - 1.0
    severity = Column(String(32), nullable=False, index=True)  # CRITICAL, HIGH, MEDIUM, LOW
    status = Column(String(32), default="DETECTED")  # DETECTED, INVESTIGATING, RESOLVED, IGNORED
    models_triggered = Column(JSON, default=dict)
    summary = Column(Text, nullable=True)
    is_synthetic = Column(Boolean, default=False)

    account = relationship("CloudAccount", back_populates="anomalies")
    root_cause = relationship("RootCauseResult", back_populates="anomaly", uselist=False)


class RootCauseResult(Base):
    __tablename__ = "root_cause_results"

    id = Column(String(64), primary_key=True, index=True)
    anomaly_id = Column(String(64), ForeignKey("anomaly_records.id"), unique=True)
    probable_cause = Column(String(255), nullable=False)
    confidence_score = Column(Float, nullable=False)
    category = Column(String(64), nullable=False)  # IDLE_RESOURCE, OVERPROVISIONED, etc.
    supporting_evidence = Column(JSON, default=list)
    shap_contributions = Column(JSON, default=list)
    correlated_events = Column(JSON, default=list)
    correlated_metrics = Column(JSON, default=list)
    alternative_explanations = Column(JSON, default=list)
    recommended_action = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow)

    anomaly = relationship("AnomalyRecord", back_populates="root_cause")


class Recommendation(Base):
    __tablename__ = "recommendations"

    id = Column(String(64), primary_key=True, index=True)
    anomaly_id = Column(String(64), nullable=True, index=True)
    account_id = Column(String(64), ForeignKey("cloud_accounts.id"), index=True)
    service = Column(String(64), nullable=False)
    resource_id = Column(String(128), nullable=False, index=True)
    resource_type = Column(String(64), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    evidence = Column(Text, nullable=False)
    proposed_action = Column(String(255), nullable=False)
    action_type = Column(String(64), nullable=False)  # STOP_EC2, MODIFY_INSTANCE_TYPE, DELETE_EBS_VOLUME, S3_LIFECYCLE, RELEASE_EIP, RDS_RESIZE
    estimated_monthly_savings = Column(Float, nullable=False)
    estimated_annual_savings = Column(Float, nullable=False)
    confidence = Column(Float, default=0.9)
    risk = Column(String(32), default="LOW")
    performance_impact = Column(String(32), default="NONE")
    status = Column(String(32), default="PENDING_APPROVAL")
    recovery_strategy = Column(Text, nullable=True)
    pricing_assumptions = Column(JSON, default=dict)
    current_configuration = Column(JSON, default=dict)
    target_configuration = Column(JSON, default=dict)
    created_at = Column(DateTime, default=utcnow)

    account = relationship("CloudAccount")


class ApprovalRequest(Base):
    __tablename__ = "approval_requests"

    id = Column(String(64), primary_key=True, index=True)
    organization_id = Column(String(64), nullable=True, index=True)
    account_id = Column(String(64), nullable=True, index=True)
    recommendation_id = Column(String(64), ForeignKey("recommendations.id"), index=True)
    recommendation_title = Column(String(255), nullable=False)
    resource_id = Column(String(128), nullable=False)
    service = Column(String(64), nullable=False)
    action_type = Column(String(64), nullable=False)
    target_configuration = Column(JSON, default=dict)
    current_configuration = Column(JSON, default=dict)
    estimated_monthly_savings = Column(Float, nullable=False)
    risk = Column(String(32), default="LOW")
    status = Column(String(32), default="PENDING_APPROVAL")
    requested_by = Column(String(255), default="FinOps AI Agent")
    requested_at = Column(DateTime, default=utcnow)
    approved_by = Column(String(255), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    comments = Column(Text, nullable=True)
    expires_at = Column(DateTime, nullable=False)


class RemediationLog(Base):
    __tablename__ = "remediation_logs"

    id = Column(String(64), primary_key=True, index=True)
    approval_id = Column(String(64), ForeignKey("approval_requests.id"), index=True)
    recommendation_id = Column(String(64), nullable=False)
    account_id = Column(String(64), nullable=True, index=True)
    action_type = Column(String(64), nullable=False)
    resource_id = Column(String(128), nullable=False)
    is_dry_run = Column(Boolean, default=True)
    executed_by = Column(String(255), nullable=False)
    status = Column(String(32), default="SUCCESS")  # SUCCESS, FAILED, ROLLED_BACK
    execution_details = Column(Text, nullable=False)
    executed_at = Column(DateTime, default=utcnow)
    duration_ms = Column(Integer, default=500)
    validation_check_passed = Column(Boolean, default=True)
    boto3_response_code = Column(Integer, default=200)
    error_message = Column(Text, nullable=True)
    rollback_available = Column(Boolean, default=True)
    rollback_configuration = Column(JSON, default=dict)


class SavingsRecord(Base):
    __tablename__ = "savings_records"

    id = Column(String(64), primary_key=True, index=True)
    remediation_id = Column(String(64), ForeignKey("remediation_logs.id"), index=True)
    resource_id = Column(String(128), nullable=False)
    service = Column(String(64), nullable=False)
    period_start = Column(String(32), nullable=False)
    period_end = Column(String(32), nullable=False)
    baseline_monthly_cost = Column(Float, nullable=False)
    post_remediation_monthly_cost = Column(Float, nullable=False)
    estimated_monthly_savings = Column(Float, nullable=False)
    verified_monthly_savings = Column(Float, nullable=False)
    variance_percentage = Column(Float, default=0.0)
    status = Column(String(32), default="VERIFIED")  # VERIFIED, UNDER_EVALUATION, DISCREPANCY
    methodology = Column(Text, nullable=False)
    last_audited_at = Column(DateTime, default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), nullable=True, index=True)
    organization_id = Column(String(64), nullable=True, index=True)
    action = Column(String(128), nullable=False, index=True)
    entity_type = Column(String(64), nullable=False)
    entity_id = Column(String(128), nullable=False)
    details = Column(JSON, default=dict)
    ip_address = Column(String(64), nullable=True)
    timestamp = Column(DateTime, default=utcnow, index=True)


class ModelVersion(Base):
    __tablename__ = "model_versions"

    id = Column(String(64), primary_key=True, index=True)
    model_name = Column(String(64), nullable=False)  # IsolationForest, ARIMA, Ensemble
    version = Column(String(32), nullable=False)
    parameters = Column(JSON, default=dict)
    metrics = Column(JSON, default=dict)  # precision, recall, f1, fpr, detection_latency_ms
    trained_at = Column(DateTime, default=utcnow)
    is_active = Column(Boolean, default=True)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(64), primary_key=True, index=True)
    organization_id = Column(String(64), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    severity = Column(String(32), default="INFO")
    read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow, index=True)
