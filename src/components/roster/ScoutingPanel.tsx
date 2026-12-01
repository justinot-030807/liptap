import { useMemo } from 'react';
import { MapPin, UserPlus, Users, Sparkles } from 'lucide-react';
import { getMcOverall, useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { MC_POOL_BY_ID, STUDIO_TIERS, TRAITS } from '@/data';
import { formatPeso } from '@/lib/utils';
import { McSprite } from '@/sprites';
import { CORE_STAT_KEYS, type GameState } from '@/types/game';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import { ARCHETYPE_LABELS, STAT_META } from '@/components/ui/gameLabels';
import { useText } from '@/i18n';

export function ScoutingPanel({
  state,
  onActionFeedback,
}: {
  state: GameState;
  onActionFeedback: (ok: boolean, message: string) => void;
}) {
  const t = useText();
  const actions = useGame((s) => s.actions);
  const tierDef = STUDIO_TIERS.find((t) => t.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;
  const rosterFull = state.rosterOrder.length >= tierDef.maxRoster;

  const freeAgents = useMemo(() => {
    return Object.values(state.mcs)
      .filter((m) => m.status === 'free_agent')
      .sort((a, b) => getMcOverall(a, state) - getMcOverall(b, state));
  }, [state]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-teal" />
          <span className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
            {t('scouting')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={rosterFull ? 'crimson' : 'teal'}>
            Roster {state.rosterOrder.length}/{tierDef.maxRoster}
          </Badge>
          {rosterFull && (
            <span className="text-xs text-warning">Upgrade Studio Tier for more slots</span>
          )}
        </div>
      </div>

      {freeAgents.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t('noFreeAgents')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {freeAgents.map((mc) => {
            const ovr = getMcOverall(mc, state);
            const tmpl = MC_POOL_BY_ID[mc.id];
            const signingFee = tmpl?.signingFee ?? mc.level * 1000;
            const salary = tmpl?.askingSalary ?? 500 + mc.level * 200;
            const cantAfford = state.finances.cash < signingFee;

            return (
              <Card key={mc.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded border border-border bg-background/80">
                      <McSprite appearance={mc.appearance} anim="idle" scale={2} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-[family-name:var(--font-game)] text-base font-bold text-gold">
                          {mc.stageName}
                        </h3>
                        <Badge variant="teal">OVR {ovr}</Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                        <span>{mc.name}</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-teal" />
                          {mc.hometown}
                        </span>
                        <span>{ARCHETYPE_LABELS[mc.archetype]}</span>
                      </div>
                      <p className="text-xs text-foreground/85 leading-snug">{mc.bio}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 gap-1.5 text-center text-[11px] tabular-nums">
                    {CORE_STAT_KEYS.map((key) => (
                      <div key={key} className="rounded border border-border/70 bg-secondary/40 py-1">
                        <div className="text-muted-foreground">{STAT_META[key].short}</div>
                        <div className="font-[family-name:var(--font-game)] font-bold text-foreground">
                          {mc.stats[key]}
                        </div>
                      </div>
                    ))}
                  </div>

                  {mc.traits.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {mc.traits.map((tid) => {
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
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                    <div className="text-xs tabular-nums">
                      <span className="text-muted-foreground">{t('signFee')} </span>
                      <strong className={cantAfford ? 'text-crimson' : 'text-gold'}>
                        {formatPeso(signingFee)}
                      </strong>
                      <span className="text-muted-foreground"> · {formatPeso(salary)}/wk</span>
                    </div>

                    <Button
                      variant="primary"
                      size="xs"
                      data-guide-target="sign"
                      disabled={rosterFull || cantAfford}
                      onClick={() => {
                        audioEngine.playSfx('click');
                        const res = actions.signMc(mc.id);
                        onActionFeedback(
                          res.ok,
                          res.ok ? t('signed', { name: mc.stageName }) : res.message,
                        );
                      }}
                    >
                      <UserPlus />
                      {t('signMC')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
