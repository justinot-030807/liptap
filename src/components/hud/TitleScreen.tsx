import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  Play,
  Disc3,
  FolderOpen,
  Upload,
  Smartphone,
  AlertCircle,
  Check,
} from 'lucide-react';
import { DEFAULT_STARTER } from '@/data/defaultStarter';
import { audioEngine } from '@/audio';
import { type NewGameOptions, type SaveSlotId, type SaveSlotSummary } from '@/types/game';
import { formatPeso } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { formatGameDate } from '@/components/ui/gameLabels';
import { usePwaInstall } from './usePwaInstall';
import { KEY_ART } from '@/assets/artManifest';
import { useDocumentPreferences } from '@/i18n/settings';
import { useTitleText } from '@/i18n/titleText';
import { LanguageControl } from './LanguageControl';
import { hasStoredSaveSlots } from '@/engine/saveKeys';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { saveFileAccept } from '@/lib/saveDownload';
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

const emptySaveList = { saves: [] as SaveSlotSummary[], bySlot: new Map<SaveSlotId, SaveSlotSummary>(), broken: new Set<SaveSlotId>() };

async function getActions() {
  const { useGame } = await import('@/engine/store');
  return useGame.getState().actions;
}

export interface TitleScreenProps {
  onGameStarted?: (tab: HudTabId) => void;
}

export function TitleScreen({ onGameStarted }: TitleScreenProps) {
  const t = useTitleText();
  useDocumentPreferences();
  const fileRef = useRef<HTMLInputElement>(null);
  const startersRef = useRef<HTMLDivElement>(null);
  const [showStarterPicker, setShowStarterPicker] = useState(false);
  const pwa = usePwaInstall();

  const [shortcut] = useState(() => new URLSearchParams(window.location.search).get('action'));
  const [storedSaves] = useState(hasStoredSaveSlots);
  const [saveList, setSaveList] = useState(emptySaveList);
  const { saves, broken } = saveList;
  const [mode, setMode] = useState<'new' | 'continue'>(() => storedSaves || shortcut === 'continue' ? 'continue' : 'new');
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
    const section = startersRef.current;
    if (!section || showStarterPicker) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShowStarterPicker(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry && entry.intersectionRatio >= 0.75) {
        setShowStarterPicker(true);
        observer.disconnect();
      }
    }, { threshold: 0.75 });
    observer.observe(section);
    return () => observer.disconnect();
  }, [mode, showStarterPicker]);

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
            else setError(result.message);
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

  return (
    <main className="game-shell min-h-dvh px-3 py-3 text-foreground sm:px-6 sm:py-8">
      <div className="mx-auto grid max-w-6xl gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] lg:items-start lg:gap-5">
        <header className="game-case overflow-hidden lg:sticky lg:top-8">
          <div className="enamel-sign flex items-center gap-3 px-3 py-2.5 sm:px-5 sm:py-4">
            <div className="grid size-11 shrink-0 place-items-center rounded-md border border-cream/45 bg-primary text-ink sm:size-14">
              <Disc3 aria-hidden="true" className="size-7 sm:size-8" />
            </div>
            <div>
              <h1 className="font-pixel text-[clamp(2rem,8vw,4rem)] leading-none text-cream">LIPTAP</h1>
              <p className="font-game text-base leading-tight sm:text-xl">Battle Rap Manager</p>
            </div>
            {!pwa.isInstalled && (
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto border-cream/45 text-cream hover:bg-cream/15 hover:text-cream"
                aria-label="Install LIPTAP"
                title="Install LIPTAP"
                onClick={() => void pwa.triggerInstall()}
              >
                <Smartphone />
              </Button>
            )}
          </div>
          <picture>
            <source media="(max-width: 767px)" srcSet={KEY_ART.studioCoverSmall} />
            <img
              src={KEY_ART.studioCover}
              alt="Two MCs perform outside a barangay recording studio beside a basketball court"
              width={1200}
              height={800}
              fetchPriority="high"
              className="block aspect-[1.95] w-full object-cover object-[50%_57%] lg:aspect-[4/3]"
            />
          </picture>
          <div className="hidden border-t border-border px-5 py-4 lg:block">
            <p className="max-w-72 text-base text-muted-foreground">
              Sign your first MC in Tondo. Train your crew and go after the Isabuhay title.
            </p>
          </div>
        </header>

        <div className="game-case min-w-0 space-y-4 p-3 sm:p-5">
          <LanguageControl />
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex flex-wrap items-center gap-1">
              <Button
                variant={mode === 'new' ? 'primary' : 'outline'}
                size="sm"
                className="px-2.5 text-sm sm:px-4"
                aria-pressed={mode === 'new'}
                onClick={() => {
                  audioEngine.playSfx('click');
                  setMode('new');
                  setError(null);
                }}
              >
                <Play />
                {t('newCareer')}
              </Button>
              <Button
                variant={mode === 'continue' ? 'teal' : 'outline'}
                size="sm"
                className="px-2.5 text-sm sm:px-4"
                aria-pressed={mode === 'continue'}
                onClick={() => {
                  audioEngine.playSfx('click');
                  setMode('continue');
                  setError(null);
                }}
              >
                <FolderOpen />
                {t('continue')} ({saves.length})
              </Button>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="min-w-11 px-0 sm:px-3"
                aria-label={t(importing ? 'importing' : 'importSave')}
                title={t('importSave')}
                disabled={importing || busy || readingSaves}
                onClick={() => {
                  void audioEngine.unlock();
                  audioEngine.playSfx('click');
                  fileRef.current?.click();
                }}
              >
                <Upload />
                <span className="hidden sm:inline">{t(importing ? 'importing' : 'importSave')}</span>
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept={saveFileAccept()}
                className="hidden"
                onChange={(e) => void handleImportFile(e.target.files?.[0])}
              />
            </div>
          </div>

          {(importing || busy || readingSaves) && <PixelLoader />}
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-crimson/70 bg-crimson/15 px-3.5 py-2.5 text-sm text-crimson"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'new' ? (
            <form
              className="space-y-5"
              onFocus={(event) => {
                if (event.target.matches(':focus-visible:not([type="submit"])')) setShowStarterPicker(true);
              }}
              onSubmit={(event) => {
                event.preventDefault();
                if (!busy && !readingSaves && !importing) void handleLaunch();
              }}
            >
              <section className="space-y-3" aria-label={t('labelSetup')}>
                <h2 className="font-game text-2xl font-bold leading-none text-foreground">
                  {t('labelSetup')}
                </h2>
                <div className="grid gap-3 min-[370px]:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="text-sm text-muted-foreground">{t('labelName')}</span>
                    <input
                      type="text"
                      maxLength={32}
                      required
                      value={labelName}
                      onChange={(e) => setLabelName(e.target.value)}
                      placeholder="e.g. Kanto Kings Records"
                      className="min-h-11 w-full rounded border border-input bg-card px-3 py-2 text-base text-foreground placeholder:text-muted-foreground"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm text-muted-foreground">{t('managerName')}</span>
                    <input
                      type="text"
                      maxLength={24}
                      required
                      value={managerName}
                      onChange={(e) => setManagerName(e.target.value)}
                      placeholder="e.g. Boss"
                      className="min-h-11 w-full rounded border border-input bg-card px-3 py-2 text-base text-foreground placeholder:text-muted-foreground"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-sm text-muted-foreground">{t('difficulty')}</span>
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
                            className={`flex min-h-11 items-center justify-center gap-1 rounded-md border px-1.5 py-2 text-center transition-colors cursor-pointer ${
                            active
                              ? 'border-gold bg-secondary text-foreground'
                              : 'border-border bg-background/50 text-muted-foreground hover:border-border/90 hover:text-foreground'
                          }`}
                        >
                          <div>
                            <div className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                              {d.name}
                            </div>
                          </div>
                          {active && <Check className="hidden h-4 w-4 shrink-0 text-gold sm:block" />}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-sm text-muted-foreground">{DIFFICULTIES.find((d) => d.id === difficulty)?.note}</p>
                </div>
              </section>

              <section className="space-y-3 border-t border-border pt-4" aria-labelledby="starter-heading">
                <h2 id="starter-heading" className="font-game text-base font-bold text-foreground">{t('firstMC')}</h2>
                {/* Reserve the default card's space so loading it cannot move the launch button mid-tap. */}
                <div ref={startersRef} className="min-h-[39rem] space-y-3 min-[360px]:min-h-[37rem] min-[390px]:min-h-[30rem] sm:min-h-96">
                  {showStarterPicker && (
                    <Suspense fallback={<PixelLoader label="Loading starter MCs…" />}>
                      <StarterPicker selectedId={starter.id} onSelect={setStarter} />
                    </Suspense>
                  )}
                </div>
              </section>
              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || readingSaves || importing}>
                <Play />
                {t('startCareer', { name: starter.stageName })}
              </Button>
            </form>
          ) : (
            <Card>
              <CardContent className="p-4 space-y-3">
                <h2 className="font-[family-name:var(--font-game)] text-base font-bold text-foreground">
                  {t('savedCareers')}
                </h2>
                {(saveListError || broken.size > 0) && (
                  <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card p-3 text-sm">
                    <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-crimson" />
                    <span>{t('brokenSaves')}</span>
                    <Button variant="outline" size="sm" onClick={retrySaves}>{t('retry')}</Button>
                  </div>
                )}
                {!readingSaves && saves.length === 0 && (
                  <div className="py-10 text-center space-y-2">
                    <FolderOpen className="mx-auto h-8 w-8 text-muted-foreground/50" />
                    <p className="font-[family-name:var(--font-game)] text-sm text-foreground">No saved careers found</p>
                    <p className="text-xs text-muted-foreground">
                      Start a New Label or import a .liptap save file.
                    </p>
                  </div>
                )}
                {saves.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {saves.map((slot) => (
                      <div
                        key={slot.slotId}
                        className="flex flex-col justify-between gap-3 rounded-md border border-border bg-secondary/40 p-3.5"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-[family-name:var(--font-game)] text-base font-bold text-gold">
                              {slot.labelName}
                            </span>
                            <Badge variant="muted">{slot.slotId}</Badge>
                            {slot.recovered && <Badge variant="teal">Autosave backup</Badge>}
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                            <span>{formatGameDate(slot.date)}</span>
                            <span className="text-gold">{formatPeso(slot.cash)}</span>
                            <span className="text-teal">{slot.labelFame} Fame</span>
                            <span>{slot.rosterSize} MCs</span>
                          </div>
                        </div>
                        <Button variant="teal" size="sm" disabled={busy || importing || readingSaves} onClick={() => void handleLoadSlot(slot.slotId)}>
                          <FolderOpen />
                          {slot.recovered ? 'Restore backup' : t('continue')}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={confirmNew}
        title="Start a new career?"
        onClose={() => setConfirmNew(false)}
        footer={<Button disabled={busy} onClick={() => void handleLaunch(true)}>Start new career</Button>}
      >
        <p className="text-sm text-muted-foreground">Starting a career replaces the current autosave. To keep it, continue that career first and save it to a manual slot.</p>
      </Modal>
      {pwa.guideOpen && (
        <Suspense fallback={<PixelLoader />}>
          <PwaInstallGuideModal open onClose={() => pwa.setGuideOpen(false)} />
        </Suspense>
      )}
    </main>
  );
}
