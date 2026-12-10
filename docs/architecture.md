# IntelliCost System Architecture

## Overview
IntelliCost is a closed-loop FinOps intelligence and remediation platform. It ingests telemetry, detects expenditure anomalies, computes SHAP root cause attributions, recommends verified optimizations, and enforces safe, human-approved Boto3 remediation.

```mermaid
flowchart TD
    subgraph Ingestion ["1. Data Ingestion & Synthesis"]
        AWS_CE["AWS Cost Explorer"]
        AWS_CUR["Cost & Usage Reports (S3)"]
        AWS_CW["CloudWatch Metrics"]
        SYNTH["90-Day Synthetic Engine (10 Scenarios)"]
    end

    subgraph ML_Engine ["2. AI/ML Ensemble Pipeline"]
        IF["Model A: Isolation Forest (Contamination=0.05)"]
        IQR["Model B: Statistical IQR & Z-Score"]
        ARIMA["Model C: ARIMA Time-Series Forecaster"]
        ENS["Ensemble Classifier (40% IF / 30% IQR / 30% ARIMA)"]
    end

    subgraph Diagnosis ["3. Root Cause & Optimization"]
        SHAP["SHAP Feature Importance"]
        CT["CloudTrail Event Correlation"]
        REC["Rule-Based & ML Recommendation Engine"]
    end

    subgraph Governance ["4. Guardrailed Remediation"]
        SIGN["Human Dual-Custody Approval Queue"]
        EXEC["Idempotent Boto3 Remediation (Dry-Run by Default)"]
        AUDIT["Counterfactual Baseline Savings Auditor"]
    end

    Ingestion --> ML_Engine
    ML_Engine --> Diagnosis
    Diagnosis --> Governance
```

## Security & Least Privilege
- **STS AssumeRole**: Cross-account role assumption with external ID.
- **Dry-Run Enforcement**: Default dry-run execution on all state-changing actions.
- **Zero-Egress Telemetry**: Read-only policies for standard discovery.
