# AWS Cross-Account Integration Guide

IntelliCost connects to customer AWS accounts using AWS Security Token Service (STS) `AssumeRole`.

## 1. Create IAM Role in Target AWS Account
Create an IAM Role named `IntelliCostReadOnlyRole` with the following trust relationship:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::<INTELLICOST_ACCOUNT_ID>:root"
      },
      "Action": "sts:AssumeRole",
      "Condition": {
        "StringEquals": {
          "sts:ExternalId": "intellicost-finops-auth-v1"
        }
      }
    }
  ]
}
```

## 2. Attach Read-Only FinOps Telemetry Policy
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "IntelliCostTelemetryRead",
      "Effect": "Allow",
      "Action": [
        "ce:GetCostAndUsage",
        "ce:GetDimensionValues",
        "cloudwatch:GetMetricData",
        "cloudwatch:GetMetricStatistics",
        "ec2:DescribeInstances",
        "ec2:DescribeVolumes",
        "ec2:DescribeAddresses",
        "s3:ListAllMyBuckets",
        "s3:GetBucketLocation",
        "rds:DescribeDBInstances"
      ],
      "Resource": "*"
    }
  ]
}
```

## 3. Optional Remediation Permissions (Guarded)
If the account enables remediation, attach:
- `ec2:StopInstances`
- `ec2:StartInstances`
- `ec2:ModifyInstanceAttribute`
- `ec2:ReleaseAddress`
- `ec2:DeleteVolume`
- `ec2:CreateSnapshot`
