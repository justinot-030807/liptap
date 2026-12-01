import { DossierNavigation } from './DossierNavigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Building2,
  Users,
  Mic,
  Trophy,
  BookOpen,
  Pause,
  Play,
  FastForward,
  Volume2,
  VolumeX,
  Bell,
  Save,
  Smartphone,
  SlidersHorizontal,
  Coins,
  Flame,
  Calendar,
} from 'lucide-react';
import { useGame, getEligibleTournaments, getMcById } from '@/engine';
import { audioEngine, playFeedSfx } from '@/audio';
import { COMBOS_BY_ID, STUDIO_TIERS } from '@/data';
import { ACHIEVEMENTS } from '@/data/career';
import { TICKS_PER_WEEK, type BattleResult, type GameSpeed } from '@/types/game';
import type { GameFeedEvent } from '@/types/actions';
import { formatPeso, formatViews } from '@/lib/utils';
import { Button, Badge, ToastStack, type ToastItem } from '@/components/ui';
import { STAT_META, TACTIC_SHORT_LABELS, formatGameDate } from '@/components/ui/gameLabels';
import { SaveLoadModal } from './SaveLoadModal';
import { SettingsAudioModal } from './SettingsAudioModal';
import { NotificationsDrawer } from './NotificationsDrawer';
import { usePwaInstall } from './usePwaInstall';
import { PwaInstallGuideModal } from './PwaInstallGuideModal';
import { WeeklyEventDialog } from './WeeklyEventDialog';
import { ProgressionUnlocks } from '@/components/tournament/ProgressionUnlocks';
import { YearEndAwards } from '@/components/tournament/YearEndAwards';
import { useDocumentPreferences, useText } from '@/i18n';
import { TutorialGuide } from './TutorialGuide';
import { usePageVisible } from '@/lib/pageActivity';

export type HudTabId = 'studio' | 'roster' | 'battle' | 'tournament' | 'log';

export interface GameHudProps {
  activeTab: HudTabId;
  onTabChange: (tab: HudTabId) => void;
  children: ReactNode;
  /** Set true if a parent shell already advances `useGame.getState().actions.tick()`. */
  disableClockLoop?: boolean;
}

const SPEED_OPTIONS: { speed: GameSpeed; label: string }[] = [
  { speed: 0, label: 'Pause' },
  { speed: 1, label: '1x' },
  { speed: 2, label: '2x' },
  { speed: 3, label: '3x' },
];

const TICK_INTERVAL_MS: Record<1 | 2 | 3, number> = {
  1: 900,
  2: 450,
  3: 300,
};

export function GameHud({
  activeTab,
  onTabChange,
  children,
  disableClockLoop = false,
}: GameHudProps) {
  const t = useText();
  useDocumentPreferences();
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);
  const feedLen = useGame((s) => s.feed.length);
  const drainFeed = useGame((s) => s.drainFeed);

  const pwa = usePwaInstall();
  const [floorMc, setFloorMc] = useState<string | null>(null);
  const dossierNavigation = useMemo(() => ({
    mcId: floorMc,
    open: (id: string) => {
      setFloorMc(id);
      onTabChange('roster');
    },
  }), [floorMc, onTabChange]);
  const achievementQueue = useRef<{ careerId: string; ids: string[] }>({ careerId: '', ids: [] });
  useEffect(() => { if (activeTab !== 'roster') setFloorMc(null); }, [activeTab]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [verdict, setVerdict] = useState<BattleResult | null>(null);
  const toastCounter = useRef(0);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (item: Omit<ToastItem, 'id'>) => {
      const id = `toast-${++toastCounter.current}`;
      setToasts((prev) => [{ ...item, id }, ...prev].slice(0, 4));
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast],
  );

  // The career clock waits during battles and while the player is in a dialog.
  const hasCareer = Boolean(state);
  const visible = usePageVisible();
  const paused = state?.clock.paused ?? true;
  const speed = state?.clock.speed ?? 0;
  const hasLiveBattle = Boolean(state?.battles.live);
  const dialogOpen = saveOpen || settingsOpen || notifsOpen || pwa.guideOpen;
  const awardsYear = state?.career.pendingAwardsYear ?? null;
  const hasCareerDialog = awardsYear !== null || Boolean(state?.career.pendingUnlocks.length);
  const careerKey = state && `${state.meta.saveId}:${state.meta.createdAt}`;

  useEffect(() => {
    if (careerKey && document.scrollingElement) document.scrollingElement.scrollTop = 0;
  }, [careerKey]);

  useEffect(() => {
    if (!visible || disableClockLoop || !hasCareer || paused || speed === 0 || hasLiveBattle || dialogOpen) return;
    const ms = TICK_INTERVAL_MS[speed];
    const timer = window.setInterval(() => {
      if (!document.hidden && !document.querySelector('dialog[open]')) {
        useGame.getState().actions.tick(1);
      }
    }, ms);
    return () => window.clearInterval(timer);
  }, [visible, disableClockLoop, hasCareer, paused, speed, hasLiveBattle, dialogOpen]);

  // Drain engine feed events into floating Kairosoft alerts & audio SFX.
  useEffect(() => {
    if (!state) return;
    const careerId = `${state.meta.saveId}:${state.meta.createdAt}`;
    if (achievementQueue.current.careerId !== careerId) achievementQueue.current = { careerId, ids: [] };
    const events: GameFeedEvent[] = feedLen > 0 ? drainFeed() : [];
    let playedUnlock = false;
    for (const ev of events) {
      if (ev.type !== 'unlock') playFeedSfx(ev);
      switch (ev.type) {
        case 'combo': {
          const mc = getMcById(state, ev.mcId);
          const combo = COMBOS_BY_ID[ev.comboId];
          pushToast({
            title: `COMBO: ${combo?.name ?? ev.comboId}`,
            subtitle: `${mc?.stageName ?? 'MC'} discovered a new drill combo!`,
            tone: 'gold',
            emote: 'idea',
          });
          break;
        }
        case 'level_up': {
          const mc = getMcById(state, ev.mcId);
          pushToast({
            title: `${mc?.stageName ?? 'MC'} Level Up!`,
            subtitle: `Reached Level ${ev.level}.`,
            tone: 'teal',
            emote: 'star',
          });
          break;
        }
        case 'training_done': {
          const mc = getMcById(state, ev.result.mcId);
          const gains = Object.entries(ev.result.gains)
            .filter(([, value]) => (value ?? 0) > 0)
            .map(([key, value]) => `+${value} ${STAT_META[key as keyof typeof STAT_META]?.short ?? key}`);
          if (ev.result.newTactic) gains.push(`Learned ${TACTIC_SHORT_LABELS[ev.result.newTactic]}`);
          pushToast({
            title: ev.result.great ? 'Great rehearsal!' : 'Drill complete',
            subtitle: [mc?.stageName ?? 'MC', ...gains].join(' · '),
            tone: 'teal',
            emote: ev.result.great ? 'star' : 'bars',
          });
          break;
        }
        case 'battle_finished':
          setVerdict(ev.result);
          break;
        case 'video_viral': {
          const video = state.videos[ev.videoId];
          pushToast({
            title: 'Viral Video Milestone!',
            subtitle: `${video?.title ?? 'Battle Upload'} hit ${formatViews(ev.views)} views.`,
            tone: 'gold',
            emote: 'bars',
          });
          break;
        }
        case 'trophy': {
          pushToast({
            title: 'Championship Trophy Awarded!',
            subtitle: 'New hardware added to your Trophy Shelf.',
            tone: 'gold',
            emote: 'star',
          });
          break;
        }
        case 'unlock': {
          if (!playedUnlock) playFeedSfx(ev);
          playedUnlock = true;
          break;
        }
        case 'achievement': {
          achievementQueue.current.ids.push(ev.id);
          break;
        }
        case 'cash': {
          if (Math.abs(ev.delta) >= 500) {
            pushToast({
              title: `${ev.delta >= 0 ? '+' : ''}${formatPeso(ev.delta)}`,
              subtitle: ev.reason,
              tone: ev.delta >= 0 ? 'success' : 'crimson',
              emote: ev.delta >= 0 ? 'cash' : 'drop',
            });
          }
          break;
        }
        default:
          break;
      }
    }
    if (hasCareerDialog || dialogOpen || hasLiveBattle) return;
    const ids = achievementQueue.current.ids.splice(0);
    const earned = ACHIEVEMENTS.filter((item) => ids.includes(item.id) && state.career.achievements[item.id]);
    if (earned.length === 0) return;
    audioEngine.playSfx('great');
    const first = earned[0]!;
    pushToast({
      title: earned.length === 1 ? first.title : `${earned.length} achievements unlocked`,
      subtitle: earned.length === 1 ? `Achievement unlocked · ${first.description}` : earned.map((item) => item.title).join(' · '),
      tone: 'gold',
      emote: 'star',
    });
  }, [feedLen, state, drainFeed, pushToast, hasCareerDialog, dialogOpen, hasLiveBattle]);

  const { mcs, rosterOrder, studio, inventory } = state ?? {};
  const eligibleTourneyCount = useMemo(
    () => (mcs && rosterOrder && studio && inventory
      ? getEligibleTournaments({ mcs, rosterOrder, studio, inventory }).length
      : 0),
    [mcs, rosterOrder, studio, inventory],
  );

  if (!state) return null;

  const tierDef = STUDIO_TIERS.find((t) => t.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;
  const unreadNotifs = state.notifications.filter((n) => !n.read).length;
  const activeTrainingCount = state.training.active.length;
  const effectiveSpeed: GameSpeed = state.clock.paused ? 0 : state.clock.speed;
  const weekPct = Math.round((state.clock.tick / TICKS_PER_WEEK) * 100);

  const navItems: {
    id: HudTabId;
    label: string;
    shortLabel: string;
    icon: typeof Building2;
    badge?: string;
  }[] = [
    {
      id: 'studio',
      label: t('studio'),
      shortLabel: t('studio'),
      icon: Building2,
      badge: activeTrainingCount > 0 ? String(activeTrainingCount) : undefined,
    },
    {
      id: 'roster',
      label: t('rosterGear'),
      shortLabel: t('roster'),
      icon: Users,
      badge: `${state.rosterOrder.length}/${tierDef.maxRoster}`,
    },
    {
      id: 'battle',
      label: t('battles'),
      shortLabel: t('battle'),
      icon: Mic,
      badge: state.battles.live ? 'LIVE' : undefined,
    },
    {
      id: 'tournament',
      label: t('tournaments'),
      shortLabel: t('leagues'),
      icon: Trophy,
      badge: eligibleTourneyCount > 0 ? String(eligibleTourneyCount) : undefined,
    },
    {
      id: 'log',
      label: t('almanacCash'),
      shortLabel: t('almanac'),
      icon: BookOpen,
    },
  ];

  const handleSpeedClick = (next: GameSpeed) => {
    audioEngine.playSfx('click');
    if (next === 0) {
      if (!state.clock.paused) actions.togglePause();
    } else {
      if (state.clock.paused) actions.togglePause();
      actions.setSpeed(next);
    }
  };

  return (
    <div className="game-shell flex min-h-dvh flex-col text-foreground" data-reduced-motion={state.settings.reducedMotion || undefined}>
      <a className="skip-to-game" href="#game-content">{t('skipToContent')}</a>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {verdict && <span key={verdict.id}>{t('verdict', {
          winner: verdict.setup.sides[verdict.verdict.winner].displayName, split: verdict.verdict.split,
        })}</span>}
      </p>
      <header className="game-hud hud-rail bg-card pt-[env(safe-area-inset-top)] md:sticky md:top-0 md:z-30">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-2.5 py-2 md:flex md:flex-wrap md:justify-between md:px-4">
          {/* Label & Tier */}
          <div className="order-1 flex min-w-0 items-center gap-2.5">
            <div className="hidden size-10 shrink-0 items-center justify-center rounded-md border border-teal bg-teal text-cream sm:flex">
              <Mic className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-game text-lg font-bold leading-none text-foreground md:text-xl" title={state.studio.labelName}>
                  {state.studio.labelName}
                </span>
                <Badge variant="muted" className="hidden sm:inline-flex">
                  T{state.studio.tier} · {tierDef.name}
                </Badge>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-teal" />
                  {formatGameDate(state.clock.date)}
                </span>
                <span className="hidden sm:inline-block h-1.5 w-16 overflow-hidden rounded-sm bg-background border border-border/70">
                  <span
                    className="block h-full bg-teal transition-[width] duration-150"
                    style={{ width: `${weekPct}%` }}
                  />
                </span>
              </div>
            </div>
          </div>

          {/* Core Metrics: Cash & Fame */}
          <div className="order-3 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums md:order-2 md:gap-3">
            <div className="flex items-center gap-0.5 rounded bg-secondary/60 px-1 py-0.5 md:gap-1.5 md:px-2.5">
              <Coins className="size-4 shrink-0 text-gold" />
              <span className="font-game text-base font-bold leading-tight text-gold md:text-lg">
                {formatPeso(state.finances.cash)}
              </span>
            </div>
            <div className="flex items-center gap-0.5 rounded bg-sidebar px-1 py-0.5 md:gap-1.5 md:px-2.5">
              <Flame className="size-4 shrink-0 text-teal" />
              <span className="font-game text-base font-bold leading-tight text-teal md:text-lg">
                {state.studio.labelFame}
              </span>
              <span className="sr-only text-xs text-muted-foreground sm:not-sr-only">Fame</span>
            </div>
          </div>

          {/* Speed & Utility Controls */}
          <div className="contents md:order-3 md:flex md:items-center md:justify-end md:gap-2">
            <div
              className="order-4 flex items-center rounded-md border border-border bg-muted"
              role="group"
              aria-label={t('clock')}
            >
              {SPEED_OPTIONS.map(({ speed: s, label }) => {
                const active = effectiveSpeed === s;
                return (
                  <button
                    key={s}
                    type="button"
                    data-guide-target={s === 1 ? 'clock' : undefined}
                    disabled={hasLiveBattle}
                    onClick={() => handleSpeedClick(s)}
                    aria-pressed={active}
                    title={s === 0 ? t('pause') : t('speed', { rate: label })}
                    className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded px-1 font-game text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 md:min-h-9 md:px-2 ${
                      active
                        ? s === 0
                          ? 'bg-crimson text-destructive-foreground'
                          : 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {s === 0 ? (
                      <Pause className="hidden size-3.5 md:block" />
                    ) : s === 1 ? (
                      <Play className="hidden size-3.5 md:block" />
                    ) : (
                      <FastForward className="hidden size-3.5 md:block" />
                    )}
                    <span>{s === 0 ? t('pause') : label}</span>
                  </button>
                );
              })}
            </div>

            <div className="order-2 flex items-center justify-end gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                className="hidden md:inline-flex"
                aria-label={t(state.settings.muted ? 'unmuteAudio' : 'muteAudio')}
                title={t(state.settings.muted ? 'unmuteAudio' : 'muteAudio')}
                onClick={() => {
                  const nextMuted = !state.settings.muted;
                  actions.updateSettings({ muted: nextMuted });
                  audioEngine.applySettings({ ...state.settings, muted: nextMuted });
                }}
              >
                {state.settings.muted ? (
                  <VolumeX className="text-crimson" />
                ) : (
                  <Volume2 className="text-teal" />
                )}
              </Button>

              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t('settings')}
                title={t('settings')}
                onClick={() => {
                  audioEngine.playSfx('click');
                  setSettingsOpen(true);
                }}
              >
                <SlidersHorizontal />
              </Button>

              <Button
                variant="outline"
                size="icon-sm"
                className="relative"
                title={t('notifications')}
                onClick={() => {
                  audioEngine.playSfx('click');
                  setNotifsOpen(true);
                }}
              >
                <Bell aria-hidden="true" />
                <span className="sr-only">{t('notifications')}</span>
                {unreadNotifs > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-crimson px-1 font-[family-name:var(--font-game)] text-[10px] font-bold text-destructive-foreground tabular-nums">
                    {unreadNotifs > 9 ? '9+' : unreadNotifs}
                  </span>
                )}
                {unreadNotifs > 0 && <span className="sr-only">{t('unread')}</span>}
              </Button>

              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t('saves')}
                title={t('saves')}
                onClick={() => {
                  audioEngine.playSfx('click');
                  setSaveOpen(true);
                }}
              >
                <Save />
              </Button>

              {!pwa.isInstalled && (
                <Button
                  variant="teal"
                  size="xs"
                  className="hidden md:inline-flex"
                  onClick={() => {
                    audioEngine.playSfx('click');
                    void pwa.triggerInstall();
                  }}
                >
                  <Smartphone />
                  Install
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <nav
          aria-label={t('mainNav')}
          className="hidden md:block border-t border-border/70 bg-sidebar/90"
        >
          <div className="mx-auto flex max-w-7xl items-center gap-1 px-4 py-1.5">
            {navItems.map(({ id, label, icon: Icon, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-guide-target={id}
                  onClick={() => {
                    audioEngine.playSfx('click');
                    onTabChange(id);
                  }}
                  disabled={hasLiveBattle && !active}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 rounded px-3 py-1.5 font-[family-name:var(--font-game)] text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                    active
                      ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  {badge && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
                        active
                          ? 'bg-cream text-ink'
                          : badge === 'LIVE'
                            ? 'bg-crimson text-destructive-foreground'
                            : 'bg-secondary text-gold'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
            {!pwa.isInstalled && (
              <div className="ml-auto md:hidden">
                <Button variant="ghost" size="xs" aria-label="Install LIPTAP" onClick={() => void pwa.triggerInstall()}>
                  <Smartphone />
                </Button>
              </div>
            )}
          </div>
        </nav>
      </header>

      {/* Main Content Workspace */}
      <main id="game-content" tabIndex={-1} className="game-content mx-auto w-full max-w-7xl flex-1 px-2.5 pt-3 sm:px-4 md:pb-8 md:pt-5">
        <DossierNavigation.Provider value={dossierNavigation}>
          <WeeklyEventDialog
            key={`${state.meta.saveId}:${state.meta.createdAt}`}
            blocked={hasLiveBattle || dialogOpen || hasCareerDialog}
          />
          <TutorialGuide key={'guide:' + careerKey} state={state} />
          {children}
        </DossierNavigation.Provider>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label={t('mainNav')}
        className="hud-mobile-nav fixed inset-x-0 bottom-0 z-30 border-t-2 border-teal bg-sidebar md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5">
          {navItems.map(({ id, shortLabel, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-guide-target={id}
                disabled={hasLiveBattle && !active}
                onClick={() => {
                  audioEngine.playSfx('click');
                  onTabChange(id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-15 flex-col items-center justify-center gap-1 px-0.5 py-1.5 font-game text-sm leading-none transition-colors cursor-pointer disabled:opacity-50 ${
                  active ? 'bg-sidebar-primary text-sidebar-primary-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent'
                }`}
              >
                <div className="relative">
                  <Icon className="size-[22px]" />
                  {badge && (
                    <span className="absolute -right-2.5 -top-1 rounded bg-crimson px-1 text-[9px] leading-tight text-destructive-foreground tabular-nums">
                      {badge}
                    </span>
                  )}
                </div>
                <span className="max-w-full break-words text-center">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <SaveLoadModal open={saveOpen} onClose={() => setSaveOpen(false)} />
      <SettingsAudioModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <NotificationsDrawer open={notifsOpen} onClose={() => setNotifsOpen(false)} />
      <PwaInstallGuideModal open={pwa.guideOpen} onClose={() => pwa.setGuideOpen(false)} />
      {!hasLiveBattle && !dialogOpen && (
        awardsYear !== null ? (
          <YearEndAwards
            key={`${state.meta.saveId}-${awardsYear}`}
            career={state.career}
            year={awardsYear}
            reducedMotion={state.settings.reducedMotion}
            onClose={() => actions.dismissYearEndAwards()}
          />
        ) : state.career.pendingUnlocks.length > 0 && (
          <ProgressionUnlocks unlocks={state.career.pendingUnlocks} onClose={() => actions.acknowledgeUnlocks()} />
        )
      )}
    </div>
  );
}
