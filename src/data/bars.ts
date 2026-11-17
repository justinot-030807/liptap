import type { BarLine, PopupLine } from '@/types/game';

/**
 * Original battle-bar library (Taglish / Tagalog / English / Bisaya).
 * Placeholders: {opp} opponent stage name, {self} own stage name,
 * {hometown} own hometown, {oppHometown} opponent hometown.
 * Kept PG-13 on purpose: savage, not explicit.
 */
export const BAR_LINES: BarLine[] = [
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
