import { useRef, useState } from 'react';
import {
  Mic,
  Play,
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
import { McSprite } from '@/sprites';
import { audioEngine } from '@/audio';
import { CORE_STAT_KEYS, type NewGameOptions } from '@/types/game';
import { formatPeso } from '@/lib/utils';
import { Button, Card, CardContent, Badge, Progress } from '@/components/ui';
import { ARCHETYPE_LABELS, STAT_META, formatGameDate } from '@/components/ui/gameLabels';
import { usePwaInstall } from './usePwaInstall';
import { PwaInstallGuideModal } from './PwaInstallGuideModal';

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
  const actions = useGame((s) => s.actions);
  const fileRef = useRef<HTMLInputElement>(null);
  const pwa = usePwaInstall();

  const [mode, setMode] = useState<'new' | 'continue'>('new');
  const [labelName, setLabelName] = useState('Kanto Kings Records');
  const [managerName, setManagerName] = useState('Boss');
  const [difficulty, setDifficulty] = useState<NewGameOptions['difficulty']>('standard');
  const [starterId, setStarterId] = useState<string>(STARTER_MCS[0]?.id ?? MC_POOL[0]!.id);
  const [error, setError] = useState<string | null>(null);

  const saves = actions.listSaves();
  const selectedStarter = STARTER_MCS.find((m) => m.id === starterId) ?? STARTER_MCS[0] ?? MC_POOL[0]!;
  const starterOvr = Math.round(
    CORE_STAT_KEYS.reduce((sum, key) => sum + selectedStarter.stats[key], 0) / CORE_STAT_KEYS.length,
  );

  const handleLaunch = () => {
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
    setError(null);
    void audioEngine.unlock();
    audioEngine.playSfx('round_bell');

    const res = actions.newGame({
      labelName: cleanLabel,
      managerName: cleanManager,
      starterMcId: selectedStarter.id,
      difficulty,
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
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <main
      className="min-h-dvh bg-background text-foreground px-3 py-6 sm:px-6 sm:py-10"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 75% 45% at 50% 0%, rgba(242, 182, 50, 0.10), transparent 70%)',
      }}
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-gold/60 bg-card text-gold shadow-sm">
              <Mic className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-[family-name:var(--font-pixel)] text-2xl sm:text-3xl text-gold tracking-wide leading-tight">
                LIPTAP: BATTLE RAP MANAGER
              </h1>
              <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
                Scout kanto wordsmiths, build your barangay recording studio, train combos, and claim the Isabuhay belt.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!pwa.isInstalled && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void audioEngine.unlock();
                  audioEngine.playSfx('click');
                  void pwa.triggerInstall();
                }}
              >
                <Smartphone />
                Install LIPTAP App
              </Button>
            )}
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              variant={mode === 'new' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                audioEngine.playSfx('click');
                setMode('new');
                setError(null);
              }}
            >
              <Play />
              New Label
            </Button>
            <Button
              variant={mode === 'continue' ? 'teal' : 'outline'}
              size="sm"
              onClick={() => {
                audioEngine.playSfx('click');
                setMode('continue');
                setError(null);
              }}
            >
              <FolderOpen />
              Continue ({saves.length})
            </Button>
          </div>

          <div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void audioEngine.unlock();
                audioEngine.playSfx('click');
                fileRef.current?.click();
              }}
            >
              <Upload />
              Import Save JSON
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
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <Card>
                <CardContent className="p-4 space-y-4">
                  <h2 className="font-[family-name:var(--font-game)] text-base font-bold text-foreground">
                    Label Setup
                  </h2>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">Record Label / Crew Name</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={labelName}
                      onChange={(e) => setLabelName(e.target.value)}
                      placeholder="e.g. Kanto Kings Records"
                      className="w-full rounded border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-gold focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">Manager Handle</span>
                    <input
                      type="text"
                      maxLength={24}
                      value={managerName}
                      onChange={(e) => setManagerName(e.target.value)}
                      placeholder="e.g. Boss"
                      className="w-full rounded border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-gold focus:outline-none"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">Difficulty</span>
                    <div className="grid gap-2">
                      {DIFFICULTIES.map((d) => {
                        const active = difficulty === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              audioEngine.playSfx('click');
                              setDifficulty(d.id);
                            }}
                            className={`flex items-start justify-between gap-2 rounded border p-2.5 text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-gold bg-secondary text-foreground'
                                : 'border-border bg-background/50 text-muted-foreground hover:border-border/90 hover:text-foreground'
                            }`}
                          >
                            <div>
                              <div className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                                {d.name}
                              </div>
                              <div className="text-xs text-muted-foreground">{d.note}</div>
                            </div>
                            {active && <Check className="h-4 w-4 text-gold shrink-0 mt-0.5" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Button variant="primary" size="lg" className="w-full" onClick={handleLaunch}>
                <Play />
                Launch Label with {selectedStarter.stageName}
              </Button>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <Card>
                <CardContent className="p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-[family-name:var(--font-game)] text-base font-bold text-foreground">
                      Pick Your Starter MC
                    </h2>
                    <Badge variant="teal">4 Rookie Signings</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {STARTER_MCS.map((mc) => {
                      const active = mc.id === selectedStarter.id;
                      return (
                        <button
                          key={mc.id}
                          type="button"
                          onClick={() => {
                            void audioEngine.unlock();
                            audioEngine.playSfx('click');
                            setStarterId(mc.id);
                          }}
                          className={`flex flex-col items-center gap-2 rounded-md border p-3 text-center transition-colors cursor-pointer ${
                            active
                              ? 'border-gold bg-secondary shadow-sm'
                              : 'border-border bg-background/50 hover:border-gold/50 hover:bg-secondary/50'
                          }`}
                        >
                          <div className="flex h-20 items-end justify-center">
                            <McSprite appearance={mc.appearance} anim={active ? 'hype' : 'idle'} scale={2} />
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

                  <div className="rounded-md border border-border bg-secondary/40 p-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="flex h-28 w-24 shrink-0 items-center justify-center rounded border border-border bg-background/80">
                        <McSprite appearance={selectedStarter.appearance} anim="hype" scale={3} />
                      </div>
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
                        <p className="text-xs text-foreground/90 leading-relaxed">{selectedStarter.bio}</p>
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

                    <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2 border-t border-border/70 pt-3 sm:grid-cols-3">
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
                            ceilingValue={selectedStarter.potential[key]}
                            tone="gold"
                            heightClass="h-1.5"
                          />
                        </div>
                      ))}
                    </div>

                    {selectedStarter.signatureLines[0] && (
                      <blockquote className="mt-3 rounded border border-border/80 bg-background/70 px-3 py-2 text-xs italic text-cream/90">
                        “{selectedStarter.signatureLines[0]}”
                      </blockquote>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          <Card>
            <CardContent className="p-4 space-y-3">
              <h2 className="font-[family-name:var(--font-game)] text-base font-bold text-foreground">
                Saved Label Careers
              </h2>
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
                        Continue Career
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <PwaInstallGuideModal open={pwa.guideOpen} onClose={() => pwa.setGuideOpen(false)} />
    </main>
  );
}
