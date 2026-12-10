export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type AnomalyStatus = 'DETECTED' | 'INVESTIGATING' | 'RESOLVED' | 'IGNORED';

export type RecommendationStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'EXECUTING' | 'COMPLETED' | 'FAILED' | 'ROLLED_BACK';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type PerformanceImpact = 'NONE' | 'MINIMAL' | 'MODERATE' | 'SIGNIFICANT';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'FINOPS_ENGINEER' | 'CLOUD_ARCHITECT' | 'AUDITOR' | 'VIEWER';
  organizationId: string;
  organizationName: string;
}

export interface CloudAccount {
  id: string;
  name: string;
  provider: 'AWS' | 'AZURE' | 'GCP' | 'OPENSTACK';
  accountId: string; // AWS 12-digit account ID or cloud subscription ID
  roleArn: string;
  externalId?: string;
  region: string;
  status: 'CONNECTED' | 'ERROR' | 'SYNCING' | 'PENDING';
  readOnly: boolean;
  remediationAllowed: boolean;
  lastSyncAt: string;
  createdAt: string;
}

export interface DailySpend {
  date: string;
  actualCost: number;
  expectedCost: number;
  lowerBound: number;
  upperBound: number;
  isAnomaly: boolean;
  service?: string;
}

export interface ServiceSpend {
  service: string;
  cost: number;
  percentage: number;
  trendPercentage: number;
  resourceCount: number;
}

export interface RegionSpend {
  region: string;
  cost: number;
  percentage: number;
}

export interface AnomalyRecord {
  id: string;
  accountId: string;
  accountName: string;
  service: string;
  resourceId: string;
  resourceName?: string;
  detectedAt: string;
  actualCost: number;
  expectedCost: number;
  deviationAbsolute: number;
  deviationPercentage: number;
  anomalyScore: number; // 0.0 - 1.0
  severity: Severity;
  status: AnomalyStatus;
  modelsTriggered: {
    isolationForest: number;
    iqrStats: number;
    arimaResidual: number;
  };
  summary: string;
}

export interface ShapContribution {
  feature: string;
  importance: number; // positive = increased cost anomaly likelihood
  description: string;
}

export interface CorrelatedEvent {
  timestamp: string;
  eventName: string;
  source: string;
  userIdentity: string;
  details: string;
}

export interface CorrelatedMetric {
  metricName: string;
  unit: string;
  datapoints: { timestamp: string; value: number }[];
}

export interface RootCauseResult {
  anomalyId: string;
  probableCause: string;
  confidenceScore: number; // 0.0 - 1.0
  category: 'IDLE_RESOURCE' | 'OVERPROVISIONED' | 'STORAGE_INFLATION' | 'UNUSUAL_NETWORK' | 'UNEXPECTED_CREATION' | 'CONFIG_CHANGE' | 'UNKNOWN';
  affectedResource: {
    id: string;
    type: string;
    region: string;
    tags: Record<string, string>;
  };
  supportingEvidence: string[];
  shapContributions: ShapContribution[];
  correlatedEvents: CorrelatedEvent[];
  correlatedMetrics: CorrelatedMetric[];
  alternativeExplanations: string[];
  recommendedAction: string;
}

export interface Recommendation {
  id: string;
  anomalyId?: string;
  accountId: string;
  accountName: string;
  service: string;
  resourceId: string;
  resourceType: string;
  title: string;
  description: string;
  evidence: string;
  proposedAction: string;
  actionType: 'STOP_EC2' | 'START_EC2' | 'MODIFY_INSTANCE_TYPE' | 'DELETE_EBS_VOLUME' | 'RELEASE_EIP' | 'S3_LIFECYCLE' | 'RDS_RESIZE';
  estimatedMonthlySavings: number;
  estimatedAnnualSavings: number;
  confidence: number;
  risk: RiskLevel;
  performanceImpact: PerformanceImpact;
  status: RecommendationStatus;
  suggestedInstanceType?: string;
  currentInstanceType?: string;
  createdAt: string;
}

export interface ApprovalRequest {
  id: string;
  recommendationId: string;
  recommendationTitle: string;
  resourceId: string;
  service: string;
  actionType: string;
  targetConfiguration: Record<string, any>;
  currentConfiguration: Record<string, any>;
  estimatedMonthlySavings: number;
  risk: RiskLevel;
  status: RecommendationStatus;
  requestedBy: string;
  requestedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  comments?: string;
  expiresAt: string;
}

export interface RemediationLog {
  id: string;
  approvalId: string;
  recommendationId: string;
  actionType: string;
  resourceId: string;
  isDryRun: boolean;
  executedBy: string;
  status: 'PENDING' | 'EXECUTING' | 'SUCCESS' | 'FAILED' | 'ROLLED_BACK';
  executionDetails: string;
  executedAt: string;
  durationMs: number;
  validationCheckPassed: boolean;
  boto3ResponseCode?: number;
  errorMessage?: string;
  rollbackAvailable: boolean;
}

export interface SavingsVerification {
  id: string;
  remediationId: string;
  resourceId: string;
  service: string;
  periodStart: string;
  periodEnd: string;
  baselineMonthlyCost: number;
  postRemediationMonthlyCost: number;
  estimatedMonthlySavings: number;
  verifiedMonthlySavings: number;
  variancePercentage: number;
  status: 'VERIFIED' | 'UNDER_EVALUATION' | 'DISCREPANCY';
  methodology: string;
  lastAuditedAt: string;
}

export interface DashboardMetrics {
  totalSpendCurrentMonth: number;
  spendMonthOverMonthChangePct: number;
  forecastMonthEndSpend: number;
  potentialMonthlySavings: number;
  verifiedSavingsToDate: number;
  activeResourcesCount: number;
  totalAnomaliesCount: number;
  criticalAnomaliesCount: number;
  pendingApprovalsCount: number;
  remediationSuccessRate: number;
}
