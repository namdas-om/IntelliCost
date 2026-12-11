import uuid
import datetime
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import ensure_schema_compatibility, SessionLocal
from app.models import ApprovalRequest, utcnow
from app.synthetic.generator import SyntheticDataGenerator


@pytest.fixture(scope="session", autouse=True)
def setup_database():
    ensure_schema_compatibility()
    db = SessionLocal()
    generator = SyntheticDataGenerator(seed=42, days=90)
    generator.generate_all(db)
    db.close()


client = TestClient(app)


def test_health_check():
    for path in ("/health", "/api/v1/health"):
        response = client.get(path)
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "IntelliCost"


def test_auth_login_register_me_and_password_reset():
    # Login existing demo user
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "lead.finops@enterprise.corp", "password": "demo-password-123"},
    )
    assert res.status_code == 200
    token = res.json()["access_token"]

    # /auth/me
    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "lead.finops@enterprise.corp"

    # Register a VIEWER user and verify RBAC blocks approval actions
    unique_email = f"viewer-{uuid.uuid4().hex[:6]}@acme.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": unique_email,
            "password": "StrongPassword123!",
            "full_name": "Read Only Auditor",
            "organization_name": "Test Org",
            "role": "VIEWER",
        },
    )
    assert reg.status_code == 200
    viewer_token = reg.json()["access_token"]

    forbidden = client.post(
        "/api/v1/approvals/appr-501/approve",
        json={"comments": "Viewer attempt"},
        headers={"Authorization": f"Bearer {viewer_token}"},
    )
    assert forbidden.status_code == 403

    # Forgot + reset password flow
    forgot = client.post("/api/v1/auth/forgot-password", json={"email": unique_email})
    assert forgot.status_code == 200
    reset_token = forgot.json()["reset_token"]
    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token, "new_password": "NewPassword999!"},
    )
    assert reset.status_code == 200

    relogin = client.post(
        "/api/v1/auth/login",
        json={"email": unique_email, "password": "NewPassword999!"},
    )
    assert relogin.status_code == 200


def test_accounts_and_resources_and_costs():
    accounts = client.get("/api/v1/accounts").json()
    assert len(accounts) >= 1

    summary = client.get("/api/v1/costs/metrics/summary?days=30").json()
    assert summary["total_spend_current_month"] > 0
    assert summary["forecast_month_end_spend"] > 0

    summary_7d = client.get("/api/v1/costs/metrics/summary?days=7").json()
    summary_90d = client.get("/api/v1/costs/metrics/summary?days=90").json()
    assert summary_7d["total_spend_current_month"] < summary["total_spend_current_month"]
    assert summary["total_spend_current_month"] < summary_90d["total_spend_current_month"]

    trends = client.get("/api/v1/costs/trends?days=30&granularity=DAILY").json()
    assert len(trends) > 0

    monthly = client.get("/api/v1/costs/trends?days=90&granularity=MONTHLY").json()
    assert len(monthly) >= 2

    regions = client.get("/api/v1/costs/regions?days=30").json()
    assert len(regions) >= 1

    forecast = client.get("/api/v1/costs/forecast?horizon_days=7").json()
    assert len(forecast["forecast"]) == 7

    budgets = client.get("/api/v1/costs/budgets").json()
    assert "utilization_percentage" in budgets

    resources = client.get("/api/v1/resources").json()
    assert len(resources) >= 5


def test_anomalies_rca_recommendations_reports_and_settings():
    anomalies = client.get("/api/v1/anomalies").json()
    assert len(anomalies) >= 1
    assert any(a["severity"] == "CRITICAL" for a in anomalies)

    eval_res = client.post("/api/v1/anomalies/evaluate")
    assert eval_res.status_code == 200

    rca = client.get("/api/v1/root-cause/anom-9041").json()
    assert rca["confidence_score"] > 0.7
    assert len(rca["supporting_evidence"]) > 0
    assert len(rca["shap_contributions"]) > 0

    gen_recs = client.post("/api/v1/recommendations/generate").json()
    assert gen_recs["total_evaluated_opportunities"] >= 3

    recs = client.get("/api/v1/recommendations").json()
    assert len(recs) >= 1

    # Metrics, Workers & Model Evaluation
    workers = client.get("/api/v1/metrics/workers").json()
    assert workers["healthy_workers"] == 4

    model_eval = client.post("/api/v1/metrics/models/evaluate?days=60").json()
    assert model_eval["metrics"]["total_points"] == 60
    assert "precision" in model_eval["metrics"]

    # Settings & Audit logs
    cfg = client.get("/api/v1/settings").json()
    assert cfg["iqr_multiplier"] >= 1.0
    upd = client.put("/api/v1/settings", json={"iqr_multiplier": 2.2}).json()
    assert upd["iqr_multiplier"] == 2.2
    # Restore default
    client.put("/api/v1/settings", json={"iqr_multiplier": 2.0})

    audit = client.get("/api/v1/settings/audit-logs").json()
    assert len(audit) >= 1

    # CSV Export Report
    csv_res = client.get("/api/v1/reports/export/savings")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "BaselineCost" in csv_res.text


def test_approval_remediation_rollback_and_expiry():
    # Create an isolated approval for lifecycle testing
    res_app = client.get("/api/v1/approvals")
    assert res_app.status_code == 200
    approvals = res_app.json()
    assert len(approvals) >= 1
    appr_id = approvals[0]["id"]

    # Approve
    res_approve = client.post(
        f"/api/v1/approvals/{appr_id}/approve",
        json={"comments": "Automated lifecycle sign-off"},
    )
    assert res_approve.status_code == 200
    assert res_approve.json()["status"] == "APPROVED"

    # Execute dry-run remediation
    res_exec = client.post(
        "/api/v1/remediation/execute",
        json={"approval_id": appr_id, "is_dry_run": True},
    )
    assert res_exec.status_code == 200
    log = res_exec.json()
    assert log["status"] == "SUCCESS"
    assert log["is_dry_run"] is True
    assert log["validation_check_passed"] is True

    # Test expired approval rejection
    db = SessionLocal()
    exp_id = f"appr-exp-{uuid.uuid4().hex[:6]}"
    db.add(
        ApprovalRequest(
            id=exp_id,
            organization_id="org-enterprise-1",
            account_id="acc-1",
            recommendation_id="rec-101",
            recommendation_title="Expired test",
            resource_id="i-08a9f4c32e5b7a110",
            service="Amazon EC2",
            action_type="STOP_EC2",
            target_configuration={},
            current_configuration={},
            estimated_monthly_savings=10.0,
            risk="LOW",
            status="PENDING_APPROVAL",
            requested_at=utcnow() - datetime.timedelta(days=10),
            expires_at=utcnow() - datetime.timedelta(days=1),
        )
    )
    db.commit()
    db.close()

    exp_res = client.post(f"/api/v1/approvals/{exp_id}/approve", json={})
    assert exp_res.status_code == 400


def test_company_portal_rbac_and_finops_override():
    # Company Executive Portal user logs in with VIEWER role
    company_login = client.post(
        "/api/v1/auth/login",
        json={"email": "company@enterprise.corp", "password": "company-demo-123"},
    )
    assert company_login.status_code == 200
    company_token = company_login.json()["access_token"]
    company_headers = {"Authorization": f"Bearer {company_token}"}

    me_company = client.get("/api/v1/auth/me", headers=company_headers)
    assert me_company.status_code == 200
    assert me_company.json()["role"] == "VIEWER"

    # FinOps Engineer logs in (Om Namdas)
    finops_login = client.post(
        "/api/v1/auth/login",
        json={"email": "lead.finops@enterprise.corp", "password": "demo-password-123"},
    )
    assert finops_login.status_code == 200
    finops_token = finops_login.json()["access_token"]
    finops_headers = {"Authorization": f"Bearer {finops_token}"}

    me_finops = client.get("/api/v1/auth/me", headers=finops_headers)
    assert me_finops.status_code == 200
    assert me_finops.json()["role"] == "FINOPS_ENGINEER"
    assert me_finops.json()["full_name"] == "Om Namdas"

    # Fetch an approval request ID to target
    approvals = client.get("/api/v1/approvals", headers=finops_headers).json()
    assert len(approvals) >= 1
    target_appr_id = approvals[0]["id"]

    # Company (VIEWER) MUST be forbidden from executing system override
    forbidden_res = client.post(
        "/api/v1/remediation/override",
        headers=company_headers,
        json={
            "approval_id": target_appr_id,
            "is_dry_run": True,
            "override_reason": "Company viewer attempting unauthorized override",
        },
    )
    assert forbidden_res.status_code == 403

    # FinOps Engineer CAN override system gates and record an audited execution
    override_res = client.post(
        "/api/v1/remediation/override",
        headers=finops_headers,
        json={
            "approval_id": target_appr_id,
            "is_dry_run": True,
            "override_reason": "Emergency FinOps engineer override verified via pytest",
        },
    )
    assert override_res.status_code == 200
    payload = override_res.json()
    assert payload["status"] == "SUCCESS"
    assert payload["is_dry_run"] is True


def test_multi_cloud_providers_and_events():
    prov_res = client.get("/api/v1/costs/providers?days=30")
    assert prov_res.status_code == 200
    providers = {p["provider"]: p for p in prov_res.json()}
    for expected in ("AWS", "AZURE", "GCP", "OPENSTACK"):
        assert expected in providers
        assert providers[expected]["cost"] > 0

    events_res = client.get("/api/v1/costs/events")
    assert events_res.status_code == 200
    events = events_res.json()
    assert len(events) >= 5
    event_providers = {e["provider"] for e in events}
    assert "AZURE" in event_providers
    assert "GCP" in event_providers


