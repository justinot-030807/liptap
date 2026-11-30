import { useId, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useGame } from '@/engine';
import { audioEngine, getAudioPreferences, supportsHaptics, type AudioChannel } from '@/audio';
import type { Settings } from '@/types/game';
import { Modal, Button } from '@/components/ui';

export interface SettingsAudioModalProps {
  open: boolean;
  onClose: () => void;
}

const CHANNELS = [
  { id: 'music', label: 'Music' },
  { id: 'sfx', label: 'Sound effects' },
  { id: 'ambience', label: 'Ambience' },
] as const;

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
  const settings = useGame((s) => s.state?.settings);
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
      setFeedback(settings.muted ? 'Unmute master audio to hear the test.' : `Raise the ${label.toLowerCase()} volume to hear the test.`);
      return;
    }
    setTesting(channel);
    try {
      const result = await audioEngine.testSound(channel);
      setFeedback(result === 'playing'
        ? `${label} test started.`
        : 'Audio is unavailable. Try again or check browser audio settings.');
    } catch {
      setFeedback('Audio is unavailable. Try again or check browser audio settings.');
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
      title="Audio & Game Settings"
      size="sm"
      className="[&>div:first-child>button]:size-11"
      footer={
        <Button variant="primary" onClick={dismiss}>
          Done
        </Button>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="flex items-center justify-between gap-3 rounded border border-border bg-secondary/40 px-3 py-2">
          <div className="flex items-center gap-2">
            {settings.muted ? (
              <VolumeX className="h-4 w-4 text-crimson" />
            ) : (
              <Volume2 className="h-4 w-4 text-teal" />
            )}
            <span className="font-[family-name:var(--font-game)]">Master Audio</span>
          </div>
          <Button
            variant={settings.muted ? 'destructive' : 'teal'}
            className="shrink-0"
            aria-label="Mute master audio"
            aria-pressed={settings.muted}
            onClick={() => {
              setFeedback('');
              patchSettings({ muted: !settings.muted });
            }}
          >
            {settings.muted ? 'Muted' : 'Active'}
          </Button>
        </div>

        <div className="space-y-2">
          {CHANNELS.map(({ id, label }) => {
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
                  aria-label={`Test sound for ${label.toLowerCase()}`}
                  disabled={testing !== null}
                  onClick={() => void testChannel(id, label)}
                >
                  {testing === id ? 'Starting…' : 'Test sound'}
                </Button>
              </div>
            );
          })}
          <p role="status" className="text-xs text-muted-foreground empty:hidden">{feedback}</p>
        </div>

        <div className="border-t border-border pt-2">
          <SettingsCheckbox
            label="Mute in background tabs"
            checked={preferences.muteInBackground}
            onChange={(checked) => setPreferences(audioEngine.applyPreferences({ muteInBackground: checked }))}
          />
          <SettingsCheckbox
            label="Battle vibration"
            hint={supportsHaptics() ? undefined : 'Available on phones that support vibration.'}
            checked={preferences.haptics}
            onChange={(checked) => setPreferences(audioEngine.applyPreferences({ haptics: checked }))}
          />
        </div>

        <div className="space-y-1.5 border-t border-border pt-3">
          <span className="text-xs text-muted-foreground">Battle Playback Text Speed</span>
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
                {speed === 'slow' ? 'Slow' : speed === 'normal' ? 'Normal' : 'Fast'}
              </Button>
            ))}
          </div>
        </div>

        <SettingsCheckbox
          label="Autosave"
          hint="Saves actions and calendar checkpoints."
          checked={settings.autosave}
          onChange={(checked) => patchSettings({ autosave: checked })}
        />
        <SettingsCheckbox
          label="Reduced motion"
          hint="Minimizes bounce and stage shake."
          checked={settings.reducedMotion}
          onChange={(checked) => patchSettings({ reducedMotion: checked })}
        />
      </div>
    </Modal>
  );
}
