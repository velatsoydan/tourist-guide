import type { RunEvent, Shot, TripRequest } from '../../../shared/types.ts';
import { loadCached, saveCached } from './storage.ts';

let offline = false;
let authToken: string | null = null;

export const setApiOffline = (v: boolean) => { offline = v; };
export const setApiToken = (t: string | null) => { authToken = t; };
export const isOffline = () => offline || !navigator.onLine;

const authHeaders = (): Record<string, string> => (authToken ? { authorization: `Bearer ${authToken}` } : {});
const NO_SERVER = 'The server cannot be reached. Saved trips still work.';

async function read<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? (res.status >= 500 ? NO_SERVER : 'Something went wrong. Try again.'));
  return data as T;
}

export async function get<T>(path: string): Promise<{ data: T; saved: boolean }> {
  if (!isOffline()) {
    try {
      const data = await read<T>(await fetch(`/api${path}`, { headers: authHeaders() }));
      saveCached(path, data);
      return { data, saved: false };
    } catch (e) {
      const old = loadCached<T>(path);
      if (old) return { data: old, saved: true };
      throw e instanceof TypeError ? new Error(NO_SERVER) : e;
    }
  }
  const old = loadCached<T>(path);
  if (old) return { data: old, saved: true };
  throw new Error('This was not saved on your device yet. Go online and open it once.');
}

async function send<T>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  if (isOffline()) throw new Error('This needs a connection. Turn offline mode off first.');
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...authHeaders() },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(NO_SERVER);
  }
  return read<T>(res);
}

export const post = <T,>(path: string, body: unknown) => send<T>('POST', path, body);
export const put = <T,>(path: string, body: unknown) => send<T>('PUT', path, body);
export const patch = <T,>(path: string, body: unknown) => send<T>('PATCH', path, body);
export const del = <T,>(path: string) => send<T>('DELETE', path);

export async function* runTrip(request: TripRequest, shot: Shot, signal: AbortSignal): AsyncGenerator<RunEvent> {
  if (isOffline()) throw new Error('A new plan needs a connection. Your saved trips are still here.');
  let res: Response;
  try {
    res = await fetch('/api/trips/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ request, shot }),
      signal,
    });
  } catch (e) {
    throw signal.aborted ? e : new Error(NO_SERVER);
  }
  if (!res.ok || !res.body) { await read(res); return; }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (rest + value).split('\n');
    rest = lines.pop()!;
    for (const line of lines) if (line) yield JSON.parse(line) as RunEvent;
  }
}
