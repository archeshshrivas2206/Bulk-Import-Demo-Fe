export type ApiMode = 'mock' | 'live';

export type ImportJobStatus =
  | 'UPLOADED'
  | 'PARSING'
  | 'VALIDATING'
  | 'VALIDATED_CLEAN'
  | 'VALIDATED_WITH_ERRORS'
  | 'VALIDATION_FAILED'
  | 'COMMITTING'
  | 'COMMITTED'
  | 'COMMITTED_WITH_ERRORS'
  | 'COMMIT_FAILED'
  | 'SUPERSEDED'
  | 'CANCELLED'
  | 'UNDONE';

export type ImportRowStatus =
  | 'PENDING'
  | 'VALID'
  | 'INVALID'
  | 'COMMITTED'
  | 'FAILED'
  | 'UNDONE';

export interface ImportModule {
  moduleCode: string;
  displayName: string;
  isEnabled: boolean;
  templateVersion: number | string;
  maxRows: number;
  previewColumnNames: string[];
  quotaBalanceType?: string | null;
}

export interface ImportErrorItem {
  stage?: string;
  column?: string | null;
  key?: string | null;
  code: string;
  message: string;
  value?: unknown;
  related?: number[];
  existingId?: string | number;
}

export interface UploadFileResponse {
  jobId: string;
  status: ImportJobStatus;
  attemptNumber: number;
}

export interface QuotaSnapshot {
  balanceType: string | null;
  limit?: number | null;
  used?: number | null;
  remaining?: number | null;
}

export interface JobStatusResponse {
  jobId: string;
  moduleCode: string;
  status: ImportJobStatus;
  attemptNumber: number;
  isSuperseded: boolean;
  supersedesJobId?: string | null;
  fileName: string;
  totalRowCount: number;
  validRowCount: number;
  errorRowCount: number;
  committedRowCount: number;
  failedRowCount: number;
  progressPct: number;
  skipInvalidRows: boolean;
  jobErrors: ImportErrorItem[];
  quotaSnapshot?: QuotaSnapshot | null;
  canCommit: boolean;
  commitBlockedReason: string | null;
  createdAt?: string;
  validationFinishedAt?: string | null;
  committedAt?: string | null;
}

export interface CreatedManifest {
  primary?: { model: string; pk: string };
  children?: Array<{ model: string; pk?: string; [key: string]: unknown }>;
  autoCreatedMasters?: Array<{ model: string; pk?: string; [key: string]: unknown }>;
  quotaConsumed?: { balanceType: string; units: number };
}

export interface ImportStagingRow {
  rowId?: string | number;
  rowNumber: number;
  status: ImportRowStatus;
  previewData: Record<string, unknown>;
  errors: ImportErrorItem[] | null;
  createdManifest?: CreatedManifest | null;
  committedAt?: string | null;
}

export interface GetJobRowsRequest {
  jobId: string;
  page?: number;
  pageSize?: number;
  status?: ImportRowStatus | 'ALL';
}

export interface GetJobRowsResponse {
  jobId: string;
  columns: string[];
  rows: ImportStagingRow[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface CommitJobResponse {
  jobId: string;
  status: ImportJobStatus;
}

export interface CancelJobResponse {
  jobId: string;
  status: ImportJobStatus;
}

export interface JobListItem {
  jobId: string;
  moduleCode: string;
  status: ImportJobStatus;
  attemptNumber: number;
  isSuperseded: boolean;
  supersedesJobId?: string | null;
  fileName: string;
  totalRowCount: number;
  validRowCount: number;
  errorRowCount: number;
  committedRowCount: number;
  createdAt: string;
}

export interface ApiSettings {
  mode: ApiMode;
  baseUrl: string;
  apiPrefix: string;
  customHeadersJson: string;
}

export interface BulkImportApi {
  getImportModules: () => Promise<ImportModule[]>;
  downloadTemplate: (moduleCode: string) => Promise<{ blob: Blob; filename: string }>;
  uploadFile: (params: {
    moduleCode: string;
    file: File;
    supersedesJobId?: string;
  }) => Promise<UploadFileResponse>;
  getJobStatus: (params: {
    jobId: string;
    skipInvalidRows?: boolean;
  }) => Promise<JobStatusResponse>;
  getJobRows: (params: GetJobRowsRequest) => Promise<GetJobRowsResponse>;
  commitJob: (params: {
    jobId: string;
    skipInvalidRows: boolean;
  }) => Promise<CommitJobResponse>;
  cancelJob: (params: { jobId: string }) => Promise<CancelJobResponse>;
  getJobList: (params?: { moduleCode?: string }) => Promise<JobListItem[]>;
  downloadErrorReport: (jobId: string) => Promise<{ blob: Blob; filename: string }>;
}
