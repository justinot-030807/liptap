import smile from 'pixelarticons/svg/smile.svg?url';
import frown from 'pixelarticons/svg/frown.svg?url';
import angry from 'pixelarticons/svg/angry.svg?url';
import neutral from 'pixelarticons/svg/robot-face.svg?url';
import { MOOD_META } from '@/components/ui/gameLabels';
import { MOOD_IMPACT } from '@/engine/personality';
import type { MC, Mood, Personality } from '@/types/game';

const FACES: Record<Mood, string> = {
  fired_up: smile,
  confident: smile,
  steady: neutral,
  tired: frown,
  tilted: angry,
  slump: frown,
};

const THOUGHTS: Record<Personality, { up: string; steady: string; down: string }> = {
  humble: { up: 'Handa na ako. Para sa crew ’to.', steady: 'Isa pang take, baka mas luminaw.', down: 'Hinga muna. Babawi rin ako.' },
  cocky: { up: 'I-on mo na ang mic. Tapos na ’to.', steady: 'Sino ba ang susunod? Game ako.', down: 'Bad take lang ’yon. Gusto ko ng rematch.' },
  moody: { up: 'Sakto ang beat sa nasa isip ko.', steady: 'May linya pa akong hinahanap.', down: 'Pwede bang tahimik muna rito?' },
  hustler: { up: 'May oras pa para sa isa pang gig.', steady: 'Ilista natin ang susunod na raket.', down: 'Pahinga ngayon, kayod ulit bukas.' },
  veteran: { up: 'May bago pa palang maituturo ang mic.', steady: 'Unahin ang timing. Susunod ang yabang.', down: 'Magpahinga rin ang beterano.' },
};

const TONE: Record<Mood, string> = {
  fired_up: 'text-teal',
  confident: 'text-teal',
  steady: 'text-foreground',
  tired: 'text-muted-foreground',
  tilted: 'text-crimson',
  slump: 'text-crimson',
};

function signedValue(value: number): string {
  return value < 0 ? `−${-value}` : `+${value}`;
}

export function McMood({ mc, showImpact = false }: { mc: MC; showImpact?: boolean }) {
  const { mood, personality } = mc;
  const impact = MOOD_IMPACT[mood];
  const thought = THOUGHTS[personality][impact.training > 1 ? 'up' : impact.training < 1 ? 'down' : 'steady'];

  return (
    <div className="min-w-0">
      <span className={`flex flex-wrap items-center gap-x-1.5 font-game text-sm font-bold ${TONE[mood]}`}>
        <img src={FACES[mood]} alt="" className="size-4 shrink-0" />
        {MOOD_META[mood].label}
        <span className="capitalize text-muted-foreground">· {personality}</span>
      </span>
      <p className="text-xs leading-snug text-muted-foreground">“{thought}”</p>
      {showImpact && mood !== 'steady' && (
        <p className="mt-1.5 text-xs text-foreground">
          Training {signedValue(Math.round((impact.training - 1) * 100))}% · Choke risk {signedValue(impact.choke)} points
        </p>
      )}
    </div>
  );
}
