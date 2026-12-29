import { useCallback, useEffect, useState } from 'react';

export class ApiError extends Error {
  constructor(message: string, readonly params: Record<string, string | number> = {}) { super(message); }
}

/** The public demo keeps its database in the browser. The server build talks to the Worker and asks for a password. */
export const DEMO = import.meta.env.MODE !== 'server';
const local = DEMO ? import('./browser-db').then((m) => m.openBrowserDb()) : null;

let signedOut = () => {};
export const onSignedOut = (f: () => void) => { signedOut = f; };

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let status: number, data: { error?: string; params?: Record<string, string | number> };
  if (local) {
    const r = (await local)(method, path, body);
    [status, data] = [r.status, r.body as typeof data];
  } else {
    try {
      const r = await fetch('/api' + path, {
        method, headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20_000), body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
      });
      [status, data] = [r.status, await r.json()];
    } catch { throw new ApiError('No connection. Try again.'); }
  }
  if (status === 401) signedOut();
  if (status !== 200) throw new ApiError(data.error ?? 'Something went wrong. Try again.', data.params);
  return data as T;
}

const listeners = new Set<() => void>();
export async function change<T = { ok: true }>(method: 'POST' | 'DELETE', path: string, body: unknown = {}): Promise<T> {
  const r = await api<T>(method, path, body);
  listeners.forEach((f) => f()); // every open view reads again
  return r;
}

/** Loads a path and keeps it fresh after any change. Old data stays on screen while new data loads. */
export function useData<T>(path: string | null) {
  const [state, set] = useState<{ path: string | null; data?: T; error?: ApiError }>({ path: null });
  const [version, bump] = useState(0);
  const again = useCallback(() => bump((v) => v + 1), []);
  useEffect(() => { listeners.add(again); return () => { listeners.delete(again); }; }, [again]);
  useEffect(() => {
    if (!path) return;
    let live = true; // an answer to an old question is ignored
    api<T>('GET', path).then((data) => { if (live) set({ path, data }); }, (error: ApiError) => { if (live) set({ path, error }); });
    return () => { live = false; };
  }, [path, version]);
  return { last: state.data, error: state.path === path ? state.error : undefined, again };
}

/** Runs one action at a time: a second click while the first is still working does nothing. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof ApiError ? e : new ApiError('Something went wrong. Try again.')); } finally { setBusy(false); }
  };
  return { busy, error, run };
}
