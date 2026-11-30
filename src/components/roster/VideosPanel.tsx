import { useMemo, useState } from 'react';
import { Eye, ThumbsUp, MessageSquare, Coins, Flame, PlaySquare } from 'lucide-react';
import { formatPeso, formatViews } from '@/lib/utils';
import type { GameState, VideoStatus } from '@/types/game';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import { formatGameDate } from '@/components/ui/gameLabels';

const VIDEO_STATUS_TONE: Record<VideoStatus, 'gold' | 'crimson' | 'teal' | 'muted'> = {
  premiere: 'gold',
  trending: 'crimson',
  steady: 'teal',
  archived: 'muted',
};

type SortBy = 'newest' | 'views' | 'revenue';

export function VideosPanel({ state }: { state: GameState }) {
  const [sortBy, setSortBy] = useState<SortBy>('newest');

  const videos = useMemo(() => {
    const list = Object.values(state.videos);
    return list.sort((a, b) => {
      if (sortBy === 'views') return b.views - a.views;
      if (sortBy === 'revenue') return b.adRevenueTotal - a.adRevenueTotal;
      return b.uploadedWeekIndex - a.uploadedWeekIndex;
    });
  }, [state.videos, sortBy]);

  const totalViews = videos.reduce((acc, v) => acc + v.views, 0);
  const totalRevenue = videos.reduce((acc, v) => acc + v.adRevenueTotal, 0);
  const trendingCount = videos.filter((v) => v.status === 'trending' || v.viralScore >= 70).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-3">
            <div className="text-xs text-muted-foreground">Uploaded Battles</div>
            <div className="mt-1 font-[family-name:var(--font-game)] text-xl font-bold text-foreground tabular-nums">
              {videos.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="text-xs text-muted-foreground">Total Views</div>
            <div className="mt-1 font-[family-name:var(--font-game)] text-xl font-bold text-teal tabular-nums">
              {formatViews(totalViews)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="text-xs text-muted-foreground">Ad Revenue Earned</div>
            <div className="mt-1 font-[family-name:var(--font-game)] text-xl font-bold text-gold tabular-nums">
              {formatPeso(totalRevenue)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="text-xs text-muted-foreground">Viral / Trending</div>
            <div className="mt-1 font-[family-name:var(--font-game)] text-xl font-bold text-crimson tabular-nums">
              {trendingCount}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-[family-name:var(--font-game)] text-sm text-muted-foreground">
          Battle Channel Uploads
        </span>
        <div className="flex gap-1.5">
          {(
            [
              { id: 'newest', label: 'Newest' },
              { id: 'views', label: 'Most Viewed' },
              { id: 'revenue', label: 'Top Revenue' },
            ] as const
          ).map((opt) => (
            <Button
              key={opt.id}
              variant={sortBy === opt.id ? 'primary' : 'outline'}
              size="xs"
              onClick={() => setSortBy(opt.id)}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {videos.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <PlaySquare className="h-8 w-8 text-muted-foreground/50" />
            <h3 className="font-[family-name:var(--font-game)] text-base font-bold text-foreground">
              No battle uploads yet
            </h3>
            <p className="max-w-sm text-xs text-muted-foreground">
              Book a showcase or enter a tournament in Battles — every completed match uploads here and generates weekly peso ad revenue.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {videos.map((video) => {
            const peakWeekly = video.weeklyViews.length > 0 ? Math.max(...video.weeklyViews) : video.views;
            const maxBar = Math.max(1, peakWeekly);
            const isViral = video.viralScore >= 70 || video.status === 'trending';

            return (
              <Card key={video.id} className={isViral ? 'border-gold/55' : undefined}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <PlaySquare className="h-4 w-4 text-crimson shrink-0" />
                        <h3 className="truncate font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                          {video.title}
                        </h3>
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                        Uploaded {formatGameDate(video.uploadedOn)} · CPM {formatPeso(video.cpm)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isViral && (
                        <Badge variant="gold">
                          <Flame className="h-3 w-3" />
                          Viral
                        </Badge>
                      )}
                      <Badge variant={VIDEO_STATUS_TONE[video.status]}>{video.status}</Badge>
                    </div>
                  </div>

                  {video.highlightLine && (
                    <blockquote className="rounded border border-border/80 bg-background/70 px-2.5 py-1.5 text-sm italic text-foreground">
                      “{video.highlightLine}”
                    </blockquote>
                  )}

                  <div className="grid grid-cols-4 gap-2 text-xs tabular-nums">
                    <div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Eye className="h-3 w-3 text-teal" />
                        Views
                      </div>
                      <div className="font-[family-name:var(--font-game)] font-bold text-foreground">
                        {formatViews(video.views)}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <ThumbsUp className="h-3 w-3 text-teal" />
                        Likes
                      </div>
                      <div className="font-[family-name:var(--font-game)] font-bold text-foreground">
                        {formatViews(video.likes)}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <MessageSquare className="h-3 w-3 text-muted-foreground" />
                        Comments
                      </div>
                      <div className="font-[family-name:var(--font-game)] font-bold text-foreground">
                        {formatViews(video.comments)}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Coins className="h-3 w-3 text-gold" />
                        Revenue
                      </div>
                      <div className="font-[family-name:var(--font-game)] font-bold text-gold">
                        {formatPeso(video.adRevenueTotal)}
                      </div>
                    </div>
                  </div>

                  {/* Weekly Views Curve */}
                  {video.weeklyViews.length > 0 && (
                    <div className="space-y-1 border-t border-border/60 pt-2">
                      <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                        <span>Weekly View Curve ({video.weeklyViews.length}w)</span>
                        <span>Peak {formatViews(peakWeekly)}/wk</span>
                      </div>
                      <div className="flex h-10 items-end gap-1 rounded border border-border/60 bg-background/60 px-1.5 py-1">
                        {video.weeklyViews.slice(-16).map((wv, idx) => {
                          const hPct = Math.max(8, Math.round((wv / maxBar) * 100));
                          return (
                            <div
                              key={idx}
                              title={`Week ${idx + 1}: ${formatViews(wv)} views`}
                              className={`flex-1 rounded-t-xs ${
                                wv === peakWeekly ? 'bg-gold' : 'bg-teal/75'
                              }`}
                              style={{ height: `${hPct}%` }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
