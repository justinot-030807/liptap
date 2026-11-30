import { useState } from 'react';
import {
  MapPin,
  Sparkles,
  Coffee,
  UserMinus,
  Trophy,
  Eye,
  Swords,
  ShieldAlert,
  Package,
  X,
} from 'lucide-react';
import { getEffectiveStats, getMcOverall, useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { GEAR_BY_ID, TRAITS } from '@/data';
import { formatPeso, formatViews } from '@/lib/utils';
import { McPortrait } from '@/sprites';
import {
  CORE_STAT_KEYS,
  type GameState,
  type GearSlot,
  type MC,
  type OwnedGear,
} from '@/types/game';
import { Badge, Button, Card, CardContent, Progress } from '@/components/ui';
import {
  ARCHETYPE_LABELS,
  GEAR_SLOT_LABELS,
  MOOD_META,
  RARITY_TONES,
  STAT_META,
  TACTIC_SHORT_LABELS,
  formatGameDate,
} from '@/components/ui/gameLabels';

const GEAR_SLOTS: GearSlot[] = ['mic', 'headwear', 'top', 'eyewear', 'chain', 'kicks', 'notebook'];

export interface McDossierProps {
  state: GameState;
  mc: MC;
  isTraining: boolean;
  canRelease: boolean;
  onActionFeedback: (ok: boolean, message: string) => void;
  onGoToShop: () => void;
}

export function McDossier({
  state,
  mc,
  isTraining,
  canRelease,
  onActionFeedback,
  onGoToShop,
}: McDossierProps) {
  const actions = useGame((s) => s.actions);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [equipSlotPicker, setEquipSlotPicker] = useState<GearSlot | null>(null);

  const effective = getEffectiveStats(mc, state);
  const overall = getMcOverall(mc, state);
  const moodMeta = MOOD_META[mc.mood];

  const unequippedInventory = Object.values(state.inventory).filter(
    (item) => item.equippedBy === null,
  );

  const getSlotUnequipped = (slot: GearSlot): OwnedGear[] =>
    unequippedInventory.filter((item) => GEAR_BY_ID[item.defId]?.slot === slot);

  return (
    <Card>
      <CardContent className="p-4 space-y-4">
        {/* Top Hero Strip */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-28 w-24 shrink-0 items-center justify-center rounded-md border border-border bg-background/80">
            <McPortrait
              appearance={mc.appearance}
              anim={isTraining ? 'rap' : mc.restWeeks > 0 ? 'idle' : 'hype'}
              scale={2}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-[family-name:var(--font-pixel)] text-base sm:text-lg text-gold">
                    {mc.stageName}
                  </h2>
                  <Badge variant="teal">OVR {overall}</Badge>
                  <Badge variant="gold">Lv.{mc.level}</Badge>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>{mc.name}</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-teal" />
                    {mc.hometown}
                  </span>
                  <span>{ARCHETYPE_LABELS[mc.archetype]}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={moodMeta.tone}>{moodMeta.label}</Badge>
                {isTraining && <Badge variant="teal">Training</Badge>}
                {mc.restWeeks > 0 && <Badge variant="warning">Resting ({mc.restWeeks}w)</Badge>}
              </div>
            </div>

            <p className="text-xs text-foreground/90 leading-relaxed">{mc.bio}</p>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <Button
                variant="teal"
                size="xs"
                disabled={isTraining || mc.restWeeks > 0 || mc.energy >= mc.maxEnergy}
                onClick={() => {
                  audioEngine.playSfx('click');
                  const res = actions.restMc(mc.id);
                  onActionFeedback(res.ok, res.ok ? `${mc.stageName} is resting up.` : res.message);
                }}
              >
                <Coffee />
                Rest MC
              </Button>

              {confirmRelease ? (
                <div className="flex items-center gap-1">
                  <Button
                    variant="destructive"
                    size="xs"
                    disabled={!canRelease || isTraining}
                    onClick={() => {
                      audioEngine.playSfx('click');
                      const res = actions.releaseMc(mc.id);
                      setConfirmRelease(false);
                      onActionFeedback(res.ok, res.ok ? `Released ${mc.stageName}.` : res.message);
                    }}
                  >
                    Confirm Release
                  </Button>
                  <Button variant="ghost" size="xs" onClick={() => setConfirmRelease(false)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={!canRelease || isTraining}
                  title={!canRelease ? 'Cannot release your last signed MC' : 'Release MC'}
                  onClick={() => setConfirmRelease(true)}
                >
                  <UserMinus className="text-crimson" />
                  Release
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Energy & Hidden / Contract Readout */}
        <div className="grid gap-3 rounded-md border border-border/80 bg-secondary/35 p-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs tabular-nums">
              <span className="text-muted-foreground">Energy</span>
              <span className="font-[family-name:var(--font-game)] font-semibold text-teal">
                {mc.energy} / {mc.maxEnergy}
              </span>
            </div>
            <Progress
              value={mc.energy}
              max={mc.maxEnergy}
              tone={mc.energy < 25 ? 'crimson' : mc.energy < 50 ? 'warning' : 'teal'}
            />
            {mc.contract && (
              <div className="flex flex-wrap gap-x-3 text-[11px] text-muted-foreground tabular-nums pt-0.5">
                <span>Salary: {formatPeso(mc.contract.salary)}/wk</span>
                <span>Cut: {Math.round(mc.contract.revenueShare * 100)}%</span>
                <span>Signed {formatGameDate(mc.contract.signedOn)}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
            <div className="rounded border border-border/70 bg-background/60 p-1.5">
              <div className="text-[11px] text-muted-foreground">Clout</div>
              <div className="font-[family-name:var(--font-game)] text-sm font-bold text-gold">
                {mc.hidden.clout}
              </div>
            </div>
            <div className="rounded border border-border/70 bg-background/60 p-1.5">
              <div className="text-[11px] text-muted-foreground">Appeal</div>
              <div className="font-[family-name:var(--font-game)] text-sm font-bold text-teal">
                {mc.hidden.crowdAppeal}
              </div>
            </div>
            <div className="rounded border border-border/70 bg-background/60 p-1.5">
              <div className="text-[11px] text-muted-foreground">Choke Risk</div>
              <div
                className={`font-[family-name:var(--font-game)] text-sm font-bold ${
                  mc.hidden.chokeRisk > 15 ? 'text-crimson' : 'text-foreground'
                }`}
              >
                {mc.hidden.chokeRisk}%
              </div>
            </div>
          </div>
        </div>

        {/* 6 Core Stats vs Potential Ceiling */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
              Battle Attributes (Base + Bonus / Ceiling)
            </h3>
            <span className="text-[11px] text-muted-foreground tabular-nums">XP {mc.xp}</span>
          </div>
          <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
            {CORE_STAT_KEYS.map((key) => {
              const base = mc.stats[key];
              const eff = effective[key];
              const pot = mc.potential[key];
              const delta = eff - base;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-[family-name:var(--font-game)] text-foreground" title={STAT_META[key].hint}>
                      {STAT_META[key].label}
                    </span>
                    <span>
                      <strong className="text-foreground">{base}</strong>
                      {delta !== 0 && (
                        <span className={delta > 0 ? 'text-teal ml-1' : 'text-crimson ml-1'}>
                          ({delta > 0 ? `+${delta}` : delta})
                        </span>
                      )}
                      <span className="text-muted-foreground"> / {pot}</span>
                    </span>
                  </div>
                  <Progress
                    value={base}
                    bonusValue={Math.max(0, delta)}
                    ceilingValue={pot}
                    max={110}
                    tone="gold"
                    heightClass="h-2"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Career Record */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 text-center text-xs tabular-nums">
          <div className="rounded border border-border bg-background/50 p-2">
            <div className="text-muted-foreground flex items-center justify-center gap-1">
              <Swords className="h-3 w-3 text-teal" />
              W–L
            </div>
            <div className="mt-0.5 font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
              {mc.record.wins}–{mc.record.losses}
            </div>
          </div>
          <div className="rounded border border-border bg-background/50 p-2">
            <div className="text-muted-foreground">3-0 KOs</div>
            <div className="mt-0.5 font-[family-name:var(--font-game)] text-sm font-bold text-gold">
              {mc.record.koWins}
            </div>
          </div>
          <div className="rounded border border-border bg-background/50 p-2">
            <div className="text-muted-foreground flex items-center justify-center gap-1">
              <Trophy className="h-3 w-3 text-gold" />
              Titles
            </div>
            <div className="mt-0.5 font-[family-name:var(--font-game)] text-sm font-bold text-gold">
              {mc.record.championships}
            </div>
          </div>
          <div className="rounded border border-border bg-background/50 p-2">
            <div className="text-muted-foreground">Streak</div>
            <div className="mt-0.5 font-[family-name:var(--font-game)] text-sm font-bold text-teal">
              {mc.record.currentStreak} (Best {mc.record.bestStreak})
            </div>
          </div>
          <div className="rounded border border-border bg-background/50 p-2 col-span-2 sm:col-span-1">
            <div className="text-muted-foreground flex items-center justify-center gap-1">
              <Eye className="h-3 w-3 text-teal" />
              Views
            </div>
            <div className="mt-0.5 font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
              {formatViews(mc.record.totalViews)}
            </div>
          </div>
        </div>

        {/* Traits & Known Tactics */}
        <div className="grid gap-3 sm:grid-cols-2 border-t border-border/70 pt-3">
          <div className="space-y-1.5">
            <h3 className="font-[family-name:var(--font-game)] text-xs font-bold text-muted-foreground">
              Traits
            </h3>
            {mc.traits.length === 0 ? (
              <p className="text-xs text-muted-foreground">No traits unlocked yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {mc.traits.map((tid) => {
                  const trait = TRAITS[tid];
                  if (!trait) return null;
                  return (
                    <Badge
                      key={tid}
                      variant={trait.polarity === 'positive' ? 'gold' : 'crimson'}
                      title={trait.description}
                    >
                      {trait.polarity === 'positive' ? (
                        <Sparkles className="h-3 w-3" />
                      ) : (
                        <ShieldAlert className="h-3 w-3" />
                      )}
                      {trait.name}
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <h3 className="font-[family-name:var(--font-game)] text-xs font-bold text-muted-foreground">
              Known Battle Tactics
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {mc.knownTactics.map((tac) => (
                <Badge key={tac} variant={tac === mc.signatureTactic ? 'teal' : 'outline'}>
                  {TACTIC_SHORT_LABELS[tac]}
                  {tac === mc.signatureTactic ? ' ★' : ''}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {/* Equipped Gear Slots */}
        <div className="space-y-2 border-t border-border/70 pt-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground flex items-center gap-1.5">
              <Package className="h-4 w-4 text-gold" />
              Equipped FlipTop Gear
            </h3>
            <Button variant="outline" size="xs" onClick={onGoToShop}>
              Open Gear Shop
            </Button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {GEAR_SLOTS.map((slot) => {
              const ownedId = mc.equippedGear[slot];
              const owned = ownedId ? state.inventory[ownedId] : undefined;
              const def = owned ? GEAR_BY_ID[owned.defId] : undefined;
              const available = getSlotUnequipped(slot);
              const pickerOpen = equipSlotPicker === slot;

              return (
                <div
                  key={slot}
                  className="rounded border border-border bg-background/55 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-[family-name:var(--font-game)] text-xs text-muted-foreground">
                      {GEAR_SLOT_LABELS[slot]}
                    </span>
                    <div className="flex items-center gap-1">
                      {def && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            audioEngine.playSfx('click');
                            const res = actions.unequipGear(mc.id, slot);
                            onActionFeedback(res.ok, res.ok ? `Unequipped ${def.name}.` : res.message);
                          }}
                        >
                          <X className="h-3 w-3" />
                          Remove
                        </Button>
                      )}
                      {available.length > 0 && (
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => setEquipSlotPicker(pickerOpen ? null : slot)}
                        >
                          {pickerOpen ? 'Close' : `Equip (${available.length})`}
                        </Button>
                      )}
                    </div>
                  </div>

                  {def ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                        {def.name}
                      </span>
                      <Badge variant={RARITY_TONES[def.rarity]}>{def.rarity}</Badge>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      {available.length > 0
                        ? `${available.length} unequipped item available`
                        : 'Empty slot — buy gear in the Shop'}
                    </div>
                  )}

                  {pickerOpen && available.length > 0 && (
                    <div className="space-y-1 border-t border-border/60 pt-2">
                      {available.map((item) => {
                        const itemDef = GEAR_BY_ID[item.defId];
                        if (!itemDef) return null;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              audioEngine.playSfx('click');
                              const res = actions.equipGear(mc.id, item.id);
                              setEquipSlotPicker(null);
                              onActionFeedback(
                                res.ok,
                                res.ok ? `Equipped ${itemDef.name} on ${mc.stageName}!` : res.message,
                              );
                            }}
                            className="flex w-full items-center justify-between rounded border border-border/80 bg-card px-2 py-1 text-left text-xs hover:border-gold cursor-pointer"
                          >
                            <span className="font-[family-name:var(--font-game)] text-foreground">
                              {itemDef.name}
                            </span>
                            <span className="text-teal">Equip</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
