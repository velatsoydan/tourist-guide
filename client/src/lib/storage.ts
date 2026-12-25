import type { Trip } from '../../../shared/types.ts';

function read<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(`tourist-guide/${key}`); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(`tourist-guide/${key}`, JSON.stringify(value)); } catch { /* private mode or full storage: the page still works */ }
}

export const loadTrips = () => read<Trip[]>('trips', []);
export const saveAllTrips = (all: Trip[]) => { const list = all.slice(0, 50); write('trips', list); return list; };
export const saveTrip = (trip: Trip) => saveAllTrips([trip, ...loadTrips().filter((t) => t.id !== trip.id)]);
export const deleteTrip = (id: string) => saveAllTrips(loadTrips().filter((t) => t.id !== id));

export interface HostActions { requests: Record<string, string>; blocked: string[] }
export const loadHostActions = () => read<HostActions>('hosts', { requests: {}, blocked: [] });
export const saveHostActions = (a: HostActions) => write('hosts', a);

export const loadCached = <T,>(path: string) => read<T | null>(`cache${path}`, null);
export const saveCached = (path: string, value: unknown) => write(`cache${path}`, value);
