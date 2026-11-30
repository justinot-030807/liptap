import type {
  Archetype,
  BattleTactic,
  CoreStatKey,
  GameDate,
  GearSlot,
  Mood,
  Rarity,
} from '@/types/game';

export const STAT_META: Record<CoreStatKey, { label: string; short: string; hint: string }> = {
  bars: { label: 'Bars', short: 'BAR', hint: 'Wordplay, multis, punchline density' },
  delivery: { label: 'Delivery', short: 'DEL', hint: 'Enunciation, timing, mic control' },
  flow: { label: 'Flow', short: 'FLW', hint: 'Rhythm, cadence switches, speed' },
  freestyle: { label: 'Freestyle', short: 'FRE', hint: 'Improvisation & live rebuttals' },
  presence: { label: 'Presence', short: 'PRS', hint: 'Stage command & crowd control' },
  stamina: { label: 'Stamina', short: 'STA', hint: 'Lung capacity & late-round endurance' },
};

export const ARCHETYPE_LABELS: Record<Archetype, string> = {
  lyricist: 'Lyricist',
  comedy: 'Comedy',
  speed_flow: 'Speed Flow',
  aggro: 'Aggro',
  freestyle: 'Freestyle',
  technical: 'Technical',
};

export const MOOD_META: Record<
  Mood,
  { label: string; tone: 'success' | 'teal' | 'default' | 'warning' | 'crimson' }
> = {
  fired_up: { label: 'Fired Up', tone: 'teal' },
  confident: { label: 'Confident', tone: 'success' },
  steady: { label: 'Steady', tone: 'default' },
  tired: { label: 'Tired', tone: 'warning' },
  tilted: { label: 'Tilted', tone: 'crimson' },
  slump: { label: 'In a Slump', tone: 'crimson' },
};

export const GEAR_SLOT_LABELS: Record<GearSlot, string> = {
  mic: 'Mic',
  headwear: 'Headwear',
  top: 'Top',
  eyewear: 'Eyewear',
  chain: 'Chain',
  kicks: 'Kicks',
  notebook: 'Notebook',
};

export const RARITY_TONES: Record<Rarity, 'muted' | 'teal' | 'gold' | 'crimson'> = {
  common: 'muted',
  rare: 'teal',
  epic: 'gold',
  legendary: 'crimson',
};

export const TACTIC_SHORT_LABELS: Record<BattleTactic, string> = {
  wordplay_scheme: 'Wordplay Scheme',
  personals: 'Personals',
  comedy_angle: 'Comedy Angle',
  speed_flow: 'Speed Flow',
  rebuttal_counter: 'Rebuttal Counter',
  haymaker: 'Haymaker',
  tag_team_haymaker: 'Tag Haymaker',
  relay_scheme: 'Relay Scheme',
};

export function formatGameDate(date: GameDate): string {
  return `Y${date.year} M${date.month} W${date.week}`;
}

export function formatPlayTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  return `${mins}m`;
}
