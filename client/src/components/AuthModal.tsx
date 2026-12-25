import { Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CURRENCIES, LANGUAGES, type Currency, type Language } from '../../../shared/types.ts';
import { useApp } from '../state.tsx';
import { Button, IconButton, Notice, Segments } from './ui.tsx';

export function AuthModal() {
  const { authModal, setAuthModal, login, register, loginDemo, updatePreferences, user, t } = useApp();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [currency, setCurrency] = useState<Currency>(user?.preferredCurrency ?? 'EUR');
  const [language, setLanguage] = useState<Language>(user?.preferredLanguage ?? 'en');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    setPassword('');
    if (user) {
      setName(user.name);
      setCurrency(user.preferredCurrency);
      setLanguage(user.preferredLanguage);
    }
  }, [authModal, user]);

  useEffect(() => {
    if (!authModal) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setAuthModal(null); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [authModal, setAuthModal]);

  if (!authModal) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (authModal === 'login') await login(email, password);
      else if (authModal === 'register') await register(name, email, password);
      else await updatePreferences({ name, preferredCurrency: currency, preferredLanguage: language });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function demo() {
    setBusy(true);
    setError('');
    try {
      await loginDemo();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const inputCls = 'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-ink placeholder:text-slate-400 focus:border-cobalt';

  return (
    <div className="no-print fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-[2px]" onClick={() => setAuthModal(null)}>
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-ink">
              {authModal === 'login' ? t.auth.signInTitle : authModal === 'register' ? t.auth.registerTitle : t.auth.prefsTitle}
            </h2>
            {authModal === 'preferences' && user && <p className="mt-0.5 text-sm text-soft">{user.email}</p>}
          </div>
          <IconButton label="Close" onClick={() => setAuthModal(null)}><X size={20} /></IconButton>
        </div>

        {authModal !== 'preferences' && (
          <>
            <div className="mt-4">
              <Segments<'login' | 'register'>
                label="Account mode"
                value={authModal}
                options={[['login', t.auth.tabSignIn], ['register', t.auth.tabRegister]]}
                onChange={(m) => setAuthModal(m)}
              />
            </div>

            <div className="mt-4 rounded-xl border border-teal-200/80 bg-teal-50/60 p-3.5">
              <Button type="button" onClick={demo} disabled={busy} className="w-full rounded-xl">
                <Sparkles size={16} />
                {t.auth.demoCta}
              </Button>
              <p className="mt-1.5 text-center text-xs text-soft">{t.auth.demoHint}</p>
            </div>

            <div className="my-4 flex items-center gap-3 text-xs font-medium tracking-wider text-slate-400 uppercase">
              <span className="h-px flex-1 bg-slate-200" />
              <span>{t.auth.orEmail}</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          </>
        )}

        <form onSubmit={submit} className="mt-4 space-y-4">
          {(authModal === 'register' || authModal === 'preferences') && (
            <div>
              <label htmlFor="auth-name" className="mb-1.5 block text-sm font-semibold text-ink">{t.auth.name}</label>
              <input id="auth-name" type="text" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
            </div>
          )}

          {authModal !== 'preferences' && (
            <>
              <div>
                <label htmlFor="auth-email" className="mb-1.5 block text-sm font-semibold text-ink">{t.auth.email}</label>
                <input id="auth-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
              </div>
              <div>
                <label htmlFor="auth-password" className="mb-1.5 block text-sm font-semibold text-ink">{t.auth.password}</label>
                <input id="auth-password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={inputCls} />
              </div>
            </>
          )}

          {authModal === 'preferences' && (
            <>
              <div>
                <span className="mb-1.5 block text-sm font-semibold text-ink">{t.auth.currency}</span>
                <Segments<Currency> label={t.auth.currency} value={currency} options={CURRENCIES.map((c) => [c, c])} onChange={setCurrency} />
              </div>
              <div>
                <label htmlFor="pref-lang" className="mb-1.5 block text-sm font-semibold text-ink">{t.auth.language}</label>
                <select
                  id="pref-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className={inputCls}
                >
                  {LANGUAGES.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
                </select>
              </div>
            </>
          )}

          {error && <Notice tone="bad">{error}</Notice>}

          <Button type="submit" disabled={busy} className="w-full rounded-xl">
            {authModal === 'login' ? t.auth.signInBtn : authModal === 'register' ? t.auth.registerBtn : t.auth.savePrefs}
          </Button>
        </form>
      </div>
    </div>
  );
}
