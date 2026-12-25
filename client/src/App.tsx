import { Bookmark, ChevronDown, Code, Globe, LogOut, Settings, User, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { LANGUAGES, type Language } from '../../shared/types.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { BrandLogo } from './components/BrandLogo.tsx';
import { Footer } from './components/Footer.tsx';
import { PromptInspector } from './components/PromptInspector.tsx';
import { ToastStack } from './components/Toast.tsx';
import { Switch } from './components/ui.tsx';
import { LANGUAGE_META } from './lib/i18n.ts';
import { Dashboard } from './pages/Dashboard.tsx';
import { Lab } from './pages/Lab.tsx';
import { Locals } from './pages/Locals.tsx';
import { Planner } from './pages/Planner.tsx';
import { SavedTrips } from './pages/SavedTrips.tsx';
import { Scanner } from './pages/Scanner.tsx';
import { useApp } from './state.tsx';

function initialsOf(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'U';
}

export default function App() {
  const { offline, setOffline, inspector, setInspector, health, language, setLanguage, t, user, setAuthModal, logout, rates, toasts, dismissToast } = useApp();
  const [picked, setPicked] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!menuOpen && !langOpen) return;
    const onClick = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
      if (!langRef.current?.contains(e.target as Node)) setLangOpen(false);
    };
    addEventListener('mousedown', onClick);
    return () => removeEventListener('mousedown', onClick);
  }, [menuOpen, langOpen]);

  const links = [
    ['/', t.nav.dashboard],
    ['/planner', t.nav.planner],
    ['/locals', t.nav.guides],
    ['/saved', t.nav.saved],
    ['/lab', t.nav.lab],
  ] as const;

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-5 px-4 lg:px-6">
          <NavLink to="/" className="flex min-h-16 items-center">
            <BrandLogo variant="light" compact />
          </NavLink>

          <nav aria-label="Main" className="order-3 -mx-1 flex w-full overflow-x-auto lg:order-none lg:w-auto lg:flex-1">
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) => `flex min-h-14 shrink-0 items-center border-b-2 px-3.5 text-sm font-semibold transition lg:min-h-16 ${isActive ? 'border-cobalt text-cobalt' : 'border-transparent text-soft hover:text-ink'}`}
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <div className="relative" ref={langRef}>
              <button
                type="button"
                aria-label="Select language"
                aria-expanded={langOpen}
                onClick={() => setLangOpen((o) => !o)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-ink transition hover:border-cobalt hover:bg-white"
              >
                <Globe size={14} className="text-cobalt" />
                <span>{LANGUAGE_META[language].code}</span>
                <ChevronDown size={13} className="text-soft" />
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-2 w-44 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-lg">
                  {LANGUAGES.map((lang: Language) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => { setLanguage(lang); setLangOpen(false); }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${language === lang ? 'bg-teal-50 text-cobalt' : 'text-ink hover:bg-slate-50'}`}
                    >
                      <span>{LANGUAGE_META[lang].label}</span>
                      <span className="font-mono text-[0.68rem] text-soft">{LANGUAGE_META[lang].code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              aria-label={t.nav.inspector}
              aria-expanded={inspector}
              onClick={() => setInspector(!inspector)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${inspector ? 'border-cobalt bg-cobalt text-white' : 'border-slate-200 bg-white text-ink hover:border-cobalt hover:text-cobalt'}`}
            >
              <Code size={15} />
              <span className="hidden md:inline">{t.nav.inspector}</span>
            </button>

            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pr-2.5 pl-1.5 text-sm font-semibold text-ink transition hover:border-cobalt"
                >
                  <span className="grid size-7 place-items-center rounded-lg bg-cobalt text-xs font-bold text-white">{initialsOf(user.name)}</span>
                  <span className="hidden max-w-[120px] truncate sm:inline">{user.name}</span>
                  <ChevronDown size={14} className="text-soft" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                      <p className="truncate text-xs text-soft">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); setAuthModal('preferences'); }}
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink hover:bg-slate-50"
                    >
                      <Settings size={15} className="text-soft" />
                      {t.nav.preferences}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); navigate('/saved'); }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink hover:bg-slate-50"
                    >
                      <Bookmark size={15} className="text-soft" />
                      {t.nav.saved}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); logout(); }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-tulip hover:bg-rose-50"
                    >
                      <LogOut size={15} />
                      {t.nav.signOut}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModal('login')}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-cobalt px-3.5 text-xs font-semibold text-white transition hover:bg-cobalt-deep sm:text-sm"
              >
                <User size={15} />
                <span className="hidden sm:inline">{t.nav.signIn}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className={`no-print border-b border-slate-200/80 px-4 py-1.5 text-xs lg:px-6 ${offline ? 'bg-ink text-white' : health?.mode === 'live' ? 'bg-teal-900 text-white' : 'bg-slate-100/90 text-soft'}`}>
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">
            {offline ? (
              <span>{t.status.offline}</span>
            ) : health ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className={`size-1.5 rounded-full ${health.mode === 'live' ? 'bg-emerald-400' : 'bg-amber-500'}`} />
                  {health.mode === 'live' ? `${t.status.liveAi} (${health.model})` : t.status.fallbackAi}
                </span>
                <span className="text-slate-300">·</span>
                <span>{health.placesSource === 'google' ? t.status.placesGoogle : t.status.placesOsm}</span>
                <span className="text-slate-300">·</span>
                <span>{health.translationSource === 'google' ? t.status.translateGoogle : t.status.translateLocal}</span>
                <span className="hidden text-slate-300 sm:inline">·</span>
                <span className="hidden sm:inline">{rates.live ? t.status.fxLive : t.status.fxCached} (1 EUR = {rates.rates.TRY} TRY)</span>
              </>
            ) : (
              <span>{t.status.connecting}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Switch label={t.nav.offline} on={offline} onChange={setOffline}>
              <WifiOff size={13} aria-hidden />
              <span>{t.nav.offline}</span>
            </Switch>
          </div>
        </div>
      </div>

      <main className="flex flex-1 flex-col">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/planner" element={<Planner onPick={(id) => { setPicked(id); setInspector(true); }} />} />
          <Route path="/saved" element={<SavedTrips />} />
          <Route path="/lab" element={<Lab />} />
          <Route path="/locals" element={<Locals />} />
          <Route path="/scanner" element={<Scanner />} />
          <Route path="*" element={<div className="mx-auto max-w-2xl p-10 text-center"><h1 className="text-3xl">404</h1><p className="mt-2"><NavLink to="/" className="font-semibold text-cobalt underline">{t.nav.dashboard}</NavLink></p></div>} />
        </Routes>
      </main>

      {pathname !== '/planner' && <Footer />}
      <AuthModal />
      <ToastStack items={toasts} dismiss={dismissToast} />
      {inspector && <PromptInspector key={pathname} picked={picked} setPicked={setPicked} />}
    </div>
  );
}
