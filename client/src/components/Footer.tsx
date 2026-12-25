import { NavLink } from 'react-router-dom';
import { useApp } from '../state.tsx';
import { BrandLogo } from './BrandLogo.tsx';

export function Footer() {
  const { t } = useApp();
  return (
    <footer className="no-print border-t border-slate-800 bg-[#0F172A] text-slate-300">
      <div className="mx-auto grid max-w-[1360px] gap-10 px-4 py-12 md:grid-cols-[1.5fr_1fr_1fr] lg:px-6">
        <div>
          <BrandLogo variant="dark" showTagline tagline={t.brand.slogan} />
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">{t.footer.description}</p>
        </div>

        <div>
          <h3 className="font-display text-xs font-bold tracking-wider text-white uppercase">{t.footer.navigation}</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><NavLink to="/" className="transition hover:text-teal-300">{t.nav.dashboard}</NavLink></li>
            <li><NavLink to="/planner" className="transition hover:text-teal-300">{t.nav.planner}</NavLink></li>
            <li><NavLink to="/saved" className="transition hover:text-teal-300">{t.nav.saved}</NavLink></li>
            <li><NavLink to="/lab" className="transition hover:text-teal-300">{t.nav.lab}</NavLink></li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-xs font-bold tracking-wider text-white uppercase">{t.footer.technologies}</h3>
          <ul className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-slate-300">
            {['Google Places API', 'Cloud Translation API', 'Open-Meteo Weather', 'Frankfurter FX', 'Agentic AI Pipeline', 'SQLite'].map((tech) => (
              <li key={tech} className="rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1">{tech}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 lg:px-6">
          <p>© {new Date().getFullYear()} Tourist Guide. {t.footer.rights}</p>
          <p>{t.footer.academic}</p>
        </div>
      </div>
    </footer>
  );
}
