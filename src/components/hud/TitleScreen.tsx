import { useRef, useState } from 'react';
import {
  Play,
  Disc3,
  FolderOpen,
  Upload,
  Smartphone,
  MapPin,
  Sparkles,
  AlertCircle,
  Check,
} from 'lucide-react';
import { useGame } from '@/engine';
import { MC_POOL, TRAITS } from '@/data';
import { McPortrait, McSprite } from '@/sprites';
import { audioEngine } from '@/audio';
import { CORE_STAT_KEYS, type NewGameOptions } from '@/types/game';
import { formatPeso } from '@/lib/utils';
import { Button, Card, CardContent, Badge, Modal, Progress } from '@/components/ui';
import { ARCHETYPE_LABELS, STAT_META, formatGameDate } from '@/components/ui/gameLabels';
import { usePwaInstall } from './usePwaInstall';
import { PwaInstallGuideModal } from './PwaInstallGuideModal';
import { KEY_ART } from '@/assets/artManifest';
import { useDocumentPreferences, useText } from '@/i18n';
import { LanguageControl } from './InterfaceControls';
import { ListFeedback } from '@/components/ui/ListFeedback';
import { readSaveList } from './SaveLoadModal';

const STARTER_MCS = MC_POOL.filter((m) => m.startsAs === 'free_agent' && m.level === 1);

const DIFFICULTIES: {
  id: NewGameOptions['difficulty'];
  name: string;
  note: string;
}[] = [
  { id: 'chill', name: 'Chill', note: 'Extra starting pesos & softer weekly rent.' },
  { id: 'standard', name: 'Standard', note: 'Balanced barangay-to-Araneta grind.' },
  { id: 'hardcore', name: 'Street Hardcore', note: 'Tight funds, ruthless rivals.' },
];

export interface TitleScreenProps {
  onGameStarted?: () => void;
}

export function TitleScreen({ onGameStarted }: TitleScreenProps) {
  const t = useText();
  useDocumentPreferences();
  const actions = useGame((s) => s.actions);
  const fileRef = useRef<HTMLInputElement>(null);
  const pwa = usePwaInstall();

  const [saveList, setSaveList] = useState(() => readSaveList(actions.listSaves));
  const { saves, broken } = saveList;
  const [mode, setMode] = useState<'new' | 'continue'>(() => saves.length || broken.size ? 'continue' : 'new');
  const [labelName, setLabelName] = useState('Kanto Kings Records');
  const [managerName, setManagerName] = useState('Boss');
  const [difficulty, setDifficulty] = useState<NewGameOptions['difficulty']>('standard');
  const [starterId, setStarterId] = useState<string>(STARTER_MCS[0]?.id ?? MC_POOL[0]!.id);
  const [error, setError] = useState<string | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const [importing, setImporting] = useState(false);

  const selectedStarter = STARTER_MCS.find((m) => m.id === starterId) ?? STARTER_MCS[0] ?? MC_POOL[0]!;
  const starterOvr = Math.round(
    CORE_STAT_KEYS.reduce((sum, key) => sum + selectedStarter.stats[key], 0) / CORE_STAT_KEYS.length,
  );

  const handleLaunch = (replaceAutosave = false) => {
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
    if (!replaceAutosave && (saveList.bySlot.has('auto') || broken.has('auto'))) {
      setConfirmNew(true);
      return;
    }
    setConfirmNew(false);
    setError(null);
    void audioEngine.unlock();
    audioEngine.playSfx('round_bell');

    const res = actions.newGame({
      labelName: cleanLabel,
      managerName: cleanManager,
      starterMcId: selectedStarter.id,
      difficulty,
      startPaused: true,
    });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onGameStarted?.();
  };

  const handleLoadSlot = (slotId: (typeof saves)[number]['slotId']) => {
    setError(null);
    void audioEngine.unlock();
    audioEngine.playSfx('click');
    const res = actions.load(slotId);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onGameStarted?.();
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setImporting(true);
    void audioEngine.unlock();
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const res = actions.importSave(parsed);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      audioEngine.playSfx('great');
      onGameStarted?.();
    } catch {
      setError('Could not read that JSON file. Select a valid LIPTAP save export.');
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
          <img
            src={KEY_ART.studioCover}
            alt="Two MCs perform outside a barangay recording studio beside a basketball court"
            width={1200}
            height={800}
            fetchPriority="high"
            className="block aspect-[1.95] w-full object-cover object-[50%_57%] lg:aspect-[4/3]"
          />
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
                disabled={importing}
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
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void handleImportFile(e.target.files?.[0])}
              />
            </div>
          </div>

          {importing && <ListFeedback kind="loading" />}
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
            <form className="space-y-5" onSubmit={(event) => {
              event.preventDefault();
              handleLaunch();
            }}>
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
                <div className="grid grid-cols-2 gap-2 min-[390px]:grid-cols-4" role="group" aria-labelledby="starter-heading">
                  {STARTER_MCS.map((mc) => {
                    const active = mc.id === selectedStarter.id;
                    return (
                      <button
                        key={mc.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          void audioEngine.unlock();
                          audioEngine.playSfx('click');
                          setStarterId(mc.id);
                        }}
                        className={`flex min-w-0 flex-col items-center gap-1 rounded-md border p-2 text-center transition-colors cursor-pointer ${
                          active
                            ? 'border-gold bg-secondary shadow-sm'
                            : 'border-border bg-background/50 hover:border-gold/50 hover:bg-secondary/50'
                        }`}
                      >
                    <div className="flex h-14 items-end justify-center">
                          <McPortrait appearance={mc.appearance} anim={active ? 'hype' : 'idle'} scale={1} />
                        </div>
                        <div>
                          <div className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground leading-tight">
                            {mc.stageName}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {ARCHETYPE_LABELS[mc.archetype]}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-md border border-border bg-card px-3 py-3 sm:px-4">
                  <div className="flex items-start gap-3">
                    <div className="starter-preview"><McPortrait appearance={selectedStarter.appearance} anim="idle" /><McSprite appearance={selectedStarter.appearance} anim="hype" scale={3} shadow /></div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-[family-name:var(--font-pixel)] text-base text-gold">
                          {selectedStarter.stageName}
                        </h3>
                        <Badge variant="teal">OVR {starterOvr}</Badge>
                        <Badge variant="outline">{ARCHETYPE_LABELS[selectedStarter.archetype]}</Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>{selectedStarter.name}</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-teal" />
                          {selectedStarter.hometown}
                        </span>
                        <span className="tabular-nums">Salary {formatPeso(selectedStarter.askingSalary)}/wk</span>
                      </div>
                  <p className="text-sm leading-relaxed text-foreground">{selectedStarter.bio}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedStarter.traits.map((tid) => {
                          const trait = TRAITS[tid];
                          if (!trait) return null;
                          return (
                            <Badge
                              key={tid}
                              variant={trait.polarity === 'positive' ? 'gold' : 'crimson'}
                            >
                              <Sparkles className="h-3 w-3" />
                              {trait.name}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <details className="mt-3 border-t border-border pt-2">
                    <summary className="cursor-pointer text-sm text-teal">Stats and signature bar</summary>
                    <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-3">
                    {CORE_STAT_KEYS.map((key) => (
                      <div key={key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="font-[family-name:var(--font-game)] text-muted-foreground">
                            {STAT_META[key].label}
                          </span>
                          <span>
                            <strong className="text-foreground">{selectedStarter.stats[key]}</strong>
                            <span className="text-muted-foreground">/{selectedStarter.potential[key]}</span>
                          </span>
                        </div>
                        <Progress
                          value={selectedStarter.stats[key]}
                          aria-label={STAT_META[key].label}
                          ceilingValue={selectedStarter.potential[key]}
                          tone="gold"
                          heightClass="h-1.5"
                        />
                      </div>
                    ))}
                  </div>

                  {selectedStarter.signatureLines[0] && (
                    <blockquote className="mt-3 rounded border border-border/80 bg-background/70 px-3 py-2 text-sm italic text-foreground">
                      “{selectedStarter.signatureLines[0]}”
                    </blockquote>
                  )}
                  </details>
                </div>
          </section>
              <Button type="submit" variant="primary" size="lg" className="w-full">
                <Play />
                {t('startCareer', { name: selectedStarter.stageName })}
              </Button>
            </form>
          ) : (
            <Card>
              <CardContent className="p-4 space-y-3">
                <h2 className="font-[family-name:var(--font-game)] text-base font-bold text-foreground">
                  {t('savedCareers')}
                </h2>
                {broken.size > 0 && (
                  <ListFeedback kind="error" retry={() => setSaveList(readSaveList(actions.listSaves))}>{t('brokenSaves')}</ListFeedback>
                )}
                {saves.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <FolderOpen className="mx-auto h-8 w-8 text-muted-foreground/50" />
                    <p className="font-[family-name:var(--font-game)] text-sm text-foreground">No saved careers found</p>
                    <p className="text-xs text-muted-foreground">
                      Start a New Label or import a previously exported LIPTAP save JSON.
                    </p>
                  </div>
                ) : (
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
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                            <span>{formatGameDate(slot.date)}</span>
                            <span className="text-gold">{formatPeso(slot.cash)}</span>
                            <span className="text-teal">{slot.labelFame} Fame</span>
                            <span>{slot.rosterSize} MCs</span>
                          </div>
                        </div>
                        <Button variant="teal" size="sm" onClick={() => handleLoadSlot(slot.slotId)}>
                          <FolderOpen />
                          {t('continue')}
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
        footer={<Button onClick={() => handleLaunch(true)}>Start new career</Button>}
      >
        <p className="text-sm text-muted-foreground">Starting a career replaces the current autosave. To keep it, continue that career first and save it to a manual slot.</p>
      </Modal>
      <PwaInstallGuideModal open={pwa.guideOpen} onClose={() => pwa.setGuideOpen(false)} />
    </main>
  );
}
