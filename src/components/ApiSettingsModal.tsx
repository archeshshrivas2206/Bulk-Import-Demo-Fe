import { useState } from 'react';
import { ChevronDown, ChevronRight, Clipboard, X } from 'lucide-react';
import type { ApiSettings } from '../types/import';
import { ENDPOINTS, parseCustomHeaders } from '../api/config';

// Quick-fill presets for the custom headers field
const HEADER_PRESETS: Array<{ label: string; description: string; headers: Record<string, string> }> = [
  {
    label: 'Session Auth (ic-tenant-be)',
    description: 'Standard session headers used by the tenant backend',
    headers: {
      'Session-Id': '<your-session-id>',
      'Email-Address': '<user@example.com>',
      'Ip': '127.0.0.1',
      'X-Session-Key': '<session-key>',
      'X-Platform': 'WEB',
      'X-API-TOKEN': '<api-token>',
      'User-Agent': 'BulkImportDemo/1.0',
    },
  },
  {
    label: 'Bearer Token Only',
    description: 'Simple Bearer token for DRF TokenAuthentication',
    headers: { 'Authorization': 'Bearer <your-token-here>' },
  },
  {
    label: 'DRF Session Cookie',
    description: 'No extra headers needed — credentials:include handles the cookie',
    headers: {},
  },
];

interface ApiSettingsModalProps {
  settings: ApiSettings;
  onSave: (next: ApiSettings) => void;
  onClose: () => void;
}

export function ApiSettingsModal({ settings, onSave, onClose }: ApiSettingsModalProps) {
  const [draft, setDraft] = useState<ApiSettings>(settings);
  const [headerError, setHeaderError] = useState<string | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [copiedPreset, setCopiedPreset] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      parseCustomHeaders(draft.customHeadersJson);
      setHeaderError(null);
      onSave(draft);
      onClose();
    } catch (err) {
      setHeaderError(err instanceof Error ? err.message : 'Invalid JSON');
    }
  };

  const applyPreset = (preset: typeof HEADER_PRESETS[number]) => {
    setDraft({ ...draft, customHeadersJson: JSON.stringify(preset.headers, null, 2) });
    setHeaderError(null);
    setCopiedPreset(preset.label);
    setTimeout(() => setCopiedPreset(null), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">API Connection Settings</h2>
            <p className="text-xs text-slate-500">
              Switch between standalone Demo Mock mode and your Django backend.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Mode</label>
            <div className="grid grid-cols-2 gap-2">
              {(['mock', 'live'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDraft({ ...draft, mode })}
                  className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
                    draft.mode === mode
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-medium">
                    {mode === 'mock' ? 'Demo Mock Mode' : 'Live Django API'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {mode === 'mock'
                      ? 'In-memory simulation for testing'
                      : 'Calls your real backend endpoints'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Backend Base URL
              </label>
              <input
                type="text"
                value={draft.baseUrl}
                onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                placeholder="http://localhost:8000"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                API Prefix
              </label>
              <input
                type="text"
                value={draft.apiPrefix}
                onChange={(e) => setDraft({ ...draft, apiPrefix: e.target.value })}
                placeholder="/api/import"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">
                Custom Request Headers (JSON)
              </label>
              <button
                type="button"
                onClick={() => setPresetsOpen(!presetsOpen)}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
              >
                {presetsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                Auth presets
              </button>
            </div>

            {presetsOpen && (
              <div className="mb-2 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-[11px] text-slate-500">
                  Click a preset to populate the headers field. Replace placeholder values before saving.
                </p>
                {HEADER_PRESETS.map((preset) => (
                  <div
                    key={preset.label}
                    className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-800">{preset.label}</div>
                      <div className="text-[11px] text-slate-500">{preset.description}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                    >
                      <Clipboard className="h-3 w-3" />
                      {copiedPreset === preset.label ? 'Applied!' : 'Use'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              rows={4}
              value={draft.customHeadersJson}
              onChange={(e) => setDraft({ ...draft, customHeadersJson: e.target.value })}
              placeholder='{"Authorization": "Bearer ...", "Session-Id": "..."}'
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            {headerError && <p className="mt-1 text-xs text-rose-600">{headerError}</p>}
            <p className="mt-1 text-[11px] text-slate-400">
              These headers are sent with every request. Use <code className="rounded bg-slate-100 px-1">credentials: include</code> for session-cookie auth (no headers needed).
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="mb-1.5 text-xs font-medium text-slate-700">
              Expected Endpoint Paths
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[11px] text-slate-600">
              {Object.entries(ENDPOINTS).map(([name, path]) => (
                <div key={name} className="truncate">
                  <span className="text-slate-400">{name}:</span> {path}
                </div>
              ))}
            </div>
            <div className="mt-2.5 border-t border-slate-200 pt-2.5 text-[11px] text-slate-500">
              <span className="font-medium text-slate-600">CORS note:</span> ensure your Django backend has{' '}
              <code className="rounded bg-slate-100 px-1 font-mono">CORS_ALLOWED_ORIGINS</code> set to include this origin, and{' '}
              <code className="rounded bg-slate-100 px-1 font-mono">CORS_ALLOW_CREDENTIALS = True</code> if using session cookies.
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
