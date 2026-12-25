export const INTERESTS = ['history', 'art', 'food', 'nature', 'shopping', 'views'] as const;
export type Interest = (typeof INTERESTS)[number];
export const CURRENCIES = ['EUR', 'TRY', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const LANGUAGES = ['en', 'tr', 'de', 'fr', 'es', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];
export const CURRENCY_RATES: Record<Currency, number> = { EUR: 1, TRY: 38, USD: 1.1 };
export const CURRENCY_SYMBOLS: Record<Currency, string> = { EUR: '€', TRY: '₺', USD: '$' };
export const convertFromEur = (eur: number, currency: Currency = 'EUR'): number => Math.round(eur * CURRENCY_RATES[currency]);

export const CITIES = { istanbul: 'Istanbul', izmir: 'Izmir' } as const;
export type City = string;
export const PACES = { relaxed: 3, normal: 4, busy: 6 } as const;
export type Pace = keyof typeof PACES;
export type Shot = 'zero' | 'few';
export type RunMode = 'live' | 'demo' | 'fallback';
export type PlacesSource = 'google' | 'osm-wiki' | 'curated';

export interface TripRequest {
  city: string;
  startDate: string;
  days: number;
  budget: number;
  currency?: Currency;
  interests: Interest[];
  pace: Pace;
  note: string;
}

export interface Constraints {
  maxWalkMinutes: number;
  dayStart: number;
  dayEnd: number;
  maxStops: number;
  mustInclude: string[];
  avoid: string[];
  notes: string[];
  conflicts: string[];
  missing: string[];
}

export interface Leg {
  mode: 'walk' | 'transit';
  minutes: number;
  km: number;
}

export interface Stop {
  placeId: string;
  name: string;
  arrive: number;
  leave: number;
  cost: number;
  leg: Leg | null;
  fact: string;
  lat: number;
  lng: number;
  open: number;
  close: number;
  interests: Interest[];
  photoUrl?: string | null;
  address?: string | null;
  rating?: number | null;
  category?: string | null;
  visited?: boolean;
}

export interface DayPlan {
  date: string;
  stops: Stop[];
}

export interface Violation {
  rule: 'budget' | 'closed-day' | 'opening-hours' | 'travel-time' | 'day-end' | 'duplicate' | 'unknown-place' | 'avoided' | 'too-many-stops';
  message: string;
  placeIds: string[];
}

export interface Trip {
  id: string;
  createdAt: string;
  request: TripRequest;
  cityLabel?: string;
  center?: { lat: number; lng: number };
  placesSource?: PlacesSource;
  constraints: Constraints;
  days: DayPlan[];
  totalCost: number;
  summary: string;
  notes: string[];
  mode: RunMode;
}

export type AgentId = 'analyzer' | 'planner' | 'optimizer' | 'reviewer' | 'code';

export interface TraceStep {
  id: number;
  agent: AgentId;
  title: string;
  round: number;
  mode: RunMode;
  status: 'ok' | 'problem';
  reason: string;
  ms: number;
  system?: string;
  messages?: { role: 'user' | 'assistant'; content: string }[];
  output?: unknown;
  errors?: string[];
  attempts?: number;
  tokens?: { input: number; output: number };
}

export type RunEvent =
  | { type: 'start'; mode: RunMode; model: string | null; shot: Shot }
  | { type: 'step-start'; agent: AgentId; title: string; round: number }
  | { type: 'step'; step: TraceStep }
  | { type: 'done'; trip: Trip }
  | { type: 'error'; message: string };

export interface Host {
  id: string;
  city: City;
  name: string;
  kind: 'host' | 'traveler';
  area: string;
  interests: Interest[];
  languages: string[];
  freeDays: number[];
  about: string;
  offer: string;
}

export interface HostMatch {
  host: Host;
  total: number;
  parts: { interests: number; language: number; availability: number };
  common: Interest[];
  sharedLanguages: string[];
  freeDates: string[];
}

export interface Hotspot {
  x: number;
  y: number;
  title: string;
  text: string;
}

export interface Landmark {
  id: string;
  placeId: string;
  city: City;
  name: string;
  period: string;
  story: string;
  etiquette: string;
  hotspots: Hotspot[];
  cost: number;
  open: number;
  close: number;
  closedDays: number[];
  photoUrl?: string | null;
}

export interface Health {
  mode: 'live' | 'demo';
  provider: string | null;
  model: string | null;
  liveRunsLeft: number;
  placesSource: 'google' | 'osm-wiki';
  translationSource: 'google' | 'local';
}

export interface StepLog {
  step: string;
  status: 'ok' | 'problem';
  ms: number;
  detail: string;
}

export interface LabRun {
  city: string;
  shot: Shot;
  mode: RunMode;
  system: string;
  user: string;
  live: boolean;
  raw: string | null;
  valid: boolean | null;
  errors: string[];
  output: unknown;
  steps: StepLog[];
  tokens: { input: number; output: number } | null;
  ms: number;
  estimatedPromptTokens: number;
}

export interface LabCase {
  id: string;
  note: string;
  expects: string;
}

export interface LabScore {
  caseId: string;
  shot: Shot;
  valid: boolean;
  correct: boolean;
  detail: string;
  tokens: number;
  ms: number;
}

export interface Benchmark {
  trips: number;
  unchecked: number;
  pipeline: number;
  everyDayPlanned: number;
  ms: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  preferredCurrency: Currency;
  preferredLanguage: Language;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface FavoritePlace {
  id: string;
  placeId: string;
  city: string;
  name: string;
  category: string | null;
  photoUrl: string | null;
  lat: number;
  lng: number;
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  category: 'essentials' | 'weather' | 'clothing' | 'tech' | 'custom';
  checked: boolean;
  reason?: string;
}

export type WeatherCondition = 'clear' | 'partly-cloudy' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export interface WeatherDay {
  date: string;
  tempMax: number;
  tempMin: number;
  precipProb: number;
  condition: WeatherCondition;
  code: number;
}

export interface WeatherResponse {
  source: 'open-meteo' | 'unavailable';
  daily: WeatherDay[];
}

export interface ExchangeRatesResponse {
  base: 'EUR';
  rates: Record<Currency, number>;
  live: boolean;
  updatedAt: string;
}

export interface ExploreDestination {
  city: string;
  country: string;
  tagline: string;
  suggestedDays: number;
  suggestedBudgetEur: number;
  photoUrl: string | null;
}

export interface DashboardSummary {
  stats: {
    savedTrips: number;
    citiesExplored: number;
    totalPlannedBudgetEur: number;
    agentRuns: number;
    favoritesCount: number;
  };
  recentTrips: Trip[];
  destinations: ExploreDestination[];
  heroPhotoUrl?: string | null;
  storyPhotoUrl?: string | null;
}

export interface TranslateResponse {
  translations: string[];
  source: 'google' | 'cache' | 'fallback';
  cachedCount: number;
  targetLang: Language;
}
