import type { ImportJobStatus } from '../types/import';

interface PipelineFlowBarProps {
  status: ImportJobStatus;
}

interface StageInfo {
  key: string;
  label: string;
  shortLabel: string;
  description: string;
}

const STAGES: StageInfo[] = [
  { key: 'UPLOAD',    shortLabel: 'Upload',    label: 'Upload',         description: 'File validated (magic bytes, size, zip ratio) and job created' },
  { key: 'PARSE',     shortLabel: 'Parse',     label: 'Stage 0–1',      description: 'Structural check: header row, row count, type & format coercion' },
  { key: 'FK',        shortLabel: 'FK Lookup', label: 'Stage 2',        description: 'FK resolution — lookup tables pre-loaded once per job, not per row' },
  { key: 'DEDUP',     shortLabel: 'Dedup',     label: 'Stage 3–4',      description: 'Intra-file + against-DB duplicate detection (batched IN queries)' },
  { key: 'RULES',     shortLabel: 'Rules',     label: 'Stage 5',        description: 'Cross-field row rules (declarative + per-module hook)' },
  { key: 'QUOTA',     shortLabel: 'Quota',     label: 'Stage 6',        description: 'Subscription quota pre-check — read-only, no increment yet' },
  { key: 'COMMIT',    shortLabel: 'Commit',    label: 'Commit',         description: 'Per-row transactions via shared service functions — identical to the UI write path' },
];

type StageState = 'done' | 'active' | 'pending' | 'error';

function getStageStates(status: ImportJobStatus): StageState[] {
  switch (status) {
    case 'UPLOADED':
      return ['active', 'pending', 'pending', 'pending', 'pending', 'pending', 'pending'];
    case 'PARSING':
      return ['done', 'active', 'pending', 'pending', 'pending', 'pending', 'pending'];
    case 'VALIDATING':
      return ['done', 'done', 'active', 'active', 'active', 'active', 'pending'];
    case 'VALIDATED_CLEAN':
      return ['done', 'done', 'done', 'done', 'done', 'done', 'pending'];
    case 'VALIDATED_WITH_ERRORS':
      return ['done', 'done', 'done', 'done', 'done', 'done', 'pending'];
    case 'VALIDATION_FAILED':
      return ['done', 'error', 'pending', 'pending', 'pending', 'pending', 'pending'];
    case 'COMMITTING':
      return ['done', 'done', 'done', 'done', 'done', 'done', 'active'];
    case 'COMMITTED':
      return ['done', 'done', 'done', 'done', 'done', 'done', 'done'];
    case 'COMMITTED_WITH_ERRORS':
      return ['done', 'done', 'done', 'done', 'done', 'done', 'done'];
    case 'COMMIT_FAILED':
      return ['done', 'done', 'done', 'done', 'done', 'done', 'error'];
    default:
      return ['pending', 'pending', 'pending', 'pending', 'pending', 'pending', 'pending'];
  }
}

function StageNode({
  stage,
  state,
  isLast,
}: {
  stage: StageInfo;
  state: StageState;
  isLast: boolean;
}) {
  const dot: Record<StageState, string> = {
    done:    'bg-emerald-500 ring-emerald-200',
    active:  'bg-indigo-600 ring-indigo-200 animate-pulse',
    pending: 'bg-slate-200 ring-transparent',
    error:   'bg-rose-500 ring-rose-200',
  };
  const text: Record<StageState, string> = {
    done:    'text-emerald-700 font-semibold',
    active:  'text-indigo-700 font-semibold',
    pending: 'text-slate-400',
    error:   'text-rose-700 font-semibold',
  };
  const connector: Record<StageState, string> = {
    done:    'bg-emerald-400',
    active:  'bg-indigo-300',
    pending: 'bg-slate-200',
    error:   'bg-rose-300',
  };

  return (
    <div className="group relative flex flex-col items-center">
      <div className="flex items-center">
        <div
          title={`${stage.label}: ${stage.description}`}
          className={`h-3 w-3 rounded-full ring-2 transition-all ${dot[state]}`}
        />
        {!isLast && (
          <div className={`h-0.5 w-8 sm:w-12 transition-all ${connector[state]}`} />
        )}
      </div>
      <div className={`mt-1.5 text-center text-[10px] leading-tight ${text[state]}`}>
        {stage.shortLabel}
      </div>
      {/* Tooltip */}
      <div className="pointer-events-none absolute -top-14 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-700 shadow-lg group-hover:block">
        <div className="font-semibold text-slate-900">{stage.label}</div>
        <div className="max-w-[200px] whitespace-normal text-slate-600">{stage.description}</div>
      </div>
    </div>
  );
}

export function PipelineFlowBar({ status }: PipelineFlowBarProps) {
  const states = getStageStates(status);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3">
      <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-slate-500">
        Import Pipeline
      </div>
      <div className="flex items-start">
        {STAGES.map((stage, idx) => (
          <StageNode
            key={stage.key}
            stage={stage}
            state={states[idx]}
            isLast={idx === STAGES.length - 1}
          />
        ))}
      </div>
    </div>
  );
}
