import { useCallback, useEffect, useMemo, useState } from 'react';
import { Database, Settings2, X } from 'lucide-react';
import { getBulkImportApi, triggerBlobDownload } from './api';
import { loadApiSettings, saveApiSettings } from './api/config';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { JobHistoryPanel } from './components/JobHistoryPanel';
import { JobStatusCard } from './components/JobStatusCard';
import { ModuleTemplateBar } from './components/ModuleTemplateBar';
import { StagingRowsTable } from './components/StagingRowsTable';
import { isInProgressStatus } from './components/StatusBadge';
import { UploadSection } from './components/UploadSection';
import type {
  ApiSettings,
  GetJobRowsResponse,
  ImportModule,
  ImportRowStatus,
  JobListItem,
  JobStatusResponse,
} from './types/import';

export function App() {
  const [settings, setSettings] = useState<ApiSettings>(() => loadApiSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const api = useMemo(() => getBulkImportApi(settings), [settings]);

  const [banner, setBanner] = useState<{ type: 'error' | 'info'; message: string } | null>(
    null,
  );

  // Step 1: Modules & Template
  const [modules, setModules] = useState<ImportModule[]>([]);
  const [selectedModuleCode, setSelectedModuleCode] = useState<string>('');
  const [loadingModules, setLoadingModules] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  // Step 2: Upload
  const [uploading, setUploading] = useState(false);

  // Step 3: Active Job Status & Actions
  const [activeJob, setActiveJob] = useState<JobStatusResponse | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [skipInvalidRows, setSkipInvalidRows] = useState(false);
  const [autoPoll, setAutoPoll] = useState(true);
  const [committing, setCommitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [downloadingErrors, setDownloadingErrors] = useState(false);

  // Step 4: Staging Rows
  const [rowsData, setRowsData] = useState<GetJobRowsResponse | null>(null);
  const [loadingRows, setLoadingRows] = useState(false);
  const [rowFilter, setRowFilter] = useState<ImportRowStatus | 'ALL'>('ALL');
  const [rowPage, setRowPage] = useState(1);

  // History
  const [jobList, setJobList] = useState<JobListItem[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);

  const showError = useCallback((err: unknown) => {
    const message = err instanceof Error ? err.message : 'Unexpected error occurred';
    setBanner({ type: 'error', message });
  }, []);

  const loadModules = useCallback(async () => {
    setLoadingModules(true);
    try {
      const list = await api.getImportModules();
      const enabled = list.filter((m) => m.isEnabled !== false);
      setModules(enabled);
      setSelectedModuleCode((prev) =>
        enabled.some((m) => m.moduleCode === prev)
          ? prev
          : enabled[0]?.moduleCode ?? '',
      );
    } catch (err) {
      showError(err);
    } finally {
      setLoadingModules(false);
    }
  }, [api, showError]);

  const loadJobList = useCallback(async () => {
    setLoadingJobs(true);
    try {
      const list = await api.getJobList();
      setJobList(list);
    } catch (err) {
      showError(err);
    } finally {
      setLoadingJobs(false);
    }
  }, [api, showError]);

  const loadJobRows = useCallback(
    async (jobId: string, page = rowPage, status: ImportRowStatus | 'ALL' = rowFilter) => {
      setLoadingRows(true);
      try {
        const res = await api.getJobRows({ jobId, page, pageSize: 20, status });
        setRowsData(res);
      } catch (err) {
        showError(err);
      } finally {
        setLoadingRows(false);
      }
    },
    [api, rowFilter, rowPage, showError],
  );

  const fetchJobStatus = useCallback(
    async (jobId: string, skipOverride?: boolean, alsoRefreshRows = false) => {
      setCheckingStatus(true);
      try {
        const nextSkip = skipOverride ?? skipInvalidRows;
        const statusRes = await api.getJobStatus({
          jobId,
          skipInvalidRows: nextSkip,
        });
        setActiveJob(statusRes);
        if (alsoRefreshRows || !isInProgressStatus(statusRes.status)) {
          await loadJobRows(jobId, rowPage, rowFilter);
        }
        if (!isInProgressStatus(statusRes.status)) {
          void loadJobList();
        }
      } catch (err) {
        showError(err);
      } finally {
        setCheckingStatus(false);
      }
    },
    [api, loadJobList, loadJobRows, rowFilter, rowPage, showError, skipInvalidRows],
  );

  // Initial load + reload when API settings change
  useEffect(() => {
    setBanner(null);
    setActiveJob(null);
    setRowsData(null);
    void loadModules();
    void loadJobList();
  }, [loadModules, loadJobList]);

  // Auto-poll 2s while *ING, 10s backoff for non-terminal validated states
  useEffect(() => {
    if (!autoPoll || !activeJob) return;
    const s = activeJob.status;
    const isPollingActive = isInProgressStatus(s);
    if (!isPollingActive) return;

    const timer = window.setTimeout(() => {
      void fetchJobStatus(activeJob.jobId, skipInvalidRows, true);
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [activeJob, autoPoll, fetchJobStatus, skipInvalidRows]);

  const handleDownloadTemplate = async () => {
    if (!selectedModuleCode) return;
    setDownloadingTemplate(true);
    setBanner(null);
    try {
      const { blob, filename } = await api.downloadTemplate(selectedModuleCode);
      triggerBlobDownload(blob, filename);
    } catch (err) {
      showError(err);
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleUpload = async (file: File, supersedesJobId?: string) => {
    if (!selectedModuleCode) return;
    setUploading(true);
    setBanner(null);
    try {
      const res = await api.uploadFile({
        moduleCode: selectedModuleCode,
        file,
        supersedesJobId,
      });
      setSkipInvalidRows(false);
      setRowFilter('ALL');
      setRowPage(1);
      setBanner({
        type: 'info',
        message: `Uploaded ${file.name} → Job ${res.jobId} (Attempt #${res.attemptNumber}, ${res.status})`,
      });
      await fetchJobStatus(res.jobId, false, true);
      await loadJobList();
    } catch (err) {
      showError(err);
    } finally {
      setUploading(false);
    }
  };

  const handleToggleSkipInvalid = async (next: boolean) => {
    setSkipInvalidRows(next);
    if (activeJob) {
      await fetchJobStatus(activeJob.jobId, next, false);
    }
  };

  const handleCommit = async () => {
    if (!activeJob) return;
    setCommitting(true);
    setBanner(null);
    try {
      await api.commitJob({
        jobId: activeJob.jobId,
        skipInvalidRows,
      });
      await fetchJobStatus(activeJob.jobId, skipInvalidRows, true);
      await loadJobList();
    } catch (err) {
      showError(err);
    } finally {
      setCommitting(false);
    }
  };

  const handleCancel = async () => {
    if (!activeJob) return;
    setCancelling(true);
    setBanner(null);
    try {
      await api.cancelJob({ jobId: activeJob.jobId });
      await fetchJobStatus(activeJob.jobId, skipInvalidRows, false);
      await loadJobList();
    } catch (err) {
      showError(err);
    } finally {
      setCancelling(false);
    }
  };

  const handleDownloadErrorReport = async () => {
    if (!activeJob) return;
    setDownloadingErrors(true);
    setBanner(null);
    try {
      const { blob, filename } = await api.downloadErrorReport(activeJob.jobId);
      triggerBlobDownload(blob, filename);
    } catch (err) {
      showError(err);
    } finally {
      setDownloadingErrors(false);
    }
  };

  const handleSelectJob = async (jobId: string) => {
    setBanner(null);
    setRowFilter('ALL');
    setRowPage(1);
    await fetchJobStatus(jobId, false, true);
  };

  const handleFilterChange = async (nextFilter: ImportRowStatus | 'ALL') => {
    setRowFilter(nextFilter);
    setRowPage(1);
    if (activeJob) {
      await loadJobRows(activeJob.jobId, 1, nextFilter);
    }
  };

  const handlePageChange = async (nextPage: number) => {
    setRowPage(nextPage);
    if (activeJob) {
      await loadJobRows(activeJob.jobId, nextPage, rowFilter);
    }
  };

  const handleSaveSettings = (next: ApiSettings) => {
    saveApiSettings(next);
    setSettings(next);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-900">
                Configurable Bulk Import
              </h1>
              <p className="text-xs text-slate-500">
                IC-TENANT · Template, Staging Validation & Commit Console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                settings.mode === 'live'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {settings.mode === 'live' ? 'Live API' : 'Demo Mock'}
            </span>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Settings2 className="h-3.5 w-3.5" />
              API Settings
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {banner && (
          <div
            className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs font-medium ${
              banner.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-indigo-200 bg-indigo-50 text-indigo-800'
            }`}
          >
            <span>{banner.message}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="rounded p-0.5 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <ModuleTemplateBar
          modules={modules}
          selectedModuleCode={selectedModuleCode}
          loadingModules={loadingModules}
          downloadingTemplate={downloadingTemplate}
          onSelectModule={setSelectedModuleCode}
          onRefreshModules={() => void loadModules()}
          onDownloadTemplate={() => void handleDownloadTemplate()}
        />

        <UploadSection
          moduleCode={selectedModuleCode}
          apiMode={settings.mode}
          activeJob={activeJob}
          uploading={uploading}
          onUpload={handleUpload}
        />

        <JobStatusCard
          job={activeJob}
          checkingStatus={checkingStatus}
          committing={committing}
          cancelling={cancelling}
          downloadingErrors={downloadingErrors}
          skipInvalidRows={skipInvalidRows}
          autoPoll={autoPoll}
          onToggleAutoPoll={setAutoPoll}
          onCheckStatus={() =>
            activeJob && void fetchJobStatus(activeJob.jobId, skipInvalidRows, true)
          }
          onToggleSkipInvalid={(val) => void handleToggleSkipInvalid(val)}
          onCommit={() => void handleCommit()}
          onCancel={() => void handleCancel()}
          onDownloadErrorReport={() => void handleDownloadErrorReport()}
          onSelectJobId={(id) => void handleSelectJob(id)}
        />

        <StagingRowsTable
          jobId={activeJob?.jobId ?? null}
          rowsData={rowsData}
          loadingRows={loadingRows}
          statusFilter={rowFilter}
          onFilterChange={(s) => void handleFilterChange(s)}
          onPageChange={(p) => void handlePageChange(p)}
          onRefreshRows={() =>
            activeJob && void loadJobRows(activeJob.jobId, rowPage, rowFilter)
          }
        />

        <JobHistoryPanel
          jobs={jobList}
          activeJobId={activeJob?.jobId ?? null}
          loading={loadingJobs}
          onSelectJob={(id) => void handleSelectJob(id)}
          onRefresh={() => void loadJobList()}
        />
      </main>

      {settingsOpen && (
        <ApiSettingsModal
          settings={settings}
          onSave={handleSaveSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
