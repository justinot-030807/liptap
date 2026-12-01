import { Crown, MapPin, Play, Swords } from 'lucide-react';
import { BRACKET_ROUND_LABELS, VENUES_BY_ID } from '@/data';
import { cn } from '@/lib/utils';
import { McPortrait, McSprite, TrophySprite } from '@/sprites';
import { useText } from '@/i18n';
import { ListFeedback } from '@/components/ui/ListFeedback';
import type {
  BracketEntrant,
  BracketMatch,
  ID,
  MC,
  TournamentDef,
  TournamentInstance,
} from '@/types/game';

export interface BracketTreeProps {
  instance: TournamentInstance;
  tournamentDef: TournamentDef;
  mcs: Record<ID, MC>;
  nextPlayerMatchId?: ID | null;
  onPlayMatch?: (instanceId: ID) => void;
  onInspectResult?: (battleResultId: ID) => void;
  className?: string;
}

interface MatchCardProps {
  mcs: Record<ID, MC>;
  match: BracketMatch;
  entrantMap: Map<ID, BracketEntrant>;
  isNextPlayerMatch: boolean;
  instanceId: ID;
  onPlayMatch?: (instanceId: ID) => void;
  onInspectResult?: (battleResultId: ID) => void;
}

function MatchNodeCard({
  mcs,
  match,
  entrantMap,
  isNextPlayerMatch,
  instanceId,
  onPlayMatch,
  onInspectResult,
}: MatchCardProps) {
  const entA = match.entrantA ? entrantMap.get(match.entrantA) : undefined;
  const entB = match.entrantB ? entrantMap.get(match.entrantB) : undefined;
  const isDone = match.status === 'done';
  const isBye = match.status === 'bye';

  const renderEntrantRow = (
    entrant: BracketEntrant | undefined,
    score: number | undefined,
    isWinner: boolean,
    isByeSlot: boolean,
  ) => {
    const isEliminated = isDone && Boolean(match.winner) && !isWinner;
    return (
      <div
        className={cn(
          'flex items-center justify-between gap-2 rounded px-2 py-1 text-xs',
          isWinner
            ? 'bg-gold/12 text-gold font-semibold'
            : entrant?.isPlayer
              ? 'bg-teal/10 text-teal'
              : isEliminated
                ? 'text-muted-foreground'
                : 'text-foreground',
        )}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="w-5 shrink-0 font-[family-name:var(--font-game)] text-[10px] text-muted-foreground tabular-nums">
            {entrant ? `#${entrant.seed}` : '—'}
          </span>
          {entrant?.mcIds.map(id => mcs[id] && <McPortrait key={id} appearance={mcs[id]!.appearance} scale={0.5} />)}
          <span className="truncate font-[family-name:var(--font-game)]">
            {entrant ? entrant.displayName : isByeSlot ? 'BYE' : 'TBD'}
          </span>
        </div>
        <span className="shrink-0 font-[family-name:var(--font-pixel)] text-[11px] tabular-nums">
          {score !== undefined ? score : isWinner ? 'W' : ''}
        </span>
      </div>
    );
  };

  return (
    <div
      className={cn(
        'w-full rounded-md border bg-card p-2 space-y-1.5 transition-colors',
        isNextPlayerMatch
          ? 'border-gold ring-2 ring-gold/30 bg-gold/5'
          : isDone
            ? 'border-border'
            : 'border-border/80 bg-card/90',
      )}
    >
      <div className="flex items-center justify-between gap-1 text-[10px] tabular-nums">
        <span className="font-[family-name:var(--font-game)] text-muted-foreground">
          Y{match.scheduledOn.year} M{match.scheduledOn.month} W{match.scheduledOn.week}
        </span>
        {isNextPlayerMatch ? (
          <span className="rounded border border-gold/60 bg-gold/20 px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[9px] text-gold">
            YOUR NEXT MATCH
          </span>
        ) : isBye ? (
          <span className="rounded bg-secondary px-1.5 py-0.5 text-muted-foreground">
            BYE
          </span>
        ) : isDone ? (
          <span className="rounded bg-secondary px-1.5 py-0.5 text-muted-foreground">
            FINAL
          </span>
        ) : match.status === 'ready' ? (
          <span className="rounded border border-teal/40 bg-teal/15 px-1.5 py-0.5 text-teal">
            READY
          </span>
        ) : (
          <span className="text-muted-foreground">PENDING</span>
        )}
      </div>

      <div className="space-y-1">
        {renderEntrantRow(
          entA,
          match.score?.a,
          Boolean(entA && match.winner === entA.id),
          isBye && !entA,
        )}
        {renderEntrantRow(
          entB,
          match.score?.b,
          Boolean(entB && match.winner === entB.id),
          isBye && !entB,
        )}
      </div>

      {isNextPlayerMatch && onPlayMatch && (
        <button
          type="button"
          onClick={() => onPlayMatch(instanceId)}
          className="mt-1 flex w-full items-center justify-center gap-1.5 rounded border border-gold/60 bg-primary px-2.5 py-1.5 font-[family-name:var(--font-game)] text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <Swords className="h-3.5 w-3.5" />
          Battle Now!
        </button>
      )}

      {!isNextPlayerMatch && isDone && match.battleResultId && onInspectResult && (
        <button
          type="button"
          onClick={() => onInspectResult(match.battleResultId!)}
          className="mt-1 flex w-full items-center justify-center gap-1 rounded border border-border bg-secondary/70 px-2 py-1 font-[family-name:var(--font-game)] text-[11px] text-muted-foreground hover:border-gold hover:text-gold"
        >
          <Play className="h-3 w-3" />
          Scorecard
        </button>
      )}
    </div>
  );
}

/**
 * Horizontal-scrolling knockout bracket tree for 4, 8, and 16-slot tournaments
 * with sticky round headers, CSS connector lines, and live "Battle Now!" CTA.
 */
export function BracketTree({
  instance,
  tournamentDef,
  mcs,
  nextPlayerMatchId,
  onPlayMatch,
  onInspectResult,
  className,
}: BracketTreeProps) {
  const t = useText();
  const entrantMap = new Map(instance.entrants.map((e) => [e.id, e]));
  const missingEntrant = instance.matches.some((match) =>
    [match.entrantA, match.entrantB, match.winner].some((id) => id && !entrantMap.has(id)));
  const rounds = instance.rounds;

  const matchesByRound = rounds.map((roundName) =>
    instance.matches
      .filter((m) => m.round === roundName)
      .sort((a, b) => a.slot - b.slot),
  );

  const firstRoundMatchCount = Math.max(1, matchesByRound[0]?.length ?? 1);
  const treeHeightPx = firstRoundMatchCount * 126;

  const championEntrant = instance.championId
    ? entrantMap.get(instance.championId)
    : undefined;
  const championMcs = championEntrant
    ? championEntrant.mcIds.map((id) => mcs[id]).filter(Boolean)
    : [];

  if (!instance.matches.length) return <ListFeedback kind="empty">{t('emptyBracket')}</ListFeedback>;

  return (
    <div
      role="region"
      aria-label={t('bracket')}
      tabIndex={0}
      className={cn(
        'w-full overflow-x-auto rounded-md border border-border bg-background/70 p-3 sm:p-4',
        className,
      )}
    >
      {missingEntrant && <ListFeedback kind="error">{t('brokenBracket')}</ListFeedback>}
      <div className="inline-flex min-w-full items-stretch">
        {rounds.map((roundName, rIdx) => {
          const roundMatches = matchesByRound[rIdx] ?? [];
          const hasNextRound = rIdx < rounds.length - 1;
          const hasPrevRound = rIdx > 0;
          const venueId = tournamentDef.venueByRound[roundName];
          const venue = venueId ? VENUES_BY_ID[venueId] : undefined;

          // Group consecutive matches into pairs when connecting into the next round
          const pairs: [BracketMatch, BracketMatch | undefined][] = [];
          for (let i = 0; i < roundMatches.length; i += 2) {
            pairs.push([roundMatches[i]!, roundMatches[i + 1]]);
          }

          return (
            <div
              key={roundName}
              className="flex w-[248px] sm:w-[272px] shrink-0 flex-col"
            >
              {/* Sticky Round Header */}
              <div className="sticky top-0 z-10 mb-3 border-b border-border bg-card/95 px-2.5 py-2 backdrop-blur-xs">
                <div className="font-[family-name:var(--font-pixel)] text-xs text-gold">
                  {BRACKET_ROUND_LABELS[roundName]}
                </div>
                {venue && (
                  <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground truncate">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{venue.name}</span>
                  </div>
                )}
              </div>

              {/* Tree Nodes + CSS Elbow Connectors */}
              <div
                className="flex flex-1 flex-col"
                style={{ minHeight: `${treeHeightPx}px` }}
              >
                {hasNextRound
                  ? pairs.map(([topMatch, bottomMatch], pairIdx) => {
                      const topHasWinner = Boolean(topMatch.winner);
                      const bottomHasWinner = Boolean(bottomMatch?.winner);

                      return (
                        <div
                          key={`${roundName}-pair-${pairIdx}`}
                          className="flex flex-1 flex-col"
                        >
                          {/* Top match in pair */}
                          <div
                            className={cn(
                              'relative flex flex-1 items-center pr-5',
                              hasPrevRound ? 'pl-4' : 'pl-1',
                            )}
                          >
                            {hasPrevRound && (
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-1/2 h-px w-4 bg-border"
                              />
                            )}
                            <MatchNodeCard mcs={mcs}
                              match={topMatch}
                              entrantMap={entrantMap}
                              isNextPlayerMatch={topMatch.id === nextPlayerMatchId}
                              instanceId={instance.id}
                              onPlayMatch={onPlayMatch}
                              onInspectResult={onInspectResult}
                            />
                            {/* Right horizontal stem + downward elbow */}
                            <span
                              aria-hidden="true"
                              className={cn(
                                'absolute right-0 top-1/2 h-px w-5',
                                topHasWinner ? 'bg-gold/75' : 'bg-border',
                              )}
                            />
                            {bottomMatch && (
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'absolute right-0 top-1/2 bottom-0 w-px',
                                  topHasWinner ? 'bg-gold/75' : 'bg-border',
                                )}
                              />
                            )}
                          </div>

                          {/* Bottom match in pair */}
                          {bottomMatch && (
                            <div
                              className={cn(
                                'relative flex flex-1 items-center pr-5',
                                hasPrevRound ? 'pl-4' : 'pl-1',
                              )}
                            >
                              {hasPrevRound && (
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-1/2 h-px w-4 bg-border"
                                />
                              )}
                              <MatchNodeCard mcs={mcs}
                                match={bottomMatch}
                                entrantMap={entrantMap}
                                isNextPlayerMatch={
                                  bottomMatch.id === nextPlayerMatchId
                                }
                                instanceId={instance.id}
                                onPlayMatch={onPlayMatch}
                                onInspectResult={onInspectResult}
                              />
                              {/* Right horizontal stem + upward elbow */}
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'absolute right-0 top-1/2 h-px w-5',
                                  bottomHasWinner ? 'bg-gold/75' : 'bg-border',
                                )}
                              />
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'absolute right-0 top-0 bottom-1/2 w-px',
                                  bottomHasWinner ? 'bg-gold/75' : 'bg-border',
                                )}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  : roundMatches.map((match) => (
                      <div
                        key={match.id}
                        className={cn(
                          'relative flex flex-1 items-center pr-4',
                          hasPrevRound ? 'pl-4' : 'pl-1',
                        )}
                      >
                        {hasPrevRound && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1/2 h-px w-4 bg-border"
                          />
                        )}
                        <MatchNodeCard mcs={mcs}
                          match={match}
                          entrantMap={entrantMap}
                          isNextPlayerMatch={match.id === nextPlayerMatchId}
                          instanceId={instance.id}
                          onPlayMatch={onPlayMatch}
                          onInspectResult={onInspectResult}
                        />
                        {/* Line to Champion Pedestal */}
                        <span
                          aria-hidden="true"
                          className={cn(
                            'absolute right-0 top-1/2 h-px w-4',
                            match.winner ? 'bg-gold/80' : 'bg-border',
                          )}
                        />
                      </div>
                    ))}
              </div>
            </div>
          );
        })}

        {/* Champion Pedestal Column */}
        <div className="flex w-[220px] shrink-0 flex-col">
          <div className="sticky top-0 z-10 mb-3 border-b border-border bg-card/95 px-2.5 py-2 backdrop-blur-xs">
            <div className="flex items-center gap-1.5 font-[family-name:var(--font-pixel)] text-xs text-gold">
              <Crown className="h-3.5 w-3.5" />
              CHAMPION
            </div>
            <div className="mt-0.5 text-[11px] text-muted-foreground truncate">
              {tournamentDef.trophy.name}
            </div>
          </div>

          <div
            className="relative flex flex-1 items-center pl-4"
            style={{ minHeight: `${treeHeightPx}px` }}
          >
            <span
              aria-hidden="true"
              className={cn(
                'absolute left-0 top-1/2 h-px w-4',
                championEntrant ? 'bg-gold/80' : 'bg-border',
              )}
            />
            <div
              className={cn(
                'w-full rounded-md border p-4 text-center space-y-3',
                championEntrant
                  ? 'border-gold bg-gold/10'
                  : 'border-border bg-card/60',
              )}
            >
              <div className="flex justify-center">
                <TrophySprite
                  sprite={tournamentDef.trophy.sprite}
                  scale={2}
                  locked={!championEntrant}
                />
              </div>

              {championEntrant ? (
                <div className="space-y-2">
                  <div className="flex justify-center gap-1">
                    {championMcs.map((mc) => (
                      <McSprite
                        key={mc.id}
                        appearance={mc.appearance}
                        anim="hype"
                        scale={2}
                      />
                    ))}
                  </div>
                  <div
                    className={cn(
                      'font-[family-name:var(--font-pixel)] text-sm',
                      championEntrant.isPlayer ? 'text-teal' : 'text-gold',
                    )}
                  >
                    <span className="champion-banner">{championEntrant.displayName}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    #{championEntrant.seed} Seed • Year {instance.year}
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="font-[family-name:var(--font-game)] text-sm text-muted-foreground">
                    To Be Crowned
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Win the Finals to claim the {tournamentDef.trophy.name}.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
