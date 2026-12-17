/**
 * LIPTAP: Battle Rap Manager — SHARED GAME CONTRACTS
 * ---------------------------------------------------------------------------
 * Owner: architect. Every other worker imports from here; do NOT redefine
 * these shapes locally. If you need a new field, request it on the board
 * (@architect / @coordinator) so the change lands once, for everyone.
 *
 * Conventions
 *  - All ids are opaque strings (`ID`). Data-file ids are kebab-case
 *    (e.g. "drill-multis"), runtime ids may be generated (e.g. "mc-8f3a").
 *  - Money is integer Philippine pesos (`Peso`).
 *  - Core stats are integers on a 1..STAT_CAP (100) scale. Gear/trait bonuses
 *    may push the *effective* value above the cap; the base value never does.
 *  - Percentages (`chokeRisk`, `crowdAppeal`) are 0..100.
 *  - Crowd hype is SIGNED: -100 (crowd fully behind side B) .. +100 (side A).
 *  - Time: the game advances in ticks. TICKS_PER_WEEK ticks = 1 week,
 *    4 weeks = 1 month, 12 months = 1 year. See `GameDate` / `GameClock`.
 *  - Everything in `GameState` must be JSON-serialisable (no Maps, Sets,
 *    Dates, classes or functions) so saves export/import cleanly.
 */

/* ========================================================================== */
/* Primitives & constants                                                     */
/* ========================================================================== */

export type ID = string;
/** Integer Philippine pesos (₱). */
export type Peso = number;
/** ISO-8601 timestamp string (real-world clock, used for save metadata). */
export type ISODateString = string;

export const SAVE_VERSION = 5 as const;
export const STAT_CAP = 100 as const;
export const STAT_MIN = 1 as const;
export const TICKS_PER_WEEK = 24 as const;
export const WEEKS_PER_MONTH = 4 as const;
export const MONTHS_PER_YEAR = 12 as const;
export const HYPE_MIN = -100 as const;
export const HYPE_MAX = 100 as const;
export const BATTLE_ROUNDS = 3 as const;
export const JUDGES_PER_BATTLE = 3 as const;

/** Inclusive numeric range helper, e.g. `{ min: 2, max: 5 }`. */
export interface Range {
  min: number;
  max: number;
}

/* ========================================================================== */
/* Calendar & clock                                                           */
/* ========================================================================== */

export type WeekOfMonth = 1 | 2 | 3 | 4;
export type Month = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/** In-game date. Year starts at 1. */
export interface GameDate {
  year: number;
  month: Month;
  week: WeekOfMonth;
}

/** 0 = paused, 1 = normal, 2 = fast, 3 = turbo. */
export type GameSpeed = 0 | 1 | 2 | 3;

export interface GameClock {
  date: GameDate;
  /** Tick inside the current week, 0..TICKS_PER_WEEK-1. */
  tick: number;
  /** Monotonic tick counter since the save started (used for scheduling). */
  totalTicks: number;
  speed: GameSpeed;
  paused: boolean;
}

export type CalendarEventKind =
  | 'tournament_registration'
  | 'tournament_match'
  | 'showcase_battle'
  | 'scouting_cypher'
  | 'sponsor_offer'
  | 'contract_expiry'
  | 'holiday'
  | 'year_end_awards'
  | 'payday';

export interface CalendarEvent {
  id: ID;
  date: GameDate;
  kind: CalendarEventKind;
  title: string;
  /** Linked entity (tournament instance id, battle id, mc id, ...). */
  refId?: ID;
  resolved: boolean;
}

/* ========================================================================== */
/* MC / Battler                                                               */
/* ========================================================================== */

export const KNOWN_HOMETOWNS = [
  'Tondo',
  'Caloocan',
  'Quezon City',
  'Marikina',
  'Pasig',
  'Makati',
  'Cavite',
  'Laguna',
  'Batangas',
  'Bulacan',
  'Pampanga',
  'Baguio',
  'Ilocos',
  'Bicol',
  'Iloilo',
  'Bacolod',
  'Cebu',
  'Cagayan de Oro',
  'Davao',
  'Zamboanga',
] as const;

export type Hometown = string;

export const ARCHETYPES = [
  'lyricist',
  'comedy',
  'speed_flow',
  'aggro',
  'freestyle',
  'technical',
] as const;
export type Archetype = (typeof ARCHETYPES)[number];

export const CORE_STAT_KEYS = [
  'bars',
  'delivery',
  'flow',
  'freestyle',
  'presence',
  'stamina',
] as const;
export type CoreStatKey = (typeof CORE_STAT_KEYS)[number];

/**
 * Visible, trainable stats (1..STAT_CAP).
 *  - bars:      pen game — wordplay, multis, punchline density
 *  - delivery:  enunciation, timing, aggression, mic control
 *  - flow:      rhythm, cadence switches, speed
 *  - freestyle: improvisation & rebuttal ability
 *  - presence:  stage command, swagger, crowd control
 *  - stamina:   lung capacity — resists fatigue & late-round chokes
 */
export type CoreStats = Record<CoreStatKey, number>;

/** Partial stat deltas used by drills, gear, traits, upgrades... */
export type StatDelta = Partial<CoreStats>;

export interface HiddenStats {
  /** % chance baseline of stumbling/blanking per round (0..100, lower = better). */
  chokeRisk: number;
  /** How much a neutral crowd naturally leans toward this MC (0..100). */
  crowdAppeal: number;
  /** Fame/hype currency of the MC (0..∞). Gates tournaments & drives video views. */
  clout: number;
}
export type HiddenStatKey = keyof HiddenStats;
export type HiddenDelta = Partial<HiddenStats>;

export interface CareerRecord {
  wins: number;
  losses: number;
  draws?: number;
  /** 3-0 unanimous wins ("Bodybag!"). */
  koWins: number;
  championships: number;
  battlesPlayed: number;
  /** Lifetime YouTube views across all of this MC's battles. */
  totalViews: number;
  /** Longest win streak. */
  bestStreak: number;
  currentStreak: number;
}

export type Mood = 'fired_up' | 'confident' | 'steady' | 'tired' | 'tilted' | 'slump';

export const PERSONALITIES = ['humble', 'cocky', 'moody', 'hustler', 'veteran'] as const;
export type Personality = (typeof PERSONALITIES)[number];

export interface Rivalry {
  /** This MC's heat toward the other MC (0–100). */
  heat: number;
  lastResultId?: ID;
  calledOut?: boolean;
}

export type MCStatus = 'signed' | 'free_agent' | 'rival' | 'retired';

export type FlipTopDivision =
  | 'Metro Manila'
  | 'Central Luzon'
  | 'Calabarzon'
  | 'Visayas'
  | 'Mindanao'
  | 'International'
  | 'Unlisted';

export type FlipTopLeagueStatus = 'active' | 'inactive' | 'retired' | 'memoriam';

export interface FlipTopRecordSplit {
  wins: number;
  losses: number;
  draws?: number;
  promo?: number;
}

export interface FlipTopProfile {
  id: string;
  stageName: string;
  slug?: string;
  officialUrl?: string;
  division: FlipTopDivision;
  hometown: string;
  crews: string[];
  reppinRaw?: string;
  yearJoined: number | null;
  latestYear: number | null;
  leagueStatus: FlipTopLeagueStatus;
  memoriamNote?: string;
  statusNote?: string;
  isBatch1: boolean;
  isUprising: boolean;
  isFounderHost?: boolean;
  record1v1: FlipTopRecordSplit;
  record2v2?: { wins: number; losses: number };
  titles: string[];
  bioShort?: string;
  sources: ('fliptop' | 'prs' | 'matchbox' | 'uprising')[];
  isOriginalStarter?: boolean;
}

/* ---------- Appearance (procedural pixel layers; consumed by src/sprites) -- */

export type SkinTone = 'kayumanggi_light' | 'kayumanggi' | 'morena' | 'moreno_deep' | 'mestizo' | 'tan';
export type HairStyle =
  | 'buzz'
  | 'fade'
  | 'mohawk'
  | 'cornrows'
  | 'dreads'
  | 'curly_top'
  | 'long_tied'
  | 'bald'
  | 'mullet'
  | 'side_part';
export type CapStyle =
  | 'none'
  | 'snapback'
  | 'fitted'
  | 'bucket'
  | 'beanie'
  | 'durag'
  | 'headband'
  | 'backwards_cap';
export type TopStyle =
  | 'hoodie'
  | 'oversized_tee'
  | 'basketball_jersey'
  | 'sando'
  | 'bomber'
  | 'windbreaker'
  | 'flannel'
  | 'barong_hoodie';
export type ShadesStyle = 'none' | 'aviator' | 'square' | 'round' | 'sport_visor';
export type MicStyle = 'classic' | 'gold' | 'wireless' | 'vintage' | 'taped';
export type AccessoryStyle =
  | 'none'
  | 'chain'
  | 'rosary'
  | 'towel'
  | 'headphones'
  | 'notebook'
  | 'grillz'
  | 'earring'
  | 'sleeve_tattoo';
export type BodyType = 'slim' | 'regular' | 'stocky' | 'tall';

/** Named colour palettes; art-audio maps these keys to actual hex ramps. */
export type PaletteKey =
  | 'jeepney'
  | 'sari_sari'
  | 'barangay_night'
  | 'manila_bay'
  | 'mango'
  | 'tondo_rust'
  | 'cebu_sea'
  | 'mindanao_gold'
  | 'monochrome'
  | 'crimson_gold';

export interface Appearance {
  /** Deterministic seed for any remaining procedural variation (freckles, idle anim offset...). */
  seed: number;
  skin: SkinTone;
  hair: HairStyle;
  hairColor: string; // hex
  cap: CapStyle;
  capColor: string; // hex
  top: TopStyle;
  topColor: string; // hex
  shades: ShadesStyle;
  mic: MicStyle;
  accessory: AccessoryStyle;
  body: BodyType;
  palette: PaletteKey;
}

/* ---------- Traits ------------------------------------------------------- */

export type TraitId =
  | 'pen_god'
  | 'punchline_machine'
  | 'multis_monster'
  | 'comedy_timing'
  | 'crowd_magnet'
  | 'iron_lungs'
  | 'ice_veins'
  | 'freestyle_wizard'
  | 'rebuttal_king'
  | 'speed_demon'
  | 'stage_fright'
  | 'slow_starter'
  | 'hothead'
  | 'clutch_closer'
  | 'bisaya_bars'
  | 'english_heavy'
  | 'viral_face'
  | 'underground_legend'
  | 'lyricist_awakening';

export interface TraitDef {
  id: TraitId;
  name: string;
  description: string;
  /** Positive traits are shown gold, negative crimson. */
  polarity: 'positive' | 'negative';
  statBonus?: StatDelta;
  hiddenBonus?: HiddenDelta;
  /** Extra multiplier applied when using these tactics in battle (e.g. 1.15). */
  tacticBonus?: Partial<Record<BattleTactic, number>>;
}

/* ---------- Gear --------------------------------------------------------- */

export type GearSlot = 'mic' | 'headwear' | 'top' | 'eyewear' | 'chain' | 'kicks' | 'notebook';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface GearDef {
  id: ID;
  name: string;
  slot: GearSlot;
  rarity: Rarity;
  price: Peso;
  description: string;
  statBonus?: StatDelta;
  hiddenBonus?: HiddenDelta;
  /** Unlock requirement: label fame needed before it appears in the shop. */
  unlockFame: number;
}

export type EquippedGear = Partial<Record<GearSlot, ID>>;

/* ---------- The MC ------------------------------------------------------- */

export interface Contract {
  /** Weekly salary in pesos. */
  salary: Peso;
  signedOn: GameDate;
  lengthWeeks: number;
  /** Share of battle purses & ad revenue the MC keeps (0..1). */
  revenueShare: number;
  /** A raise can be requested once during the current deal. */
  raiseRequested?: boolean;
}

export interface MC {
  id: ID;
  /** Real (fictional) name, e.g. "Jerome Dela Cruz". */
  name: string;
  /** Battle name shown everywhere, e.g. "Lodi Kalabaw". */
  stageName: string;
  hometown: Hometown;
  archetype: Archetype;
  age: number;
  bio: string;
  appearance: Appearance;

  /** Base trainable stats (1..STAT_CAP). */
  stats: CoreStats;
  /** Per-stat growth ceiling (talent). Training past this yields diminishing gains. */
  potential: CoreStats;
  hidden: HiddenStats;
  record: CareerRecord;

  energy: number;
  maxEnergy: number;
  mood: Mood;
  personality: Personality;
  rivalries: Record<ID, Rivalry>;
  xp: number;
  level: number;

  equippedGear: EquippedGear;
  traits: TraitId[];
  /** Tactics this MC knows. New ones are unlocked through drills/combos. */
  knownTactics: BattleTactic[];
  /** Preferred opening tactic (AI uses this; player may override). */
  signatureTactic: BattleTactic;
  /** Original signature lines that may appear in battle logs/popups. */
  signatureLines: string[];

  status: MCStatus;
  contract: Contract | null;
  /** Weeks of forced rest remaining (vocal strain, burnout). 0 = healthy. */
  restWeeks: number;
  rivalIds: ID[];
}

/** Starter-data shape for the MC pool. Runtime MCs are created from these. */
export type MCTemplate = Omit<
  MC,
  'record' | 'energy' | 'mood' | 'personality' | 'rivalries' | 'xp' | 'equippedGear' | 'status' | 'contract' | 'restWeeks' | 'rivalIds'
> & {
  /** Asking weekly salary when signing. */
  askingSalary: Peso;
  /** Signing bonus. */
  signingFee: Peso;
  /** Initial availability. */
  startsAs: 'free_agent' | 'rival';
  /** Optional historical career record seeded on instantiation. */
  initialRecord?: Partial<CareerRecord>;
  leagueStatus?: FlipTopLeagueStatus;
  division?: FlipTopDivision;
  crews?: string[];
  yearJoined?: number | null;
  isFounderHost?: boolean;
};

/* ========================================================================== */
/* Studio / Base & Staff                                                      */
/* ========================================================================== */

export const STATION_TYPES = [
  'writing_desk',
  'vocal_booth',
  'cypher_corner',
  'heavy_bag',
  'video_lab',
  'beat_station',
] as const;
export type StationType = (typeof STATION_TYPES)[number];

export interface GridPoint {
  x: number;
  y: number;
}
export interface Footprint {
  w: number;
  h: number;
}

export interface StationDef {
  type: StationType;
  name: string;
  description: string;
  /** Stats this station's drills mostly feed. */
  focus: CoreStatKey[];
  buildCost: Peso;
  footprint: Footprint;
  maxLevel: number;
  /** Studio tier required before it can be built. */
  unlockTier: StudioTierLevel;
  /** Multiplier added to drill gains per level above 1 (e.g. 0.1 = +10%/lvl). */
  gainBonusPerLevel: number;
}

/** A placed station instance inside the studio grid. */
export interface StudioStation {
  id: ID;
  type: StationType;
  level: number;
  position: GridPoint;
  /** MC currently training here, if any. */
  occupiedBy: ID | null;
}

export type StaffRole = 'beatmaker' | 'hype_man' | 'videographer' | 'manager';

export interface StaffRoleDef {
  role: StaffRole;
  name: string;
  description: string;
  /** What each skill point does, human-readable for the hire modal. */
  effectSummary: string;
  baseSalary: Peso;
  hireFee: Peso;
}

export interface StaffMember {
  id: ID;
  name: string;
  nickname: string;
  role: StaffRole;
  /** 1..10. Drives the role's effect strength. */
  skill: number;
  salary: Peso;
  hiredOn: GameDate;
  appearance: Appearance;
  /** One-line personality quip for the studio UI. */
  quip: string;
}

/** Candidate staff shown in the hiring board (starter data). */
export type StaffTemplate = Omit<StaffMember, 'id' | 'hiredOn'> & { hireFee: Peso };

export type StudioTierLevel = 1 | 2 | 3 | 4 | 5;

export interface StudioTierDef {
  tier: StudioTierLevel;
  name: string;
  description: string;
  upgradeCost: Peso;
  /** Label fame required to buy this tier. */
  requiredFame: number;
  gridSize: Footprint;
  maxStations: number;
  maxRoster: number;
  maxStaff: number;
}

export interface Studio {
  /** Player label / crew name, e.g. "Kanto Kings Records". */
  labelName: string;
  tier: StudioTierLevel;
  /** Label-wide fame (0..∞). Unlocks venues, tournaments, tiers, gear. */
  labelFame: number;
  stations: StudioStation[];
  staff: StaffMember[];
}

export interface StationUpgradeDef {
  type: StationType;
  /** Cost to go FROM level (index+1) TO level (index+2). */
  levelCosts: Peso[];
}

/* ========================================================================== */
/* Training & Kairosoft-style combos                                          */
/* ========================================================================== */

export interface TrainingDrill {
  id: ID;
  name: string;
  description: string;
  station: StationType;
  minStationLevel: number;
  statGains: StatDelta;
  hiddenChanges?: HiddenDelta;
  energyCost: number;
  cost: Peso;
  durationTicks: number;
  xp: number;
  /** Chance (0..1) of a "GREAT!" crit that multiplies gains (Kairosoft sparkle). */
  greatChance: number;
  /** Tactic unlocked the first time this drill completes (optional). */
  unlocksTactic?: BattleTactic;
  /** Short shout shown over the sprite while training. */
  shout: string;
}

export interface ComboRecipe {
  id: ID;
  /** Shown in the big Kairosoft popup, e.g. "Lyricist Awakening!". */
  name: string;
  /** Drills that must be completed back-to-back (any order) by the same MC. */
  drillIds: [ID, ID];
  /** Max ticks between finishing the first and finishing the second drill. */
  windowTicks: number;
  bonusGains: StatDelta;
  bonusHidden?: HiddenDelta;
  /** Trait granted the first time the combo fires for an MC. */
  grantsTrait?: TraitId;
  description: string;
  /** Vague hint shown before discovery (Kairosoft-style "???"). */
  hint: string;
}

export interface TrainingSession {
  id: ID;
  mcId: ID;
  drillId: ID;
  stationId: ID;
  startTick: number;
  endTick: number;
}

export interface TrainingResult {
  sessionId: ID;
  mcId: ID;
  drillId: ID;
  gains: StatDelta;
  hiddenChanges: HiddenDelta;
  xpGained: number;
  great: boolean;
  comboId?: ID;
  leveledUp: boolean;
  newTactic?: BattleTactic;
  newTrait?: TraitId;
}

export interface TrainingState {
  active: TrainingSession[];
  /** Combo ids discovered at least once (unlocked in the Combo Book). */
  discoveredCombos: ID[];
  /** Last completed drill per MC — used to detect combo pairs. */
  lastDrillByMc: Record<ID, { drillId: ID; finishedTick: number }>;
  /** Most recent results, newest first, capped by the engine (e.g. 50). */
  recentResults: TrainingResult[];
}

/* ========================================================================== */
/* Venues                                                                     */
/* ========================================================================== */

export type VenueTier = 1 | 2 | 3 | 4 | 5 | 6;

export interface VenueDef {
  id: ID;
  name: string;
  city: string;
  tier: VenueTier;
  capacity: number;
  description: string;
  /** Label fame required to book/appear here. */
  unlockFame: number;
  bookingCost: Peso;
  ticketPrice: Peso;
  /** Crowd multiplier on hype swings (1 = neutral). */
  hypeMultiplier: number;
  /** Extra choke pressure in % points added to both MCs (big stages are scary). */
  chokePressure: number;
  /** Base purse paid to the winner of a showcase battle here. */
  basePurse: Peso;
  /** Background key for art-audio's stage tiles. */
  backdrop: 'court' | 'bar' | 'club' | 'tent' | 'dome' | 'arena';
}

/* ========================================================================== */
/* Battle engine contracts                                                    */
/* ========================================================================== */

export const BATTLE_TACTICS = [
  'wordplay_scheme',
  'personals',
  'comedy_angle',
  'speed_flow',
  'rebuttal_counter',
  'haymaker',
  'tag_team_haymaker',
  'relay_scheme',
] as const;
export type BattleTactic = (typeof BATTLE_TACTICS)[number];

export interface TacticDef {
  id: BattleTactic;
  name: string;
  description: string;
  primaryStat: CoreStatKey;
  secondaryStat: CoreStatKey;
  /** Battle stamina spent when the round uses this tactic. */
  staminaCost: number;
  /** Added to choke chance in % points (risky tactics choke more). */
  chokeModifier: number;
  /** Raw hype swing range on a clean landing. */
  hypeSwing: Range;
  /** Tactics this one is strong against when used in response. */
  beats: BattleTactic[];
  /** Archetypes that get a natural bonus with it. */
  favoredBy: Archetype[];
  teamOnly?: boolean;
  /** Extra counters that only exist in team battles. */
  counteredBy?: BattleTactic[];
}

export type BeatStyle = 'boom_bap' | 'trap' | 'jazz_rap' | 'drill' | 'acapella';

export interface BeatDef {
  id: ID;
  name: string;
  style: BeatStyle;
  bpm: number;
  producer: string;
  /** Tactics that sit naturally on this beat (small bonus). */
  suits: BattleTactic[];
}

export type BattleFormat = '1v1' | '2v2';
export type RoundNumber = 1 | 2 | 3 | 4;
export type Side = 'A' | 'B';
export type ChokeSeverity = 'none' | 'stumble' | 'blank';
export type BarLanguage = 'taglish' | 'tagalog' | 'english' | 'bisaya' | 'ilonggo';

/** A battle bar line in the content library (src/data/bars.ts). */
export interface BarLine {
  id: ID;
  text: string;
  tactic: BattleTactic;
  /** 1 = filler, 2 = solid, 3 = haymaker-tier crowd-shaker. */
  power: 1 | 2 | 3;
  language: BarLanguage;
  /** Optional archetype flavour so lines match the MC. */
  archetype?: Archetype;
  /** Supports {opponent}, {hometown}, {stat}, and legacy speaker placeholders. */
  hasPlaceholders?: boolean;
}

export type PopupKind = 'hype_call' | 'crowd_reaction' | 'judge_note' | 'choke' | 'verdict';

/** Short punchy overlay text (e.g. "Mga kasama!", "3-0 Bodybag!"). */
export interface PopupLine {
  id: ID;
  text: string;
  kind: PopupKind;
  /** When the popup is appropriate. */
  trigger:
    | 'battle_start'
    | 'round_start'
    | 'time_call'
    | 'big_punchline'
    | 'rebuttal'
    | 'choke'
    | 'crowd_pop'
    | 'crowd_boo'
    | 'round_end'
    | 'verdict_split'
    | 'verdict_unanimous';
}

export type BattleEventKind =
  | 'host_call'
  | 'round_start'
  | 'bar'
  | 'punchline'
  | 'rebuttal'
  | 'handoff'
  | 'choke'
  | 'recover'
  | 'crowd'
  | 'time_call'
  | 'round_end'
  | 'judge'
  | 'verdict';

/** One line of the battle log / one beat of the battle playback. */
export interface BattleEvent {
  id: ID;
  round: RoundNumber;
  /** Playback order within the battle (strictly increasing). */
  seq: number;
  /** Beat index within the round, for syncing to the BPM. */
  beat: number;
  kind: BattleEventKind;
  side?: Side;
  mcId?: ID;
  text: string;
  /** Change in signed crowd hype caused by this event. */
  hypeDelta: number;
  /** 0..1 visual intensity hint for UI shake/flash. */
  impact: number;
  popup?: string;
  barId?: ID;
  timingCue?: BattleTimingKind;
}

export interface RoundPerformance {
  side: Side;
  mcIds: ID[];
  tactic: BattleTactic;
  /** Engine raw score for the round (used by judges). */
  score: number;
  barsDelivered: number;
  punchlinesLanded: number;
  choke: ChokeSeverity;
  staminaBefore: number;
  staminaAfter: number;
  hypeGenerated: number;
  penGame?: number;
}

export interface BattleRound {
  number: RoundNumber;
  beat: BeatDef;
  /** Which side spits first this round (alternates; round 1 = coin toss). */
  firstSide: Side;
  performances: Record<Side, RoundPerformance>;
  /** Signed crowd hype at the end of this round. */
  hypeAfter: number;
  events: BattleEvent[];
}

export type JudgePersona =
  | 'lyrical_purist'
  | 'crowd_pleaser'
  | 'technician'
  | 'veteran'
  | 'comedian'
  | 'wildcard';

export interface JudgeDef {
  id: ID;
  name: string;
  persona: JudgePersona;
  description: string;
  /** Multipliers on how much a tactic impresses this judge (1 = neutral). */
  tacticWeights: Partial<Record<BattleTactic, number>>;
  /** 0..1 — how much crowd hype sways this judge. */
  crowdInfluence: number;
  barsWeight?: number;
  stumblePenalty?: number;
  blankPenalty?: number;
}

export interface JudgeScorecard {
  judgeId: ID;
  /** Winner per round. */
  roundWinners: [Side, Side, Side];
  overtimeWinner?: Side;
  overall: Side;
  comment: string;
}

export interface CrowdScorecard {
  hypeByRound: [number, number, number];
  favorite: Side;
  peakHype: number;
  overtimeHype?: number;
}

export type JudgeVoteSplit = '3-0' | '2-1';

export interface BattleVerdict {
  winner: Side;
  split: JudgeVoteSplit;
  /** 3-0 sweep. */
  bodybag: boolean;
  overtime?: true;
  /** Final announcer line (e.g. "3-0 Bodybag!"). */
  callout: string;
}

export interface BattlerSide {
  side: Side;
  /** 1 MC for 1v1, 2 MCs for 2v2 ("Dos Por Dos"). */
  mcIds: ID[];
  /** Display name: MC stage name, or tag-team name. */
  displayName: string;
  /** Owned by the player's label? */
  isPlayer: boolean;
}

export interface BattleSetup {
  id: ID;
  format: BattleFormat;
  venueId: ID;
  date: GameDate;
  sides: Record<Side, BattlerSide>;
  /** Set when this battle is a tournament match. */
  tournamentInstanceId?: ID;
  matchId?: ID;
  isTitleMatch: boolean;
  penPrep?: BattlePrepChoice[];
  grudge?: {
    mcId: ID;
    rivalId: ID;
    heat: number;
    crowdBias: number;
    previousWinner?: Side;
    previousSplit?: JudgeVoteSplit;
  };
  judgeIds: [ID, ID, ID];
  beatIds: [ID, ID, ID];
  /** Deterministic RNG seed so a battle replays identically. */
  seed: number;
}

export type BattlePhase =
  | 'prep'
  | 'intro'
  | 'face_off'
  | 'choose_tactic'
  | 'round_playing'
  | 'between_rounds'
  | 'judging'
  | 'verdict'
  | 'done';

export type BattlePrepChoice = 'research' | 'scheme' | 'rebuttals';
export type BattleTimingKind = 'punchline' | 'rebuttal';
export type BattleTimingInput = 'hit' | 'miss' | 'skip';

/** Live, in-progress battle (UI-driven state machine). */
export interface BattleState {
  setup: BattleSetup;
  phase: BattlePhase;
  currentRound: RoundNumber;
  /** Signed crowd hype -100..+100 (positive = side A). */
  crowdHype: number;
  /** Battle stamina per MC id, 0..100. */
  stamina: Record<ID, number>;
  /** Tactic chosen per side for the current round (player picks, AI picks). */
  pendingTactics: Partial<Record<Side, BattleTactic>>;
  rounds: BattleRound[];
  /** Flattened log (all rounds) for the scrolling battle log. */
  log: BattleEvent[];
  /** Index of the next log event to reveal during playback. */
  playbackCursor: number;
  timing?: {
    resolved: Partial<Record<BattleTimingKind, BattleTimingInput>>;
    missRound?: BattleRound;
  };
}

export interface BattleRewards {
  purse: Peso;
  xpByMc: Record<ID, number>;
  cloutByMc: Record<ID, number>;
  labelFame: number;
}

export interface BattleResult {
  id: ID;
  setup: BattleSetup;
  rounds: BattleRound[];
  judges: JudgeScorecard[];
  crowd: CrowdScorecard;
  verdict: BattleVerdict;
  rewards: BattleRewards;
  /** Video created from this battle (id into GameState.videos). */
  videoId: ID;
  /** Regulation and OT playback use existing round events. */
  replay: { openingHype: number };
}

/* ---------- YouTube-style viral economy --------------------------------- */

export type VideoStatus = 'premiere' | 'trending' | 'steady' | 'archived';

export interface ViralVideo {
  id: ID;
  battleId: ID;
  title: string;
  uploadedOn: GameDate;
  /** Absolute week index (see engine helper) when uploaded. */
  uploadedWeekIndex: number;
  views: number;
  likes: number;
  comments: number;
  /** Views gained per week since upload (index 0 = upload week). */
  weeklyViews: number[];
  /** Pesos earned per 1,000 views. */
  cpm: Peso;
  adRevenueTotal: Peso;
  /** 0..100 virality score at upload; drives the decay curve. */
  viralScore: number;
  /** Weekly decay factor (0..1). */
  decay: number;
  status: VideoStatus;
  /** Best line, used as thumbnail caption. */
  highlightLine: string;
  /** Videographer skill at upload time (quality bonus). */
  productionQuality: number;
}

/* ========================================================================== */
/* Tournaments & brackets                                                     */
/* ========================================================================== */

export type TournamentTier = 'local' | 'regional' | 'national' | 'major';
export type BracketSize = 4 | 8 | 16;
export type BracketRoundName = 'round_of_16' | 'quarterfinals' | 'semifinals' | 'finals';

export interface TrophyDef {
  name: string;
  description: string;
  /** Art key for art-audio's trophy sprite. */
  sprite: 'plaque' | 'mic_bronze' | 'mic_silver' | 'mic_gold' | 'belt' | 'chain';
}

export interface PrizeTable {
  champion: Peso;
  runnerUp: Peso;
  semifinalist: Peso;
  quarterfinalist: Peso;
}

export interface TournamentDef {
  id: ID;
  name: string;
  description: string;
  tier: TournamentTier;
  format: BattleFormat;
  bracketSize: BracketSize;
  entryFee: Peso;
  prizes: PrizeTable;
  /** Venue per bracket round; finals get the biggest stage. */
  venueByRound: Partial<Record<BracketRoundName, ID>>;
  /** Minimum MC clout to enter. */
  minClout: number;
  /** Minimum label fame to see/enter this tournament. */
  minLabelFame: number;
  /** Annual schedule: registration opens at this date, rounds play on later weeks. */
  opensOn: { month: Month; week: WeekOfMonth };
  /** Weeks between bracket rounds. */
  weeksBetweenRounds: number;
  cloutReward: { champion: number; runnerUp: number; perWin: number };
  labelFameReward: number;
  trophy: TrophyDef;
  /** Flavour host line when the tournament opens. */
  tagline: string;
}

export interface BracketEntrant {
  id: ID;
  /** 1 MC (1v1) or 2 MCs (2v2). */
  mcIds: ID[];
  displayName: string;
  seed: number;
  isPlayer: boolean;
}

export type MatchStatus = 'pending' | 'ready' | 'live' | 'done' | 'bye';

export interface BracketMatch {
  id: ID;
  round: BracketRoundName;
  /** Position within the round, 0-based, top to bottom. */
  slot: number;
  entrantA: ID | null;
  entrantB: ID | null;
  winner: ID | null;
  /** Judge votes, e.g. { a: 2, b: 1 }. */
  score: { a: number; b: number } | null;
  battleResultId: ID | null;
  /** Where the winner propagates (null for the final). */
  next: { matchId: ID; as: 'entrantA' | 'entrantB' } | null;
  scheduledOn: GameDate;
  status: MatchStatus;
}

export type TournamentStatus = 'upcoming' | 'registration' | 'in_progress' | 'completed';

export interface TournamentInstance {
  id: ID;
  defId: ID;
  /** In-game year this edition belongs to. */
  year: number;
  status: TournamentStatus;
  entrants: BracketEntrant[];
  matches: BracketMatch[];
  /** Ordered list of rounds used by this bracket (derived from bracketSize). */
  rounds: BracketRoundName[];
  championId: ID | null;
  startsOn: GameDate;
}

export interface Trophy {
  id: ID;
  tournamentDefId: ID;
  tournamentInstanceId: ID;
  name: string;
  year: number;
  mcIds: ID[];
  awardedOn: GameDate;
}

/* ========================================================================== */
/* Economy, notifications, settings                                           */
/* ========================================================================== */

export type LedgerKind =
  | 'weekly_event'
  | 'training'
  | 'salary'
  | 'staff_salary'
  | 'prize'
  | 'purse'
  | 'ad_revenue'
  | 'merch'
  | 'sponsor'
  | 'ticket_sales'
  | 'entry_fee'
  | 'booking'
  | 'build'
  | 'upgrade'
  | 'hire'
  | 'signing'
  | 'gear';

export interface LedgerEntry {
  id: ID;
  date: GameDate;
  kind: LedgerKind;
  /** Signed: + income, − expense. */
  amount: Peso;
  note: string;
}

export interface Finances {
  cash: Peso;
  /** Newest first, engine caps length (e.g. 200). */
  ledger: LedgerEntry[];
  lifetimeIncome: Peso;
  lifetimeExpenses: Peso;
}

export type NotificationKind =
  | 'combo'
  | 'great'
  | 'level_up'
  | 'viral'
  | 'trophy'
  | 'battle'
  | 'tournament'
  | 'money'
  | 'unlock'
  | 'achievement'
  | 'warning'
  | 'info';

export interface GameNotification {
  id: ID;
  kind: NotificationKind;
  title: string;
  body: string;
  date: GameDate;
  tick: number;
  read: boolean;
  /** Optional deep-link target (mc id, battle id, tournament id...). */
  refId?: ID;
}

export interface OwnedGear {
  /** Unique instance id. */
  id: ID;
  defId: ID;
  /** MC wearing it, if any. */
  equippedBy: ID | null;
}

export interface Settings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  textSpeed: 'slow' | 'normal' | 'fast';
  reducedMotion: boolean;
  autosave: boolean;
  /** Autosave cadence in in-game weeks. */
  autosaveEveryWeeks: number;
  showTutorialTips: boolean;
}

export interface Unlocks {
  venues: ID[];
  tournaments: ID[];
  stations: StationType[];
  gear: ID[];
  events: ID[];
}

export type AwardCategory = 'mc_of_the_year' | 'best_battle' | 'most_viral' | 'rookie' | 'comeback';

export interface HallOfFameEntry {
  id: ID;
  kind: AwardCategory | 'isabuhay';
  generation: number;
  year: number;
  honorees: { name: string; appearance: Appearance }[];
  citation: string;
  prize: Peso;
}

export type ContentUnlock = {
  kind: 'venue' | 'tournament' | 'station' | 'gear' | 'tier' | 'event';
  id: ID;
};

export interface CareerProgress {
  difficulty: NewGameOptions['difficulty'];
  /** Zero for the original career, incremented each time New Game+ starts. */
  generation: number;
  legacyMcId: ID | null;
  achievements: Partial<Record<ID, { generation: number; date: GameDate }>>;
  hallOfFame: HallOfFameEntry[];
  lastAwardsYear: number;
  pendingAwardsYear: number | null;
  pendingUnlocks: ContentUnlock[];
}

export interface LifetimeStats {
  battlesHosted: number;
  battlesWon: number;
  bodybags: number;
  tournamentsWon: number;
  totalViews: number;
  combosTriggered: number;
}

/* ========================================================================== */
/* Save state                                                                 */
/* ========================================================================== */

export interface SaveMeta {
  saveId: ID;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  playTimeSeconds: number;
  managerName: string;
}

export interface WeeklyEvent {
  id: ID;
  definitionId: ID;
  week: number;
  mcId?: ID;
  rivalId?: ID;
}

export interface RankingEntry {
  mcId: ID;
  rating: number;
  rank: number;
  previousRank?: number;
}

export interface WorldState {
  nextEventWeek: number;
  pendingEvent: WeeklyEvent | null;
  recentEventIds: ID[];
  rankings: { week: number; entries: RankingEntry[] };
}

/**
 * The whole game. Everything is JSON-serialisable. Entity collections are
 * id-keyed records for O(1) lookup; ordering lists live alongside them.
 */
export interface GameState {
  version: typeof SAVE_VERSION;
  meta: SaveMeta;
  clock: GameClock;
  finances: Finances;
  studio: Studio;

  /** Every MC known to the game (signed, free agents, rivals, retired). */
  mcs: Record<ID, MC>;
  /** Display order of the player's roster. */
  rosterOrder: ID[];

  /** Hiring board candidates currently available. */
  staffCandidates: StaffTemplate[];

  training: TrainingState;

  battles: {
    live: BattleState | null;
    chemistry: Record<string, number>;
    results: Record<ID, BattleResult>;
    /** Newest first. */
    history: ID[];
  };

  videos: Record<ID, ViralVideo>;
  world: WorldState;

  tournaments: {
    instances: Record<ID, TournamentInstance>;
    /** Instance id the player is currently registered in, per def. */
    registrations: Record<ID, ID>;
    trophies: Trophy[];
  };

  inventory: Record<ID, OwnedGear>;
  calendar: CalendarEvent[];
  notifications: GameNotification[];
  unlocks: Unlocks;
  lifetime: LifetimeStats;
  career: CareerProgress;
  settings: Settings;

  /** Master RNG seed (engine derives sub-seeds from it). */
  rngSeed: number;
  /** Current RNG state so a reload continues deterministically. */
  rngState: number;
}

export type SaveSlotId = 'auto' | 'slot-1' | 'slot-2' | 'slot-3';

/** Lightweight summary for the Load menu (stored separately from the state). */
export interface SaveSlotSummary {
  slotId: SaveSlotId;
  version: number;
  savedAt: ISODateString;
  labelName: string;
  managerName: string;
  date: GameDate;
  cash: Peso;
  labelFame: number;
  rosterSize: number;
  playTimeSeconds: number;
  /** Set by the load menu when this summary comes from an autosave backup. */
  recovered?: boolean;
}

/** Format written by "Export save" / read by "Import save". */
export interface SaveFile {
  format: 'liptap-save';
  version: number;
  exportedAt: ISODateString;
  summary: SaveSlotSummary;
  state: GameState;
}

/** Migrates an older save payload to the next version. Keyed by FROM version. */
export type SaveMigration = (state: unknown) => unknown;
export type SaveMigrations = Record<number, SaveMigration>;

/** Options for starting a new career. */
export interface NewGameOptions {
  /** Start with the calendar paused while a player sets up their first session. */
  startPaused?: boolean;
  managerName: string;
  labelName: string;
  /** Template id from mcPool for the first signed MC. */
  starterMcId: ID;
  seed?: number;
  difficulty: 'chill' | 'standard' | 'hardcore';
}
