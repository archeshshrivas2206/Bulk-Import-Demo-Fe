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
import { buildEndpointUrl, ENDPOINTS, parseCustomHeaders } from './config';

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

  const requestJson = async <T>(
    endpointPath: string,
    options: RequestInit & { query?: Record<string, string | undefined>; isJson?: boolean } = {},
  ): Promise<T> => {
    const { query, isJson = true, ...fetchOpts } = options;
    const url = buildEndpointUrl(settings, endpointPath, query);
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
    // Support both raw responses and standard { data: ... } DRF envelopes.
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
    endpointPath: string,
    query: Record<string, string | undefined>,
    fallbackFilename: string,
  ): Promise<{ blob: Blob; filename: string }> => {
    const url = buildEndpointUrl(settings, endpointPath, query);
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
    async getImportModules() {
      const result = await requestJson<ImportModule[] | { modules: ImportModule[] }>(
        ENDPOINTS.getImportModules,
        { method: 'GET', isJson: false },
      );
      return Array.isArray(result) ? result : result.modules ?? [];
    },

    async downloadTemplate(moduleCode: string) {
      return requestBlob(
        ENDPOINTS.downloadTemplate,
        { moduleCode },
        `${moduleCode.toLowerCase()}_import_template.xlsx`,
      );
    },

    async uploadFile({ moduleCode, file, supersedesJobId }) {
      const form = new FormData();
      form.append('file', file);
      form.append('moduleCode', moduleCode);
      if (supersedesJobId) {
        form.append('supersedesJobId', supersedesJobId);
      }
      return requestJson<UploadFileResponse>(ENDPOINTS.uploadFile, {
        method: 'POST',
        body: form,
        isJson: false,
      });
    },

    async getJobStatus({ jobId, skipInvalidRows }) {
      return requestJson<JobStatusResponse>(ENDPOINTS.getJobStatus, {
        method: 'POST',
        body: JSON.stringify({ jobId, skipInvalidRows }),
      });
    },

    async getJobRows({ jobId, page = 1, pageSize = 20, status }: GetJobRowsRequest) {
      return requestJson<GetJobRowsResponse>(ENDPOINTS.getJobRows, {
        method: 'POST',
        body: JSON.stringify({
          jobId,
          page,
          pageSize,
          ...(status && status !== 'ALL' ? { status } : {}),
        }),
      });
    },

    async commitJob({ jobId, skipInvalidRows }) {
      return requestJson<CommitJobResponse>(ENDPOINTS.commitJob, {
        method: 'POST',
        body: JSON.stringify({ jobId, skipInvalidRows }),
      });
    },

    async cancelJob({ jobId }) {
      return requestJson<CancelJobResponse>(ENDPOINTS.cancelJob, {
        method: 'POST',
        body: JSON.stringify({ jobId }),
      });
    },

    async getJobList(params) {
      const result = await requestJson<JobListItem[] | { jobs: JobListItem[] }>(
        ENDPOINTS.getJobList,
        {
          method: 'POST',
          body: JSON.stringify(params ?? {}),
        },
      );
      return Array.isArray(result) ? result : result.jobs ?? [];
    },

    async downloadErrorReport(jobId: string) {
      return requestBlob(
        ENDPOINTS.downloadErrorReport,
        { jobId },
        `import_errors_${jobId.slice(0, 8)}.xlsx`,
      );
    },
  };
}
