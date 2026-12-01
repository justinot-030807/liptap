import type { ID, Month, Mood, Personality, Range, StatDelta, StudioTierLevel, TraitId } from '@/types/game';

export interface WeeklyEventEffect {
  cash?: number;
  energy?: number;
  mood?: Mood;
  clout?: number;
  fame?: number;
  stats?: StatDelta;
  gainTrait?: TraitId;
  loseTrait?: TraitId;
  unlockGear?: ID;
  heat?: number;
}

interface EventChoice {
  label: string;
  response: string;
  effect: WeeklyEventEffect;
}

export interface WeeklyEventDefinition {
  id: ID;
  title: string;
  speech: string;
  weight: number;
  subject: 'label' | 'mc' | 'rivalry';
  unlock?: { tier: StudioTierLevel; fame: number };
  trigger?: {
    fame?: Range;
    roster?: Range;
    months?: readonly Month[];
    traits?: readonly TraitId[];
    moods?: readonly Mood[];
    personalities?: readonly Personality[];
  };
  choices: readonly [EventChoice, EventChoice] | readonly [EventChoice, EventChoice, EventChoice];
}

export const CALLOUT_EVENT: WeeklyEventDefinition = {
  id: 'rival-callout',
  title: 'May hamon si {rival}',
  speech: '“{mc}, dalhin mo ’yung lumang scorecard. May susunod na pahina pa ’yan.” Pinost na sa buong liga.',
  weight: 1,
  subject: 'rivalry',
  choices: [
    { label: 'Sagutin sa mic', response: 'Tinanggap ang hamon. Buksan ang dossier para mag-book ng Grudge Match.', effect: { clout: 5, mood: 'fired_up', heat: 8 } },
    { label: 'Kausapin nang pribado', response: 'Nag-usap kayo sa labas ng court. Lumamig nang kaunti ang beef.', effect: { heat: -40, mood: 'steady' } },
  ],
};

export const MILESTONE_EVENTS: readonly WeeklyEventDefinition[] = [
  {
    id: 'studio-live-session', title: 'Live from the Studio', weight: 5, subject: 'label',
    unlock: { tier: 2, fame: 60 },
    speech: 'A neighborhood radio crew wants to broadcast from the new studio.',
    choices: [
      { label: 'Host the broadcast', response: 'The whole barangay tuned in.', effect: { cash: 1800, fame: 8 } },
      { label: 'Record a short spot', response: 'Your crew got a shout-out on the drive home.', effect: { fame: 3 } },
    ],
  },
  {
    id: 'festival-headliner', title: 'Festival Headliner', weight: 5, subject: 'mc',
    unlock: { tier: 3, fame: 350 },
    speech: 'The festival booker saved the closing slot for {mc}.',
    choices: [
      { label: 'Take the closing slot', response: '{mc} closed the night to a packed tent.', effect: { cash: 6800, fame: 14, energy: -12, clout: 16 } },
      { label: 'Send a recorded verse', response: 'The DJ played it between sets.', effect: { cash: 1600, clout: 5 } },
    ],
  },
  {
    id: 'big-dome-broadcast', title: 'Big Dome Broadcast', weight: 6, subject: 'label',
    unlock: { tier: 4, fame: 1500 },
    speech: 'The national broadcast needs a studio partner for its Araneta battle special.',
    choices: [
      { label: 'Co-produce the special', response: 'Your label rolled across the closing credits.', effect: { cash: 20000, fame: 25 } },
      { label: 'License a highlight reel', response: 'Your greatest rounds opened the broadcast.', effect: { cash: 8500, fame: 8 } },
    ],
  },
];

export const WEEKLY_EVENTS: readonly WeeklyEventDefinition[] = [
  ...MILESTONE_EVENTS,
  {
    id: 'viral-diss', title: 'Viral diss track sa Facebook', weight: 4, subject: 'rivalry',
    speech: 'Naka-pin sa feed ang bagong diss ni {rival}. Isang buong verse ang para kay {mc}.',
    choices: [
      { label: 'Mag-drop ng maikling sagot', response: 'Isang take lang, pero kinabisado agad ng comments.', effect: { clout: 6, heat: 25, energy: -8 } },
      { label: 'I-save ang sagot para sa stage', response: 'Pinatay ang notifications at isinulat ang setup.', effect: { mood: 'confident', stats: { bars: 1 } } },
      { label: 'I-clear ang hangin sa DM', response: 'Umamin si {rival} na nadala sa promo.', effect: { heat: -18 } },
    ],
  },
  {
    id: 'fiesta-cypher', title: 'May cypher sa fiesta', weight: 4, subject: 'mc',
    speech: 'Sabi ng emcee, may sampung minuto bago ang raffle. Pwedeng sumalang si {mc} sa covered court.',
    choices: [
      { label: 'Sumalang bago ang raffle', response: 'Pati ang naghahanap ng upuan napasabay sa palakpak.', effect: { cash: 700, clout: 4, energy: -12 } },
      { label: 'Mag-host ng open mic', response: 'Pinasa ni {mc} ang mic sa mga first-timer.', effect: { fame: 3, mood: 'confident' } },
    ],
  },
  {
    id: 'softdrink-sponsor', title: 'Sponsor mula sa sari-sari', weight: 3, subject: 'label',
    trigger: { fame: { min: 5, max: 250 } },
    speech: 'Magbabayad ang Bituin Soda kung mababanggit ang bagong calamansi flavor sa susunod na clip.',
    choices: [
      { label: 'Kunin ang spot', response: 'Nagkasya ang brand sa hook. Bayad agad sa tindahan.', effect: { cash: 1800 } },
      { label: 'Isama lang sa event poster', response: 'Mas maliit ang bayad, pero malinis ang recording.', effect: { cash: 600, fame: 2 } },
      { label: 'I-pass ang deal', response: 'Nagpasalamat ang crew at itinuloy ang sariling promo.', effect: {} },
    ],
  },
  {
    id: 'sore-throat', title: 'Paos sa soundcheck', weight: 4, subject: 'mc',
    speech: 'Pabulong si {mc} ngayon. Kahit mic check, pumuputol ang boses sa dulo.',
    choices: [
      { label: 'Ipahinga ang boses', response: 'Tinabihan muna ang mic. Nabalik ang lakas kinagabihan.', effect: { energy: 24, mood: 'steady' } },
      { label: 'Palitan ng tahimik na writing session', response: 'Papel ang sumalo sa bars, pero pagod pa rin pag-uwi.', effect: { energy: -8, mood: 'tired', stats: { bars: 2 } } },
    ],
  },
  {
    id: 'leaked-take', title: 'Kumalat ang practice video', weight: 4, subject: 'mc',
    speech: 'Nasa group chat na ang rough take ni {mc}, kasama pa ’yung maling pasok sa beat.',
    choices: [
      { label: 'Ilabas ang buong take', response: 'Pinuri ng viewers ang malinis na dulo ng verse.', effect: { clout: 7, gainTrait: 'viral_face', mood: 'confident' } },
      { label: 'Pakiusap na i-take down', response: 'Tinanggal ang clip. Balik sa rehearsal nang tahimik.', effect: { mood: 'steady', energy: 10 } },
    ],
  },
  {
    id: 'comment-beef', title: 'Beef sa comment section', weight: 4, subject: 'rivalry',
    speech: 'Nag-reply si {rival} ng lumang screenshot. Tatlong beses nang tinag si {mc}.',
    choices: [
      { label: 'Mag-pin ng rebuttal', response: 'Naging usapan ang comeback. Hindi na nakapag-focus si {mc} sa ensayo.', effect: { heat: 23, clout: 4, mood: 'tilted' } },
      { label: 'I-mute ang thread', response: 'Natapos ang gabi nang walang panibagong screenshot.', effect: { heat: -12, energy: 8 } },
    ],
  },
  {
    id: 'brownout', title: 'Brownout sa studio', weight: 5, subject: 'label',
    speech: 'Biglang namatay ang monitor. May ilaw pa sa labas, pero hanggang hatinggabi raw ang brownout.',
    choices: [
      { label: 'Umupa ng generator', response: 'Bumalik ang ilaw at natuloy ang naka-book na session.', effect: { cash: -650, fame: 2 } },
      { label: 'Mag-acapella sa labas', response: 'May mga kapitbahay na nakinig mula sa bintana.', effect: { fame: 1 } },
    ],
  },
  {
    id: 'legend-mentor', title: 'May alok na mentor', weight: 3, subject: 'mc',
    trigger: { fame: { min: 12, max: 1500 } },
    speech: 'May dalang lumang rhyme notebook ang isang beterano. Gusto niyang i-workshop ang verse ni {mc}.',
    choices: [
      { label: 'Umupo para sa buong workshop', response: 'Tinanggal ang dalawang pilit na rhyme. Mas tumama ang natira.', effect: { stats: { bars: 2, delivery: 1 }, loseTrait: 'slow_starter', energy: -10 } },
      { label: 'Magpa-demo ng isang round', response: 'Isang halimbawa lang ang kailangan para ganahang bumalik sa desk.', effect: { mood: 'fired_up', stats: { bars: 1 } } },
    ],
  },
  {
    id: 'jeepney-tape', title: 'Mixtape sa dyip', weight: 3, subject: 'mc',
    speech: 'May drayber na magpapatugtog ng demo ni {mc} mula terminal hanggang palengke.',
    choices: [
      { label: 'Bigyan ng radio edit', response: 'Pati regular na pasahero nagtanong kung kanino ang track.', effect: { clout: 4, fame: 1 } },
      { label: 'Mag-record ng jeepney shout-out', response: 'Pangalan ng ruta ang ginawang punchline.', effect: { stats: { delivery: 1 }, cash: 350 } },
    ],
  },
  {
    id: 'rain-on-roof', title: 'Ulan sa yero', weight: 4, subject: 'mc',
    trigger: { months: [6, 7, 8, 9, 10] },
    speech: 'Dinadaig ng ulan ang click track. Naririnig ni {mc} ang syncopation sa bawat patak.',
    choices: [
      { label: 'Gamitin ang tunog bilang beat', response: 'Naging solid ang cadence sa hindi pantay na tempo.', effect: { stats: { flow: 2 }, energy: -7 } },
      { label: 'Ilipat ang session bukas', response: 'Nakauwi ang crew bago lumalim ang baha.', effect: { energy: 14, mood: 'steady' } },
    ],
  },
  {
    id: 'missing-notebook', title: 'Naiwang notebook sa terminal', weight: 4, subject: 'mc',
    speech: 'Nag-text ang dispatcher. Naiwan daw sa upuan ang notebook ni {mc}.',
    choices: [
      { label: 'Balikan ang notebook', response: 'Nakuha ang drafts pati ’yung resibo na may punchline.', effect: { cash: -120, stats: { bars: 2 } } },
      { label: 'Isulat ulit mula sa memorya', response: 'Ibang rhyme ang lumabas at mas malakas ang ending.', effect: { stats: { freestyle: 1 }, mood: 'confident' } },
    ],
  },
  {
    id: 'school-workshop', title: 'Rap workshop sa school', weight: 3, subject: 'mc',
    trigger: { personalities: ['humble', 'veteran'] },
    speech: 'Pinapapunta si {mc} ng campus paper para turuan ang mga bata kung paano bumuo ng four bars.',
    choices: [
      { label: 'Magdala ng sample verses', response: 'Napaisip din ang mentor sa mga tanong ng klase.', effect: { stats: { bars: 1 }, fame: 3, mood: 'confident' } },
      { label: 'Mag-host ng writing relay', response: 'Natapos ang rhyme chain nang walang kopyahan.', effect: { cash: 500, clout: 2 } },
    ],
  },
  {
    id: 'fake-merch', title: 'May bootleg na shirt', weight: 3, subject: 'label',
    trigger: { fame: { min: 30, max: 10000 } },
    speech: 'May logo ng label sa mga t-shirt sa bangketa. Baliktad pa ang letra sa likod.',
    choices: [
      { label: 'Makipag-deal sa tindero', response: 'May tamang print na at may hati ang label sa unang batch.', effect: { cash: 950, fame: 2 } },
      { label: 'Pakiusapang ibaba ang stock', response: 'Napagkasunduan ang bagong disenyo para sa susunod na batch.', effect: { fame: 3 } },
    ],
  },
  {
    id: 'late-night-radio', title: 'Gabi-gabing request', weight: 3, subject: 'mc',
    speech: 'May caller sa radyo na humingi ng live verse ni {mc}. Kailangan makarating bago matapos ang programa.',
    choices: [
      { label: 'Mag-live sa booth', response: 'Natawid ang verse kahit may limang segundong delay.', effect: { cash: 600, clout: 5, energy: -16 } },
      { label: 'Magpadala ng prerecorded verse', response: 'Sumakto ang clean take sa pagtatapos ng programa.', effect: { clout: 3, stats: { delivery: 1 } } },
    ],
  },
  {
    id: 'studio-keys', title: 'Nawala ang susi', weight: 3, subject: 'label',
    speech: 'Nasa labas ang crew. Napagpalit pala ang studio key sa susi ng lumang kabinet.',
    choices: [
      { label: 'Tawagin ang locksmith', response: 'Bukas na ulit ang pinto bago ang unang booking.', effect: { cash: -450, fame: 2 } },
      { label: 'Mag-record sa hallway', response: 'May bagong intro na may tunog ng dumaraang traysikel.', effect: { fame: 1 } },
    ],
  },
  {
    id: 'thirteen-beats', title: 'Sample pack sa ukay', weight: 4, subject: 'mc',
    trigger: { personalities: ['hustler', 'veteran'] },
    speech: 'May lumang plaka sa ukay na pwede raw i-clear. May narinig na drum break si {mc}.',
    choices: [
      { label: 'Bayaran pati sample clearance', response: 'Malinis ang permiso at mas swabe ang bagong pocket.', effect: { cash: -550, stats: { flow: 2 }, mood: 'fired_up' } },
      { label: 'Timplahin muli gamit ang sariling drums', response: 'Bagong timpla, sariling groove.', effect: { stats: { flow: 1 } } },
    ],
  },
  {
    id: 'camera-loan', title: 'Pahiram ng camcorder', weight: 3, subject: 'mc',
    speech: 'May lumang camcorder ang kapitbahay. Gutay ang strap pero buo pa ang tape.',
    choices: [
      { label: 'I-shoot ang isang live take', response: 'Humataw ang grainy one-take at napansin si {mc}.', effect: { clout: 5, gainTrait: 'viral_face', energy: -9 } },
      { label: 'Gamitin sa playback review', response: 'Kita ang timing ng tingin at kilos sa bawat bar.', effect: { stats: { presence: 2 } } },
    ],
  },
  {
    id: 'grocery-stage', title: 'Soft opening sa grocery', weight: 4, subject: 'mc',
    speech: 'May kahon na ginawang stage sa tabi ng frozen goods. Bet nilang mag-rap si {mc} habang naghihintay sa pila.',
    choices: [
      { label: 'Gawin ang bayad na set', response: 'May nagsisipol habang tumatawid sa seafood section.', effect: { cash: 900, energy: -14 } },
      { label: 'Mag-short demo lang', response: 'May isang verse para sa pila at lakas pa para sa studio.', effect: { clout: 3, energy: -4 } },
    ],
  },
  {
    id: 'silent-first-round', title: 'Hindi makapasok sa verse', weight: 5, subject: 'mc',
    trigger: { moods: ['tired', 'tilted', 'slump'] },
    speech: 'Pangatlong ulit ng intro. Gusto ni {mc} ng bagong paraan para makabalik ang timing.',
    choices: [
      { label: 'Break muna at maglakad', response: 'Nawala ang bigat pagbalik sa mic.', effect: { mood: 'steady', energy: 12 } },
      { label: 'I-drill ang unang apat na linya', response: 'Mas matatag na ang pasok kahit may kaba.', effect: { loseTrait: 'stage_fright', stats: { delivery: 1 }, energy: -5 } },
    ],
  },
  {
    id: 'punctual-host', title: 'Host na laging maaga', weight: 3, subject: 'mc',
    trigger: { traits: ['slow_starter', 'stage_fright'] },
    speech: 'May libreng warm-up slot para kay {mc} bago dumating ang crowd.',
    choices: [
      { label: 'Mag-warm-up nang buong round', response: 'Kabisa na pati unang hinga bago pumasok ang beat.', effect: { loseTrait: 'slow_starter', stats: { presence: 1 } } },
      { label: 'I-rehearse lang ang pasok', response: 'Isang malinaw na opening ang naiuwing baon.', effect: { mood: 'confident', stats: { delivery: 1 } } },
    ],
  },
  {
    id: 'tai-chi-court', title: 'Bantay-hinga sa court', weight: 3, subject: 'mc',
    speech: 'Bago magbukas ang gym, may libreng breathing drills sa court. Gustong sumubok ni {mc}.',
    choices: [
      { label: 'Tapusin ang buong routine', response: 'Mas buo ang huling linya kahit mahaba ang verse.', effect: { stats: { stamina: 2 }, energy: -6 } },
      { label: 'Gawin ang recovery set', response: 'Humupa ang pagod bago magbukas ang studio.', effect: { energy: 18, mood: 'steady' } },
    ],
  },
  {
    id: 'night-market', title: 'Mic sa night market', weight: 4, subject: 'mc',
    speech: 'May libreng stage sa gitna ng night market. Kaso magkatabi ang speakers at ihawan.',
    choices: [
      { label: 'Mag-improv sa ingay ng palengke', response: 'Naging setup ang order na sampung isaw.', effect: { stats: { freestyle: 2 }, clout: 3, energy: -9 } },
      { label: 'Ipa-raffle ang signed flyer', response: 'Kumalat ang pangalan ng label kahit maiksi ang set.', effect: { fame: 3 } },
    ],
  },
  {
    id: 'guard-complaint', title: 'May reklamo sa volume', weight: 3, subject: 'label',
    speech: 'Kumatok ang guard. Naririnig daw ang bass sa kabilang palapag tuwing hapunan.',
    choices: [
      { label: 'Ayusin ang soundproofing', response: 'Mas tahimik na sa labas at bumalik ang regular na booking.', effect: { cash: -900, fame: 4 } },
      { label: 'Ilipat sa tanghali ang malalakas na take', response: 'Ayos na ang schedule sa building.', effect: { fame: 1 } },
    ],
  },
  {
    id: 'bilingual-verse', title: 'Dalawang wika, isang beat', weight: 3, subject: 'mc',
    trigger: { traits: ['bisaya_bars', 'english_heavy'] },
    speech: 'May nag-request ng verse na maiintindihan sa dalawang magkaibang open mic.',
    choices: [
      { label: 'Magpalit ng wika kada apat na bar', response: 'Sumabay ang mga tao sa parehong hook.', effect: { stats: { flow: 2, bars: 1 }, clout: 3 } },
      { label: 'Iisang wika sa verse, salitan sa hook', response: 'Mas malinaw ang setup at madaling sabayan ang hook.', effect: { stats: { delivery: 2 }, mood: 'confident' } },
    ],
  },
  {
    id: 'wildcard-judge', title: 'Nanonood ang dating judge', weight: 3, subject: 'mc',
    trigger: { fame: { min: 20, max: 10000 } },
    speech: 'May dating judge na nakaupo sa likod. May notes daw siya sa mga huling round ni {mc}.',
    choices: [
      { label: 'I-review ang dating scorecard', response: 'Nakita kung saan talaga bumitaw ang round.', effect: { stats: { bars: 1, presence: 1 }, mood: 'confident' } },
      { label: 'Maghanda ng fresh performance', response: 'May bagong material pang pwedeng i-test sa mic.', effect: { clout: 4, energy: -9 } },
    ],
  },
  {
    id: 'holiday-clip', title: 'Holiday special sa kanto', weight: 4, subject: 'mc',
    trigger: { months: [1, 12] },
    speech: 'Gusto ng crew gumawa ng holiday clip habang bukas pa ang mga ilaw sa eskinita.',
    choices: [
      { label: 'I-record ang buong special', response: 'Naging paborito ang verse ni {mc} sa family group chat.', effect: { fame: 4, clout: 4, energy: -14 } },
      { label: 'Maglabas ng simpleng greeting', response: 'May nahabol na handaan pagkatapos ng isang take.', effect: { fame: 2, mood: 'confident' } },
    ],
  },
  {
    id: 'delivery-rush', title: 'Mabilisang voice-over', weight: 4, subject: 'mc',
    trigger: { personalities: ['hustler', 'cocky'] },
    speech: 'Humihingi ang delivery app ng local radio spot. Isang oras lang ang ibinigay kay {mc}.',
    choices: [
      { label: 'Kunin ang rush rate', response: 'Nakumpleto pati ang legal read sa dulo ng beat.', effect: { cash: 1600, stats: { delivery: 1 }, energy: -16 } },
      { label: 'Mag-cut ng maikling version', response: 'Nabayaran ang isang take at may oras pa para sa ensayo.', effect: { cash: 550, energy: -4 } },
    ],
  },
  {
    id: 'two-mics', title: 'Dalawang mic, isang stand', weight: 4, subject: 'mc',
    trigger: { roster: { min: 2, max: 30 } },
    speech: 'Gustong mag-practice ng palitan ng verse si {mc} at isa pang kasama sa roster.',
    choices: [
      { label: 'Mag-sparring na walang script', response: 'Mas mabilis nang nakakasalo si {mc} ng setup ng kasama.', effect: { stats: { freestyle: 2, presence: 1 }, energy: -11 } },
      { label: 'Magsulat ng salitang sabay puntahan', response: 'Hindi na nagkakabanggaan sa huling pantig.', effect: { stats: { bars: 1, flow: 1 }, mood: 'confident' } },
    ],
  },
  {
    id: 'local-column', title: 'Feature sa barangay paper', weight: 3, subject: 'label',
    speech: 'Kulang ng isang column ang community paper. May space para sa kuwento ng label.',
    choices: [
      { label: 'Ipadala ang kuwento ng studio', response: 'May mga mambabasang nagtanong kung kailan ang open mic.', effect: { fame: 4 } },
      { label: 'I-announce ang libreng cypher', response: 'May dumating na sponsor para sa tubig ng mga performer.', effect: { cash: 450, fame: 2 } },
    ],
  },
  {
    id: 'new-shoes', title: 'May suki sa sneaker stall', weight: 3, subject: 'label',
    trigger: { fame: { min: 25, max: 199 } },
    speech: 'May nagtabing Retro High-Tops para sa label. Pwedeng buksan ang supplier listing kung ipo-promote ang stall.',
    choices: [
      { label: 'I-feature ang sneaker stall', response: 'Nasa Gear Shop na ang High-Tops listing.', effect: { unlockGear: 'gear-kicks', cash: 300 } },
      { label: 'Ibigay ang promo slot sa open mic', response: 'Nadagdagan ang audience sa susunod na gabi.', effect: { fame: 3 } },
    ],
  },
  {
    id: 'chain-consignor', title: 'Rosaryo sa consignment', weight: 3, subject: 'label',
    trigger: { fame: { min: 8, max: 59 } },
    speech: 'May gumagawang pilak sa palengke. Pwedeng mag-stock ng Silver Rosary Chain para sa mga MC.',
    choices: [
      { label: 'Buksan ang supplier listing', response: 'Pwede nang bilhin ang chain sa Gear Shop.', effect: { unlockGear: 'gear-chain' } },
      { label: 'Mag-post ng artist profile', response: 'Mas nakilala ang gumagawa ng chain at ang label.', effect: { fame: 4 } },
    ],
  },
  {
    id: 'hothead-rehearsal', title: 'Mainit ang rehearsal', weight: 4, subject: 'mc',
    trigger: { traits: ['hothead'] },
    speech: 'Pinatigil ni {mc} ang beat sa gitna ng ensayo. Gusto niyang ulitin mula sa simula.',
    choices: [
      { label: 'Pag-usapan ang cue bago umulit', response: 'Nakuha ang timing nang walang sigawan.', effect: { loseTrait: 'hothead', mood: 'steady' } },
      { label: 'I-channel ang init sa delivery', response: 'Tumalim ang bagsak ng linya, kahit nakakapagod.', effect: { stats: { delivery: 2 }, energy: -12 } },
    ],
  },
  {
    id: 'practice-heckler', title: 'May heckler sa practice', weight: 3, subject: 'mc',
    trigger: { moods: ['confident', 'fired_up'], personalities: ['cocky', 'moody'] },
    speech: 'May sumisigaw mula sa pinto tuwing papasok si {mc}. Gustong gamitin ng crew bilang drill.',
    choices: [
      { label: 'Gawing rebuttal exercise', response: 'Nabitawan ang sagot bago pa matapos ang sigaw.', effect: { stats: { freestyle: 2 }, gainTrait: 'ice_veins', energy: -8 } },
      { label: 'Ibalik ang focus sa written set', response: 'Tahimik ang room at malinis ang huling take.', effect: { stats: { bars: 1 }, energy: 8 } },
    ],
  },
  {
    id: 'bookstore-recital', title: 'Open mic sa bookstore', weight: 4, subject: 'mc',
    speech: 'Sa tabi ng mga lumang textbook ang mic stand. Pwede raw mag-test ng bagong material si {mc}.',
    choices: [
      { label: 'Magbasa ng verse na walang beat', response: 'Rinig pati ang double meaning sa mahihinang linya.', effect: { stats: { bars: 2 }, clout: 2 } },
      { label: 'Mag-improv mula sa mga pamagat', response: 'May bagong four-bar combo tungkol sa algebra.', effect: { stats: { freestyle: 2 }, energy: -6 } },
    ],
  },
  {
    id: 'heatwave', title: 'Mainit pati ang mic stand', weight: 4, subject: 'mc',
    trigger: { months: [3, 4, 5] },
    speech: 'Dalawang electric fan ang nakatapat sa booth. Hindi pa rin makakahinga nang maayos si {mc}.',
    choices: [
      { label: 'Magpalamig bago ang session', response: 'Bumalik ang lakas sa paglipat ng ensayo sa gabi.', effect: { energy: 20, mood: 'steady' } },
      { label: 'Mag-cut ng isang verse lang', response: 'Isang malinis na take bago tinapos ang rehearsal.', effect: { stats: { stamina: 1 }, energy: -9 } },
    ],
  },
  {
    id: 'train-delay', title: 'Naipit sa sakayan', weight: 4, subject: 'mc',
    speech: 'Na-delay ang tren at may labinlimang minuto pa si {mc} sa platform.',
    choices: [
      { label: 'Mag-record ng voice notes', response: 'Ang tunog ng tren ang naging cue ng bagong flow.', effect: { stats: { flow: 1, bars: 1 }, energy: -4 } },
      { label: 'Umupo muna at magpahinga', response: 'Dumating sa studio na handa pa rin para sa session.', effect: { energy: 12 } },
    ],
  },
  {
    id: 'sneak-preview', title: 'Teaser na walang spoiler', weight: 3, subject: 'mc',
    trigger: { fame: { min: 35, max: 10000 } },
    speech: 'Nag-aabang ang audience ng bagong verse ni {mc}. May limang segundo lang sa teaser.',
    choices: [
      { label: 'Ilabas ang opener', response: 'Na-hook ang madla at nanatiling sikreto ang closer.', effect: { clout: 6, fame: 2 } },
      { label: 'Ipakita ang proseso sa studio', response: 'May tanong ang fans tungkol sa cadence at mic technique.', effect: { stats: { delivery: 1 }, fame: 3 } },
    ],
  },
  {
    id: 'court-broom', title: 'Walis bago ang battle', weight: 4, subject: 'mc',
    trigger: { personalities: ['humble', 'veteran'] },
    speech: 'May kalat pa sa court. Naunang dumating si {mc} at may walis sa may stage.',
    choices: [
      { label: 'Tulungan ang court crew', response: 'Tinawag ng organizers si {mc} para sa unang mic check.', effect: { fame: 3, mood: 'confident' } },
      { label: 'Ilibre ng meryenda ang volunteers', response: 'Nakapagpahinga ang crew bago magbukas ang gate.', effect: { cash: -250, fame: 5 } },
    ],
  },
  {
    id: 'split-poster', title: 'Magkatabi sa lumang poster', weight: 3, subject: 'rivalry',
    speech: 'Isinama uli sa poster ang mukha nina {mc} at {rival}. Nagtatanong na agad ang crowd kung kailan ang laban.',
    choices: [
      { label: 'Palakasin ang rematch buzz', response: 'Nag-repost ang dalawang fanbase at uminit ang matchup.', effect: { heat: 22, fame: 2 } },
      { label: 'I-credit ang parehong performer', response: 'Magandang alaala muna ang napag-usapan sa comments.', effect: { heat: -10, clout: 3 } },
    ],
  },
  {
    id: 'tita-catering', title: 'May extra na pancit', weight: 5, subject: 'mc',
    speech: 'May dalang tray ang tita ng beatmaker. Gustong tumigil sandali ni {mc} para kumain.',
    choices: [
      { label: 'Sabay-sabay na meal break', response: 'Mas magaan na ang loob ni {mc} sa balik sa booth.', effect: { energy: 18, mood: 'confident' } },
      { label: 'Ipamigay sa open-mic queue', response: 'Naalala ng mga nakapila kung sino ang nag-abot ng plato.', effect: { fame: 2, clout: 2 } },
    ],
  },
  {
    id: 'one-take', title: 'One-take challenge', weight: 3, subject: 'mc',
    trigger: { moods: ['confident', 'fired_up'] },
    speech: 'Isang take lang ang kasya sa memory card. Game si {mc} sa buong verse.',
    choices: [
      { label: 'I-record ang mahabang verse', response: 'Umabot ang hininga hanggang sa huling punchline.', effect: { stats: { stamina: 2 }, gainTrait: 'iron_lungs', energy: -15 } },
      { label: 'I-compress sa apat na linya', response: 'Mas maiksi ang verse at mas dikit-dikit ang punchlines.', effect: { stats: { bars: 2 }, clout: 2 } },
    ],
  },
  {
    id: 'tape-trade', title: 'Palitan ng lumang tapes', weight: 4, subject: 'mc',
    speech: 'May nagdala ng lumang demo tape sa studio. Sumagot si {mc} gamit ang isang hindi pa nailalabas na verse.',
    choices: [
      { label: 'Magpalitan ng tapes', response: 'May bagong style na pwedeng pag-aralan sa pag-uwi.', effect: { stats: { flow: 1, presence: 1 } } },
      { label: 'Mag-live listening session', response: 'Napansin ng audience ang pagbabago ng tunog mula noon.', effect: { clout: 4, fame: 1 } },
    ],
  },
  {
    id: 'roof-repair', title: 'May tulo sa control room', weight: 4, subject: 'label',
    speech: 'Isang timba lang ang humaharang sa patak sa tabi ng mesa. May available na karpintero bukas.',
    choices: [
      { label: 'Bayaran ang repair', response: 'Natuloy ang session sa tuyong control room.', effect: { cash: -750, fame: 3 } },
      { label: 'I-relocate ang gear ngayong linggo', response: 'Naigapang ang recording sa kabilang silid.', effect: {} },
    ],
  },
  {
    id: 'tight-budget-flyers', title: 'Mura ang huling batch ng flyers', weight: 4, subject: 'label',
    speech: 'May natirang cream na papel sa print shop. Pwede pang humabol bago magsara.',
    choices: [
      { label: 'Mag-print para sa buong barangay', response: 'Maraming nakakuha ng petsa ng susunod na cypher.', effect: { cash: -350, fame: 4 } },
      { label: 'I-share ang digital flyer', response: 'Nakakuha pa rin ng bagong audience sa group chat.', effect: { fame: 1 } },
    ],
  },
];
