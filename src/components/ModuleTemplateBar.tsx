import { Download, Loader2, RefreshCw } from 'lucide-react';
import type { ImportModule } from '../types/import';

interface ModuleTemplateBarProps {
  modules: ImportModule[];
  selectedModuleCode: string;
  loadingModules: boolean;
  downloadingTemplate: boolean;
  onSelectModule: (moduleCode: string) => void;
  onRefreshModules: () => void;
  onDownloadTemplate: () => void;
}

export function ModuleTemplateBar({
  modules,
  selectedModuleCode,
  loadingModules,
  downloadingTemplate,
  onSelectModule,
  onRefreshModules,
  onDownloadTemplate,
}: ModuleTemplateBarProps) {
  const activeModule = modules.find((m) => m.moduleCode === selectedModuleCode);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
              1
            </span>
            <label
              htmlFor="module-select"
              className="text-sm font-semibold text-slate-900"
            >
              Select Import Module
            </label>
            <span className="font-mono text-[11px] text-slate-400">
              GET getImportModules
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              id="module-select"
              value={selectedModuleCode}
              onChange={(e) => onSelectModule(e.target.value)}
              disabled={loadingModules || modules.length === 0}
              className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
            >
              {modules.length === 0 ? (
                <option value="">
                  {loadingModules ? 'Loading modules...' : 'No enabled modules'}
                </option>
              ) : (
                modules.map((mod) => (
                  <option key={mod.moduleCode} value={mod.moduleCode}>
                    {mod.displayName} ({mod.moduleCode})
                  </option>
                ))
              )}
            </select>

            <button
              type="button"
              onClick={onRefreshModules}
              disabled={loadingModules}
              title="Reload enabled modules"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingModules ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {activeModule && (
            <p className="text-xs text-slate-500">
              Template <span className="font-mono">v{activeModule.templateVersion}</span> · Max{' '}
              <span className="font-medium text-slate-700">
                {activeModule.maxRows.toLocaleString()}
              </span>{' '}
              rows · Quota:{' '}
              <span className="font-mono text-slate-700">
                {activeModule.quotaBalanceType ?? 'none'}
              </span>
            </p>
          )}
        </div>

        <div className="flex flex-col items-start gap-1 sm:items-end">
          <span className="font-mono text-[11px] text-slate-400">
            GET downloadTemplate
          </span>
          <button
            type="button"
            onClick={onDownloadTemplate}
            disabled={!selectedModuleCode || downloadingTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {downloadingTemplate ? (
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            ) : (
              <Download className="h-4 w-4 text-indigo-600" />
            )}
            Download .xlsx Template
          </button>
        </div>
      </div>
    </section>
  );
}
