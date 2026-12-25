import type { Trip } from '../../../shared/types.ts';

const text = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
const stamp = (date: string, m: number) => `${date.replace(/-/g, '')}T${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;

export function toCalendar(trip: Trip): string {
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const events = trip.days.flatMap((d) => d.stops.map((s) => [
    'BEGIN:VEVENT', `UID:${trip.id}-${s.placeId}@tourist-guide`, `DTSTAMP:${now}`, `DTSTART:${stamp(d.date, s.arrive)}`, `DTEND:${stamp(d.date, s.leave)}`,
    `SUMMARY:${text(s.name)}`, `DESCRIPTION:${text(s.fact)}`, `GEO:${s.lat};${s.lng}`, 'END:VEVENT',
  ].join('\r\n')));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tourist Guide//EN', ...events, 'END:VCALENDAR'].join('\r\n');
}

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
