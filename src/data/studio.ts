import type { Appearance, StaffRole, StaffRoleDef, StaffTemplate, StationDef, StationType } from '@/types/game';

export const STATION_DEFS: Record<StationType, StationDef> = {
  writing_desk: { type: 'writing_desk', name: 'Writing Desk', description: 'A plastic Monobloc, a notebook, and a dying ballpen. Where bars are born.', focus: ['bars', 'freestyle'], buildCost: 800, footprint: { w: 2, h: 1 }, maxLevel: 5, unlockTier: 1, gainBonusPerLevel: 0.1 },
  vocal_booth: { type: 'vocal_booth', name: 'Vocal Booth', description: 'Egg-crate foam on the closet walls. Delivery and breath work.', focus: ['delivery', 'stamina'], buildCost: 1500, footprint: { w: 2, h: 2 }, maxLevel: 5, unlockTier: 1, gainBonusPerLevel: 0.1 },
  cypher_corner: { type: 'cypher_corner', name: 'Cypher Corner', description: 'A sidewalk corner with a speaker and a crowd of tambays.', focus: ['freestyle', 'presence'], buildCost: 1000, footprint: { w: 2, h: 2 }, maxLevel: 5, unlockTier: 1, gainBonusPerLevel: 0.1 },
  heavy_bag: { type: 'heavy_bag', name: 'Heavy Bag', description: 'A sandbag hanging from the mango tree. Stamina for round three.', focus: ['stamina', 'delivery'], buildCost: 900, footprint: { w: 1, h: 2 }, maxLevel: 5, unlockTier: 2, gainBonusPerLevel: 0.1 },
  video_lab: { type: 'video_lab', name: 'Video Lab', description: 'Second-hand laptop, ring light, and every battle ever uploaded.', focus: ['presence', 'bars'], buildCost: 2500, footprint: { w: 2, h: 1 }, maxLevel: 5, unlockTier: 2, gainBonusPerLevel: 0.12 },
  beat_station: { type: 'beat_station', name: 'Beat Station', description: 'An MPC, a turntable, and a crate of lola’s old records.', focus: ['flow', 'delivery'], buildCost: 2000, footprint: { w: 2, h: 1 }, maxLevel: 5, unlockTier: 1, gainBonusPerLevel: 0.1 },
};

export const STATION_LIST: StationDef[] = Object.values(STATION_DEFS);

export const STAFF_ROLES: Record<StaffRole, StaffRoleDef> = {
  beatmaker: { role: 'beatmaker', name: 'Beatmaker', description: 'Cooks beats for training and battle prep.', effectSummary: '+3% flow/delivery drill gains per skill point; better beats in showcases.', baseSalary: 600, hireFee: 1500 },
  hype_man: { role: 'hype_man', name: 'Hype Man', description: 'Keeps morale high and the crowd on your side.', effectSummary: '+1 starting crowd hype per skill point; slows mood decay.', baseSalary: 500, hireFee: 1200 },
  videographer: { role: 'videographer', name: 'Videographer / Editor', description: 'Shoots and edits battle uploads.', effectSummary: '+5% video views and CPM per skill point.', baseSalary: 700, hireFee: 1800 },
  manager: { role: 'manager', name: 'Manager', description: 'Books gigs, negotiates purses, handles contracts.', effectSummary: '+4% purses and sponsor money per skill point; cheaper signings.', baseSalary: 900, hireFee: 2500 },
};

const staffLook = (seed: number, a: Partial<Appearance>): Appearance => ({
  seed,
  skin: 'kayumanggi',
  hair: 'fade',
  hairColor: '#1a1410',
  cap: 'none',
  capColor: '#222222',
  top: 'oversized_tee',
  topColor: '#3a3056',
  shades: 'none',
  mic: 'classic',
  accessory: 'none',
  body: 'regular',
  palette: 'barangay_night',
  ...a,
});

/** Initial hiring board (engine may generate more later). */
export const STAFF_CANDIDATES: StaffTemplate[] = [
  { name: 'Rommel Sison', nickname: 'Beatboy Balut', role: 'beatmaker', skill: 3, salary: 650, hireFee: 1500, quip: 'Isang loop pa, pramis.', appearance: staffLook(101, { accessory: 'headphones', cap: 'backwards_cap', capColor: '#f2b632' }) },
  { name: 'Lorna Villareal', nickname: 'DJ Lola Loops', role: 'beatmaker', skill: 6, salary: 1100, hireFee: 3200, quip: 'Vinyl lang, anak. Vinyl lang.', appearance: staffLook(102, { hair: 'long_tied', hairColor: '#d8d2c8', shades: 'round', accessory: 'headphones' }) },
  { name: 'Jun-Jun Aquino', nickname: 'Kuya Hype', role: 'hype_man', skill: 3, salary: 500, hireFee: 1200, quip: 'MGA KASAMAAA!', appearance: staffLook(103, { top: 'basketball_jersey', topColor: '#e8384f', accessory: 'towel' }) },
  { name: 'Bea Manalo', nickname: 'Megaphone Bea', role: 'hype_man', skill: 5, salary: 850, hireFee: 2100, quip: 'Ingay! Ingay pa!', appearance: staffLook(104, { hair: 'curly_top', cap: 'bucket', capColor: '#3cc4b8' }) },
  { name: 'Paolo Ramirez', nickname: 'Cam Paolo', role: 'videographer', skill: 4, salary: 750, hireFee: 1800, quip: 'Isa pang take, may dumaan na tricycle.', appearance: staffLook(105, { shades: 'square', top: 'windbreaker', topColor: '#2c2442' }) },
  { name: 'Grace Tan', nickname: 'Editor Grace', role: 'videographer', skill: 7, salary: 1300, hireFee: 3800, quip: 'Thumbnail muna bago upload.', appearance: staffLook(106, { skin: 'mestizo', hair: 'side_part', accessory: 'earring' }) },
  { name: 'Ernesto Bautista', nickname: 'Boss Erning', role: 'manager', skill: 4, salary: 950, hireFee: 2500, quip: 'Kontrata muna, bago bars.', appearance: staffLook(107, { hair: 'bald', top: 'barong_hoodie', topColor: '#f6ecd8', accessory: 'chain' }) },
  { name: 'Tess Galang', nickname: 'Ma’am Tess', role: 'manager', skill: 6, salary: 1400, hireFee: 4000, quip: 'Sinong may booking? Ako.', appearance: staffLook(108, { hair: 'long_tied', shades: 'aviator', top: 'bomber', topColor: '#14101f' }) },
];
