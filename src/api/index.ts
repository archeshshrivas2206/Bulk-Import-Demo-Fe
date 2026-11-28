import type { ApiSettings, BulkImportApi } from '../types/import';
import { createLiveBulkImportApi } from './client';
import { mockBulkImportApi } from './mockClient';

export function getBulkImportApi(settings: ApiSettings): BulkImportApi {
  return settings.mode === 'live'
    ? createLiveBulkImportApi(settings)
    : mockBulkImportApi;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
