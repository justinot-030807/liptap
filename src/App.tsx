import { Mic, Flame, Trophy } from 'lucide-react';
import { MC_POOL, TOURNAMENTS, VENUES } from '@/data';

export function App() {
  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <section className="max-w-xl w-full rounded-md border border-border bg-card p-6 shadow-md space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded border border-gold/40 bg-secondary text-gold">
            <Mic className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-[family-name:var(--font-pixel)] text-xl tracking-wide text-gold">
              LIPTAP: BATTLE RAP MANAGER
            </h1>
            <p className="text-sm text-muted-foreground">
              Base scaffold ready — waiting for engine, art-audio, studio-ui &amp; battle-ui modules.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center text-sm">
          <div className="rounded border border-border bg-secondary/60 p-3">
            <div className="font-[family-name:var(--font-game)] text-lg text-gold">{MC_POOL.length}</div>
            <div className="text-xs text-muted-foreground">MCs Loaded</div>
          </div>
          <div className="rounded border border-border bg-secondary/60 p-3">
            <div className="font-[family-name:var(--font-game)] text-lg text-teal flex items-center justify-center gap-1">
              <Flame className="h-4 w-4" />
              {VENUES.length}
            </div>
            <div className="text-xs text-muted-foreground">Venues</div>
          </div>
          <div className="rounded border border-border bg-secondary/60 p-3">
            <div className="font-[family-name:var(--font-game)] text-lg text-crimson flex items-center justify-center gap-1">
              <Trophy className="h-4 w-4" />
              {TOURNAMENTS.length}
            </div>
            <div className="text-xs text-muted-foreground">Tournaments</div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
