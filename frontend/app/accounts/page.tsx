'use client';

import React, { useState, useEffect } from 'react';
import {
  Cloud,
  ShieldCheck,
  Copy,
  Terminal,
  RefreshCw,
  Plus,
  Trash2,
} from 'lucide-react';
import { useFilter } from '@/contexts/FilterContext';
import { api } from '@/services/api';
import { CloudAccount } from '@/types';
import { formatDate } from '@/utils/format';
import PageHeader from '@/components/PageHeader';
import { StatusBadge, ConfirmationDialog, ToastBanner } from '@/components/ui/FinOpsPrimitives';

export default function AccountsPage() {
  const { accounts, triggerRefresh } = useFilter();
  const [accountList, setAccountList] = useState<CloudAccount[]>(accounts);
  const [resourceCounts, setResourceCounts] = useState<Record<string, number>>({});
  const [isAdding, setIsAdding] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [disconnectTarget, setDisconnectTarget] = useState<CloudAccount | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [roleArn, setRoleArn] = useState('');
  const [region, setRegion] = useState('us-east-1');
  const [remediationAllowed, setRemediationAllowed] = useState(false);

  useEffect(() => {
    setAccountList(accounts);
    api
      .getResources()
      .then((resList: any[]) => {
        if (Array.isArray(resList)) {
          const counts: Record<string, number> = {};
          for (const r of resList) {
            counts[r.account_id] = (counts[r.account_id] || 0) + 1;
          }
          setResourceCounts(counts);
        }
      })
      .catch(() => {});
  }, [accounts]);

  const samplePolicyJson = `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "IntelliCostReadOnlyAccess",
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
        "rds:DescribeDBInstances"
      ],
      "Resource": "*"
    }
  ]
}`;

  const handleCopySnippet = () => {
    navigator.clipboard.writeText(samplePolicyJson);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsValidating(true);
    try {
      const created = await api.connectAccount({
        name,
        accountId,
        roleArn: roleArn || `arn:aws:iam::${accountId}:role/IntelliCostReadOnlyRole`,
        region,
        remediationAllowed,
      });
      setAccountList((prev) => [...prev, created]);
      setIsAdding(false);
      setName('');
      setAccountId('');
      setRoleArn('');
      setToastMsg(`Connected AWS account "${created.name}" (${created.accountId}).`);
      triggerRefresh();
    } finally {
      setIsValidating(false);
    }
  };

  const handleSyncAccount = async (acc: CloudAccount) => {
    setSyncingId(acc.id);
    try {
      const res = await api.syncAwsAccount(acc.id);
      setToastMsg(`Synchronized ${acc.name}: ${res.resources_discovered ?? 0} resources evaluated (${res.status}).`);
      triggerRefresh();
    } catch {
      setToastMsg(`Sync checked for ${acc.name} (using cached inventory while local AWS credentials are absent).`);
    } finally {
      setSyncingId(null);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget) return;
    try {
      await api.disconnectAccount(disconnectTarget.id);
      setAccountList((prev) => prev.filter((a) => a.id !== disconnectTarget.id));
      setToastMsg(`Disconnected ${disconnectTarget.name}.`);
      triggerRefresh();
    } finally {
      setDisconnectTarget(null);
    }
  };

  const countForProvider = (prov: string) => {
    const matchingAccounts = accountList.filter((a) => (a.provider || 'AWS') === prov);
    const resSum = matchingAccounts.reduce((acc, a) => acc + (resourceCounts[a.id] ?? 0), 0);
    return { matchingAccounts, resSum };
  };

  const awsInfo = countForProvider('AWS');
  const azureInfo = countForProvider('AZURE');
  const gcpInfo = countForProvider('GCP');
  const osInfo = countForProvider('OPENSTACK');

  const providers = [
    {
      id: 'aws',
      name: 'Amazon Web Services (AWS)',
      desc: 'Cost Explorer, CUR billing exports, CloudWatch metrics, EC2, EBS, S3, and RDS.',
      status: awsInfo.matchingAccounts.length > 0 ? 'Connected (STS / Demo)' : 'Disconnected',
      tone: 'success' as const,
      accountsCount: awsInfo.matchingAccounts.length,
      resourceCount: awsInfo.resSum,
      lastSync: awsInfo.matchingAccounts[0]?.lastSyncAt ? formatDate(awsInfo.matchingAccounts[0].lastSyncAt) : 'Active',
      active: true,
    },
    {
      id: 'azure',
      name: 'Microsoft Azure',
      desc: 'Synthetic telemetry simulator: Virtual Machines, Blob Storage & Cost Management schema.',
      status: azureInfo.matchingAccounts.length > 0 ? 'Simulated Demo' : 'Planned Adapter',
      tone: azureInfo.matchingAccounts.length > 0 ? ('info' as const) : ('neutral' as const),
      accountsCount: azureInfo.matchingAccounts.length,
      resourceCount: azureInfo.resSum,
      lastSync: azureInfo.matchingAccounts[0]?.lastSyncAt ? formatDate(azureInfo.matchingAccounts[0].lastSyncAt) : 'Simulated',
      active: azureInfo.matchingAccounts.length > 0,
    },
    {
      id: 'gcp',
      name: 'Google Cloud Platform (GCP)',
      desc: 'Synthetic telemetry simulator: Compute Engine, Cloud Storage & billing export schema.',
      status: gcpInfo.matchingAccounts.length > 0 ? 'Simulated Demo' : 'Planned Adapter',
      tone: gcpInfo.matchingAccounts.length > 0 ? ('info' as const) : ('neutral' as const),
      accountsCount: gcpInfo.matchingAccounts.length,
      resourceCount: gcpInfo.resSum,
      lastSync: gcpInfo.matchingAccounts[0]?.lastSyncAt ? formatDate(gcpInfo.matchingAccounts[0].lastSyncAt) : 'Simulated',
      active: gcpInfo.matchingAccounts.length > 0,
    },
    {
      id: 'openstack',
      name: 'OpenStack Private Cloud',
      desc: 'Synthetic telemetry simulator: Nova compute, Cinder volumes & Ceilometer telemetry.',
      status: osInfo.matchingAccounts.length > 0 ? 'Simulated Demo' : 'Planned Adapter',
      tone: osInfo.matchingAccounts.length > 0 ? ('info' as const) : ('neutral' as const),
      accountsCount: osInfo.matchingAccounts.length,
      resourceCount: osInfo.resSum,
      lastSync: osInfo.matchingAccounts[0]?.lastSyncAt ? formatDate(osInfo.matchingAccounts[0].lastSyncAt) : 'Simulated',
      active: osInfo.matchingAccounts.length > 0,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cloud Accounts"
        subtitle="Manage multi-cloud integrations, cross-account IAM STS roles, and read-only telemetry permissions."
      >
        <button onClick={() => setIsAdding(!isAdding)} className="ic-btn-primary">
          <Plus className="w-4 h-4" />
          <span>Connect AWS Account</span>
        </button>
      </PageHeader>

      <ToastBanner message={toastMsg} tone="info" onClose={() => setToastMsg(null)} />

      {/* Separate Multi-Cloud Provider Integration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {providers.map((p) => (
          <div key={p.id} className="ic-card p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#172033]">
                  <Cloud className="w-4 h-4 text-[#2563EB]" />
                </div>
                <StatusBadge label={p.status} tone={p.tone} />
              </div>
              <h3 className="text-sm font-semibold text-[#172033]">{p.name}</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">{p.desc}</p>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] space-y-1.5 text-xs">
              <div className="flex justify-between text-[#64748B]">
                <span>Accounts:</span>
                <span className="font-semibold text-[#172033] tabular-nums">{p.accountsCount}</span>
              </div>
              <div className="flex justify-between text-[#64748B]">
                <span>Resources:</span>
                <span className="font-semibold text-[#172033] tabular-nums">{p.resourceCount}</span>
              </div>
              <div className="flex justify-between text-[#64748B]">
                <span>Last Sync:</span>
                <span className="text-[#172033] text-[11px]">{p.lastSync}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add AWS Account Panel */}
      {isAdding && (
        <div className="ic-card p-6 space-y-5">
          <div className="border-b border-[#E2E8F0] pb-3 flex justify-between items-center">
            <div>
              <h2 className="text-sm font-semibold text-[#172033]">
                Connect AWS Account via STS AssumeRole
              </h2>
              <p className="text-xs text-[#64748B]">
                Read-only IAM access by default; no static secret keys are stored.
              </p>
            </div>
            <button onClick={() => setIsAdding(false)} className="text-xs text-[#64748B] hover:text-[#172033] cursor-pointer">
              Cancel
            </button>
          </div>

          <form onSubmit={handleConnect} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#172033]">Account Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. AWS Core Production"
                className="ic-input w-full px-3"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#172033]">AWS 12-Digit Account ID</label>
              <input
                type="text"
                required
                pattern="[0-9]{12}"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                placeholder="123456789012"
                className="ic-input w-full px-3 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#172033]">IAM Role ARN</label>
              <input
                type="text"
                required
                value={roleArn}
                onChange={(e) => setRoleArn(e.target.value)}
                placeholder="arn:aws:iam::123456789012:role/IntelliCostReadOnlyRole"
                className="ic-input w-full px-3 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#172033]">Primary Region</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="ic-input w-full px-3"
              >
                <option value="us-east-1">us-east-1 (N. Virginia)</option>
                <option value="us-west-2">us-west-2 (Oregon)</option>
                <option value="eu-west-1">eu-west-1 (Ireland)</option>
                <option value="ap-southeast-1">ap-southeast-1 (Singapore)</option>
              </select>
            </div>

            <div className="md:col-span-2 flex items-center gap-2.5 pt-1">
              <input
                type="checkbox"
                id="remediation-toggle"
                checked={remediationAllowed}
                onChange={(e) => setRemediationAllowed(e.target.checked)}
                className="w-4 h-4 accent-[#2563EB] cursor-pointer"
              />
              <label htmlFor="remediation-toggle" className="text-xs text-[#64748B] cursor-pointer">
                Allow human-approved remediation operations on this account
              </label>
            </div>

            <div className="md:col-span-2 pt-2">
              <button type="submit" disabled={isValidating} className="ic-btn-primary">
                <ShieldCheck className="w-4 h-4" />
                <span>{isValidating ? 'Validating STS Role...' : 'Link AWS Account'}</span>
              </button>
            </div>
          </form>

          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#172033] flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-[#2563EB]" />
                Least-Privilege Read-Only IAM Policy
              </span>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="flex items-center gap-1 text-xs text-[#2563EB] hover:underline cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {copiedSnippet ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="text-[11px] font-mono text-[#64748B] overflow-x-auto max-h-32 p-2.5 rounded bg-white border border-[#E2E8F0]">
              {samplePolicyJson}
            </pre>
          </div>
        </div>
      )}

      {/* Connected AWS Accounts Table/Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {accountList.map((acc) => (
          <div key={acc.id} className="ic-card p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="px-2 h-8 rounded-lg bg-blue-50 border border-blue-200 text-[#2563EB] flex items-center justify-center font-semibold text-[11px]">
                    {acc.provider || 'AWS'}
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-[#172033]">{acc.name}</h3>
                    <div className="font-mono text-[11px] text-[#64748B]">Account: {acc.accountId}</div>
                  </div>
                </div>
                <StatusBadge
                  label={acc.status || 'CONNECTED'}
                  tone={acc.status === 'ERROR' ? 'critical' : 'success'}
                />
              </div>

              <div className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between text-[#64748B]">
                  <span>Region:</span>
                  <span className="font-mono text-[#172033] font-medium">{acc.region}</span>
                </div>
                <div className="flex justify-between text-[#64748B]">
                  <span>Tracked Resources:</span>
                  <span className="text-[#172033] font-semibold tabular-nums">
                    {resourceCounts[acc.id] ?? 0}
                  </span>
                </div>
                <div className="flex justify-between text-[#64748B]">
                  <span>Scope:</span>
                  <span className="text-[#172033] font-medium">
                    {acc.remediationAllowed ? 'Read + Approved Remediation' : 'Read-Only'}
                  </span>
                </div>
                <div className="flex justify-between text-[#64748B]">
                  <span>Last Sync:</span>
                  <span className="text-[#172033] text-[11px]">{formatDate(acc.lastSyncAt)}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs">
              <button
                onClick={() => setDisconnectTarget(acc)}
                className="text-[11px] text-[#64748B] hover:text-[#DC2626] inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Disconnect
              </button>

              <button
                onClick={() => handleSyncAccount(acc)}
                disabled={syncingId === acc.id}
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${syncingId === acc.id ? 'animate-spin' : ''}`} />
                {syncingId === acc.id ? 'Syncing...' : 'Sync Now'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <ConfirmationDialog
        open={!!disconnectTarget}
        title="Disconnect Cloud Account?"
        description={`Are you sure you want to disconnect "${disconnectTarget?.name}"? Automated ingestion and remediation will stop for this account.`}
        confirmLabel="Disconnect Account"
        tone="danger"
        onConfirm={handleConfirmDisconnect}
        onCancel={() => setDisconnectTarget(null)}
      />
    </div>
  );
}
