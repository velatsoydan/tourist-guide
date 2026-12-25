import {
  ArrowDown,
  ArrowUp,
  Bus,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Code,
  Copy,
  Download,
  ExternalLink,
  Footprints,
  Heart,
  Languages,
  Printer,
  Replace,
  Snowflake,
  Sun,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CURRENCIES,
  CURRENCY_RATES,
  type Currency,
  type DayPlan,
  type HostMatch,
  type Interest,
  type PlacesSource,
  type Stop,
  type TranslateResponse,
  type Violation,
  type WeatherCondition,
  type WeatherDay,
  type WeatherResponse,
} from '../../../shared/types.ts';
import { get, post } from '../lib/api.ts';
import { download, toCalendar } from '../lib/calendar.ts';
import { cityTitle, clock, DAY_COLORS, listText, money, niceDate } from '../lib/format.ts';
import { canSpeak, speak } from '../lib/speech.ts';
import { loadHostActions, saveHostActions, type HostActions } from '../lib/storage.ts';
import { pilotGuideCity } from '../pages/Locals.tsx';
import { useApp } from '../state.tsx';
import { GuideCard, GUIDE_TINTS } from './GuideCard.tsx';
import { PackingChecklist } from './PackingChecklist.tsx';
import { PlacePhoto } from './PlacePhoto.tsx';
import { Button, Notice } from './ui.tsx';

interface Option { id: string; name: string; cost: number; interests: Interest[]; fact: string; photoUrl?: string | null; category?: string | null }

const SOURCE_NAMES: Record<PlacesSource, string> = {
  google: 'Google Places API',
  'osm-wiki': 'OpenStreetMap + Wikipedia',
  curated: 'Local dataset',
};

function WeatherIcon({ condition }: { condition: WeatherCondition }) {
  switch (condition) {
    case 'clear': return <Sun size={15} className="text-amber-500" />;
    case 'partly-cloudy': return <CloudSun size={15} className="text-amber-500" />;
    case 'cloudy': return <Cloud size={15} className="text-slate-500" />;
    case 'fog': return <CloudFog size={15} className="text-slate-500" />;
    case 'rain': return <CloudRain size={15} className="text-sky-600" />;
    case 'snow': return <Snowflake size={15} className="text-sky-500" />;
    case 'storm': return <CloudLightning size={15} className="text-rose-600" />;
  }
}

interface Props {
  active: string | null;
  hovered: string | null;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
  onInspect?: () => void;
}

export function ItineraryView({ active, hovered, onSelect, onHover, onInspect }: Props) {
  const { trip, changeTrip, offline, t, language, rates, favorites, toggleFavorite, notify } = useApp();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [replacing, setReplacing] = useState<{ id: string; options: Option[] } | null>(null);
  const [tab, setTab] = useState<'itinerary' | 'checklist' | 'guides'>('itinerary');
  const [displayCurrency, setDisplayCurrency] = useState<Currency>(trip?.request.currency ?? 'EUR');
  const [weather, setWeather] = useState<WeatherDay[]>([]);
  const [guides, setGuides] = useState<HostMatch[] | null>(null);
  const [guidesSaved, setGuidesSaved] = useState(false);
  const [guidesError, setGuidesError] = useState('');
  const [hostActions, setHostActions] = useState<HostActions>(loadHostActions);
  const [askingGuide, setAskingGuide] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translated, setTranslated] = useState<{ lang: string; source: TranslateResponse['source']; map: Record<string, string> } | null>(null);
  const rows = useRef(new Map<string, HTMLElement>());

  useEffect(() => { if (active) rows.current.get(active)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [active]);
  useEffect(() => {
    setProblem('');
    setReplacing(null);
    setTab('itinerary');
    setTranslated(null);
    if (trip) setDisplayCurrency(trip.request.currency ?? 'EUR');
  }, [trip?.id]);

  const translateItinerary = useCallback(async (announce = false) => {
    if (!trip || offline) return;
    if (language === 'en') {
      setTranslated(null);
      return;
    }
    const entries: [string, string][] = [['summary', trip.summary]];
    trip.notes.forEach((n, idx) => entries.push([`note:${idx}`, n]));
    trip.days.forEach((d) => d.stops.forEach((s) => {
      entries.push([`fact:${s.placeId}`, s.fact]);
      if (s.category) entries.push([`cat:${s.placeId}`, s.category]);
    }));
    setTranslating(true);
    try {
      const res = await post<TranslateResponse>('/translate', { texts: entries.map(([, v]) => v), targetLang: language });
      const map: Record<string, string> = {};
      entries.forEach(([k], i) => { map[k] = res.translations[i] ?? entries[i]![1]; });
      setTranslated({ lang: language, source: res.source, map });
      if (announce) {
        notify(
          res.source === 'google'
            ? `Translated via Google Cloud Translate (${language.toUpperCase()})`
            : res.source === 'cache'
              ? `Loaded cached translation (${language.toUpperCase()})`
              : `Using Local i18n fallback (add GOOGLE_TRANSLATE_API_KEY for live dynamic translation)`,
          res.source === 'fallback' ? 'info' : 'ok',
        );
      }
    } catch {
      if (announce) notify('Translation unavailable offline', 'bad');
    } finally {
      setTranslating(false);
    }
  }, [trip, offline, language, notify]);

  useEffect(() => {
    if (!trip || offline) return;
    if (language === 'en') { setTranslated(null); return; }
    void translateItinerary(false);
  }, [language, trip?.id, offline]);

  const firstCoord = trip?.center ?? (trip?.days[0]?.stops[0] ? { lat: trip.days[0].stops[0].lat, lng: trip.days[0].stops[0].lng } : null);
  useEffect(() => {
    if (!firstCoord || !trip) { setWeather([]); return; }
    let mounted = true;
    get<WeatherResponse>(`/weather?lat=${firstCoord.lat}&lng=${firstCoord.lng}&days=${trip.days.length}`)
      .then((r) => { if (mounted) setWeather(r.data.daily ?? []); })
      .catch(() => { if (mounted) setWeather([]); });
    return () => { mounted = false; };
  }, [firstCoord?.lat, firstCoord?.lng, trip?.id]);

  const tripGuideCity = trip ? pilotGuideCity(trip.request.city) : null;
  const guidesPath = trip && tripGuideCity && trip.request.interests.length > 0
    ? `/hosts?${new URLSearchParams({
      city: tripGuideCity,
      startDate: trip.request.startDate,
      days: String(trip.days.length),
      interests: trip.request.interests.join(','),
      languages: 'English',
    })}`
    : null;

  useEffect(() => {
    if (tab === 'guides') setHostActions(loadHostActions());
  }, [tab]);

  useEffect(() => {
    let mounted = true;
    if (!guidesPath) { setGuides([]); setGuidesSaved(false); setGuidesError(''); return; }
    get<HostMatch[]>(guidesPath)
      .then((r) => { if (mounted) { setGuides(r.data); setGuidesSaved(r.saved); setGuidesError(''); } })
      .catch((e: Error) => { if (mounted) { setGuides(null); setGuidesError(e.message); } });
    return () => { mounted = false; };
  }, [guidesPath, offline]);

  const updateHostActions = (next: HostActions) => {
    setHostActions(next);
    saveHostActions(next);
  };

  if (!trip) return null;

  const baseCurrency: Currency = trip.request.currency ?? 'EUR';
  const convert = (amountInBase: number): number => {
    if (displayCurrency === baseCurrency) return amountInBase;
    const baseRate = rates.rates[baseCurrency] || CURRENCY_RATES[baseCurrency] || 1;
    const targetRate = rates.rates[displayCurrency] || CURRENCY_RATES[displayCurrency] || 1;
    return Math.round((amountInBase / baseRate) * targetRate);
  };

  const order = trip.days.map((d) => d.stops.map((s) => s.placeId));
  const body = (o: string[][]) => ({ request: trip.request, constraints: trip.constraints, order: o });

  async function work(job: () => Promise<void>) {
    setBusy(true);
    setProblem('');
    try { await job(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }

  const apply = (next: string[][]) => work(async () => {
    const r = await post<{ days: DayPlan[]; totalCost: number; violations: Violation[] }>('/trips/check', body(next));
    if (r.violations.length) { setProblem(`Not changed. ${r.violations.map((v) => v.message).join('. ')}.`); return; }
    const visitedMap = new Map(trip.days.flatMap((d) => d.stops).map((s) => [s.placeId, Boolean(s.visited)]));
    const mergedDays = r.days.map((d) => ({ ...d, stops: d.stops.map((s) => ({ ...s, visited: visitedMap.get(s.placeId) ?? false })) }));
    setReplacing(null);
    changeTrip({ ...trip, days: mergedDays, totalCost: r.totalCost });
  });

  const move = (day: number, i: number, by: number) => {
    const next = order.map((d) => [...d]);
    const [id] = next[day]!.splice(i, 1);
    next[day]!.splice(i + by, 0, id!);
    void apply(next);
  };

  const alternatives = (id: string) => work(async () => {
    setReplacing({ id, options: await post<Option[]>('/trips/alternatives', { ...body(order), placeId: id }) });
  });

  function toggleVisited(placeId: string) {
    const nextDays = trip!.days.map((d) => ({
      ...d,
      stops: d.stops.map((s) => (s.placeId === placeId ? { ...s, visited: !s.visited } : s)),
    }));
    changeTrip({ ...trip!, days: nextDays });
  }

  const breakdown = useMemo(() => {
    let food = 0;
    let tickets = 0;
    let activities = 0;
    for (const s of trip.days.flatMap((d) => d.stops)) {
      if (s.interests.includes('food')) food += s.cost;
      else if (s.interests.includes('history') || s.interests.includes('art')) tickets += s.cost;
      else activities += s.cost;
    }
    const remaining = Math.max(0, trip.request.budget - trip.totalCost);
    return { food, tickets, activities, remaining };
  }, [trip]);

  const share = trip.request.budget ? Math.min(100, (trip.totalCost / trip.request.budget) * 100) : 0;
  const barColor = share > 100 ? 'bg-tulip' : share > 85 ? 'bg-amber-500' : 'bg-cobalt';
  const cityLabel = trip.cityLabel || cityTitle(trip.request.city);

  function copySummary() {
    const lines = [
      `${cityLabel} — ${trip!.days.length} ${trip!.days.length === 1 ? 'day' : 'days'} (${money(convert(trip!.totalCost), displayCurrency)} / ${money(convert(trip!.request.budget), displayCurrency)})`,
      trip!.summary,
      '',
      ...trip!.days.flatMap((d, idx) => [
        `Day ${idx + 1} (${niceDate(d.date)}):`,
        ...d.stops.map((s, i) => `  ${i + 1}. ${clock(s.arrive)}-${clock(s.leave)} ${s.name} (${money(convert(s.cost), displayCurrency)})`),
      ]),
    ].join('\n');
    void navigator.clipboard?.writeText(lines).then(() => {
      setCopied(true);
      notify('Itinerary summary copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    });
  }

  const tr = (key: string, fallback: string) => (translated && translated.lang === language ? translated.map[key] ?? fallback : fallback);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl leading-tight font-bold text-ink">{trip.days.length === 1 ? '1 day' : `${trip.days.length} days`} in {cityLabel}</h1>
            <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-soft">{tr('summary', trip.summary)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            <span className={`rounded-full border px-2.5 py-1 ${trip.mode === 'live' ? 'border-teal-200 bg-teal-50 text-cobalt' : 'border-slate-200 bg-slate-50 text-ink'}`}>
              {trip.mode === 'live' ? t.status.liveAi : 'Rule-Based Fallback'}
            </span>
            {trip.placesSource && (
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-soft">
                {SOURCE_NAMES[trip.placesSource]}
              </span>
            )}
            {translated && translated.lang === language && (
              <span className={`rounded-full border px-2.5 py-1 ${translated.source === 'fallback' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-teal-200 bg-teal-50 text-cobalt'}`}>
                {t.planner.translatedVia}: {translated.source === 'google' ? 'Google Cloud Translate' : translated.source === 'cache' ? 'SQLite Cache' : 'Local i18n'}
              </span>
            )}
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wide text-soft uppercase">{t.planner.budgetCard}</span>
            <div className="no-print inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDisplayCurrency(c)}
                  className={`rounded-md px-2 py-0.5 transition ${displayCurrency === c ? 'bg-cobalt text-white' : 'text-soft hover:text-ink'}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between font-semibold tabular-nums">
            <span className="text-lg text-ink">{money(convert(trip.totalCost), displayCurrency)} <span className="text-xs font-medium text-soft">{t.planner.planned}</span></span>
            <span className="text-sm text-soft">{money(convert(trip.request.budget), displayCurrency)} {t.planner.ofBudget}</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${share}%` }} />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            {[
              { label: t.planner.tickets, val: breakdown.tickets, dot: 'bg-cobalt' },
              { label: t.planner.food, val: breakdown.food, dot: 'bg-amber-500' },
              { label: t.planner.activities, val: breakdown.activities, dot: 'bg-sky-600' },
              { label: t.planner.remaining, val: breakdown.remaining, dot: 'bg-emerald-500' },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-slate-200/70 bg-white px-2.5 py-2">
                <div className="flex items-center gap-1.5 text-soft">
                  <span className={`size-2 rounded-full ${item.dot}`} />
                  <span className="truncate">{item.label}</span>
                </div>
                <p className="mt-1 font-semibold text-ink tabular-nums">{money(convert(item.val), displayCurrency)}</p>
              </div>
            ))}
          </div>
        </div>

        {trip.notes.length > 0 && <div className="mt-4"><Notice tone="warn"><ul className="space-y-1">{trip.notes.map((n, idx) => <li key={n}>{tr(`note:${idx}`, n)}.</li>)}</ul></Notice></div>}

        <div className="no-print mt-4 flex flex-wrap gap-2">
          <Button kind="plain" disabled={offline || translating} onClick={() => void translateItinerary(true)}><Languages size={16} />{translating ? t.planner.translating : t.planner.translateBtn}</Button>
          <Button kind="plain" onClick={() => print()}><Printer size={16} />{t.planner.printPdf}</Button>
          <Button kind="plain" onClick={copySummary}>{copied ? <Check size={16} className="text-cobalt" /> : <Copy size={16} />}{copied ? t.planner.copied : t.planner.copySummary}</Button>
          <Button kind="plain" onClick={() => { download(`${cityLabel.toLowerCase().replace(/\s+/g, '-')}-trip.json`, JSON.stringify(trip, null, 2), 'application/json'); notify('Downloaded JSON itinerary'); }}><Download size={16} />{t.planner.exportJson}</Button>
          <Button kind="plain" onClick={() => download('tourist-guide.ics', toCalendar(trip), 'text/calendar')}><CalendarPlus size={16} />{t.planner.calendar}</Button>
          {onInspect && <Button kind="plain" onClick={onInspect}><Code size={16} />{t.planner.pipelineBtn}</Button>}
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('itinerary')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === 'itinerary' ? 'bg-cobalt text-white' : 'bg-white text-soft hover:text-ink'}`}
        >
          {t.planner.timelineTab}
        </button>
        <button
          type="button"
          onClick={() => setTab('checklist')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === 'checklist' ? 'bg-cobalt text-white' : 'bg-white text-soft hover:text-ink'}`}
        >
          <ClipboardCheck size={16} />
          {t.planner.checklistTab}
        </button>
        <button
          type="button"
          onClick={() => setTab('guides')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === 'guides' ? 'bg-cobalt text-white' : 'bg-white text-soft hover:text-ink'}`}
        >
          <Users size={16} />
          {t.nav.guides}
        </button>
      </div>

      <div aria-live="polite">{problem && <Notice tone="bad">{problem}</Notice>}</div>

      {tab === 'checklist' ? (
        <PackingChecklist trip={trip} weather={weather} />
      ) : tab === 'guides' ? (
        <section aria-label="Local Guides" className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <Notice>These people are invented for the prototype. Requests stay on your device and nobody receives them.</Notice>
          {!tripGuideCity ? (
            <p className="mt-4 text-sm text-soft">Sample guides are available only for Istanbul and Izmir.</p>
          ) : (
            <>
              {guidesSaved && <p className="mt-3 text-sm text-soft">This is the list saved on your device.</p>}
              {guidesError && <div className="mt-4"><Notice tone="bad">{guidesError}</Notice></div>}
              {(() => {
                const topHosts = (guides ?? []).filter((m) => m.host.kind === 'host' && !hostActions.blocked.includes(m.host.id)).slice(0, 3);
                if (guides && topHosts.length === 0) {
                  return <p className="mt-4 text-sm text-soft">No matching local hosts are free on these dates.</p>;
                }
                return (
                  <ul className="mt-2">
                    {topHosts.map((m, idx) => (
                      <GuideCard
                        key={m.host.id}
                        match={m}
                        tint={GUIDE_TINTS[idx % GUIDE_TINTS.length]!}
                        request={hostActions.requests[m.host.id]}
                        open={askingGuide === m.host.id}
                        onOpen={() => setAskingGuide(askingGuide === m.host.id ? null : m.host.id)}
                        onSend={(text) => { updateHostActions({ ...hostActions, requests: { ...hostActions.requests, [m.host.id]: text } }); setAskingGuide(null); }}
                        onCancel={() => { const { [m.host.id]: _, ...rest } = hostActions.requests; updateHostActions({ ...hostActions, requests: rest }); }}
                        onHide={() => updateHostActions({ ...hostActions, blocked: [...hostActions.blocked, m.host.id] })}
                      />
                    ))}
                  </ul>
                );
              })()}
            </>
          )}
          <div className="mt-4 pt-2">
            <Link to="/locals" className="inline-flex min-h-10 items-center font-semibold text-cobalt underline underline-offset-4 hover:text-cobalt-deep">
              See all guides
            </Link>
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          {trip.days.map((d, n) => {
            const w = weather.find((x) => x.date === d.date) ?? weather[n];
            const dayColor = DAY_COLORS[n % DAY_COLORS.length]!;
            return (
              <section key={d.date} aria-label={`Day ${n + 1}`} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="size-3 rounded-full" style={{ background: dayColor }} />
                    <h2 className="text-lg font-bold text-ink">Day {n + 1}</h2>
                    <span className="text-sm font-medium text-soft">{niceDate(d.date)}</span>
                  </div>
                  {w && (
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-ink tabular-nums">
                      <WeatherIcon condition={w.condition} />
                      <span>{w.tempMax}° / {w.tempMin}°</span>
                      <span className="text-soft">· {t.weather[w.condition]}</span>
                      {w.precipProb >= 20 && <span className="text-sky-700">({w.precipProb}% {t.planner.rainRisk})</span>}
                    </div>
                  )}
                </div>

                {d.stops.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-sm text-soft">No stop fits this day.</p>}

                <ol className="space-y-2.5">
                  {d.stops.map((s, i) => {
                    const isSelected = active === s.placeId;
                    const isHovered = hovered === s.placeId;
                    const isFav = favorites.some((f) => f.placeId === s.placeId);
                    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}`;
                    return (
                      <li
                        key={s.placeId}
                        ref={(el) => { if (el) rows.current.set(s.placeId, el); else rows.current.delete(s.placeId); }}
                        onMouseEnter={() => onHover(s.placeId)}
                        onMouseLeave={() => onHover(null)}
                      >
                        {s.leg && <Travel stop={s} />}
                        <article
                          className={`overflow-hidden rounded-2xl border bg-white p-3.5 transition ${isSelected ? 'border-cobalt ring-2 ring-cobalt/20 shadow-md' : isHovered ? 'border-teal-300 shadow-md' : 'border-slate-200/80 shadow-sm'}`}
                        >
                          <div className="grid gap-3.5 sm:grid-cols-[128px_1fr]">
                            <button
                              type="button"
                              onClick={() => onSelect(isSelected ? null : s.placeId)}
                              className="overflow-hidden rounded-xl text-left"
                            >
                              <PlacePhoto
                                photoUrl={s.photoUrl}
                                name={s.name}
                                category={s.category || s.interests[0]}
                                className="h-28 w-full rounded-xl sm:h-24"
                              />
                            </button>

                            <div className="min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => onSelect(isSelected ? null : s.placeId)}
                                  className="min-w-0 flex-1 text-left"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="grid size-5 shrink-0 place-items-center rounded-full text-[0.7rem] font-bold text-white" style={{ background: dayColor }}>{i + 1}</span>
                                    <span className={`truncate text-base font-bold ${s.visited ? 'text-slate-400 line-through' : 'text-ink'}`}>{s.name}</span>
                                  </div>
                                  <p className="mt-0.5 text-xs font-medium text-soft tabular-nums">
                                    {clock(s.arrive)}–{clock(s.leave)}
                                    {s.category ? ` · ${tr(`cat:${s.placeId}`, s.category)}` : ''}
                                    {s.rating ? ` · ★ ${s.rating}` : ''}
                                  </p>
                                </button>
                                <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-ink tabular-nums">
                                  {money(convert(s.cost), displayCurrency)}
                                </span>
                              </div>

                              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-soft">{tr(`fact:${s.placeId}`, s.fact)}</p>
                              {s.address && <p className="mt-1 truncate text-xs text-slate-400">{s.address}</p>}

                              <div className="no-print mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 text-xs font-semibold">
                                <button
                                  type="button"
                                  onClick={() => toggleVisited(s.placeId)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 transition ${s.visited ? 'border-teal-200 bg-teal-50 text-cobalt' : 'border-slate-200 text-soft hover:border-cobalt hover:text-cobalt'}`}
                                >
                                  <CheckCircle2 size={14} />
                                  {s.visited ? t.planner.visited : t.planner.markVisited}
                                </button>
                                <button
                                  type="button"
                                  disabled={offline}
                                  onClick={() => void toggleFavorite(s, cityLabel)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 transition ${isFav ? 'border-rose-200 bg-rose-50 text-tulip' : 'border-slate-200 text-soft hover:border-rose-300 hover:text-tulip'}`}
                                >
                                  <Heart size={14} className={isFav ? 'fill-current' : ''} />
                                  {isFav ? t.planner.favorited : t.planner.favorite}
                                </button>
                                <a
                                  href={mapsUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-soft transition hover:border-cobalt hover:text-cobalt"
                                >
                                  <ExternalLink size={13} />
                                  {t.planner.directions}
                                </a>
                                {canSpeak && (
                                  <button type="button" onClick={() => speak(`${s.name}. ${s.fact}`)} aria-label={`Read ${s.name}`} className="rounded-lg border border-slate-200 p-1 text-soft hover:border-cobalt hover:text-cobalt">
                                    <Volume2 size={14} />
                                  </button>
                                )}
                                <div className="ml-auto flex items-center gap-1">
                                  <button type="button" title={t.planner.earlier} disabled={busy || offline || i === 0} onClick={() => move(n, i, -1)} className="rounded-lg border border-slate-200 p-1 text-soft hover:border-cobalt hover:text-cobalt disabled:opacity-35"><ArrowUp size={14} /></button>
                                  <button type="button" title={t.planner.later} disabled={busy || offline || i === d.stops.length - 1} onClick={() => move(n, i, 1)} className="rounded-lg border border-slate-200 p-1 text-soft hover:border-cobalt hover:text-cobalt disabled:opacity-35"><ArrowDown size={14} /></button>
                                  <button type="button" title={t.planner.replace} disabled={busy || offline} onClick={() => alternatives(s.placeId)} className="rounded-lg border border-slate-200 p-1 text-soft hover:border-cobalt hover:text-cobalt disabled:opacity-35"><Replace size={14} /></button>
                                  <button type="button" title={t.planner.remove} disabled={busy || offline} onClick={() => apply(order.map((ids) => ids.filter((x) => x !== s.placeId)))} className="rounded-lg border border-slate-200 p-1 text-soft hover:border-rose-300 hover:text-tulip disabled:opacity-35"><X size={14} /></button>
                                </div>
                              </div>

                              {replacing?.id === s.placeId && (
                                <div className="no-print mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                                  <p className="text-xs font-semibold text-ink">{replacing.options.length ? 'Budget & schedule compatible alternatives:' : 'No other place fits this slot and budget.'}</p>
                                  <div className="mt-2 divide-y divide-slate-200">
                                    {replacing.options.map((o) => (
                                      <button key={o.id} type="button" disabled={busy} onClick={() => apply(order.map((ids) => ids.map((x) => (x === s.placeId ? o.id : x))))} className="flex w-full items-center justify-between gap-2 py-2 text-left text-xs hover:text-cobalt">
                                        <span><strong className="font-semibold">{o.name}</strong> <span className="text-soft">({listText(o.interests)})</span></span>
                                        <span className="font-bold tabular-nums">{money(convert(o.cost), displayCurrency)}</span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Travel({ stop }: { stop: Stop }) {
  const Icon = stop.leg!.mode === 'walk' ? Footprints : Bus;
  return (
    <div className="flex items-center gap-2 py-1.5 pl-4 text-xs font-medium text-soft">
      <span className="h-4 w-px bg-slate-300" />
      <Icon size={14} className="text-cobalt" />
      <span>{stop.leg!.minutes} min {stop.leg!.mode === 'walk' ? 'walk' : 'transit'} · {stop.leg!.km} km</span>
    </div>
  );
}
