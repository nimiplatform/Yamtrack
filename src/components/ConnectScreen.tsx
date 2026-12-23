import { useState } from 'react';
import { CheckCircle2, Film, KeyRound, Loader2, Server, ShieldCheck } from 'lucide-react';
import type {
  YamtrackAuthScheme,
  YamtrackConnectionInfo,
  YamtrackHostBridge,
  YamtrackReconnectHint,
  YamtrackTestConnectionResult,
} from '@/core/yamtrack-types';

interface ConnectScreenProps {
  readonly host: YamtrackHostBridge | undefined;
  readonly reconnectHint: YamtrackReconnectHint | null;
  readonly onConnected: (conn: YamtrackConnectionInfo) => void;
}

export function ConnectScreen({ host, reconnectHint, onConnected }: ConnectScreenProps) {
  const [serverUrl, setServerUrl] = useState(reconnectHint?.serverUrl ?? '');
  const [authScheme, setAuthScheme] = useState<YamtrackAuthScheme>(
    reconnectHint?.authScheme ?? 'api-key',
  );
  const [apiKey, setApiKey] = useState('');
  const [testing, setTesting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<YamtrackTestConnectionResult | null>(null);

  const canSubmit = Boolean(host && serverUrl.trim() && apiKey.trim() && !testing && !connecting);

  const handleTest = async () => {
    if (!host) return;
    setError(null);
    setTestResult(null);
    setTesting(true);
    try {
      const result = await host.testConnection({
        serverUrl: serverUrl.trim(),
        apiKey: apiKey.trim(),
        authScheme,
      });
      setTestResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Yamtrack server.');
    } finally {
      setTesting(false);
    }
  };

  const handleConnect = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!host || !canSubmit) return;
    setError(null);
    setConnecting(true);
    try {
      const conn = await host.connect({
        serverUrl: serverUrl.trim(),
        apiKey: apiKey.trim(),
        authScheme,
      });
      setApiKey('');
      onConnected(conn);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to Yamtrack server.');
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1a1d20] text-gray-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl rounded-2xl border border-gray-700/80 bg-[#212529] p-7 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow">
            <Film className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white">Connect to Yamtrack Server</h1>
            <p className="text-sm text-gray-400">
              Native Nimi Companion for Self-Hosted Yamtrack (OpenAPI /api/v1/*)
            </p>
          </div>
        </div>

        {reconnectHint ? (
          <div className="mb-5 rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-200">
            <p className="font-medium">Re-enter your Yamtrack API token to reconnect</p>
            <p className="mt-1 text-xs text-amber-300/90">
              Previous server <span className="font-mono">{reconnectHint.serverUrl}</span> requires
              token re-entry ({reconnectHint.reason}).
            </p>
          </div>
        ) : null}

        {!host ? (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            Desktop host bridge (<span className="font-mono">yamtrackNimiHost</span>) is unavailable.
            Launch Yamtrack Companion via Nimi Desktop.
          </div>
        ) : null}

        <form onSubmit={handleConnect} className="space-y-4">
          <div>
            <label htmlFor="yamtrack-server-url" className="block text-sm font-medium text-gray-200">
              Yamtrack Server URL
            </label>
            <div className="relative mt-1.5">
              <Server className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="yamtrack-server-url"
                type="url"
                required
                placeholder="http://127.0.0.1:8000 or https://yamtrack.example.com"
                value={serverUrl}
                onChange={(e) => {
                  setServerUrl(e.target.value);
                  setTestResult(null);
                }}
                className="w-full rounded-xl border border-gray-600 bg-[#1a1d20] py-2.5 pl-9 pr-3 text-sm text-gray-100 placeholder:text-gray-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-gray-200">Authentication Header</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-xl bg-[#1a1d20] p-1">
              <button
                type="button"
                onClick={() => setAuthScheme('api-key')}
                className={`rounded-lg py-1.5 text-xs font-medium ${
                  authScheme === 'api-key' ? 'bg-indigo-600 text-white' : 'text-gray-400'
                }`}
              >
                X-API-Key Header
              </button>
              <button
                type="button"
                onClick={() => setAuthScheme('bearer')}
                className={`rounded-lg py-1.5 text-xs font-medium ${
                  authScheme === 'bearer' ? 'bg-indigo-600 text-white' : 'text-gray-400'
                }`}
              >
                Bearer Token
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="yamtrack-api-key" className="block text-sm font-medium text-gray-200">
              API Key / Access Token
            </label>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="yamtrack-api-key"
                type="password"
                required
                autoComplete="off"
                placeholder="Paste your Yamtrack API key"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setTestResult(null);
                }}
                className="w-full rounded-xl border border-gray-600 bg-[#1a1d20] py-2.5 pl-9 pr-3 text-sm text-gray-100 placeholder:text-gray-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <p className="mt-1 text-xs text-gray-400">
              Generate an API key in your self-hosted Yamtrack account settings.
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-3.5 py-2.5 text-sm text-rose-200"
            >
              {error}
            </div>
          ) : null}

          {testResult ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2.5 text-sm text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="font-medium">
                  Verified {testResult.serverLabel} (v{testResult.serverVersion})
                </p>
                <p className="text-xs text-emerald-300/90">
                  {testResult.totalTracked} tracked media item(s) available &middot; TZ:{' '}
                  {testResult.timezone}
                </p>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleTest}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-600 bg-[#2a2f35] px-4 py-2.5 text-sm font-medium text-gray-100 hover:bg-[#343a40] disabled:opacity-50"
            >
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Test Connection
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Connect to Yamtrack
            </button>
          </div>
        </form>

        <div className="mt-6 flex items-start gap-2.5 rounded-xl bg-[#1a1d20] p-3.5 text-xs text-gray-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
          <p>
            Your API token is encrypted locally via Electron <span className="font-mono">safeStorage</span>{' '}
            and injected only inside the scoped main-process proxy. No placeholder or fake catalog
            entries are seeded when disconnected.
          </p>
        </div>
      </div>
    </div>
  );
}
