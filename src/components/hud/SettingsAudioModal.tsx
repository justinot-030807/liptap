import { Volume2, VolumeX } from 'lucide-react';
import { useGame } from '@/engine';
import { audioEngine } from '@/audio';
import type { Settings } from '@/types/game';
import { Modal, Button } from '@/components/ui';

export interface SettingsAudioModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsAudioModal({ open, onClose }: SettingsAudioModalProps) {
  const settings = useGame((s) => s.state?.settings);
  const actions = useGame((s) => s.actions);

  if (!settings) return null;

  const patchSettings = (patch: Partial<Settings>) => {
    actions.updateSettings(patch);
    audioEngine.applySettings({ ...settings, ...patch });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Audio & Game Settings"
      description="Adjust beats, sound effects, text speed, and autosave."
      size="sm"
      footer={
        <Button variant="primary" size="sm" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="flex items-center justify-between rounded border border-border bg-secondary/40 px-3 py-2.5">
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
            size="xs"
            onClick={() => patchSettings({ muted: !settings.muted })}
          >
            {settings.muted ? 'Muted' : 'Active'}
          </Button>
        </div>

        <label className="block space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Beat / Music Volume</span>
            <span className="font-[family-name:var(--font-game)] tabular-nums text-gold">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) => patchSettings({ musicVolume: Number(e.target.value) })}
            className="w-full accent-[var(--gold)] cursor-pointer"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">SFX & Crowd Volume</span>
            <span className="font-[family-name:var(--font-game)] tabular-nums text-teal">
              {Math.round(settings.sfxVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) => patchSettings({ sfxVolume: Number(e.target.value) })}
            className="w-full accent-[var(--teal)] cursor-pointer"
          />
        </label>

        <div className="space-y-1.5">
          <span className="text-xs text-muted-foreground">Battle Playback Text Speed</span>
          <div className="grid grid-cols-3 gap-2">
            {(['slow', 'normal', 'fast'] as const).map((speed) => (
              <Button
                key={speed}
                variant={settings.textSpeed === speed ? 'primary' : 'outline'}
                size="xs"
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

        <div className="flex items-center justify-between border-t border-border/70 pt-3">
          <div>
            <div className="font-[family-name:var(--font-game)] text-sm">Autosave</div>
            <div className="text-xs text-muted-foreground">Saves your actions and checkpoints the calendar as weeks pass.</div>
          </div>
          <Button
            variant={settings.autosave ? 'teal' : 'outline'}
            size="xs"
            onClick={() => patchSettings({ autosave: !settings.autosave })}
          >
            {settings.autosave ? 'On' : 'Off'}
          </Button>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="font-[family-name:var(--font-game)] text-sm">Reduced Motion</div>
            <div className="text-xs text-muted-foreground">Minimizes bounce and stage shake.</div>
          </div>
          <Button
            variant={settings.reducedMotion ? 'primary' : 'outline'}
            size="xs"
            onClick={() => patchSettings({ reducedMotion: !settings.reducedMotion })}
          >
            {settings.reducedMotion ? 'On' : 'Off'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
