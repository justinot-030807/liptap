import { lazy, useContext, useEffect, useMemo, useState } from 'react';
import { DossierNavigation } from '@/components/hud/DossierNavigation';
import {
  Users,
  ShoppingBag,
  UserPlus,
  PlaySquare,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { getMcById, useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { STUDIO_TIERS } from '@/data';
import { Button, Card, CardContent } from '@/components/ui';
import { GearShopPanel } from './GearShopPanel';
import { ScoutingPanel } from './ScoutingPanel';
import { useText } from '@/i18n';
import { ContextTip } from '@/components/ui/ContextTip';
import { ListBoundary, ListFeedback } from '@/components/ui/ListFeedback';

const RosterList = lazy(() => import('./RosterList').then(({ RosterList }) => ({ default: RosterList })));
const VideosPanel = lazy(() => import('./VideosPanel').then(({ VideosPanel }) => ({ default: VideosPanel })));

type RosterSubTab = 'roster' | 'gear' | 'scouting' | 'videos';

export function RosterView({ initialMcId = null }: { initialMcId?: string | null }) {
  const t = useText();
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
          <div className="flex flex-wrap items-center gap-x-2">
            <h1 className="game-page-title">{t('crew')}</h1>
            <ContextTip topic={t(subTab === 'gear' ? 'gear' : 'roster')}>
              {t(subTab === 'gear' ? 'tipGear' : 'tipRoster')}
            </ContextTip>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {t('rosterSlots', { count: signedMcs.length, total: tierDef.maxRoster })}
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
          ).map(({ id, icon: Icon }) => (
            <Button
              key={id}
              variant={subTab === id ? 'primary' : 'outline'}
              size="sm"
              aria-pressed={subTab === id}
              data-guide-target={id === 'scouting' ? 'scout' : undefined}
              className="min-w-0 flex-col gap-1 px-0.5 py-2 sm:flex-row sm:px-3"
              onClick={() => {
                audioEngine.playSfx('click');
                setSubTab(id);
                setFeedback(null);
              }}
            >
              <Icon />
              {t(id === 'scouting' ? 'scout' : id)}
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
            {t('dismiss')}
          </button>
        </div>
      )}

      {subTab === 'roster' && state.rosterOrder.length !== signedMcs.length && (
        <ListFeedback kind="error">{t('brokenRoster')}</ListFeedback>
      )}
      {subTab === 'roster' && (
        signedMcs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Users className="h-8 w-8 text-muted-foreground/50" />
              <ListFeedback kind="empty">{t('emptyRoster')}</ListFeedback>
              <Button variant="primary" size="sm" onClick={() => setSubTab('scouting')}>
                <UserPlus />
                {t('scoutAgents')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <ListBoundary error={t('brokenRoster')}>
            <RosterList
              state={state}
              signedMcs={signedMcs}
              activeMc={activeMc}
              busyMcIds={busyMcIds}
              onSelectMc={setSelectedMcId}
              onGoToShop={() => setSubTab('gear')}
              onActionFeedback={showFeedback}
            />
          </ListBoundary>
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

      {subTab === 'videos' && <ListBoundary error={t('brokenVideos')}><VideosPanel state={state} /></ListBoundary>}
    </div>
  );
}
