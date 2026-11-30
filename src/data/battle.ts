import type { BattlePrepChoice, BattleTactic, BeatDef, JudgeDef, RoundNumber, TacticDef } from '@/types/game';

export const PEN_PREP_LIMIT = 3;

export const PEN_PREP: Record<BattlePrepChoice, { name: string; effect: string; round: RoundNumber; scoreMultiplier: number }> = {
  research: { name: 'Research opponent', effect: 'Stronger opening angles', round: 1, scoreMultiplier: 1.06 },
  scheme: { name: 'Write scheme', effect: 'Stronger setups and wordplay', round: 2, scoreMultiplier: 1.08 },
  rebuttals: { name: 'Prep rebuttals', effect: 'Stronger closing round and live flips', round: 3, scoreMultiplier: 1.06 },
};

export const TIMING_TARGET = { punchline: [0.55, 0.88], rebuttal: [0.43, 0.88] } as const;

/**
 * Six solo tactics and two team combos. Base tactics keep their original counters.
 */
export const TACTICS: Record<BattleTactic, TacticDef> = {
  wordplay_scheme: {
    id: 'wordplay_scheme',
    name: 'Wordplay Scheme',
    description: 'A multi-bar scheme of double meanings and multis that pays off at the end.',
    primaryStat: 'bars',
    secondaryStat: 'flow',
    staminaCost: 14,
    chokeModifier: 4,
    hypeSwing: { min: 6, max: 18 },
    beats: ['speed_flow', 'haymaker'],
    favoredBy: ['lyricist', 'technical'],
  },
  personals: {
    id: 'personals',
    name: 'Personals',
    description: 'Research-heavy angles on the opponent’s life, losses and lies.',
    primaryStat: 'bars',
    secondaryStat: 'presence',
    staminaCost: 12,
    chokeModifier: 2,
    hypeSwing: { min: 8, max: 20 },
    beats: ['wordplay_scheme', 'comedy_angle'],
    favoredBy: ['aggro', 'lyricist'],
  },
  comedy_angle: {
    id: 'comedy_angle',
    name: 'Comedy Angle',
    description: 'Make the whole venue laugh at the opponent. Timing over toughness.',
    primaryStat: 'presence',
    secondaryStat: 'freestyle',
    staminaCost: 10,
    chokeModifier: 1,
    hypeSwing: { min: 10, max: 22 },
    beats: ['haymaker', 'rebuttal_counter'],
    favoredBy: ['comedy', 'freestyle'],
  },
  speed_flow: {
    id: 'speed_flow',
    name: 'Speed Flow',
    description: 'Double-time cadence switches that bury the opponent in syllables.',
    primaryStat: 'flow',
    secondaryStat: 'delivery',
    staminaCost: 18,
    chokeModifier: 6,
    hypeSwing: { min: 6, max: 16 },
    beats: ['personals', 'comedy_angle'],
    favoredBy: ['speed_flow', 'technical'],
  },
  rebuttal_counter: {
    id: 'rebuttal_counter',
    name: 'Rebuttal Counter',
    description: 'Flip the opponent’s last round against them, live, off the top.',
    primaryStat: 'freestyle',
    secondaryStat: 'bars',
    staminaCost: 12,
    chokeModifier: 8,
    hypeSwing: { min: 8, max: 24 },
    beats: ['personals', 'wordplay_scheme'],
    favoredBy: ['freestyle', 'comedy'],
  },
  haymaker: {
    id: 'haymaker',
    name: 'Haymaker',
    description: 'All-in aggression: loud delivery and a closing punchline built to end careers.',
    primaryStat: 'delivery',
    secondaryStat: 'presence',
    staminaCost: 16,
    chokeModifier: 5,
    hypeSwing: { min: 4, max: 28 },
    beats: ['rebuttal_counter', 'speed_flow'],
    favoredBy: ['aggro', 'speed_flow'],
  },
  tag_team_haymaker: {
    id: 'tag_team_haymaker',
    name: 'Tag Team Haymaker',
    description: 'One MC sets the trap and the other lands the punch. Chemistry raises the payoff.',
    primaryStat: 'delivery',
    secondaryStat: 'presence',
    staminaCost: 17,
    chokeModifier: 8,
    hypeSwing: { min: 9, max: 28 },
    beats: ['speed_flow', 'comedy_angle'],
    favoredBy: ['aggro', 'comedy'],
    teamOnly: true,
    counteredBy: ['rebuttal_counter'],
  },
  relay_scheme: {
    id: 'relay_scheme',
    name: 'Relay Scheme',
    description: 'Pass the mic mid-scheme and finish each other’s rhymes. Chemistry smooths the handoff.',
    primaryStat: 'bars',
    secondaryStat: 'flow',
    staminaCost: 13,
    chokeModifier: 5,
    hypeSwing: { min: 6, max: 18 },
    beats: ['tag_team_haymaker', 'haymaker'],
    favoredBy: ['lyricist', 'technical'],
    teamOnly: true,
    counteredBy: ['personals', 'speed_flow'],
  },
};

export const TACTIC_LIST: TacticDef[] = Object.values(TACTICS);

export function beatsTactic(tactic: BattleTactic, opponent: BattleTactic): boolean {
  return TACTICS[tactic].beats.includes(opponent) || Boolean(TACTICS[opponent].counteredBy?.includes(tactic));
}

export const JUDGE_PERSONAS = {
  lyrical_purist: 'Lyricist', crowd_pleaser: 'Crowd', veteran: 'Veteran',
  comedian: 'Comedy', technician: 'Technician', wildcard: 'Wildcard',
} as const;

export const BEATS: BeatDef[] = [
  { id: 'beat-acapella', name: 'Acapella (Walang Beat)', style: 'acapella', bpm: 0, producer: '—', suits: ['personals', 'rebuttal_counter', 'wordplay_scheme'] },
  { id: 'beat-kanto-boom', name: 'Kanto Boom-Bap', style: 'boom_bap', bpm: 88, producer: 'DJ Tisoy Loops', suits: ['wordplay_scheme', 'haymaker', 'tag_team_haymaker'] },
  { id: 'beat-sampaguita', name: 'Sampaguita Jazz', style: 'jazz_rap', bpm: 84, producer: 'Lolo Vinyl', suits: ['wordplay_scheme', 'comedy_angle'] },
  { id: 'beat-jeepney-trap', name: 'Jeepney Trap', style: 'trap', bpm: 140, producer: 'Beatboy Balut', suits: ['speed_flow', 'haymaker'] },
  { id: 'beat-baha', name: 'Baha sa EDSA', style: 'drill', bpm: 142, producer: 'Ka Bagsik', suits: ['speed_flow', 'personals'] },
  { id: 'beat-barangay-fiesta', name: 'Barangay Fiesta Bounce', style: 'boom_bap', bpm: 94, producer: 'Tito Sampler', suits: ['comedy_angle', 'rebuttal_counter'] },
  { id: 'beat-tondo-rain', name: 'Tondo Rain', style: 'boom_bap', bpm: 90, producer: 'Mix Master Mang Jun', suits: ['personals', 'haymaker'] },
  { id: 'beat-cebu-sunset', name: 'Cebu Sunset Lo-Fi', style: 'jazz_rap', bpm: 80, producer: 'Bisdak Beats', suits: ['wordplay_scheme', 'rebuttal_counter', 'relay_scheme'] },
];

/** Fictional judge panel pool. Engine picks 3 per battle. */
export const JUDGES: JudgeDef[] = [
  { id: 'judge-mang-pen', name: 'Mang Pen', persona: 'lyrical_purist', description: 'Rates pen game and wordplay schemes highly.', tacticWeights: { wordplay_scheme: 1.26, relay_scheme: 1.19, personals: 1.05, comedy_angle: 0.9 }, crowdInfluence: 0.05, barsWeight: 0.24 },
  { id: 'judge-ate-hype', name: 'Ate Hype', persona: 'crowd_pleaser', description: 'Follows the loudest crowd reaction each round.', tacticWeights: { haymaker: 1.06, tag_team_haymaker: 1.06 }, crowdInfluence: 0.95 },
  { id: 'judge-doc-flow', name: 'Doc Flow', persona: 'technician', description: 'Hears every off-beat syllable. Every one.', tacticWeights: { speed_flow: 1.3, wordplay_scheme: 1.1 }, crowdInfluence: 0.15 },
  { id: 'judge-kuya-ogs', name: 'Kuya OG', persona: 'veteran', description: 'Docks stumbles and blanks. Favors personals and counters.', tacticWeights: { personals: 1.1, rebuttal_counter: 1.1 }, crowdInfluence: 0.12, stumblePenalty: 11, blankPenalty: 23 },
  { id: 'judge-tita-tawa', name: 'Tita Tawa', persona: 'comedian', description: 'Gives Comedy Angle the biggest bump on the panel.', tacticWeights: { comedy_angle: 1.35, rebuttal_counter: 1.1, speed_flow: 0.9 }, crowdInfluence: 0.28 },
  { id: 'judge-sir-rebut', name: 'Sir Rebut', persona: 'veteran', description: 'Rewards live counters and marks down chokes.', tacticWeights: { rebuttal_counter: 1.25, haymaker: 1.03 }, crowdInfluence: 0.14, stumblePenalty: 8, blankPenalty: 19 },
  { id: 'judge-dj-wild', name: 'DJ Wildcard', persona: 'wildcard', description: 'Nobody, including DJ Wildcard, knows the vote.', tacticWeights: {}, crowdInfluence: 0.5 },
  { id: 'judge-prof-bars', name: 'Prof. Barra', persona: 'lyrical_purist', description: 'Looks for layered writing, especially schemes and relays.', tacticWeights: { wordplay_scheme: 1.22, relay_scheme: 1.2, haymaker: 0.9 }, crowdInfluence: 0.05, barsWeight: 0.28 },
];
