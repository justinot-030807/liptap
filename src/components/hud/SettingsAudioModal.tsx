import { useId, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useGame } from '@/engine';
import { audioEngine, getAudioPreferences, supportsHaptics, type AudioChannel } from '@/audio';
import type { Settings } from '@/types/game';
import { Modal, Button } from '@/components/ui';
import { updateInterfaceSettings, updateTutorial, useInterfaceSettings, useText } from '@/i18n';
import { LanguageControl, TextSizeControl } from './InterfaceControls';
import { useGuideSettings } from './TutorialGuide';

export interface SettingsAudioModalProps {
  open: boolean;
  onClose: () => void;
}

const CHANNELS = ['music', 'sfx', 'ambience'] as const;

function SettingsCheckbox({ label, checked, onChange, hint }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded px-1 hover:bg-secondary/50 focus-within:bg-secondary/50">
      <span className="min-w-0">
        <span id={id} className="block font-game text-base">{label}</span>
        {hint && <span id={`${id}-hint`} className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <input
        type="checkbox"
        className="size-5 shrink-0 cursor-pointer accent-teal"
        checked={checked}
        aria-labelledby={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export function SettingsAudioModal({ open, onClose }: SettingsAudioModalProps) {
  const state = useGame((s) => s.state);
  const settings = state?.settings;
  const t = useText();
  const reduceFlashing = useInterfaceSettings((settings) => settings.reduceFlashing);
  const { career, guide, finished } = useGuideSettings(state);
  const actions = useGame((s) => s.actions);
  const [preferences, setPreferences] = useState(getAudioPreferences);
  const [testing, setTesting] = useState<AudioChannel | null>(null);
  const [feedback, setFeedback] = useState('');
  const fieldId = useId();

  if (!settings) return null;

  const patchSettings = (patch: Partial<Settings>) => {
    actions.updateSettings(patch);
    audioEngine.applySettings({ ...settings, ...patch });
  };
  const volumes = { music: settings.musicVolume, sfx: settings.sfxVolume, ambience: preferences.ambienceVolume };

  const setVolume = (channel: AudioChannel, volume: number) => {
    setFeedback('');
    if (channel === 'ambience') setPreferences(audioEngine.applyPreferences({ ambienceVolume: volume }));
    else patchSettings(channel === 'music' ? { musicVolume: volume } : { sfxVolume: volume });
  };

  const testChannel = async (channel: AudioChannel, label: string) => {
    if (settings.muted || volumes[channel] <= 0) {
      setFeedback(settings.muted ? t('audioTestMuted') : t('audioTestSilent', { channel: label }));
      return;
    }
    setTesting(channel);
    try {
      const result = await audioEngine.testSound(channel);
      setFeedback(result === 'playing'
        ? t('audioTestStarted', { channel: label })
        : t('audioTestError'));
    } catch {
      setFeedback(t('audioTestError'));
    } finally {
      setTesting(null);
    }
  };

  const dismiss = () => {
    setFeedback('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={dismiss}
      title={t('settings')}
      size="sm"
      className="[&>div:first-child>button]:size-11"
      footer={
        <Button variant="primary" onClick={dismiss}>
          {t('done')}
        </Button>
      }
    >
      <div className="space-y-4 text-sm">
        <section className="space-y-2 border-b border-border pb-4">
          <h3 className="font-game text-lg font-bold">{t('accessibility')}</h3>
          <LanguageControl />
          <TextSizeControl />
          <SettingsCheckbox
            label={t('flashing')}
            hint={t('flashingHint')}
            checked={reduceFlashing}
            onChange={(checked) => updateInterfaceSettings({ reduceFlashing: checked })}
          />
          <SettingsCheckbox
            label={t('motion')}
            checked={settings.reducedMotion}
            onChange={(checked) => patchSettings({ reducedMotion: checked })}
          />
          {!finished && (
            <Button variant="outline" size="xs" onClick={() => {
              updateTutorial(career, { skipped: !guide.skipped });
              dismiss();
              if (guide.skipped) document.scrollingElement?.scrollTo?.({ top: 0 });
            }}>
              {t(guide.skipped ? 'resumeGuide' : 'skipGuide')}
            </Button>
          )}
        </section>
        <div className="flex items-center justify-between gap-3 rounded border border-border bg-secondary/40 px-3 py-2">
          <div className="flex items-center gap-2">
            {settings.muted ? (
              <VolumeX className="h-4 w-4 text-crimson" />
            ) : (
              <Volume2 className="h-4 w-4 text-teal" />
            )}
            <span className="font-game">{t('masterAudio')}</span>
          </div>
          <Button
            variant={settings.muted ? 'destructive' : 'teal'}
            className="shrink-0"
            aria-label={t(settings.muted ? 'unmuteAudio' : 'muteAudio')}
            aria-pressed={settings.muted}
            onClick={() => {
              setFeedback('');
              patchSettings({ muted: !settings.muted });
            }}
          >
            {t(settings.muted ? 'muted' : 'active')}
          </Button>
        </div>

        <div className="space-y-2">
          {CHANNELS.map((id) => {
            const label = t(id);
            const value = Math.round(volumes[id] * 100);
            return (
              <div key={id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
                <div className="col-span-full flex items-baseline justify-between gap-2">
                  <label htmlFor={`${fieldId}-${id}`} className="font-game text-base">{label}</label>
                  <span aria-hidden="true" className="text-sm tabular-nums text-teal">{value}%</span>
                </div>
                <input
                  id={`${fieldId}-${id}`}
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={value}
                  aria-valuetext={`${value}%`}
                  onChange={(event) => setVolume(id, Number(event.target.value) / 100)}
                  className="m-0 min-h-11 w-full min-w-0 cursor-pointer rounded accent-teal hover:accent-gold"
                />
                <Button
                  variant="outline"
                  aria-label={t('audioTestFor', { channel: label })}
                  disabled={testing !== null}
                  onClick={() => void testChannel(id, label)}
                >
                  {t(testing === id ? 'audioTestWaiting' : 'audioTest')}
                </Button>
              </div>
            );
          })}
          <p role="status" className="text-xs text-muted-foreground empty:hidden">{feedback}</p>
        </div>

        <div className="border-t border-border pt-2">
          <SettingsCheckbox
            label={t('muteBackground')}
            checked={preferences.muteInBackground}
            onChange={(checked) => setPreferences(audioEngine.applyPreferences({ muteInBackground: checked }))}
          />
          <SettingsCheckbox
            label={t('vibration')}
            hint={supportsHaptics() ? undefined : t('vibrationHint')}
            checked={preferences.haptics}
            onChange={(checked) => setPreferences(audioEngine.applyPreferences({ haptics: checked }))}
          />
        </div>

        <div className="space-y-1.5 border-t border-border pt-3">
          <span className="text-xs text-muted-foreground">{t('playbackSpeed')}</span>
          <div className="grid grid-cols-3 gap-2">
            {(['slow', 'normal', 'fast'] as const).map((speed) => (
              <Button
                key={speed}
                variant={settings.textSpeed === speed ? 'primary' : 'outline'}
                className="min-w-0 px-1"
                aria-pressed={settings.textSpeed === speed}
                onClick={() => {
                  audioEngine.playSfx('click');
                  patchSettings({ textSpeed: speed });
                }}
              >
                {t(speed)}
              </Button>
            ))}
          </div>
        </div>

        <SettingsCheckbox
          label={t('autosave')}
          hint={t('autosaveHint')}
          checked={settings.autosave}
          onChange={(checked) => patchSettings({ autosave: checked })}
        />
      </div>
    </Modal>
  );
}
