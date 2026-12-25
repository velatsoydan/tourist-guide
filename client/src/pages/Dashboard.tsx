import { ArrowRight, Calendar, CheckCircle2, Compass, Cpu, Globe2, MapPin, Search, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CURRENCIES, CURRENCY_SYMBOLS, type Currency, type DashboardSummary, type ExploreDestination } from '../../../shared/types.ts';
import { PlacePhoto } from '../components/PlacePhoto.tsx';
import { get } from '../lib/api.ts';
import { cityTitle, money, niceDate } from '../lib/format.ts';
import { useApp } from '../state.tsx';

export function Dashboard() {
  const { form, setForm, start, openTrip, trips, t, rates, user } = useApp();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState(form.city || 'Istanbul');
  const [days, setDays] = useState(form.days);
  const [currency, setCurrency] = useState<Currency>(user?.preferredCurrency ?? form.currency ?? 'EUR');
  const [budget, setBudget] = useState(form.budget);

  useEffect(() => {
    let active = true;
    setLoading(true);
    get<DashboardSummary>('/dashboard')
      .then((r) => { if (active) setData(r.data); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [trips.length, user?.id]);

  const displayCurrency: Currency = user?.preferredCurrency ?? currency;
  const kpiBudget = Math.round((data?.stats.totalPlannedBudgetEur ?? 0) * (rates.rates[displayCurrency] ?? 1));

  function launchQuickPlan(e: React.FormEvent) {
    e.preventDefault();
    if (city.trim().length < 2) return;
    const next = { ...form, city: city.trim(), days, budget: Number.isNaN(budget) ? 100 : budget, currency };
    setForm(next);
    navigate('/planner');
    void start(next);
  }

  function pickDestination(dest: ExploreDestination) {
    const cur = user?.preferredCurrency ?? form.currency ?? 'EUR';
    const scaledBudget = Math.round(dest.suggestedBudgetEur * (rates.rates[cur] ?? 1));
    const next = { ...form, city: dest.city, days: dest.suggestedDays, budget: scaledBudget, currency: cur };
    openTrip(null);
    setForm(next);
    navigate('/planner');
  }

  const recentTrips = data?.recentTrips ?? trips.slice(0, 6);
  const stats = data?.stats ?? {
    savedTrips: trips.length,
    citiesExplored: new Set(trips.map((x) => (x.cityLabel || x.request.city).toLowerCase())).size,
    totalPlannedBudgetEur: 0,
    agentRuns: 0,
    favoritesCount: 0,
  };

  const heroImg = data?.heroPhotoUrl ?? data?.destinations[0]?.photoUrl ?? null;
  const storyImg = data?.storyPhotoUrl ?? data?.destinations[1]?.photoUrl ?? null;

  return (
    <div className="flex flex-1 flex-col">
      <section className="relative overflow-hidden bg-slate-900 text-white">
        {heroImg && (
          <img
            src={heroImg}
            alt="Global travel panorama"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-900/55 to-slate-950/80" />

        <div className="relative mx-auto max-w-[1360px] px-4 pt-16 pb-20 lg:px-6 lg:pt-24 lg:pb-28">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-teal-200 backdrop-blur-sm">
              <Compass size={14} className="text-amber-400" />
              {t.brand.heroEyebrow}
            </span>
            <h1 className="mt-5 font-display text-4xl leading-[1.08] font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              {t.brand.slogan}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {t.brand.heroSubtitle}
            </p>
          </div>

          <form
            onSubmit={launchQuickPlan}
            className="mx-auto mt-10 grid max-w-4xl gap-2 rounded-2xl border border-white/30 bg-white/95 p-2.5 text-ink shadow-2xl backdrop-blur-md md:grid-cols-[1.5fr_120px_1fr_auto] md:items-center"
          >
            <label className="flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200/90 focus-within:ring-2 focus-within:ring-cobalt">
              <Search size={18} className="shrink-0 text-cobalt" />
              <div className="min-w-0 flex-1">
                <span className="block text-[0.68rem] font-bold tracking-wider text-soft uppercase">{t.dashboard.searchCity}</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={t.dashboard.searchPlaceholder}
                  className="w-full bg-transparent text-sm font-semibold text-ink placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </label>

            <label className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200/90 focus-within:ring-2 focus-within:ring-cobalt">
              <Calendar size={16} className="shrink-0 text-soft" />
              <div className="min-w-0 flex-1">
                <span className="block text-[0.68rem] font-bold tracking-wider text-soft uppercase">{t.dashboard.searchDays}</span>
                <select
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="w-full bg-transparent text-sm font-semibold text-ink focus:outline-none"
                >
                  {[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>{d} {d === 1 ? t.dashboard.dayUnit : t.dashboard.daysUnit}</option>)}
                </select>
              </div>
            </label>

            <div className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200/90 focus-within:ring-2 focus-within:ring-cobalt">
              <Wallet size={16} className="shrink-0 text-soft" />
              <div className="min-w-0 flex-1">
                <span className="block text-[0.68rem] font-bold tracking-wider text-soft uppercase">{t.dashboard.searchBudget}</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={5000000}
                    value={Number.isNaN(budget) ? '' : budget}
                    onChange={(e) => setBudget(e.target.valueAsNumber)}
                    aria-label={t.dashboard.searchBudget}
                    className="w-full min-w-0 bg-transparent text-sm font-semibold text-ink tabular-nums focus:outline-none"
                  />
                  <select
                    aria-label={t.planner.currency}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as Currency)}
                    className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-ink focus:outline-none"
                  >
                    {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-cobalt px-6 text-sm font-bold text-white shadow-sm transition hover:bg-cobalt-deep"
            >
              <span>{t.brand.createMyPlan}</span>
              <ArrowRight size={16} />
            </button>
          </form>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1360px] px-4 lg:px-6">
        <section aria-label="Travel metrics" className="-mt-8 relative z-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {loading ? (
            [0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[104px] animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="h-4 w-24 rounded bg-slate-200" />
                <div className="mt-4 h-7 w-16 rounded bg-slate-200" />
              </div>
            ))
          ) : (
            [
              { label: t.dashboard.kpiTrips, value: String(stats.savedTrips), Icon: MapPin },
              { label: t.dashboard.kpiCities, value: String(stats.citiesExplored), Icon: Globe2 },
              { label: t.dashboard.kpiBudget, value: `${CURRENCY_SYMBOLS[displayCurrency]}${kpiBudget.toLocaleString('en')}`, Icon: Wallet },
              { label: t.dashboard.kpiAgents, value: String(stats.agentRuns), Icon: Cpu },
            ].map(({ label, value, Icon }) => (
              <div key={label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wide text-soft uppercase">{label}</span>
                  <span className="grid size-9 place-items-center rounded-xl bg-teal-50 text-cobalt"><Icon size={18} /></span>
                </div>
                <p className="mt-2.5 font-display text-3xl font-extrabold text-ink tabular-nums">{value}</p>
              </div>
            ))
          )}
        </section>

        <section className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-bold tracking-wider text-amber-600 uppercase">Explore Worldwide</p>
              <h2 className="mt-1 text-3xl font-bold text-ink">{t.dashboard.exploreTitle}</h2>
              <p className="mt-1 text-sm text-soft">{t.dashboard.exploreSubtitle}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {loading && !data ? (
              [0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                  <div className="aspect-[16/10] animate-pulse bg-slate-200" />
                  <div className="space-y-2 p-4">
                    <div className="h-5 w-32 animate-pulse rounded bg-slate-200" />
                    <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
              ))
            ) : (
              (data?.destinations ?? []).map((dest) => {
                const perDayBudget = Math.round((dest.suggestedBudgetEur / dest.suggestedDays) * (rates.rates[displayCurrency] ?? 1));
                return (
                  <button
                    key={dest.city}
                    type="button"
                    onClick={() => pickDestination(dest)}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="relative w-full overflow-hidden">
                      <PlacePhoto
                        photoUrl={dest.photoUrl}
                        name={dest.city}
                        category={dest.country}
                        className="aspect-[16/10] w-full border-0 border-b border-slate-100 transition duration-300 group-hover:scale-[1.02]"
                      />
                      <span className="absolute top-3 left-3 rounded-full bg-slate-900/75 px-2.5 py-1 text-[0.7rem] font-semibold text-white backdrop-blur-sm">
                        {dest.country}
                      </span>
                      <span className="absolute top-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-[0.7rem] font-bold text-ink shadow-xs tabular-nums">
                        ~{money(perDayBudget, displayCurrency)} {t.dashboard.perDay}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <h3 className="text-lg font-bold text-ink group-hover:text-cobalt">{dest.city}</h3>
                        <p className="mt-1 text-sm text-soft">{dest.tagline}</p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold">
                        <span className="text-soft tabular-nums">
                          {dest.suggestedDays} {t.dashboard.daysUnit} · {money(Math.round(dest.suggestedBudgetEur * (rates.rates[displayCurrency] ?? 1)), displayCurrency)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-cobalt">
                          {t.dashboard.planCity} <ArrowRight size={13} />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section className="mt-16 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm lg:p-10">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold tracking-wider text-cobalt uppercase">{t.howItWorks.eyebrow}</p>
            <h2 className="mt-1.5 text-3xl font-bold text-ink">{t.howItWorks.title}</h2>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {t.howItWorks.steps.map((step, idx) => (
              <div key={step.num} className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-extrabold text-amber-600">{step.num}</span>
                  <span className="grid size-8 place-items-center rounded-xl bg-white text-cobalt ring-1 ring-slate-200/80">
                    {idx === 0 ? <Search size={16} /> : idx === 1 ? <Sparkles size={16} /> : <CheckCircle2 size={16} />}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-soft">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16 grid items-center gap-8 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm lg:grid-cols-[1fr_1.15fr] lg:p-10">
          <div className="overflow-hidden rounded-2xl">
            <PlacePhoto
              photoUrl={storyImg}
              name="Tourist Guide"
              category={t.brand.slogan}
              className="aspect-[4/3] w-full rounded-2xl"
            />
          </div>
          <div>
            <p className="font-mono text-xs font-bold tracking-wider text-cobalt uppercase">{t.story.eyebrow}</p>
            <h2 className="mt-2 text-3xl leading-tight font-bold text-ink">{t.story.title}</h2>
            <p className="mt-4 text-sm leading-relaxed text-soft">{t.story.body1}</p>
            <p className="mt-3 text-sm leading-relaxed text-soft">{t.story.body2}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {t.story.pillars.map((pillar) => (
                <div key={pillar.title} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-cobalt">
                    <ShieldCheck size={14} className="shrink-0 text-amber-600" />
                    <span>{pillar.title}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-soft">{pillar.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-16 pb-16">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold text-ink">{t.dashboard.recentTitle}</h2>
              {user && <p className="mt-1 text-xs text-soft">{t.auth.signedInAs}: {user.name}</p>}
            </div>
            {recentTrips.length > 0 && (
              <button type="button" onClick={() => navigate('/saved')} className="text-sm font-semibold text-cobalt hover:underline">
                {t.dashboard.viewAll}
              </button>
            )}
          </div>

          {recentTrips.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="mx-auto max-w-lg text-sm text-soft">{t.dashboard.noTrips}</p>
              <button
                type="button"
                onClick={() => navigate('/planner')}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cobalt px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cobalt-deep"
              >
                <span>{t.brand.createMyPlan}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {recentTrips.map((trip) => {
                const stops = trip.days.flatMap((d) => d.stops);
                const firstPhoto = stops.find((s) => s.photoUrl);
                const cur = trip.request.currency ?? 'EUR';
                const share = trip.request.budget ? Math.min(100, (trip.totalCost / trip.request.budget) * 100) : 0;
                const cityLabel = trip.cityLabel || cityTitle(trip.request.city);
                return (
                  <article key={trip.id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition hover:shadow-md">
                    <PlacePhoto
                      photoUrl={firstPhoto?.photoUrl}
                      name={cityLabel}
                      category={firstPhoto?.name || cityLabel}
                      className="aspect-[16/9] w-full border-0 border-b border-slate-100"
                    />
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-lg font-bold text-ink">{cityLabel}</h3>
                          <p className="text-xs text-soft">
                            {niceDate(trip.request.startDate)} · {trip.days.length} {trip.days.length === 1 ? t.dashboard.dayUnit : t.dashboard.daysUnit} · {stops.length} {t.dashboard.stopsUnit}
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[0.7rem] font-semibold ${trip.mode === 'live' ? 'border-teal-200 bg-teal-50 text-cobalt' : 'border-slate-200 bg-slate-50 text-soft'}`}>
                          {trip.mode === 'live' ? 'Live AI' : 'Fallback'}
                        </span>
                      </div>
                      <div className="mt-3">
                        <div className="flex justify-between text-xs font-semibold tabular-nums">
                          <span className="text-ink">{money(trip.totalCost, cur)}</span>
                          <span className="text-soft">{money(trip.request.budget, cur)}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-cobalt" style={{ width: `${share}%` }} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { openTrip(trip); navigate('/planner'); }}
                        className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-ink transition hover:border-cobalt hover:bg-white hover:text-cobalt"
                      >
                        <span>{t.dashboard.continuePlanning}</span>
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
