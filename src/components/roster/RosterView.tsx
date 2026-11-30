import { useContext, useEffect, useMemo, useState } from 'react';
import { DossierNavigation } from '@/components/hud/DossierNavigation';
import {
  Users,
  ShoppingBag,
  UserPlus,
  PlaySquare,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { getMcById, getMcOverall, useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { STUDIO_TIERS } from '@/data';
import { McSprite } from '@/sprites';
import { Badge, Button, Card, CardContent, Progress } from '@/components/ui';
import { ARCHETYPE_LABELS } from '@/components/ui/gameLabels';
import { McDossier } from './McDossier';
import { GearShopPanel } from './GearShopPanel';
import { ScoutingPanel } from './ScoutingPanel';
import { VideosPanel } from './VideosPanel';
import { McMood } from './McMood';

type RosterSubTab = 'roster' | 'gear' | 'scouting' | 'videos';

export function RosterView({ initialMcId = null }: { initialMcId?: string | null }) {
  const state = useGame((s) => s.state);
  const [subTab, setSubTab] = useState<RosterSubTab>('roster');
  const floorMc = useContext(DossierNavigation).mcId;
  const [selectedMcId, setSelectedMcId] = useState(initialMcId ?? floorMc);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const requestedMcId = initialMcId ?? floorMc;

  useEffect(() => {
    if (requestedMcId) {
      setSelectedMcId(requestedMcId);
      setSubTab('roster');
    }
  }, [requestedMcId]);

  const signedMcs = useMemo(() => {
    if (!state) return [];
    return state.rosterOrder
      .map((id) => getMcById(state, id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
  }, [state]);

  const activeMc = useMemo(() => {
    if (signedMcs.length === 0) return null;
    return signedMcs.find((m) => m.id === selectedMcId) ?? signedMcs[0]!;
  }, [signedMcs, selectedMcId]);

  const busyMcIds = useMemo(
    () => new Set(state?.training.active.map((s) => s.mcId) ?? []),
    [state?.training.active],
  );

  if (!state) return null;

  const tierDef = STUDIO_TIERS.find((t) => t.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;

  const showFeedback = (ok: boolean, message: string) => {
    setFeedback({ ok, message });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="game-page-title">
            Your crew
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {signedMcs.length} of {tierDef.maxRoster} roster slots filled
          </p>
        </div>

        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Roster sections">
          {(
            [
              {
                id: 'roster',
                label: 'Roster',
                icon: Users,
              },
              { id: 'gear', label: 'Gear', icon: ShoppingBag },
              { id: 'scouting', label: 'Scout', icon: UserPlus },
              { id: 'videos', label: 'Videos', icon: PlaySquare },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <Button
              key={id}
              variant={subTab === id ? 'primary' : 'outline'}
              size="sm"
              aria-pressed={subTab === id}
              className="min-w-0 flex-col gap-1 px-0.5 py-2 sm:flex-row sm:px-3"
              onClick={() => {
                audioEngine.playSfx('click');
                setSubTab(id);
                setFeedback(null);
              }}
            >
              <Icon />
              {label}
            </Button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
            feedback.ok
              ? 'border-teal/60 bg-teal/10 text-teal'
              : 'border-crimson/60 bg-crimson/10 text-crimson'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="min-h-11 px-2 text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {subTab === 'roster' && (
        signedMcs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Users className="h-8 w-8 text-muted-foreground/50" />
              <p className="font-[family-name:var(--font-game)] text-base text-foreground">
                No signed MCs on your roster
              </p>
              <Button variant="primary" size="sm" onClick={() => setSubTab('scouting')}>
                <UserPlus />
                Scout Free Agents
              </Button>
            </CardContent>
          </Card>
        ) : (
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
                      setSelectedMcId(mc.id);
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
                  onActionFeedback={showFeedback}
                  onGoToShop={() => setSubTab('gear')}
                />
              )}
            </div>
          </div>
        )
      )}

      {subTab === 'gear' && (
        <GearShopPanel
          state={state}
          selectedMcId={activeMc?.id ?? null}
          onActionFeedback={showFeedback}
        />
      )}

      {subTab === 'scouting' && (
        <ScoutingPanel state={state} onActionFeedback={showFeedback} />
      )}

      {subTab === 'videos' && <VideosPanel state={state} />}
    </div>
  );
}
