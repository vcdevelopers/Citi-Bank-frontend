import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

const statusStyles: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  pending: 'bg-warning/10 text-warning',
  submitted: 'bg-info/10 text-info',
  approved: 'bg-success/10 text-success',
  hod_approved: 'bg-success/10 text-success',
  procurement_approved: 'bg-success/10 text-success',
  rejected: 'bg-destructive/10 text-destructive',
  in_progress: 'bg-info/10 text-info',
  completed: 'bg-success/10 text-success',
  cancelled: 'bg-destructive/10 text-destructive',
  active: 'bg-success/10 text-success',
  inactive: 'bg-muted text-muted-foreground',
  blacklisted: 'bg-destructive/10 text-destructive',
  verified: 'bg-info/10 text-info',
  paid: 'bg-success/10 text-success',
  pending_qc: 'bg-warning/10 text-warning',
  qc_passed: 'bg-success/10 text-success',
  qc_failed: 'bg-destructive/10 text-destructive',
  accepted: 'bg-success/10 text-success',
  inventory_verification_pending: 'bg-blue-500/10 text-blue-500',
  inventory_verified: 'bg-emerald-500/10 text-emerald-500',
  procurement_required: 'bg-yellow-500/10 text-yellow-500',
  stock_available: 'bg-purple-500/10 text-purple-500',
  published: 'bg-info/10 text-info',
  bidding_open: 'bg-info/10 text-info',
  bidding_closed: 'bg-warning/10 text-warning',
  fully_approved: 'bg-success/10 text-success shadow-[0_0_12px_rgba(34,197,94,0.1)]',
  converted_to_rfq: 'bg-emerald-500/10 text-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.1)]',
};

const statusLabels: Record<string, string> = {
  draft: 'Draft',
  converted_to_rfq: 'Converted to RFQ',
  pending: 'Pending',
  submitted: 'Submitted',
  approved: 'Approved',
  hod_approved: 'HOD Approved',
  procurement_approved: 'Procurement Approved',
  rejected: 'Rejected',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  active: 'Active',
  inactive: 'Inactive',
  blacklisted: 'Blacklisted',
  verified: 'Verified',
  paid: 'Paid',
  pending_qc: 'Pending QC',
  qc_passed: 'QC Passed',
  qc_failed: 'QC Failed',
  accepted: 'Accepted',
  inventory_verification_pending: 'Inventory Verification Pending',
  inventory_verified: 'Inventory Verified',
  procurement_required: 'Procurement Required',
  stock_available: 'Stock Available',
  published: 'Published',
  bidding_open: 'Bidding Open',
  bidding_closed: 'Bidding Closed',
  fully_approved: 'Fully Approved',
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const dynamicStyle =
    statusStyles[status] ||
    (status?.startsWith('pending') || status?.startsWith('waiting')
      ? 'bg-blue-500/10 text-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.1)]'
      : 'bg-muted text-muted-foreground');

  const formatDynamicStatus = (val: string) => {
    if (!val) return '';
    if (statusLabels[val]) return statusLabels[val];
    if (val.startsWith('pending_parallel_')) {
      const stage = val.replace('pending_parallel_', '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      return `Pending Parallel ${stage} Approval`;
    }
    if (val.startsWith('waiting_parallel_')) {
      const stage = val.replace('waiting_parallel_', '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      return `Waiting Parallel ${stage} Approval`;
    }
    if (val.startsWith('pending_')) {
      const stage = val.replace('pending_', '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      return `Pending ${stage} Approval`;
    }
    return val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        dynamicStyle,
        className
      )}
    >
      {formatDynamicStatus(status)}
    </span>
  );
}
