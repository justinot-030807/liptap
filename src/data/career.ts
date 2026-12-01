import { STATION_TYPES, type AwardCategory } from '@/types/game';
import { COMBOS } from './training';
import { TOURNAMENTS } from './tournaments';
import { VENUES } from './venues';

export const YEAR_END_AWARDS = {
  mc_of_the_year: { name: 'MC of the Year', prize: 6000, eligibility: 'Win a battle this season.' },
  best_battle: { name: 'Best Battle', prize: 4000, eligibility: 'Put on a battle with the loudest crowd and strongest rounds.' },
  most_viral: { name: 'Most Viral', prize: 3000, eligibility: 'Upload a battle video this season.' },
  rookie: { name: 'Rookie of the Year', prize: 2500, eligibility: 'Win in your debut season.' },
  comeback: { name: 'Comeback of the Year', prize: 3500, eligibility: 'Win after dropping two or more straight battles this season.' },
} as const satisfies Record<AwardCategory, { name: string; prize: number; eligibility: string }>;

export const AWARD_CATEGORIES = Object.keys(YEAR_END_AWARDS) as AwardCategory[];
export const YEAR_END_DATE = { month: 12, week: 4 } as const;

export const ACHIEVEMENT_GROUPS = ['Battles', 'Championships', 'Studio', 'Reach & Legacy'] as const;
type AchievementGroup = typeof ACHIEVEMENT_GROUPS[number];

export interface AchievementMetrics {
  battles: number;
  wins: number;
  bodybags: number;
  streak: number;
  venues: number;
  tagWins: number;
  grudgeWins: number;
  overtimeWins: number;
  titles: number;
  uniqueTitles: number;
  rookieTitle: number;
  visminTitle: number;
  tagTitle: number;
  bweltaTitle: number;
  isabuhay: number;
  tier: number;
  roster: number;
  rosterCapacity: number;
  stations: number;
  maxStations: number;
  staff: number;
  gear: number;
  combos: number;
  comboKinds: number;
  level: number;
  views: number;
  videoViews: number;
  fame: number;
  income: number;
  awardKinds: number;
  generation: number;
}

function achievement(
  id: string,
  group: AchievementGroup,
  title: string,
  description: string,
  metric: keyof AchievementMetrics,
  target: number | keyof AchievementMetrics,
) {
  return { id, group, title, description, metric, target };
}

export const ACHIEVEMENTS = [
  achievement('first-battle', 'Battles', 'Mic Check', 'Finish your first battle.', 'battles', 1),
  achievement('first-win', 'Battles', 'First W', 'Win your first battle.', 'wins', 1),
  achievement('win-10', 'Battles', 'On the Card', 'Win 10 battles.', 'wins', 10),
  achievement('win-50', 'Battles', 'Mainstay', 'Win 50 battles.', 'wins', 50),
  achievement('bodybag-1', 'Battles', 'Clean Sweep', 'Earn a unanimous 3–0 verdict.', 'bodybags', 1),
  achievement('bodybag-10', 'Battles', '3–0 Bodybag ×10', 'Win 10 battles by unanimous verdict.', 'bodybags', 10),
  achievement('win-streak', 'Battles', 'Hot Hand', 'Have one MC win five straight battles.', 'streak', 5),
  achievement('tag-win', 'Battles', 'Double Trouble', 'Win a Dos Por Dos battle.', 'tagWins', 1),
  achievement('grudge-win', 'Battles', 'Settled on Stage', 'Win a Grudge Match.', 'grudgeWins', 1),
  achievement('overtime-win', 'Battles', 'One More Round', 'Win in overtime.', 'overtimeWins', 1),
  achievement('venue-sweep', 'Battles', 'Win at Every Venue', 'Win at every venue in the circuit.', 'venues', VENUES.length),
  achievement('title-1', 'Championships', 'First Hardware', 'Win any tournament.', 'titles', 1),
  achievement('rookie-title', 'Championships', 'New Blood', 'Win the Rookie Cypher Open.', 'rookieTitle', 1),
  achievement('vismin-title', 'Championships', 'VisMin Crown', 'Win VisMin Bakbakan.', 'visminTitle', 1),
  achievement('tag-title', 'Championships', 'Twin Mics', 'Win the Dos Por Dos Tag Cup.', 'tagTitle', 1),
  achievement('bwelta-title', 'Championships', 'Balentong Gold', 'Win Bwelta Balentong.', 'bweltaTitle', 1),
  achievement('isabuhay', 'Championships', 'Isabuhay Champion', 'Win the belt at Araneta.', 'isabuhay', 1),
  achievement('every-tournament', 'Championships', 'Complete Trophy Shelf', 'Win every tournament in one career.', 'uniqueTitles', TOURNAMENTS.length),
  achievement('studio-2', 'Studio', 'Room to Grow', 'Upgrade the studio to tier 2.', 'tier', 2),
  achievement('studio-5', 'Studio', 'Record Label HQ', 'Reach studio tier 5.', 'tier', 5),
  achievement('roster-full', 'Studio', 'Full Roster', 'Fill every roster slot at your current tier.', 'roster', 'rosterCapacity'),
  achievement('all-stations', 'Studio', 'Fully Equipped', 'Build one of each station type.', 'stations', STATION_TYPES.length),
  achievement('station-max', 'Studio', 'Dialed In', 'Max out a training station.', 'maxStations', 1),
  achievement('staff-3', 'Studio', 'Behind the Boards', 'Hire three staff members.', 'staff', 3),
  achievement('gear-5', 'Studio', 'Dressed for the Stage', 'Equip one MC with five pieces of gear.', 'gear', 5),
  achievement('combo-1', 'Studio', 'It Clicked', 'Trigger a training combo.', 'combos', 1),
  achievement('combo-all', 'Studio', 'Combo Archivist', 'Discover every training combo.', 'comboKinds', COMBOS.length),
  achievement('mc-level-10', 'Studio', 'Veteran on the Mic', 'Raise a signed MC to level 10.', 'level', 10),
  achievement('views-100k', 'Reach & Legacy', 'Passed Around', 'Reach 100,000 total label views.', 'views', 100_000),
  achievement('views-million', 'Reach & Legacy', '1M Views', 'Reach 1 million total label views.', 'views', 1_000_000),
  achievement('video-100k', 'Reach & Legacy', 'Viral Cut', 'Reach 100,000 views on a single upload.', 'videoViews', 100_000),
  achievement('fame-120', 'Reach & Legacy', 'Word on the Street', 'Reach 120 label fame.', 'fame', 120),
  achievement('fame-1500', 'Reach & Legacy', 'Big Dome Headliner', 'Reach 1,500 label fame.', 'fame', 1500),
  achievement('income-million', 'Reach & Legacy', 'First Million Pesos', 'Earn ₱1 million in lifetime income.', 'income', 1_000_000),
  achievement('award-1', 'Reach & Legacy', 'On the Honours Board', 'Win a Year-End Award.', 'awardKinds', 1),
  achievement('award-all', 'Reach & Legacy', 'Season After Season', 'Win each Year-End Award category.', 'awardKinds', AWARD_CATEGORIES.length),
  achievement('new-game-plus', 'Reach & Legacy', 'Back on the Card', 'Start a New Game+ career.', 'generation', 1),
];
