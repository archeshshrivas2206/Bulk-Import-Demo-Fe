import type {
  ApiSettings,
  BulkImportApi,
  CancelJobResponse,
  CommitJobResponse,
  GetJobRowsRequest,
  GetJobRowsResponse,
  ImportModule,
  JobListItem,
  JobStatusResponse,
  UploadFileResponse,
} from '../types/import';
import { buildEndpointUrl, ENDPOINTS, JOB_BASE_PATH, parseCustomHeaders } from './config';

function extractFilename(contentDisposition: string | null, fallback: string): string {
  if (!contentDisposition) return fallback;
  const match = /filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i.exec(contentDisposition);
  return match?.[1] ? decodeURIComponent(match[1]) : fallback;
}

async function parseErrorMessage(res: Response): Promise<string> {
  const fallback = `Request failed (${res.status} ${res.statusText})`;
  try {
    const text = await res.text();
    if (!text) return fallback;
    try {
      const json = JSON.parse(text) as Record<string, unknown>;
      const detail = json.detail ?? json.message ?? json.error ?? json.commitBlockedReason;
      if (typeof detail === 'string' && detail.trim()) return detail;
      return text;
    } catch {
      return text;
    }
  } catch {
    return fallback;
  }
}

export function createLiveBulkImportApi(settings: ApiSettings): BulkImportApi {
  const getHeaders = (isJson = true): Record<string, string> => {
    const custom = parseCustomHeaders(settings.customHeadersJson);
    return isJson
      ? { 'Content-Type': 'application/json', ...custom }
      : { ...custom };
  };

  // Builds a URL for static (non-job-scoped) endpoints.
  const staticUrl = (
    endpointPath: string,
    query?: Record<string, string | undefined>,
  ): string => buildEndpointUrl(settings, endpointPath, query);

  // Builds a URL for job-scoped endpoints: /api/importJob/{jobId}/{action}/
  const jobUrl = (jobId: string, action: string): string => {
    const base = settings.baseUrl.replace(/\/+$/, '');
    const prefix = settings.apiPrefix
      ? '/' + settings.apiPrefix.replace(/^\/+|\/+$/g, '')
      : '';
    return `${base}${prefix}${JOB_BASE_PATH}${jobId}/${action}`;
  };

  const requestJson = async <T>(
    url: string,
    options: RequestInit & { isJson?: boolean } = {},
  ): Promise<T> => {
    const { isJson = true, ...fetchOpts } = options;
    const res = await fetch(url, {
      credentials: 'include',
      ...fetchOpts,
      headers: {
        ...getHeaders(isJson),
        ...(fetchOpts.headers as Record<string, string> | undefined),
      },
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res));
    }
    const payload = await res.json();
    // Support both raw arrays/objects and { data: ... } DRF envelopes.
    if (
      payload &&
      typeof payload === 'object' &&
      !Array.isArray(payload) &&
      'data' in payload &&
      Object.keys(payload).length <= 3 &&
      ('success' in payload || 'status' in payload || 'message' in payload)
    ) {
      return (payload as { data: T }).data;
    }
    return payload as T;
  };

  const requestBlob = async (
    url: string,
    fallbackFilename: string,
  ): Promise<{ blob: Blob; filename: string }> => {
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: getHeaders(false),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res));
    }
    const blob = await res.blob();
    const filename = extractFilename(res.headers.get('Content-Disposition'), fallbackFilename);
    return { blob, filename };
  };

  return {
    // GET /api/importModule/getImportModule/
    async getImportModules() {
      const result = await requestJson<ImportModule[] | { modules: ImportModule[] }>(
        staticUrl(ENDPOINTS.getImportModules),
        { method: 'GET', isJson: false },
      );
      return Array.isArray(result) ? result : result.modules ?? [];
    },

    // GET /api/downloadTemplate/getDownloadTemplate/?moduleCode=CUSTOMER
    async downloadTemplate(moduleCode: string) {
      return requestBlob(
        staticUrl(ENDPOINTS.downloadTemplate, { moduleCode }),
        `${moduleCode.toLowerCase()}_import_template.xlsx`,
      );
    },

    // POST /api/importUpload/uploadFile/  (multipart FormData)
    async uploadFile({ moduleCode, file, supersedesJobId }) {
      const form = new FormData();
      form.append('file', file);
      form.append('moduleCode', moduleCode);
      if (supersedesJobId) {
        form.append('supersedesJobId', supersedesJobId);
      }
      return requestJson<UploadFileResponse>(
        staticUrl(ENDPOINTS.uploadFile),
        { method: 'POST', body: form, isJson: false },
      );
    },

    // GET /api/importJob/{jobId}/jobStatus/
    async getJobStatus({ jobId }) {
      return requestJson<JobStatusResponse>(
        jobUrl(jobId, ENDPOINTS.jobStatus),
        { method: 'GET', isJson: false },
      );
    },

    // GET /api/importJob/{jobId}/jobRows/?page_size=20&page=1
    async getJobRows({ jobId, page = 1, pageSize = 20, status }: GetJobRowsRequest) {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('page_size', String(pageSize));
      if (status && status !== 'ALL') params.set('status', status);
      return requestJson<GetJobRowsResponse>(
        `${jobUrl(jobId, ENDPOINTS.jobRows)}?${params.toString()}`,
        { method: 'GET', isJson: false },
      );
    },

    // POST /api/importJob/{jobId}/commitJob/
    async commitJob({ jobId, skipInvalidRows }) {
      return requestJson<CommitJobResponse>(
        jobUrl(jobId, ENDPOINTS.commitJob),
        {
          method: 'POST',
          body: JSON.stringify({ skipInvalidRows }),
        },
      );
    },

    // POST /api/importJob/{jobId}/cancelJob/
    async cancelJob({ jobId }) {
      return requestJson<CancelJobResponse>(
        jobUrl(jobId, ENDPOINTS.cancelJob),
        { method: 'POST', body: JSON.stringify({}) },
      );
    },

    // GET /api/importJob/getJobList/   (not confirmed — adjust if your URL differs)
    async getJobList(params) {
      const result = await requestJson<JobListItem[] | { jobs: JobListItem[] }>(
        staticUrl(ENDPOINTS.getJobList),
        { method: 'GET', isJson: false, ...(params ? { body: JSON.stringify(params) } : {}) },
      );
      return Array.isArray(result) ? result : result.jobs ?? [];
    },

    // GET /api/importJob/{jobId}/downloadErrorReport/
    async downloadErrorReport(jobId: string) {
      return requestBlob(
        jobUrl(jobId, ENDPOINTS.downloadErrorReport),
        `import_errors_${jobId.slice(0, 8)}.xlsx`,
      );
    },
  };
}
