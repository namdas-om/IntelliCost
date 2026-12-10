# IntelliCost — Complete AI-Powered Cloud Cost Anomaly Detection and Optimization Platform

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-16.4+-black.svg?style=flat&logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19.0+-blue.svg?style=flat&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6.svg?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-4.0+-38B2AC.svg?style=flat&logo=tailwind-css)](https://tailwindcss.com)
[![Tests](https://img.shields.io/badge/Tests-15%2F15%20Passed-emerald.svg)](https://pytest.org)

IntelliCost is an enterprise FinOps SaaS platform designed for autonomous cloud billing ingestion, multi-model ensemble anomaly detection, SHAP root cause diagnosis, human-in-the-loop approval governance, safe Boto3 remediation, and counterfactual savings verification.

---

## 1. Project Overview

Cloud infrastructure frequently experiences budget overruns from idle resources, orphaned EBS volumes, runaway data egress, and unoptimized sizing. IntelliCost provides an end-to-end closed loop:
1. **Ingest**: Ingests daily and hourly AWS Cost Explorer, CUR, and CloudWatch metrics (or 90-day synthetic benchmark data).
2. **Detect**: Employs an ensemble of **Isolation Forest**, **Statistical IQR**, and **ARIMA Residual** forecasting to catch true anomalies without alert fatigue.
3. **Diagnose**: Determines root causes with **SHAP feature attribution**, CloudTrail change event correlation, and CloudWatch utilization checks.
4. **Recommend**: Formulates prescriptive rightsizing and cleanup actions with estimated monthly and annual ROI.
5. **Govern**: Demands dual-custody human sign-off with target API diff inspections.
6. **Remediate**: Executes controlled, idempotent Boto3 actions (defaulting to dry-run preflight safety).
7. **Verify**: Audits realized savings against a 30-day counterfactual baseline.

---

## 2. Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Recharts, Lucide React, Axios.
- **Backend**: Python 3.14, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, Boto3, Uvicorn.
- **Machine Learning**: Scikit-Learn (Isolation Forest), Statsmodels (ARIMA), NumPy, Pandas, SHAP concepts.
- **Database**: PostgreSQL (with local SQLite fallback for instant zero-dependency testing).
- **Infrastructure & DevOps**: Docker, Docker Compose, AWS ECS Fargate, ALB, Terraform.

---

## 3. Architecture & Directory Structure

```
.
├── frontend/                     # Next.js 16 + React 19 App Router Frontend
│   ├── app/                      # 16 routes (Dashboard, Analytics, Anomalies, RCA, etc.)
│   ├── components/               # Enterprise charts, tables, metric cards, modals
│   ├── contexts/                 # AuthContext and FilterContext (global state)
│   ├── services/                 # Centralized API client with fallback demo data
│   └── types/                    # TypeScript interfaces
│
├── backend/                      # Modular FastAPI Backend
│   ├── app/
│   │   ├── api/v1/               # Clean RESTful routers (/costs, /anomalies, /remediation, etc.)
│   │   ├── core/                 # Config, Database, and Security (JWT, bcrypt)
│   │   ├── models/               # SQLAlchemy models (15 entities)
│   │   ├── schemas/              # Pydantic validation schemas
│   │   ├── ml/                   # Isolation Forest, Statistical IQR, ARIMA, Ensemble
│   │   ├── integrations/aws/     # Boto3 client & STS AssumeRole connector
│   │   ├── synthetic/            # 90-day FinOps dataset generator (10 scenarios)
│   │   └── remediation/          # Guardrailed Boto3 executor (dry-run safe)
│   ├── tests/                    # Unit, API, and ML tests (15 passed)
│   └── requirements.txt
│
├── infrastructure/
│   ├── terraform/                # AWS ECS Fargate, VPC, and S3 definitions
│   └── docker/
│
├── docs/                         # Architecture, AWS setup, and deployment guides
├── docker-compose.yml            # Multi-container orchestration (DB, API, Web)
├── .env.example                  # Environment template
└── README.md
```

---

## 4. Quick Start & Local Development

### Option A: Running with Docker Compose (Recommended)
```bash
# Clone and spin up PostgreSQL, FastAPI Backend, and Next.js Frontend
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API & Swagger: `http://localhost:8000/docs`

### Option B: Running Locally

#### 1. Start Backend
```bash
cd backend
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

#### 2. Start Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`. You can log in using the demo account:
- **Email**: `lead.finops@enterprise.corp`
- **Password**: `demo-password-123`
*(Or click "Launch Instant Enterprise Demo Workspace" on the login screen).*

---

## 5. Machine Learning Methodology

The platform implements an ensemble anomaly score $S \in [0, 1]$ computed as:
$$S = 0.40 \cdot S_{\text{IsolationForest}} + 0.30 \cdot S_{\text{IQR}} + 0.30 \cdot S_{\text{ARIMA}}$$

1. **Model A — Isolation Forest**: Isolates multidimensional points in cost space with a configurable 5% contamination factor.
2. **Model B — Statistical IQR**: Computes $Q_{75} + k \cdot \text{IQR}$ (default $k=2.0$) to tag severe outliers.
3. **Model C — ARIMA $(1, 1, 1)$ Forecaster**: Establishes moving historical mean and $85\%$ confidence bounds to detect residual deviations.

Severity is classified as:
- **CRITICAL**: $S \ge 0.85$ or percentage deviation $\ge 350\%$.
- **HIGH**: $S \ge 0.70$ or percentage deviation $\ge 150\%$.
- **MEDIUM**: $S \ge 0.50$ or percentage deviation $\ge 60\%$.
- **LOW**: Minor drift below alert threshold.

---

## 6. AWS Security & Least-Privilege Remediation

- **Default Read-Only**: IntelliCost operates with read-only permissions (`ce:GetCostAndUsage`, `cloudwatch:GetMetricData`).
- **Dry-Run Preflight**: All remediation actions call AWS with `DryRun=True` first to confirm IAM permissions and resource existence before live execution is allowed.
- **Dual-Custody Governance**: Destructive actions (such as instance modifications or EBS volume cleanup) require explicit approval and confirmation notes in the Approval Center.

---

## 7. Testing & Quality Assurance

Run the automated test suite covering APIs, ML models, and remediation:
```bash
cd backend
python -m pytest -v
```
All 15 tests pass out of the box with zero failures.
