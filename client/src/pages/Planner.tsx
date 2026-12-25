import { useEffect, useState } from 'react';
import { AgentTimeline } from '../components/AgentTimeline.tsx';
import { Assistant } from '../components/Assistant.tsx';
import { CityMap } from '../components/CityMap.tsx';
import { ItineraryView } from '../components/ItineraryView.tsx';
import { TripForm } from '../components/TripForm.tsx';
import { Button } from '../components/ui.tsx';
import { useApp } from '../state.tsx';

const NONE: never[] = [];

export function Planner({ onPick }: { onPick: (id: number) => void }) {
  const { run, trip, openTrip, cancel, offline, form, t } = useApp();
  const [active, setActive] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  useEffect(() => { setActive(null); setHovered(null); scrollTo({ top: 0 }); }, [trip?.id]);
  const running = run.status === 'running';

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col-reverse lg:grid lg:grid-cols-[52%_48%]">
      <div className="print-full px-4 py-6 lg:px-6">
        {trip ? (
          <>
            <div className="no-print mb-4 flex items-center justify-between">
              <Button kind="plain" onClick={() => openTrip(null)}>{t.planner.planAnother}</Button>
              {run.steps.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPick(run.steps[0]!.id)}
                  className="text-sm font-semibold text-cobalt hover:underline"
                >
                  {t.planner.pipelineBtn} ({run.steps.length})
                </button>
              )}
            </div>
            <ItineraryView
              active={active}
              hovered={hovered}
              onSelect={setActive}
              onHover={setHovered}
              onInspect={run.steps.length ? () => onPick(run.steps[0]!.id) : undefined}
            />
            <Assistant />
            {run.steps.length > 0 && (
              <details className="no-print mt-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <summary className="cursor-pointer text-base font-semibold text-ink">
                  {t.planner.pipelineBtn} ({run.steps.length} steps)
                </summary>
                <div className="mt-4"><AgentTimeline onPick={onPick} /></div>
              </details>
            )}
          </>
        ) : running ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h1 className="text-2xl font-bold text-ink">{t.planner.workingTitle}</h1>
            <p className="mt-1 mb-6 text-sm text-soft">{t.planner.workingSub}</p>
            <AgentTimeline onPick={onPick} />
            <Button kind="plain" className="mt-6" onClick={cancel}>{t.planner.cancel}</Button>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <TripForm />
          </div>
        )}
      </div>

      <div className={`no-print h-[42dvh] px-4 pt-4 lg:sticky lg:top-[64px] lg:h-[calc(100dvh-76px)] lg:py-6 lg:pr-6 lg:pl-0 ${trip ? '' : 'max-lg:hidden'}`}>
        <div className="h-full w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <CityMap
            city={trip ? (trip.cityLabel || trip.request.city) : form.city}
            center={trip?.center}
            days={trip ? trip.days : NONE}
            currency={trip?.request.currency ?? form.currency}
            active={active}
            hovered={hovered}
            onSelect={setActive}
            offline={offline}
          />
        </div>
      </div>
    </div>
  );
}
