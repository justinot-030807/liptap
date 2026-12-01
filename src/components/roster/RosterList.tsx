import { getMcOverall } from '@/engine';
import { audioEngine } from '@/audio';
import { McSprite } from '@/sprites';
import { Badge, Progress } from '@/components/ui';
import { ARCHETYPE_LABELS } from '@/components/ui/gameLabels';
import type { GameState, MC } from '@/types/game';
import { McDossier } from './McDossier';
import { McMood } from './McMood';

interface RosterListProps {
  state: GameState;
  signedMcs: MC[];
  activeMc: MC | null;
  busyMcIds: Set<string>;
  onSelectMc: (id: string) => void;
  onGoToShop: () => void;
  onActionFeedback: (ok: boolean, message: string) => void;
}

export function RosterList({ state, signedMcs, activeMc, busyMcIds, onSelectMc, onGoToShop, onActionFeedback }: RosterListProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
      {/* Roster List Cards */}
      <div className="min-w-0 space-y-2.5 lg:col-span-5">
        {signedMcs.map((mc) => {
          const selected = mc.id === activeMc?.id;
          const isTraining = busyMcIds.has(mc.id);
          const ovr = getMcOverall(mc, state);

          return (
            <button
              key={mc.id}
              type="button"
              onClick={() => {
                audioEngine.playSfx('click');
                onSelectMc(mc.id);
              }}
              aria-pressed={selected}
              className={`flex w-full items-center gap-3 rounded-md border-2 p-3 text-left transition-colors cursor-pointer ${
                selected
                  ? 'border-gold bg-secondary shadow-sm'
                  : 'border-border bg-card hover:border-gold/50 hover:bg-secondary/50'
              }`}
            >
              <div className="flex h-[72px] w-14 shrink-0 items-center justify-center rounded border border-border bg-background/80">
                <McSprite
                  appearance={mc.appearance}
                  anim={isTraining ? 'train' : 'idle'}
                  scale={2}
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                    {mc.stageName}
                  </span>
                  <Badge variant="teal">OVR {ovr}</Badge>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <Badge variant="muted">{ARCHETYPE_LABELS[mc.archetype]}</Badge>
                  {isTraining && <Badge variant="teal">Training</Badge>}
                  {mc.restWeeks > 0 && <Badge variant="warning">Resting</Badge>}
                </div>
                <McMood mc={mc} />

                <div className="flex items-center gap-2 text-[11px] tabular-nums">
                  <Progress
                    value={mc.energy}
                    aria-hidden="true"
                    max={mc.maxEnergy}
                    tone={mc.energy < 25 ? 'crimson' : 'teal'}
                    heightClass="h-1.5"
                    className="flex-1"
                  />
                  <span className="text-muted-foreground">{mc.energy} EN</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected MC Dossier */}
      <div className="min-w-0 lg:col-span-7">
        {activeMc && (
            <McDossier
            key={activeMc.id}
            state={state}
            mc={activeMc}
            isTraining={busyMcIds.has(activeMc.id)}
            canRelease={signedMcs.length > 1}
            onActionFeedback={onActionFeedback}
            onGoToShop={onGoToShop}
            />
        )}
      </div>
    </div>
  );
}
