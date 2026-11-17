import { useRef, useState } from 'react';
import { Save, FolderOpen, Trash2, Download, Upload, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useGame } from '@/engine';
import { audioEngine } from '@/audio';
import type { SaveSlotId } from '@/types/game';
import { formatPeso } from '@/lib/utils';
import { Modal, Button, Badge } from '@/components/ui';
import { formatGameDate, formatPlayTime } from '@/components/ui/gameLabels';

const SLOTS: { id: SaveSlotId; label: string }[] = [
  { id: 'auto', label: 'Autosave Slot' },
  { id: 'slot-1', label: 'Save Slot 1' },
  { id: 'slot-2', label: 'Save Slot 2' },
  { id: 'slot-3', label: 'Save Slot 3' },
];

export interface SaveLoadModalProps {
  open: boolean;
  onClose: () => void;
  /** True when opened from TitleScreen (hides Save & Export buttons). */
  loadOnly?: boolean;
}

export function SaveLoadModal({ open, onClose, loadOnly = false }: SaveLoadModalProps) {
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);
  const fileRef = useRef<HTMLInputElement>(null);

  const [refreshTick, setRefreshTick] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState<SaveSlotId | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Read slots fresh whenever modal opens or mutates
  const saves = open ? actions.listSaves() : [];
  void refreshTick;
  const bySlot = new Map(saves.map((s) => [s.slotId, s]));

  const handleSave = (slotId: SaveSlotId) => {
    audioEngine.playSfx('click');
    const res = actions.save(slotId);
    if (res.ok) {
      setFeedback({ ok: true, text: `Saved to ${slotId}.` });
      setRefreshTick((n) => n + 1);
    } else {
      setFeedback({ ok: false, text: res.message });
    }
  };

  const handleLoad = (slotId: SaveSlotId) => {
    audioEngine.playSfx('click');
    const res = actions.load(slotId);
    if (res.ok) {
      setFeedback({ ok: true, text: 'Save loaded.' });
      onClose();
    } else {
      setFeedback({ ok: false, text: res.message });
    }
  };

  const handleDelete = (slotId: SaveSlotId) => {
    audioEngine.playSfx('click');
    const res = actions.deleteSave(slotId);
    setConfirmDelete(null);
    if (res.ok) {
      setFeedback({ ok: true, text: `Cleared ${slotId}.` });
      setRefreshTick((n) => n + 1);
    } else {
      setFeedback({ ok: false, text: res.message });
    }
  };

  const handleExport = () => {
    if (!state) return;
    audioEngine.playSfx('click');
    const payload = actions.exportSave();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = state.studio.labelName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'label';
    a.href = url;
    a.download = `liptap-${slug}-y${state.clock.date.year}m${state.clock.date.month}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ ok: true, text: 'Exported JSON save file.' });
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const res = actions.importSave(parsed);
      if (res.ok) {
        audioEngine.playSfx('great');
        setFeedback({ ok: true, text: 'Imported save file.' });
        onClose();
      } else {
        setFeedback({ ok: false, text: res.message });
      }
    } catch {
      setFeedback({ ok: false, text: 'Invalid JSON file. Choose a valid LIPTAP save export.' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Save & Load Career"
      description="Manage local browser slots or back up your label as JSON."
      size="lg"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {!loadOnly && state && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download />
                Export JSON
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                audioEngine.playSfx('click');
                fileRef.current?.click();
              }}
            >
              <Upload />
              Import JSON
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleImportFile(e.target.files?.[0])}
            />
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {feedback && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded border px-3 py-2 text-xs ${
              feedback.ok
                ? 'border-teal/60 bg-teal/10 text-teal'
                : 'border-crimson/60 bg-crimson/10 text-crimson'
            }`}
          >
            {feedback.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid gap-2.5">
          {SLOTS.map(({ id, label }) => {
            const summary = bySlot.get(id);
            const isAuto = id === 'auto';
            return (
              <div
                key={id}
                className="flex flex-col gap-3 rounded-md border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                      {label}
                    </span>
                    {summary ? (
                      <>
                        <Badge variant="gold">{summary.labelName}</Badge>
                        <Badge variant="muted">{formatGameDate(summary.date)}</Badge>
                      </>
                    ) : (
                      <Badge variant="outline">Empty</Badge>
                    )}
                  </div>

                  {summary ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                      <span>Boss: {summary.managerName}</span>
                      <span className="text-gold">{formatPeso(summary.cash)}</span>
                      <span className="text-teal">{summary.labelFame} Fame</span>
                      <span>{summary.rosterSize} MCs</span>
                      <span>{formatPlayTime(summary.playTimeSeconds)}</span>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No career stored in this slot yet.</p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {!loadOnly && state && !isAuto && (
                    <Button variant="primary" size="xs" onClick={() => handleSave(id)}>
                      <Save />
                      Save
                    </Button>
                  )}
                  {summary && (
                    <Button variant="teal" size="xs" onClick={() => handleLoad(id)}>
                      <FolderOpen />
                      Load
                    </Button>
                  )}
                  {summary &&
                    (confirmDelete === id ? (
                      <div className="flex items-center gap-1">
                        <Button variant="destructive" size="xs" onClick={() => handleDelete(id)}>
                          Confirm
                        </Button>
                        <Button variant="ghost" size="xs" onClick={() => setConfirmDelete(null)}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="xs"
                        aria-label={`Delete ${label}`}
                        onClick={() => setConfirmDelete(id)}
                      >
                        <Trash2 className="text-crimson" />
                      </Button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
