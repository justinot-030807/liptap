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
import { TICKS_PER_WEEK, type GameSpeed } from '@/types/game';
import type { GameFeedEvent } from '@/types/actions';
import { formatPeso, formatViews } from '@/lib/utils';
import { Button, Badge, ToastStack, type ToastItem } from '@/components/ui';
import { STAT_META, TACTIC_SHORT_LABELS, formatGameDate } from '@/components/ui/gameLabels';
import { SaveLoadModal } from './SaveLoadModal';
import { SettingsAudioModal } from './SettingsAudioModal';
import { NotificationsDrawer } from './NotificationsDrawer';
import { usePwaInstall } from './usePwaInstall';
import { PwaInstallGuideModal } from './PwaInstallGuideModal';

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
  3: 200,
};

export function GameHud({
  activeTab,
  onTabChange,
  children,
  disableClockLoop = false,
}: GameHudProps) {
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);
  const feedLen = useGame((s) => s.feed.length);
  const drainFeed = useGame((s) => s.drainFeed);

  const pwa = usePwaInstall();
  const [saveOpen, setSaveOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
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

  // Unlock Web Audio on first user interaction and keep settings synced.
  useEffect(() => {
    const unlockOnce = () => {
      void audioEngine.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  useEffect(() => {
    if (state?.settings) {
      audioEngine.applySettings(state.settings);
    }
  }, [state?.settings]);

  // Simulation clock loop (auto-pauses during live battle stage or when speed === 0).
  const paused = state?.clock.paused ?? true;
  const speed = state?.clock.speed ?? 0;
  const hasLiveBattle = Boolean(state?.battles.live);

  useEffect(() => {
    if (disableClockLoop || !state || paused || speed === 0 || hasLiveBattle) return;
    const ms = TICK_INTERVAL_MS[speed];
    const timer = window.setInterval(() => {
      useGame.getState().actions.tick(1);
    }, ms);
    return () => window.clearInterval(timer);
  }, [disableClockLoop, Boolean(state), paused, speed, hasLiveBattle]);

  // Drain engine feed events into floating Kairosoft alerts & audio SFX.
  useEffect(() => {
    if (feedLen === 0 || !state) return;
    const events: GameFeedEvent[] = drainFeed();
    for (const ev of events) {
      playFeedSfx(ev);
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
          if (ev.result.great || ev.result.newTactic) {
            const mc = getMcById(state, ev.result.mcId);
            const gainsText = Object.entries(ev.result.gains)
              .filter(([, val]) => (val ?? 0) > 0)
              .map(([k, val]) => `+${val} ${STAT_META[k as keyof typeof STAT_META]?.short ?? k}`)
              .join(' ');
            const subtitle = ev.result.newTactic
              ? `${mc?.stageName ?? 'MC'} unlocked ${TACTIC_SHORT_LABELS[ev.result.newTactic]}!`
              : `${mc?.stageName ?? 'MC'} nailed a drill${gainsText ? ` (${gainsText})` : ''}.`;
            pushToast({
              title: ev.result.great ? 'GREAT! Training Crit' : 'New Tactic Learned!',
              subtitle,
              tone: 'teal',
              emote: 'star',
            });
          }
          break;
        }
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
          pushToast({
            title: `Unlocked New ${ev.what.toUpperCase()}`,
            subtitle: ev.id.replace(/[-_]/g, ' '),
            tone: 'teal',
            emote: 'idea',
          });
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
  }, [feedLen, state, drainFeed, pushToast]);

  const eligibleTourneyCount = useMemo(
    () => (state ? getEligibleTournaments(state).length : 0),
    [state],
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
      label: 'Studio',
      shortLabel: 'Studio',
      icon: Building2,
      badge: activeTrainingCount > 0 ? String(activeTrainingCount) : undefined,
    },
    {
      id: 'roster',
      label: 'Roster & Gear',
      shortLabel: 'Roster',
      icon: Users,
      badge: `${state.rosterOrder.length}/${tierDef.maxRoster}`,
    },
    {
      id: 'battle',
      label: 'Battles',
      shortLabel: 'Battle',
      icon: Mic,
      badge: state.battles.live ? 'LIVE' : undefined,
    },
    {
      id: 'tournament',
      label: 'Tournaments',
      shortLabel: 'Leagues',
      icon: Trophy,
      badge: eligibleTourneyCount > 0 ? String(eligibleTourneyCount) : undefined,
    },
    {
      id: 'log',
      label: 'Almanac & Cash',
      shortLabel: 'Almanac',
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
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      {/* Top Kairosoft Status Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
          {/* Label & Tier */}
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-gold/50 bg-secondary text-gold">
              <Mic className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-[family-name:var(--font-pixel)] text-xs sm:text-sm text-gold">
                  {state.studio.labelName}
                </span>
                <Badge variant="muted" className="hidden sm:inline-flex">
                  T{state.studio.tier} · {tierDef.name}
                </Badge>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground tabular-nums">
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
          <div className="flex items-center gap-3 sm:gap-4 tabular-nums">
            <div className="flex items-center gap-1.5 rounded border border-border bg-secondary/60 px-2.5 py-1">
              <Coins className="h-3.5 w-3.5 text-gold" />
              <span className="font-[family-name:var(--font-game)] text-sm font-bold text-gold">
                {formatPeso(state.finances.cash)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded border border-border bg-secondary/60 px-2.5 py-1">
              <Flame className="h-3.5 w-3.5 text-teal" />
              <span className="font-[family-name:var(--font-game)] text-sm font-bold text-teal">
                {state.studio.labelFame}
              </span>
              <span className="hidden sm:inline text-xs text-muted-foreground">Fame</span>
            </div>
          </div>

          {/* Speed & Utility Controls */}
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
            <div
              className="flex items-center rounded border border-border bg-background/70 p-0.5"
              role="group"
              aria-label="Simulation speed"
            >
              {SPEED_OPTIONS.map(({ speed: s, label }) => {
                const active = effectiveSpeed === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSpeedClick(s)}
                    aria-pressed={active}
                    title={s === 0 ? 'Pause simulation' : `Set speed ${label}`}
                    className={`inline-flex h-7 items-center gap-1 rounded-sm px-2 font-[family-name:var(--font-game)] text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? s === 0
                          ? 'bg-crimson text-destructive-foreground'
                          : 'bg-gold text-ink'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {s === 0 ? (
                      <Pause className="h-3 w-3" />
                    ) : s === 1 ? (
                      <Play className="h-3 w-3" />
                    ) : (
                      <FastForward className="h-3 w-3" />
                    )}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={state.settings.muted ? 'Unmute audio' : 'Mute audio'}
                title={state.settings.muted ? 'Unmute audio' : 'Mute audio'}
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
                aria-label="Audio & game settings"
                title="Settings"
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
                aria-label={`Notifications (${unreadNotifs} unread)`}
                title="Feed & Alerts"
                onClick={() => {
                  audioEngine.playSfx('click');
                  setNotifsOpen(true);
                }}
              >
                <Bell />
                {unreadNotifs > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-crimson px-1 font-[family-name:var(--font-game)] text-[10px] font-bold text-destructive-foreground tabular-nums">
                    {unreadNotifs > 9 ? '9+' : unreadNotifs}
                  </span>
                )}
              </Button>

              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Save or load career"
                title="Save / Load"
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
          aria-label="Main navigation"
          className="hidden md:block border-t border-border/70 bg-sidebar/90"
        >
          <div className="mx-auto flex max-w-7xl items-center gap-1 px-4 py-1.5">
            {navItems.map(({ id, label, icon: Icon, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    audioEngine.playSfx('click');
                    onTabChange(id);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 rounded px-3 py-1.5 font-[family-name:var(--font-game)] text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-gold text-ink shadow-sm'
                      : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  {badge && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
                        active
                          ? 'bg-ink/20 text-ink'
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
                <Button variant="ghost" size="xs" onClick={() => void pwa.triggerInstall()}>
                  <Smartphone />
                </Button>
              </div>
            )}
          </div>
        </nav>
      </header>

      {/* Main Content Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 pb-24 sm:px-4 md:pb-8">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur-sm md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5">
          {navItems.map(({ id, shortLabel, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  audioEngine.playSfx('click');
                  onTabChange(id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-[family-name:var(--font-game)] transition-colors cursor-pointer ${
                  active ? 'text-gold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {badge && (
                    <span className="absolute -right-2.5 -top-1 rounded bg-crimson px-1 text-[9px] leading-tight text-destructive-foreground tabular-nums">
                      {badge}
                    </span>
                  )}
                </div>
                <span className="truncate">{shortLabel}</span>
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
    </div>
  );
}
