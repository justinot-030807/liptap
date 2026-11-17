import type { ComboRecipe, TrainingDrill } from '@/types/game';

/** Training drills, grouped by the studio station that runs them. */
export const DRILLS: TrainingDrill[] = [
  /* ---------------- writing_desk ---------------- */
  { id: 'drill-multis', name: 'Multis Notebook', description: 'Fill a page with five-syllable rhyme chains. Then another page.', station: 'writing_desk', minStationLevel: 1, statGains: { bars: 3, flow: 1 }, energyCost: 12, cost: 150, durationTicks: 6, xp: 10, greatChance: 0.12, shout: 'Multis!' },
  { id: 'drill-punchline-lab', name: 'Punchline Lab', description: 'Write 40 setups, keep the 3 that hurt.', station: 'writing_desk', minStationLevel: 1, statGains: { bars: 4, presence: 1 }, energyCost: 15, cost: 220, durationTicks: 8, xp: 14, greatChance: 0.1, shout: 'Ayun ang suntok!' },
  { id: 'drill-wordplay', name: 'Wordplay Crossword', description: 'Double meanings, homophones, Taglish flips. Pen and dictionary only.', station: 'writing_desk', minStationLevel: 2, statGains: { bars: 3, freestyle: 1 }, energyCost: 14, cost: 300, durationTicks: 8, xp: 16, greatChance: 0.1, unlocksTactic: 'wordplay_scheme', shout: 'Double meaning!' },
  { id: 'drill-research', name: 'Opponent Research', description: 'Old videos, old tweets, old exes. Build the personals file.', station: 'writing_desk', minStationLevel: 1, statGains: { bars: 2, freestyle: 1 }, energyCost: 10, cost: 120, durationTicks: 6, xp: 10, greatChance: 0.08, unlocksTactic: 'personals', shout: 'May resibo ako!' },

  /* ---------------- vocal_booth ---------------- */
  { id: 'drill-enunciation', name: 'Enunciation Reps', description: 'Tongue twisters until every consonant cuts glass.', station: 'vocal_booth', minStationLevel: 1, statGains: { delivery: 3 }, energyCost: 10, cost: 140, durationTicks: 5, xp: 9, greatChance: 0.12, shout: 'Linaw!' },
  { id: 'drill-breath', name: 'Breath Control', description: 'Full verses in one breath, mic at arm’s length.', station: 'vocal_booth', minStationLevel: 1, statGains: { stamina: 3, delivery: 1 }, energyCost: 14, cost: 180, durationTicks: 6, xp: 11, greatChance: 0.1, shout: 'Hinga... bitaw!' },
  { id: 'drill-aggro-takes', name: 'Aggressive Takes', description: 'Scream-rap reps. The neighbors complain; the delivery improves.', station: 'vocal_booth', minStationLevel: 2, statGains: { delivery: 3, presence: 1 }, energyCost: 18, cost: 260, durationTicks: 7, xp: 15, greatChance: 0.1, unlocksTactic: 'haymaker', shout: 'LAKASAN MO!' },

  /* ---------------- cypher_corner ---------------- */
  { id: 'drill-kanto-cypher', name: 'Kanto Cypher', description: 'Circle up, pass the mic, no repeats allowed.', station: 'cypher_corner', minStationLevel: 1, statGains: { freestyle: 3, presence: 1 }, energyCost: 12, cost: 100, durationTicks: 6, xp: 12, greatChance: 0.12, shout: 'Pasa mic!' },
  { id: 'drill-rebuttal', name: 'Rebuttal Sparring', description: 'A sparring partner throws lines; you throw them back, flipped.', station: 'cypher_corner', minStationLevel: 1, statGains: { freestyle: 4 }, energyCost: 16, cost: 200, durationTicks: 7, xp: 14, greatChance: 0.1, unlocksTactic: 'rebuttal_counter', shout: 'Balik sa’yo!' },
  { id: 'drill-crowd-work', name: 'Crowd Work', description: 'Perform for the tambays outside. Win them over or get heckled.', station: 'cypher_corner', minStationLevel: 2, statGains: { presence: 3 }, hiddenChanges: { crowdAppeal: 1 }, energyCost: 12, cost: 160, durationTicks: 6, xp: 12, greatChance: 0.1, shout: 'Mga kasama!' },

  /* ---------------- heavy_bag ---------------- */
  { id: 'drill-heavy-bag', name: 'Heavy Bag Rounds', description: 'Rap and punch at the same time. Cardio disguised as rage.', station: 'heavy_bag', minStationLevel: 1, statGains: { stamina: 4 }, energyCost: 20, cost: 120, durationTicks: 6, xp: 10, greatChance: 0.12, shout: 'Bugbog sa bag!' },
  { id: 'drill-shadow-rap', name: 'Shadow Rapping', description: 'Full three-round battle against a mirror, with footwork.', station: 'heavy_bag', minStationLevel: 1, statGains: { stamina: 2, delivery: 2 }, energyCost: 16, cost: 150, durationTicks: 6, xp: 11, greatChance: 0.1, shout: 'Isa pa!' },
  { id: 'drill-luneta-jog', name: 'Luneta Sunrise Jog', description: 'A 5K before the jeepneys wake up. Lungs of steel.', station: 'heavy_bag', minStationLevel: 2, statGains: { stamina: 3 }, hiddenChanges: { chokeRisk: -1 }, energyCost: 14, cost: 60, durationTicks: 5, xp: 9, greatChance: 0.08, shout: 'Takbo!' },

  /* ---------------- video_lab ---------------- */
  { id: 'drill-tape-study', name: 'Tape Study', description: 'Rewatch old battles frame by frame. Learn from every choke.', station: 'video_lab', minStationLevel: 1, statGains: { bars: 1, freestyle: 1 }, hiddenChanges: { chokeRisk: -1 }, energyCost: 6, cost: 80, durationTicks: 5, xp: 10, greatChance: 0.1, shout: 'Rewind!' },
  { id: 'drill-content-shoot', name: 'Content Shoot', description: 'Shoot reels, freestyles and BTS clips for the socials.', station: 'video_lab', minStationLevel: 1, statGains: { presence: 2 }, hiddenChanges: { clout: 3, crowdAppeal: 1 }, energyCost: 10, cost: 250, durationTicks: 6, xp: 10, greatChance: 0.12, shout: 'Action!' },
  { id: 'drill-comedy-skits', name: 'Comedy Skits', description: 'Shoot sketch comedy. Timing transfers straight to the stage.', station: 'video_lab', minStationLevel: 2, statGains: { presence: 2, freestyle: 1 }, energyCost: 10, cost: 200, durationTicks: 6, xp: 12, greatChance: 0.12, unlocksTactic: 'comedy_angle', shout: 'Hahaha, cut!' },

  /* ---------------- beat_station ---------------- */
  { id: 'drill-rhythm-lab', name: 'Rhythm Lab', description: 'Metronome drills from 70 to 150 BPM. Stay in the pocket.', station: 'beat_station', minStationLevel: 1, statGains: { flow: 3 }, energyCost: 10, cost: 140, durationTicks: 5, xp: 10, greatChance: 0.12, shout: 'Sa beat!' },
  { id: 'drill-double-time', name: 'Double-Time Drills', description: 'Twice the syllables, half the breath. Welcome to Bagyo Mode.', station: 'beat_station', minStationLevel: 2, statGains: { flow: 4 }, energyCost: 18, cost: 280, durationTicks: 7, xp: 15, greatChance: 0.1, unlocksTactic: 'speed_flow', shout: 'Bilisan!' },
  { id: 'drill-pocket', name: 'Pocket Finder', description: 'Rap over random beats the producer switches mid-verse.', station: 'beat_station', minStationLevel: 1, statGains: { flow: 2, delivery: 1 }, energyCost: 12, cost: 160, durationTicks: 6, xp: 11, greatChance: 0.1, shout: 'Lipat beat!' },
];

/**
 * Kairosoft-style combos: finish both drills back-to-back (same MC, any
 * order, within `windowTicks`) to trigger the big popup.
 */
export const COMBOS: ComboRecipe[] = [
  { id: 'combo-lyricist-awakening', name: 'Lyricist Awakening!', drillIds: ['drill-multis', 'drill-rhythm-lab'], windowTicks: 48, bonusGains: { bars: 3, flow: 3 }, grantsTrait: 'lyricist_awakening', description: 'Multis on paper meet the metronome. The pen finally hears the beat.', hint: 'Paper… then pulse?' },
  { id: 'combo-iron-lungs', name: 'Iron Lungs', drillIds: ['drill-heavy-bag', 'drill-breath'], windowTicks: 48, bonusGains: { stamina: 5 }, grantsTrait: 'iron_lungs', description: 'Heavy bag cardio plus booth breathing. Round three, full volume.', hint: 'Sweat, then breathe.' },
  { id: 'combo-rebuttal-royalty', name: 'Rebuttal Royalty', drillIds: ['drill-research', 'drill-rebuttal'], windowTicks: 48, bonusGains: { freestyle: 4, bars: 1 }, grantsTrait: 'rebuttal_king', description: 'Know their angles, then flip them live.', hint: 'Know them, then answer them.' },
  { id: 'combo-viral-moment', name: 'Viral Moment!', drillIds: ['drill-comedy-skits', 'drill-content-shoot'], windowTicks: 36, bonusGains: { presence: 3 }, bonusHidden: { clout: 10 }, grantsTrait: 'viral_face', description: 'A skit escapes the group chat. Everyone is quoting it.', hint: 'Two cameras rolling…' },
  { id: 'combo-bagyo-mode', name: 'Bagyo Mode', drillIds: ['drill-double-time', 'drill-shadow-rap'], windowTicks: 36, bonusGains: { flow: 3, stamina: 2 }, grantsTrait: 'speed_demon', description: 'Double-time with footwork. Signal No. 4 raised over the venue.', hint: 'Fast mouth, fast feet.' },
  { id: 'combo-ice-veins', name: 'Ice in the Veins', drillIds: ['drill-tape-study', 'drill-crowd-work'], windowTicks: 48, bonusGains: { presence: 2 }, bonusHidden: { chokeRisk: -3 }, grantsTrait: 'ice_veins', description: 'Study the chokes, then face the hecklers. Nerves gone.', hint: 'Watch the falls, face the crowd.' },
  { id: 'combo-punchline-machine', name: 'Punchline Machine', drillIds: ['drill-punchline-lab', 'drill-aggro-takes'], windowTicks: 36, bonusGains: { bars: 2, delivery: 3 }, grantsTrait: 'punchline_machine', description: 'Sharp writing delivered at full volume.', hint: 'Write it sharp, say it loud.' },
  { id: 'combo-cypher-king', name: 'Kanto Cypher King', drillIds: ['drill-kanto-cypher', 'drill-pocket'], windowTicks: 36, bonusGains: { freestyle: 3, flow: 2 }, grantsTrait: 'freestyle_wizard', description: 'Off the top, on any beat, in any kanto.', hint: 'Circle, then switch it up.' },
];

export const DRILLS_BY_ID: Record<string, TrainingDrill> = Object.fromEntries(DRILLS.map((d) => [d.id, d]));
export const COMBOS_BY_ID: Record<string, ComboRecipe> = Object.fromEntries(COMBOS.map((c) => [c.id, c]));
