import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Download,
  Loader2,
  Play,
  RefreshCw,
} from 'lucide-react';
import type { JobStatusResponse } from '../types/import';
import { isInProgressStatus, StatusBadge } from './StatusBadge';
import { PipelineFlowBar } from './PipelineFlowBar';

interface JobStatusCardProps {
  job: JobStatusResponse | null;
  checkingStatus: boolean;
  committing: boolean;
  cancelling: boolean;
  downloadingErrors: boolean;
  skipInvalidRows: boolean;
  autoPoll: boolean;
  onToggleAutoPoll: (val: boolean) => void;
  onCheckStatus: () => void;
  onToggleSkipInvalid: (val: boolean) => void;
  onCommit: () => void;
  onCancel: () => void;
  onDownloadErrorReport: () => void;
  onSelectJobId?: (jobId: string) => void;
}

const CANCELLABLE_STATUSES = new Set([
  'UPLOADED',
  'PARSING',
  'VALIDATING',
  'VALIDATED_CLEAN',
  'VALIDATED_WITH_ERRORS',
]);

export function JobStatusCard({
  job,
  checkingStatus,
  committing,
  cancelling,
  downloadingErrors,
  skipInvalidRows,
  autoPoll,
  onToggleAutoPoll,
  onCheckStatus,
  onToggleSkipInvalid,
  onCommit,
  onCancel,
  onDownloadErrorReport,
  onSelectJobId,
}: JobStatusCardProps) {
  if (!job) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
            3
          </span>
          <h2 className="text-sm font-semibold text-slate-900">Import Job Status & Commit</h2>
          <span className="font-mono text-[11px] text-slate-400">
            POST getJobStatus · POST commitJob
          </span>
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Upload a workbook above or pick a previous job from History to inspect its status and commit rows.
        </p>
      </section>
    );
  }

  const inProgress = isInProgressStatus(job.status);
  const canCancel = CANCELLABLE_STATUSES.has(job.status) && !job.isSuperseded;
  const hasRowErrors = job.errorRowCount > 0 || job.failedRowCount > 0;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
              3
            </span>
            <h2 className="text-sm font-semibold text-slate-900">Import Job Status</h2>
            <StatusBadge status={job.status} />
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
              Attempt #{job.attemptNumber}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="font-mono text-slate-700">{job.jobId}</span>
            <span>·</span>
            <span>{job.fileName}</span>
            <span>·</span>
            <span className="font-mono">{job.moduleCode}</span>
            {job.supersedesJobId && onSelectJobId && (
              <>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => onSelectJobId(job.supersedesJobId!)}
                  className="text-indigo-600 underline-offset-2 hover:underline"
                >
                  supersedes {job.supersedesJobId}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={autoPoll}
              onChange={(e) => onToggleAutoPoll(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
            />
            Auto-poll
          </label>

          <button
            type="button"
            onClick={onCheckStatus}
            disabled={checkingStatus}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
            Check Status
          </button>

          {canCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={cancelling}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              {cancelling ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Ban className="h-3.5 w-3.5" />
              )}
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Pipeline flow */}
      <div className="mt-4">
        <PipelineFlowBar status={job.status} />
      </div>

      {/* Progress Bar */}
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
          <span>
            {inProgress ? 'Processing asynchronously...' : 'Pipeline progress'}
          </span>
          <span className="font-mono font-medium text-slate-700">{job.progressPct}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full transition-all duration-300 ${
              job.status === 'VALIDATION_FAILED' || job.status === 'COMMIT_FAILED'
                ? 'bg-rose-500'
                : job.status === 'COMMITTED'
                  ? 'bg-emerald-500'
                  : 'bg-indigo-600'
            }`}
            style={{ width: `${Math.min(100, Math.max(0, job.progressPct))}%` }}
          />
        </div>
      </div>

      {/* Row Counters + Quota */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Total Rows
          </div>
          <div className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">
            {job.totalRowCount}
          </div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-3 py-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-emerald-700">
            Valid
          </div>
          <div className="mt-0.5 text-lg font-semibold tabular-nums text-emerald-800">
            {job.validRowCount}
          </div>
        </div>
        <div className="rounded-lg border border-rose-200 bg-rose-50/50 px-3 py-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-rose-700">
            Row Errors
          </div>
          <div className="mt-0.5 text-lg font-semibold tabular-nums text-rose-800">
            {job.errorRowCount}
          </div>
        </div>
        <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 px-3 py-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-indigo-700">
            Committed
          </div>
          <div className="mt-0.5 text-lg font-semibold tabular-nums text-indigo-900">
            {job.committedRowCount}
            {job.failedRowCount > 0 && (
              <span className="ml-1.5 text-xs font-medium text-rose-600">
                ({job.failedRowCount} failed)
              </span>
            )}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Quota
          </div>
          {job.quotaSnapshot && job.quotaSnapshot.balanceType ? (
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
              {job.quotaSnapshot.remaining ?? '—'} left
              <div className="text-[11px] font-normal text-slate-500">
                {job.quotaSnapshot.used ?? 0} / {job.quotaSnapshot.limit ?? '∞'}{' '}
                {job.quotaSnapshot.balanceType}
              </div>
            </div>
          ) : (
            <div className="mt-0.5 text-sm font-medium text-slate-500">Unlimited (N/A)</div>
          )}
        </div>
      </div>

      {/* Job-level errors */}
      {job.jobErrors.length > 0 && (
        <div className="mt-4 space-y-1.5 rounded-lg border border-rose-200 bg-rose-50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
            <AlertTriangle className="h-4 w-4" />
            Job-Level Errors
          </div>
          {job.jobErrors.map((err, idx) => (
            <div key={idx} className="text-xs text-rose-700">
              <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                {err.code}
              </span>{' '}
              {err.message}
            </div>
          ))}
        </div>
      )}

      {/* Action Bar: Download Error Report + skipInvalidRows + Commit */}
      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {hasRowErrors && (
            <button
              type="button"
              onClick={onDownloadErrorReport}
              disabled={downloadingErrors}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              {downloadingErrors ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Download Error Report (.xlsx)
            </button>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={skipInvalidRows}
              onChange={(e) => onToggleSkipInvalid(e.target.checked)}
              disabled={job.status === 'COMMITTED' || job.status === 'COMMITTING'}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>
              <code className="font-mono text-[11px]">skipInvalidRows</code> (commit only valid rows)
            </span>
          </label>
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <div className="flex items-center gap-2">
            {!job.canCommit && job.commitBlockedReason && (
              <span className="text-xs text-slate-500">{job.commitBlockedReason}</span>
            )}
            {job.status === 'COMMITTED' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Committed via {job.moduleCode} service
              </span>
            )}
            <button
              type="button"
              onClick={onCommit}
              disabled={!job.canCommit || committing}
              title={job.commitBlockedReason ?? 'Commit valid staging rows to real tables'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              {committing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Commit to {job.moduleCode}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
