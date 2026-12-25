import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import type { Currency, DayPlan, Stop } from '../../../shared/types.ts';
import { cityTitle, clock, DAY_COLORS, money } from '../lib/format.ts';

const DEFAULT_CENTER: [number, number] = [41.015, 28.979];

interface Props {
  city: string;
  center?: { lat: number; lng: number };
  days: DayPlan[];
  currency?: Currency;
  active: string | null;
  hovered?: string | null;
  onSelect: (id: string) => void;
  offline: boolean;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function popupHtml(stop: Stop, dayIndex: number, stopIndex: number, currency: Currency): string {
  const category = esc(stop.category || stop.interests[0] || 'Point of interest');
  const name = esc(stop.name);
  const fact = esc(stop.fact.slice(0, 180) + (stop.fact.length > 180 ? '…' : ''));
  const addr = stop.address ? `<div style="margin-top:4px;font-size:11px;color:#4a5f75">${esc(stop.address)}</div>` : '';
  const rating = stop.rating ? ` · ★ ${stop.rating}` : '';
  const fallback = `<div style="display:flex;flex-direction:column;justify-content:space-between;height:120px;padding:10px;background:#e6f0f5;border-bottom:1px solid #c9d7e0;color:#10243e"><span style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:#4a5f75">${category}</span><strong style="font-size:14px;line-height:1.2">${name}</strong></div>`;
  const media = stop.photoUrl
    ? `<div style="position:relative;height:128px;background:#e6f0f5;border-bottom:1px solid #c9d7e0;overflow:hidden"><img src="${esc(stop.photoUrl)}" alt="${name}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block" onerror="this.parentElement.outerHTML='${fallback.replace(/'/g, "\\'")}'" /></div>`
    : fallback;
  return `
    <div style="width:248px;font-family:inherit;color:#10243e">
      ${media}
      <div style="padding:10px">
        <div style="font-size:11px;font-weight:600;color:${DAY_COLORS[dayIndex]}">Day ${dayIndex + 1}, Stop ${stopIndex + 1} · ${clock(stop.arrive)}–${clock(stop.leave)}</div>
        <div style="margin-top:2px;font-size:15px;font-weight:700;line-height:1.25">${name}</div>
        <div style="margin-top:2px;font-size:12px;color:#4a5f75">${category} · ${esc(money(stop.cost, currency))}${rating}</div>
        <p style="margin:6px 0 0;font-size:12px;line-height:1.4;color:#10243e">${fact}</p>
        ${addr}
      </div>
    </div>
  `;
}

export function CityMap(props: Props) {
  const [tilesFail, setTilesFail] = useState(false);
  if (props.offline || tilesFail) {
    return (
      <Sketch
        {...props}
        reason={props.offline ? 'Offline route sketch. Distances are to scale, streets are not shown.' : 'Map tiles did not load, so this sketch shows the route.'}
      />
    );
  }
  return <TileMap {...props} onFail={() => setTilesFail(true)} />;
}

function TileMap({ city, center, days, currency = 'EUR', active, hovered, onSelect, onFail }: Props & { onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pins = useRef(new Map<string, L.Marker>());
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    const startAt: [number, number] = center ? [center.lat, center.lng] : DEFAULT_CENTER;
    const m = L.map(box.current!, { zoomControl: false }).setView(startAt, center ? 13 : 3);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    let loaded = 0;
    let failed = 0;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' })
      .on('tileload', () => { loaded++; })
      .on('tileerror', () => { if (++failed > 4 && !loaded) onFail(); })
      .addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const watch = new ResizeObserver(() => m.invalidateSize());
    watch.observe(box.current!);
    return () => { watch.disconnect(); m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    pins.current.clear();
    const all: L.LatLngTuple[] = [];
    days.forEach((d, n) => {
      const color = DAY_COLORS[n % DAY_COLORS.length]!;
      const line = d.stops.map((s): L.LatLngTuple => [s.lat, s.lng]);
      if (line.length > 1) {
        L.polyline(line, { color: 'white', weight: 8, opacity: 0.9 }).addTo(g);
        L.polyline(line, { color, weight: 4 }).addTo(g);
      }
      d.stops.forEach((s, i) => {
        const pin = L.marker([s.lat, s.lng], {
          icon: L.divIcon({ className: '', iconSize: [30, 30], html: `<div class="pin" style="width:30px;height:30px;background:${color}">${i + 1}</div>` }),
          title: s.name,
          alt: `Day ${n + 1}, stop ${i + 1}: ${s.name}`,
        });
        pin.bindPopup(popupHtml(s, n, i, currency), { maxWidth: 260, className: 'poi-popup' });
        pin.on('click', () => select.current(s.placeId)).addTo(g);
        pins.current.set(s.placeId, pin);
        all.push([s.lat, s.lng]);
      });
    });
    if (all.length) m.fitBounds(L.latLngBounds(all).pad(0.16), { maxZoom: 15 });
    else if (center) m.setView([center.lat, center.lng], 13);
    else m.setView(DEFAULT_CENTER, 3);
  }, [city, center?.lat, center?.lng, days, currency]);

  useEffect(() => {
    const highlighted = hovered || active;
    pins.current.forEach((pin, id) => {
      pin.getElement()?.firstElementChild?.classList.toggle('pin-active', id === highlighted);
      pin.setZIndexOffset(id === highlighted ? 1000 : 0);
    });
    const focusPin = highlighted ? pins.current.get(highlighted) : undefined;
    if (focusPin && map.current) {
      if (!map.current.getBounds().pad(-0.1).contains(focusPin.getLatLng())) {
        map.current.panTo(focusPin.getLatLng(), { animate: true, duration: 0.35 });
      }
      if (active && highlighted === active) focusPin.openPopup();
    }
  }, [active, hovered, days]);

  return <div ref={box} role="region" aria-label={`Map of ${cityTitle(city)}`} className="h-full w-full" />;
}

function Sketch({ city, center, days, active, onSelect, reason }: Props & { reason: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const stops = days.flatMap((d, day) => d.stops.map((s, i) => ({ ...s, day, i })));
  const refLat = stops[0]?.lat ?? center?.lat ?? DEFAULT_CENTER[0];
  const shrink = Math.cos((refLat * Math.PI) / 180);
  const xs = stops.map((s) => s.lng * shrink);
  const ys = stops.map((s) => -s.lat);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
  const { w: W, h: H } = size;
  const small = W < 600;
  const k = Math.min((W - (small ? 60 : 190)) / (w || 1e-6), (H - (small ? 110 : 150)) / (h || 1e-6), 90_000);
  const at = (lat: number, lng: number) => [(W - (small ? 0 : 90) - w * k) / 2 + (lng * shrink - x0) * k, (H - h * k) / 2 + (-lat - y0) * k] as const;
  const labels: { x: number; y: number }[] = [];
  return (
    <div ref={box} className="relative h-full w-full overflow-hidden bg-water">
      {!stops.length && (
        <div className="flex h-full flex-col items-center justify-center p-8 text-center">
          <p className="font-mono text-xs tracking-wider text-soft uppercase">Map canvas</p>
          <p className="mt-2 font-display text-2xl font-semibold text-ink">{cityTitle(city)}</p>
          <p className="mt-1 max-w-sm text-sm text-soft">Create a trip plan to plot real coordinates and route legs.</p>
        </div>
      )}
      {W > 0 && stops.length > 0 && (
        <svg width={W} height={H} role="img" aria-label={`Route sketch of ${cityTitle(city)}`}>
          {days.map((d, n) => <polyline key={d.date} points={d.stops.map((s) => at(s.lat, s.lng).join(',')).join(' ')} fill="none" stroke={DAY_COLORS[n % DAY_COLORS.length]} strokeWidth={5} strokeLinejoin="round" />)}
          {stops.map((s) => {
            const [x, y] = at(s.lat, s.lng);
            const left = x > W - 175;
            const free = !small && !labels.some((l) => Math.abs(l.y - y) < 17 && Math.abs(l.x - x) < 150);
            const covered = stops.some((o) => { const [ox, oy] = at(o.lat, o.lng); return o !== s && Math.abs(oy - y) < 22 && (left ? ox < x && ox > x - 150 : ox > x && ox < x + 150); });
            if (free) labels.push({ x, y });
            return (
              <g key={s.placeId} onClick={() => onSelect(s.placeId)} className="cursor-pointer">
                <circle cx={x} cy={y} r={active === s.placeId ? 17 : 13} fill={DAY_COLORS[s.day % DAY_COLORS.length]} stroke="white" strokeWidth={3} />
                <text x={x} y={y + 4.5} textAnchor="middle" fill="white" fontSize={13} fontWeight={700}>{s.i + 1}</text>
                {((free && !covered) || active === s.placeId) && <text x={x + (left ? -20 : 20)} y={y + 5} textAnchor={left ? 'end' : 'start'} fontSize={14} fontWeight={600} fill="#10243e" stroke="#e6f0f5" strokeWidth={4} paintOrder="stroke">{s.name}</text>}
              </g>
            );
          })}
        </svg>
      )}
      {stops.length > 0 && <p className="absolute right-4 bottom-4 left-4 text-sm text-soft">{reason}</p>}
    </div>
  );
}
