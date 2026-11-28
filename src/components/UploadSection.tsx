import { useRef, useState } from 'react';
import { FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import type { ApiMode, JobStatusResponse } from '../types/import';

interface UploadSectionProps {
  moduleCode: string;
  apiMode: ApiMode;
  activeJob: JobStatusResponse | null;
  uploading: boolean;
  onUpload: (file: File, supersedesJobId?: string) => Promise<void>;
}

const MAX_BYTES = 10 * 1024 * 1024; // 10MB matching backend IMPORT_MAX_FILE_SIZE

export function UploadSection({
  moduleCode,
  apiMode,
  activeJob,
  uploading,
  onUpload,
}: UploadSectionProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const canSupersede =
    activeJob &&
    activeJob.moduleCode === moduleCode &&
    ['VALIDATED_WITH_ERRORS', 'VALIDATION_FAILED', 'VALIDATED_CLEAN', 'COMMIT_FAILED'].includes(
      activeJob.status,
    );

  const [supersedeCurrent, setSupersedeCurrent] = useState(true);

  const pickFile = (file: File | null) => {
    setLocalError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setLocalError('Only .xlsx files are accepted.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError('File exceeds the 10 MB limit.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async () => {
    if (!selectedFile || !moduleCode) return;
    setLocalError(null);
    await onUpload(
      selectedFile,
      canSupersede && supersedeCurrent ? activeJob.jobId : undefined,
    );
    setSelectedFile(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
            2
          </span>
          <h2 className="text-sm font-semibold text-slate-900">Upload Filled Workbook</h2>
          <span className="font-mono text-[11px] text-slate-400">
            POST uploadFile
          </span>
        </div>

        {apiMode === 'mock' && (
          <span className="text-xs text-slate-500">
            Mock tip: normal filename simulates errors; name with <code className="rounded bg-slate-100 px-1">clean</code> passes; <code className="rounded bg-slate-100 px-1">quota</code> hits quota limit.
          </span>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          pickFile(e.dataTransfer.files?.[0] ?? null);
        }}
        className={`flex flex-col items-center justify-between gap-4 rounded-lg border-2 border-dashed p-4 transition sm:flex-row ${
          dragOver
            ? 'border-indigo-500 bg-indigo-50/50'
            : 'border-slate-300 bg-slate-50/60'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-2xs ring-1 ring-slate-200">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            {selectedFile ? (
              <>
                <div className="text-sm font-medium text-slate-900">{selectedFile.name}</div>
                <div className="text-xs text-slate-500">
                  {(selectedFile.size / 1024).toFixed(1)} KB · Ready to upload for{' '}
                  <span className="font-mono">{moduleCode}</span>
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-medium text-slate-700">
                  Drop your <code className="font-mono text-xs">.xlsx</code> workbook here, or browse
                </div>
                <div className="text-xs text-slate-500">
                  Max 10 MB · Validated asynchronously via Celery
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Choose .xlsx
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!selectedFile || !moduleCode || uploading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            Upload
          </button>
        </div>
      </div>

      {canSupersede && (
        <label className="mt-3 flex items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={supersedeCurrent}
            onChange={(e) => setSupersedeCurrent(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Re-upload as Attempt #{activeJob.attemptNumber + 1} (supersedes{' '}
          <span className="font-mono text-slate-800">{activeJob.jobId}</span>)
        </label>
      )}

      {localError && <p className="mt-2 text-xs font-medium text-rose-600">{localError}</p>}
    </section>
  );
}
