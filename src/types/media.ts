/**
 * LIPTAP — SPRITE & AUDIO CONTRACTS
 * ---------------------------------------------------------------------------
 * Owner: architect. Implemented by `art-audio` in `src/sprites/` and
 * `src/audio/`, and consumed by `studio-ui` & `battle-ui`.
 */
import type {
  Appearance,
  BeatStyle,
  Settings,
  StationType,
  TrophyDef,
  VenueDef,
} from './game';

export type McAnimState = 'idle' | 'walk' | 'train' | 'rap' | 'choke' | 'hype';

/** 4-way isometric facing direction (`se`/`sw` front 3/4, `ne`/`nw` back 3/4). */
export type IsoDir = 'se' | 'sw' | 'ne' | 'nw';

/** Canonical 16x16 pixel HUD icon keys matching `public/assets/art/icons/<name>.png`. */
export type PixelIconName =
  | 'cash'
  | 'fame'
  | 'calendar'
  | 'play'
  | 'fast'
  | 'pause'
  | 'studio'
  | 'crew'
  | 'battle'
  | 'trophy'
  | 'log'
  | 'build'
  | 'expand'
  | 'staff'
  | 'combos'
  | 'menu'
  | 'settings'
  | 'bell'
  | 'save'
  | 'sound_on'
  | 'sound_off'
  | 'mic'
  | 'flame'
  | 'star';

export interface McSpriteProps {
  appearance: Appearance;
  anim?: McAnimState;
  /** Integer pixel scale factor (e.g. 2, 3, 4). */
  scale?: number;
  facing?: 'left' | 'right';
  /** Isometric 4-way facing direction; overrides `facing` when supplied. */
  dir?: IsoDir;
  /** Optional MC template/instance id used by `McPortrait` for shipped portrait art. */
  mcId?: string;
  /** Render a grounded translucent pixel-ellipse shadow under the feet. */
  shadow?: boolean;
  /** Current studio station when `anim === 'train'`. */
  station?: StationType;
  className?: string;
}

export interface StationSpriteProps {
  type: StationType;
  level?: number;
  active?: boolean;
  scale?: number;
  className?: string;
}

export interface VenueBackdropProps {
  backdrop: VenueDef['backdrop'];
  /** Signed crowd hype (-100..+100). */
  hype?: number;
  /** Current beat step/phase for stage lights & crowd bounce. */
  beatPhase?: number;
  className?: string;
}

export interface TrophySpriteProps {
  sprite: TrophyDef['sprite'];
  scale?: number;
  locked?: boolean;
  className?: string;
}

export type EmoteKind =
  | 'bars'
  | 'idea'
  | 'star'
  | 'anger'
  | 'laugh'
  | 'music'
  | 'cash'
  | 'drop'
  | 'sleep'
  | 'question';

export interface EmoteSpriteProps {
  kind: EmoteKind;
  scale?: number;
  className?: string;
}

export type SfxId =
  | 'click'
  | 'stat_up'
  | 'great'
  | 'combo'
  | 'cash'
  | 'round_bell'
  | 'airhorn'
  | 'scratch'
  | 'crowd_pop'
  | 'crowd_roar'
  | 'choke'
  | 'crowd_boo'
  | 'trophy'
  | 'level_up';

export interface AudioEngineContract {
  /** Unlock Web Audio context on first user gesture. */
  unlock(): Promise<void>;
  /** Apply mute and music/sfx volume levels from GameState.settings. */
  applySettings(settings: Settings): void;
  /** Play a sound effect; optional `step` supports combo escalation pitch steps. */
  playSfx(id: SfxId, step?: number): void;
  /** Start looping procedural beat synced to style & BPM, firing `onBeat` per beat. */
  startBeat(style: BeatStyle, bpm: number, onBeat?: (beatIndex: number) => void): void;
  /** Stop the active beat loop cleanly. */
  stopBeat(): void;
}
