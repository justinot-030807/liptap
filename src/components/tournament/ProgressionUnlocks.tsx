import { Building2, Calendar, MapPin, Mic, Settings2, Trophy } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { GEAR_BY_ID, STATION_DEFS, STUDIO_TIERS, TOURNAMENTS_BY_ID, VENUES_BY_ID } from '@/data';
import { MILESTONE_EVENTS } from '@/data/events';
import type { ContentUnlock, StationType } from '@/types/game';

const content = {
  venue: { icon: MapPin, label: 'Venue', find: (id: string) => VENUES_BY_ID[id] },
  tournament: { icon: Trophy, label: 'Tournament', find: (id: string) => TOURNAMENTS_BY_ID[id] },
  gear: { icon: Mic, label: 'Gear shop', find: (id: string) => GEAR_BY_ID[id] },
  station: { icon: Settings2, label: 'Studio station', find: (id: string) => STATION_DEFS[id as StationType] },
  tier: { icon: Building2, label: 'Studio upgrade', find: (id: string) => STUDIO_TIERS.find((tier) => String(tier.tier) === id) },
  event: {
    icon: Calendar, label: 'Weekly event',
    find: (id: string) => {
      const event = MILESTONE_EVENTS.find((definition) => definition.id === id);
      if (event) return { name: event.title, description: 'This opportunity can now appear in your weekly events.' };
    },
  },
} satisfies Record<ContentUnlock['kind'], { icon: typeof Mic; label: string; find: (id: string) => { name: string; description: string } | undefined }>;

export function ProgressionUnlocks({ unlocks, onClose }: { unlocks: ContentUnlock[]; onClose: () => void }) {
  return (
    <Modal
      open
      title="New opportunities"
      onClose={onClose}
      className="[&>div:first-child>button]:size-11"
      footer={<Button onClick={onClose}>Continue</Button>}
    >
      <ul className="divide-y divide-border">
        {unlocks.map(({ kind, id }) => {
          const { icon: Icon, label, find } = content[kind];
          const item = find(id);
          if (!item) return null;
          return (
            <li key={`${kind}-${id}`} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <span className="grid size-10 shrink-0 place-items-center rounded-sm border border-teal/50 bg-teal text-cream">
                <Icon size={20} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="font-game text-lg leading-tight font-bold [overflow-wrap:anywhere]">{item.name}</h3>
                <p className="text-sm text-muted-foreground">{label} · {item.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
