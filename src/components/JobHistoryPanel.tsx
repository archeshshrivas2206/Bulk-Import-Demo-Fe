import { History, RefreshCw } from 'lucide-react';
import type { JobListItem } from '../types/import';
import { StatusBadge } from './StatusBadge';

interface JobHistoryPanelProps {
  jobs: JobListItem[];
  activeJobId: string | null;
  loading: boolean;
  onSelectJob: (jobId: string) => void;
  onRefresh: () => void;
}

export function JobHistoryPanel({
  jobs,
  activeJobId,
  loading,
  onSelectJob,
  onRefresh,
}: JobHistoryPanelProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">Recent Import Jobs</h2>
          <span className="font-mono text-[11px] text-slate-400">POST getJobList</span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {jobs.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500">
          No import jobs yet in this session.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Job ID</th>
                <th className="px-3 py-2">Module</th>
                <th className="px-3 py-2">File</th>
                <th className="px-3 py-2">Attempt</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Rows (V / E / C)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {jobs.map((item) => {
                const isSelected = item.jobId === activeJobId;
                return (
                  <tr
                    key={item.jobId}
                    onClick={() => onSelectJob(item.jobId)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-indigo-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-3 py-2 font-mono font-medium text-indigo-700">
                      {item.jobId}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">{item.moduleCode}</td>
                    <td className="max-w-[200px] truncate px-3 py-2 text-slate-700">
                      {item.fileName}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600">
                      #{item.attemptNumber}
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                      <span className="text-emerald-700">{item.validRowCount}</span> /{' '}
                      <span className="text-rose-700">{item.errorRowCount}</span> /{' '}
                      <span className="text-indigo-700">{item.committedRowCount}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
