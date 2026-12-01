import { useState } from 'react';
import { Bell, CheckCheck, Sparkles, Trophy, Flame, Coins, AlertTriangle, Info } from 'lucide-react';
import { useGame } from '@/engine';
import { audioEngine } from '@/audio';
import type { NotificationKind } from '@/types/game';
import { Modal, Button, Badge } from '@/components/ui';
import { formatGameDate } from '@/components/ui/gameLabels';

function NotifIcon({ kind }: { kind: NotificationKind }) {
  switch (kind) {
    case 'combo':
    case 'great':
    case 'level_up':
    case 'unlock':
      return <Sparkles className="h-4 w-4 text-teal" />;
    case 'trophy':
    case 'achievement':
    case 'tournament':
      return <Trophy className="h-4 w-4 text-gold" />;
    case 'battle':
    case 'viral':
      return <Flame className="h-4 w-4 text-gold" />;
    case 'money':
      return <Coins className="h-4 w-4 text-success" />;
    case 'warning':
      return <AlertTriangle className="h-4 w-4 text-crimson" />;
    default:
      return <Info className="h-4 w-4 text-muted-foreground" />;
  }
}

export interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationsDrawer({ open, onClose }: NotificationsDrawerProps) {
  const notifications = useGame((s) => s.state?.notifications ?? []);
  const actions = useGame((s) => s.actions);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const visible = unreadOnly ? notifications.filter((n) => !n.read) : notifications;
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Label Feed & Alerts"
      description={`${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
      size="md"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button
              variant={!unreadOnly ? 'secondary' : 'outline'}
              size="xs"
              onClick={() => setUnreadOnly(false)}
            >
              All ({notifications.length})
            </Button>
            <Button
              variant={unreadOnly ? 'secondary' : 'outline'}
              size="xs"
              onClick={() => setUnreadOnly(true)}
            >
              Unread ({unreadCount})
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {notifications.length > 0 && (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  audioEngine.playSfx('click');
                  actions.clearNotifications();
                }}
              >
                <CheckCheck />
                Clear All
              </Button>
            )}
            <Button variant="primary" size="xs" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-muted-foreground">
          <Bell className="h-8 w-8 opacity-40" />
          <p className="font-[family-name:var(--font-game)] text-sm text-foreground">No alerts right now</p>
          <p className="text-xs max-w-xs">
            Training combos, tournament brackets, viral uploads, and weekly paydays will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                if (!n.read) actions.markNotificationRead(n.id);
              }}
              className={`flex w-full items-start gap-3 rounded-md border p-3 text-left transition-colors cursor-pointer ${
                n.read
                  ? 'border-border/70 bg-card/60 opacity-80 hover:opacity-100'
                  : 'border-gold/50 bg-secondary/60 hover:bg-secondary'
              }`}
            >
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-background/70">
                <NotifIcon kind={n.kind} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                    {n.title}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!n.read && <Badge variant="gold">New</Badge>}
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatGameDate(n.date)}
                    </span>
                  </div>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">{n.body}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
