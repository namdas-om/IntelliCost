from typing import List, Optional, Dict, Any
from pydantic import BaseModel, EmailStr, Field


# =====================================================================
# Auth & User Schemas
# =====================================================================
class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: str
    organization_name: str
    role: Optional[str] = "FINOPS_ENGINEER"


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    organization_id: Optional[str] = None
    organization_name: Optional[str] = None
    is_active: bool = True


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=6)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# =====================================================================
# Cloud Account & AWS Schemas
# =====================================================================
class AccountCreate(BaseModel):
    name: str
    account_id: str
    role_arn: str
    external_id: Optional[str] = None
    region: Optional[str] = "us-east-1"
    cur_bucket: Optional[str] = None
    cur_prefix: Optional[str] = None
    remediation_allowed: Optional[bool] = False


class AccountResponse(BaseModel):
    id: str
    name: str
    provider: str
    account_id: str
    role_arn: str
    external_id: Optional[str] = None
    region: str
    cur_bucket: Optional[str] = None
    status: str
    read_only: bool
    remediation_allowed: bool
    data_freshness_note: Optional[str] = None
    last_sync_at: Any
    created_at: Any


class AWSValidateRequest(BaseModel):
    role_arn: str
    external_id: Optional[str] = None
    region: str = "us-east-1"


class CloudResourceResponse(BaseModel):
    id: str
    account_id: str
    service: str
    resource_type: str
    name: Optional[str] = None
    region: str
    state: str
    monthly_cost_usd: float = 0.0
    configuration: Dict[str, Any] = {}
    tags: Dict[str, Any] = {}
    is_synthetic: bool = False
    has_optimization: bool = False
    optimization_note: Optional[str] = None
    last_observed_at: Any = None


# =====================================================================
# Cost & Usage Metric Schemas
# =====================================================================
class DailySpendSchema(BaseModel):
    date: str
    actual_cost: float
    expected_cost: float
    lower_bound: float
    upper_bound: float
    is_anomaly: bool
    cost_type: Optional[str] = "ACTUAL"


class ServiceSpendSchema(BaseModel):
    service: str
    cost: float
    percentage: float
    trend_percentage: float
    resource_count: int


class RegionSpendSchema(BaseModel):
    region: str
    cost: float
    percentage: float


class DashboardSummarySchema(BaseModel):
    total_spend_current_month: float
    previous_month_spend: float = 0.0
    spend_month_over_month_change_pct: float
    forecast_month_end_spend: float
    potential_monthly_savings: float
    verified_savings_to_date: float
    active_resources_count: int
    total_anomalies_count: int
    critical_anomalies_count: int
    pending_approvals_count: int
    remediation_success_rate: float
    data_freshness: Optional[str] = None


class UsageMetricResponse(BaseModel):
    id: str
    resource_id: str
    metric_name: str
    timestamp: Any
    value: float
    unit: str
    is_available: bool = True
    is_synthetic: bool = False


# =====================================================================
# Anomaly & Root Cause Schemas
# =====================================================================
class AnomalyResponse(BaseModel):
    id: str
    account_id: str
    account_name: Optional[str] = None
    service: str
    resource_id: str
    resource_name: Optional[str] = None
    detected_at: Any
    actual_cost: float
    expected_cost: float
    deviation_absolute: float
    deviation_percentage: float
    anomaly_score: float
    severity: str
    status: str
    models_triggered: Dict[str, Any]
    summary: Optional[str] = None
    is_synthetic: bool = False


class AnomalyStatusUpdate(BaseModel):
    status: str


class RootCauseResponse(BaseModel):
    anomaly_id: str
    probable_cause: str
    confidence_score: float
    category: str
    affected_resource: Dict[str, Any]
    supporting_evidence: List[str]
    shap_contributions: List[Dict[str, Any]]
    correlated_events: List[Dict[str, Any]]
    correlated_metrics: List[Dict[str, Any]]
    alternative_explanations: List[str]
    recommended_action: str


# =====================================================================
# Recommendation, Approval & Remediation Schemas
# =====================================================================
class RecommendationResponse(BaseModel):
    id: str
    anomaly_id: Optional[str] = None
    account_id: str
    account_name: Optional[str] = None
    service: str
    resource_id: str
    resource_type: str
    title: str
    description: str
    evidence: str
    proposed_action: str
    action_type: str
    estimated_monthly_savings: float
    estimated_annual_savings: float
    confidence: float
    risk: str
    performance_impact: str
    status: str
    recovery_strategy: Optional[str] = None
    pricing_assumptions: Optional[Dict[str, Any]] = None
    current_configuration: Optional[Dict[str, Any]] = None
    target_configuration: Optional[Dict[str, Any]] = None
    created_at: Any = None


class ApprovalActionRequest(BaseModel):
    comments: Optional[str] = None
    reason: Optional[str] = None


class ApprovalResponse(BaseModel):
    id: str
    organization_id: Optional[str] = None
    account_id: Optional[str] = None
    recommendation_id: str
    recommendation_title: str
    resource_id: str
    service: str
    action_type: str
    target_configuration: Dict[str, Any]
    current_configuration: Dict[str, Any]
    estimated_monthly_savings: float
    risk: str
    status: str
    requested_by: str
    requested_at: Any
    approved_by: Optional[str] = None
    approved_at: Optional[Any] = None
    comments: Optional[str] = None
    expires_at: Any


class RemediationExecuteRequest(BaseModel):
    approval_id: str
    is_dry_run: Optional[bool] = True


class RemediationResponse(BaseModel):
    id: str
    approval_id: str
    recommendation_id: str
    account_id: Optional[str] = None
    action_type: str
    resource_id: str
    is_dry_run: bool
    executed_by: str
    status: str
    execution_details: str
    executed_at: Any
    duration_ms: int
    validation_check_passed: bool
    boto3_response_code: Optional[int] = 200
    error_message: Optional[str] = None
    rollback_available: bool


# =====================================================================
# Savings, Settings, Notifications & Audit Schemas
# =====================================================================
class SavingsVerificationResponse(BaseModel):
    id: str
    remediation_id: str
    resource_id: str
    service: str
    period_start: str
    period_end: str
    baseline_monthly_cost: float
    post_remediation_monthly_cost: float
    estimated_monthly_savings: float
    verified_monthly_savings: float
    variance_percentage: float
    status: str
    methodology: str
    last_audited_at: Any


class OrganizationSettingsResponse(BaseModel):
    organization_id: str
    iqr_multiplier: float
    contamination_rate: float
    forecast_horizon_days: int
    weight_isolation_forest: float
    weight_iqr: float
    weight_arima: float
    slack_webhook_url: Optional[str] = None
    alert_critical: bool
    alert_high: bool
    weekly_digest: bool
    default_currency: str
    monthly_budget_usd: float
    default_dry_run: bool


class OrganizationSettingsUpdate(BaseModel):
    iqr_multiplier: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    contamination_rate: Optional[float] = Field(default=None, ge=0.01, le=0.25)
    forecast_horizon_days: Optional[int] = Field(default=None, ge=1, le=90)
    weight_isolation_forest: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    weight_iqr: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    weight_arima: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    slack_webhook_url: Optional[str] = None
    alert_critical: Optional[bool] = None
    alert_high: Optional[bool] = None
    weekly_digest: Optional[bool] = None
    default_currency: Optional[str] = None
    monthly_budget_usd: Optional[float] = Field(default=None, gt=0)
    default_dry_run: Optional[bool] = None


class NotificationResponse(BaseModel):
    id: str
    title: str
    message: str
    severity: str
    read: bool
    created_at: Any


class AuditLogResponse(BaseModel):
    id: str
    user_id: Optional[str] = None
    action: str
    entity_type: str
    entity_id: str
    details: Dict[str, Any] = {}
    timestamp: Any
