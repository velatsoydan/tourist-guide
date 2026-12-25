import { useEffect, useState } from 'react';

interface Props {
  photoUrl?: string | null;
  name: string;
  category?: string | null;
  className?: string;
}

export function PlacePhoto({ photoUrl, name, category, className = 'aspect-[16/9] w-full' }: Props) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [photoUrl]);

  if (!photoUrl || failed) {
    return (
      <div className={`flex flex-col justify-between border border-line bg-water p-3 text-ink ${className}`}>
        <span className="font-mono text-[0.7rem] tracking-wider text-soft uppercase">{category || 'Point of interest'}</span>
        <span className="font-display text-base leading-tight font-semibold">{name}</span>
      </div>
    );
  }

  return (
    <img
      src={photoUrl}
      alt={name}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`border border-line bg-water object-cover ${className}`}
    />
  );
}
