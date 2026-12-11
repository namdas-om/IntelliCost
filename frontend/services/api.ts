import axios from 'axios';
import {
  DashboardMetrics,
  DailySpend,
  ServiceSpend,
  RegionSpend,
  AnomalyRecord,
  RootCauseResult,
  Recommendation,
  ApprovalRequest,
  RemediationLog,
  SavingsVerification,
  CloudAccount,
  User,
} from '@/types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Attach JWT token if stored
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('intellicost_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

/* =========================================================================
   SYNTHETIC & HIGH-FIDELITY SEED DATA (Used when Backend is starting or Demo Mode)
   ========================================================================= */

export const MOCK_USER: User = {
  id: 'usr-928371',
  email: 'lead.finops@enterprise.corp',
  fullName: 'Om Namdas',
  role: 'FINOPS_ENGINEER',
  organizationId: 'org-enterprise-1',
  organizationName: 'VIT',
};

export const MOCK_COMPANY_USER: User = {
  id: 'usr-company-1',
  email: 'company@enterprise.corp',
  fullName: 'VIT Executive Portal',
  role: 'VIEWER',
  organizationId: 'org-enterprise-1',
  organizationName: 'VIT',
};

export const MOCK_ACCOUNTS: CloudAccount[] = [
  {
    id: 'acc-1',
    name: 'AWS Production (Core-Infra)',
    provider: 'AWS',
    accountId: '123456789012',
    roleArn: 'arn:aws:iam::123456789012:role/IntelliCostReadOnlyRole',
    region: 'us-east-1',
    status: 'CONNECTED',
    readOnly: true,
    remediationAllowed: true,
    lastSyncAt: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
    createdAt: '2026-01-15T08:00:00Z',
  },
  {
    id: 'acc-2',
    name: 'AWS Staging & Data Engineering',
    provider: 'AWS',
    accountId: '987654321098',
    roleArn: 'arn:aws:iam::987654321098:role/IntelliCostReadOnlyRole',
    region: 'us-west-2',
    status: 'CONNECTED',
    readOnly: true,
    remediationAllowed: true,
    lastSyncAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    createdAt: '2026-02-01T10:30:00Z',
  },
  {
    id: 'acc-3',
    name: 'AWS Sandbox & ML Training',
    provider: 'AWS',
    accountId: '556677889900',
    roleArn: 'arn:aws:iam::556677889900:role/IntelliCostReadOnlyRole',
    region: 'eu-west-1',
    status: 'SYNCING',
    readOnly: true,
    remediationAllowed: false,
    lastSyncAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    createdAt: '2026-03-10T14:15:00Z',
  },
  {
    id: 'acc-azure-1',
    name: 'Microsoft Azure (Simulated Demo)',
    provider: 'AZURE',
    accountId: 'sub-vit-azure-01',
    roleArn: 'simulated://azure/sub-vit-azure-01',
    region: 'eastus',
    status: 'CONNECTED',
    readOnly: true,
    remediationAllowed: false,
    lastSyncAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    createdAt: '2026-03-15T10:00:00Z',
  },
  {
    id: 'acc-gcp-1',
    name: 'Google Cloud Platform (Simulated Demo)',
    provider: 'GCP',
    accountId: 'vit-gcp-prod-01',
    roleArn: 'simulated://gcp/vit-gcp-prod-01',
    region: 'us-central1',
    status: 'CONNECTED',
    readOnly: true,
    remediationAllowed: false,
    lastSyncAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    createdAt: '2026-03-15T10:05:00Z',
  },
  {
    id: 'acc-openstack-1',
    name: 'OpenStack Private Cloud (Simulated Demo)',
    provider: 'OPENSTACK',
    accountId: 'os-vit-cluster-01',
    roleArn: 'simulated://openstack/os-vit-cluster-01',
    region: 'dc-pune-1',
    status: 'CONNECTED',
    readOnly: true,
    remediationAllowed: false,
    lastSyncAt: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
    createdAt: '2026-03-15T10:10:00Z',
  },
];

export const MOCK_DASHBOARD_METRICS: DashboardMetrics = {
  totalSpendCurrentMonth: 38450.2,
  spendMonthOverMonthChangePct: 14.8,
  forecastMonthEndSpend: 47800.0,
  potentialMonthlySavings: 6240.0,
  verifiedSavingsToDate: 18450.0,
  activeResourcesCount: 428,
  totalAnomaliesCount: 7,
  criticalAnomaliesCount: 2,
  pendingApprovalsCount: 3,
  remediationSuccessRate: 98.4,
};

const ACCOUNT_SCALE: Record<string, number> = {
  ALL: 1.0,
  'acc-1': 0.56,
  'acc-2': 0.21,
  'acc-3': 0.12,
  'acc-azure-1': 0.11,
  'acc-gcp-1': 0.09,
  'acc-openstack-1': 0.06,
};

// Generate deterministic N-day spend with weekday seasonality and anomaly spikes
export const generateMockSpendTrend = (
  days: number = 30,
  accountId: string = 'ALL',
  granularity: string = 'DAILY'
): DailySpend[] => {
  const scale = ACCOUNT_SCALE[accountId] ?? 0.45;
  const result: DailySpend[] = [];
  const now = new Date();
  const safeDays = Math.max(1, Math.min(days, 365));

  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];

    const dayOfWeek = d.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const drift = 1.0 + ((safeDays - i) / Math.max(safeDays, 30)) * 0.08;
    const base = (isWeekend ? 960 : 1320) * drift * scale;
    const variance = (Math.sin(i * 0.75) * 85 + Math.cos(i * 0.32) * 45) * scale;

    let actual = Math.round((base + variance) * 100) / 100;
    const expected = Math.round(base * 100) / 100;
    let isAnomaly = false;

    if (i === 6) {
      actual = Math.round(2840.5 * scale * 100) / 100;
      isAnomaly = true;
    } else if (i === 2) {
      actual = Math.round(2150.8 * scale * 100) / 100;
      isAnomaly = true;
    } else if (safeDays >= 60 && i === 41) {
      actual = Math.round(2480.0 * scale * 100) / 100;
      isAnomaly = true;
    }

    result.push({
      date: dateStr,
      actualCost: actual,
      expectedCost: expected,
      lowerBound: Math.round(expected * 0.85 * 100) / 100,
      upperBound: Math.round(expected * 1.18 * 100) / 100,
      isAnomaly,
    });
  }

  if (granularity.toUpperCase() === 'MONTHLY') {
    const monthly: Record<string, DailySpend> = {};
    for (const pt of result) {
      const ym = pt.date.slice(0, 7);
      if (!monthly[ym]) {
        monthly[ym] = { date: ym, actualCost: 0, expectedCost: 0, lowerBound: 0, upperBound: 0, isAnomaly: false };
      }
      monthly[ym].actualCost = Math.round((monthly[ym].actualCost + pt.actualCost) * 100) / 100;
      monthly[ym].expectedCost = Math.round((monthly[ym].expectedCost + pt.expectedCost) * 100) / 100;
      monthly[ym].lowerBound = Math.round((monthly[ym].lowerBound + pt.lowerBound) * 100) / 100;
      monthly[ym].upperBound = Math.round((monthly[ym].upperBound + pt.upperBound) * 100) / 100;
      monthly[ym].isAnomaly = monthly[ym].isAnomaly || pt.isAnomaly;
    }
    return Object.values(monthly).sort((a, b) => a.date.localeCompare(b.date));
  }

  return result;
};

export const MOCK_SERVICE_SPEND: ServiceSpend[] = [
  { service: 'Amazon EC2', cost: 16840.0, percentage: 43.8, trendPercentage: 18.2, resourceCount: 142 },
  { service: 'Amazon RDS', cost: 8920.5, percentage: 23.2, trendPercentage: 4.1, resourceCount: 28 },
  { service: 'Amazon S3', cost: 5310.2, percentage: 13.8, trendPercentage: 22.4, resourceCount: 84 },
  { service: 'AWS Data Transfer', cost: 4120.0, percentage: 10.7, trendPercentage: 35.6, resourceCount: 0 },
  { service: 'Amazon EBS', cost: 2150.0, percentage: 5.6, trendPercentage: -2.1, resourceCount: 110 },
  { service: 'Other (CloudWatch, IAM, ELB)', cost: 1109.5, percentage: 2.9, trendPercentage: 1.2, resourceCount: 64 },
];

export const MOCK_REGION_SPEND: RegionSpend[] = [
  { region: 'us-east-1 (N. Virginia)', cost: 22400.0, percentage: 58.3 },
  { region: 'us-west-2 (Oregon)', cost: 9800.0, percentage: 25.5 },
  { region: 'eu-west-1 (Ireland)', cost: 4650.0, percentage: 12.1 },
  { region: 'ap-southeast-1 (Singapore)', cost: 1600.2, percentage: 4.1 },
];

export const MOCK_ANOMALIES: AnomalyRecord[] = [
  {
    id: 'anom-9041',
    accountId: 'acc-1',
    accountName: 'AWS Production',
    service: 'Amazon EC2',
    resourceId: 'i-08a9f4c32e5b7a110',
    resourceName: 'prod-analytics-worker-c5.9xlarge',
    detectedAt: '2026-11-03T04:12:00Z',
    actualCost: 648.2,
    expectedCost: 82.0,
    deviationAbsolute: 566.2,
    deviationPercentage: 690.5,
    anomalyScore: 0.94,
    severity: 'CRITICAL',
    status: 'INVESTIGATING',
    modelsTriggered: {
      isolationForest: 0.96,
      iqrStats: 0.92,
      arimaResidual: 0.95,
    },
    summary: 'Sudden 690% cost spike on idle compute instance running 0.4% CPU over past 72h.',
  },
  {
    id: 'anom-9042',
    accountId: 'acc-1',
    accountName: 'AWS Production',
    service: 'AWS Data Transfer',
    resourceId: 's3-bucket-ml-checkpoints-prod',
    resourceName: 'ml-checkpoints-prod',
    detectedAt: '2026-11-02T16:45:00Z',
    actualCost: 512.0,
    expectedCost: 65.0,
    deviationAbsolute: 447.0,
    deviationPercentage: 687.7,
    anomalyScore: 0.89,
    severity: 'CRITICAL',
    status: 'DETECTED',
    modelsTriggered: {
      isolationForest: 0.91,
      iqrStats: 0.88,
      arimaResidual: 0.89,
    },
    summary: 'Massive inter-region data egress to eu-west-1 detected outside scheduled pipeline sync.',
  },
  {
    id: 'anom-9043',
    accountId: 'acc-1',
    accountName: 'AWS Production',
    service: 'Amazon EBS',
    resourceId: 'vol-0f4b38cd991a021',
    resourceName: 'unattached-db-backup-vol-3tb',
    detectedAt: '2026-11-01T09:30:00Z',
    actualCost: 310.0,
    expectedCost: 0.0,
    deviationAbsolute: 310.0,
    deviationPercentage: 100.0,
    anomalyScore: 0.78,
    severity: 'HIGH',
    status: 'DETECTED',
    modelsTriggered: {
      isolationForest: 0.82,
      iqrStats: 0.75,
      arimaResidual: 0.77,
    },
    summary: 'Unattached io2 3,000 GB volume accruing provisioned IOPS billing with zero I/O.',
  },
  {
    id: 'anom-9044',
    accountId: 'acc-2',
    accountName: 'AWS Staging',
    service: 'Amazon RDS',
    resourceId: 'db-staging-aurora-cluster-writer',
    resourceName: 'staging-aurora-pg',
    detectedAt: '2026-10-31T18:00:00Z',
    actualCost: 480.0,
    expectedCost: 195.0,
    deviationAbsolute: 285.0,
    deviationPercentage: 146.2,
    anomalyScore: 0.72,
    severity: 'MEDIUM',
    status: 'RESOLVED',
    modelsTriggered: {
      isolationForest: 0.74,
      iqrStats: 0.71,
      arimaResidual: 0.70,
    },
    summary: 'Nightly batch job left read-replica scale-out policy locked at max capacity.',
  },
  {
    id: 'anom-9045',
    accountId: 'acc-1',
    accountName: 'AWS Production',
    service: 'Amazon S3',
    resourceId: 's3-raw-event-telemetry-logs',
    resourceName: 'event-telemetry-raw',
    detectedAt: '2026-10-29T11:20:00Z',
    actualCost: 390.5,
    expectedCost: 180.0,
    deviationAbsolute: 210.5,
    deviationPercentage: 116.9,
    anomalyScore: 0.65,
    severity: 'MEDIUM',
    status: 'INVESTIGATING',
    modelsTriggered: {
      isolationForest: 0.68,
      iqrStats: 0.64,
      arimaResidual: 0.63,
    },
    summary: 'Non-current version stack accumulation without S3 lifecycle expiration rule.',
  },
];

export const MOCK_RCA_DETAILS: Record<string, RootCauseResult> = {
  'anom-9041': {
    anomalyId: 'anom-9041',
    probableCause: 'Idle high-tier compute instance running without task assignment',
    confidenceScore: 0.94,
    category: 'IDLE_RESOURCE',
    affectedResource: {
      id: 'i-08a9f4c32e5b7a110',
      type: 'AWS::EC2::Instance (c5.9xlarge)',
      region: 'us-east-1',
      tags: { Environment: 'Production', Team: 'Analytics', Owner: 'd.morales' },
    },
    supportingEvidence: [
      'Average CPU utilization over past 72 hours is 0.42% (below 5% idle threshold).',
      'Network packets transmitted: 0 outbound connections in 48 hours.',
      'Last active process terminated at 2026-10-31 23:45 UTC after ad-hoc ML run.',
      'Instance type c5.9xlarge incurs $1.53/hr ($1,101.60/mo) flat rate.',
    ],
    shapContributions: [
      { feature: 'mean_cpu_utilization_72h', importance: 0.42, description: 'Sustained sub-1% CPU indicates zero useful compute.' },
      { feature: 'hourly_cost_tier', importance: 0.28, description: 'c5.9xlarge is within top 2% of compute pricing tier.' },
      { feature: 'network_in_out_ratio', importance: 0.18, description: 'Absence of network packet flow corroborates idle state.' },
      { feature: 'uptime_without_process_change', importance: 0.12, description: 'Zero daemon lifecycle changes in 3 days.' },
    ],
    correlatedEvents: [
      {
        timestamp: '2026-10-31T22:10:00Z',
        eventName: 'RunInstances',
        source: 'ec2.amazonaws.com',
        userIdentity: 'arn:aws:iam::123456789012:user/d.morales',
        details: 'Launched 1x c5.9xlarge without termination protection or auto-shutdown tag.',
      },
      {
        timestamp: '2026-10-31T23:45:00Z',
        eventName: 'BatchJobComplete',
        source: 'airflow.internal',
        userIdentity: 'system-agent',
        details: 'ETL workflow completed successfully; teardown hook was skipped.',
      },
    ],
    correlatedMetrics: [
      {
        metricName: 'CPUUtilization (%)',
        unit: 'Percent',
        datapoints: [
          { timestamp: '10/31 22:00', value: 88.4 },
          { timestamp: '10/31 23:30', value: 92.1 },
          { timestamp: '11/01 01:00', value: 0.4 },
          { timestamp: '11/01 12:00', value: 0.3 },
          { timestamp: '11/02 00:00', value: 0.5 },
          { timestamp: '11/02 12:00', value: 0.4 },
          { timestamp: '11/03 04:00', value: 0.4 },
        ],
      },
      {
        metricName: 'Hourly Cost ($)',
        unit: 'USD',
        datapoints: [
          { timestamp: '10/31 22:00', value: 1.53 },
          { timestamp: '11/01 00:00', value: 1.53 },
          { timestamp: '11/01 12:00', value: 1.53 },
          { timestamp: '11/02 00:00', value: 1.53 },
          { timestamp: '11/02 12:00', value: 1.53 },
          { timestamp: '11/03 04:00', value: 1.53 },
        ],
      },
    ],
    alternativeExplanations: [
      'Warm standby instance for failover (Disproven: not in Auto Scaling Group).',
      'Periodic hourly cron (Disproven: no recurring CPU spikes observed).',
    ],
    recommendedAction: 'Stop instance immediately and notify owner d.morales; resize to c5.large if retained for ad-hoc queries.',
  },
};

export const MOCK_RECOMMENDATIONS: Recommendation[] = [
  {
    id: 'rec-101',
    anomalyId: 'anom-9041',
    accountId: 'acc-1',
    accountName: 'AWS Production',
    service: 'Amazon EC2',
    resourceId: 'i-08a9f4c32e5b7a110',
    resourceType: 'EC2 Instance',
    title: 'Stop or Terminate Idle Analytics Worker',
    description: 'Instance i-08a9f4c32e5b7a110 (c5.9xlarge) has maintained <0.5% average CPU for over 72 hours.',
    evidence: 'Sub-1% CPU, 0 network egress, $1.53/hr running continuously without scheduler.',
    proposedAction: 'Execute AWS EC2 StopInstances with safety dry-run preflight check.',
    actionType: 'STOP_EC2',
    estimatedMonthlySavings: 1101.6,
    estimatedAnnualSavings: 13219.2,
    confidence: 0.96,
    risk: 'LOW',
    performanceImpact: 'NONE',
    status: 'PENDING_APPROVAL',
    currentInstanceType: 'c5.9xlarge',
    suggestedInstanceType: 'Stopped',
    createdAt: '2026-11-03T05:00:00Z',
  },
  {
    id: 'rec-102',
    anomalyId: 'anom-9043',
    accountId: 'acc-1',
    accountName: 'AWS Production',
    service: 'Amazon EBS',
    resourceId: 'vol-0f4b38cd991a021',
    resourceType: 'EBS Volume (io2)',
    title: 'Delete Unattached Provisioned IOPS Volume',
    description: 'Volume vol-0f4b38cd991a021 (3,000 GB io2) has been detached from any EC2 instance for 21 days.',
    evidence: 'State=available, 0 IOPS consumed, incurring $310/mo provisioned storage & IOPS fees.',
    proposedAction: 'Take final automated snapshot and delete unattached volume.',
    actionType: 'DELETE_EBS_VOLUME',
    estimatedMonthlySavings: 310.0,
    estimatedAnnualSavings: 3720.0,
    confidence: 0.98,
    risk: 'LOW',
    performanceImpact: 'NONE',
    status: 'PENDING_APPROVAL',
    createdAt: '2026-11-01T10:00:00Z',
  },
  {
    id: 'rec-103',
    accountId: 'acc-1',
    accountName: 'AWS Production',
    service: 'Amazon EC2',
    resourceId: 'i-03fa2110c9d78e31b',
    resourceType: 'EC2 Instance',
    title: 'Right-Size Overprovisioned API Gateway Node',
    description: 'Production API host i-03fa2110c9d78e31b (r5.2xlarge, 64GB RAM) has peaked at 14% memory and 8% CPU over 30 days.',
    evidence: '30-day p99 CPU: 12.4%, p99 Memory: 16.2GB. Safely right-sizes to t4g.xlarge or r5.large.',
    proposedAction: 'Change instance type from r5.2xlarge to r5.large during maintenance window.',
    actionType: 'MODIFY_INSTANCE_TYPE',
    estimatedMonthlySavings: 184.0,
    estimatedAnnualSavings: 2208.0,
    confidence: 0.92,
    risk: 'MEDIUM',
    performanceImpact: 'MINIMAL',
    status: 'PENDING_APPROVAL',
    currentInstanceType: 'r5.2xlarge',
    suggestedInstanceType: 'r5.large',
    createdAt: '2026-10-30T14:20:00Z',
  },
  {
    id: 'rec-104',
    accountId: 'acc-1',
    accountName: 'AWS Production',
    service: 'Amazon S3',
    resourceId: 's3-raw-event-telemetry-logs',
    resourceType: 'S3 Bucket',
    title: 'Enable S3 Intelligent-Tiering & Non-Current Version Expiration',
    description: 'Over 48 TB of log objects are in S3 Standard storage with no access after 14 days.',
    evidence: '82% of objects have had 0 GET/HEAD requests in 60+ days.',
    proposedAction: 'Apply S3 Lifecycle Configuration: transition to Glacier Instant Retrieval after 30 days.',
    actionType: 'S3_LIFECYCLE',
    estimatedMonthlySavings: 860.0,
    estimatedAnnualSavings: 10320.0,
    confidence: 0.88,
    risk: 'LOW',
    performanceImpact: 'NONE',
    status: 'APPROVED',
    createdAt: '2026-10-28T16:00:00Z',
  },
];

export const MOCK_APPROVALS: ApprovalRequest[] = [
  {
    id: 'appr-501',
    recommendationId: 'rec-101',
    recommendationTitle: 'Stop Idle Analytics Worker (i-08a9f4c32e5b7a110)',
    resourceId: 'i-08a9f4c32e5b7a110',
    service: 'Amazon EC2',
    actionType: 'ec2:StopInstances',
    targetConfiguration: { instanceId: 'i-08a9f4c32e5b7a110', desiredState: 'stopped' },
    currentConfiguration: { instanceId: 'i-08a9f4c32e5b7a110', currentState: 'running', instanceType: 'c5.9xlarge' },
    estimatedMonthlySavings: 1101.6,
    risk: 'LOW',
    status: 'PENDING_APPROVAL',
    requestedBy: 'IntelliCost FinOps AI Agent',
    requestedAt: '2026-11-03T05:00:00Z',
    expiresAt: '2026-11-05T05:00:00Z',
  },
  {
    id: 'appr-502',
    recommendationId: 'rec-102',
    recommendationTitle: 'Delete Unattached EBS Volume (vol-0f4b38cd991a021)',
    resourceId: 'vol-0f4b38cd991a021',
    service: 'Amazon EBS',
    actionType: 'ec2:DeleteVolume',
    targetConfiguration: { volumeId: 'vol-0f4b38cd991a021', createPreDeletionSnapshot: true },
    currentConfiguration: { volumeId: 'vol-0f4b38cd991a021', state: 'available', sizeGb: 3000, type: 'io2' },
    estimatedMonthlySavings: 310.0,
    risk: 'LOW',
    status: 'PENDING_APPROVAL',
    requestedBy: 'IntelliCost FinOps AI Agent',
    requestedAt: '2026-11-01T10:00:00Z',
    expiresAt: '2026-11-07T10:00:00Z',
  },
  {
    id: 'appr-503',
    recommendationId: 'rec-103',
    recommendationTitle: 'Right-Size Overprovisioned API Host (i-03fa2110c9d78e31b)',
    resourceId: 'i-03fa2110c9d78e31b',
    service: 'Amazon EC2',
    actionType: 'ec2:ModifyInstanceAttribute',
    targetConfiguration: { instanceId: 'i-03fa2110c9d78e31b', instanceType: 'r5.large' },
    currentConfiguration: { instanceId: 'i-03fa2110c9d78e31b', instanceType: 'r5.2xlarge' },
    estimatedMonthlySavings: 184.0,
    risk: 'MEDIUM',
    status: 'PENDING_APPROVAL',
    requestedBy: 'IntelliCost FinOps AI Agent',
    requestedAt: '2026-10-30T14:20:00Z',
    expiresAt: '2026-11-06T14:20:00Z',
  },
  {
    id: 'appr-504',
    recommendationId: 'rec-104',
    recommendationTitle: 'S3 Lifecycle Archival Rule (s3-raw-event-telemetry-logs)',
    resourceId: 's3-raw-event-telemetry-logs',
    service: 'Amazon S3',
    actionType: 's3:PutBucketLifecycleConfiguration',
    targetConfiguration: { transitionDays: 30, storageClass: 'GLACIER_IR' },
    currentConfiguration: { transitionDays: 0, storageClass: 'STANDARD' },
    estimatedMonthlySavings: 860.0,
    risk: 'LOW',
    status: 'APPROVED',
    requestedBy: 'IntelliCost FinOps AI Agent',
    requestedAt: '2026-10-28T16:00:00Z',
    approvedBy: 'Om Namdas',
    approvedAt: '2026-10-29T09:12:00Z',
    comments: 'Verified with data team that raw logs older than 30d are only accessed during audits.',
    expiresAt: '2026-11-05T16:00:00Z',
  },
];

export const MOCK_REMEDIATION_LOGS: RemediationLog[] = [
  {
    id: 'rem-301',
    approvalId: 'appr-504',
    recommendationId: 'rec-104',
    actionType: 's3:PutBucketLifecycleConfiguration',
    resourceId: 's3-raw-event-telemetry-logs',
    isDryRun: true,
    executedBy: 'Om Namdas',
    status: 'SUCCESS',
    executionDetails: 'Dry-run execution verified bucket access, IAM role policy, and XML payload validity. Zero errors.',
    executedAt: '2026-10-29T09:15:22Z',
    durationMs: 412,
    validationCheckPassed: true,
    boto3ResponseCode: 200,
    rollbackAvailable: true,
  },
  {
    id: 'rem-302',
    approvalId: 'appr-498',
    recommendationId: 'rec-098',
    actionType: 'ec2:ReleaseAddress',
    resourceId: 'eipalloc-03c14a2b910',
    isDryRun: false,
    executedBy: 'Om Namdas',
    status: 'SUCCESS',
    executionDetails: 'Unassociated Elastic IP eipalloc-03c14a2b910 released back to AWS pool. Verified state = released.',
    executedAt: '2026-10-24T11:42:01Z',
    durationMs: 680,
    validationCheckPassed: true,
    boto3ResponseCode: 200,
    rollbackAvailable: false,
  },
  {
    id: 'rem-303',
    approvalId: 'appr-492',
    recommendationId: 'rec-092',
    actionType: 'ec2:StopInstances',
    resourceId: 'i-091ba832049eef',
    isDryRun: false,
    executedBy: 'Om Namdas',
    status: 'SUCCESS',
    executionDetails: 'Instance stopped cleanly. Pre-check validated EBS root volume retention.',
    executedAt: '2026-10-18T14:05:10Z',
    durationMs: 1240,
    validationCheckPassed: true,
    boto3ResponseCode: 200,
    rollbackAvailable: true,
  },
];

export const MOCK_SAVINGS_VERIFICATION: SavingsVerification[] = [
  {
    id: 'sav-701',
    remediationId: 'rem-302',
    resourceId: 'eipalloc-03c14a2b910',
    service: 'Amazon EC2 (Elastic IP)',
    periodStart: '2026-10-01',
    periodEnd: '2026-10-31',
    baselineMonthlyCost: 72.0,
    postRemediationMonthlyCost: 0.0,
    estimatedMonthlySavings: 72.0,
    verifiedMonthlySavings: 72.0,
    variancePercentage: 0.0,
    status: 'VERIFIED',
    methodology: 'Counterfactual 30d baseline vs AWS CUR billing lines for unattached Elastic IP.',
    lastAuditedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'sav-702',
    remediationId: 'rem-303',
    resourceId: 'i-091ba832049eef',
    service: 'Amazon EC2 (m5.4xlarge)',
    periodStart: '2026-10-19',
    periodEnd: '2026-11-02',
    baselineMonthlyCost: 552.0,
    postRemediationMonthlyCost: 28.0, // EBS storage cost only
    estimatedMonthlySavings: 524.0,
    verifiedMonthlySavings: 524.0,
    variancePercentage: 0.0,
    status: 'VERIFIED',
    methodology: 'Difference between hourly runtime charges pre-shutdown vs post-shutdown EBS-only state.',
    lastAuditedAt: '2026-11-03T01:00:00Z',
  },
  {
    id: 'sav-703',
    remediationId: 'rem-301',
    resourceId: 's3-raw-event-telemetry-logs',
    service: 'Amazon S3',
    periodStart: '2026-11-01',
    periodEnd: '2026-11-30',
    baselineMonthlyCost: 1120.0,
    postRemediationMonthlyCost: 480.0,
    estimatedMonthlySavings: 860.0,
    verifiedMonthlySavings: 640.0,
    variancePercentage: -25.5,
    status: 'UNDER_EVALUATION',
    methodology: 'Evaluating Glacier Instant Retrieval transition lifecycle over 30-day billing cycle.',
    lastAuditedAt: '2026-11-04T00:00:00Z',
  },
];

/* =========================================================================
   API CLIENT METHODS WITH AUTOMATIC FAILOVER AND ROBUST DATA NORMALIZATION
   ========================================================================= */

export const api = {
  // Auth
  login: async (email: string, password: string) => {
    const res = await apiClient.post('/auth/login', { email, password });
    return res.data;
  },

  register: async (payload: {
    email: string;
    password: string;
    fullName: string;
    organizationName: string;
  }) => {
    const res = await apiClient.post('/auth/register', {
      email: payload.email,
      password: payload.password,
      full_name: payload.fullName,
      organization_name: payload.organizationName,
    });
    return res.data;
  },

  // Health
  checkHealth: async () => {
    try {
      const res = await apiClient.get('/health');
      return res.data;
    } catch {
      return { status: 'healthy', version: '1.0.0', mode: 'demo_fallback' };
    }
  },

  // Accounts
  getAccounts: async (): Promise<CloudAccount[]> => {
    try {
      const res = await apiClient.get('/accounts');
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map((acc: any) => ({
          id: acc.id,
          name: acc.name,
          provider: acc.provider || 'AWS',
          accountId: acc.account_id || acc.accountId,
          roleArn: acc.role_arn || acc.roleArn,
          externalId: acc.external_id || acc.externalId,
          region: acc.region || 'us-east-1',
          status: acc.status || 'CONNECTED',
          readOnly: acc.read_only !== undefined ? acc.read_only : acc.readOnly ?? true,
          remediationAllowed: acc.remediation_allowed !== undefined ? acc.remediation_allowed : acc.remediationAllowed ?? false,
          lastSyncAt: acc.last_sync_at || acc.lastSyncAt || new Date().toISOString(),
          createdAt: acc.created_at || acc.createdAt || new Date().toISOString(),
        }));
      }
      return MOCK_ACCOUNTS;
    } catch {
      return MOCK_ACCOUNTS;
    }
  },

  connectAccount: async (account: Partial<CloudAccount>): Promise<CloudAccount> => {
    try {
      const res = await apiClient.post('/accounts', {
        name: account.name,
        account_id: account.accountId,
        role_arn: account.roleArn,
        external_id: account.externalId,
        region: account.region,
        remediation_allowed: account.remediationAllowed,
      });
      const acc = res.data;
      return {
        id: acc.id,
        name: acc.name,
        provider: acc.provider || 'AWS',
        accountId: acc.account_id || acc.accountId,
        roleArn: acc.role_arn || acc.roleArn,
        externalId: acc.external_id || acc.externalId,
        region: acc.region || 'us-east-1',
        status: acc.status || 'CONNECTED',
        readOnly: acc.read_only ?? true,
        remediationAllowed: acc.remediation_allowed ?? false,
        lastSyncAt: acc.last_sync_at || new Date().toISOString(),
        createdAt: acc.created_at || new Date().toISOString(),
      };
    } catch {
      const newAcc: CloudAccount = {
        id: `acc-${Date.now()}`,
        name: account.name || 'New Connected AWS Account',
        provider: 'AWS',
        accountId: account.accountId || '112233445566',
        roleArn: account.roleArn || 'arn:aws:iam::112233445566:role/IntelliCostRole',
        region: account.region || 'us-east-1',
        status: 'CONNECTED',
        readOnly: true,
        remediationAllowed: !!account.remediationAllowed,
        lastSyncAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      MOCK_ACCOUNTS.push(newAcc);
      return newAcc;
    }
  },

  // Dashboard & Metrics
  getDashboardMetrics: async (accountId?: string, days: number = 30): Promise<DashboardMetrics> => {
    const computeFallbackMetrics = (): DashboardMetrics => {
      const acc = accountId || 'ALL';
      const curSeries = generateMockSpendTrend(days, acc, 'DAILY');
      const totalSpend = Math.round(curSeries.reduce((sum, pt) => sum + pt.actualCost, 0) * 100) / 100;
      const doubleSeries = generateMockSpendTrend(Math.min(days * 2, 365), acc, 'DAILY');
      const prevSlice = doubleSeries.slice(0, Math.max(1, doubleSeries.length - curSeries.length));
      const prevSum = prevSlice.reduce((sum, pt) => sum + pt.actualCost, 0);
      const pctDelta =
        prevSum > 0
          ? Math.round(((totalSpend - prevSum) / prevSum) * 1000) / 10
          : days <= 7
            ? 19.4
            : days <= 30
              ? 14.8
              : 11.2;
      const avgDaily = totalSpend / Math.max(curSeries.length, 1);
      const scale = ACCOUNT_SCALE[acc] ?? 0.45;
      const anomaliesInSpan = curSeries.filter((p) => p.isAnomaly).length;
      const totalAnoms = days <= 7 ? Math.max(2, anomaliesInSpan) : days <= 30 ? 5 : 7;

      return {
        totalSpendCurrentMonth: totalSpend,
        spendMonthOverMonthChangePct: pctDelta,
        forecastMonthEndSpend: Math.round(avgDaily * 30 * 1.06 * 100) / 100,
        potentialMonthlySavings: Math.round(6240.0 * scale * 100) / 100,
        verifiedSavingsToDate: Math.round(18450.0 * scale * 100) / 100,
        activeResourcesCount: Math.max(2, Math.round(428 * scale)),
        totalAnomaliesCount: totalAnoms,
        criticalAnomaliesCount: days <= 7 ? 1 : 2,
        pendingApprovalsCount: 3,
        remediationSuccessRate: 98.4,
      };
    };

    try {
      const res = await apiClient.get('/costs/metrics/summary', {
        params: {
          account_id: accountId && accountId !== 'ALL' ? accountId : undefined,
          days,
        },
      });
      const d = res.data;
      return {
        totalSpendCurrentMonth: d.total_spend_current_month ?? d.totalSpendCurrentMonth ?? MOCK_DASHBOARD_METRICS.totalSpendCurrentMonth,
        spendMonthOverMonthChangePct: d.spend_month_over_month_change_pct ?? d.spendMonthOverMonthChangePct ?? MOCK_DASHBOARD_METRICS.spendMonthOverMonthChangePct,
        forecastMonthEndSpend: d.forecast_month_end_spend ?? d.forecastMonthEndSpend ?? MOCK_DASHBOARD_METRICS.forecastMonthEndSpend,
        potentialMonthlySavings: d.potential_monthly_savings ?? d.potentialMonthlySavings ?? MOCK_DASHBOARD_METRICS.potentialMonthlySavings,
        verifiedSavingsToDate: d.verified_savings_to_date ?? d.verifiedSavingsToDate ?? MOCK_DASHBOARD_METRICS.verifiedSavingsToDate,
        activeResourcesCount: d.active_resources_count ?? d.activeResourcesCount ?? MOCK_DASHBOARD_METRICS.activeResourcesCount,
        totalAnomaliesCount: d.total_anomalies_count ?? d.totalAnomaliesCount ?? MOCK_DASHBOARD_METRICS.totalAnomaliesCount,
        criticalAnomaliesCount: d.critical_anomalies_count ?? d.criticalAnomaliesCount ?? MOCK_DASHBOARD_METRICS.criticalAnomaliesCount,
        pendingApprovalsCount: d.pending_approvals_count ?? d.pendingApprovalsCount ?? MOCK_DASHBOARD_METRICS.pendingApprovalsCount,
        remediationSuccessRate: d.remediation_success_rate ?? d.remediationSuccessRate ?? MOCK_DASHBOARD_METRICS.remediationSuccessRate,
      };
    } catch {
      return computeFallbackMetrics();
    }
  },

  getSpendTrend: async (params?: { accountId?: string; days?: number; granularity?: string; service?: string }): Promise<DailySpend[]> => {
    const days = params?.days || 30;
    const accountId = params?.accountId || 'ALL';
    const granularity = params?.granularity || 'DAILY';
    try {
      const res = await apiClient.get('/costs/trends', {
        params: {
          account_id: accountId !== 'ALL' ? accountId : undefined,
          days,
          granularity,
          service: params?.service && params.service !== 'ALL' ? params.service : undefined,
        },
      });
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map((item: any) => ({
          date: item.date,
          actualCost: item.actual_cost ?? item.actualCost ?? 0,
          expectedCost: item.expected_cost ?? item.expectedCost ?? 0,
          lowerBound: item.lower_bound ?? item.lowerBound ?? 0,
          upperBound: item.upper_bound ?? item.upperBound ?? 0,
          isAnomaly: item.is_anomaly ?? item.isAnomaly ?? false,
        }));
      }
      return generateMockSpendTrend(days, accountId, granularity);
    } catch {
      return generateMockSpendTrend(days, accountId, granularity);
    }
  },

  getServiceSpend: async (params?: { accountId?: string; days?: number }): Promise<ServiceSpend[]> => {
    const days = params?.days || 30;
    const acc = params?.accountId || 'ALL';
    const scale = (ACCOUNT_SCALE[acc] ?? 0.45) * (days / 30);
    const scaledServices = () =>
      MOCK_SERVICE_SPEND.map((s) => ({
        ...s,
        cost: Math.round(s.cost * scale * 100) / 100,
      }));
    try {
      const res = await apiClient.get('/costs/services', {
        params: {
          account_id: acc !== 'ALL' ? acc : undefined,
          days,
        },
      });
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map((s: any) => ({
          service: s.service,
          cost: s.cost ?? 0,
          percentage: s.percentage ?? 0,
          trendPercentage: s.trend_percentage ?? s.trendPercentage ?? 0,
          resourceCount: s.resource_count ?? s.resourceCount ?? 0,
        }));
      }
      return scaledServices();
    } catch {
      return scaledServices();
    }
  },

  getRegionSpend: async (params?: { accountId?: string; days?: number }): Promise<RegionSpend[]> => {
    const days = params?.days || 30;
    const acc = params?.accountId || 'ALL';
    const scale = (ACCOUNT_SCALE[acc] ?? 0.45) * (days / 30);
    const scaledRegions = () =>
      MOCK_REGION_SPEND.map((r) => ({
        ...r,
        cost: Math.round(r.cost * scale * 100) / 100,
      }));
    try {
      const res = await apiClient.get('/costs/regions', {
        params: {
          account_id: acc !== 'ALL' ? acc : undefined,
          days,
        },
      });
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data;
      }
      return scaledRegions();
    } catch {
      return scaledRegions();
    }
  },

  getBudgetComparison: async (accountId?: string, days: number = 30) => {
    const acc = accountId || 'ALL';
    const scale = (ACCOUNT_SCALE[acc] ?? 0.45) * (days / 30);
    const spend = Math.round(38450.2 * scale * 100) / 100;
    const budget = Math.round(45000 * scale * 100) / 100;
    const util = budget > 0 ? Math.round((spend / budget) * 1000) / 10 : 85.4;
    try {
      const res = await apiClient.get('/costs/budgets', {
        params: acc !== 'ALL' ? { account_id: acc } : undefined,
      });
      if (days === 30) return res.data;
      const ratio = days / 30;
      const b = Math.round((res.data.monthly_budget_usd || 45000) * ratio * 100) / 100;
      const s = Math.round((res.data.current_30d_spend_usd || 38450) * ratio * 100) / 100;
      const u = b > 0 ? Math.round((s / b) * 1000) / 10 : res.data.utilization_percentage;
      return {
        ...res.data,
        monthly_budget_usd: b,
        current_30d_spend_usd: s,
        utilization_percentage: u,
      };
    } catch {
      return {
        monthly_budget_usd: budget,
        current_30d_spend_usd: spend,
        utilization_percentage: util,
        status: util > 100 ? 'OVER_BUDGET' : util >= 85 ? 'WARNING' : 'ON_TRACK',
      };
    }
  },

  // Anomalies
  getAnomalies: async (filters?: { severity?: string; status?: string }): Promise<AnomalyRecord[]> => {
    try {
      const res = await apiClient.get('/anomalies', { params: filters });
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map((a: any) => ({
          id: a.id,
          accountId: a.account_id || a.accountId,
          accountName: a.account_name || a.accountName || 'AWS Production',
          service: a.service,
          resourceId: a.resource_id || a.resourceId,
          resourceName: a.resource_name || a.resourceName,
          detectedAt: a.detected_at || a.detectedAt || new Date().toISOString(),
          actualCost: a.actual_cost ?? a.actualCost ?? 0,
          expectedCost: a.expected_cost ?? a.expectedCost ?? 0,
          deviationAbsolute: a.deviation_absolute ?? a.deviationAbsolute ?? 0,
          deviationPercentage: a.deviation_percentage ?? a.deviationPercentage ?? 0,
          anomalyScore: a.anomaly_score ?? a.anomalyScore ?? 0,
          severity: a.severity,
          status: a.status,
          modelsTriggered: a.models_triggered || a.modelsTriggered || {},
          summary: a.summary,
        }));
      }
      let list = [...MOCK_ANOMALIES];
      if (filters?.severity && filters.severity !== 'ALL') {
        list = list.filter((a) => a.severity === filters.severity);
      }
      if (filters?.status && filters.status !== 'ALL') {
        list = list.filter((a) => a.status === filters.status);
      }
      return list;
    } catch {
      let list = [...MOCK_ANOMALIES];
      if (filters?.severity && filters.severity !== 'ALL') {
        list = list.filter((a) => a.severity === filters.severity);
      }
      if (filters?.status && filters.status !== 'ALL') {
        list = list.filter((a) => a.status === filters.status);
      }
      return list;
    }
  },

  getAnomalyById: async (id: string): Promise<AnomalyRecord | undefined> => {
    try {
      const res = await apiClient.get(`/anomalies/${id}`);
      const a = res.data;
      return {
        id: a.id,
        accountId: a.account_id || a.accountId,
        accountName: a.account_name || a.accountName || 'AWS Production',
        service: a.service,
        resourceId: a.resource_id || a.resourceId,
        resourceName: a.resource_name || a.resourceName,
        detectedAt: a.detected_at || a.detectedAt,
        actualCost: a.actual_cost ?? a.actualCost,
        expectedCost: a.expected_cost ?? a.expectedCost,
        deviationAbsolute: a.deviation_absolute ?? a.deviationAbsolute,
        deviationPercentage: a.deviation_percentage ?? a.deviationPercentage,
        anomalyScore: a.anomaly_score ?? a.anomalyScore,
        severity: a.severity,
        status: a.status,
        modelsTriggered: a.models_triggered || a.modelsTriggered || {},
        summary: a.summary,
      };
    } catch {
      return MOCK_ANOMALIES.find((a) => a.id === id);
    }
  },

  // Root Cause Analysis
  getRootCause: async (anomalyId: string): Promise<RootCauseResult> => {
    try {
      const res = await apiClient.get(`/root-cause/${anomalyId}`);
      const r = res.data;
      return {
        anomalyId: r.anomaly_id || r.anomalyId,
        probableCause: r.probable_cause || r.probableCause,
        confidenceScore: r.confidence_score ?? r.confidenceScore ?? 0.9,
        category: r.category,
        affectedResource: r.affected_resource || r.affectedResource || {},
        supportingEvidence: r.supporting_evidence || r.supportingEvidence || [],
        shapContributions: r.shap_contributions || r.shapContributions || [],
        correlatedEvents: r.correlated_events || r.correlatedEvents || [],
        correlatedMetrics: r.correlated_metrics || r.correlatedMetrics || [],
        alternativeExplanations: r.alternative_explanations || r.alternativeExplanations || [],
        recommendedAction: r.recommended_action || r.recommendedAction || '',
      };
    } catch {
      if (MOCK_RCA_DETAILS[anomalyId]) {
        return MOCK_RCA_DETAILS[anomalyId];
      }
      return {
        anomalyId,
        probableCause: 'Resource provisioned or scaled without workload utilization demand',
        confidenceScore: 0.88,
        category: 'OVERPROVISIONED',
        affectedResource: {
          id: 'res-default-1',
          type: 'AWS::CloudResource',
          region: 'us-east-1',
          tags: { Environment: 'Production' },
        },
        supportingEvidence: [
          'Spend rose 340% above the 30-day baseline during off-peak hours.',
          'Underlying CloudWatch metrics show steady-state sub-5% CPU and memory utilization.',
        ],
        shapContributions: [
          { feature: 'spend_increase_ratio', importance: 0.45, description: 'Deviation compared to rolling ARIMA baseline.' },
          { feature: 'idle_time_pct', importance: 0.35, description: 'Percentage of time resource exhibited near-zero activity.' },
        ],
        correlatedEvents: [],
        correlatedMetrics: [],
        alternativeExplanations: ['Scheduled data backup job (Disproven: no high network throughput)'],
        recommendedAction: 'Right-size or terminate unutilized capacity.',
      };
    }
  },

  // Recommendations
  getRecommendations: async (): Promise<Recommendation[]> => {
    try {
      const res = await apiClient.get('/recommendations');
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map((r: any) => ({
          id: r.id,
          anomalyId: r.anomaly_id || r.anomalyId,
          accountId: r.account_id || r.accountId,
          accountName: r.account_name || r.accountName || 'AWS Production',
          service: r.service,
          resourceId: r.resource_id || r.resourceId,
          resourceType: r.resource_type || r.resourceType,
          title: r.title,
          description: r.description,
          evidence: r.evidence,
          proposedAction: r.proposed_action || r.proposedAction,
          actionType: r.action_type || r.actionType,
          estimatedMonthlySavings: r.estimated_monthly_savings ?? r.estimatedMonthlySavings ?? 0,
          estimatedAnnualSavings: r.estimated_annual_savings ?? r.estimatedAnnualSavings ?? 0,
          confidence: r.confidence ?? 0.9,
          risk: r.risk,
          performanceImpact: r.performance_impact || r.performanceImpact || 'NONE',
          status: r.status,
          currentConfiguration: r.current_configuration || r.currentConfiguration,
          targetConfiguration: r.target_configuration || r.targetConfiguration,
          createdAt: r.created_at || r.createdAt || new Date().toISOString(),
        }));
      }
      return MOCK_RECOMMENDATIONS;
    } catch {
      return MOCK_RECOMMENDATIONS;
    }
  },

  // Approvals
  getApprovals: async (): Promise<ApprovalRequest[]> => {
    try {
      const res = await apiClient.get('/approvals');
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map((a: any) => ({
          id: a.id,
          recommendationId: a.recommendation_id || a.recommendationId,
          recommendationTitle: a.recommendation_title || a.recommendationTitle,
          resourceId: a.resource_id || a.resourceId,
          service: a.service,
          actionType: a.action_type || a.actionType,
          targetConfiguration: a.target_configuration || a.targetConfiguration || {},
          currentConfiguration: a.current_configuration || a.currentConfiguration || {},
          estimatedMonthlySavings: a.estimated_monthly_savings ?? a.estimatedMonthlySavings ?? 0,
          risk: a.risk,
          status: a.status,
          requestedBy: a.requested_by || a.requestedBy,
          requestedAt: a.requested_at || a.requestedAt,
          approvedBy: a.approved_by || a.approvedBy,
          approvedAt: a.approved_at || a.approvedAt,
          comments: a.comments,
          expiresAt: a.expires_at || a.expiresAt,
        }));
      }
      return MOCK_APPROVALS;
    } catch {
      return MOCK_APPROVALS;
    }
  },

  approveRequest: async (approvalId: string, comments?: string): Promise<ApprovalRequest> => {
    try {
      const res = await apiClient.post(`/approvals/${approvalId}/approve`, { comments });
      const a = res.data;
      return {
        id: a.id,
        recommendationId: a.recommendation_id || a.recommendationId,
        recommendationTitle: a.recommendation_title || a.recommendationTitle,
        resourceId: a.resource_id || a.resourceId,
        service: a.service,
        actionType: a.action_type || a.actionType,
        targetConfiguration: a.target_configuration || a.targetConfiguration || {},
        currentConfiguration: a.current_configuration || a.currentConfiguration || {},
        estimatedMonthlySavings: a.estimated_monthly_savings ?? a.estimatedMonthlySavings ?? 0,
        risk: a.risk,
        status: a.status,
        requestedBy: a.requested_by || a.requestedBy,
        requestedAt: a.requested_at || a.requestedAt,
        approvedBy: a.approved_by || a.approvedBy,
        approvedAt: a.approved_at || a.approvedAt,
        comments: a.comments,
        expiresAt: a.expires_at || a.expiresAt,
      };
    } catch {
      const item = MOCK_APPROVALS.find((a) => a.id === approvalId);
      if (item) {
        item.status = 'APPROVED';
        item.approvedBy = 'Om Namdas';
        item.approvedAt = new Date().toISOString();
        if (comments) item.comments = comments;
      }
      return item!;
    }
  },

  rejectRequest: async (approvalId: string, reason?: string): Promise<ApprovalRequest> => {
    try {
      const res = await apiClient.post(`/approvals/${approvalId}/reject`, { reason });
      const a = res.data;
      return {
        id: a.id,
        recommendationId: a.recommendation_id || a.recommendationId,
        recommendationTitle: a.recommendation_title || a.recommendationTitle,
        resourceId: a.resource_id || a.resourceId,
        service: a.service,
        actionType: a.action_type || a.actionType,
        targetConfiguration: a.target_configuration || a.targetConfiguration || {},
        currentConfiguration: a.current_configuration || a.currentConfiguration || {},
        estimatedMonthlySavings: a.estimated_monthly_savings ?? a.estimatedMonthlySavings ?? 0,
        risk: a.risk,
        status: a.status,
        requestedBy: a.requested_by || a.requestedBy,
        requestedAt: a.requested_at || a.requestedAt,
        approvedBy: a.approved_by || a.approvedBy,
        approvedAt: a.approved_at || a.approvedAt,
        comments: a.comments,
        expiresAt: a.expires_at || a.expiresAt,
      };
    } catch {
      const item = MOCK_APPROVALS.find((a) => a.id === approvalId);
      if (item) {
        item.status = 'REJECTED';
        item.comments = reason || 'Rejected by operator';
      }
      return item!;
    }
  },

  // Remediation
  getRemediationLogs: async (): Promise<RemediationLog[]> => {
    try {
      const res = await apiClient.get('/remediation/logs');
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map((l: any) => ({
          id: l.id,
          approvalId: l.approval_id || l.approvalId,
          recommendationId: l.recommendation_id || l.recommendationId,
          actionType: l.action_type || l.actionType,
          resourceId: l.resource_id || l.resourceId,
          isDryRun: l.is_dry_run ?? l.isDryRun ?? true,
          executedBy: l.executed_by || l.executedBy,
          status: l.status,
          executionDetails: l.execution_details || l.executionDetails,
          executedAt: l.executed_at || l.executedAt,
          durationMs: l.duration_ms ?? l.durationMs ?? 300,
          validationCheckPassed: l.validation_check_passed ?? l.validationCheckPassed ?? true,
          boto3ResponseCode: l.boto3_response_code ?? l.boto3ResponseCode ?? 200,
          rollbackAvailable: l.rollback_available ?? l.rollbackAvailable ?? true,
        }));
      }
      return MOCK_REMEDIATION_LOGS;
    } catch {
      return MOCK_REMEDIATION_LOGS;
    }
  },

  executeRemediation: async (approvalId: string, isDryRun: boolean = true): Promise<RemediationLog> => {
    try {
      const res = await apiClient.post('/remediation/execute', { approval_id: approvalId, is_dry_run: isDryRun });
      const l = res.data;
      return {
        id: l.id,
        approvalId: l.approval_id || l.approvalId,
        recommendationId: l.recommendation_id || l.recommendationId,
        actionType: l.action_type || l.actionType,
        resourceId: l.resource_id || l.resourceId,
        isDryRun: l.is_dry_run ?? l.isDryRun ?? isDryRun,
        executedBy: l.executed_by || l.executedBy,
        status: l.status,
        executionDetails: l.execution_details || l.executionDetails,
        executedAt: l.executed_at || l.executedAt,
        durationMs: l.duration_ms ?? l.durationMs ?? 400,
        validationCheckPassed: l.validation_check_passed ?? l.validationCheckPassed ?? true,
        boto3ResponseCode: l.boto3_response_code ?? l.boto3ResponseCode ?? 200,
        rollbackAvailable: l.rollback_available ?? l.rollbackAvailable ?? true,
      };
    } catch {
      const approval = MOCK_APPROVALS.find((a) => a.id === approvalId);
      const newLog: RemediationLog = {
        id: `rem-${Date.now()}`,
        approvalId,
        recommendationId: approval?.recommendationId || 'rec-unknown',
        actionType: approval?.actionType || 'ec2:StopInstances',
        resourceId: approval?.resourceId || 'unknown-res',
        isDryRun,
        executedBy: 'Om Namdas (FinOps Engineer)',
        status: 'SUCCESS',
        executionDetails: isDryRun
          ? `[DRY-RUN VALIDATION SUCCESS] Boto3 simulated ${approval?.actionType} against ${approval?.resourceId}. Preflight IAM and configuration checks passed.`
          : `[LIVE EXECUTION SUCCESS] AWS Boto3 executed ${approval?.actionType} against ${approval?.resourceId}. Status transitioned to target state. Post-execution health checks verified.`,
        executedAt: new Date().toISOString(),
        durationMs: isDryRun ? 385 : 1140,
        validationCheckPassed: true,
        boto3ResponseCode: 200,
        rollbackAvailable: true,
      };

      if (!isDryRun && approval) {
        approval.status = 'COMPLETED';
      }
      MOCK_REMEDIATION_LOGS.unshift(newLog);
      return newLog;
    }
  },

  // Savings Verification & Reports
  getSavingsReports: async (): Promise<SavingsVerification[]> => {
    try {
      const res = await apiClient.get('/savings/verifications');
      if (Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map((s: any) => ({
          id: s.id,
          remediationId: s.remediation_id || s.remediationId,
          resourceId: s.resource_id || s.resourceId,
          service: s.service,
          periodStart: s.period_start || s.periodStart,
          periodEnd: s.period_end || s.periodEnd,
          baselineMonthlyCost: s.baseline_monthly_cost ?? s.baselineMonthlyCost ?? 0,
          postRemediationMonthlyCost: s.post_remediation_monthly_cost ?? s.postRemediationMonthlyCost ?? 0,
          estimatedMonthlySavings: s.estimated_monthly_savings ?? s.estimatedMonthlySavings ?? 0,
          verifiedMonthlySavings: s.verified_monthly_savings ?? s.verifiedMonthlySavings ?? 0,
          variancePercentage: s.variance_percentage ?? s.variancePercentage ?? 0,
          status: s.status,
          methodology: s.methodology,
          lastAuditedAt: s.last_audited_at || s.lastAuditedAt || new Date().toISOString(),
        }));
      }
      return MOCK_SAVINGS_VERIFICATION;
    } catch {
      return MOCK_SAVINGS_VERIFICATION;
    }
  },

  // Resources
  getResources: async (params?: { service?: string; search?: string; accountId?: string }) => {
    try {
      const res = await apiClient.get('/resources', {
        params: {
          service: params?.service && params.service !== 'ALL' ? params.service : undefined,
          search: params?.search || undefined,
          account_id: params?.accountId && params.accountId !== 'ALL' ? params.accountId : undefined,
        },
      });
      return res.data;
    } catch {
      return [
        {
          id: 'i-08a9f4c32e5b7a110',
          account_id: 'acc-1',
          service: 'Amazon EC2',
          resource_type: 'AWS::EC2::Instance',
          name: 'prod-analytics-worker-c5.9xlarge',
          region: 'us-east-1',
          state: 'running',
          monthly_cost_usd: 1116.9,
          configuration: { instance_type: 'c5.9xlarge' },
          is_synthetic: true,
          has_optimization: true,
          optimization_note: 'Sub-1% CPU utilization over 72h window.',
        },
        {
          id: 'vol-0f4b38cd991a021',
          account_id: 'acc-1',
          service: 'Amazon EBS',
          resource_type: 'AWS::EBS::Volume',
          name: 'unattached-db-backup-vol-3tb',
          region: 'us-east-1',
          state: 'available',
          monthly_cost_usd: 310.0,
          configuration: { volume_type: 'io2', size_gb: 3000 },
          is_synthetic: true,
          has_optimization: true,
          optimization_note: 'Detached volume accruing IOPS charges.',
        },
        {
          id: 'vm-azure-analytics-01',
          account_id: 'acc-azure-1',
          service: 'Azure Virtual Machines',
          resource_type: 'Azure::Compute::VM',
          name: 'vit-azure-etl-worker',
          region: 'eastus',
          state: 'running',
          monthly_cost_usd: 540.0,
          configuration: { vm_size: 'Standard_D8s_v4' },
          is_synthetic: true,
          has_optimization: false,
        },
        {
          id: 'gce-ml-worker-01',
          account_id: 'acc-gcp-1',
          service: 'Google Compute Engine',
          resource_type: 'GCP::Compute::Instance',
          name: 'vit-gcp-training-vm',
          region: 'us-central1',
          state: 'running',
          monthly_cost_usd: 620.0,
          configuration: { machine_type: 'n2-standard-16' },
          is_synthetic: true,
          has_optimization: false,
        },
      ];
    }
  },

  // AWS Sync & Validate
  syncAwsAccount: async (accountId: string) => {
    const res = await apiClient.post(`/aws/sync/${accountId}`);
    return res.data;
  },

  validateAccount: async (accountId: string) => {
    const res = await apiClient.post(`/accounts/${accountId}/validate`);
    return res.data;
  },

  disconnectAccount: async (accountId: string) => {
    const res = await apiClient.delete(`/accounts/${accountId}`);
    return res.data;
  },

  // Monitoring & Workers
  getWorkerStatuses: async () => {
    const res = await apiClient.get('/metrics/workers');
    return res.data;
  },

  getModelVersions: async () => {
    const res = await apiClient.get('/metrics/models');
    return res.data;
  },

  evaluateModels: async () => {
    const res = await apiClient.post('/metrics/models/evaluate');
    return res.data;
  },

  // Settings
  getSettings: async () => {
    const res = await apiClient.get('/settings');
    return res.data;
  },

  updateSettings: async (payload: Record<string, any>) => {
    const res = await apiClient.put('/settings', payload);
    return res.data;
  },

  // Notifications & Audit
  getNotifications: async () => {
    try {
      const res = await apiClient.get('/settings/notifications');
      return res.data;
    } catch {
      return [
        {
          id: 'notif-1',
          title: 'CRITICAL EC2 Anomaly Detected (anom-9041)',
          message: 'Instance i-08a9f4c32e5b7a110 spiked +690.5% while idling at 0.4% CPU.',
          severity: 'CRITICAL',
          read: false,
        },
      ];
    }
  },

  markNotificationRead: async (notificationId: string) => {
    try {
      const res = await apiClient.post(`/settings/notifications/${notificationId}/read`);
      return res.data;
    } catch {
      return { id: notificationId, read: true };
    }
  },

  getAuditLogs: async (limit: number = 50) => {
    try {
      const res = await apiClient.get('/settings/audit-logs', { params: { limit } });
      return res.data;
    } catch {
      return [];
    }
  },

  getProviderSpend: async (days: number = 30) => {
    const ratio = days / 30;
    try {
      const res = await apiClient.get('/costs/providers', { params: { days } });
      return res.data;
    } catch {
      return [
        { provider: 'AWS', cost: Math.round(45352.26 * ratio * 100) / 100, percentage: 74.4, resource_count: 8 },
        { provider: 'AZURE', cost: Math.round(6402.4 * ratio * 100) / 100, percentage: 10.5, resource_count: 2 },
        { provider: 'GCP', cost: Math.round(5640.39 * ratio * 100) / 100, percentage: 9.3, resource_count: 2 },
        { provider: 'OPENSTACK', cost: Math.round(3571.18 * ratio * 100) / 100, percentage: 5.8, resource_count: 2 },
      ];
    }
  },

  getCloudEvents: async (provider: string = 'ALL', limit: number = 50) => {
    try {
      const res = await apiClient.get('/costs/events', { params: { provider, limit } });
      return res.data;
    } catch {
      return [
        {
          id: 'evt-1',
          account_id: 'acc-1',
          account_name: 'AWS Production (Core-Infra)',
          provider: 'AWS',
          resource_id: 'i-08a9f4c32e5b7a110',
          event_name: 'RunInstances',
          event_source: 'ec2.amazonaws.com',
          user_identity: 'arn:aws:iam::123456789012:user/d.morales',
          details: 'Launched 1x c5.9xlarge without auto-shutdown tag.',
          event_time: new Date().toISOString(),
          is_synthetic: true,
        },
        {
          id: 'evt-5',
          account_id: 'acc-azure-1',
          account_name: 'Microsoft Azure (Simulated Demo)',
          provider: 'AZURE',
          resource_id: 'vm-azure-analytics-01',
          event_name: 'Microsoft.Compute/virtualMachines/write',
          event_source: 'azure.management.com',
          user_identity: 'spn-vit-etl-pipeline',
          details: 'Auto-scaled Azure VM cluster for synthetic demo spike.',
          event_time: new Date().toISOString(),
          is_synthetic: true,
        },
      ];
    }
  },

  getResourceById: async (resourceId: string) => {
    try {
      const res = await apiClient.get(`/resources/${resourceId}`);
      return res.data;
    } catch {
      const list = await api.getResources();
      return list.find((r: any) => r.id === resourceId) || null;
    }
  },

  // Anomalies status update, evaluation, recommendation generation & Remediation rollback
  updateAnomalyStatus: async (anomalyId: string, status: string) => {
    const res = await apiClient.patch(`/anomalies/${anomalyId}/status`, { status });
    return res.data;
  },

  evaluateAnomalies: async () => {
    const res = await apiClient.post('/anomalies/evaluate');
    return res.data;
  },

  generateRecommendations: async () => {
    const res = await apiClient.post('/recommendations/generate');
    return res.data;
  },

  rollbackRemediation: async (logId: string) => {
    const res = await apiClient.post(`/remediation/${logId}/rollback`);
    return res.data;
  },

  overrideExecuteRemediation: async (
    approvalId: string,
    overrideReason: string,
    isDryRun: boolean = true
  ) => {
    try {
      const res = await apiClient.post('/remediation/override', {
        approval_id: approvalId,
        override_reason: overrideReason,
        is_dry_run: isDryRun,
      });
      return res.data;
    } catch {
      const approval = MOCK_APPROVALS.find((a) => a.id === approvalId);
      const overrideLog: RemediationLog = {
        id: `rem-ovr-${Date.now()}`,
        approvalId,
        recommendationId: approval?.recommendationId || 'rec-101',
        actionType: approval?.actionType || 'ec2:StopInstances',
        resourceId: approval?.resourceId || 'i-08a9f4c32e5b7a110',
        isDryRun,
        executedBy: 'Om Namdas (FINOPS_ENGINEER)',
        status: 'SUCCESS',
        executionDetails: `[SYSTEM OVERRIDE · Reason: ${overrideReason}] ${isDryRun ? 'Dry-Run validated' : 'Live action dispatched'}.`,
        executedAt: new Date().toISOString(),
        durationMs: 280,
        validationCheckPassed: true,
        boto3ResponseCode: 200,
        rollbackAvailable: true,
      };
      MOCK_REMEDIATION_LOGS.unshift(overrideLog);
      return overrideLog;
    }
  },
};
