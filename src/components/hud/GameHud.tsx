import { DossierNavigation } from './DossierNavigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  FAST_FORWARD_UNLOCK_MESSAGE,
  getEligibleTournaments,
  getMcById,
  isFastForwardUnlocked,
  useGame,
} from '@/engine';
import { audioEngine, playFeedSfx } from '@/audio';
import { COMBOS_BY_ID, STUDIO_TIERS } from '@/data';
import { ACHIEVEMENTS } from '@/data/career';
import { TICKS_PER_WEEK, type BattleResult, type GameSpeed } from '@/types/game';
import type { GameFeedEvent } from '@/types/actions';
import { formatPeso, formatViews } from '@/lib/utils';
import { Button, ToastStack, type ToastItem } from '@/components/ui';
import { STAT_META, TACTIC_SHORT_LABELS, formatGameDate } from '@/components/ui/gameLabels';
import { PixelIcon, type PixelIconName } from '@/sprites/PixelIcon';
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

function PixelLockGlyph() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="pixelated shrink-0"
      shapeRendering="crispEdges"
    >
      <rect x="5" y="2" width="6" height="2" fill="currentColor" />
      <rect x="4" y="3" width="2" height="4" fill="currentColor" />
      <rect x="10" y="3" width="2" height="4" fill="currentColor" />
      <rect x="3" y="7" width="10" height="7" fill="currentColor" />
      <rect x="4" y="8" width="8" height="5" fill="#ffbe2e" />
      <rect x="7" y="9" width="2" height="2" fill="currentColor" />
      <rect x="7" y="11" width="2" height="1" fill="currentColor" />
    </svg>
  );
}

function PixelInstallGlyph() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="pixelated shrink-0"
      shapeRendering="crispEdges"
    >
      <rect x="4" y="1" width="8" height="14" fill="#2a1d15" />
      <rect x="5" y="2" width="6" height="10" fill="#38a1db" />
      <rect x="7" y="4" width="2" height="4" fill="#fffdf5" />
      <rect x="6" y="7" width="4" height="1" fill="#fffdf5" />
      <rect x="7" y="13" width="2" height="1" fill="#fffdf5" />
    </svg>
  );
}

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
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (item: Omit<ToastItem, 'id'>) => {
      const id = `toast-${++toastCounter.current}`;
      setToasts((prev) => [{ ...item, id }, ...prev].slice(0, 3));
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
  const ffUnlocked = state ? isFastForwardUnlocked(state) : false;
  const rawSpeed = state?.clock.speed ?? 0;
  const speed: GameSpeed = !ffUnlocked && rawSpeed > 1 ? 1 : rawSpeed;
  const hasLiveBattle = Boolean(state?.battles.live);
  const dialogOpen = saveOpen || settingsOpen || notifsOpen || pwa.guideOpen;
  const awardsYear = state?.career.pendingAwardsYear ?? null;
  const hasCareerDialog = awardsYear !== null || Boolean(state?.career.pendingUnlocks.length);
  const careerKey = state && `${state.meta.saveId}:${state.meta.createdAt}`;
  const ffUnlockRef = useRef<{ careerKey: string | null; unlocked: boolean }>({
    careerKey: null,
    unlocked: false,
  });

  useEffect(() => {
    if (!careerKey) return;
    const prev = ffUnlockRef.current;
    if (prev.careerKey === careerKey && !prev.unlocked && ffUnlocked) {
      audioEngine.playSfx('great');
      pushToast({
        title: 'Fast-Forward Unlocked!',
        subtitle: '2x and 3x studio speeds are now available.',
        tone: 'gold',
        emote: 'star',
      });
    }
    ffUnlockRef.current = { careerKey, unlocked: ffUnlocked };
  }, [careerKey, ffUnlocked, pushToast]);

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

  const tierDef = STUDIO_TIERS.find((tier) => tier.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;
  const unreadNotifs = state.notifications.filter((n) => !n.read).length;
  const activeTrainingCount = state.training.active.length;
  const effectiveSpeed: GameSpeed = state.clock.paused ? 0 : speed;
  const weekPct = Math.round((state.clock.tick / TICKS_PER_WEEK) * 100);
  const latestNotif = state.notifications[0];
  const tickerText = latestNotif
    ? `${latestNotif.title}${latestNotif.body ? ` — ${latestNotif.body}` : ''}`
    : `${state.studio.labelName} · ${tierDef.name} · ${
      state.clock.paused ? 'Clock paused' : `Running ${speed}x`
    }`;

  const navItems: {
    id: HudTabId;
    label: string;
    icon: PixelIconName;
    toneClass: string;
    badge?: string;
  }[] = [
    {
      id: 'studio',
      label: t('studio'),
      icon: 'studio',
      toneClass: 'kairo-dock-emerald',
      badge: activeTrainingCount > 0 ? String(activeTrainingCount) : undefined,
    },
    {
      id: 'roster',
      label: t('roster'),
      icon: 'crew',
      toneClass: 'kairo-dock-sky',
      badge: `${state.rosterOrder.length}/${tierDef.maxRoster}`,
    },
    {
      id: 'battle',
      label: t('battle'),
      icon: 'battle',
      toneClass: 'kairo-dock-crimson',
      badge: state.battles.live ? 'LIVE' : undefined,
    },
    {
      id: 'tournament',
      label: t('leagues'),
      icon: 'trophy',
      toneClass: 'kairo-dock-gold',
      badge: eligibleTourneyCount > 0 ? String(eligibleTourneyCount) : undefined,
    },
    {
      id: 'log',
      label: t('almanac'),
      icon: 'log',
      toneClass: 'kairo-dock-teal',
    },
  ];

  const handleSpeedClick = (next: GameSpeed) => {
    if ((next === 2 || next === 3) && !ffUnlocked) return;
    audioEngine.playSfx('click');
    if (next === 0) {
      if (!state.clock.paused) actions.togglePause();
    } else {
      if (state.clock.paused) actions.togglePause();
      actions.setSpeed(next);
    }
  };

  return (
    <div
      className="game-shell relative flex h-dvh w-full flex-col overflow-hidden text-foreground"
      data-battle={hasLiveBattle || undefined}
      data-reduced-motion={state.settings.reducedMotion || undefined}
    >
      <a className="skip-to-game" href="#game-content">{t('skipToContent')}</a>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {verdict && (
          <span key={verdict.id}>
            {t('verdict', {
              winner: verdict.setup.sides[verdict.verdict.winner].displayName,
              split: verdict.verdict.split,
            })}
          </span>
        )}
      </p>

      {/* Ultra-Compact Floating Top Status Strip */}
      <header className="game-hud relative z-30 shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1.5 gap-y-1 px-2 py-1 md:flex md:items-center md:justify-between md:gap-2 md:px-3 md:py-1.5">
          {/* Desktop Label Badge + Cash & Fame */}
          <div className="order-1 flex min-w-0 items-center gap-1.5">
            <div
              className="kairo-pill kairo-pill-teal hidden h-9 max-w-[13rem] px-2.5 text-cream lg:inline-flex"
              title={`${state.studio.labelName} — T${state.studio.tier} ${tierDef.name}`}
            >
              <PixelIcon name="mic" size={14} />
              <span className="truncate font-game text-xs font-bold leading-none text-cream">
                {state.studio.labelName}
              </span>
              <span className="shrink-0 rounded-[4px] bg-ink px-1 py-0.5 font-game text-[10px] font-bold leading-none text-cream">
                T{state.studio.tier}
              </span>
            </div>

            <div className="kairo-pill h-9 min-w-0 px-2 sm:px-2.5">
              <PixelIcon name="cash" size={16} />
              <span className="truncate font-game text-sm font-bold leading-none text-gold tabular-nums sm:text-base">
                {formatPeso(state.finances.cash)}
              </span>
            </div>

            <div className="kairo-pill h-9 shrink-0 px-2 sm:px-2.5">
              <PixelIcon name="fame" size={16} />
              <span className="font-game text-sm font-bold leading-none text-teal tabular-nums sm:text-base">
                {state.studio.labelFame}
              </span>
              <span className="sr-only text-xs font-semibold text-muted-foreground sm:not-sr-only">Fame</span>
            </div>
          </div>

          {/* Calendar Date Pill (tucked cleanly under cash on narrow phones; inline on md+) */}
          <div className={hasLiveBattle ? 'hidden md:flex md:order-2' : 'order-3 flex min-w-0 items-center md:order-2'}>
            <div className="kairo-pill h-8 min-w-0 px-2 md:h-9 md:px-2.5">
              <PixelIcon name="calendar" size={14} />
              <span className="whitespace-nowrap font-game text-xs font-bold leading-none text-foreground tabular-nums sm:text-sm">
                {formatGameDate(state.clock.date)}
              </span>
              <span
                aria-hidden="true"
                className="hidden h-2 w-10 overflow-hidden rounded-[3px] border border-ink bg-[#e8dcc0] min-[420px]:inline-block sm:w-12"
              >
                <span
                  className="block h-full bg-[#148f82] transition-[width] duration-150"
                  style={{ width: `${weekPct}%` }}
                />
              </span>
            </div>
          </div>

          {/* Simulation Speed Group */}
          <div
            className={`items-center overflow-hidden rounded-[6px] border-2 border-ink bg-card shadow-[0_2px_0_var(--ink)] md:order-3 md:ml-auto ${
              hasLiveBattle ? 'hidden md:flex' : 'order-4 flex'
            }`}
            role="group"
            aria-label={t('clock')}
          >
            {(ffUnlocked ? SPEED_OPTIONS : SPEED_OPTIONS.filter((opt) => opt.speed <= 1)).map(({ speed: s, label }, idx) => {
              const active = effectiveSpeed === s;
              const activeCls =
                s === 0
                  ? 'bg-crimson text-cream'
                  : s === 1
                    ? 'bg-emerald text-cream'
                    : s === 2
                      ? 'bg-sky text-cream'
                      : 'bg-primary text-ink';
              return (
                <button
                  key={s}
                  type="button"
                  data-guide-target={s === 1 ? 'clock' : undefined}
                  disabled={hasLiveBattle}
                  onClick={() => handleSpeedClick(s)}
                  aria-label={s === 0 ? t('pause') : label}
                  aria-pressed={active}
                  title={s === 0 ? t('pause') : t('speed', { rate: label })}
                  className={`inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 px-1.5 font-game text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 md:min-h-[34px] md:min-w-[38px] md:px-2 md:text-sm ${
                    idx > 0 ? 'border-l-2 border-ink' : ''
                  } ${
                    active
                      ? `${activeCls} shadow-[inset_0_2px_0_rgba(255,255,255,0.42)]`
                      : 'bg-card text-foreground hover:bg-muted'
                  }`}
                >
                  {s === 0 ? (
                    <PixelIcon name="pause" size={14} />
                  ) : s === 1 ? (
                    <>
                      <span className="hidden lg:inline-flex">
                        <PixelIcon name="play" size={12} />
                      </span>
                      <span aria-hidden="true">{label}</span>
                    </>
                  ) : (
                    <>
                      <span className="hidden lg:inline-flex">
                        <PixelIcon name="fast" size={12} />
                      </span>
                      <span aria-hidden="true">{label}</span>
                    </>
                  )}
                </button>
              );
            })}
            {!ffUnlocked && (
              <button
                type="button"
                disabled={hasLiveBattle}
                onClick={() => {
                  audioEngine.playSfx('click');
                  pushToast({
                    title: 'Fast-Forward Locked',
                    subtitle: FAST_FORWARD_UNLOCK_MESSAGE,
                    tone: 'gold',
                  });
                }}
                aria-label="2x/3x Fast-forward locked — reach T5 Major Label Tower or win Isabuhay"
                title={FAST_FORWARD_UNLOCK_MESSAGE}
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 border-l-2 border-ink bg-muted px-1.5 font-game text-xs font-bold text-ink shadow-[inset_0_2px_0_rgba(255,255,255,0.65)] transition-colors hover:bg-[#eadcb8] disabled:cursor-not-allowed disabled:opacity-45 md:min-h-[34px] md:min-w-[38px] md:px-2 md:text-sm"
              >
                <PixelLockGlyph />
                <span aria-hidden="true" className="hidden text-muted-foreground sm:inline">2x/3x</span>
              </button>
            )}
          </div>

          {/* Right-Corner Utility Icon Buttons */}
          <div className="order-2 flex items-center justify-end gap-1 md:order-4">
            <Button
              variant="outline"
              size="icon-sm"
              className="hidden size-[44px] md:inline-flex md:size-[38px]"
              aria-label={t(state.settings.muted ? 'unmuteAudio' : 'muteAudio')}
              title={t(state.settings.muted ? 'unmuteAudio' : 'muteAudio')}
              onClick={() => {
                const nextMuted = !state.settings.muted;
                actions.updateSettings({ muted: nextMuted });
                audioEngine.applySettings({ ...state.settings, muted: nextMuted });
              }}
            >
              <PixelIcon name={state.settings.muted ? 'sound_off' : 'sound_on'} size={18} />
            </Button>

            <Button
              variant="outline"
              size="icon-sm"
              className="size-[44px] md:size-[38px]"
              aria-label={t('settings')}
              title={t('settings')}
              onClick={() => {
                audioEngine.playSfx('click');
                setSettingsOpen(true);
              }}
            >
              <PixelIcon name="settings" size={18} />
            </Button>

            <Button
              variant="outline"
              size="icon-sm"
              className="relative size-[44px] md:size-[38px]"
              title={t('notifications')}
              onClick={() => {
                audioEngine.playSfx('click');
                setNotifsOpen(true);
              }}
            >
              <PixelIcon name="bell" size={18} />
              <span className="sr-only">{t('notifications')}</span>
              {unreadNotifs > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-[4px] border border-ink bg-crimson px-1 font-game text-[10px] font-bold leading-none text-cream tabular-nums">
                  {unreadNotifs > 9 ? '9+' : unreadNotifs}
                </span>
              )}
              {unreadNotifs > 0 && <span className="sr-only">{t('unread')}</span>}
            </Button>

            <Button
              variant="outline"
              size="icon-sm"
              className="size-[44px] md:size-[38px]"
              aria-label={t('saves')}
              title={t('saves')}
              onClick={() => {
                audioEngine.playSfx('click');
                setSaveOpen(true);
              }}
            >
              <PixelIcon name="save" size={18} />
            </Button>

            {!pwa.isInstalled && (
              <Button
                variant="teal"
                size="xs"
                className="hidden h-[38px] xl:inline-flex"
                onClick={() => {
                  audioEngine.playSfx('click');
                  void pwa.triggerInstall();
                }}
              >
                <PixelInstallGlyph />
                Install
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Live World & Floating Sheet Viewport */}
      <main id="game-content" tabIndex={-1} className="game-content relative min-h-0 w-full flex-1 overflow-hidden">
        <DossierNavigation.Provider value={dossierNavigation}>
          <div
            className={`hud-overlay-slot absolute inset-x-2 z-20 flex flex-col items-center gap-1.5 sm:inset-x-4 ${
              activeTab !== 'studio' ? 'top-14' : 'top-12 md:top-2'
            }`}
          >
            <WeeklyEventDialog
              key={`${state.meta.saveId}:${state.meta.createdAt}`}
              blocked={hasLiveBattle || dialogOpen || hasCareerDialog}
            />
            <TutorialGuide key={'guide:' + careerKey} state={state} />
          </div>
          {children}
        </DossierNavigation.Provider>
      </main>

      {/* Slim Kairosoft News Ticker */}
      {!hasLiveBattle && (
        <div className="kairo-ticker relative z-30 flex h-6 shrink-0 items-center gap-1.5 overflow-hidden px-2.5 text-xs md:mx-auto md:mb-0.5 md:h-6 md:max-w-2xl md:rounded-[5px] md:border-2 md:border-ink">
          <PixelIcon name="star" size={12} />
          <span className="truncate font-game font-semibold tracking-wide text-[#ffe38a]">
            {tickerText}
          </span>
        </div>
      )}

      {/* Bottom Kairosoft Action Dock */}
      <nav
        aria-label={t('mainNav')}
        className="hud-mobile-nav kairo-dock relative z-30 shrink-0 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="kairo-dock-tray mx-auto grid w-full grid-cols-5 gap-1 px-1.5 py-1.5 md:w-fit md:max-w-3xl md:gap-2 md:px-3 md:py-1.5">
          {navItems.map(({ id, label, icon, toneClass, badge }) => {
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
                className={`kairo-dock-btn ${toneClass} relative flex min-h-[48px] min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 px-1 py-1 font-game leading-none disabled:cursor-not-allowed disabled:opacity-45 md:min-h-[44px] md:flex-row md:gap-2 md:px-4`}
              >
                <PixelIcon name={icon} size={18} />
                <span className="max-w-full truncate whitespace-nowrap text-[11px] font-bold tracking-tight sm:text-xs md:text-sm">
                  {label}
                </span>
                {badge && (
                  <span
                    className={`absolute -right-0.5 -top-1.5 rounded-[4px] border border-ink px-1 py-0.5 text-[9px] font-bold leading-none tabular-nums shadow-[0_1px_0_var(--ink)] md:static md:ml-0.5 md:text-[10px] ${
                      badge === 'LIVE'
                        ? 'bg-crimson text-cream'
                        : 'bg-card text-ink'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <ToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        className={hasLiveBattle ? 'top-[calc(3.6rem+env(safe-area-inset-top))] md:top-[calc(3.75rem+env(safe-area-inset-top))]' : undefined}
      />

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
