import { MapPin } from 'lucide-react';
import { BRACKET_ROUND_LABELS, VENUES_BY_ID } from '@/data';
import { getCatalogMc } from '@/engine';
import { cn } from '@/lib/utils';
import { McPortrait, McSprite, PixelIcon, TrophySprite } from '@/sprites';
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
          'flex items-center justify-between gap-2 rounded-xs border px-2 py-1 text-xs',
          isWinner
            ? 'border-[#b9770e] bg-[#fff0bd] font-bold text-[#5e3406]'
            : entrant?.isPlayer
              ? 'border-[#12645a]/70 bg-[#e0f3ec] font-semibold text-[#0e5a50]'
              : isEliminated
                ? 'border-transparent bg-[#f2ead6] text-[#695338]'
                : 'border-transparent bg-[#f6efd9] text-[#2a1d15]',
        )}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="w-5 shrink-0 font-game text-[10px] font-bold tabular-nums text-[#5a452e]">
            {entrant ? `#${entrant.seed}` : '—'}
          </span>
          {entrant?.mcIds.map((id) => {
            const mc = mcs[id] ?? getCatalogMc(id);
            return (
              mc && (
                <McPortrait
                  key={id}
                  mcId={id}
                  appearance={mc.appearance}
                  anim={isWinner ? 'hype' : 'idle'}
                  size={24}
                  className="shrink-0"
                />
              )
            );
          })}
          <span className="truncate font-game">
            {entrant ? entrant.displayName : isByeSlot ? 'BYE' : 'TBD'}
          </span>
        </div>
        <span className="shrink-0 font-[family-name:var(--font-pixel)] text-[11px] font-bold tabular-nums">
          {score !== undefined ? score : isWinner ? 'W' : ''}
        </span>
      </div>
    );
  };

  return (
    <div
      className={cn(
        'w-full space-y-1.5 rounded border-2 border-[#2a1d15] p-2 transition-colors',
        isNextPlayerMatch
          ? 'bg-[#fff7d6] ring-2 ring-[#ffbe2e] shadow-[inset_0_2px_0_#ffffff,0_3px_0_#9a6308]'
          : isDone
            ? 'bg-[#fffdf5] shadow-[inset_0_2px_0_rgba(255,255,255,0.8),0_3px_0_#2a1d15]'
            : 'bg-[#fffdf5] shadow-[inset_0_2px_0_rgba(255,255,255,0.8),0_2px_0_#715235]',
      )}
    >
      <div className="flex items-center justify-between gap-1 text-[10px] tabular-nums">
        <span className="font-game font-semibold text-[#5a452e]">
          Y{match.scheduledOn.year} M{match.scheduledOn.month} W{match.scheduledOn.week}
        </span>
        {isNextPlayerMatch ? (
          <span className="inline-flex items-center gap-0.5 rounded-xs border border-[#2a1d15] bg-[#ffbe2e] px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[9px] font-bold text-[#2a1d15]">
            <PixelIcon name="star" size={10} />
            YOUR NEXT MATCH
          </span>
        ) : isBye ? (
          <span className="rounded-xs border border-[#715235] bg-[#e9dfca] px-1.5 py-0.5 font-game font-bold text-[#5a452e]">
            BYE
          </span>
        ) : isDone ? (
          <span className="rounded-xs border border-[#2a1d15] bg-[#e9dfca] px-1.5 py-0.5 font-game font-bold text-[#2a1d15]">
            FINAL
          </span>
        ) : match.status === 'ready' ? (
          <span className="rounded-xs border border-[#2a1d15] bg-[#12645a] px-1.5 py-0.5 font-game font-bold text-[#fffdf5]">
            READY
          </span>
        ) : (
          <span className="font-game font-semibold text-[#695338]">PENDING</span>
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
          className="mt-1 flex min-h-11 w-full items-center justify-center gap-1.5 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-2.5 py-1.5 font-game text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d] active:translate-y-[1px] active:shadow-none md:min-h-9"
        >
          <PixelIcon name="battle" size={14} />
          Battle Now!
        </button>
      )}

      {!isNextPlayerMatch && isDone && match.battleResultId && onInspectResult && (
        <button
          type="button"
          onClick={() => onInspectResult(match.battleResultId!)}
          className="mt-1 flex min-h-11 w-full items-center justify-center gap-1 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2 py-1 font-game text-xs font-bold text-[#2a1d15] shadow-[0_2px_0_#2a1d15] hover:bg-[#ffbe2e] active:translate-y-[1px] md:min-h-8"
        >
          <PixelIcon name="log" size={12} />
          Scorecard
        </button>
      )}
    </div>
  );
}

/**
 * Horizontal-scrolling knockout bracket tree for 4, 8, and 16-slot tournaments
 * with sticky round headers, crisp pixel connector lines, and celebratory Champion Pedestal.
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
    [match.entrantA, match.entrantB, match.winner].some((id) => id && !entrantMap.has(id)),
  );
  const rounds = instance.rounds;

  const matchesByRound = rounds.map((roundName) =>
    instance.matches
      .filter((m) => m.round === roundName)
      .sort((a, b) => a.slot - b.slot),
  );

  const firstRoundMatchCount = Math.max(1, matchesByRound[0]?.length ?? 1);
  const treeHeightPx = firstRoundMatchCount * 140;

  const championEntrant = instance.championId
    ? entrantMap.get(instance.championId)
    : undefined;
  const championMcs = championEntrant
    ? championEntrant.mcIds
        .map((id) => mcs[id] ?? getCatalogMc(id))
        .filter((mc): mc is MC => Boolean(mc))
    : [];

  if (!instance.matches.length) return <ListFeedback kind="empty">{t('emptyBracket')}</ListFeedback>;

  return (
    <div
      role="region"
      aria-label={t('bracket')}
      tabIndex={0}
      className={cn(
        'w-full overflow-x-auto rounded border-2 border-[#2a1d15] bg-[#f2e2b6] p-2.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.6),0_3px_0_#2a1d15] sm:p-3',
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

          const pairs: [BracketMatch, BracketMatch | undefined][] = [];
          for (let i = 0; i < roundMatches.length; i += 2) {
            pairs.push([roundMatches[i]!, roundMatches[i + 1]]);
          }

          return (
            <div
              key={roundName}
              className={cn(
                'flex w-[254px] shrink-0 flex-col sm:w-[270px] lg:w-[238px] lg:min-w-[238px]',
                rounds.length <= 3 && 'lg:flex-1',
              )}
            >
              {/* Sticky Glossy Round Header */}
              <div className="sticky top-0 z-10 mx-1 mb-3 rounded-xs border-2 border-[#2a1d15] bg-[#fffdf5] px-2.5 py-2 shadow-[inset_0_2px_0_#ffffff,0_2px_0_#2a1d15]">
                <div className="font-[family-name:var(--font-pixel)] text-xs font-bold text-[#85450b]">
                  {BRACKET_ROUND_LABELS[roundName]}
                </div>
                {venue && (
                  <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] font-medium text-[#5a452e]">
                    <MapPin className="h-3 w-3 shrink-0 text-[#0e5a50]" />
                    <span className="truncate">{venue.name}</span>
                  </div>
                )}
              </div>

              {/* Tree Nodes + Crisp 2px Elbow Connectors */}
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
                              'relative flex flex-1 items-center py-1 pr-5 lg:pr-3',
                              hasPrevRound ? 'pl-4 lg:pl-3' : 'pl-1',
                            )}
                          >
                            {hasPrevRound && (
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-1/2 h-0.5 w-4 -translate-y-1/2 bg-[#715235] lg:w-3"
                              />
                            )}
                            <MatchNodeCard
                              mcs={mcs}
                              match={topMatch}
                              entrantMap={entrantMap}
                              isNextPlayerMatch={topMatch.id === nextPlayerMatchId}
                              instanceId={instance.id}
                              onPlayMatch={onPlayMatch}
                              onInspectResult={onInspectResult}
                            />
                            <span
                              aria-hidden="true"
                              className={cn(
                                'absolute right-0 top-1/2 h-0.5 w-5 -translate-y-1/2 lg:w-3',
                                topHasWinner ? 'bg-[#c9830c]' : 'bg-[#715235]',
                              )}
                            />
                            {bottomMatch && (
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'absolute bottom-0 right-0 top-1/2 w-0.5',
                                  topHasWinner ? 'bg-[#c9830c]' : 'bg-[#715235]',
                                )}
                              />
                            )}
                          </div>

                          {/* Bottom match in pair */}
                          {bottomMatch && (
                            <div
                              className={cn(
                                'relative flex flex-1 items-center py-1 pr-5 lg:pr-3',
                                hasPrevRound ? 'pl-4 lg:pl-3' : 'pl-1',
                              )}
                            >
                              {hasPrevRound && (
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-1/2 h-0.5 w-4 -translate-y-1/2 bg-[#715235] lg:w-3"
                                />
                              )}
                              <MatchNodeCard
                                mcs={mcs}
                                match={bottomMatch}
                                entrantMap={entrantMap}
                                isNextPlayerMatch={bottomMatch.id === nextPlayerMatchId}
                                instanceId={instance.id}
                                onPlayMatch={onPlayMatch}
                                onInspectResult={onInspectResult}
                              />
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'absolute right-0 top-1/2 h-0.5 w-5 -translate-y-1/2 lg:w-3',
                                  bottomHasWinner ? 'bg-[#c9830c]' : 'bg-[#715235]',
                                )}
                              />
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'absolute bottom-1/2 right-0 top-0 w-0.5',
                                  bottomHasWinner ? 'bg-[#c9830c]' : 'bg-[#715235]',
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
                          'relative flex flex-1 items-center py-1 pr-4 lg:pr-3',
                          hasPrevRound ? 'pl-4 lg:pl-3' : 'pl-1',
                        )}
                      >
                        {hasPrevRound && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1/2 h-0.5 w-4 -translate-y-1/2 bg-[#715235] lg:w-3"
                          />
                        )}
                        <MatchNodeCard
                          mcs={mcs}
                          match={match}
                          entrantMap={entrantMap}
                          isNextPlayerMatch={match.id === nextPlayerMatchId}
                          instanceId={instance.id}
                          onPlayMatch={onPlayMatch}
                          onInspectResult={onInspectResult}
                        />
                        <span
                          aria-hidden="true"
                          className={cn(
                            'absolute right-0 top-1/2 h-0.5 w-4 -translate-y-1/2 lg:w-3',
                            match.winner ? 'bg-[#c9830c]' : 'bg-[#715235]',
                          )}
                        />
                      </div>
                    ))}
              </div>
            </div>
          );
        })}

        {/* Celebratory Champion Pedestal Column */}
        <div className="flex w-[228px] shrink-0 flex-col lg:w-[204px]">
          <div className="sticky top-0 z-10 mx-1 mb-3 rounded-xs border-2 border-[#2a1d15] bg-[#12645a] px-2.5 py-2 text-[#fffdf5] shadow-[inset_0_2px_0_#2c9e90,0_2px_0_#2a1d15]">
            <div className="flex items-center gap-1.5 font-[family-name:var(--font-pixel)] text-xs font-bold text-[#ffd666]">
              <PixelIcon name="trophy" size={14} />
              CHAMPION
            </div>
            <div className="mt-0.5 truncate text-[11px] font-medium text-[#fffdf5]">
              {tournamentDef.trophy.name}
            </div>
          </div>

          <div
            className="relative flex flex-1 items-center pl-4 pr-1 lg:pl-3"
            style={{ minHeight: `${treeHeightPx}px` }}
          >
            <span
              aria-hidden="true"
              className={cn(
                'absolute left-0 top-1/2 h-0.5 w-4 -translate-y-1/2 lg:w-3',
                championEntrant ? 'bg-[#c9830c]' : 'bg-[#715235]',
              )}
            />
            <div
              className={cn(
                'w-full overflow-hidden rounded border-2 border-[#2a1d15] text-center shadow-[0_3px_0_#2a1d15]',
                championEntrant
                  ? 'bg-[#fff7d6] ring-2 ring-[#ffbe2e]'
                  : 'bg-[#fffdf5]',
              )}
            >
              <div
                className={cn(
                  'flex items-center justify-center gap-1 border-b-2 border-[#2a1d15] px-1.5 py-1 font-[family-name:var(--font-pixel)] text-[9px] font-bold whitespace-nowrap',
                  championEntrant
                    ? 'bg-[#ffbe2e] text-[#2a1d15]'
                    : 'bg-[#f6efd9] text-[#5a452e]',
                )}
              >
                <PixelIcon name="star" size={11} className="shrink-0" />
                {championEntrant ? 'CROWNED!' : 'CHAMPION PEDESTAL'}
                <PixelIcon name="star" size={11} className="shrink-0" />
              </div>

              <div className="space-y-2.5 p-3 lg:p-3.5">
                <div className="mx-auto inline-flex flex-col items-center">
                  <div className="flex size-20 items-center justify-center rounded border-2 border-[#2a1d15] bg-[#fffdf5] shadow-[inset_0_2px_0_#ffffff]">
                    <TrophySprite
                      sprite={tournamentDef.trophy.sprite}
                      scale={2}
                      locked={!championEntrant}
                    />
                  </div>
                  {/* Pixel trophy pedestal base */}
                  <div
                    aria-hidden="true"
                    className={cn(
                      '-mt-0.5 h-2.5 w-24 rounded-xs border-2 border-[#2a1d15]',
                      championEntrant ? 'bg-[#ffbe2e]' : 'bg-[#d4bc8c]',
                    )}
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
                          shadow
                        />
                      ))}
                    </div>
                    <div
                      className={cn(
                        'font-[family-name:var(--font-pixel)] text-sm font-bold',
                        championEntrant.isPlayer ? 'text-[#0e5a50]' : 'text-[#85450b]',
                      )}
                    >
                      <span className="champion-banner">{championEntrant.displayName}</span>
                    </div>
                    <div className="text-[11px] font-semibold tabular-nums text-[#5a452e]">
                      #{championEntrant.seed} Seed • Year {instance.year}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="font-game text-sm font-bold text-[#2a1d15]">
                      To Be Crowned
                    </div>
                    <div className="text-[11px] text-[#5a452e]">
                      Win the Finals to claim the {tournamentDef.trophy.name}.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
