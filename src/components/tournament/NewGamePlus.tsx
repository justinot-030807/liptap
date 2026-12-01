import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button, Card, CardContent, Modal } from '@/components/ui';
import { ISABUHAY_ID } from '@/data/balance';
import { getSignedMcs, useGame } from '@/engine';
import { McPortrait, TrophySprite } from '@/sprites';
import type { GameState, MC } from '@/types/game';

export function NewGamePlus({ state }: { state: GameState }) {
  const [isOpen, setIsOpen] = useState(false);
  const belt = state.tournaments.trophies.findLast((trophy) => trophy.tournamentDefId === ISABUHAY_ID);
  if (!belt) return null;
  const roster = getSignedMcs(state);
  const first = roster.find((mc) => belt.mcIds.includes(mc.id)) ?? roster[0];

  return (
    <Card className="border-teal">
      <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <TrophySprite sprite="belt" scale={2} />
          <div>
            <h2 className="font-game text-xl leading-tight font-bold text-teal">New Game+ unlocked</h2>
            <p className="text-sm text-muted-foreground">
              {first ? 'Take one MC back to the barangay and face a tougher circuit.' : 'Sign an MC to take into your next career.'}
            </p>
          </div>
        </div>
        <Button variant="teal" disabled={!first} onClick={() => setIsOpen(true)}>
          Choose Legacy MC <ArrowRight aria-hidden="true" />
        </Button>
      </CardContent>
      {isOpen && first && (
        <LegacySelection
          key={state.meta.saveId}
          roster={roster}
          initialMc={first}
          onClose={() => setIsOpen(false)}
        />
      )}
    </Card>
  );
}

function LegacySelection({ roster, initialMc, onClose }: { roster: MC[]; initialMc: MC; onClose: () => void }) {
  const start = useGame((store) => store.actions.startNewGamePlus);
  const [mcId, setMcId] = useState(initialMc.id);
  const [error, setError] = useState('');
  const mc = roster.find((item) => item.id === mcId);

  return (
    <Modal
      open
      title="Start New Game+?"
      onClose={onClose}
      className="[&>div:first-child>button]:size-11"
      footer={(
        <>
          <Button variant="outline" onClick={onClose}>Keep Playing</Button>
          <Button disabled={!mc} onClick={() => {
            const result = start(mcId);
            if (result.ok) onClose();
            else setError(result.message);
          }}>Start New Game+</Button>
        </>
      )}
    >
      <div className="space-y-4">
        <p className="text-sm">
          Your legacy MC keeps their training and tactics. Your Hall of Fame, achievements, and settings carry forward.
          Cash, fame, gear, the studio, and the rest of the roster reset to a new career.
        </p>
        <div className="flex items-end gap-3">
          {mc && <div className="shrink-0"><McPortrait appearance={mc.appearance} /></div>}
          <label className="min-w-0 flex-1 font-game font-semibold">
            Legacy MC
            <select
              value={mcId}
              onChange={(event) => { setMcId(event.target.value); setError(''); }}
              className="mt-1 block min-h-11 w-full rounded-md border border-border bg-card px-3 text-base text-foreground"
            >
              {roster.map((item) => <option key={item.id} value={item.id}>{item.stageName} · Lv. {item.level}</option>)}
            </select>
          </label>
        </div>
        <p className="text-sm text-muted-foreground">This replaces the autosave when enabled. Save to a manual slot to return to this career later.</p>
        {error && <p role="alert" className="text-sm text-crimson">{error}</p>}
      </div>
    </Modal>
  );
}
