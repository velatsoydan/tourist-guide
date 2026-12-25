interface Props {
  variant?: 'light' | 'dark';
  showTagline?: boolean;
  tagline?: string;
  compact?: boolean;
}

export function BrandLogo({ variant = 'light', showTagline = false, tagline, compact = false }: Props) {
  const dark = variant === 'dark';
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 30 : 34}
        height={compact ? 30 : 34}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M20 3C11.716 3 5 9.716 5 18C5 28.4 17.6 36.8 19.3 37.9C19.73 38.18 20.27 38.18 20.7 37.9C22.4 36.8 35 28.4 35 18C35 9.716 28.284 3 20 3Z"
          fill={dark ? '#0F766E' : '#0F766E'}
        />
        <circle cx="20" cy="17.5" r="9.5" stroke={dark ? '#CCFBF1' : '#FFFFFF'} strokeWidth="1.4" strokeOpacity="0.45" />
        <path
          d="M20 9.5L22.3 15.2L28 17.5L22.3 19.8L20 25.5L17.7 19.8L12 17.5L17.7 15.2L20 9.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M20 9.5L22.3 15.2L20 17.5V9.5Z"
          fill="#F59E0B"
        />
        <circle cx="20" cy="17.5" r="2.1" fill="#0F766E" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`font-display ${compact ? 'text-base' : 'text-lg'} font-extrabold tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
          Tourist<span className={dark ? 'text-teal-300' : 'text-cobalt'}>Guide</span>
        </span>
        {showTagline && (
          <span className={`mt-0.5 text-[0.68rem] font-medium tracking-wide ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            {tagline ?? 'Plan Smarter. Roam Deeper.'}
          </span>
        )}
      </span>
    </span>
  );
}
