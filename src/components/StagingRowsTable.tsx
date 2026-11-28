import { Fragment, useState } from 'react';
import { ChevronLeft, ChevronRight, Code2, RefreshCw } from 'lucide-react';
import type { GetJobRowsResponse, ImportErrorItem, ImportRowStatus } from '../types/import';
import { StatusBadge } from './StatusBadge';

// Maps the error stage string from the backend to a short readable label + colour
const STAGE_META: Record<string, { label: string; className: string }> = {
  STRUCTURAL:       { label: 'S0 · Structural',  className: 'bg-slate-100 text-slate-700 border-slate-300' },
  TYPE:             { label: 'S1 · Type',         className: 'bg-sky-50 text-sky-700 border-sky-200' },
  FK:               { label: 'S2 · FK',           className: 'bg-violet-50 text-violet-700 border-violet-200' },
  DUPLICATE_IN_FILE:{ label: 'S3 · Intra-file',   className: 'bg-amber-50 text-amber-700 border-amber-200' },
  DUPLICATE_IN_DB:  { label: 'S4 · vs DB',        className: 'bg-orange-50 text-orange-700 border-orange-200' },
  ROW_RULE:         { label: 'S5 · Rules',         className: 'bg-pink-50 text-pink-700 border-pink-200' },
  QUOTA:            { label: 'S6 · Quota',         className: 'bg-rose-50 text-rose-700 border-rose-200' },
};

function StageBadge({ error }: { error: ImportErrorItem }) {
  const stage = error.stage?.toUpperCase() ?? '';
  // Normalise: "DUPLICATE_IN_FILE" in stage field, or derived from code
  const key = stage || error.code?.toUpperCase().replace('FK_NOT_FOUND', 'FK') || '';
  const meta = STAGE_META[key] ?? STAGE_META[stage] ?? null;
  if (!meta) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

interface StagingRowsTableProps {
  jobId: string | null;
  rowsData: GetJobRowsResponse | null;
  loadingRows: boolean;
  statusFilter: ImportRowStatus | 'ALL';
  onFilterChange: (status: ImportRowStatus | 'ALL') => void;
  onPageChange: (page: number) => void;
  onRefreshRows: () => void;
}

const FILTER_OPTIONS: Array<{ label: string; value: ImportRowStatus | 'ALL' }> = [
  { label: 'All', value: 'ALL' },
  { label: 'Valid', value: 'VALID' },
  { label: 'Invalid', value: 'INVALID' },
  { label: 'Committed', value: 'COMMITTED' },
  { label: 'Failed', value: 'FAILED' },
];

export function StagingRowsTable({
  jobId,
  rowsData,
  loadingRows,
  statusFilter,
  onFilterChange,
  onPageChange,
  onRefreshRows,
}: StagingRowsTableProps) {
  const [expandedManifestRow, setExpandedManifestRow] = useState<number | null>(null);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
            4
          </span>
          <h2 className="text-sm font-semibold text-slate-900">Staging Rows Preview</h2>
          <span className="font-mono text-[11px] text-slate-400">
            POST getJobRows
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onFilterChange(opt.value)}
                disabled={!jobId}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  statusFilter === opt.value
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                } disabled:opacity-50`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefreshRows}
            disabled={!jobId || loadingRows}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingRows ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {!jobId ? (
        <p className="py-6 text-center text-sm text-slate-500">
          No active job selected.
        </p>
      ) : !rowsData || rowsData.rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          {loadingRows ? 'Loading staging rows...' : 'No staging rows match the current filter.'}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Row</th>
                  <th className="px-3 py-2.5">Status</th>
                  {rowsData.columns.map((col) => (
                    <th key={col} className="whitespace-nowrap px-3 py-2.5">
                      {col}
                    </th>
                  ))}
                  <th className="px-3 py-2.5">Validation Errors / Created Manifest</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rowsData.rows.map((row) => {
                  const isExpanded = expandedManifestRow === row.rowNumber;
                  return (
                    <Fragment key={row.rowNumber}>
                      <tr className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-slate-500">
                          {row.rowNumber}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <StatusBadge status={row.status} />
                        </td>
                        {rowsData.columns.map((col) => {
                          const val = row.previewData[col];
                          const hasCellError = row.errors?.some((e) => e.column === col);
                          return (
                            <td
                              key={col}
                              className={`max-w-[200px] truncate px-3 py-2.5 ${
                                hasCellError
                                  ? 'bg-rose-50/70 font-medium text-rose-800'
                                  : 'text-slate-800'
                              }`}
                              title={val !== undefined && val !== null ? String(val) : ''}
                            >
                              {val === undefined || val === null || val === '' ? (
                                <span className="text-slate-300">—</span>
                              ) : (
                                String(val)
                              )}
                            </td>
                          );
                        })}
                        <td className="min-w-[260px] px-3 py-2.5">
                          {row.errors && row.errors.length > 0 ? (
                            <div className="space-y-1">
                              {row.errors.map((err, i) => (
                                <div
                                  key={i}
                                  className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] text-rose-800"
                                >
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <StageBadge error={err} />
                                    <span className="font-mono font-semibold">{err.code}</span>
                                    {err.column && (
                                      <span className="text-rose-500">· {err.column}</span>
                                    )}
                                  </div>
                                  <div className="mt-0.5 text-rose-700">{err.message}</div>
                                  {err.related && err.related.length > 0 && (
                                    <div className="mt-0.5 text-rose-500">
                                      Also on row{err.related.length > 1 ? 's' : ''}{' '}
                                      {err.related.join(', ')}
                                    </div>
                                  )}
                                  {err.existingId !== undefined && (
                                    <div className="mt-0.5 font-mono text-rose-500">
                                      existing id: {String(err.existingId)}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : row.createdManifest ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedManifestRow(isExpanded ? null : row.rowNumber)
                              }
                              className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 font-mono text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                            >
                              <Code2 className="h-3 w-3" />
                              {row.createdManifest.primary?.model}:{' '}
                              {row.createdManifest.primary?.pk}
                            </button>
                          ) : (
                            <span className="text-slate-400">Ready</span>
                          )}
                        </td>
                      </tr>
                      {isExpanded && row.createdManifest && (
                        <tr className="bg-slate-50">
                          <td colSpan={rowsData.columns.length + 3} className="px-4 py-3">
                            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                              created_manifest (Row {row.rowNumber})
                            </div>
                            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs text-slate-100">
                              {JSON.stringify(row.createdManifest, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <div>
              Showing page <span className="font-medium text-slate-800">{rowsData.page}</span> of{' '}
              <span className="font-medium text-slate-800">{rowsData.totalPages}</span> (
              {rowsData.totalCount} rows)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onPageChange(rowsData.page - 1)}
                disabled={rowsData.page <= 1 || loadingRows}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => onPageChange(rowsData.page + 1)}
                disabled={rowsData.page >= rowsData.totalPages || loadingRows}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
