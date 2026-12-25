import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CURRENCY_RATES,
  LANGUAGES,
  type AgentId,
  type AuthResponse,
  type Currency,
  type ExchangeRatesResponse,
  type FavoritePlace,
  type Health,
  type Language,
  type RunMode,
  type Shot,
  type Stop,
  type TraceStep,
  type Trip,
  type TripRequest,
  type UserProfile,
} from '../../shared/types.ts';
import type { ToastItem } from './components/Toast.tsx';
import { del, get, patch, post, runTrip, setApiOffline, setApiToken } from './lib/api.ts';
import { localDate, shiftDate } from './lib/format.ts';
import { LANGUAGE_META, tFor, type Translations } from './lib/i18n.ts';
import { deleteTrip, loadTrips, saveAllTrips, saveTrip } from './lib/storage.ts';

export interface RunState {
  status: 'idle' | 'running' | 'done' | 'error';
  mode: RunMode;
  model: string | null;
  shot: Shot;
  steps: TraceStep[];
  current: { agent: AgentId; title: string; round: number } | null;
  error: string;
}
const idle: RunState = { status: 'idle', mode: 'demo', model: null, shot: 'few', steps: [], current: null, error: '' };

const DEFAULT_RATES: ExchangeRatesResponse = {
  base: 'EUR',
  rates: { ...CURRENCY_RATES },
  live: false,
  updatedAt: new Date().toISOString().slice(0, 10),
};

function readStr(key: string): string | null {
  try { return localStorage.getItem(`tourist-guide/${key}`); } catch { return null; }
}
function writeStr(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(`tourist-guide/${key}`);
    else localStorage.setItem(`tourist-guide/${key}`, value);
  } catch { /* ignore storage errors */ }
}

export type AuthModalMode = 'login' | 'register' | 'preferences' | null;

interface App {
  health: Health | null;
  offline: boolean;
  setOffline: (v: boolean) => void;
  inspector: boolean;
  setInspector: (v: boolean) => void;
  shot: Shot;
  setShot: (s: Shot) => void;
  language: Language;
  setLanguage: (l: Language) => void;
  t: Translations;
  rates: ExchangeRatesResponse;
  user: UserProfile | null;
  authModal: AuthModalMode;
  setAuthModal: (m: AuthModalMode) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => void;
  updatePreferences: (prefs: { name?: string; preferredCurrency?: Currency; preferredLanguage?: Language }) => Promise<void>;
  form: TripRequest;
  setForm: (f: TripRequest) => void;
  run: RunState;
  start: (override?: TripRequest) => Promise<void>;
  cancel: () => void;
  trip: Trip | null;
  openTrip: (t: Trip | null) => void;
  changeTrip: (t: Trip) => void;
  removeTrip: (id: string) => void;
  trips: Trip[];
  favorites: FavoritePlace[];
  toggleFavorite: (stop: Stop, city: string) => Promise<void>;
  refreshTrips: () => void;
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: number) => void;
}
const Context = createContext<App | null>(null);
export const useApp = () => useContext(Context)!;

const DEMO_PACE_MS = 280;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function AppProvider({ children }: { children: ReactNode }) {
  const [health, setHealth] = useState<Health | null>(null);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [disconnected, setDisconnected] = useState(!navigator.onLine);
  const [inspector, setInspector] = useState(false);
  const [shot, setShot] = useState<Shot>('few');
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = readStr('lang');
    return LANGUAGES.includes(saved as Language) ? (saved as Language) : 'en';
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(0);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'ok') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => setToasts((prev) => prev.filter((item) => item.id !== id)), 3200);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = LANGUAGE_META[language].rtl ? 'rtl' : 'ltr';
  }, [language]);
  const [rates, setRates] = useState<ExchangeRatesResponse>(DEFAULT_RATES);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authModal, setAuthModal] = useState<AuthModalMode>(null);
  const [form, setForm] = useState<TripRequest>(() => ({
    city: 'Istanbul',
    startDate: shiftDate(localDate(new Date()), 1),
    days: 2,
    budget: 80,
    currency: 'EUR',
    interests: ['history', 'views'],
    pace: 'normal',
    note: '',
  }));
  const [run, setRun] = useState<RunState>(idle);
  const [trips, setTrips] = useState<Trip[]>(loadTrips);
  const [favorites, setFavorites] = useState<FavoritePlace[]>([]);
  const [trip, setTrip] = useState<Trip | null>(null);
  const stop = useRef<AbortController | null>(null);
  const offline = switchedOff || disconnected;

  const checkHealth = useCallback(() => {
    get<Health>('/health').then((r) => setHealth(r.data)).catch(() => setHealth(null));
  }, []);

  const syncTrips = useCallback(() => {
    get<Trip[]>('/trips')
      .then((r) => { setTrips(saveAllTrips(r.data)); })
      .catch(() => {});
  }, []);

  const syncFavorites = useCallback(() => {
    get<FavoritePlace[]>('/favorites')
      .then((r) => setFavorites(r.data))
      .catch(() => {});
  }, []);

  const syncRates = useCallback(() => {
    get<ExchangeRatesResponse>('/rates')
      .then((r) => setRates(r.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const savedToken = readStr('token');
    if (savedToken) {
      setApiToken(savedToken);
      get<{ user: UserProfile }>('/auth/me')
        .then((r) => {
          setUser(r.data.user);
          setLanguageState(r.data.user.preferredLanguage);
          setForm((prev) => ({ ...prev, currency: r.data.user.preferredCurrency }));
        })
        .catch(() => {
          setApiToken(null);
          writeStr('token', null);
        })
        .finally(() => {
          syncTrips();
          syncFavorites();
        });
    } else {
      syncTrips();
      syncFavorites();
    }
    const update = () => setDisconnected(!navigator.onLine);
    addEventListener('online', update);
    addEventListener('offline', update);
    checkHealth();
    syncRates();
    void get('/landmarks').catch(() => {});
    return () => { removeEventListener('online', update); removeEventListener('offline', update); };
  }, [checkHealth, syncTrips, syncFavorites, syncRates]);

  const applyAuth = useCallback((res: AuthResponse) => {
    setApiToken(res.token);
    writeStr('token', res.token);
    setUser(res.user);
    setLanguageState(res.user.preferredLanguage);
    writeStr('lang', res.user.preferredLanguage);
    setForm((prev) => ({ ...prev, currency: res.user.preferredCurrency }));
    setAuthModal(null);
    notify(`Signed in as ${res.user.name}`);
    syncTrips();
    syncFavorites();
  }, [syncTrips, syncFavorites, notify]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await post<AuthResponse>('/auth/login', { email, password });
    applyAuth(res);
  }, [applyAuth]);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await post<AuthResponse>('/auth/register', { name, email, password, preferredCurrency: form.currency ?? 'EUR', preferredLanguage: language });
    applyAuth(res);
  }, [applyAuth, form.currency, language]);

  const loginDemo = useCallback(async () => {
    const res = await post<AuthResponse>('/auth/demo', {});
    applyAuth(res);
  }, [applyAuth]);

  const logout = useCallback(() => {
    setApiToken(null);
    writeStr('token', null);
    setUser(null);
    notify('Signed out', 'info');
    syncTrips();
    syncFavorites();
  }, [syncTrips, syncFavorites, notify]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    writeStr('lang', next);
    if (user && !offline) {
      void patch<{ user: UserProfile }>('/auth/preferences', { preferredLanguage: next })
        .then((r) => setUser(r.user))
        .catch(() => {});
    }
  }, [user, offline]);

  const updatePreferences = useCallback(async (prefs: { name?: string; preferredCurrency?: Currency; preferredLanguage?: Language }) => {
    const res = await patch<{ user: UserProfile }>('/auth/preferences', prefs);
    setUser(res.user);
    if (prefs.preferredLanguage) {
      setLanguageState(prefs.preferredLanguage);
      writeStr('lang', prefs.preferredLanguage);
    }
    if (prefs.preferredCurrency) {
      setForm((prev) => ({ ...prev, currency: prefs.preferredCurrency }));
    }
    setAuthModal(null);
    notify('Preferences saved');
  }, [notify]);

  const setOffline = useCallback((v: boolean) => { setApiOffline(v); setSwitchedOff(v); }, []);
  const cancel = useCallback(() => { stop.current?.abort(); setRun(idle); }, []);

  const persistTrip = useCallback((next: Trip, announce = false) => {
    setTrips(saveTrip(next));
    void post<Trip>('/trips', next).then(() => {
      if (announce) notify(`Saved ${next.cityLabel || next.request.city} trip to SQLite`);
      syncTrips();
    }).catch(() => {});
  }, [syncTrips, notify]);

  const start = useCallback(async (override?: TripRequest) => {
    const activeForm = override ?? form;
    if (override) setForm(override);
    stop.current?.abort();
    const control = new AbortController();
    stop.current = control;
    setTrip(null);
    setRun({ ...idle, status: 'running', shot });
    try {
      let mode: RunMode = 'demo';
      let finished = false;
      for await (const e of runTrip(activeForm, shot, control.signal)) {
        if (e.type === 'step' && mode === 'demo') await wait(DEMO_PACE_MS);
        if (control.signal.aborted) return;
        if (e.type === 'start') { mode = e.mode; setRun((r) => ({ ...r, mode: e.mode, model: e.model })); }
        if (e.type === 'step-start') setRun((r) => ({ ...r, current: e }));
        if (e.type === 'step') setRun((r) => ({ ...r, current: null, steps: [...r.steps, e.step] }));
        if (e.type === 'error') throw new Error(e.message);
        if (e.type === 'done') {
          finished = true;
          setTrip(e.trip);
          persistTrip(e.trip, true);
          setRun((r) => ({ ...r, status: 'done', current: null, mode: e.trip.mode }));
        }
      }
      if (!finished) throw new Error('The connection stopped before the plan was finished. Try again.');
    } catch (e) {
      if (!control.signal.aborted) setRun((r) => ({ ...r, status: 'error', current: null, error: (e as Error).message }));
    }
    checkHealth();
  }, [form, shot, checkHealth, persistTrip]);

  const toggleFavorite = useCallback(async (s: Stop, city: string) => {
    const exists = favorites.some((f) => f.placeId === s.placeId);
    if (exists) {
      setFavorites((prev) => prev.filter((f) => f.placeId !== s.placeId));
      await del(`/favorites/${encodeURIComponent(s.placeId)}`).catch(() => {});
      notify(`Removed ${s.name} from favorites`, 'info');
    } else {
      const saved = await post<FavoritePlace>('/favorites', {
        placeId: s.placeId,
        city,
        name: s.name,
        category: s.category ?? s.interests[0] ?? null,
        photoUrl: s.photoUrl ?? null,
        lat: s.lat,
        lng: s.lng,
      });
      setFavorites((prev) => [saved, ...prev.filter((f) => f.placeId !== saved.placeId)]);
      notify(`Saved ${s.name} to favorites`);
    }
  }, [favorites, notify]);

  const t = useMemo(() => tFor(language), [language]);

  const value = useMemo<App>(() => ({
    health, offline, setOffline, inspector, setInspector, shot, setShot,
    language, setLanguage, t, rates, user, authModal, setAuthModal,
    login, register, loginDemo, logout, updatePreferences,
    form, setForm, run, start, cancel, trip, trips, favorites, toggleFavorite,
    refreshTrips: syncTrips, toasts, notify, dismissToast,
    openTrip: (next) => { stop.current?.abort(); setTrip(next); setRun(idle); if (next) setForm(next.request); },
    changeTrip: (next) => { setTrip(next); persistTrip(next); },
    removeTrip: (id) => {
      setTrips(deleteTrip(id));
      setTrip((cur) => (cur?.id === id ? null : cur));
      void del(`/trips/${encodeURIComponent(id)}`).then(() => notify('Trip deleted', 'info')).catch(() => {});
    },
  }), [
    health, offline, setOffline, inspector, shot, language, setLanguage, t, rates, user, authModal,
    login, register, loginDemo, logout, updatePreferences, form, run, start, cancel, trip, trips,
    favorites, toggleFavorite, syncTrips, persistTrip, toasts, notify, dismissToast,
  ]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
