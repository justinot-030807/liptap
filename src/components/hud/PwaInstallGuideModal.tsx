import { Smartphone, Share, MoreVertical, Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export function PwaInstallGuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Install LIPTAP App"
      description="Run offline as a standalone game on desktop or mobile."
      size="sm"
      footer={
        <Button variant="primary" size="sm" onClick={onClose}>
          Got it
        </Button>
      }
    >
      <div className="space-y-3 text-sm">
        <div className="rounded border border-border bg-secondary/50 p-3">
          <div className="flex items-center gap-2 font-[family-name:var(--font-game)] text-gold">
            <Download className="h-4 w-4" />
            Desktop Chrome / Edge
          </div>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
            Click the Install icon in the right side of your address bar, or open browser menu → Save and Share → Install LIPTAP.
          </p>
        </div>

        <div className="rounded border border-border bg-secondary/50 p-3">
          <div className="flex items-center gap-2 font-[family-name:var(--font-game)] text-teal">
            <MoreVertical className="h-4 w-4" />
            Android (Chrome)
          </div>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
            Tap the three-dot menu in the top-right corner, then select Add to Home screen or Install app.
          </p>
        </div>

        <div className="rounded border border-border bg-secondary/50 p-3">
          <div className="flex items-center gap-2 font-[family-name:var(--font-game)] text-foreground">
            <Share className="h-4 w-4" />
            iPhone / iPad (Safari)
          </div>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
            Tap the Share button at the bottom bar, scroll down, and tap Add to Home Screen.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Smartphone className="h-4 w-4 shrink-0 text-gold" />
          <span>Once installed, LIPTAP caches all pixel sprites, beats, and SFX for full offline play.</span>
        </div>
      </div>
    </Modal>
  );
}
