# IntelliCost API v1 Reference

Base URL: `http://localhost:8000/api/v1`  
Interactive Swagger Docs: `http://localhost:8000/docs`  
ReDoc: `http://localhost:8000/redoc`

## Health
- `GET /health` and `GET /api/v1/health` — Application readiness and environment check.

## Authentication & Users
- `POST /api/v1/auth/login` — Authenticates email/password and returns JWT bearer token.
- `POST /api/v1/auth/register` — Creates organization, default settings, user, and returns JWT.
- `GET /api/v1/auth/me` — Returns current authenticated user profile.
- `POST /api/v1/auth/forgot-password` — Issues short-lived password reset token.
- `POST /api/v1/auth/reset-password` — Resets password from valid reset token.
- `GET /api/v1/users/me`, `PATCH /api/v1/users/me`, `GET /api/v1/users`, `PATCH /api/v1/users/{user_id}/role`.

## Cloud Accounts & AWS Integration
- `GET /api/v1/accounts` — Lists connected AWS accounts.
- `POST /api/v1/accounts` — Connects AWS account via STS Role ARN and optional External ID.
- `POST /api/v1/accounts/{id}/validate` — Validates STS `AssumeRole` + `GetCallerIdentity`.
- `DELETE /api/v1/accounts/{id}` — Marks account disconnected and disables remediation.
- `POST /api/v1/aws/validate` — Standalone STS role validation.
- `POST /api/v1/aws/sync/{account_id}` — Collects Cost Explorer, EC2, EBS, S3, RDS and ingests through `CloudDataProcessor`.
- `POST /api/v1/aws/cur/ingest/{account_id}` — Parses CSV/GZIP Cost and Usage Reports from S3.
- `GET /api/v1/aws/freshness` — Exposes last sync timestamp and billing lag metadata.

## Cost Analytics, Resources & Metrics
- `GET /api/v1/costs/metrics/summary` — Live KPI summary (current vs prior 30d spend, ARIMA forecast, potential & verified savings).
- `GET /api/v1/costs/trends` — Supports `account_id`, `service`, `region`, `days`, `granularity=DAILY|MONTHLY`.
- `GET /api/v1/costs/services` — Service spend breakdown with period trends.
- `GET /api/v1/costs/regions` — Regional spend breakdown.
- `GET /api/v1/costs/forecast` — Out-of-sample ARIMA forecast with 85% prediction intervals.
- `GET /api/v1/costs/budgets` — Spend vs organization monthly budget.
- `GET /api/v1/resources` & `GET /api/v1/resources/{id}` — Filterable resource inventory with optimization flags.
- `GET /api/v1/metrics/usage`, `GET /api/v1/metrics/workers`, `GET /api/v1/metrics/models`, `POST /api/v1/metrics/models/evaluate`.

## Intelligence, Governance, Remediation & Reporting
- `GET /api/v1/anomalies`, `GET /api/v1/anomalies/{id}`, `PATCH /api/v1/anomalies/{id}/status`, `POST /api/v1/anomalies/evaluate`.
- `GET /api/v1/root-cause/{anomaly_id}` — Pearson/Spearman correlation, Decision Tree + SHAP attribution RCA.
- `GET /api/v1/recommendations`, `POST /api/v1/recommendations/generate`.
- `GET /api/v1/approvals`, `GET /api/v1/approvals/{id}`, `POST /api/v1/approvals/{id}/approve`, `POST /api/v1/approvals/{id}/reject`.
- `GET /api/v1/remediation/logs`, `POST /api/v1/remediation/execute`, `POST /api/v1/remediation/{log_id}/rollback`.
- `GET /api/v1/savings/verifications`, `POST /api/v1/savings/verify/{remediation_id}`, `GET /api/v1/savings/summary`.
- `GET /api/v1/reports/{summary|anomalies|optimizations|remediations|savings}` & `GET /api/v1/reports/export/{report_type}`.
- `GET /api/v1/settings`, `PUT /api/v1/settings`, `GET /api/v1/settings/notifications`, `POST /api/v1/settings/notifications/{id}/read`, `GET /api/v1/settings/audit-logs`.
- `POST /api/v1/simulation/generate`, `POST /api/v1/simulation/export-csv`.
