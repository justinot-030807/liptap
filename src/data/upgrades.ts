import type { GearDef, StationUpgradeDef, StudioTierDef } from '@/types/game';

/** Cost to upgrade a station from level N to N+1 (index 0 = 1→2). Max level 5. */
export const STATION_UPGRADES: StationUpgradeDef[] = [
  { type: 'writing_desk', levelCosts: [1200, 3000, 7000, 15000] },
  { type: 'vocal_booth', levelCosts: [2000, 4500, 9500, 20000] },
  { type: 'cypher_corner', levelCosts: [1500, 3500, 8000, 17000] },
  { type: 'heavy_bag', levelCosts: [1300, 3200, 7500, 16000] },
  { type: 'video_lab', levelCosts: [3000, 6500, 13000, 26000] },
  { type: 'beat_station', levelCosts: [2500, 5500, 11000, 23000] },
];

export const STUDIO_TIERS: StudioTierDef[] = [
  { tier: 1, name: 'Bedroom Setup', description: 'Your tita’s spare room in the compound. Bawal maingay after 10 PM.', upgradeCost: 0, requiredFame: 0, gridSize: { w: 6, h: 5 }, maxStations: 4, maxRoster: 3, maxStaff: 1 },
  { tier: 2, name: 'Garage Studio', description: 'The jeepney is parked outside now. Room for a heavy bag.', upgradeCost: 15000, requiredFame: 50, gridSize: { w: 8, h: 6 }, maxStations: 6, maxRoster: 5, maxStaff: 2 },
  { tier: 3, name: 'Barangay Hall Annex', description: 'The kapitan rents you the old annex. Cyphers run every night.', upgradeCost: 60000, requiredFame: 200, gridSize: { w: 10, h: 7 }, maxStations: 9, maxRoster: 7, maxStaff: 3 },
  { tier: 4, name: 'Indie Label HQ', description: 'A Cubao loft with your logo on the door. Sponsors start calling.', upgradeCost: 200000, requiredFame: 600, gridSize: { w: 12, h: 8 }, maxStations: 12, maxRoster: 10, maxStaff: 4 },
  { tier: 5, name: 'Major Label Tower', description: 'A BGC floor with a view of the whole scene you built.', upgradeCost: 750000, requiredFame: 1500, gridSize: { w: 14, h: 9 }, maxStations: 16, maxRoster: 14, maxStaff: 6 },
];

export const GEAR: GearDef[] = [
  { id: 'gear-taped-mic', name: 'Taped-Up Mic', slot: 'mic', rarity: 'common', price: 300, description: 'Held together by electrical tape and prayers.', statBonus: { delivery: 1 }, unlockFame: 0 },
  { id: 'gear-sm-mic', name: 'Stage Dynamic Mic', slot: 'mic', rarity: 'rare', price: 2500, description: 'The industry workhorse. Survives drops and spit.', statBonus: { delivery: 3 }, unlockFame: 40 },
  { id: 'gear-gold-mic', name: 'Gold Mic', slot: 'mic', rarity: 'legendary', price: 40000, description: 'Champion energy in microphone form.', statBonus: { delivery: 5, presence: 4 }, hiddenBonus: { crowdAppeal: 5 }, unlockFame: 800 },
  { id: 'gear-snapback', name: 'Kanto Snapback', slot: 'headwear', rarity: 'common', price: 400, description: 'Flat brim, sticker still on.', statBonus: { presence: 1 }, unlockFame: 0 },
  { id: 'gear-bucket', name: 'Bucket Hat', slot: 'headwear', rarity: 'rare', price: 1800, description: 'Shade for the eyes, mystery for the vibe.', statBonus: { presence: 2, freestyle: 1 }, unlockFame: 30 },
  { id: 'gear-hoodie', name: 'Night Market Hoodie', slot: 'top', rarity: 'common', price: 600, description: 'Ukay find. Smells faintly of fishball.', statBonus: { stamina: 1 }, unlockFame: 0 },
  { id: 'gear-jersey', name: 'Liga Jersey #23', slot: 'top', rarity: 'rare', price: 2200, description: 'From the barangay basketball league. Legend status.', statBonus: { presence: 2, stamina: 1 }, unlockFame: 40 },
  { id: 'gear-barong-hoodie', name: 'Barong Hoodie', slot: 'top', rarity: 'epic', price: 9000, description: 'Piña-cloth pattern, streetwear cut. Formal but kanto.', statBonus: { presence: 3, bars: 1 }, hiddenBonus: { crowdAppeal: 3 }, unlockFame: 250 },
  { id: 'gear-aviators', name: 'Tito Aviators', slot: 'eyewear', rarity: 'rare', price: 1500, description: 'Hide the nerves behind gold frames.', hiddenBonus: { chokeRisk: -2 }, unlockFame: 20 },
  { id: 'gear-chain', name: 'Silver Rosary Chain', slot: 'chain', rarity: 'rare', price: 3000, description: 'Blessed by Lola. Bars feel protected.', hiddenBonus: { chokeRisk: -2, crowdAppeal: 2 }, unlockFame: 60 },
  { id: 'gear-champ-chain', name: 'Champion Chain', slot: 'chain', rarity: 'legendary', price: 55000, description: 'Heavy. Shiny. Earned.', statBonus: { presence: 5 }, hiddenBonus: { clout: 20 }, unlockFame: 1000 },
  { id: 'gear-tsinelas', name: 'Battle Tsinelas', slot: 'kicks', rarity: 'common', price: 150, description: 'Rubber slippers. Comfortable. Disrespectful.', statBonus: { flow: 1 }, unlockFame: 0 },
  { id: 'gear-kicks', name: 'Retro High-Tops', slot: 'kicks', rarity: 'epic', price: 7500, description: 'Bounce on the beat without trying.', statBonus: { flow: 3, stamina: 2 }, unlockFame: 200 },
  { id: 'gear-notebook', name: 'Dog-Eared Notebook', slot: 'notebook', rarity: 'common', price: 120, description: 'Three years of bars. Do not lose it.', statBonus: { bars: 1 }, unlockFame: 0 },
  { id: 'gear-leather-notebook', name: 'Leather Rhyme Book', slot: 'notebook', rarity: 'epic', price: 8500, description: 'A notebook worthy of a pen god.', statBonus: { bars: 4, freestyle: 1 }, unlockFame: 300 },
];

export const GEAR_BY_ID: Record<string, GearDef> = Object.fromEntries(GEAR.map((g) => [g.id, g]));
