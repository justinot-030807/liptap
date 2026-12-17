import type {
  AccessoryStyle,
  Appearance,
  Archetype,
  BattleTactic,
  BodyType,
  CapStyle,
  CoreStats,
  FlipTopDivision,
  FlipTopLeagueStatus,
  FlipTopProfile,
  HairStyle,
  MCTemplate,
  MicStyle,
  PaletteKey,
  ShadesStyle,
  SkinTone,
  TopStyle,
  TraitId,
} from '@/types/game';
import { STAT_CAP } from '@/types/game';
import { hashSeed } from '@/lib/rng';
import { look } from './starterMcs';

/**
 * Verified FlipTop Battle League roster (2010–2026) — compact tuple-encoded.
 * Sources (see THIRD_PARTY_NOTICES.md for full attribution & MIT license):
 *  - 1v1 W-L-D & dates: russluber/project-rap-sheet (MIT, commit fb11d1fdad, manifest 2026-12-13)
 *  - Profiles, hometowns, crews, badges, bios: fliptop.com.ph/emcees (178 profiles)
 *  - Uprising Records roster: uprisingrecords.com.ph/artists
 *  - 2v2 acapella splits & lost-media supplement: matchboxstats.com
 */

const DIVS: readonly FlipTopDivision[] = ["Metro Manila", "Central Luzon", "Calabarzon", "Visayas", "Mindanao", "International", "Unlisted"];
const STATS: readonly FlipTopLeagueStatus[] = ["active", "inactive", "retired", "memoriam"];
const ARCHS: readonly Archetype[] = ["lyricist", "comedy", "speed_flow", "aggro", "freestyle", "technical"];
const CREW_DICT: readonly string[] = ["032 Souldierz","1kiao","3GS","7 Heads","999 Squad","Alas Kwatro","Barrio De Bara","Blast Music","Brgy. Tibay","Crazy Family","Crazy Family Badboys","DC Clan","Dongalo Wreckords","Gerahay Letra","Hiphop22","Illustrado","Ingay Likha","Juan Dela Crew","K Records","Kalawakan Krew","Karabineros","Kartel","Konektado","Lifelinez","Manipesto","Mongol Unit","Morobeats","No Mannas","Norte Suprema","Notoryus","Outbox","Outright","Pangkat Magat","Poetic Mafia","Rep The Hood Ent","Repablikan","Rihipmo","SKRMSHTRXXPZ","Shaman Ubec","Shockra","Skrmsh Entertainment","SundaloniSadam","Tacoma","The Hagda","Uprising","Urban Artist","VBM","Valuarte","Writers’ Block"];
const TITLE_DICT: readonly string[] = ["Dos Por Dos 2012 Champion","Dos Por Dos 2013 Champion","Dos Por Dos 2017 Champion","Dos Por Dos² 2024 Champion","Isabuhay 2013 Champion","Isabuhay 2014 Champion","Isabuhay 2015 Champion","Isabuhay 2016 Champion","Isabuhay 2017 Champion","Isabuhay 2018 Champion","Isabuhay 2019 Champion","Isabuhay 2020 Champion","Isabuhay 2021 Champion","Isabuhay 2022 Champion","Isabuhay 2023 Champion","Isabuhay 2024 Champion","Isabuhay 2025 Champion","Isabuhay 2026 Finalist"];

type RawCrew = number | string;
type RawRow = readonly [
  string,   // 0: slug
  string,   // 1: stageName
  number,   // 2: division index
  string,   // 3: hometown ('' = Unlisted)
  number,   // 4: yearJoined (0 = null)
  number,   // 5: latestYear (0 = null)
  number,   // 6: leagueStatus index
  number,   // 7: archetype index
  number,   // 8: bitmask flags
  number,   // 9: 1v1 wins
  number,   // 10: 1v1 losses
  number?,  // 11: 1v1 draws
  number?,  // 12: 1v1 promo
  number?,  // 13: 1v1 unanimous wins (koWins)
  number?,  // 14: 2v2 wins
  number?,  // 15: 2v2 losses
  (readonly RawCrew[])?, // 16: crews
  (readonly number[])?,  // 17: titles
  string?,  // 18: bioShort
  string?,  // 19: memoriamNote (if memoriam) or statusNote
  string?,  // 20: reppinRaw (when different from crews.join(', '))
];

const RAW_ROWS: readonly RawRow[] = [
["anygma","Anygma",0,"Pasig City",2010,2013,1,0,87,1,0,0,1,1,0,0,[44,"Talksic Ways","AMPON"],[],"Founder / CEO of the world’s most viewed, FlipTop Battle League, and Co-founder and (semi-retired) solo emcee of Uprising Records Philippines. Past member of the groups Talksic Ways and the independent hiphop collective, AMPON.","Founder, CEO & Host (semi-retired solo emcee). PRS logs vs Dirtbag Dan (2010) as 5-0 judged; Matchbox logs it as promo."],
["batas","Batas",0,"Paranaque",2010,2021,2,3,27,20,7,0,0,13,0,0,[15,44,8,"Balian Ng Leeg","Wild Ones Tattoo"],[5,6],"Batas is one of the first emcees to step foot in the FlipTop stage, and his hardcore approach made him the two-time Isabuhay champion. When you go face-to-face with him, you better expect plenty of hurtful words from the first to the last round.","Retired · Mar 18, 2023 (Second Sight 11)"],
["m-zhayt","M Zhayt",0,"Pasig",2014,2026,0,5,440,21,8,1,1,15,5,0,[2,"Rapskallion","MLove"],[11,2],"M Zhayt proved that he’s a solid freestyler when he became champion at FlipTop Process of Illumination 4. When he made his debut at Second Sight 2, he showed everyone that his writtens are as good as his off-the-dome rhymes.","","3GS, Rapskallion, Motus Battle League, MLove"],
["shehyee","Shehyee",0,"Quezon City",2010,2026,0,0,313,9,10,0,1,2,4,0,[],[9,0],"Shehyee debuted at the first Ahon event and is often regarded as one of the most intense emcees in the league. When you’re battling him, you better be prepared to hear plenty of hurtful lines about your professional and personal life.","","Himself"],
["pistolero","Pistolero",0,"Tondo",2014,2026,0,1,440,24,11,0,0,18,0,1,["Tondo Tribe",2,"Hush Musik"],[13],"He may not have won the championship at Process of Illumination 4, but he was still accepted into the main roster thanks to his amazing performance. Tondo’s Pistolero won the hearts of FlipTop fans with his heavy bars and superhuman freestyle skills."],
["gl","GL",3,"Palo, Leyte",2019,2026,0,5,152,16,4,0,1,13,0,0,["Lorem Ipsum",5,"Passion’s Fruit"],[15],"GL made a name for himself in Visayas’ hip-hop scene by participating in underground battle leagues. He then competed at the 2018 Process of Illumination event in Cebu and won the championship. His first match took place at Gubat 8 against Pen Pluma."],
["invictus","Invictus",1,"Olongapo",2015,2026,0,0,440,14,7,0,0,9,0,2,[1],[14],"Invictus is one of the emcees that lifted the “Basta Gapo, bano” curse. He joined the 2015 Process of Illumination in Central Luzon, and even though he didn’t become the champion, his hard-hitting performance landed him a spot in the league’s roster."],
["mhot","Mhot",2,"Cavite",2015,2025,0,5,440,13,0,0,0,12,1,0,[31,30,6,"Area-1","King G","Mula Etivac"],[8],"Ever since 2015, Mhot has been captivating viewers with his clever use of wordplays (particularly his “anagram” style) and references. He is also highly skilled in freestyling, which he proved at the FlipTop tryouts in Calabarzon."],
["j-blaque","J-Blaque",3,"Lapu-Lapu City",2016,2026,0,1,152,12,7,0,1,8,0,0,["C.A.L",4,"SSWB",0],[12],"J-Blaque was one of the standouts at the Process of Illumination 5 tryouts in Cebu. He was part of the special picks, and his first official battle took place at Gubat 5 against Aelekz.","","C.A.L, 999 Squad, SSWB, 032 Souldierz, Rapollo"],
["aklas","Aklas",0,"Las Pinas, Iloilo",2010,2016,1,3,313,11,5,0,3,5,2,1,["Mulat Krew","S.O.S"],[4],"Aklas was part of the very first Process of Illumination and despite not reaching the finals, his impressive freestyle skills were enough to land him a spot in the roster.","","Mulat Krew, Batch 1, S.O.S"],
["katana","Katana",0,"Las Pinas City",2024,2026,0,1,152,10,0,0,0,4,0,0,[3,29,"M-Unit","Kage","LP Thugs"],[16],"Katana first made a name for himself in various underground leagues; his most well-known was his stint at Motus. He made his FlipTop debut in February 2024, competing at the Won Minutes Luzon event."],
["sixth-threat","Sixth Threat",4,"Davao",2016,2023,1,5,152,9,1,0,0,3,0,0,["3 Digitz",12,"Fatal Sign","High Production"],[10],"Sixth Threat became part of the roster after impressing everyone at the Process of Illumination 5 tryouts in Mindanao. He took on Cedie in his debut battle, scoring a 4-1 victory."],
["loonie","Loonie",0,"Pasig/Cebu",2010,2016,1,0,313,8,1,0,2,6,2,1,["Stick Figgas",8,22],[7],"Loonie made his FlipTop debut at the first Second Sight event, and he already proved that he’s a top-tier emcee. A few rappers attempted to copy his signature multisyllabic rhymes, but he remains to be the best to do it."],
["frooz","Frooz",0,"Binangonan",2012,2026,0,1,440,12,15,0,1,5,6,1,["Tha Green House"],[1],"Frooz debuted at the inaugural Dos Por Dos Tournament in 2012 with Elbiz. They lost at the quarterfinals, but in 2013, they joined again and became the champions. Frooz also made a huge impact in FlipTop as a solo emcee."],
["elbiz","Elbiz",0,"Quezon City",2012,2023,1,1,440,10,8,0,0,6,6,1,["Filmico","Lil Nyce Records","Snootch Beats"],[1],"Elbiz made his first appearance at the inaugural Dos Por Dos with Frooz. They lost at the quarterfinals, but at the second tournament, they were able to bounce back by winning the championship."],
["shernan","Shernan",0,"Muntinlupa",2014,2026,0,1,440,10,8,0,7,8,5,0,[2,"Muntinlupa’s Most Wanted","Allstar Production"],[2],"Shernan definitely knows how to entertain the crowd. Despite not reaching the finals of Process of Illumination 4, he was still accepted in the league thanks to his brilliant performance."],
["smugglaz","Smugglaz",0,"Tondo",2010,2023,1,2,313,6,2,0,1,5,4,0,[39,46,14,"SPR"],[0],"Smugglaz is already a renowned rapper even before the birth of FlipTop. So when the league was finally established, he instantly became part of the official roster. He made his debut at Down N South in 2010, where he displayed both his rapid fire flow and…"],
["cygnus","Cygnus",0,"Mabolo, Naga City",2024,2025,0,5,440,1,2,0,0,0,3,0,["Riprap Entertainment",43],[3],"Naga City’s Cygnus began his battle rap career by making waves in leagues such as Engkwentro and Motus. His first FlipTop battle happened at Won Minutes Luzon 3, defeating Jamy Sykes in a showcase of pure lyricism."],
["atoms","Atoms",0,"Polangui, Albay",2024,2025,0,3,440,0,3,0,0,0,3,0,["7 Heads Production",43],[3],"Atoms of Albay started to make an impact in the battle rap scene after giving incredible performances in Motus Battle League. His FlipTop debut took place on the 3rd of August 2024 at Won Minutes Luzon 3."],
["poison13","Poison13",1,"Bataan",2015,2026,0,3,152,30,8,0,2,20,0,0,[2,"Rhyming in Tandem","TLNR","Beatpro","Home Made"],[17],"Poison 13 stood out at the Process of Illumination in Central Luzon, and he improved further when he officially became part of FlipTop’s roster. His creative bars and jokes are delivered through impressive multi-syllabic rhymes, making them even more…","Isabuhay 2026 Finals (vs Keelan, Ahon 17 · Dec 19–20, 2026) pending."],
["jonas","Jonas",2,"Cavite",2011,2026,0,1,440,20,11,0,2,10,1,2,["Breezy Music","Anak Ng Madre","Beats By Foe",2],[],"Here’s a trivia, Jonas’ FlipTop debut was actually in 2011 at the Bara Ko, Barako event. He lost his first battle and suddenly fell off the radar. In 2015, Jonas re-emerged at Process of Illumination 5, where he reached the finals."],
["lhipkram","Lhipkram",0,"Malaban, Las Pinas",2015,2026,0,3,440,19,9,0,0,12,1,2,[2,"URBAN CALI","Team Pinsan"],[],"Lhipkram got accepted into the league after a remarkable performance at the Process of Illumination 5 in Metro Manila. He lost his debut battle against Doc Pau, but was able to bounce back at Second Sight 4 by defeating El Quiel."],
["tipsy-d","Tipsy D",1,"Bataan",2011,2025,0,5,440,18,4,0,1,17,5,4,["Abakadaz","Brixxology",30,31],[],"When it comes to “bars”, Tipsy D is one of the first names that come to mind. After impressing the audience at Gapo De Gulat 2, he continued to improve his pen game."],
["batang-rebelde","Batang Rebelde",2,"Cavite",2011,2026,0,2,440,17,13,0,1,10,0,1,["Lo’ Waist Gang",7,"Exodus"],[],"Batang Rebelde made his FlipTop debut in December of 2011, scoring an impressive victory against Jonas. He then joined the first Dos Por Dos Tournament with Rapido and even though they lost the first round, the crowd still enjoyed their performance."],
["plazma","Plazma",0,"Quezon City",2010,2025,0,3,27,15,15,0,1,10,0,0,[44,"MDK",48],[],"Plazma started out in the English Conference, giving a solid performance at FlipTop’s first Second Sight event. While other emcees rely mostly on bars and jokes, Plazma stays true to his “Horrorcore” style of battling."],
["hazky","Hazky",0,"Antipolo",2014,2026,0,2,440,15,12,0,1,10,0,1,[27,36,"Hazky TV"],[],"Antipolo’s Hazky joined the fourth Process of Illumination 4 in 2014, and after an impressive showing, he became part of the main roster. He proved that he wasn’t a fluke when he scored a 5-0 victory against Nerdskillz at Kataga 2."],
["blkd","BLKD",2,"Cavite/Quezon City",2010,2019,1,0,315,15,9,0,0,10,1,0,[44,30],[],"BLKD joined the first FlipTop tryout in 2010, and even though he wasn’t able to reach the finals, his performance earned him a spot in the roster. Fast forward to the present, the Cavite-born emcee has become synonymous with “bars”.","","Uprising, Batch 1, Outbox"],
["thike","Thike",2,"Antipolo",2012,2025,0,4,440,14,8,0,0,9,0,3,[27,"RPN Records"],[],"FlipTop decided to give Thike a shot after watching his impressive 2009 freestyle battle against Damsa on YouTube. The Antipolo-based emcee faced the same opponent in his debut in the league and won by unanimous decision."],
["apekz","Apekz",0,"Valenzuela",2010,2022,1,0,313,14,6,0,2,13,1,1,[14],[],"Apekz first appeared at the inaugural Second Sight event, where he took on Harlem in a freestyle battle. He may have lost his FlipTop debut, but he quickly made an epic comeback at Ahon 1, outrapping Snatch for three rounds."],
["sayadd","Sayadd",0,"Quezon City",2010,2026,0,0,315,13,19,0,1,4,2,1,[15,44],[],"Arguably the most sinister voice in Philippine battle rap, Sayadd quickly made an impact at the very first Process of Illumination. His menacing delivery blends well with his intricate bars and rhyme schemes."],
["goriong-talas","Goriong Talas",0,"Quezon City",2010,2026,0,3,315,13,18,0,2,6,0,1,[15,44],[],"Spade, now known as Goriong Talas, immediately became well-known after winning the inaugural FlipTop tryouts in 2010. In his debut at Down N South, he was able to showcase his raw aggression and complex rhymes."],
["sinio","Sinio",1,"Pampanga",2011,2025,0,1,440,13,6,0,0,10,3,2,[31,"Copyright","Ground Zero","Caps 4 All","Real Jokes Clothing"],[],"Sinio quickly established himself as FlipTop’s “joke king” when he first appeared at Gapo De Gulat 2. Whether it’s written or freestyle, his comedic bars always leave a lasting impression."],
["cripli","CripLi",2,"Naga",2016,2026,0,1,440,13,5,0,0,10,2,1,[17,6],[],"CripLi traveled all the way from Naga to Calabarzon just to be part of the Process of Illumination 5 tryouts. His dedication paid off when he got accepted into the league’s official roster."],
["g-clown","G-Clown",2,"Rizal",2012,2026,0,0,440,12,10,0,0,6,0,2,["Lego Music","King of Kings Clothing"],[],"G-Clown made his FlipTop debut at Kataga, beating J-Lem with his swift flow, aggressive delivery, and complex multis. His trademark style clicked with the audience, and he improved it further in his next battles."],
["romano","Romano",1,"Cabanatuan",2014,2024,3,1,312,12,8,0,0,9,2,1,[2,31,"Cursebox","Rappscab Music","Nefra","TKConnection"],[],"Hailing from Cabanatuan, Romano instantly won the hearts of fans upon his FlipTop debut. His jokes may be less complex than others, but his aggressive delivery makes them effective. Another notable strength of his is his freestyle skill.","In Memoriam · Feb 27, 2025"],
["asser","Asser",3,"Cebu",2014,2024,0,4,152,11,12,1,0,6,0,0,[2,"Indika","Sevenwordz Production"],[],"Asser started out at the Ubec Mindfields Tryouts, where he was crowned the champion. In his debut battle at Gubat 1, he proved that he truly belongs in the league. If you go one-on-one with Asser, expect him to break your rapping style down in the most…"],
["kregga","Kregga",4,"Cagayan de Oro",2013,2026,0,3,26,11,9,1,1,6,0,0,[44],[],"Kregga first made his presence felt in 2013 at the FlipTop Mindanao tryouts. The Cagayan de Oro native immediately stood out thanks to his wide vocabulary. He spits these complex lines with a relatively calm delivery, which adds to his uniqueness."],
["zend-luke","Zend Luke",4,"Cagayan de Oro City",2019,2026,0,0,152,11,10,0,0,7,0,0,[5,"Silangan","Trono sa Oro","BDYBG"],[],"Zend Luke quickly became one of the Mindanao Division’s most recognized names thanks to his very impressive Filipino vocabulary and relentless aggression. He first made waves at the 2018 Process of Illumination tryouts event, where he ended up in the special…"],
["fukuda","Fukuda",4,"Cagayan de Oro",2013,2024,0,0,440,11,9,0,0,3,1,0,["Mindanao Batch 2","SouthDoggz","SLTG","Rap Batikos"],[],"CDO’s Fukuda officially joined the league’s roster after showcasing his rapping skills at the Mindfields Tryouts in Mindanao. His pen game vastly improved at the 2017 and 2018 Isabuhay tournaments, which led him to the semi finals."],
["harlem","Harlem",0,"Pasig City",2010,2026,0,4,313,10,14,1,0,9,4,2,[],[],"Harlem’s first FlipTop appearance was at Second Sight in 2010, where he won against Apekz in a freestyle match. From there, he continued battling and scored a few noteworthy victories.","","Myself"],
["sak-maestro","Sak Maestro",4,"Davao/Gensan",2013,2026,0,0,26,10,11,0,1,7,0,0,[44,"Pakyu Lima Budots Crew"],[],"Sak Maestro may have lost his debut battle against Zero Hour at the inaugural Pakusganay event, but it was the night where people witnessed his one-of-a-kind technical skill.","","Uprising/Pakyu Lima Budots Crew"],
["jdee","JDee",1,"Mariveles, Bataan",2019,2026,0,5,152,10,8,0,0,6,0,0,[],[],"JDee started out as a battle emcee in Bataan’s underground scene. In 2018, he joined FlipTop’s Central Luzon tryouts and was able to reach the finals. Despite not winning the championship, his performance was still enough for him to earn a spot in the…","","Myself"],
["cnine","CNine",1,"Malolos, Bulacan",2019,2025,0,4,152,10,6,0,0,6,0,0,[2,"BFPRO","Himagsikan"],[],"CNine is a well-known emcee in Bulacan’s underground hip-hop scene. He then decided to join FlipTop’s 2018 Process of Illumination tryouts in Pampanga. His flawless freestyle skills were showcased all throughout, ultimately leading to a championship win."],
["manda-baliw","Manda Baliw",0,"Antipolo",2022,2026,0,2,152,10,4,0,0,7,0,0,["Mybngthugs","WPCHood","Alyansa Paikot","RIHIPMO","Antipolo’s Finest"],[],"Manda Baliw joined the Process of Illumination 6 tryouts in Metro Manila. He wasn’t able to advance to the next round, but that didn’t stop him from pursuing his hip-hop dreams. The Antipolo emcee continued battling in leagues such as Motus, FRBL, and Sunugan."],
["ej-power","EJ Power",1,"Bataan",2015,2026,0,1,152,10,3,0,0,7,0,0,["Olympuz",30,"Danger Zone"],[],"Despite not reaching the finals of the Process of Illumination in Central Luzon, Bataan’s EJ Power was still accepted into the roster thanks to his solid performance."],
["zaito","Zaito",2,"Cavite",2010,2025,0,1,315,9,20,0,3,3,0,1,[44],[],"Even before the league started, Zaito is already regarded one of the best freestylers in the Philippines. He was so impressive on the mic that FlipTop invited him to its first Ahon event."],
["marshall-bonifacio","Marshall Bonifacio",3,"Iligan/Cebu",2016,2026,0,0,90,9,13,0,1,7,0,0,["Dimokaya063",30,48,"TKS",44],[],"Marshall’s battle against Sak Maestro in a different league immediately caught the attention of the FlipTop staff. The league gave him an opportunity to prove himself at Process of Illumination 5, and he didn’t disappoint.","Inducted into Uprising Records · Nov 20, 2026.","Dimokaya063, Rapollo, Outbox, Writers’ Block, TKS"],
["j-king","J-King",1,"Cabanatuan",2015,2025,0,5,440,9,11,0,0,6,2,1,["Cmpro",31,2,"Teritoryo"],[],"On the 7th of August 2015, J-King travelled from Cabanatuan to Metro Manila just to participate at the 5th Process of Illumination. Now that’s what you call dedication. He showed his supreme freestyling skills and ended up winning the whole thing."],
["k-ram","K-Ram",2,"Dasmarinas, Cavite",2019,2026,0,4,440,9,10,0,0,7,1,1,["Chillionaire Clo.","Palifornia",2,"Urban Cali"],[],"K-Ram was a special pick at the 2018 Calabarzon Process of Illumination tryouts. He battled One Lie Ace on his debut battle and got a unanimous decision win. Since then, K-Ram continued his FlipTop journey, scoring more impressive victories along the way."],
["slockone","SlockOne",2,"La Pinas",2019,2026,0,0,440,9,10,0,0,7,1,1,[2,"Team Kumpronta","Team KLB","South Choppers"],[],"SlockOne began making waves at various underground battle leagues. In 2018, he participated at the Calabarzon Process of Illumination tryouts and ended up as one of the special picks."],
["akt","AKT",1,"2200, 2110",2010,2021,1,0,313,9,8,0,0,5,1,2,["Indigo Friends",37],[],"AKT, formerly known as Nico, is a FlipTop OG. He was part of the inaugural FlipTop event in Olongapo (Gapo De Gulat), taking on Sayadd. His first loss didn’t stop him at all from continuing his battle rap journey."],
["rudic","Rudic",4,"Pagadian",2011,2019,1,3,152,9,8,0,0,4,0,0,["MTM Brand","Ruby Ibarra Beats","Bangsamoro Artist",26],[],"Formerly known as Makatang Taga Mindanao, Rudic went to Metro Manila from Pagadian in early 2011 just to participate at the second Process of Illumination tryouts. Despite not reaching the finals, he still became part of the league’s official roster after…"],
["dello","Dello",0,"Tondo",2010,2016,1,4,25,9,4,0,0,5,0,0,["Skwaterhawz",25,46],[],"Dello made his debut at the first Second Sight and even though he lost, the audience was still captivated by his jokes and multi-syllabic rhymes. He then showed his off-the-dome skills in his battle with Target at the inaugural Ahon event."],
["sur-henyo","Sur Henyo",0,"Baguio City",2015,2026,0,1,440,9,3,0,0,6,1,0,["Pamilyari Ent","PKC",34,"Mensaheros","Hukbong Lirikal"],[],"Sur Henyo was part of the 2015 Process of Illumination in Central Luzon and his impressive showing was enough to get him a spot in FlipTop. He lost his first two battles, but was able to bounce back at the 2017 Isabuhay tournament."],
["damsa","Damsa",0,"Laguna",2010,2022,1,2,313,8,18,0,0,4,2,2,[31,41,"Vigilante Family","Lloks",34],[],"There are only a few emcees in FlipTop who can flawlessly rap fast, and Damsa is one of them. While his debut at Down N South in 2010 was a bit unimpressive, he bounced back at Grain Assault 2 using his trademark flow."],
["liljohn","LilJohn",0,"Paranaque",2014,2019,3,1,24,8,11,0,0,6,0,0,["Paranaque Rebels",2],[],"LilJohn was already killing it in freestyle battles way before FlipTop began. So when he joined Process of Illumination 4 in 2014, he was able to reach the finals and became co-champion (with M Zhayt) easily.","In Memoriam · Oct 20, 2019","Paranaque Rebels"],
["apoc","Apoc",0,"Makati",2010,2024,0,3,315,8,10,0,0,5,2,1,[44,"RAW","Dukes","Bilog",48,"Sabertooth Academy"],[],"Apoc was part of the inaugural Grain Assault event, and while he lost his first few battles due to chokes, he was able to bounce back at Aspakan 1 by verbally demolishing Sayantipiko. Since then, he ascended to the top and has no plans of climbing down."],
["vitrum","Vitrum",2,"Cavite/Mandaluyong",2019,2026,0,3,440,8,10,0,0,5,1,1,[24,"Tabakk",16],[],"Vitrum started his battling career by competing in various underground leagues in the country. He then joined the Process of Illumination tryouts in 2018 and after a superb performance, became part of the special picks."],
["mastafeat","MastaFeat",2,"GMA, Cavite",2019,2026,0,3,152,8,8,0,1,2,0,0,["Masters Connection","BNS",9,"Maharlika","Man Illa Music","Puyat Fam"],[],"MastaFeat was one of the most well-known names in Bahay Katay. He then decided to join the 2018 Process of Illumination tryouts in Calabarzon. Despite losing at the finals, MastaFeat’s performance was still enough to earn him a spot on FlipTop’s roster."],
["andy-g","Andy G",0,"San Pedro, Laguna",2010,2017,1,2,313,8,7,0,1,5,0,1,[11,"Double Cross","The Real Southside Prod."],[],"Laguna’s Andy G made his debut in mid 2010, and while he had an unimpressive start, he was able to bounce back quickly. His first win was against Harlem at Ahon 2, where he showed his more serious side."],
["ruffian","Ruffian",0,"Baras, Rizal",2023,2026,0,3,152,8,5,0,0,6,0,0,["Bars","Rizal"],[],"It didn’t take long for Ruffian to catch the attention of FlipTop. He won Floodway Rap Battle League’s 1UP Tournament in 2021 and was a finalist at Sunugan sa Kumu in 2022. In 2023, Anygma finally gave him a spot on the league’s roster."],
["maxford","Maxford",4,"Davao",2011,2019,1,5,440,8,4,0,1,5,2,3,[18,"P.I.C.","Mindanao Illest"],[],"Maxford already made history in his 2011 debut by being part of the first ever Bisaya Conference battle. He took on Whitey Uno and was able to captivate the audience from rounds 1 to 3."],
["rapido","Rapido",2,"Cavite",2011,2025,0,2,440,7,10,1,0,3,3,2,[41,"Team DF"],[],"Rapido’s first appearance was at Bara Ko, Barako in 2011, where he won against Papew by unanimous decision. His performance was solid indeed, but it was his clash with CrazyMix at Kataga that made him popular among FlipTop fans."],
["c-quence","C-Quence",2,"Dasmarinas, Cavite",2019,2023,1,3,24,7,4,0,0,6,0,0,[24,33],[],"C-Quence is the definition of heart. He went home empty-handed at the 2018 Process of Illumination in Calabarzon, but decided to join again at the Metro Manila event where he became part of the special picks."],
["ban","Ban",3,"Ibabao, Cordova, Cebu & Ibo, Lapu-Lapu City",2023,2026,0,1,152,7,3,0,0,4,0,0,[38,"CRBL","Kampo"],[],"One of the special picks from Process of Illumination 7, Ban first became well-known in Visayas after becoming the CRBL Champion in 2019 and reaching the finals of RAPOLLO’s Laglag Bara 5 Tournament in 2022.","","Shaman Ubec, RAPOLLO, CRBL, Kampo"],
["towpher","Towpher",2,"Naga",2016,2026,0,1,440,7,1,0,0,3,2,1,[17,"NCHC",9,6],[],"Towpher travelled for over 20 hours from Naga to Calabarzon just to participate at the fifth Process of Illumination tryouts. The long drive didn’t stop him from giving a solid performance, which landed him a spot in the league’s roster."],
["nikki","Nikki",4,"Digos",2013,2026,0,1,152,6,8,0,1,4,0,0,["Heneral Luna","Supremebloodz","Binigwasay","Erlan aka Teddymon"],[],"Nikki became part of FlipTop’s roster after giving a remarkable performance at the 2013 Mindfields Tryouts in Mindanao. Fans of the league instantly got hooked to his rhyme schemes and classic Pinoy humor."],
["luxuria","Luxuria",0,"Binangonan, Rizal",2019,2026,0,1,152,6,7,0,1,3,0,0,["Unlock Clothing"],[],"Luxuria started her battle rap career in Sunugan. She quickly stood out thanks to her intimidating presence and impeccable rap skills. The Rizal-born emcee decided to join the 2018 Process of Illumination tryout and became one of the special picks.","","Myself, Unlock Clothing"],
["melchrist","Melchrist",0,"Batangas & Iligan",2010,2016,1,3,313,6,7,0,0,3,2,2,[25,"Aki Rhyme State"],[],"Born in Batangas, Melchrist is one of the very few emcees in FlipTop who has the perfect aggressive delivery. Making him even more effective as a battle rapper are his brutal, no-nonsense rhymes."],
["yuniko","Yuniko",0,"Caloocan City",2019,2026,0,4,152,6,7,0,0,4,0,0,["NJ Records",5,28],[],"Representing Caloocan City, Yuniko first emerged in the league as a participant at the 2018 Metro Manila Process of Illumination. His impeccable freestyle skills were enough to make him the champion."],
["emar-industriya","Emar Industriya",2,"Cavite",2015,2025,0,0,26,6,6,0,1,3,0,0,[44,"Writers' Block"],[],"Emar Industriya is one of the few emcees in FlipTop who represents the leftfield style of battling to the fullest. He instantly became part of the roster after an impressive performance at the Process of Illumination 5 in Metro Manila."],
["saint-ice","Saint Ice",0,"Paranaque City",2011,2026,0,5,440,6,6,0,0,1,0,1,["CIDA","AOJ"],[],"Formerly known as Ice Rocks, Saint Ice became part of the FlipTop roster in 2011 after an impressive performance at the finals of the third Process of Illumination. His first official battle took place at the inaugural Zoning event where he took on Lloyd in…"],
["empithri","Empithri",3,"Surigao City, SDN & Baybay City, Leyte",2023,2026,0,1,152,6,5,0,0,4,0,0,["SURB League","Batakanay","A-Zylum"],[],"Empithri is the first emcee from Surigao to battle in FlipTop’s Gubat event. After his impressive performance, there’s no doubt we will see more of him in the league. Empithri first gained recognition by becoming the 2019 SURB League Champion.","","SURB League, RAPOLLO, Batakanay, A-Zylum"],
["kris-delano","Kris Delano",0,"Manila",2010,2017,1,3,313,6,5,0,0,3,1,2,["Shots Fired Cartel"],[],"Formerly known as Hallucinate, Kris Delano officially joined FlipTop in September of 2010, beating Fuego in an English Conference battle. He then decided to showcase his skills in Tagalog by participating at the 2013 Dos Por Dos with Ice Rocks."],
["makii","Makii",3,"Mandaue City & Escalante, Negros Occidental",2014,2022,1,2,24,6,5,0,0,3,0,0,[0,4,"Island Boy$",2],[],"Makii is a finalist at the Ubec Mindfields Tryouts, and despite not winning the championship, his amazing performance still earned him a spot in FiipTop’s roster. He has several impressive wins under his belt, the most recent of which was against GI in a…"],
["onlison","Onlison",4,"Tagum City & Davao City",2013,2022,1,5,312,6,4,0,0,4,0,1,[],[],"Previously known as Ran, Onlison became part of the FlipTop roster after an impressive showing at the 2013 Mindfields Mindanao Tryouts. His heavy metaphors and witty angles quickly caught the attention of viewers.","","Myself"],
["target","Target",0,"Paranaque",2010,2016,1,3,313,6,3,0,3,4,1,1,[11],[],"Target has already competed in various freestyle battles way before the league was established. The Paranaque-born emcee decided to give the modern format a try by joining the first ever Second Sight event. He took on Luke and scored a 5-0 victory with ease."],
["pricetagg","Pricetagg",0,"La Union/Sta. Mesa",2011,2017,1,0,312,6,0,0,2,3,1,1,["Rep The Hood","Shots Fired","Black Rose Tattoo"],[],"Pricetagg’s solid lyricism in one of his old tracks impressed the FlipTop staff so much that they decided to give him a battle at the first Zoning event. He took on Badang, and just like his songs, he represented Gangsta Rap to the fullest."],
["plaridhel","Plaridhel",4,"Tagum City",2019,2026,0,1,152,5,11,0,0,2,0,0,["Candelabra"],[],"Plaridhel began his hip-hop journey as an emcee in Tagum’s underground scene. He decided to join the 2018 Mindanao Process of Illumination tryouts where he ended up as a special pick."],
["lanzeta","Lanzeta",1,"Olongapo",2015,2021,1,4,312,5,9,0,0,4,0,2,[1],[],"Just like Invictus, Lanzeta also helped Olongapo rise up from all the hate. He first appeared at the Central Luzon Process of Illumination in 2015, where he became champion."],
["sirdeo","SirDeo",1,"Mariveles, Bataan",2019,2026,0,1,152,5,8,0,1,2,0,0,["MHP","BRC","Niyowma Production"],[],"SirDeo immediately gained a cult following in the underground battle scene thanks to his blend of theatrics and unorthodox humor. He officially joined the league in 2018 after becoming one of the special picks at the Process of Illumination tryouts."],
["abra","Abra",0,"Pasig",2010,2022,1,5,313,5,7,0,0,4,3,2,["LDP","Team Sunday",22],[],"Abra was already a well-known freestyler in the late 2000’s, so when FlipTop was established, he immediately got a spot in its roster. He lost his debut battle, but was able to bounce back at the inaugural Bwelta Balentong event."],
["flict-g","Flict-G",0,"Quezon City/Mandaluyong",2010,2018,1,3,313,5,7,0,0,4,2,2,["Republikan Syndicate",39,9],[],"Flict-G is another name that comes to mind when talking about the best speed rappers in the country. Just like Smugglaz, he was already spitting rapid fire flows way before the league started."],
["jr-zero","JR Zero",4,"Davao City & Polomolok, South Cotabato",2019,2026,0,3,152,5,6,0,0,4,0,0,["3Digitz","R-mus",12],[],"JR Zero was one of the special picks at the 2018 Process of Illumination tryouts in Davao. He then competed at two Won Minutes events in Mindanao, winning both by unanimous decision."],
["castillo","Castillo",3,"Iloilo City",2019,2025,0,5,440,5,5,0,0,3,0,1,[2,"Panda Gang","Holla Gang"],[],"Castillo began his battle rap journey as an emcee for the underground league Gerahay Letra. His undeniable skills were eventually discovered by Anygma in 2019. Castillo then made his FlipTop debut at the first Won Minutes event in Cebu, beating Jahmen J via…"],
["lilstrocks","LilStrocks",3,"San Miguel, Bohol",2019,2026,0,1,152,5,5,0,0,2,0,0,["Burl",38,2],[],"LilStrocks first gained recognition by competing at Rapollo, a battle league based in Cebu. In 2018, he decided to participate at the Visayas Process of Illumination tryouts and ended up as a special pick.","","Burl, Shaman Ubec, Rapollo, 3GS"],
["3rdy","3rdy",4,"Davao City",2023,2026,0,0,152,5,4,0,0,3,0,0,[],[],"Davao’s 3rdy first appeared at the Won Minutes Mindanao event in June 2023. Many applauded his lyricism but his battle against Negho Gy at the finals of Motus Battle League’s Pedestal 2 Tournament is where he truly gained recognition.","","Unknown, Motus"],
["zero-hour","Zero Hour",4,"Davao City",2012,2019,1,0,152,5,4,0,0,2,0,0,["Down Loud Crew"],[],"Already a legend in the Davao underground hip-hop scene, Zero Hour made his FlipTop debut in 2012 at Different Ways 2. He lost against Aklas but his intricate lyricism and spoken word-type delivery still caught the attention of battle rap fans."],
["sincity","SinCity",0,"Quezon City & Las Vegas",2010,2015,1,1,25,5,3,0,0,1,0,0,["Hi:Fan","702"],[],"SinCity is undoubtedly one of the emcees who elevated FlipTop’s English Conference. In his debut at Down N South, he scored a major upset victory over crowd-favorite Skarm."],
["fangs","Fangs",3,"Cebu",2014,2022,1,5,312,5,2,0,1,3,0,1,["Evolclowns","AMF","Whutitdo","Selda Kwarto"],[],"Fangs joined the FlipTop roster after impressing everyone at the Ubec Mindfields Tryouts. His first match was against Zeus in the Bisaya Conference, where he emerged victorious in dominating fashion.","","Evolclowns, Rapollo, AMF, Whutitdo, Selda Kwarto"],
["shaboy","Shaboy",0,"Siniloan, Laguna | Las Pinas City",2024,2026,0,0,152,5,2,0,0,4,0,0,["BheBheBoyz","Batang Salubungan"],[],"Shaboy didn’t become part of the FlipTop roster after his controversial stunt with SirDeo at Ahon 13. As a matter of fact, he already made a name for himself in the underground battle circuit prior to that, competing in leagues such as Motus and PULO."],
["daddie-joe-d","Daddie Joe D",0,"Laguna / Manila",2010,2012,1,2,25,4,9,0,0,3,0,0,["3LC","TopSide Production","G-records"],[],"Daddie Joe D debuted at the first Ahon event, where he shocked everyone by beating Shehyee. His hard punchlines and swift flow were enough to destroy his opponent. He may have lost his next three bouts, but he was able to redeem himself at Ahon 2 against…"],
["zaki","Zaki",0,"Pasig",2021,2026,0,0,24,4,7,0,0,1,0,0,[26,"Explicit"],[],"Formerly known as RNSM, Zaki first made his presence known in the underground battle scene. He quickly became well-known when he joined Sunugan’s tournament in 2021 and reached the finals by beating top names such as M Zhayt, Romano, and Lhipkram."],
["prince-rhyme","Prince Rhyme",0,"Gentri, Cavite & Pasay",2015,2023,1,3,312,4,6,0,0,3,0,1,[2,"Debt Slave Apparel"],[],"Prince Rhyme became an official FlipTop battle emcee after an impressive showing at the 2015 Metro Manila Process of Illumination Tryouts. He lost his first four matches then decided to take a break from battle rap in 2017."],
["illtimate","Illtimate",1,"Mabalacat, Pampanga",2019,2023,1,0,440,4,5,0,0,3,1,1,[],[],"Illtimate gained a small following in the underground scene after competing in different amateur battle leagues in the country. The Pampanga-based emcee quickly became well-known for his captivating pen game.","","Himself"],
["tatz-maven","Tatz Maven",4,"General Santos City",2015,2019,1,0,26,4,4,0,0,1,0,0,[44,32,"OSD"],[],"Tatz Maven’s skill as an emcee and producer was enough for the people behind FlipTop to make him part of the roster. In his debut battle against Dosage, the emcee from GenSan proved that he belongs in the league."],
["class-g","Class G",0,"Silang, Cavite",2023,2025,0,2,24,4,3,0,0,1,0,0,["Imperyalismo","4118 Music"],[],"Class G took the battle rap world by storm by becoming Motus Battle League’s Pedestal 2022 Tournament Champion. It was enough to get him a spot in FlipTop in early 2023. Class G finally made his debut at Second Sight 11, facing off against Lax Hartis.","","Motus Battle League, Imperyalismo, 4118 Music"],
["cool-kidd","Cool Kidd",4,"Davao City",2011,2016,1,0,312,4,3,0,0,3,1,0,["MurderCapital",20],[],"Cool Kidd debuted in 2011 at 082 Magnitude, scoring an impressive victory against Madd NJ. Fans were treated to some awe-inspiring rhyme schemes and clever angles. From there, his pen game further improved, which led to some underrated classics against…"],
["one-lie-ace","One Lie Ace",2,"General Trias, Cavite",2019,2024,0,3,24,4,3,0,0,1,0,0,[2,"Katropar","GSounds Entertainment"],[],"After making a name for himself in the underground battle scene, One Lie Ace decided to join the Process of Illumination 6 tryouts. The emcee from General Trias ended up as one of the special picks of the night."],
["bisente","Bisente",0,"Tondo, Manila / Dasmarinas, Cavite",2024,2026,0,0,440,4,2,0,0,2,0,1,["BRKO Records","All Blvcks",29,"VIP’S"],[],"Tondo’s Bisente started out in Rapcapella, Sunugan Kalye, and Motus, where he was a semifinalist at the Pedestal 3 Tournament. He debuted in FlipTop on May 2024 at Won Minutes Luzon 2, defeating BLZR in a very lyrical battle."],
["negho-gy","Negho Gy",0,"Valenzuela City",2024,2026,0,4,440,4,2,0,0,2,1,1,["Jackpot Music",47,"Acetown","Isla Ang Lugar"],[],"Negho Gy was already a threat in the underground battle scene. In 2023, he was a finalist at Motus’ second Pedestal Tournament. His battle with 3rdy remains one of the most-viewed in the league."],
["caspher","Caspher",0,"Dasmarinas, Cavite",2024,2026,0,0,440,4,1,0,0,2,2,1,[42,"Twnty4svn","TR"],[],"Caspher has achieved legendary status in the underground battle rap scene in 2022, winning championships in three different leagues: Sin Zone, Bara sa Kalye, and Ekisan."],
["crhyme","CRhyme",0,"Las Pinas",2024,2026,0,4,24,4,1,0,0,2,0,0,["Gsounds","EsseTown","StreetWearMNL"],[],"CRhyme initially garnered recognition in the underground battle rap scene, becoming the champion of PULO’s Titulo Tournament in 2019. The Las Pinas emcee made his FlipTop debut at Won Minutes Luzon 2024 2, defeating Dodong Saypa in what many consider the…"],
["dave-denver","Dave Denver",0,"Baras, Rizal",2024,2026,0,1,24,4,1,0,0,3,0,0,["RNP PRODUCTIONS"],[],"Dave Denver of Baras began his battle rap career by competing in leagues such as Motus and FRBL. He finally debuted in FlipTop on the 4th of May 2024 at Won Minutes. Despite losing against Keelan, his performance earned him another shot in the league."],
["jawz","Jawz",0,"Tondo, Manila",2024,2026,0,2,440,4,1,0,0,4,0,1,["996","2Botts","All Goods"],[],"Jawz of Tondo gained recognition in the underground battle scene after joining Motus and FRBL, where he won the championship at the fourth 1UP Tournament. He made his first FlipTop appearance at Won Minutes Luzon 2 against Pamoso in a showcase of pure…"],
["sickreto","Sickreto",4,"Gensan City & Cotabato City",2023,2026,0,1,312,4,1,0,0,2,0,1,[32],[],"Sickreto has been battling for over thirteen years now, competing in various underground leagues in Mindanao. He finally made it on the FlipTop stage in 2023 as part of the special picks from Process of Illumination 7."],
["protege","Protege",0,"Quezon City",2010,2013,1,5,25,4,0,0,1,4,0,0,["Audible MCs"],[],"At the first-ever Grain Assault event in 2010, Protege quickly established himself as a top-tier emcee in the English Conference. He defeated Fuego in dominating fashion and improved even further from there."],
["tweng","Tweng",3,"Cagayan de Oro/Bohol",2012,2023,1,1,26,3,12,0,0,1,0,0,[44,"Kuris Kuris","Bohol Bee Farm"],[],"Tweng may be well-known for using different props in battles, but he’s more than that. His unorthodox rhymes and Spoken Word-type delivery also make him truly a one-of-a-kind emcee."],
["pen-pluma","Pen Pluma",3,"Cebu",2019,2026,0,3,152,3,7,0,0,1,0,0,[38,"Villadoggs","Tresmarap",5],[],"Pen Pluma first made an impact as a battle emcee in Rapollo, a league based in his hometown of Cebu. He then joined the Process of Illumination 6 tryouts event in 2018 where he ended up as a special pick."],
["dopee","Dopee",4,"Davao",2010,2023,1,1,313,3,5,0,0,2,1,2,["Speech",19],[],"Dopee is one of the first emcees in Davao to battle in FlipTop. He took on Mac T at the inaugural Different Ways event and went home with a split decision victory. At 082 Magnitude, he battled Wangbo Loco and once again got the win."],
["article-clipted","Article Clipted",4,"General Santos City",2023,2026,0,5,440,3,4,0,0,2,0,1,["8.51G","Digmaan Gensan",32],[],"Article Clipted’s battle rap career started in Digmaan, a league based in his hometown of General Santos City. He made his first FlipTop appearance at Won Minutes 2023 Mindanao, defeating Derekta in what many consider the battle of the night."],
["karisma","Karisma",0,"Mandaluyong",2023,2026,0,5,24,3,4,0,0,3,0,0,["PULO","MM13","Hidden Gem PH","9 Style","Dirty South"],[],"Karisma immediately became one of the most promising emcees in the Philippine underground battle rap scene after an impressive stint at Pulo’s Titulo Tournament in 2022."],
["2khelle","2khelle",1,"Olongapo",2010,2013,1,1,313,3,3,0,0,1,0,1,["Alpha Taktikah","G.R.S.","Asyan Records"],[],"If there’s an award for the most hated emcee in FlipTop, it would definitely go to 2khelle. The rapper from Olongapo angered battle rap fans from all over the country after a highly controversial win over BLKD at the Gapo De Gulat event in 2010."],
["kenzer","Kenzer",3,"Tacloban City",2023,2025,0,1,440,3,3,0,0,2,0,1,["Extremophiles","Region808","Blessed Cartel","Blue Cheese","Ain’t Fake Clothing"],[],"Before joining FlipTop, Kenzer was already battling in various underground leagues such as 053, Asdangay, and Stealth. He made his FlipTop debut at Won Minutes Visayas in 2023, beating Chibi in an entertaining match."],
["numerhus","Numerhus",0,"Cainta, Rizal & Atimonan, Quezon",2019,2021,1,5,24,3,3,0,0,2,0,0,[39,"Fatal Sign Records",36,35],[],"Numerhus was already an established name even before FlipTop was founded. He is famous not only for his very impressive flow, but also for his creative song concepts."],
["antonym","Antonym",0,"Mataasnakahoy, Batangas",2024,2026,0,3,152,3,2,0,0,3,0,0,[],[],"Antonym first became well-known for his appearance at Pilipinas Got Talent, reaching the semi-finals with his impressive spoken word performances. He then decided to give battle rap a shot, competing in leagues such as Motus and gaining a few solid wins.","","Myself"],
["blzr","BLZR",0,"Pililla, Rizal",2024,2026,0,0,24,3,2,0,0,2,0,0,["Turf Matter","Sandamukal"],[],"BLZR’s battle rap career began in the underground. He started out in leagues such as Motus and FRBL. On May 2024, he made his FlipTop debut, taking on Bisente. Despite losing, many admired his lyricism and performance."],
["dodong-saypa","Dodong Saypa",0,"Binangonan & Pasay",2024,2025,0,0,24,3,2,0,0,2,0,0,[],[],"Dodong Saypa was already very active in battle rap before joining FlipTop. Some of the leagues he has competed in include Motus, Insane, Siren, FRBL, and Lyricus. His FlipTop debut took place at Won Minutes Luzon 2024 2, where he faced CRhyme.","","Himself"],
["hespero","Hespero",0,"Quezon City",2024,2026,0,5,312,3,2,0,0,2,2,1,[42],[],"Hespero of Quezon City started his battle rap career by making an impact in leagues such as PULO, BLVCKOUT, and Motus. His solid performances were enough to get him a spot at the first Won Minutes Luzon 2024 event."],
["icaruz","Icaruz",2,"Cavite",2011,2016,1,3,312,3,2,0,0,2,2,1,[7,"Awtomatik Productions"],[],"Icaruz’s first appearance was at the Bara Ko, Barako event in December of 2011, where he defeated Elias by unanimous decision. FlipTop fans were instantly enthralled by his raw aggression and brutal, in-your-face lines."],
["j-skeelz","J-Skeelz",0,"Tondo",2011,2018,1,0,440,3,2,0,0,1,1,1,["187 Mobstaz Ent.","P&R","Pagmamahal At Respeto","Boss B-ezzy Production"],[],"Before FlipTop emerged, J-Skeelz was already making waves in the rap game with his group 187 Mobstaz. The veteran emcee joined the league in late 2011 and quickly became a crowd favorite thanks to his heavy bars and intimidating voice."],
["kamandag","Kamandag",1,"Olongapo",2010,2012,1,1,313,3,2,0,0,1,0,1,[40,37],[],"Kamangdag made his FlipTop debut at the very first event in Olongapo (Gapo De Gulat). He lost against KJah in a one-sided affair, but that didn’t stop him from continuing his battle rap journey."],
["mimack","Mimack",3,"Tacloban City",2023,2025,0,1,312,3,2,0,0,2,0,1,["Nabolcat","Eleventh Street Co.","Waystand"],[],"Tacloban’s Mimack is already an active battle emcee before becoming part of FlipTop's roster. He has competed in various underground leagues such as 053 and Asdangay."],
["pamoso","Pamoso",0,"Valenzuela City",2024,2026,0,5,312,3,2,0,0,3,1,1,["CPMM",47],[],"Pamoso is already an active battle emcee before being part of FlipTop, giving standout performances in leagues such as Norte Suprema, PiSO, Sunugan, Motus, and PULO. On May 2024, he finally made his FlipTop debut, taking on FRBL Champion Jawz."],
["caytriyu","Caytriyu",0,"Las Pinas City",2024,2026,0,0,24,3,1,0,0,2,0,0,[3],[],"Caytriyu entered the world of battle rap around 10 years ago, becoming an active emcee at Raplines. He was the inaugural champion of the league’s Numero Uno Tournament."],
["deadline","Deadline",3,"Molo, Iloilo City",2023,2026,0,0,312,3,1,0,0,2,0,1,["Chimaera","MKT ILL",13],[],"Deadline began making an impact as a battle emcee at Gerahay Letra, an Iloilo-based league. His overall skills were enough to get him a spot at the Won Minutes Visayas event in early 2023. He faced Lawrence at the event, gaining a unanimous decision victory."],
["negatibo","Negatibo",0,"Quezon City",2010,2013,1,3,313,3,1,0,0,3,0,1,["Martial Camp","Tuesday Troop",22],[],"At the Sabong Sumulong event in November of 2010, veteran emcee Negatibo officially made his FlipTop debut. He took on Daddie Joe D and thanks to his confidence and hard-hitting punchlines, he was able to get the W."],
["bonet","Bonet",0,"Commonwealth, Quezon City",2019,2021,1,4,152,3,0,0,0,3,0,0,["SF","DK"],[],"After making his presence known in the underground rap battle world, Bonet decided to join the Metro Manila Process of Illumination tryouts in 2018. He wasn’t able to win the championship, but his superb freestyle ability still got him a spot in FlipTop’s…"],
["range","Range",3,"Cebu",2014,2023,1,4,152,2,15,0,1,1,0,0,[2,"Skepthrone Squad"],[],"Range displayed his impeccable freestyle skills at the Ubec Mindfields Tryouts, and despite not reaching the finals, he still became part of FlipTop’s roster. Since then, he has been entertaining the crowd not only with his amazing flow, but also with his…"],
["bagsik","Bagsik",1,"Marilo, Bulacan",2019,2026,0,3,24,2,12,0,0,1,0,0,["Archive","Madspit","High Clasz Entertainment"],[],"After making an impact in various amateur leagues, Bagsik finally became part of FlipTop’s roster in 2019. He calls himself “pinaka mabait na emcee” (the kindest emcee); a sharp contrast to his battling style."],
["righteous1","Righteous1",0,"Bulacan/Caloocan/Paranaque",2010,2021,1,1,313,2,11,0,1,0,0,1,["Project Stealth",22,"Arezo","FMCC Souljahs"],[],"Not even his disability can stop him from being a dope emcee. Righteous1 debuted at the Sabulong Sumulong event in 2010, wining in dominant fashion against Kahir. He may have more losses than wins now, but his dedication to the scene served as inspiration to…"],
["onaks","Onaks",2,"Cainta, Rizal",2015,2023,1,2,152,2,7,0,0,1,0,0,["Yo Gang",36,"Eastoked","Timeless Classics"],[],"Onaks immediately made an impact in FlipTop by becoming the champion at the Process of Illumination 5 tryouts event in Calabarzon. He lost his first few battles but was able to bounce back at Bwelta Balentong 7 with a dominating victory against Lil Weng."],
["duma","Duma",1,"Bulacan & Valenzuela",2019,2021,1,5,24,2,4,0,0,2,0,0,["Spit2Kill","VRAC","KLP"],[],"Despite not winning the championship at the Central Luzon Process of Illumination tryouts in 2018, Duma still earned a spot at the league’s roster thanks to his solid performance."],
["gameboy","Gameboy",4,"Kidapawan City",2019,2023,1,2,152,2,4,0,0,1,0,0,["CPM","Kidap Music","Locco Space","LSCrib"],[],"Kidapawan City’s Gameboy first emerged in the scene as an active battler in various underground leagues in Mindanao. He joined the Process of Illumination tryouts in 2018 where he became one of the special picks of the night."],
["ilaya","Ilaya",0,"Taguig",2014,2026,0,0,26,2,4,0,0,2,0,0,[44,21],[],"Even before FlipTop began, Ilaya is already a respected wordsmith. He was part of the legendary group Tao Sa Laya and has worked with veterans Los Indios Bravos on several occasions."],
["malupit","Malupit",4,"Davao City",2011,2019,1,0,440,2,4,0,0,1,0,3,[18,20],[],"Malupit made his FlipTop debut in 2011 at the inaugural Different Ways event. Despite losing against Don Busabos, he still managed to give an enjoyable performance. The Davao rapper continued battling since then, competing in singles and 2-on-2 matches."],
["nadnad","Nadnad",3,"Abuyog, Leyte / Cebu City",2023,2026,0,0,152,2,4,0,0,2,0,0,["Pyromania"],[],"Representing Cebu and Leyte, Nadnad started his battle rap journey by competing in respected underground leagues such as RAPOLLO and Motus. His FlipTop debut occurred at the Won Minutes Visayas event in early 2023, defeating Nathan in a back-and-forth match.","","Pyromania, RAPOLLO"],
["tulala","Tulala",0,"Dasmarinas / Imus, Cavite",2024,2026,0,1,152,2,4,0,0,1,0,0,[16,"Tuligsalitaan","Pulo","Dugkat Pinas","Cannalayaan","DIY OR DIE"],[],"Before FlipTop, Tulala was already active in hip-hop, poetry, and the arts. He was the owner of the legendary venue in Imus called INGAY LIKHA, where many notable events from different genres took place."],
["blackleaf","Blackleaf",4,"Davao",2011,2014,1,5,24,2,3,0,0,2,0,0,[19,23],[],"Blackleaf is a veteran in Davao’s rich hip-hop scene. He and his group Lifelinez represent the leftfield style of rapping. Their music was eventually discovered by Anygma online."],
["kjap","KJap",1,"Baguio City & Pangasinan",2015,2017,1,0,24,2,3,0,0,2,0,0,["Hukbong Lirikkkall","RTKULO"],[],"KJap is another special pick at the 2015 Process of Illumination tryouts in Central Luzon. He took on Invictus at Aspakan 3 for his first official FlipTop match. Despite losing the battle, KJap still caught the attention of viewers with his impressive…"],
["arma","Arma",3,"Iloilo City",2019,2022,1,2,312,2,2,0,0,2,0,1,["50 Hundred","Walang Iwanan Brothers","Serallo Boys",13],[],"Arma started his rap career as an emcee for Gerahay Letra, an underground battle league based in Iloilo. In 2019, he was discovered by Anygma and instantly became part of FlipTop’s roster."],
["cerberus","Cerberus",1,"Pampanga",2014,2015,1,2,152,2,2,0,0,2,0,0,["Arma Letra","Devoured","T.G.K."],[],"In February of 2014, Cerberus drove from Pampanga to Metro Manila to join the fourth Process of Illumination. The long trip was worth it because he was able to join FlipTop’s official roster."],
["dhuski","Dhuski",1,"Bulacan",2015,2017,1,0,24,2,2,0,0,1,0,0,["BFPro",2,"Salbahe Music","Letmaku Word Entertainment"],[],"Dhuski officially joined the FlipTop roster after a great performance at the fifth Process of Illumination tryouts in Metro Manila. He debuted at Aspakan 3, scoring a 4-1 win against Sur Henyo."],
["mistah-lefty","Mistah Lefty",3,"Mandaue City",2023,2026,0,2,24,2,2,0,0,1,0,0,["Dumuduong"],[],"Before entering the world of battle rap, Mistah Lefty is already a household name in the Visayas hip-hop scene. He has released plenty of hit songs and headlined many sold-out shows in various parts of the country.","","RAPOLLO, Dumuduong"],
["crazymix","Crazymix",0,"Marikina",2012,2017,1,2,440,2,1,0,0,2,5,3,[10,39,"Puyat Records","Blck Mrkt"],[],"Crazymix made his debut at the first Dos Por Dos with Bassilyo. Even though they took the L at the quarterfinals, their performance still clicked with battle rap fans. The duo joined once again at the 2013 tournament and was able to reach the finals."],
["kalixs","Kalixs",0,"Malolos, Bulacan",2024,2025,0,4,152,2,1,0,0,1,0,0,[],[],"Bulacan’s Kalixs started his battle career by competing in underground leagues such as Rap Conquer and Motus. His remarkable performances earned him a spot in the Won Minutes Luzon 2024 2 lineup. He won against Razick in a very close and entertaining match.","","Unknown, Motus Battle League"],
["philos","Philos",0,"Paombong, Bulacan",2024,2025,0,5,24,2,1,0,0,2,0,0,[],[],"Like most emcees in FlipTop, Philos first made a name for himself in underground leagues. He has competed in Siksik Bara, RAP KALYE, and Motus. He made his FlipTop debut on May 4, 2024, at Won Minutes Luzon.","","UNKNOWN, Motus Battle League"],
["lil-sisa","Lil Sisa",0,"Antipolo",2010,2016,1,0,313,2,0,0,0,1,0,1,[],[],"Don’t be deceived by her girl-next-door look. On the battle stage, Lil Sisa can dismantle you with her confident delivery and brilliant mixture of bars and jokes. She debuted at the Sabong Sumulong event, scoring a unanimous decision victory against fellow…","","Herself"],
["snob","Snob",4,"Davao",2010,2018,1,3,313,1,5,0,0,0,2,2,[19],[],"One of the OGs in the league’s Mindanao Division, Snob made his debut at the first FlipTop event in Davao. Despite losing the aforementioned match, he continued showing his passion for battle rap."],
["gi","GI",3,"Guadalupe, Cebu",2018,2023,1,3,24,1,4,0,0,1,0,0,["Pro-Rhymers"],[],"Before FlipTop, GI was already a well-known battle emcee in the Cebu-based league Rapollo. He joined the 2018 Process of Illumination in Visayas and become one of the special picks. His debut match took place at Gubat 7, facing Munchito in a Bisaya battle.","","Pro-Rhymers, Rapollo"],
["hearty","Hearty",0,"Caloocan",2010,2018,1,2,313,1,4,0,0,0,0,1,["Mob Music Entertainment"],[],"Hearty instantly made history on her debut. Her match with Lil Sisa is the first ever female emcee battle in FlipTop. She became part of the league after Anygma heard her underground hits online."],
["jamy-sykes","Jamy Sykes",0,"Olongapo, Subic",2024,2026,0,0,152,1,4,0,0,1,0,0,["2200"],[],"Jamy Sykes first made his presence known in underground leagues such as Motus and Word War. His Process of Illumination 7 entry earned him a spot in FlipTop’s roster."],
["murdz","Murdz",3,"Lila, Bohol / Imus, Cavite",2023,2025,0,3,24,1,4,0,0,1,0,0,["Lure",24,"7Heads","Empyrean"],[],"Murdz made a name for himself in the battle rap scene by competing in underground leagues such as Tietest, LURE, and Motus. His first appearance in FlipTop took place on April 2023 at the Won Minutes Visayas event, going against $tep G."],
["supremo-mindanao","Supremo (Mindanao)",4,"CDO & Makati",2019,2021,1,4,24,1,4,0,0,1,0,0,["Apovelgoodvibes","ODC"],[],"Supremo was one of the standouts at the Process of Illumination 6 tryouts in Mindanao. Despite not winning the championship, his impressive freestyle skills and confidence were enough for him to be included in the special picks.","PRS merges 2024–2025 Supremo (Metro Manila) bouts; split by official 2019 debut."],
["aubrey","Aubrey",0,"Pandacan, Manila",2024,2026,0,5,440,1,3,0,0,1,1,1,[],[],"Aubrey first gained recognition in leagues such as Motus and Sunugan. Her remarkable performances earned her a spot at Won Minutes 2024 2 in Metro Manila. She defeated Hempphil in dominant fashion.","","Motus Battle League"],
["lord-manuel","Lord Manuel",0,"Quezon City & Bulacan",2024,2025,0,3,24,1,3,0,0,0,0,0,["TRNGL","LateSnack","Heavens Made"],[],"Formerly known as Benggamanok, Lord Manuel started making an impact in the underground scene, battling in leagues such as Tietest, Raplines, and FRBL. He instantly became a controversial figure due to his hard-hitting, in-your-face style."],
["nathan","Nathan",3,"Sipalay City / Las Pinas City",2023,2025,0,2,24,1,3,0,0,1,0,0,["SNK","PBlock","Sipalay Rap Republic"],[],"Nathan is already battle-rapping even before joining FlipTop. He started out in Sipalay Rap Republic and Motus, two renowned underground leagues. His first FlipTop appearance was at Won Minutes Visayas in 2023, and even though he was unsuccessful against…","","SNK, PBlock, Sipalay Rap Republic, Motus Battle League"],
["fernie","Fernie",0,"Tondo",2024,2025,0,3,152,1,2,0,0,0,0,0,["Detalyados"],[],"Fernie started out in the underground battle rap scene. In 2019, he won the Sunugan Kalye Championship, defeating Blonskie in a back-and-forth bout. The Tondo emcee has also competed in Alyansa, Motus, and Bahay Katay."],
["psykadelik","Psykadelik",4,"Davao",2011,2013,1,4,152,1,2,0,0,1,0,0,[23,19],[],"Psykadelik is part of the legendary Davao group Lifelinez. They are considered one of the frontrunners of leftfield hip-hop in their hometown. Anygma discovered their music in the late 2000s and instantly became a fan."],
["supremo","Supremo",0,"Trece Martires / Dasmarinas, Cavite",2024,2025,0,0,24,1,2,0,0,1,0,0,[],[],"Representing Cavite, Supremo first made a name for himself in Motus Battle League, where he was a semifinalist at the Pedestal 2 Tournament. His FlipTop debut took place on May 2024 at Won Minutes Luzon 2.","PRS merges 2019–2021 Supremo (Mindanao) bouts; split by official 2024 debut.","UNKNOWN, Motus Battle League"],
["skarm","Skarm",0,"Pasig",2010,2013,1,5,25,1,1,0,2,0,0,0,["The Pharm","Cosche Collective"],[],"Skarm immediately made an impact in FlipTop’s English Conference when he bodybagged Josh G at the first ever Ahon event. Apart from his remarkable flow, fans were also captivated by his intricate rhyme schemes and brilliant mix of brutal lines and comedy."],
["wrathsol","Wrathsol",1,"Arayat, Pampanga",2017,2017,1,0,24,1,1,0,0,1,0,0,[40,"3WC",37],[],"Wrathsol started out as a battle emcee in various underground leagues such as WordWar and TIETEST. Anygma eventually saw his matches and immediately gave him a spot in FlipTop’s roster. His first bout was against Rich Flo at Kabanata in Nueva Ecija."],
["bassilyo","Bassilyo",0,"Marikina",2012,2017,1,1,312,1,0,0,0,1,5,3,["Crazy As Pinoy",10],[],"If you’re a Pinoy rap fan, then you’ve probably heard of Bassilyo even before FlipTop. He and his group Crazy as Pinoy enjoyed moderate success in the early 2000’s when they joined the Rap Public contest in Eat Bulaga."],
["dilim","Dilim",2,"Laguna",2015,2017,1,2,312,1,0,0,0,1,1,1,["Sundalo Ni Sadam"],[],"After an impressive showing at Process of Illumination 5 in Calabarzon, Dilim from Laguna immediately became part of FlipTop’s official roster. He battled Mikidee in his debut and won by unanimous decision."],
["don-pao","Don Pao",0,"Pasay & Bacoor",2021,2021,1,5,24,1,0,0,0,0,0,0,["AllStarPro","Shots Fired Kartel"],[],"Don Pao first made an impact in 2017 after joining Bahay Katay’s tournament and eventually winning the championship. He finally made his FlipTop debut in December 2021 at Ahon 12, the year’s biggest event."],
["og-ulo","OG Ulo",0,"North Caloocan",2019,2019,1,2,152,1,0,0,0,1,0,0,["Maligaya Hood","K1 Records",28],[],"OG Ulo is known as a legend in the Quezon City underground battle scene. In 2018, he participated at the Process of Illumination 6 tryouts event and was able to reach second place."],
["dosage","Dosage",4,"Davao City",2015,2024,0,1,24,0,6,0,0,0,0,0,[19],[],"Dosage is one of the most renowned artists in Davao’s underground hip-hop scene. His music alone earned him a spot in the league’s roster. He made his FlipTop debut in 2015, facing Tatz Maven in an epic encounter."],
["lilweng","LilWeng",2,"San Pedro, Laguna",2019,2020,1,2,152,0,5,0,0,0,0,0,[2,"Tpakstyle","Playazpro","Team OG","South Movement"],[],"LilWeng started making waves in Laglagan, an underground league established in 2016. He joined the 2018 Process of Illumination tryouts in Calabarzon where he became the champion."],
["khen-magat","Khen Magat",0,"Pasay & Bacoor",2017,2018,1,5,24,0,4,0,0,0,0,0,[12,"Serpientes","All Star Production","Delubyo Ng Pasay"],[],"Khen Magat has been mastering the art of freestyling way before the league started. His undeniable skill immediately caught the attention of the FlipTop staff and in March 2017, he finally made his debut."],
["meraj","Meraj",0,"Cavite City",2024,2025,0,0,24,0,4,0,0,0,0,0,[33],[],"Even before joining FlipTop, Meraj was already a dominant force in underground battle rap. He has competed in several respected leagues and gained a sizeable following, thanks to his creative pen game and razor-sharp delivery."],
["crispy-fetus","Crispy Fetus",2,"Batangas & Cebu",2019,2024,0,0,24,0,3,0,0,0,0,0,["Namkha","Audibeast"],[],"The unorthodox lyrical skill and impressive discography of Crispy Fetus were enough for him to be chosen as one of the special picks at the Process of Illumination 6 tryouts in Cavite."],
["jp","JP",4,"General Santos City",2023,2026,0,0,152,0,3,0,0,0,0,0,["Tugmang Krimen",32],[],"JP is relatively new to battle rap, having only competed once in a Gensan-based underground league. Nevertheless, his Process of Illumination 7 entry and his music are enough to get him a spot in FlipTop. JP made his debut at Pakusganay 7, taking on Sickreto."],
["lemi","Lemi",0,"Pasig City",2019,2020,1,3,24,0,3,0,0,0,0,0,["Motus Production",45,"Rhymalaya"],[],"Lemi first made his presence known in Bahay Katay and Sunugan, where he won the championship by beating the veteran M Zhayt. In 2018, he participated in the Process of Illumination 6 Metro Manila tryouts and became one of the special picks."],
["mikidee","Mikidee",2,"Legazpi City",2016,2017,1,4,312,0,3,0,0,0,0,1,["Family Oragon Unit","Blk Mrkt","Bicolano Rappers Org","Magjalu Movement"],[],"On the 23rd of October 2015, Mikidee took a trip from Legazpi City to Calabarzon just to join the fifth Process of Illumination. He showed his remarkable freestyle skills, which was enough to make him part of FlipTop’s roster."],
["rich-flo","Rich Flo",1,"Villasis, Pangasinan",2015,2017,1,0,24,0,3,0,0,0,0,0,["Haftway House","One Voice Pro","Rep The Hood Ent.","Buhangin Fam"],[],"Rich Flo is one of the special picks at the Process of Illumination 5 tryouts in Central Luzon. His debut battle took place at Aspakan 3, facing fellow FlipTop newcomer EJ Power."],
["sparo","Sparo",0,"Malabon City",2012,2013,1,3,24,0,3,0,0,0,0,0,["Malabon Thugs","187 Mobstaz"],[],"Malabon’s Sparo made his FlipTop debut at Aspakan on October 6, 2012. He lost against Mocks Wun, but no one can deny the impact of his performance. His next opponents are Thike and Spade, respectively."],
["lax-hartis","Lax Hartis",0,"Sta. Ana, Manila & San Andres, Bukid",2023,2024,0,0,24,0,2,0,0,0,0,0,["Pulo Rap Battle League","Mantra","Trigo"],[],"Lax Hartis became well-known in the underground battle rap scene after winning the championship at Pulo Rap Battle League’s Titulo Tournament in 2022. His performance earned him membership on FipTop’s official roster."],
["marichu","Marichu",0,"Santiago City, Isabela",2024,2025,0,0,312,0,2,0,0,0,1,1,[45,"BNM","R2ap","Tau Gamma Phi/Sigma Rizal Community Chapter"],[],"Marichu first became known for her memorable performances in Motus, Sunugan, and Insane. She made her FlipTop debut at Won Minutes 2024 Luzon 2 in Quezon City, facing Shaboy in an entertaining matchup.","","Urban Artist, BNM, Motus Battle League, R2ap, Tau Gamma Phi/Sigma Rizal Community Chapter"],
["sibil","Sibil",0,"Laguna",2015,2017,1,1,312,0,1,0,0,0,1,1,["13Kabalyero",35,"Poema",2,"Marshall Brand Clothing"],[],"Sibil officially joined FlipTop’s roster after killing it at the Process of Illumination 5 in Metro Manila. He faced Mhot in his debut battle and even though he lost, he was able to showcase his skills in jokes and technical lines."],
["chris-ace","Chris Ace",6,"",2016,2025,0,0,144,6,3,0,0,5],
["badang","Badang",6,"",2011,2017,1,4,16,5,13,0,0,2],
["mocks-wun","Mocks Wun",6,"",2011,2017,1,2,304,5,4,0,0,3,1,1],
["keelan","Keelan",6,"",2024,2026,0,5,144,5,0,0,0,3,0,0,[],[17],"","Isabuhay 2026 Finals (vs Poison13, Ahon 17 · Dec 19–20, 2026) pending."],
["prosecutor-billy","Prosecutor Billy",6,"",2011,2015,1,2,16,4,4,0,0,4],
["notorious","Notorious",6,"",2011,2014,1,0,16,4,3,0,0,3],
["dhictah","Dhictah",0,"Pasig City/Dubai",2010,2015,1,0,371,4,1,0,0,3,2,1,[44]],
["josh-g","Josh G",6,"",2010,2011,1,4,17,4,1,0,0,4],
["mackata","Mackata",6,"",2014,2016,1,1,16,4,1,0,0,3,0,0,[2]],
["jedli","JedLi",6,"",2010,2011,1,4,17,4,0,0,0,2],
["ryl","Ryl",6,"",2024,2026,0,0,16,4,0,0,0,3],
["yagi","Yagi",6,"",2023,2026,0,1,16,4,0,0,0,1],
["juan-tamad","Juan Tamad",6,"",2010,2016,1,1,305,3,5,1,0,2,4,2],
["aelekz","Aelekz",6,"",2014,2019,1,4,432,3,4,0,0,1,0,1],
["ejo","Ejo",6,"",2012,2018,1,3,16,3,4,0,0,2],
["g-spot","G-Spot",6,"",2011,2023,1,2,304,3,4,0,0,3,2,4],
["silencer","Silencer",6,"",2010,2014,1,4,17,3,3,0,0,2],
["ivar","Ivar",6,"",2024,2026,0,3,16,3,2,0,0,2],
["sensei","Sensei",6,"",2024,2026,0,1,16,3,2,0,0,2],
["climax","Climax",6,"",2019,2023,1,3,144,3,1,0,0,3],
["mac-t","Mac T",6,"",2011,2023,1,2,304,3,1,0,0,2,2,3],
["r-zone","R-Zone",6,"",2024,2025,0,1,16,3,1],
["rg","RG",6,"",2023,2024,0,2,304,3,1,0,0,1,0,1],
["tim","Tim",6,"",2010,2011,1,5,17,3,1,0,1,2],
["blitzen","Blitzen",6,"",2026,2026,0,2,144,3,0,0,0,1],
["bogchick","Bogchick",6,"",2012,2014,1,4,432,3,0,0,0,1,1,1],
["don-busabos","Don Busabos",6,"",2011,2014,1,3,304,3,0,0,0,1,0,1],
["libs","Libs",6,"",2010,2011,1,4,17,3,0,0,1,1],
["steven","Steven",6,"",2026,2026,0,0,144,3,0,0,0,1],
["asero","Asero",6,"",2010,2014,1,5,17,2,4,0,0,1],
["fongger","Fongger",6,"",2012,2015,1,2,304,2,4,0,1,1,0,1],
["blizzard","Blizzard",6,"",2024,2026,0,1,16,2,3,0,0,1],
["hizuka","Hizuka",6,"",2013,2016,1,1,16,2,3,0,0,1],
["omar-baliw","Omar Baliw",6,"",2014,2017,1,4,16,2,3,0,0,2],
["silent-effect","Silent Effect",6,"",2011,2016,1,1,16,2,3,0,0,2],
["diddle","Diddle",6,"",2026,2026,0,4,16,2,2,0,0,2],
["left-eye-blind","Left Eye Blind",6,"",2014,2016,1,5,16,2,2],
["stiff","Stiff",6,"",2013,2019,1,2,304,2,2,0,0,2,1],
["baltz","Baltz",6,"",2026,2026,0,2,16,2,1],
["classico","Classico",6,"",2019,2023,1,2,16,2,1,0,0,2],
["doc-pau","Doc Pau",6,"",2015,2019,1,3,16,2,1,0,0,1],
["jade-wunn","Jade Wunn",6,"",2012,2013,1,3,144,2,1,0,0,2],
["kjah","KJah",0,"Caloocan City",2010,2012,1,0,83,2,1,0,1,1,0,0,[44],[],"Hailing from the streets of Camarin, KJah continues to make waves in the local Hip-hop scene with his captivating Tagalog lyricism and delivery. When he steps on stage, you can always expect an undeniably sharp performance as he whizzes over beats with…"],
["nerd-skillz","Nerd Skillz",6,"",2014,2016,1,3,144,2,1,0,0,1],
["nothingelse","NothingElse",6,"",2010,2011,1,4,49,2,1,0,0,1,0,0,[],[],"","Grain Assault (Feb 6, 2010) win vs RBTO is lost media (in Matchbox, absent from PRS)."],
["resiak","Resiak",6,"",2019,2023,1,5,144,2,1,0,0,2],
["si7ick","Si7ick",6,"",2026,2026,0,5,144,2,1,0,0,1],
["youngone","YoungOne",6,"",2019,2019,1,5,144,2,1,0,0,2],
["cloud9","Cloud9",6,"",2019,2019,1,0,144,2,0,0,0,1],
["dee","Dee",6,"",2025,2026,0,2,16,2,0],
["gustav","Gustav",6,"",2019,2019,1,0,16,2,0,0,0,2],
["loon","Loon",6,"",2024,2025,0,0,16,2,0,0,0,1],
["verb","Verb",6,"",2010,2010,1,4,17,2,0,0,0,2],
["martin","Martin",6,"",2016,2019,1,3,16,1,6],
["barbarian","Barbarian",6,"",2019,2024,0,2,16,1,4,0,0,1],
["caliber","Caliber",6,"",2010,2012,1,1,17,1,4,0,0,1],
["flipzydot1","Flipzydot1",6,"",2012,2019,1,2,304,1,4,0,0,0,0,1],
["ranieboy","Ranieboy",6,"",2011,2013,1,5,144,1,4,0,0,1],
["andros","Andros",6,"",2024,2026,0,4,144,1,3],
["jhapormz","Jhapormz",6,"",2011,2012,1,5,16,1,3,0,0,1],
["kahir","Kahir",6,"",2010,2012,1,4,305,1,3,0,0,0,1],
["one3d","One3d",6,"",2010,2013,1,0,17,1,3],
["batang-x","Batang X",6,"",2012,2014,1,3,16,1,2],
["cedie","Cedie",6,"",2016,2026,0,1,144,1,2,0,0,1],
["chaliz","Chaliz",6,"",2016,2024,0,2,16,1,2],
["don-rafael","Don Rafael",6,"",2024,2025,0,3,144,1,2,0,0,1],
["el-quiel","El Quiel",6,"",2015,2016,1,2,16,1,2],
["hempphil","Hempphil",6,"",2024,2024,0,3,16,1,2,0,0,1],
["jabo","Jabo",6,"",2026,2026,0,3,144,1,2],
["jaffie","Jaffie",6,"",2011,2014,1,4,432,1,2,0,0,1,0,1],
["john-delo","John Delo",6,"",2026,2026,0,1,144,1,2],
["kial","Kial",6,"",2010,2015,1,0,17,1,2],
["krack","Krack",6,"",2011,2011,1,2,16,1,2,0,0,1],
["lawrence","Lawrence",6,"",2023,2025,0,2,144,1,2,0,0,1],
["lirikal","Lirikal",6,"",2010,2012,1,0,305,1,2,0,0,0,1],
["mison","Mison",6,"",2026,2026,0,3,144,1,2],
["mizayld","Mizayld",6,"",2011,2012,1,4,16,1,2],
["sayantipiko","Sayantipiko",6,"",2011,2014,1,5,432,1,2,0,0,0,0,1],
["toma-hawk","Toma Hawk",6,"",2010,2011,1,4,305,1,2,0,0,0,0,1],
["troublesome","Troublesome",6,"",2012,2015,1,1,16,1,2,0,0,1],
["step-g","$tep G",6,"",2023,2023,1,2,16,1,1,0,0,1],
["acid","Acid",6,"",2019,2019,1,3,16,1,1,0,0,1],
["ares","Ares",6,"",2019,2019,1,3,144,1,1,0,0,1],
["cameltoe","Cameltoe",6,"",2010,2010,1,0,17,1,1,0,0,1],
["crypto","Crypto",6,"",2023,2023,1,3,16,1,1,0,0,1],
["datu","Datu",6,"",2010,2010,1,5,17,1,1,0,0,1],
["dave-ill","Dave Ill",6,"",2013,2015,1,4,16,1,1],
["elias","Elias",6,"",2011,2012,1,4,144,1,1,0,0,1],
["exodus","Exodus",6,"",2026,2026,0,4,16,1,1,0,0,1],
["jamal","Jamal",6,"",2016,2017,1,3,16,1,1,0,0,1],
["jaytee","Jaytee",6,"",2012,2012,1,3,432,1,1,0,0,0,0,1],
["jecoy","Jecoy",6,"",2016,2017,1,0,16,1,1,0,0,1],
["kalidido","Kalidido",6,"",2011,2012,1,1,16,1,1],
["kaream","Kaream",6,"",2011,2014,1,5,304,1,1,0,0,0,0,1],
["lazta","Lazta",6,"",2012,2014,1,1,304,1,1,0,0,0,0,1],
["linax","Linax",6,"",2023,2023,1,0,16,1,1,0,0,1],
["madd-nj","Madd NJ",6,"",2011,2011,1,4,16,1,1,0,0,1],
["mastamine","Mastamine",6,"",2012,2014,1,2,304,1,1,0,0,1,0,1],
["razick","Razick",6,"",2024,2024,0,1,16,1,1,0,0,1],
["saff","Saff",6,"",2026,2026,0,2,144,1,1,0,0,1],
["siege","Siege",6,"",2026,2026,0,0,16,1,1,0,0,1],
["singleshot","SingleShot",6,"",2011,2011,1,4,16,1,1],
["stielo","Stielo",6,"",2012,2012,1,1,432,1,1,0,0,0,0,1],
["twizzie","Twizzie",5,"",2012,2013,1,0,16,1,1,0,0,1],
["vld","VLD",6,"",2026,2026,0,4,144,1,1,0,0,1],
["yelshawn","Yelshawn",6,"",2011,2013,1,5,432,1,1,0,0,0,1,1],
["zain-azrai","Zain Azrai",5,"",2011,2011,1,2,144,1,1,0,0,1],
["abaddon","Abaddon",6,"",2017,2017,1,2,144,1,0,0,0,1],
["bords","Bords",6,"",2023,2023,1,4,16,1,0,0,0,1],
["choyfacts","Choyfacts",6,"",2026,2026,0,3,16,1,0,0,0,1],
["daging","Daging",6,"",2024,2024,0,2,16,1,0],
["dalmacio-armas","Dalmacio Armas",6,"",2010,2010,1,4,17,1,0,0,0,1],
["fourth-tune","Fourth Tune",6,"",2026,2026,0,3,16,1,0,0,0,1],
["g-mar","G-Mar",6,"",2011,2011,1,0,144,1,0],
["ghandi","Ghandi",6,"",2010,2010,1,3,17,1,0,0,0,1],
["harvey","Harvey",6,"",2014,2014,1,4,144,1,0],
["heinskill","Heinskill",6,"",2025,2026,0,5,304,1,0,0,0,1,0,1],
["jigsaw","Jigsaw",6,"",2015,2015,1,5,16,1,0],
["kros","Kros",6,"",2023,2023,1,2,16,1,0,0,0,1],
["lloyd","Lloyd",6,"",2011,2011,1,3,16,1,0],
["lucas","Lucas",6,"",2026,2026,0,2,16,1,0],
["mazstah-locco","Mazstah Locco",6,"",2012,2012,1,4,16,1,0,0,0,1],
["mhel","Mhel",6,"",2023,2023,1,2,16,1,0],
["mjc","MJC",6,"",2026,2026,0,0,144,1,0],
["nasha","Nasha",6,"",2026,2026,0,0,16,1,0,0,0,1],
["omerta","Omerta",6,"",2025,2026,0,1,304,1,0,0,0,0,0,1],
["ozarugami","Ozarugami",6,"",2026,2026,0,5,16,1,0,0,0,1],
["primethugz","Primethugz",6,"",2012,2012,1,0,144,1,0],
["sanctuz","Sanctuz",6,"",2016,2016,1,2,16,1,0],
["slimer","Slimer",6,"",2010,2010,1,1,17,1,0,0,0,1],
["threb","Threb",6,"",2026,2026,0,1,16,1,0,0,0,1],
["val","Val",6,"",2024,2024,0,1,144,1,0],
["whitey-uno","Whitey Uno",6,"",2011,2011,1,2,16,1,0],
["yv","YV",6,"",2026,2026,0,4,16,1,0],
["zantaza","Zantaza",6,"",2026,2026,0,3,16,1,0],
["zucchetto","Zucchetto",6,"",2019,2019,1,2,16,1,0,0,0,1],
["fuego","Fuego",6,"",2010,2011,1,4,17,0,6],
["zeus","Zeus",6,"",2014,2017,1,0,16,0,5],
["papew","Papew",6,"",2011,2019,1,0,304,0,4,0,0,0,2,2],
["zero-mb","Zero MB",6,"",2023,2024,0,3,16,0,4],
["boy-sleuth","Boy Sleuth",6,"",2026,2026,0,2,144,0,3],
["freek","Freek",6,"",2024,2025,0,5,144,0,3],
["ice-bergg","Ice Bergg",5,"",2014,2016,1,3,16,0,3],
["j-lem","J-Lem",6,"",2012,2014,1,2,144,0,3],
["mardszen","Mardszen",6,"",2017,2019,1,4,16,0,3],
["third-d","Third D",6,"",2011,2014,1,4,304,0,3,0,0,0,2,2],
["w-beat","W Beat",6,"",2012,2014,1,1,432,0,3,0,0,0,0,1],
["antz","Antz",6,"",2011,2013,1,0,16,0,2],
["d-flow-uno","D-Flow Uno",6,"",2011,2012,1,1,144,0,2],
["derekta","Derekta",6,"",2023,2024,0,4,144,0,2],
["drop-d","Drop D",6,"",2023,2023,1,4,16,0,2],
["earth-j","Earth-J",6,"",2024,2024,0,3,16,0,2],
["el-dno","El D'no",6,"",2011,2013,1,3,304,0,2,0,0,0,0,1],
["ets","Ets",6,"",2024,2025,0,3,16,0,2],
["frinze","Frinze",6,"",2024,2024,0,0,16,0,2],
["gin","Gin",6,"",2011,2013,1,1,16,0,2],
["james-overman","James Overman",6,"",2024,2024,0,4,16,0,2],
["jojo","Jojo",6,"",2012,2012,1,0,144,0,2],
["jorer","Jorer",6,"",2019,2019,1,1,144,0,2],
["keji","Keji",6,"",2023,2023,1,2,16,0,2],
["kritiko","Kritiko",6,"",2010,2011,1,3,17,0,2],
["krusa","Krusa",6,"",2011,2012,1,4,144,0,2],
["kulas","Kulas",6,"",2026,2026,0,0,16,0,2],
["lil-coli","Lil Coli",6,"",2010,2011,1,2,17,0,2],
["loco","Loco",6,"",2025,2026,0,2,16,0,2],
["mc-stiff","MC Stiff",6,"",2011,2011,1,5,144,0,2],
["munchito","Munchito",6,"",2017,2018,1,2,16,0,2],
["n-flowinz","N-Flowinz",6,"",2019,2019,1,5,144,0,2],
["paktisoy","Paktisoy",6,"",2019,2019,1,2,16,0,2],
["placz","Placz",6,"",2019,2019,1,5,16,0,2],
["redd-blot","Redd Blot",6,"",2010,2012,1,3,305,0,2,0,0,0,0,1],
["rish","Rish",6,"",2012,2012,1,4,16,0,2],
["ru","Ru",6,"",2026,2026,0,4,16,0,2],
["sael","Sael",6,"",2019,2019,1,5,16,0,2],
["scars","Scars",6,"",2019,2019,1,3,144,0,2],
["vampi","Vampi",6,"",2017,2019,1,0,16,0,2],
["z-han","Z-Han",6,"",2026,2026,0,3,144,0,2],
["aaron-g","Aaron G",6,"",2011,2011,1,3,144,0,1],
["asjo","Asjo",6,"",2025,2025,0,1,144,0,1],
["aztec","Aztec",6,"",2024,2024,0,1,144,0,1],
["big-sick","Big Sick",6,"",2011,2011,1,1,16,0,1],
["bizzy","Bizzy",6,"",2010,2010,1,4,17,0,1],
["blackfaith","Blackfaith",6,"",2015,2015,1,1,144,0,1],
["blasian","Blasian",6,"",2010,2010,1,2,17,0,1],
["bwayn","Bwayn",6,"",2025,2026,0,5,304,0,1,0,0,0,1],
["castyboy","Castyboy",6,"",2016,2016,1,5,16,0,1],
["chibi","Chibi",6,"",2023,2023,1,4,144,0,1],
["chung","Chung",6,"",2019,2019,1,0,16,0,1],
["cj","CJ",6,"",2019,2019,1,0,16,0,1],
["cors","Cors",6,"",2023,2023,1,1,16,0,1],
["crazy3ck","Crazy3ck",6,"",2015,2015,1,5,16,0,1],
["cricket","Cricket",6,"",2019,2019,1,4,16,0,1],
["dimebag-daryl","DimeBag Daryl",6,"",2010,2010,1,5,17,0,1],
["dirtbag-dan","Dirtbag Dan",5,"",2010,2010,1,0,17,0,1],
["donnie","Donnie",6,"",2011,2011,1,0,16,0,1],
["double-d","Double D",5,"",2011,2011,1,2,16,0,1],
["double-dice","Double Dice",6,"",2011,2011,1,3,16,0,1],
["drei","Drei",6,"",2012,2012,1,5,144,0,1],
["driex","Driex",6,"",2023,2023,1,1,16,0,1],
["durante","Durante",6,"",2011,2011,1,4,16,0,1],
["ferdie","Ferdie",6,"",2011,2011,1,4,16,0,1],
["gap","Gap",6,"",2010,2010,1,0,17,0,1],
["ice","Ice",6,"",2011,2011,1,3,16,0,1],
["j2dp","J2DP",6,"",2016,2016,1,1,16,0,1],
["jahmen-j","Jahmen J",6,"",2019,2019,1,4,16,0,1],
["jb","JB",6,"",2013,2013,1,4,144,0,1],
["k-vill","K-Vill",6,"",2014,2014,1,1,144,0,1],
["kedo","Kedo",6,"",2026,2026,0,2,16,0,1],
["kuscan","Kuscan",6,"",2011,2011,1,4,16,0,1],
["luke","Luke",6,"",2010,2010,1,4,17,0,1],
["mike-makata","Mike Makata",6,"",2010,2010,1,3,17,0,1],
["miks-maharlika","Miks Maharlika",6,"",2026,2026,0,4,16,0,1],
["nellyboy","NellyBoy",6,"",2010,2010,1,5,17,0,1],
["oxsmugg","Oxsmugg",6,"",2026,2026,0,0,144,0,1],
["parz","Parz",6,"",2019,2019,1,5,144,0,1],
["raizen","Raizen",6,"",2017,2017,1,0,16,0,1],
["raynoa","Raynoa",6,"",2011,2011,1,2,16,0,1],
["rbto","RBTO",6,"",2010,2010,1,1,49,0,1,0,0,0,0,0,[],[],"","Grain Assault (Feb 6, 2010) bout vs NothingElse is lost media (in Matchbox, absent from PRS)."],
["rentao","Rentao",6,"",2015,2015,1,3,144,0,1],
["renzaurus","Renzaurus",6,"",2019,2019,1,2,16,0,1],
["ron-aaron","Ron Aaron",6,"",2023,2023,1,1,16,0,1],
["sev","Sev",6,"",2010,2010,1,0,17,0,1],
["shazaam","Shazaam",5,"",2013,2013,1,5,144,0,1],
["shydo","Shydo",6,"",2025,2026,0,0,304,0,1,0,0,0,1],
["snatch","Snatch",6,"",2010,2010,1,5,17,0,1],
["sniper","Sniper",6,"",2012,2012,1,4,16,0,1],
["tactmatic","Tactmatic",5,"",2011,2011,1,1,16,0,1],
["tikboy","Tikboy",6,"",2016,2016,1,5,16,0,1],
["tuz","Tuz",6,"",2026,2026,0,3,144,0,1],
["twister","Twister",6,"",2015,2015,1,2,16,0,1],
["uno-mas","Uno Mas",6,"",2026,2026,0,4,16,0,1],
["verse1","Verse1",6,"",2012,2013,1,3,304,0,1,0,0,0,0,1],
["wang-boo","Wang Boo",6,"",2026,2026,0,5,144,0,1],
["wangbo-loco","Wangbo Loco",6,"",2011,2011,1,4,16,0,1],
["wise-wun","Wise Wun",6,"",2016,2017,1,5,304,0,1,0,0,0,0,1],
["xzvt","XZVT",6,"",2026,2026,0,0,16,0,1],
["zinntax","Zinntax",6,"",2019,2019,1,2,16,0,1],
["zion","Zion",6,"",2023,2023,1,2,16,0,1],
["bambu-de-pistola","Bambu de Pistola",5,"Los Angeles, California",0,0,1,0,66,0,0,0,0,0,0,0,[44],[],"Bambu is a Filipino-American emcee and activist who is currently residing in Oakland. He quickly rose to prominence in the underground community with his hard-hitting socio-political themes and eclectic rap ability.","Uprising Records emcee; no FlipTop 1v1 battle logged in PRS."],
["bender","Bender",5,"Canada",2013,2013,3,3,16,0,0,0,1,0,0,0,["Flight Distance"],[],"","In Memoriam · Mar 1, 2018"],
["charron","Charron",5,"",2013,2023,1,4,16,0,0,0,3],
["davera","Davera",6,"",2023,2023,1,4,16,0,0,0,1],
["henz","Henz",6,"",2023,2023,1,5,16,0,0,0,1],
["kemikal-ali","Kemikal Ali",0,"Taguig City",0,0,1,0,66,0,0,0,0,0,0,0,[44],[],"Kemikal Ali, also known as Berting Bertud, is an emcee from Bicutan, Taguig City. Having started out in the mid-90s, he is often credited as one of the first to utilize multisyllabic rhymes and rhyme schemes in Philippine hip-hop.","Uprising Records emcee; no FlipTop 1v1 battle logged in PRS."],
["kensa","Kensa",2,"Lucena City",0,0,1,4,66,0,0,0,0,0,0,0,[44],[],"After being fascinated by local rap battles, Kensa from Lucena immediately explored and got hooked on Hip-hop music. It didn’t take long before he decided to become an artist himself. He started out as an emcee and eventually branched out to beatmaking.","Uprising Records emcee; no FlipTop 1v1 battle logged in PRS."],
["klutch-b","Klutch B",0,"Valenzuela City",0,0,1,3,66,0,0,0,0,0,0,0,[44],[],"","Uprising Records emcee; no FlipTop 1v1 battle logged in PRS. Also known as Banong Bagsek."],
["loe-pesci","Loe Pesci",5,"",2013,2013,1,3,144,0,0,0,1],
["luck-loosh","Luck Loosh",5,"",2010,2010,1,3,17,0,0,0,1],
["mark-grist","Mark Grist",6,"",2016,2016,1,5,16,0,0,0,1],
["redrum","Redrum",0,"Paranaque City",0,0,1,5,66,0,0,0,0,0,0,0,[44],[],"","Uprising Records graff writer/emcee; no FlipTop 1v1 battle logged in PRS. Also known as Meow."],
["supreme","Supreme",6,"",2012,2012,1,3,288,0,0,0,0,0,0,1,[],[],"","Dos Por Dos 2012 (2v2 only; no 1v1 battle logged in PRS)."],
["tala","Tala",0,"Quezon City",0,0,1,4,66,0,0,0,0,0,0,0,[21,44],[],"","Uprising Records emcee/producer; no FlipTop 1v1 battle logged in PRS."],
["tantrum","Tantrum",5,"",2013,2013,1,2,16,0,0,0,1],
["younggalaxy","YoungGalaxy",0,"Mandaluyong City",0,0,1,2,66,0,0,0,0,0,0,0,[44],[],"","Uprising Records emcee; no FlipTop 1v1 battle logged in PRS."],
];

const ICONIC_APPEARANCES: Record<string, Partial<Appearance>> = {
  'mc-ft-anygma': { skin: 'kayumanggi_light', hair: 'long_tied', cap: 'fitted', capColor: '#14101f', top: 'hoodie', topColor: '#1f1930', shades: 'round', mic: 'vintage', accessory: 'chain', body: 'tall', palette: 'monochrome' },
  'mc-ft-loonie': { skin: 'kayumanggi_light', hair: 'fade', cap: 'snapback', capColor: '#14101f', top: 'oversized_tee', topColor: '#f6ecd8', mic: 'gold', accessory: 'chain', palette: 'crimson_gold' },
  'mc-ft-abra': { skin: 'mestizo', hair: 'side_part', cap: 'snapback', capColor: '#e8384f', top: 'bomber', topColor: '#1f1930', shades: 'square', body: 'slim', palette: 'crimson_gold' },
  'mc-ft-batas': { skin: 'kayumanggi', hair: 'bald', top: 'oversized_tee', topColor: '#14101f', shades: 'square', mic: 'gold', accessory: 'sleeve_tattoo', body: 'stocky', palette: 'monochrome' },
  'mc-ft-blkd': { skin: 'kayumanggi', hair: 'fade', top: 'hoodie', topColor: '#2c2442', shades: 'round', accessory: 'notebook', palette: 'barangay_night' },
  'mc-ft-dello': { skin: 'kayumanggi', hair: 'buzz', cap: 'fitted', capColor: '#1f1930', top: 'oversized_tee', topColor: '#e8384f', accessory: 'chain', palette: 'tondo_rust' },
  'mc-ft-target': { skin: 'moreno_deep', hair: 'bald', cap: 'durag', capColor: '#14101f', top: 'basketball_jersey', topColor: '#1f1930', accessory: 'chain', body: 'stocky', palette: 'barangay_night' },
  'mc-ft-smugglaz': { skin: 'kayumanggi', hair: 'fade', cap: 'backwards_cap', capColor: '#f2b632', top: 'hoodie', topColor: '#14101f', accessory: 'sleeve_tattoo', palette: 'jeepney' },
  'mc-ft-shehyee': { skin: 'mestizo', hair: 'side_part', top: 'flannel', topColor: '#b81d33', shades: 'square', mic: 'gold', body: 'slim', palette: 'crimson_gold' },
  'mc-ft-sinio': { skin: 'kayumanggi_light', hair: 'fade', cap: 'snapback', capColor: '#f2b632', top: 'oversized_tee', topColor: '#3cc4b8', shades: 'aviator', palette: 'mango' },
  'mc-ft-tipsy-d': { skin: 'kayumanggi_light', hair: 'fade', cap: 'fitted', capColor: '#2a6f68', top: 'bomber', topColor: '#1f1930', accessory: 'notebook', palette: 'manila_bay' },
  'mc-ft-apekz': { skin: 'kayumanggi', hair: 'fade', cap: 'backwards_cap', capColor: '#e8384f', top: 'basketball_jersey', topColor: '#f2b632', accessory: 'chain', palette: 'jeepney' },
  'mc-ft-mhot': { skin: 'kayumanggi_light', hair: 'side_part', top: 'barong_hoodie', topColor: '#1f1930', mic: 'gold', accessory: 'notebook', palette: 'crimson_gold' },
  'mc-ft-sixth-threat': { skin: 'morena', hair: 'fade', cap: 'fitted', capColor: '#14101f', top: 'bomber', topColor: '#f2b632', mic: 'gold', accessory: 'chain', palette: 'mindanao_gold' },
  'mc-ft-m-zhayt': { skin: 'kayumanggi', hair: 'fade', cap: 'backwards_cap', capColor: '#14101f', top: 'hoodie', topColor: '#e8384f', mic: 'gold', palette: 'crimson_gold' },
  'mc-ft-j-blaque': { skin: 'moreno_deep', hair: 'buzz', top: 'oversized_tee', topColor: '#f2b632', mic: 'gold', accessory: 'chain', body: 'stocky', palette: 'cebu_sea' },
  'mc-ft-pistolero': { skin: 'kayumanggi', hair: 'fade', top: 'windbreaker', topColor: '#2c2442', shades: 'square', mic: 'gold', body: 'tall', palette: 'barangay_night' },
  'mc-ft-invictus': { skin: 'kayumanggi_light', hair: 'fade', cap: 'beanie', capColor: '#14101f', top: 'hoodie', topColor: '#14101f', mic: 'gold', palette: 'monochrome' },
  'mc-ft-gl': { skin: 'kayumanggi_light', hair: 'curly_top', top: 'barong_hoodie', topColor: '#f6ecd8', shades: 'round', mic: 'gold', accessory: 'notebook', palette: 'cebu_sea' },
  'mc-ft-katana': { skin: 'kayumanggi', hair: 'mullet', top: 'oversized_tee', topColor: '#14101f', shades: 'round', mic: 'gold', body: 'slim', palette: 'crimson_gold' },
  'mc-ft-aklas': { skin: 'morena', hair: 'dreads', top: 'sando', topColor: '#14101f', mic: 'taped', accessory: 'sleeve_tattoo', body: 'tall', palette: 'tondo_rust' },
  'mc-ft-zaito': { skin: 'morena', hair: 'bald', top: 'oversized_tee', topColor: '#f2b632', accessory: 'towel', body: 'slim', palette: 'sari_sari' },
  'mc-ft-bassilyo': { skin: 'kayumanggi', hair: 'bald', cap: 'bucket', capColor: '#1f1930', top: 'flannel', topColor: '#d96b27', shades: 'aviator', body: 'stocky', palette: 'sari_sari' },
  'mc-ft-flict-g': { skin: 'morena', hair: 'buzz', cap: 'beanie', capColor: '#14101f', top: 'hoodie', topColor: '#b81d33', accessory: 'chain', body: 'stocky', palette: 'tondo_rust' },
  'mc-ft-shernan': { skin: 'kayumanggi', hair: 'fade', cap: 'bucket', capColor: '#e8384f', top: 'basketball_jersey', topColor: '#3cc4b8', shades: 'sport_visor', palette: 'mango' },
  'mc-ft-poison13': { skin: 'kayumanggi', hair: 'fade', cap: 'fitted', capColor: '#14101f', top: 'hoodie', topColor: '#2a6f68', accessory: 'sleeve_tattoo', palette: 'manila_bay' },
  'mc-ft-lhipkram': { skin: 'tan', hair: 'fade', cap: 'snapback', capColor: '#b81d33', top: 'bomber', topColor: '#14101f', accessory: 'chain', palette: 'tondo_rust' },
  'mc-ft-jonas': { skin: 'kayumanggi_light', hair: 'fade', cap: 'backwards_cap', capColor: '#3cc4b8', top: 'oversized_tee', topColor: '#f6ecd8', body: 'slim', palette: 'mango' },
  'mc-ft-sak-maestro': { skin: 'morena', hair: 'long_tied', top: 'hoodie', topColor: '#14101f', accessory: 'rosary', body: 'tall', palette: 'mindanao_gold' },
  'mc-ft-sayadd': { skin: 'morena', hair: 'buzz', cap: 'beanie', capColor: '#1f1930', top: 'bomber', topColor: '#14101f', accessory: 'sleeve_tattoo', palette: 'monochrome' },
  'mc-ft-apoc': { skin: 'kayumanggi', hair: 'buzz', cap: 'fitted', capColor: '#14101f', top: 'oversized_tee', topColor: '#2c2442', shades: 'square', body: 'stocky', palette: 'monochrome' },
  'mc-ft-emar-industriya': { skin: 'kayumanggi', hair: 'dreads', cap: 'bucket', capColor: '#14101f', top: 'hoodie', topColor: '#1f1930', mic: 'vintage', palette: 'monochrome' },
  'mc-ft-plazma': { skin: 'moreno_deep', hair: 'bald', top: 'hoodie', topColor: '#14101f', accessory: 'sleeve_tattoo', body: 'stocky', palette: 'monochrome' },
  'mc-ft-liljohn': { skin: 'kayumanggi', hair: 'buzz', cap: 'fitted', capColor: '#f2b632', top: 'oversized_tee', topColor: '#1f1930', accessory: 'chain', body: 'stocky', palette: 'crimson_gold' },
  'mc-ft-romano': { skin: 'kayumanggi_light', hair: 'fade', cap: 'snapback', capColor: '#f2b632', top: 'windbreaker', topColor: '#1f1930', accessory: 'chain', palette: 'crimson_gold' },
  'mc-ft-ej-power': { skin: 'kayumanggi', hair: 'curly_top', top: 'flannel', topColor: '#2a6f68', shades: 'round', accessory: 'earring', palette: 'manila_bay' },
  'mc-ft-ban': { skin: 'morena', hair: 'fade', top: 'oversized_tee', topColor: '#3cc4b8', accessory: 'towel', palette: 'cebu_sea' },
  'mc-ft-cripli': { skin: 'kayumanggi', hair: 'fade', cap: 'backwards_cap', capColor: '#e8384f', top: 'oversized_tee', topColor: '#f2b632', body: 'stocky', palette: 'mango' },
  'mc-ft-towpher': { skin: 'tan', hair: 'side_part', cap: 'fitted', capColor: '#2c2442', top: 'windbreaker', topColor: '#d96b27', palette: 'sari_sari' },
  'mc-ft-keelan': { skin: 'kayumanggi_light', hair: 'side_part', top: 'hoodie', topColor: '#1f1930', shades: 'round', body: 'slim', palette: 'barangay_night' },
  'mc-ft-atoms': { skin: 'kayumanggi', hair: 'fade', cap: 'headband', capColor: '#f2b632', top: 'oversized_tee', topColor: '#14101f', palette: 'crimson_gold' },
  'mc-ft-cygnus': { skin: 'kayumanggi_light', hair: 'curly_top', top: 'hoodie', topColor: '#2c2442', shades: 'square', palette: 'manila_bay' },
  'mc-ft-marshall-bonifacio': { skin: 'morena', hair: 'fade', cap: 'beanie', capColor: '#14101f', top: 'bomber', topColor: '#1f1930', palette: 'monochrome' },
  'mc-ft-kjah': { skin: 'kayumanggi', hair: 'buzz', cap: 'fitted', capColor: '#14101f', top: 'flannel', topColor: '#2c2442', accessory: 'notebook', palette: 'monochrome' },
  'mc-ft-dhictah': { skin: 'kayumanggi_light', hair: 'fade', cap: 'snapback', capColor: '#14101f', top: 'windbreaker', topColor: '#2c2442', palette: 'monochrome' },
  'mc-ft-bender': { skin: 'mestizo', hair: 'buzz', cap: 'beanie', capColor: '#1f1930', top: 'hoodie', topColor: '#2c2442', mic: 'vintage', palette: 'monochrome' },
  'mc-ft-aubrey': { skin: 'kayumanggi_light', hair: 'long_tied', cap: 'none', top: 'oversized_tee', topColor: '#f6ecd8', shades: 'none', accessory: 'earring', body: 'slim', palette: 'crimson_gold' },
  'mc-ft-hearty': { skin: 'morena', hair: 'long_tied', cap: 'headband', capColor: '#e8384f', top: 'hoodie', topColor: '#1f1930', shades: 'none', accessory: 'earring', body: 'slim', palette: 'tondo_rust' },
  'mc-ft-lil-sisa': { skin: 'kayumanggi_light', hair: 'long_tied', cap: 'none', top: 'bomber', topColor: '#2a6f68', shades: 'none', accessory: 'earring', body: 'slim', palette: 'manila_bay' },
  'mc-ft-luxuria': { skin: 'tan', hair: 'long_tied', cap: 'none', top: 'windbreaker', topColor: '#b81d33', shades: 'none', accessory: 'chain', body: 'slim', palette: 'crimson_gold' },
  'mc-ft-marichu': { skin: 'kayumanggi', hair: 'long_tied', cap: 'none', top: 'oversized_tee', topColor: '#f2b632', shades: 'none', accessory: 'earring', body: 'slim', palette: 'mango' },
};

const ICONIC_TRAITS: Record<string, readonly TraitId[]> = {
  'mc-ft-anygma': ['pen_god', 'english_heavy', 'underground_legend', 'ice_veins'],
  'mc-ft-loonie': ['multis_monster', 'pen_god', 'crowd_magnet', 'underground_legend'],
  'mc-ft-batas': ['pen_god', 'punchline_machine', 'underground_legend', 'ice_veins'],
  'mc-ft-blkd': ['pen_god', 'multis_monster', 'underground_legend'],
  'mc-ft-dello': ['rebuttal_king', 'comedy_timing', 'freestyle_wizard'],
  'mc-ft-mhot': ['pen_god', 'multis_monster', 'ice_veins', 'clutch_closer'],
  'mc-ft-sinio': ['comedy_timing', 'crowd_magnet', 'viral_face', 'punchline_machine'],
  'mc-ft-tipsy-d': ['pen_god', 'punchline_machine', 'ice_veins'],
  'mc-ft-smugglaz': ['speed_demon', 'crowd_magnet', 'iron_lungs'],
  'mc-ft-shehyee': ['pen_god', 'ice_veins', 'clutch_closer'],
  'mc-ft-abra': ['multis_monster', 'speed_demon', 'viral_face'],
  'mc-ft-apekz': ['comedy_timing', 'crowd_magnet', 'punchline_machine'],
  'mc-ft-target': ['freestyle_wizard', 'underground_legend'],
  'mc-ft-sixth-threat': ['pen_god', 'ice_veins', 'bisaya_bars', 'clutch_closer'],
  'mc-ft-m-zhayt': ['pen_god', 'punchline_machine', 'clutch_closer'],
  'mc-ft-j-blaque': ['comedy_timing', 'bisaya_bars', 'crowd_magnet'],
  'mc-ft-pistolero': ['comedy_timing', 'rebuttal_king', 'punchline_machine'],
  'mc-ft-invictus': ['pen_god', 'multis_monster', 'ice_veins'],
  'mc-ft-gl': ['pen_god', 'lyricist_awakening', 'bisaya_bars', 'ice_veins'],
  'mc-ft-katana': ['comedy_timing', 'pen_god', 'clutch_closer'],
  'mc-ft-aklas': ['crowd_magnet', 'hothead', 'punchline_machine'],
  'mc-ft-zaito': ['freestyle_wizard', 'comedy_timing', 'crowd_magnet'],
  'mc-ft-bassilyo': ['comedy_timing', 'crowd_magnet', 'underground_legend'],
  'mc-ft-flict-g': ['punchline_machine', 'iron_lungs', 'underground_legend'],
  'mc-ft-shernan': ['comedy_timing', 'crowd_magnet', 'viral_face'],
  'mc-ft-poison13': ['punchline_machine', 'iron_lungs', 'clutch_closer'],
  'mc-ft-lhipkram': ['punchline_machine', 'hothead', 'clutch_closer'],
  'mc-ft-jonas': ['comedy_timing', 'freestyle_wizard', 'viral_face'],
  'mc-ft-sak-maestro': ['pen_god', 'multis_monster', 'bisaya_bars', 'english_heavy'],
  'mc-ft-sayadd': ['pen_god', 'multis_monster', 'underground_legend'],
  'mc-ft-apoc': ['punchline_machine', 'underground_legend'],
  'mc-ft-emar-industriya': ['pen_god', 'underground_legend'],
  'mc-ft-plazma': ['pen_god', 'underground_legend'],
  'mc-ft-protege': ['pen_god', 'multis_monster', 'english_heavy'],
  'mc-ft-skarm': ['pen_god', 'english_heavy'],
  'mc-ft-ej-power': ['punchline_machine', 'comedy_timing', 'crowd_magnet'],
  'mc-ft-ban': ['comedy_timing', 'bisaya_bars', 'crowd_magnet'],
  'mc-ft-cripli': ['comedy_timing', 'crowd_magnet', 'punchline_machine'],
  'mc-ft-towpher': ['comedy_timing', 'punchline_machine'],
  'mc-ft-keelan': ['pen_god', 'clutch_closer'],
  'mc-ft-atoms': ['punchline_machine', 'iron_lungs'],
  'mc-ft-cygnus': ['pen_god', 'multis_monster'],
  'mc-ft-marshall-bonifacio': ['pen_god', 'bisaya_bars', 'underground_legend'],
  'mc-ft-kjah': ['pen_god', 'multis_monster', 'underground_legend'],
  'mc-ft-dhictah': ['underground_legend', 'english_heavy'],
};

const SKINS: readonly SkinTone[] = ['kayumanggi_light', 'kayumanggi', 'morena', 'moreno_deep', 'mestizo', 'tan'];
const HAIRS: readonly HairStyle[] = ['buzz', 'fade', 'mohawk', 'cornrows', 'dreads', 'curly_top', 'long_tied', 'bald', 'mullet', 'side_part'];
const CAPS: readonly CapStyle[] = ['none', 'none', 'none', 'snapback', 'fitted', 'bucket', 'beanie', 'durag', 'headband', 'backwards_cap'];
const TOPS: readonly TopStyle[] = ['hoodie', 'oversized_tee', 'basketball_jersey', 'sando', 'bomber', 'windbreaker', 'flannel', 'barong_hoodie'];
const SHADES: readonly ShadesStyle[] = ['none', 'none', 'none', 'none', 'aviator', 'square', 'round', 'sport_visor'];
const MICS: readonly MicStyle[] = ['classic', 'classic', 'classic', 'wireless', 'vintage', 'taped'];
const ACCS: readonly AccessoryStyle[] = ['none', 'none', 'none', 'chain', 'rosary', 'towel', 'headphones', 'notebook', 'earring', 'sleeve_tattoo'];
const BODIES: readonly BodyType[] = ['slim', 'regular', 'regular', 'stocky', 'tall'];
const PALETTES: readonly PaletteKey[] = ['jeepney', 'sari_sari', 'barangay_night', 'manila_bay', 'mango', 'tondo_rust', 'cebu_sea', 'mindanao_gold', 'monochrome', 'crimson_gold'];
const COLORS: readonly string[] = ['#14101f', '#1f1930', '#2c2442', '#3a3056', '#e8384f', '#b81d33', '#f2b632', '#d96b27', '#3cc4b8', '#2a6f68', '#f6ecd8'];

const ARCH_WEIGHTS: Record<Archetype, readonly [number, number, number, number, number, number]> = {
  lyricist: [7, 1, 2, -2, 1, 0],
  comedy: [0, 2, -2, 5, 7, -1],
  speed_flow: [0, 3, 8, 0, 1, 3],
  aggro: [0, 7, 1, -2, 5, 4],
  freestyle: [0, 1, 1, 8, 3, 1],
  technical: [8, 0, 3, 1, 0, -1],
};

const ARCH_TACTICS: Record<Archetype, readonly BattleTactic[]> = {
  lyricist: ['wordplay_scheme', 'personals', 'haymaker', 'rebuttal_counter', 'speed_flow', 'comedy_angle'],
  comedy: ['comedy_angle', 'rebuttal_counter', 'personals', 'haymaker', 'wordplay_scheme', 'speed_flow'],
  speed_flow: ['speed_flow', 'haymaker', 'wordplay_scheme', 'rebuttal_counter', 'personals', 'comedy_angle'],
  aggro: ['haymaker', 'personals', 'speed_flow', 'wordplay_scheme', 'rebuttal_counter', 'comedy_angle'],
  freestyle: ['rebuttal_counter', 'comedy_angle', 'speed_flow', 'personals', 'haymaker', 'wordplay_scheme'],
  technical: ['wordplay_scheme', 'rebuttal_counter', 'personals', 'haymaker', 'speed_flow', 'comedy_angle'],
};

const ARCH_DEFAULT_TRAITS: Record<Archetype, readonly TraitId[]> = {
  lyricist: ['multis_monster', 'pen_god', 'ice_veins'],
  comedy: ['comedy_timing', 'crowd_magnet', 'viral_face'],
  speed_flow: ['speed_demon', 'iron_lungs', 'clutch_closer'],
  aggro: ['punchline_machine', 'iron_lungs', 'hothead'],
  freestyle: ['freestyle_wizard', 'rebuttal_king', 'crowd_magnet'],
  technical: ['pen_god', 'ice_veins', 'multis_monster'],
};

const ARCH_LINES: Record<Archetype, readonly string[]> = {
  lyricist: ['Tatlong round, walang tapon — pakinggan mo bawat pantig.', 'Tahimik sa umpisa, pero malalim ang bawat bara.'],
  comedy: ['Huwag seryosohin masyado — nagbibiro lang pero tinamaan ka!', 'Ngiti muna sa kamera bago matapos ang round na ito.'],
  speed_flow: ['Huminga ka muna — bibilisan ko na ang bagsakan.', 'Walang preno ang ritmo hanggang mag-time!'],
  aggro: ['Walang atrasan sa gitna ng ring — ibuhos na lahat!', 'Bawat linya mabigat, ramdam hanggang likod ng venue.'],
  freestyle: ['Kahit ano ibato mo, ibabalik ko nang doble ngayon din.', 'Walang kaba kahit on the spot — sanay sa cypher!'],
  technical: ['Bilangin mo ang koneksyon mula setup hanggang punchline.', 'Bawat scheme nakakadena — hindi ka makakawala.'],
};

const clampInt = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(n)));

const LEGEND_OVERRIDES: Record<string, number> = {
  'mc-ft-anygma': 10,
  'mc-ft-loonie': 10,
  'mc-ft-batas': 10,
  'mc-ft-mhot': 10,
  'mc-ft-blkd': 9,
  'mc-ft-sixth-threat': 9,
  'mc-ft-m-zhayt': 9,
  'mc-ft-shehyee': 9,
  'mc-ft-gl': 9,
  'mc-ft-katana': 9,
  'mc-ft-tipsy-d': 9,
  'mc-ft-sinio': 9,
  'mc-ft-dello': 8,
  'mc-ft-smugglaz': 8,
  'mc-ft-pistolero': 8,
  'mc-ft-invictus': 8,
  'mc-ft-j-blaque': 8,
  'mc-ft-aklas': 8,
  'mc-ft-apekz': 8,
  'mc-ft-poison13': 8,
  'mc-ft-sak-maestro': 8,
};

function computeLevel(id: string, wins: number, battles: number, champs: number, isUprising: boolean, isBatch1: boolean): number {
  const ov = LEGEND_OVERRIDES[id];
  if (ov !== undefined) return ov;
  let lv = 1;
  if (wins >= 2 || battles >= 5) lv = 2;
  if (wins >= 4) lv = 3;
  if (wins >= 6) lv = 4;
  if (wins >= 9) lv = 5;
  if (wins >= 12) lv = 6;
  if (wins >= 15) lv = 7;
  if (wins >= 19) lv = 8;
  if (champs >= 1) lv = Math.max(lv, 7 + Math.min(2, champs));
  if (isUprising && battles === 0) lv = 4;
  if (isBatch1 && wins >= 1 && lv < 3) lv = 3;
  return clampInt(lv, 1, 10);
}

// Index 0 unused; levels 1..10 base stat means (Lv.1 matches starter band ~24-30, Lv.10 ~84-88)
const BASE_STAT_BY_LEVEL = [0, 26, 33, 40, 47, 54, 61, 68, 75, 81, 86] as const;
const FEE_BY_LEVEL = [0, 1800, 3200, 5500, 9500, 16000, 28000, 48000, 85000, 160000, 280000] as const;
const SALARY_BY_LEVEL = [0, 550, 750, 1050, 1450, 2000, 3000, 4500, 6800, 10500, 16000] as const;

function pickAppearance(id: string, seed: number, isUprising: boolean, hasChamp: boolean, division: FlipTopDivision): Appearance {
  const preset = ICONIC_APPEARANCES[id];
  if (preset) return look(seed, preset);
  const h = hashSeed(id);
  const pick = <T,>(arr: readonly T[], shift: number): T => arr[(h >>> shift) % arr.length]!;
  let palette = pick(PALETTES, 20);
  if (isUprising) palette = 'monochrome';
  else if (division === 'Visayas' && (h & 3) === 0) palette = 'cebu_sea';
  else if (division === 'Mindanao' && (h & 3) === 0) palette = 'mindanao_gold';
  return look(seed, {
    skin: pick(SKINS, 0),
    hair: pick(HAIRS, 3),
    cap: pick(CAPS, 7),
    capColor: pick(COLORS, 11),
    top: pick(TOPS, 14),
    topColor: pick(COLORS, 17),
    shades: pick(SHADES, 23),
    mic: hasChamp ? 'gold' : pick(MICS, 25),
    accessory: pick(ACCS, 9),
    body: pick(BODIES, 12),
    palette,
  });
}

function pickTraits(id: string, arch: Archetype, level: number, division: FlipTopDivision, isBatch1: boolean, isUprising: boolean): TraitId[] {
  const preset = ICONIC_TRAITS[id];
  if (preset) return [...preset];
  const out: TraitId[] = [ARCH_DEFAULT_TRAITS[arch][0]!];
  if (level >= 3) out.push(ARCH_DEFAULT_TRAITS[arch][1]!);
  if (level >= 7) out.push(ARCH_DEFAULT_TRAITS[arch][2]!);
  if ((division === 'Visayas' || division === 'Mindanao') && level >= 2 && !out.includes('bisaya_bars') && out.length < 3) {
    out.push('bisaya_bars');
  } else if (division === 'International' && !out.includes('english_heavy') && out.length < 3) {
    out.push('english_heavy');
  } else if ((isBatch1 || isUprising) && level >= 4 && !out.includes('underground_legend') && out.length < 3) {
    out.push('underground_legend');
  }
  return out;
}

const directory: FlipTopProfile[] = [];
const profilesById = new Map<string, FlipTopProfile>();
const appearanceById = new Map<string, Appearance>();
const playableTemplates: MCTemplate[] = [];

RAW_ROWS.forEach((row, idx) => {
  const [
    slug,
    stageName,
    divCode,
    hometownRaw,
    yearJoinedRaw,
    latestYearRaw,
    statusCode,
    archCode,
    flags,
    w1,
    l1,
    d1 = 0,
    pr1 = 0,
    ko1 = 0,
    w2 = 0,
    l2 = 0,
    crewsRaw = [],
    titlesRaw = [],
    bioShort = '',
    note = '',
    reppinRaw = '',
  ] = row;

  const id = `mc-ft-${slug}`;
  const division = DIVS[divCode]!;
  const hometown = hometownRaw || 'Unlisted';
  const yearJoined = yearJoinedRaw || null;
  const latestYear = latestYearRaw || null;
  const leagueStatus = STATS[statusCode]!;
  const archetype = ARCHS[archCode]!;
  const isBatch1 = (flags & 1) !== 0;
  const isUprising = (flags & 2) !== 0;
  const isFounderHost = (flags & 4) !== 0;
  const hasOfficial = (flags & 8) !== 0;
  const isRival = (flags & 128) !== 0;
  const has2v2 = (flags & 256) !== 0;

  const crews = crewsRaw.map((c) => (typeof c === 'number' ? CREW_DICT[c]! : c));
  const titles = titlesRaw.map((t) => TITLE_DICT[t]!);
  const sources: FlipTopProfile['sources'] = [];
  if (hasOfficial) sources.push('fliptop');
  if (flags & 16) sources.push('prs');
  if (flags & 32) sources.push('matchbox');
  if (flags & 64) sources.push('uprising');

  const record1v1: FlipTopProfile['record1v1'] = { wins: w1, losses: l1 };
  if (d1 > 0) record1v1.draws = d1;
  if (pr1 > 0) record1v1.promo = pr1;

  const profile: FlipTopProfile = {
    id,
    stageName,
    slug,
    ...(hasOfficial ? { officialUrl: `https://www.fliptop.com.ph/emcees/${slug}` } : {}),
    division,
    hometown,
    crews,
    ...(reppinRaw ? { reppinRaw } : hasOfficial && crews.length > 0 ? { reppinRaw: crews.join(', ') } : {}),
    yearJoined,
    latestYear,
    leagueStatus,
    ...(leagueStatus === 'memoriam' && note ? { memoriamNote: note } : {}),
    ...(leagueStatus !== 'memoriam' && note ? { statusNote: note } : {}),
    isBatch1,
    isUprising,
    ...(isFounderHost ? { isFounderHost: true } : {}),
    record1v1,
    ...(has2v2 ? { record2v2: { wins: w2, losses: l2 } } : {}),
    titles,
    ...(bioShort ? { bioShort } : {}),
    sources,
  };

  const champCount = titles.filter((t) => t.endsWith('Champion')).length;
  const appearance = pickAppearance(id, 100 + idx, isUprising, champCount > 0, division);

  directory.push(profile);
  profilesById.set(id, profile);
  appearanceById.set(id, appearance);

  if (leagueStatus === 'memoriam') return;

  const battlesPlayed = w1 + l1 + d1;
  const level = computeLevel(id, w1, battlesPlayed, champCount, isUprising, isBatch1);
  const h = hashSeed(`stat:${id}`);
  const jitter = (shift: number): number => ((h >>> shift) % 5) - 2; // -2..+2
  const base = BASE_STAT_BY_LEVEL[level]!;
  const wt = ARCH_WEIGHTS[archetype];
  const sMax = level >= 10 ? 94 : level >= 9 ? 90 : level >= 8 ? 86 : level === 1 ? 34 : 84;
  const sMin = level === 1 ? 20 : 15;
  const stats: CoreStats = {
    bars: clampInt(base + wt[0] + jitter(0), sMin, sMax),
    delivery: clampInt(base + wt[1] + jitter(3), sMin, sMax),
    flow: clampInt(base + wt[2] + jitter(6), sMin, sMax),
    freestyle: clampInt(base + wt[3] + jitter(9), sMin, sMax),
    presence: clampInt(base + wt[4] + jitter(12), sMin, sMax),
    stamina: clampInt(base + wt[5] + jitter(15), sMin, sMax),
  };
  const potPad = level >= 9 ? 10 : level >= 6 ? 16 : 28;
  const potential: CoreStats = {
    bars: clampInt(Math.max(stats.bars + 4, stats.bars + potPad + wt[0]), stats.bars, STAT_CAP),
    delivery: clampInt(Math.max(stats.delivery + 4, stats.delivery + potPad + wt[1]), stats.delivery, STAT_CAP),
    flow: clampInt(Math.max(stats.flow + 4, stats.flow + potPad + wt[2]), stats.flow, STAT_CAP),
    freestyle: clampInt(Math.max(stats.freestyle + 4, stats.freestyle + potPad + wt[3]), stats.freestyle, STAT_CAP),
    presence: clampInt(Math.max(stats.presence + 4, stats.presence + potPad + wt[4]), stats.presence, STAT_CAP),
    stamina: clampInt(Math.max(stats.stamina + 4, stats.stamina + potPad + wt[5]), stats.stamina, STAT_CAP),
  };

  const tacticCount = level >= 9 ? 6 : level >= 7 ? 4 : level >= 3 ? 3 : 2;
  const knownTactics = [...ARCH_TACTICS[archetype].slice(0, tacticCount)];
  const feeJitter = 0.88 + ((h >>> 18) % 25) / 100; // 0.88..1.12
  const signingFee = isFounderHost || id === 'mc-ft-loonie'
    ? 350000
    : Math.max(1500, Math.round((FEE_BY_LEVEL[level]! * feeJitter) / 100) * 100);
  const askingSalary = Math.round((SALARY_BY_LEVEL[level]! * feeJitter) / 50) * 50;
  const rpgAge = yearJoined ? clampInt(20 + (2026 - yearJoined) + ((h >>> 22) % 4), 19, 44) : 24 + ((h >>> 22) % 6);
  const fallbackBio = `${stageName} — FlipTop Battle League emcee${division !== 'Unlisted' ? ` (${division})` : ''}${yearJoined ? `, debut ${yearJoined}` : ''}.`;

  playableTemplates.push({
    id,
    name: stageName,
    stageName,
    hometown,
    archetype,
    age: rpgAge,
    bio: bioShort || fallbackBio,
    appearance,
    stats,
    potential,
    hidden: {
      chokeRisk: clampInt(16 - level * 1.3 + ((h >>> 25) % 3) - 1, 2, 18),
      crowdAppeal: clampInt(42 + level * 4.5 + (hasOfficial ? 5 : 0) + (champCount > 0 ? 6 : 0), 38, 95),
      clout: isFounderHost ? 950 : clampInt(8 + level * level * 7 + winsClout(w1, champCount), 8, 950),
    },
    maxEnergy: 100,
    level,
    traits: pickTraits(id, archetype, level, division, isBatch1, isUprising),
    knownTactics,
    signatureTactic: knownTactics[0]!,
    signatureLines: [...ARCH_LINES[archetype]],
    askingSalary,
    signingFee,
    startsAs: isRival ? 'rival' : 'free_agent',
    initialRecord: {
      wins: w1,
      losses: l1,
      draws: d1,
      koWins: ko1,
      championships: champCount,
      battlesPlayed,
    },
    leagueStatus,
    division,
    crews,
    yearJoined,
    ...(isFounderHost ? { isFounderHost: true } : {}),
  });
});

function winsClout(wins: number, champs: number): number {
  return wins * 12 + champs * 120;
}

export const FLIPTOP_DIRECTORY: readonly FlipTopProfile[] = directory;
export const FLIPTOP_PROFILES_BY_ID: ReadonlyMap<string, FlipTopProfile> = profilesById;
export const getFlipTopProfile = (id: string): FlipTopProfile | undefined => profilesById.get(id);
export const FLIPTOP_APPEARANCE_BY_ID: ReadonlyMap<string, Appearance> = appearanceById;

export const FLIPTOP_COMMUNITY_MEMORIALS: readonly { name: string; realName?: string; date: string; role: string }[] = [
  { name: 'Teddy Bars', realName: 'Erlan Ray Dapitan', date: 'Mar 12, 2025', role: 'Loco Space Records founder · Davao hip-hop' },
  { name: 'DJ Arthug', date: 'Jun 6, 2024', role: 'Uprising Records DJ / Producer · Teknika Brutal' },
  { name: 'Inozent One', realName: 'Esteve Dequina Bohol', date: 'May 6, 2024', role: 'Pinoy hip-hop pioneer · 187 Mobstaz / Shockra / Juan Thugs' },
  { name: 'D-Coy', realName: 'Nikusheen On', date: 'Oct 15, 2021', role: 'Pinoy hip-hop pioneer · Madd Poets · FlipTop Festival 2020' },
];

export const FLIPTOP_DATA_META = {
  totalEmcees: 433,
  officialCount: 178,
  prsCommit: 'fb11d1fdad56f5e9a284bb7583cf3f4befed86b4',
  prsManifestDate: '2026-12-13',
  memoriamCount: 3,
  activeCount: 170,
  inactiveCount: 259,
  retiredCount: 1,
  batch1Count: 73,
  uprisingCount: 24,
} as const;

export const FLIPTOP_PLAYABLE_TEMPLATES: readonly MCTemplate[] = playableTemplates;
