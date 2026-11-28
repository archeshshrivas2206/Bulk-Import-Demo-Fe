import type { ImportJobStatus, ImportRowStatus } from '../types/import';

type StatusValue = ImportJobStatus | ImportRowStatus;

const STATUS_STYLES: Record<StatusValue, string> = {
  UPLOADED: 'bg-slate-100 text-slate-700 border-slate-200',
  PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
  PARSING: 'bg-sky-50 text-sky-700 border-sky-200',
  VALIDATING: 'bg-sky-50 text-sky-700 border-sky-200',
  VALIDATED_CLEAN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  VALID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  VALIDATED_WITH_ERRORS: 'bg-amber-50 text-amber-800 border-amber-200',
  VALIDATION_FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  INVALID: 'bg-rose-50 text-rose-700 border-rose-200',
  COMMITTING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  COMMITTED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  COMMITTED_WITH_ERRORS: 'bg-amber-50 text-amber-800 border-amber-200',
  COMMIT_FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  SUPERSEDED: 'bg-slate-100 text-slate-500 border-slate-200 line-through',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
  UNDONE: 'bg-purple-50 text-purple-700 border-purple-200',
};

export function isInProgressStatus(status: ImportJobStatus): boolean {
  return status === 'UPLOADED' || status === 'PARSING' || status === 'VALIDATING' || status === 'COMMITTING';
}

export function StatusBadge({ status }: { status: StatusValue }) {
  const style = STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  const spinning =
    status === 'PARSING' || status === 'VALIDATING' || status === 'COMMITTING';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${style}`}
    >
      {spinning && (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
      )}
      {status}
    </span>
  );
}
