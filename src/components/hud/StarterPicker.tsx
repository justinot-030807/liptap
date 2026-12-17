import { STARTER_MCS } from '@/data/starterMcs';
import { TRAITS } from '@/data/traits';
import { CORE_STAT_KEYS, type MCTemplate } from '@/types/game';
import { formatPeso } from '@/lib/utils';
import { audioEngine } from '@/audio';
import { McPortrait } from '@/sprites/McPortrait';
import { McSprite } from '@/sprites/McSprite';
import { PixelIcon } from '@/sprites/PixelIcon';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { ARCHETYPE_LABELS, STAT_META } from '@/components/ui/gameLabels';

export default function StarterPicker({ selectedId, onSelect }: {
  selectedId: string;
  onSelect: (starter: Pick<MCTemplate, 'id' | 'stageName'>) => void;
}) {
  const selectedStarter = STARTER_MCS.find((mc) => mc.id === selectedId) ?? STARTER_MCS[0]!;
  const starterOvr = Math.round(
    CORE_STAT_KEYS.reduce((sum, key) => sum + selectedStarter.stats[key], 0) / CORE_STAT_KEYS.length,
  );

  return (
    <>
      <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-4" role="group" aria-labelledby="starter-heading">
        {STARTER_MCS.map((mc) => {
          const active = mc.id === selectedStarter.id;
          return (
            <button
              key={mc.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                void audioEngine.unlock();
                audioEngine.playSfx('click');
                onSelect({ id: mc.id, stageName: mc.stageName });
              }}
              className={`game-key relative flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-[6px] border-2 border-ink p-2 text-center ${
                active
                  ? 'bg-[#fff3d1] shadow-[inset_0_2px_0_rgba(255,255,255,0.8),inset_0_-3px_0_#ffbe2e,0_3px_0_var(--ink)]'
                  : 'kairo-btn-outline'
              }`}
            >
              {active && (
                <span className="absolute right-1 top-1" aria-hidden="true">
                  <PixelIcon name="star" size={14} />
                </span>
              )}
              <div className="flex h-12 items-end justify-center">
                <McPortrait mcId={mc.id} appearance={mc.appearance} anim={active ? 'hype' : 'idle'} />
              </div>
              <div className="min-w-0 max-w-full">
                <div className="truncate font-game text-xs font-bold leading-tight text-foreground sm:text-sm">
                  {mc.stageName}
                </div>
                <div className="truncate text-[11px] font-medium text-muted-foreground">
                  {ARCHETYPE_LABELS[mc.archetype]}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-[6px] border-2 border-ink bg-muted p-3 shadow-[inset_0_2px_0_rgba(255,255,255,0.6),0_2px_0_var(--ink)]">
        <div className="flex items-start gap-3">
          <div className="starter-preview">
            <McPortrait mcId={selectedStarter.id} appearance={selectedStarter.appearance} />
            <McSprite appearance={selectedStarter.appearance} anim="hype" scale={3} shadow />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <h4 className="font-pixel text-sm font-bold text-gold sm:text-base">
                {selectedStarter.stageName}
              </h4>
              <Badge variant="teal">OVR {starterOvr}</Badge>
              <Badge variant="sky">{ARCHETYPE_LABELS[selectedStarter.archetype]}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{selectedStarter.name}</span>
              <span>{selectedStarter.hometown}</span>
              <span className="tabular-nums">{formatPeso(selectedStarter.askingSalary)}/wk</span>
            </div>
            <p className="text-xs leading-relaxed text-foreground sm:text-sm">{selectedStarter.bio}</p>
            <div className="flex flex-wrap gap-1">
              {selectedStarter.traits.map((tid) => {
                const trait = TRAITS[tid];
                if (!trait) return null;
                return (
                  <Badge
                    key={tid}
                    variant={trait.polarity === 'positive' ? 'gold' : 'crimson'}
                  >
                    <PixelIcon name={trait.polarity === 'positive' ? 'star' : 'flame'} size={12} />
                    {trait.name}
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>

        {/* Compact stat preview */}
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t-2 border-border/50 pt-2.5 sm:grid-cols-3">
          {CORE_STAT_KEYS.map((key) => (
            <div key={key} className="space-y-0.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-game font-bold text-foreground">
                  {STAT_META[key].label}
                </span>
                <span>
                  <strong className="text-foreground">{selectedStarter.stats[key]}</strong>
                  <span className="text-muted-foreground">/{selectedStarter.potential[key]}</span>
                </span>
              </div>
              <Progress
                value={selectedStarter.stats[key]}
                aria-label={STAT_META[key].label}
                ceilingValue={selectedStarter.potential[key]}
                tone="gold"
                heightClass="h-2"
              />
            </div>
          ))}
        </div>

        {selectedStarter.signatureLines[0] && (
          <blockquote className="mt-2.5 rounded-[5px] border-2 border-border bg-card px-2.5 py-1.5 text-xs italic text-foreground">
            “{selectedStarter.signatureLines[0]}”
          </blockquote>
        )}
      </div>
    </>
  );
}
