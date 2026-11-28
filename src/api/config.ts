import type { ApiSettings } from '../types/import';

const STORAGE_KEY = 'bulk_import_api_settings_v2';  // bumped: clears stale apiPrefix=/api from v1

export const ENDPOINTS = {
  // Static paths — no job ID in URL
  getImportModules:    '/api/importModule/getImportModule/',
  downloadTemplate:    '/api/downloadTemplate/getDownloadTemplate/',
  uploadFile:          '/api/importUpload/uploadFile/',
  // Job-scoped paths — jobId is interpolated in client.ts, not here
  // Pattern: /api/importJob/{jobId}/{action}/
  jobStatus:           'jobStatus/',
  jobRows:             'jobRows/',
  commitJob:           'commitJob/',
  cancelJob:           'cancelJob/',
  getJobList:          '/api/importJob/getJobList/',   // confirm this URL exists on your backend
  downloadErrorReport: 'downloadErrorReport/',
} as const;

// Base for all job-scoped URLs: /api/importJob/{jobId}/
export const JOB_BASE_PATH = '/api/importJob/';

export const DEFAULT_API_SETTINGS: ApiSettings = {
  mode: (import.meta.env.VITE_DEFAULT_API_MODE === 'live' ? 'live' : 'mock'),
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000',
  apiPrefix: '',   // prefix is now baked into each path above — do not add /api here
  customHeadersJson: JSON.stringify({
    'Email-Address':       'archesh@gmail.com',
    'Session-Id':          'Rc8PnZrBvmoHkPAK68OU6ixn+e5pYXc4UGMkEO81mIHMYezdZYaW2s7lrRdKpqJ8zGHs3WWGltrO5a0XSqaifA==',
    'Business-Identifier': 'importtest7m5kPRFTua',
    'Ip':                  '127.0.0.1',
    'X-Platform':          'windows',
    'X-Session-Key':       'example@123',
    'X-API-TOKEN':         '',
  }, null, 2),
};

export function loadApiSettings(): ApiSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_API_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ApiSettings>;
    return {
      mode: parsed.mode === 'live' ? 'live' : 'mock',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : DEFAULT_API_SETTINGS.baseUrl,
      apiPrefix: typeof parsed.apiPrefix === 'string' ? parsed.apiPrefix : DEFAULT_API_SETTINGS.apiPrefix,
      customHeadersJson:
        typeof parsed.customHeadersJson === 'string'
          ? parsed.customHeadersJson
          : DEFAULT_API_SETTINGS.customHeadersJson,
    };
  } catch {
    return DEFAULT_API_SETTINGS;
  }
}

export function saveApiSettings(settings: ApiSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function buildEndpointUrl(
  settings: ApiSettings,
  endpointPath: string,
  query?: Record<string, string | undefined>,
): string {
  const base = settings.baseUrl.replace(/\/+$/, '');
  const prefix = settings.apiPrefix
    ? '/' + settings.apiPrefix.replace(/^\/+|\/+$/g, '')
    : '';
  const path = '/' + endpointPath.replace(/^\/+/, '');
  const url = `${base}${prefix}${path}`;

  if (!query) return url;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== '') params.set(k, v);
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

export function parseCustomHeaders(customHeadersJson: string): Record<string, string> {
  if (!customHeadersJson.trim()) return {};
  const parsed = JSON.parse(customHeadersJson);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Custom headers must be a JSON object');
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed)) {
    out[k] = String(v);
  }
  return out;
}
