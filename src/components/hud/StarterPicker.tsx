import { MapPin, Sparkles } from 'lucide-react';
import { STARTER_MCS } from '@/data/starterMcs';
import { TRAITS } from '@/data/traits';
import { CORE_STAT_KEYS, type MCTemplate } from '@/types/game';
import { formatPeso } from '@/lib/utils';
import { audioEngine } from '@/audio';
import { McPortrait } from '@/sprites/McPortrait';
import { McSprite } from '@/sprites/McSprite';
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
      <div className="grid grid-cols-2 gap-2 min-[390px]:grid-cols-4" role="group" aria-labelledby="starter-heading">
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
              className={`flex min-w-0 flex-col items-center gap-1 rounded-md border p-2 text-center transition-colors cursor-pointer ${
                active
                  ? 'border-gold bg-secondary shadow-sm'
                  : 'border-border bg-background/50 hover:border-gold/50 hover:bg-secondary/50'
              }`}
            >
              <div className="flex h-14 items-end justify-center">
                <McPortrait appearance={mc.appearance} anim={active ? 'hype' : 'idle'} />
              </div>
              <div>
                <div className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground leading-tight">
                  {mc.stageName}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {ARCHETYPE_LABELS[mc.archetype]}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-md border border-border bg-card px-3 py-3 sm:px-4">
        <div className="flex items-start gap-3">
          <div className="starter-preview">
            <McPortrait appearance={selectedStarter.appearance} />
            <McSprite appearance={selectedStarter.appearance} anim="hype" scale={3} shadow />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-[family-name:var(--font-pixel)] text-base text-gold">
                {selectedStarter.stageName}
              </h3>
              <Badge variant="teal">OVR {starterOvr}</Badge>
              <Badge variant="outline">{ARCHETYPE_LABELS[selectedStarter.archetype]}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>{selectedStarter.name}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-teal" />
                {selectedStarter.hometown}
              </span>
              <span className="tabular-nums">Salary {formatPeso(selectedStarter.askingSalary)}/wk</span>
            </div>
            <p className="text-sm leading-relaxed text-foreground">{selectedStarter.bio}</p>
            <div className="flex flex-wrap gap-1.5">
              {selectedStarter.traits.map((tid) => {
                const trait = TRAITS[tid];
                if (!trait) return null;
                return (
                  <Badge
                    key={tid}
                    variant={trait.polarity === 'positive' ? 'gold' : 'crimson'}
                  >
                    <Sparkles className="h-3 w-3" />
                    {trait.name}
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>

        <details className="mt-3 border-t border-border pt-2">
          <summary className="cursor-pointer text-sm text-teal">Stats and signature bar</summary>
          <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-3">
            {CORE_STAT_KEYS.map((key) => (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-[family-name:var(--font-game)] text-muted-foreground">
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
                  heightClass="h-1.5"
                />
              </div>
            ))}
          </div>

          {selectedStarter.signatureLines[0] && (
            <blockquote className="mt-3 rounded border border-border/80 bg-background/70 px-3 py-2 text-sm italic text-foreground">
              “{selectedStarter.signatureLines[0]}”
            </blockquote>
          )}
        </details>
      </div>
    </>
  );
}
