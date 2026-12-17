import { useState } from 'react';
import {
  Building2,
  Users,
  BookOpen,
  Lock,
  Sparkles,
  UserPlus,
  UserMinus,
  ArrowUpCircle,
  CheckCircle2,
} from 'lucide-react';
import { useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { COMBOS, DRILLS_BY_ID, STAFF_ROLES, STUDIO_TIERS, TRAITS } from '@/data';
import { formatPeso } from '@/lib/utils';
import { McSprite } from '@/sprites';
import type { GameState } from '@/types/game';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import { ContextTip } from '@/components/ui/ContextTip';
import { useText } from '@/i18n';

export function StudioUpgradesPanel({
  state,
  onActionFeedback,
}: {
  state: GameState;
  onActionFeedback: (ok: boolean, message: string) => void;
}) {
  const actions = useGame((s) => s.actions);
  const currentTier = STUDIO_TIERS.find((t) => t.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;
  const nextTier = STUDIO_TIERS.find((t) => t.tier === state.studio.tier + 1) ?? null;

  const canAfford = nextTier ? state.finances.cash >= nextTier.upgradeCost : false;
  const hasFame = nextTier ? state.studio.labelFame >= nextTier.requiredFame : false;

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-gold" />
              <h3 className="font-[family-name:var(--font-game)] text-base font-bold text-foreground">
                Current HQ: {currentTier.name}
              </h3>
            </div>
            <Badge variant="gold">Tier {currentTier.tier}/5</Badge>
          </div>
          <p className="text-xs text-muted-foreground">{currentTier.description}</p>

          <div className="grid grid-cols-2 gap-2 text-xs tabular-nums sm:grid-cols-4">
            <div className="rounded border border-border bg-secondary/40 p-2">
              <div className="text-muted-foreground">Floor</div>
              <div className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                {currentTier.gridSize.w}×{currentTier.gridSize.h}
              </div>
            </div>
            <div className="rounded border border-border bg-secondary/40 p-2">
              <div className="text-muted-foreground">Max Stations</div>
              <div className="font-[family-name:var(--font-game)] text-sm font-bold text-teal">
                {currentTier.maxStations}
              </div>
            </div>
            <div className="rounded border border-border bg-secondary/40 p-2">
              <div className="text-muted-foreground">Max Roster</div>
              <div className="font-[family-name:var(--font-game)] text-sm font-bold text-gold">
                {currentTier.maxRoster}
              </div>
            </div>
            <div className="rounded border border-border bg-secondary/40 p-2">
              <div className="text-muted-foreground">Max Staff</div>
              <div className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                {currentTier.maxStaff}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {nextTier ? (
        <Card className="border-gold/50">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-[family-name:var(--font-game)] text-base font-bold text-gold">
                Next Upgrade: {nextTier.name}
              </h3>
              <Badge variant="teal">Tier {nextTier.tier}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">{nextTier.description}</p>

            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="rounded border border-border bg-background/60 p-2">
                <div className="text-muted-foreground">Upgrade Cost</div>
                <div
                  className={`font-[family-name:var(--font-game)] text-sm font-bold ${
                    canAfford ? 'text-gold' : 'text-crimson'
                  }`}
                >
                  {formatPeso(nextTier.upgradeCost)}
                </div>
              </div>
              <div className="rounded border border-border bg-background/60 p-2">
                <div className="text-muted-foreground">Required Label Fame</div>
                <div
                  className={`font-[family-name:var(--font-game)] text-sm font-bold ${
                    hasFame ? 'text-teal' : 'text-crimson'
                  }`}
                >
                  {state.studio.labelFame} / {nextTier.requiredFame} Fame
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              <Badge variant="outline">
                Grid {nextTier.gridSize.w}×{nextTier.gridSize.h}
              </Badge>
              <Badge variant="outline">{nextTier.maxStations} Stations</Badge>
              <Badge variant="outline">{nextTier.maxRoster} MCs</Badge>
              <Badge variant="outline">{nextTier.maxStaff} Staff</Badge>
              {nextTier.tier === 5 && (
                <Badge variant="gold">Unlocks 2x/3x Fast-Forward</Badge>
              )}
            </div>

            <Button
              variant="primary"
              size="sm"
              className="w-full"
              disabled={!canAfford || !hasFame}
              onClick={() => {
                audioEngine.playSfx('click');
                const res = actions.upgradeStudioTier();
                onActionFeedback(
                  res.ok,
                  res.ok ? `Studio upgraded to ${nextTier.name}!` : res.message,
                );
              }}
            >
              <ArrowUpCircle />
              Upgrade to {nextTier.name}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-gold/50">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-gold">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>Your label operates from the pinnacle Major Label Tower! 2x/3x Fast-Forward unlocked.</span>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function StudioStaffPanel({
  state,
  onActionFeedback,
}: {
  state: GameState;
  onActionFeedback: (ok: boolean, message: string) => void;
}) {
  const actions = useGame((s) => s.actions);
  const [confirmFireId, setConfirmFireId] = useState<string | null>(null);
  const tierDef = STUDIO_TIERS.find((t) => t.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;
  const staffFull = state.studio.staff.length >= tierDef.maxStaff;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-teal" />
              Hired Studio Staff
            </h3>
            <Badge variant={staffFull ? 'gold' : 'teal'}>
              {state.studio.staff.length}/{tierDef.maxStaff} Slots
            </Badge>
          </div>

          {state.studio.staff.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No staff hired yet. Beatmakers boost drills, Hype Men keep crowds hot, and Editors multiply YouTube views.
            </p>
          ) : (
            <div className="space-y-2">
              {state.studio.staff.map((st) => {
                const roleDef = STAFF_ROLES[st.role];
                return (
                  <div
                    key={st.id}
                    className="flex flex-col gap-2 rounded border border-border bg-secondary/40 p-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <McSprite appearance={st.appearance} anim="idle" scale={2} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                            {st.nickname}
                          </span>
                          <Badge variant="teal">{roleDef.name}</Badge>
                          <Badge variant="gold">Skill {st.skill}</Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate">“{st.quip}”</p>
                        <div className="text-[11px] text-muted-foreground tabular-nums">
                          {formatPeso(st.salary)}/wk · {roleDef.effectSummary}
                        </div>
                      </div>
                    </div>

                    {confirmFireId === st.id ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="destructive"
                          size="xs"
                          onClick={() => {
                            audioEngine.playSfx('click');
                            const res = actions.fireStaff(st.id);
                            setConfirmFireId(null);
                            onActionFeedback(res.ok, res.ok ? `Released ${st.nickname}.` : res.message);
                          }}
                        >
                          Confirm
                        </Button>
                        <Button variant="ghost" size="xs" onClick={() => setConfirmFireId(null)}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button variant="ghost" size="xs" onClick={() => setConfirmFireId(st.id)}>
                        <UserMinus className="text-crimson" />
                        Release
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-3">
          <h3 className="font-[family-name:var(--font-game)] text-sm font-bold text-gold">
            Staff Hiring Board
          </h3>
          {state.staffCandidates.length === 0 ? (
            <p className="text-xs text-muted-foreground">No staff applicants right now.</p>
          ) : (
            <div className="space-y-2">
              {state.staffCandidates.map((cand, idx) => {
                const roleDef = STAFF_ROLES[cand.role];
                const cantAfford = state.finances.cash < cand.hireFee;
                return (
                  <div
                    key={`${cand.nickname}-${idx}`}
                    className="flex flex-col gap-2 rounded border border-border bg-background/50 p-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <McSprite appearance={cand.appearance} anim="idle" scale={2} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                            {cand.nickname}
                          </span>
                          <Badge variant="outline">{roleDef.name}</Badge>
                          <Badge variant="gold">Lv.{cand.skill}</Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground">{roleDef.effectSummary}</p>
                        <div className="text-[11px] text-muted-foreground tabular-nums">
                          Hire: <span className="text-gold">{formatPeso(cand.hireFee)}</span> ·{' '}
                          {formatPeso(cand.salary)}/wk
                        </div>
                      </div>
                    </div>

                    <Button
                      variant="teal"
                      size="xs"
                      disabled={staffFull || cantAfford}
                      onClick={() => {
                        audioEngine.playSfx('click');
                        const res = actions.hireStaff(idx);
                        onActionFeedback(res.ok, res.ok ? `Hired ${cand.nickname}!` : res.message);
                      }}
                    >
                      <UserPlus />
                      Hire
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function StudioCombosPanel({ state }: { state: GameState }) {
  const t = useText();
  const discovered = new Set(state.training.discoveredCombos);

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-gold" />
            {t('comboBook')}
          </h3>
          <ContextTip topic={t('combos')}>{t('tipCombos')}</ContextTip>
          <Badge variant="gold">
            {discovered.size}/{COMBOS.length} Found
          </Badge>
        </div>
        <div className="space-y-2">
          {COMBOS.map((combo) => {
            const isFound = discovered.has(combo.id);
            const drillA = DRILLS_BY_ID[combo.drillIds[0]];
            const drillB = DRILLS_BY_ID[combo.drillIds[1]];
            return (
              <div
                key={combo.id}
                className={`rounded border p-2.5 space-y-1.5 ${
                  isFound ? 'border-gold/50 bg-secondary/50' : 'border-border bg-background/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                    {isFound ? (
                      <Sparkles className="h-3.5 w-3.5 text-gold" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                    {isFound ? combo.name : '???'}
                  </span>
                  <Badge variant={isFound ? 'gold' : 'muted'}>
                    {isFound ? 'Discovered' : 'Secret'}
                  </Badge>
                </div>

                {isFound ? (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="teal">{drillA?.name ?? combo.drillIds[0]}</Badge>
                      <span className="text-xs text-muted-foreground">+</span>
                      <Badge variant="teal">{drillB?.name ?? combo.drillIds[1]}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{combo.description}</p>
                    {combo.grantsTrait && (
                      <div className="text-[11px] text-gold">
                        Trait: {TRAITS[combo.grantsTrait]?.name ?? combo.grantsTrait}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground italic">Clue: {combo.hint}</p>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
