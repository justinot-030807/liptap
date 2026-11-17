import { useMemo, useState } from 'react';
import { Lock, ShoppingBag, Check } from 'lucide-react';
import { useGame, getMcById } from '@/engine';
import { audioEngine } from '@/audio';
import { GEAR } from '@/data';
import { formatPeso } from '@/lib/utils';
import type { GameState, GearSlot } from '@/types/game';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import { GEAR_SLOT_LABELS, RARITY_TONES, STAT_META } from '@/components/ui/gameLabels';

const SLOT_FILTERS: { id: GearSlot | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mic', label: 'Mics' },
  { id: 'headwear', label: 'Headwear' },
  { id: 'top', label: 'Tops' },
  { id: 'eyewear', label: 'Eyewear' },
  { id: 'chain', label: 'Chains' },
  { id: 'kicks', label: 'Kicks' },
  { id: 'notebook', label: 'Notebooks' },
];

export function GearShopPanel({
  state,
  selectedMcId,
  onActionFeedback,
}: {
  state: GameState;
  selectedMcId: string | null;
  onActionFeedback: (ok: boolean, message: string) => void;
}) {
  const actions = useGame((s) => s.actions);
  const [slotFilter, setSlotFilter] = useState<GearSlot | 'all'>('all');

  const selectedMc = selectedMcId ? getMcById(state, selectedMcId) : undefined;

  const ownedByDef = useMemo(() => {
    const map = new Map<string, { total: number; firstUnequippedId: string | null }>();
    for (const item of Object.values(state.inventory)) {
      const entry = map.get(item.defId) ?? { total: 0, firstUnequippedId: null };
      entry.total += 1;
      if (item.equippedBy === null && !entry.firstUnequippedId) {
        entry.firstUnequippedId = item.id;
      }
      map.set(item.defId, entry);
    }
    return map;
  }, [state.inventory]);

  const items = slotFilter === 'all' ? GEAR : GEAR.filter((g) => g.slot === slotFilter);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {SLOT_FILTERS.map((f) => (
            <Button
              key={f.id}
              variant={slotFilter === f.id ? 'primary' : 'outline'}
              size="xs"
              onClick={() => setSlotFilter(f.id)}
            >
              {f.label}
            </Button>
          ))}
        </div>
        {selectedMc && (
          <Badge variant="teal">Quick-Equip Target: {selectedMc.stageName}</Badge>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {items.map((gear) => {
          const unlocked = state.studio.labelFame >= gear.unlockFame || state.unlocks.gear.includes(gear.id);
          const cantAfford = state.finances.cash < gear.price;
          const ownedInfo = ownedByDef.get(gear.id);

          return (
            <Card key={gear.id} className={!unlocked ? 'opacity-75' : undefined}>
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                        {gear.name}
                      </h3>
                      <div className="text-[11px] text-muted-foreground">
                        {GEAR_SLOT_LABELS[gear.slot]}
                      </div>
                    </div>
                    <Badge variant={RARITY_TONES[gear.rarity]}>{gear.rarity}</Badge>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">{gear.description}</p>

                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {gear.statBonus &&
                      Object.entries(gear.statBonus).map(([k, v]) => (
                        <Badge key={k} variant="teal">
                          +{v} {STAT_META[k as keyof typeof STAT_META]?.short ?? k}
                        </Badge>
                      ))}
                    {gear.hiddenBonus?.crowdAppeal && (
                      <Badge variant="gold">+{gear.hiddenBonus.crowdAppeal} Appeal</Badge>
                    )}
                    {gear.hiddenBonus?.chokeRisk && (
                      <Badge variant="success">{gear.hiddenBonus.chokeRisk}% Choke</Badge>
                    )}
                    {gear.hiddenBonus?.clout && (
                      <Badge variant="gold">+{gear.hiddenBonus.clout} Clout</Badge>
                    )}
                  </div>
                </div>

                <div className="space-y-2 border-t border-border/70 pt-3">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-[family-name:var(--font-game)] text-sm font-bold text-gold">
                      {formatPeso(gear.price)}
                    </span>
                    {ownedInfo && ownedInfo.total > 0 && (
                      <span className="text-teal font-medium">Owned: {ownedInfo.total}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="xs"
                      className="flex-1"
                      disabled={!unlocked || cantAfford}
                      onClick={() => {
                        audioEngine.playSfx('click');
                        const res = actions.buyGear(gear.id);
                        onActionFeedback(
                          res.ok,
                          res.ok ? `Purchased ${gear.name}!` : res.message,
                        );
                      }}
                    >
                      {unlocked ? <ShoppingBag /> : <Lock />}
                      {unlocked ? 'Buy' : `Need ${gear.unlockFame} Fame`}
                    </Button>

                    {selectedMc && ownedInfo?.firstUnequippedId && (
                      <Button
                        variant="teal"
                        size="xs"
                        onClick={() => {
                          audioEngine.playSfx('click');
                          const res = actions.equipGear(selectedMc.id, ownedInfo.firstUnequippedId!);
                          onActionFeedback(
                            res.ok,
                            res.ok
                              ? `Equipped ${gear.name} on ${selectedMc.stageName}.`
                              : res.message,
                          );
                        }}
                      >
                        <Check />
                        Equip
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
