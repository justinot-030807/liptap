import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { DEFAULT_STARTER } from '@/data/defaultStarter';
import { audioEngine } from '@/audio';
import { type NewGameOptions, type SaveSlotId, type SaveSlotSummary } from '@/types/game';
import { formatPeso } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { formatGameDate } from '@/components/ui/gameLabels';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { PixelIcon } from '@/sprites/PixelIcon';
import { KEY_ART } from '@/assets/artManifest';
import {
  updateInterfaceSettings,
  useDocumentPreferences,
  useInterfaceSettings,
  type Language,
} from '@/i18n/settings';
import { useTitleText } from '@/i18n/titleText';
import { hasStoredSaveSlots } from '@/engine/saveKeys';
import { saveFileAccept } from '@/lib/saveDownload';
import { usePwaInstall } from './usePwaInstall';
import type { HudTabId } from './GameHud';

const StarterPicker = lazy(() => import('./StarterPicker'));
const PwaInstallGuideModal = lazy(() => import('./PwaInstallGuideModal').then(
  ({ PwaInstallGuideModal }) => ({ default: PwaInstallGuideModal }),
));

const DIFFICULTIES: {
  id: NewGameOptions['difficulty'];
  name: string;
  note: string;
}[] = [
  { id: 'chill', name: 'Chill', note: 'Extra starting pesos & softer weekly rent.' },
  { id: 'standard', name: 'Standard', note: 'Balanced barangay-to-Araneta grind.' },
  { id: 'hardcore', name: 'Street Hardcore', note: 'Tight funds, ruthless rivals.' },
];

const emptySaveList = {
  saves: [] as SaveSlotSummary[],
  bySlot: new Map<SaveSlotId, SaveSlotSummary>(),
  broken: new Set<SaveSlotId>(),
};

async function getActions() {
  const { useGame } = await import('@/engine/store');
  return useGame.getState().actions;
}

function PixelInstallGlyph() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="pixelated shrink-0"
      shapeRendering="crispEdges"
    >
      <rect x="4" y="1" width="8" height="14" fill="#2a1d15" />
      <rect x="5" y="2" width="6" height="10" fill="#38a1db" />
      <rect x="5" y="2" width="6" height="2" fill="#8ad3f5" />
      <rect x="7" y="4" width="2" height="4" fill="#fffdf5" />
      <rect x="6" y="7" width="4" height="1" fill="#fffdf5" />
      <rect x="7" y="8" width="2" height="1" fill="#ffbe2e" />
      <rect x="7" y="13" width="2" height="1" fill="#fffdf5" />
    </svg>
  );
}

export interface TitleScreenProps {
  onGameStarted?: (tab: HudTabId) => void;
}

export function TitleScreen({ onGameStarted }: TitleScreenProps) {
  const t = useTitleText();
  useDocumentPreferences();
  const language = useInterfaceSettings((settings) => settings.language);
  const fileRef = useRef<HTMLInputElement>(null);
  const formId = useId();
  const pwa = usePwaInstall();

  const [shortcut] = useState(() => new URLSearchParams(window.location.search).get('action'));
  const [storedSaves] = useState(hasStoredSaveSlots);
  const [saveList, setSaveList] = useState(emptySaveList);
  const { saves, broken } = saveList;
  const [newOpen, setNewOpen] = useState(false);
  const [continueOpen, setContinueOpen] = useState(false);
  const [readingSaves, setReadingSaves] = useState(storedSaves);
  const [saveListError, setSaveListError] = useState(false);
  const [saveListAttempts, setSaveListAttempts] = useState(0);
  const [busy, setBusy] = useState(false);
  const [labelName, setLabelName] = useState('Kanto Kings Records');
  const [managerName, setManagerName] = useState('Boss');
  const [difficulty, setDifficulty] = useState<NewGameOptions['difficulty']>('standard');
  const [starter, setStarter] = useState(DEFAULT_STARTER);
  const [error, setError] = useState<string | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const [importing, setImporting] = useState(false);
  const launchTab = shortcut === 'new-battle' ? 'battle' : 'studio';

  useEffect(() => {
    if (!storedSaves) return;
    let cancelled = false;
    void (async () => {
      try {
        const { inspectSaveSlots } = await import('@/engine/persistence');
        if (cancelled) return;
        const list = inspectSaveSlots();
        setSaveList(list);
        if (saveListAttempts === 0 && (shortcut === 'continue' || shortcut === 'new-battle')) {
          const latest = list.bySlot.get('auto') ?? list.saves
            .slice().sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0];
          if (latest && !latest.recovered) {
            const actions = await getActions();
            if (cancelled) return;
            const result = actions.load(latest.slotId);
            if (result.ok) onGameStarted?.(launchTab);
            else {
              setError(result.message);
              setContinueOpen(true);
            }
          } else {
            setContinueOpen(true);
          }
        }
      } catch {
        if (!cancelled) setSaveListError(true);
      } finally {
        if (!cancelled) setReadingSaves(false);
      }
    })();
    return () => { cancelled = true; };
  }, [storedSaves, shortcut, launchTab, onGameStarted, saveListAttempts]);

  const retrySaves = () => {
    setReadingSaves(true);
    setSaveListError(false);
    setSaveListAttempts((attempts) => attempts + 1);
  };

  const handleLaunch = async (replaceAutosave = false) => {
    const cleanLabel = labelName.trim();
    const cleanManager = managerName.trim();
    if (!cleanLabel) {
      setError('Enter a label name before launching your crew.');
      return;
    }
    if (!cleanManager) {
      setError('Enter your manager name.');
      return;
    }
    if (!replaceAutosave && (saveList.bySlot.has('auto') || broken.has('auto') || saveListError)) {
      setConfirmNew(true);
      return;
    }
    setConfirmNew(false);
    setError(null);
    void audioEngine.unlock();
    audioEngine.playSfx('round_bell');

    setBusy(true);
    try {
      const actions = await getActions();
      const res = actions.newGame({
        labelName: cleanLabel,
        managerName: cleanManager,
        starterMcId: starter.id,
        difficulty,
        startPaused: true,
      });
      if (res.ok) onGameStarted?.(launchTab);
      else setError(res.message);
    } catch {
      setError('The career could not start. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSlot = async (slotId: SaveSlotId) => {
    setError(null);
    void audioEngine.unlock();
    audioEngine.playSfx('click');
    setBusy(true);
    try {
      const actions = await getActions();
      const res = actions.load(slotId);
      if (res.ok) onGameStarted?.(launchTab);
      else setError(res.message);
    } catch {
      setError('The career could not load. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setImporting(true);
    void audioEngine.unlock();
    try {
      const [actions, text] = await Promise.all([getActions(), file.text()]);
      const res = actions.importSave(text);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      audioEngine.playSfx('great');
      onGameStarted?.(launchTab);
    } catch {
      setError('Could not read that file. Select a LIPTAP save export.');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const openImportPicker = () => {
    void audioEngine.unlock();
    audioEngine.playSfx('click');
    fileRef.current?.click();
  };

  const hasSaves = saves.length > 0;
  const anyModalOpen = newOpen || continueOpen || confirmNew || pwa.guideOpen;

  return (
    <main className="title-stage relative h-dvh w-full overflow-hidden text-foreground select-none">
      {/* Full-bleed animated sunny Pinoy barangay backdrop */}
      <img
        src={KEY_ART.studioCover}
        alt="Two MCs perform outside a sunny barangay recording studio beside a basketball court"
        width={1200}
        height={800}
        fetchPriority="high"
        className="title-bg-art absolute inset-0 h-full w-full object-cover object-[50%_54%]"
      />

      {/* Gentle drifting pixel clouds */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[36%] overflow-hidden">
        <span className="pixel-cloud pixel-cloud-a" />
        <span className="pixel-cloud pixel-cloud-b" />
        <span className="pixel-cloud pixel-cloud-c" />
      </div>

      {/* Subtle framing scrims for crisp logo & CTA legibility */}
      <div aria-hidden="true" className="title-scrim-top pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="title-scrim-bottom pointer-events-none absolute inset-0" />

      {/* Hidden save file input */}
      <input
        ref={fileRef}
        type="file"
        accept={saveFileAccept()}
        className="hidden"
        onChange={(e) => void handleImportFile(e.target.files?.[0])}
      />

      {/* Edge-to-edge foreground HUD */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-6">
        {/* Top utility corner pills */}
        <header className="flex items-center justify-between gap-2">
          <select
            aria-label={t('language')}
            value={language}
            onChange={(event) => {
              audioEngine.playSfx('click');
              updateInterfaceSettings({ language: event.target.value as Language });
            }}
            className="kairo-pill game-key min-h-[44px] cursor-pointer bg-card px-2.5 py-1 font-game text-sm font-bold text-ink md:min-h-[38px]"
          >
            <option value="en" lang="en">EN</option>
            <option value="taglish" lang="fil">EN/TL</option>
            <option value="fil" lang="fil">TL</option>
          </select>

          <div className="flex items-center gap-1.5">
            {!pwa.isInstalled && (
              <Button
                variant="outline"
                size="sm"
                className="h-[44px] w-[44px] min-w-[44px] shrink-0 whitespace-nowrap px-0 sm:w-auto sm:px-3 md:h-[38px] md:min-h-[38px] md:w-auto md:px-3"
                aria-label="Install LIPTAP"
                title="Install LIPTAP"
                onClick={() => {
                  audioEngine.playSfx('click');
                  void pwa.triggerInstall();
                }}
              >
                <PixelInstallGlyph />
                <span className="hidden text-sm sm:inline">Install</span>
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              className="h-[44px] w-[44px] min-w-[44px] shrink-0 whitespace-nowrap px-0 sm:w-auto sm:px-3 md:h-[38px] md:min-h-[38px] md:w-auto md:px-3"
              aria-label={t(importing ? 'importing' : 'importSave')}
              title={t('importSave')}
              disabled={importing || busy}
              onClick={openImportPicker}
            >
              <PixelIcon name="save" size={18} />
              <span className="hidden text-sm sm:inline">{t(importing ? 'importing' : 'importSave')}</span>
            </Button>
          </div>
        </header>

        {/* Upper-center chunky Kairosoft logo */}
        <div className="mt-2 flex flex-col items-center text-center sm:mt-4">
          <div className="title-logo-bob flex flex-col items-center">
            <h1 className="title-logo font-pixel text-[clamp(3.25rem,16vw,6.5rem)] font-bold leading-[0.9] tracking-wider">
              LIPTAP
            </h1>
            <p className="title-badge mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1 font-pixel text-[11px] font-bold tracking-[0.1em] uppercase sm:text-xs">
              <PixelIcon name="mic" size={16} />
              <span>BATTLE RAP MANAGER</span>
            </p>
          </div>
        </div>

        {/* Open center keeping the rapping chibi MCs completely visible */}
        <div className="min-h-4 flex-1" aria-hidden="true" />

        {/* Lower-center thumb-zone CTA buttons */}
        <div className="mx-auto flex w-full max-w-[18.5rem] flex-col items-center gap-2.5 sm:max-w-xs">
          {!anyModalOpen && (importing || busy) && (
            <div className="kairo-pill bg-card px-3 py-1">
              <PixelLoader label={importing ? t('importing') : 'Starting…'} />
            </div>
          )}

          {!anyModalOpen && error && (
            <div
              role="alert"
              className="w-full rounded-[6px] border-2 border-ink bg-[#fde8e8] px-3 py-2 text-center text-xs font-semibold text-[#b02323] shadow-[0_3px_0_var(--ink)]"
            >
              {error}
            </div>
          )}

          <Button
            variant="emerald"
            size="lg"
            className="min-h-[54px] w-full text-xl tracking-wide"
            disabled={busy || importing}
            onClick={() => {
              void audioEngine.unlock();
              audioEngine.playSfx('click');
              setError(null);
              setNewOpen(true);
            }}
          >
            <PixelIcon name="play" size={20} />
            {t('newCareer')}
          </Button>

          <Button
            variant="sky"
            size="lg"
            className={`min-h-[50px] w-full text-lg tracking-wide ${
              hasSaves ? 'ring-2 ring-primary ring-offset-2 ring-offset-ink' : ''
            }`}
            disabled={busy || importing}
            onClick={() => {
              void audioEngine.unlock();
              audioEngine.playSfx('click');
              setError(null);
              setContinueOpen(true);
            }}
          >
            <PixelIcon name="save" size={18} />
            {t('continue')} ({saves.length})
          </Button>
        </div>
      </div>

      {/* New Career Kairosoft floating window */}
      <Modal
        open={newOpen}
        onClose={() => {
          setNewOpen(false);
          setError(null);
        }}
        title={t('newCareer')}
        tone="teal"
        size="lg"
        footer={
          <Button
            type="button"
            variant="primary"
            size="lg"
            className="min-h-[48px] w-full text-base sm:text-lg"
            disabled={busy || readingSaves || importing}
            onClick={() => {
              if (!busy && !readingSaves && !importing) void handleLaunch();
            }}
          >
            <PixelIcon name="play" size={20} />
            {t('startCareer', { name: starter.stageName })}
          </Button>
        }
      >
        <form
          id={formId}
          className="space-y-4 select-text"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy && !readingSaves && !importing) void handleLaunch();
          }}
        >
          {(busy || readingSaves) && <PixelLoader />}

          {error && (
            <div
              role="alert"
              className="rounded-[6px] border-2 border-ink bg-[#fde8e8] px-3 py-2 text-sm font-medium text-[#b02323]"
            >
              {error}
            </div>
          )}

          <section className="space-y-2.5" aria-label={t('labelSetup')}>
            <h3 className="font-game text-base font-bold leading-none text-foreground">
              {t('labelSetup')}
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">{t('labelName')}</span>
                <input
                  type="text"
                  maxLength={32}
                  required
                  value={labelName}
                  onChange={(e) => setLabelName(e.target.value)}
                  placeholder="e.g. Kanto Kings Records"
                  className="kairo-input text-base placeholder:text-muted-foreground"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">{t('managerName')}</span>
                <input
                  type="text"
                  maxLength={24}
                  required
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder="e.g. Boss"
                  className="kairo-input text-base placeholder:text-muted-foreground"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted-foreground">{t('difficulty')}</span>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={t('difficulty')}>
                {DIFFICULTIES.map((d) => {
                  const active = difficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        audioEngine.playSfx('click');
                        setDifficulty(d.id);
                      }}
                      className={`game-key flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-[6px] border-2 px-1.5 py-1.5 text-center font-game text-xs font-bold sm:text-sm ${
                        active ? 'kairo-btn-primary' : 'kairo-btn-outline'
                      }`}
                    >
                      {active && <PixelIcon name="star" size={12} />}
                      <span className="leading-tight">{d.name}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                {DIFFICULTIES.find((d) => d.id === difficulty)?.note}
              </p>
            </div>
          </section>

          <section className="space-y-2.5 border-t-2 border-border/60 pt-3" aria-labelledby="starter-heading">
            <h3 id="starter-heading" className="font-game text-base font-bold text-foreground">
              {t('firstMC')}
            </h3>
            <div className="space-y-3">
              <Suspense fallback={<PixelLoader label="Loading starter MCs…" />}>
                <StarterPicker selectedId={starter.id} onSelect={setStarter} />
              </Suspense>
            </div>
          </section>
        </form>
      </Modal>

      {/* Continue / Saved Careers modal */}
      <Modal
        open={continueOpen}
        onClose={() => {
          setContinueOpen(false);
          setError(null);
        }}
        title={t('savedCareers')}
        tone="sky"
        size="md"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={importing || busy}
              onClick={openImportPicker}
            >
              <PixelIcon name="save" size={16} />
              {t(importing ? 'importing' : 'importSave')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setContinueOpen(false)}>
              {t('closeDialog')}
            </Button>
          </div>
        }
      >
        <div className="space-y-3 select-text">
          {(readingSaves || importing || busy) && <PixelLoader />}

          {error && (
            <div
              role="alert"
              className="rounded-[6px] border-2 border-ink bg-[#fde8e8] px-3 py-2 text-sm font-medium text-[#b02323]"
            >
              {error}
            </div>
          )}

          {(saveListError || broken.size > 0) && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border-2 border-ink bg-[#fde8e8] p-3 text-sm text-[#b02323]"
            >
              <span>{t('brokenSaves')}</span>
              <Button variant="outline" size="xs" onClick={retrySaves}>
                {t('retry')}
              </Button>
            </div>
          )}

          {!readingSaves && saves.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[6px] border-2 border-dashed border-border bg-muted px-4 py-8 text-center">
              <PixelIcon name="save" size={28} />
              <p className="font-game text-base font-bold text-foreground">No saved careers found</p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Start a New Career or import a .liptap save file.
              </p>
            </div>
          )}

          {saves.length > 0 && (
            <div className="grid gap-2.5">
              {saves.map((slot) => (
                <div
                  key={slot.slotId}
                  className="flex flex-col gap-2.5 rounded-[6px] border-2 border-ink bg-muted p-3 shadow-[0_2px_0_var(--ink)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-game text-base font-bold text-gold">
                        {slot.labelName}
                      </span>
                      <Badge variant="outline">{slot.slotId}</Badge>
                      {slot.recovered && <Badge variant="teal">Autosave backup</Badge>}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                      <span>{formatGameDate(slot.date)}</span>
                      <span className="text-gold">{formatPeso(slot.cash)}</span>
                      <span className="text-teal">{slot.labelFame} Fame</span>
                      <span>{slot.rosterSize} MCs</span>
                    </div>
                  </div>
                  <Button
                    variant="teal"
                    size="sm"
                    className="shrink-0"
                    disabled={busy || importing || readingSaves}
                    onClick={() => void handleLoadSlot(slot.slotId)}
                  >
                    <PixelIcon name="play" size={16} />
                    {slot.recovered ? 'Restore backup' : t('continue')}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={confirmNew}
        title="Start a new career?"
        tone="crimson"
        size="sm"
        onClose={() => setConfirmNew(false)}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setConfirmNew(false)}>
              {t('closeDialog')}
            </Button>
            <Button variant="primary" size="sm" disabled={busy} onClick={() => void handleLaunch(true)}>
              Start new career
            </Button>
          </>
        }
      >
        <p className="text-sm text-foreground">
          Starting a career replaces the current autosave. To keep it, continue that career first and save it to a manual slot.
        </p>
      </Modal>

      {pwa.guideOpen && (
        <Suspense fallback={<PixelLoader />}>
          <PwaInstallGuideModal open onClose={() => pwa.setGuideOpen(false)} />
        </Suspense>
      )}
    </main>
  );
}
