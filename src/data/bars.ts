import type { BarLanguage, BarLine, BattleTactic, PopupLine } from '@/types/game';

type VerseLanguage = Exclude<BarLanguage, 'ilonggo'>;
type VerseTiers = readonly [opener: string, setup: string, alternateSetup: string, closer: string, alternateCloser: string];

const VERSES = {
  wordplay_scheme: {
    tagalog: [
      'May tupi bawat pahina, may lihim bawat sulok.',
      'Bawat tuldok may bigat, bawat kuwit may hintay.',
      'Sa {hometown} ako natutong bumasa pati sa pagitan ng salita.',
      'Akala mo bitin ang pangungusap. Pagdating sa dulo, ikaw pala ang kinaltas.',
      '{opponent}, sabi mo panakip-butas lang ang tugma. Binutasan ko ang taludtod para makita nilang hungkag ka.',
    ],
    bisaya: [
      'Ablihi ang papel, naa pay suwat sa pikas.',
      'Sa {hometown} pa lang, kabalo ko mobasa bisan walay suga.',
      'Imong linya murag resibo, taas kaayo pero gamay rag sulod.',
      '{opponent}, imong tudlo naa sa pahina. Akong dila naa na sa sunod nga kapitulo.',
      'Abi nimo sayop ang tuldok. Puno na diay ang papel sa imong mga palusot.',
    ],
    english: [
      'I fold the page where the rhyme changes direction.',
      'The margin has more subtext than your whole manuscript.',
      'Back in {hometown}, even the street signs taught me double meanings.',
      '{opponent}, you wrote an escape clause. I gave the clause a rhyme and took away the exit.',
      'You came to underline your name. I made it the footnote that explains the loss.',
    ],
    taglish: [
      'Bukas ang notebook, sarado na ang argument.',
      '{stat} sa pen game, pero sa margins pa lang may second meaning na.',
      '{opponent}, nag-print ka ng thesis, puro blanko ang bibliography.',
      'Sabi mo may plot twist. Tama, ikaw ang evidence na pinalitan ng editor.',
      'Naka-bold ang claim mo, naka-small print ang proof. Pinabasa ko sa crowd parehong font size.',
    ],
  },
  personals: {
    tagalog: [
      '{opponent}, dala ko pati ang lumang tala ng laban mo.',
      'Binalikan ko ang huli mong bidyo. Pareho pa rin ang pambungad.',
      'Binalot mo sa bagong kuwento ang dati mong palusot.',
      'Sinabi mong puno ang bahay nung ikaw ang bida. Pati ang palakpak, hiniram mo sa kasunod.',
      'Sa {hometown} may karatulang nakaturo sa entablado. Tatlong taon ka nang tinuturuan, paikot ka pa rin.',
    ],
    bisaya: [
      '{opponent}, nakakita kos karaan nimong duwa.',
      'Mao gihapon imong sugod, lahi lang ang sinina.',
      'Sa {hometown} pa lang, nailhan na nako ning estoryaha.',
      'Miingon ka nga imo ang gabii. Ngano ang imong higala ra man ang nipalakpak?',
      'Gipangutana tika unsay bag-o. Imo rang gibalhin ang petsa sa daang poster.',
    ],
    english: [
      '{opponent}, I watched the set you took off your page.',
      'You kept the same opener and called it a new chapter.',
      'I checked the dates on those wins you keep counting.',
      'You had the poster say sold out. I found your cousin handing tickets back to the printer.',
      'You claim the whole block knows your name. They know it from the petition to turn down your rehearsal.',
    ],
    taglish: [
      'Pare, naka-bookmark pa sa akin ang deleted mong set.',
      'Tatlong battle na ’yang angle mo, may loyalty card na.',
      'May bagong trailer ang comeback mo. Same pa rin ’yung footage.',
      'Sabi mo sold out ang show. I checked the seating plan, ikaw lang ang nag-reserve ng sarili mong row.',
      '{opponent}, pinost mo ang highlights at tinago ang score. Nag-like ang kalaban, siya pala ang editor.',
    ],
  },
  comedy_angle: {
    tagalog: [
      'May sariling upuan ang yabang mo, bitbit mo pa rin.',
      '{opponent}, ’yung tikas mo pang-kuha ng litrato sa barangay hall.',
      'May dalang sipol ang linya mo, siya rin ang tumatawag ng oras.',
      'Bumili ka ng gintong kuwintas para lumakas ang dating. Ngayon pati sanglaan, naghihintay ng punchline.',
      'Tinanong ko kung anong gusto mong ulam. Sabi mo palakpak. Kaya pala kanina ka pa ngumunguya ng hangin.',
    ],
    bisaya: [
      'Ayaw pagdali, {opponent}, wa pay nagkatawa.',
      'Imong porma murag barko sa planggana, dako kaayo para sa gamayng tubig.',
      'Sa {hometown}, bisan ang manok kabalo kanus-a mosulod.',
      'Miingon ka nga puno ang balay. Tinuod, napuno sa imong mga sapatos sa gawas.',
      'Nagpraktis ka atubangan sa samin. Pagkahuman, ang samin nangayo og plete pauli.',
    ],
    english: [
      'You took a mic check personally, {opponent}.',
      'That jacket has more pockets than your verse has ideas.',
      'You rehearse your ad-libs like they pay overtime.',
      'Your entrance needed fog. Even the smoke machine wanted plausible deniability.',
      'Your hype man asked for a raise. He said clapping for two people should count as a second job.',
    ],
    taglish: [
      'Bro, mic check pa lang may victory pose na.',
      '{stat} daw ang rating mo. Akala ko score sa videoke, volume pala.',
      'Pa-trending ka sa group chat. Tatlo lang kayo roon, admin pa si Mama.',
      'Ang dami mong merch, pare. Pati yung free tote bag nag-request ng talent fee.',
      'Nagpa-reserve ka ng front row para sa fans. Perfect attendance ang dalawang monobloc.',
    ],
  },
  speed_flow: {
    tagalog: [
      'Salitan ang apak, sabay ang tibok.',
      'Salita, silakbo, saglit na hinto, saka salpok.',
      'Siksik ang pantig, hindi nawawala ang tunog.',
      '{opponent}, habang nagbibilang ka pa ng hakbang, nasa tawiran na ang buong pangungusap.',
      'Tatlong liko ng dila, sabay balik sa kumpas. Pati hingang nakalaan sa iyo, naisama ko sa tugma.',
    ],
    bisaya: [
      'Paspas ang pulong, tukma ang pitik.',
      'Dagan ang dila, dili madagma sa timpla.',
      'Kada hunong sa tambol, masulod pa nako ang usa ka silaba.',
      '{opponent}, nag-ihap pa ka sa unang pitik. Nakauli na ang akong rhyme sa {hometown}.',
      'Imong linya naglakaw, akong linya nagdagan. Sa paghunong sa tambol, ako pay una sa hunong.',
    ],
    english: [
      'Clip the consonant, carry the vowel.',
      'I thread a triplet through a snare and leave space to breathe.',
      '{stat} on the flow chart, and every syllable still clocks in.',
      '{opponent}, you ran through the beat. I took the corners and met it at the finish line.',
      'I put three speeds in a single bar. The one you called a stumble was me letting the snare catch up.',
    ],
    taglish: [
      'Isang inhale, apat na liko, balik sa pocket.',
      'Check mo ang cadence, may preno kahit mabilis.',
      'Sa {hometown} rehearsal pa lang, double time na ang warmup.',
      '{opponent}, sinagad mo ang tempo. Pumasok ako sa gitna ng click, may space pa para sa echo mo.',
      'Pinalakpakan mo ang pause, akala mo tapos. Pickup lang ’yon, sumunod ang verse na parang tren.',
    ],
  },
  rebuttal_counter: {
    tagalog: [
      'Narinig ko ang sinabi mo. Heto ang sagot.',
      '{opponent}, kumapit ka sa palusot, hinawakan ko ang dulo.',
      'Hindi ko pinalitan ang sinabi mo. Dinagdagan ko ng patunay.',
      'Hiniram ko ang huling salita mo. Ibinalik ko kasama ang tunay nitong kahulugan.',
      'Nagtanong ka kung sino ang mahina. Tama ang tanong mo, maling tao ang tinuro mo.',
    ],
    bisaya: [
      'Nakadungog ko sa imong sulti, {opponent}.',
      'Wa nako giusab imong pulong, gidugang ra nako ang kulang.',
      'Salamat sa imong linya, sayon ra kaayo tubagon.',
      'Abi nimo ako ang maulaw. Balika imong gisulti, imong kaugalingon diay ang imong gihulagway.',
      'Gihatag nimo ang pangutana ug ang tubag. Ako ra ang nipakita nga pareho silang batok nimo.',
    ],
    english: [
      'Hold that thought, {opponent}. I caught the last word.',
      'I left your line intact and changed who it pointed at.',
      'Your punch took the long way round. I caught it on the return.',
      'You called my delivery late. You set up my best line, and I delivered it before you could leave.',
      'You spent a verse building your case. All I did was play back your witness contradicting you.',
    ],
    taglish: [
      'Kopya ’yung last word, may kasunod akong sagot.',
      'Nice setup, {opponent}. Ako na sa punchline.',
      'Naka-ready ang excuse mo, pero live ang timestamp.',
      'Ni-replay ko ’yung insulto mo. First take, tungkol sa akin. Second listen, ikaw pala ang subject.',
      'Cinall-out mo ang stats kong {stat}. Salamat sa intro, may rebuttal na rin akong kasama sa demo.',
    ],
  },
  haymaker: {
    tagalog: [
      'Hayaan mong humupa ang ingay. May huling linya pa.',
      'Nakatayo pa rin ako sa gitna, kahit paubos na ang ilaw.',
      '{opponent}, tatlong ikot kitang hinintay dito sa dulo.',
      'May huling pahina ang gabing ito. Inilaan ko ang buong puwang sa katahimikan mo.',
      'Isang kalabit lang sa mikropono. Pati ang nakapilang sa labas, alam na kung sino ang uuwi.',
    ],
    bisaya: [
      'Paminaw sa kataposang pulong, {opponent}.',
      'Gikan kos {hometown}, gidala nako ang tingog sa among dalan.',
      'Ayaw ibutang ang mic, naa pa koy usa.',
      'Naghulat ka nga mapalong ang suga. Karon tanan kabalo kinsay nabilin sa entablado.',
      'Usa ra ka linya akong gibilin. Sa gawas pa sa pultahan, gisubli na nila.',
    ],
    english: [
      'Leave the mic on for the last line.',
      '{opponent}, you emptied your notebook. I saved one page.',
      'I brought {hometown} in with me. Listen for it when I close.',
      'You waited for the room to go quiet so you could land. I made it go quiet after I landed.',
      'You asked who would remember this set. Hear the crowd finish my last word and count the hands.',
    ],
    taglish: [
      'Hold ang beat, may final line pa.',
      'Naka-close na ang notebook, pero alam ko pa rin ang huli.',
      '{stat} ang delivery, pero sa dulo kayo na ang magsasabi.',
      'Sabi mo ikaw ang headline. Sinundan ng crowd ang huling linya ko hanggang sa labas ng venue.',
      '{opponent}, inubos mo ang overtime sa intro. Pinatay ko ang beat para marinig mo ang ending.',
    ],
  },
  tag_team_haymaker: {
    tagalog: [
      'Ako ang magbubukas, kasama ko ang tatapos.',
      '{opponent}, dalawang tinig ang hahabol sa iisang yabang.',
      'Ako ang humawak sa unang tugma. Nasa kasama ko ang kasunod.',
      'Isang palakpak para sa bitaw, isa para sa salo. Akala mo may pagitan, wala ka palang masisingitan.',
      'Nakita mo ang unang anino. Nung dumating ang pangalawa, tapos na ang bilang.',
    ],
    bisaya: [
      'Ako ang mosugod, akong kauban ang motapos.',
      'Duha mi, {opponent}, pero usa ra ang among ihap.',
      'Gikan sa {hometown} ang unang bar, sakpon sa akong kauban ang sunod.',
      'Abi nimo nahuma na ang linya. Gipasa ra diay nako ang tumoy sa akong kauban.',
      'Una ang tingog nako, sunod iyang tingog. Sa usa ka pitik, nahuman ang duha ka bar.',
    ],
    english: [
      'I call the count and my partner makes it land.',
      'Watch the pass, {opponent}. The mic never goes quiet.',
      'I take the setup from {hometown}. My partner takes it home.',
      'You braced for two punches. We used both hands to land the same one.',
      'You left a gap between my setup and the finish. My partner put your whole rebuttal in it.',
    ],
    taglish: [
      'Ako ang setup, nasa kanya ang finisher.',
      'Ready ang handoff, {opponent}. Abangan mo yung second voice.',
      'Hindi nauubos ang breath sa pass. Dinig pa rin ang count.',
      'Hinintay mong bumitaw ako. Pinasok ng kapareha ko ang punch bago pa tumawid ang mic.',
      'Nag-split ka ng defense, isa sa amin bawat side. We passed the line through the middle.',
    ],
  },
  relay_scheme: {
    tagalog: [
      'Iabot mo ang tugma, may kasunod ako.',
      'Iisang kuwento, salitan ang pagbasa.',
      '{opponent}, sa bawat salin ng tinig, lumilinaw ang punto.',
      'Iniwan niyang bitin ang tanong para ako ang magdugtong. Tuloy ang linya, ikaw ang naputol.',
      'Sabi mo dalawang magkahiwalay na tula. Binasa namin ang huling salita nang sabay, biglang nagkabuhol ang lahat.',
    ],
    bisaya: [
      'Ipasa ang mic, naa koy sumpay.',
      'Lahi mig tingog, pareho ang tugma.',
      'Gikan sa {hometown} ang sinugdanan, among gidala dinhi ang sumpay.',
      'Gibilin sa akong kauban ang katunga sa linya. Gikumpleto nako, wala makabantay ang tambol.',
      '{opponent}, abi nimo lahi nga estorya ang ikaduha. Usa ra diay, nasayop lang ka sa pagbasa.',
    ],
    english: [
      'Keep the rhyme open. I know the next word.',
      'I finish the sentence my partner started in {hometown}.',
      'Follow the thread, {opponent}. The voices trade, the scheme stays put.',
      'You heard two drafts. We stitched them at the rhyme and read them back like one final copy.',
      'My partner left a loose end. I tied it to your opening line, and the whole setup pulled tight.',
    ],
    taglish: [
      'Same scheme, bagong boses sa next bar.',
      'May comma sa pass. Ako ang maglalagay ng period.',
      'Check mo ang pattern, {opponent}. Yung rhyme nasa dalawang bibig.',
      'Iniwan niya ang keyword sa dulo. Binaliktad ko yung meaning, kaya kumpleto kahit nagpalit ng mic.',
      'Akala mo magkahiwalay ang verse. Sinalo ko ang huli niyang syllable, kasya pala ang pangalan mo sa rhyme.',
    ],
  },
} satisfies Record<BattleTactic, Record<VerseLanguage, VerseTiers>>;

const POWERS = [1, 2, 2, 3, 3] as const;
const expandedBars = Object.entries(VERSES).flatMap(([tactic, languages]) =>
  (Object.keys(languages) as VerseLanguage[]).flatMap((language) =>
    languages[language].map((text, index): BarLine => ({
      id: `bar-${tactic}-${language}-${index + 1}`,
      tactic: tactic as BattleTactic,
      power: POWERS[index]!,
      language,
      text,
      hasPlaceholders: text.includes('{'),
    })),
  ),
);

export const RIVAL_CALLBACK_BARS = {
  callout: [
    '{opponent}, doon ka malakas sa comment thread. Dito buong crowd ang makakabasa ng sagot.',
    'Umabot sa {hometown} ang tawag mo, {opponent}. Heto na ang sagot, may mikropono na.',
  ],
  defend: [
    'Nasa bulsa ko pa ang scorecard, {opponent}. Iniwan ko ang likod na blangko para sa gabing ito.',
    'Sinulat ko ang petsa sa huling scorecard. Nilagyan ko ng puwang sa ibaba para sa rematch.',
  ],
  avenge: [
    '{opponent}, dala mo pa ba ang lumang scorecard? Itabi mo muna, may bagong susulatan ang hurado.',
    'Napanood ko uli ang huling laban. Dito mismo nagtatapos ang pag-rewind, {opponent}.',
  ],
} as const;

export const TIEBREAKER_BARS = [
  'Ubos na ang tatlong pahina. Sa likod tayo magsulat, {opponent}.',
  'We split the room in three rounds. I only need this one to bring it back together.',
  'Usa pa ka round, {opponent}. Karon na nato tapuson ang estorya.',
  'One more round, walang extra draft. Dinig hanggang {hometown} ang huling sagot.',
] as const;

/**
 * Original battle-bar library (Taglish / Tagalog / English / Bisaya).
 * Placeholders: {opp} opponent stage name, {self} own stage name,
 * {hometown} own hometown, {oppHometown} opponent hometown.
 * Kept PG-13 on purpose: savage, not explicit.
 */
export const BAR_LINES: BarLine[] = [
  ...expandedBars,
  /* ---------------- wordplay_scheme ---------------- */
  { id: 'bar-wp-01', tactic: 'wordplay_scheme', power: 2, language: 'taglish', text: 'Ang pen ko’y kidlat — pag tumama, may kulog sa likod ng palakpak.' },
  { id: 'bar-wp-02', tactic: 'wordplay_scheme', power: 2, language: 'taglish', text: 'Sabi mo “rhyme scheme”? Pare, scheme lang ’yan — walang rhyme, puro pyramid.' },
  { id: 'bar-wp-03', tactic: 'wordplay_scheme', power: 3, language: 'taglish', text: 'Multis ko’y parang jeep sa EDSA: siksik, sunod-sunod, at walang preno.', archetype: 'lyricist' },
  { id: 'bar-wp-04', tactic: 'wordplay_scheme', power: 1, language: 'english', text: 'I write in ink, you write in pencil — even your bars come with an eraser.' },
  { id: 'bar-wp-05', tactic: 'wordplay_scheme', power: 3, language: 'taglish', text: 'Ako ang “dictionary,” ikaw ang “dictator” — parehong “dict,” pero ikaw ang pinatalsik.', archetype: 'technical' },
  { id: 'bar-wp-06', tactic: 'wordplay_scheme', power: 2, language: 'tagalog', text: 'Tula ko’y bahay-kubo: maliit sa labas, pero lahat ng gulay nandito — ikaw, sitaw.' },
  { id: 'bar-wp-07', tactic: 'wordplay_scheme', power: 2, language: 'bisaya', text: 'Ang akong bars kay lechon sa Sugbo — crispy sa gawas, init sa sulod.' },
  { id: 'bar-wp-08', tactic: 'wordplay_scheme', power: 3, language: 'taglish', text: 'Sa bawat bara, may bar-ikada — ikaw, bar-ado sa sariling linya.', hasPlaceholders: false },

  /* ---------------- personals ---------------- */
  { id: 'bar-pe-01', tactic: 'personals', power: 2, language: 'taglish', text: '{opp}, sabi mo hari ka ng {oppHometown}? Pati tricycle doon, hindi ka kilala.', hasPlaceholders: true },
  { id: 'bar-pe-02', tactic: 'personals', power: 3, language: 'taglish', text: 'May resibo ako: tatlong taon kang “nag-iipon pang-studio.” Ipon mo nasa Shopee cart pa rin.' },
  { id: 'bar-pe-03', tactic: 'personals', power: 2, language: 'taglish', text: 'Nanood ako ng lumang battle mo — pati comments section, nag-time out.' },
  { id: 'bar-pe-04', tactic: 'personals', power: 1, language: 'tagalog', text: 'Kilala ka ng buong barangay — bilang may utang sa sari-sari store.' },
  { id: 'bar-pe-05', tactic: 'personals', power: 3, language: 'taglish', text: '{opp}, ang “comeback” mo parang signal sa probinsya: laging “loading,” hindi dumarating.', hasPlaceholders: true, archetype: 'aggro' },
  { id: 'bar-pe-06', tactic: 'personals', power: 2, language: 'english', text: 'Your mentor quit rap the day he heard your demo — that’s not a rumor, that’s a retirement.' },
  { id: 'bar-pe-07', tactic: 'personals', power: 2, language: 'taglish', text: 'Pinalitan mo pangalan mo ng tatlong beses — kahit ikaw, ayaw maging ikaw.' },

  /* ---------------- comedy_angle ---------------- */
  { id: 'bar-co-01', tactic: 'comedy_angle', power: 2, language: 'taglish', text: 'Tingnan niyo porma niya — parang ukay na nag-ukay sa sarili niya.', archetype: 'comedy' },
  { id: 'bar-co-02', tactic: 'comedy_angle', power: 3, language: 'taglish', text: 'Si {opp} parang Wi-Fi sa handaan: lahat naghahanap, pero walang kumokonek.', hasPlaceholders: true, archetype: 'comedy' },
  { id: 'bar-co-03', tactic: 'comedy_angle', power: 2, language: 'tagalog', text: 'Ang tapang mo sa chat, pero sa personal, nagpapaalam ka pa kay nanay.' },
  { id: 'bar-co-04', tactic: 'comedy_angle', power: 1, language: 'taglish', text: 'Pang-videoke ’yang flow mo — may score sa dulo, pero puro 68.' },
  { id: 'bar-co-05', tactic: 'comedy_angle', power: 3, language: 'taglish', text: 'Kung bars mo ulam, pare, toyo’t kanin — tapos kulang pa sa toyo.' },
  { id: 'bar-co-06', tactic: 'comedy_angle', power: 2, language: 'bisaya', text: 'Murag ka’g jeep nga walay pasahero — saba kaayo, wala’y sulod.' },
  { id: 'bar-co-07', tactic: 'comedy_angle', power: 2, language: 'english', text: 'Bro dressed like a group project nobody wanted to finish.' },

  /* ---------------- speed_flow ---------------- */
  { id: 'bar-sf-01', tactic: 'speed_flow', power: 2, language: 'taglish', text: 'Bilis-bilis, walang preno, walang tigil, walang pigil — kidlat sa dila, kulog sa dibdib.', archetype: 'speed_flow' },
  { id: 'bar-sf-02', tactic: 'speed_flow', power: 3, language: 'taglish', text: 'Signal Number Four sa mic — bagyo ang cadence, baha ang verses, ikaw ang nalunod.', archetype: 'speed_flow' },
  { id: 'bar-sf-03', tactic: 'speed_flow', power: 1, language: 'english', text: 'Double-time, triple-rhyme, every syllable in line, every punch right on time.' },
  { id: 'bar-sf-04', tactic: 'speed_flow', power: 2, language: 'tagalog', text: 'Takbo, talon, tutok, tama — tatlumpung salita bago ka pa huminga.' },
  { id: 'bar-sf-05', tactic: 'speed_flow', power: 3, language: 'taglish', text: 'Hindi ako rapper, ako’y rapid fire — ’pag binilisan ko, pati beat, hingal.' },
  { id: 'bar-sf-06', tactic: 'speed_flow', power: 2, language: 'taglish', text: 'Flow ko’y MRT sa rush hour — puno, mabilis, at hindi ka makakasakay.' },

  /* ---------------- rebuttal_counter ---------------- */
  { id: 'bar-re-01', tactic: 'rebuttal_counter', power: 2, language: 'taglish', text: 'Sabi mo kanina, “bodybag” ako? Tingnan mo, ikaw ’yung naka-zipper sa sarili mong linya!', archetype: 'freestyle' },
  { id: 'bar-re-02', tactic: 'rebuttal_counter', power: 3, language: 'taglish', text: 'Salamat sa round two mo — sinulat mo, ako ang nag-edit, crowd ang nag-publish.' },
  { id: 'bar-re-03', tactic: 'rebuttal_counter', power: 2, language: 'english', text: 'You called me a rookie? Then why’d a rookie just make your whole round a rerun?' },
  { id: 'bar-re-04', tactic: 'rebuttal_counter', power: 1, language: 'tagalog', text: 'Ibabalik ko lang ’yung sinabi mo — mas maganda pala ’pag ako ang nagsabi.' },
  { id: 'bar-re-05', tactic: 'rebuttal_counter', power: 3, language: 'taglish', text: 'Yung punchline mo, inabot ko lang — parang jeep, binalik ko sa’yo, may sukli pa.', archetype: 'freestyle' },
  { id: 'bar-re-06', tactic: 'rebuttal_counter', power: 2, language: 'taglish', text: 'Live ’to, hindi rehearsed — kaya ’yung sinulat mo ng isang buwan, sinagot ko ng isang segundo.' },

  /* ---------------- haymaker ---------------- */
  { id: 'bar-hm-01', tactic: 'haymaker', power: 3, language: 'taglish', text: 'Ito na ang dulo, wag ka nang umasa — {self} ang tatapos, ikaw ang ililibing sa bara!', hasPlaceholders: true, archetype: 'aggro' },
  { id: 'bar-hm-02', tactic: 'haymaker', power: 2, language: 'tagalog', text: 'Isang suntok, isang linya, isang patay na karera.' },
  { id: 'bar-hm-03', tactic: 'haymaker', power: 3, language: 'taglish', text: 'Hindi ’to round three — ’to na ’yung lamay mo, may kape’t biskwit pa sa dulo!', archetype: 'aggro' },
  { id: 'bar-hm-04', tactic: 'haymaker', power: 1, language: 'english', text: 'Lights out, mic down, crowd loud — that’s the sound of your career leaving the building.' },
  { id: 'bar-hm-05', tactic: 'haymaker', power: 2, language: 'taglish', text: 'Galing pa ’kong {hometown} — doon, ’pag nag-angas ka, may resbak.', hasPlaceholders: true },
  { id: 'bar-hm-06', tactic: 'haymaker', power: 3, language: 'bisaya', text: 'Hulat lang — kini ang katapusan nimo, igo gyud sa dughan!' },
];

/** Host / crowd / verdict overlay popups. */
export const POPUP_LINES: PopupLine[] = [
  { id: 'pop-start-1', kind: 'hype_call', trigger: 'battle_start', text: 'Mga kasama!' },
  { id: 'pop-start-2', kind: 'hype_call', trigger: 'battle_start', text: 'Ingay para sa dalawang ’to!' },
  { id: 'pop-round-1', kind: 'hype_call', trigger: 'round_start', text: 'Round one — simulan na!' },
  { id: 'pop-round-2', kind: 'hype_call', trigger: 'round_start', text: 'Balik sa laban!' },
  { id: 'pop-round-3', kind: 'hype_call', trigger: 'round_start', text: 'Huling round! Ibuhos na!' },
  { id: 'pop-time-1', kind: 'hype_call', trigger: 'time_call', text: 'Time!' },
  { id: 'pop-time-2', kind: 'hype_call', trigger: 'time_call', text: 'Oras na, pare!' },
  { id: 'pop-punch-1', kind: 'crowd_reaction', trigger: 'big_punchline', text: 'OHHHHH!' },
  { id: 'pop-punch-2', kind: 'crowd_reaction', trigger: 'big_punchline', text: 'Patay!' },
  { id: 'pop-punch-3', kind: 'crowd_reaction', trigger: 'big_punchline', text: 'Rewind! Rewind!' },
  { id: 'pop-punch-4', kind: 'crowd_reaction', trigger: 'big_punchline', text: 'Grabe ’yon!' },
  { id: 'pop-rebut-1', kind: 'crowd_reaction', trigger: 'rebuttal', text: 'REBUTTAL!' },
  { id: 'pop-rebut-2', kind: 'crowd_reaction', trigger: 'rebuttal', text: 'Binalik sa kanya!' },
  { id: 'pop-choke-1', kind: 'choke', trigger: 'choke', text: '…Teka, teka…' },
  { id: 'pop-choke-2', kind: 'choke', trigger: 'choke', text: 'Nablangko!' },
  { id: 'pop-choke-3', kind: 'choke', trigger: 'choke', text: 'Choke!' },
  { id: 'pop-pop-1', kind: 'crowd_reaction', trigger: 'crowd_pop', text: 'Ingay!' },
  { id: 'pop-pop-2', kind: 'crowd_reaction', trigger: 'crowd_pop', text: 'Sheesh!' },
  { id: 'pop-boo-1', kind: 'crowd_reaction', trigger: 'crowd_boo', text: 'Booooo!' },
  { id: 'pop-boo-2', kind: 'crowd_reaction', trigger: 'crowd_boo', text: 'Sablay!' },
  { id: 'pop-end-1', kind: 'hype_call', trigger: 'round_end', text: 'Palakpakan natin!' },
  { id: 'pop-split-1', kind: 'verdict', trigger: 'verdict_split', text: '2-1! Dikit ang laban!' },
  { id: 'pop-split-2', kind: 'verdict', trigger: 'verdict_split', text: 'Split decision!' },
  { id: 'pop-ko-1', kind: 'verdict', trigger: 'verdict_unanimous', text: '3-0 Bodybag!' },
  { id: 'pop-ko-2', kind: 'verdict', trigger: 'verdict_unanimous', text: 'Unanimous! Walang duda!' },
];

/** Judge comments used in scorecards. `{winner}` placeholder allowed. */
export const JUDGE_COMMENTS: string[] = [
  'Mas malinis ang pen ni {winner}. Walang tapon na linya.',
  'Crowd control at delivery — {winner} ang may hawak ng gabi.',
  'Yung rebuttal sa round two, doon natapos ang laban.',
  'Dikit, pero mas consistent si {winner} sa tatlong rounds.',
  'May choke sa kabila, at sa level na ’to, mahal ang choke.',
  'Pinatawa ako, pinag-isip ako, pinatayo ako — {winner}.',
  'Malakas ang haymaker sa dulo; {winner}, walang duda.',
];

/** Video title templates for the viral economy. */
export const VIDEO_TITLE_TEMPLATES: string[] = [
  'LIPTAP — {a} vs {b}',
  '{a} vs {b} | {event}',
  '{a} vs {b} (BODYBAG?!) | {event}',
  '{event}: {a} vs {b} — FULL BATTLE',
];

/** Kairosoft-style popups for training/management (shown over sprites). */
export const STUDIO_SHOUTS = {
  great: ['GREAT!', 'Ayos!', 'Lodi!', 'Petmalu!'],
  levelUp: ['LEVEL UP!', 'Lumakas!'],
  tired: ['Pagod na…', 'Pahinga muna…'],
  combo: ['COMBO!', 'Ayun oh!'],
} as const;
