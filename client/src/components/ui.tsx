import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function Button({ kind = 'main', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'main' | 'plain' | 'danger' }) {
  const look = { main: 'bg-cobalt text-white hover:bg-cobalt-deep', plain: 'border border-line bg-white text-ink hover:border-cobalt hover:text-cobalt', danger: 'border border-line bg-white text-tulip hover:border-tulip' }[kind];
  return <button type="button" className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 font-semibold transition-colors disabled:opacity-50 ${look} ${className}`} {...rest} />;
}

export function IconButton({ label, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} className={`grid size-10 place-items-center rounded-md text-soft transition-colors hover:bg-water hover:text-cobalt disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-soft ${className}`} {...rest} />;
}

export function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-11 rounded-md border px-3.5 font-medium transition-colors ${on ? 'border-cobalt bg-cobalt text-white' : 'border-line bg-white hover:border-cobalt'}`}>{children}</button>
  );
}

export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-md border border-line bg-white p-1">
      {options.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={`min-h-9 flex-1 rounded px-3 font-medium transition-colors ${v === value ? 'bg-cobalt text-white' : 'text-soft hover:text-cobalt'}`}>{t}</button>
      ))}
    </div>
  );
}

export function Switch({ label, on, onChange, children }: { label: string; on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-label={label} aria-checked={on} onClick={() => onChange(!on)} className="inline-flex min-h-11 items-center gap-2 font-medium">
      <span className={`relative h-6 w-10 rounded-full transition-colors ${on ? 'bg-cobalt' : 'bg-[#8a9bab]'}`}><span className={`absolute top-1 left-1 size-4 rounded-full bg-white transition-transform ${on ? 'translate-x-4' : ''}`} /></span>
      {children}
    </button>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'bad' | 'warn'; children: ReactNode }) {
  const look = { info: 'border-cobalt bg-water', bad: 'border-tulip bg-[#fbeceb]', warn: 'border-sun bg-[#fdf5e3]' }[tone];
  return <div role={tone === 'bad' ? 'alert' : undefined} className={`border-l-4 px-4 py-3 ${look}`}>{children}</div>;
}
