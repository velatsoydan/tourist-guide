import { CURRENCY_SYMBOLS, type Currency, type Interest } from '../../../shared/types.ts';

export const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const niceDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const localDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const shiftDate = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const EUR_TO_TRY = 38;
export const money = (n: number, currency: Currency = 'EUR') => (n ? `${CURRENCY_SYMBOLS[currency]}${n.toLocaleString('en')}` : 'Free');
export const euro = (n: number) => money(n, 'EUR');
export const euroTry = (n: number) => (n ? `€${n} (~${(n * EUR_TO_TRY).toLocaleString('en')} TRY)` : 'Free');
export const cityTitle = (raw: string) => raw.trim() || 'Destination';
export const duration = (ms: number) => (ms < 1 ? 'under 1 ms' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
export const INTEREST_NAMES: Record<Interest, string> = { history: 'History', art: 'Art', food: 'Food', nature: 'Nature', shopping: 'Shopping', views: 'Views' };
export const DAY_COLORS = ['#20419a', '#0b7a7a', '#b92f27', '#7a4a9e', '#8a5a00'];
export const listText = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
