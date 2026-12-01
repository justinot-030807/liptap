import { useEffect, useRef, useState } from 'react';
import { Save, FolderOpen, Trash2, Download, Upload, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useGame } from '@/engine';
import { audioEngine } from '@/audio';
import type { SaveSlotId, SaveSlotSummary } from '@/types/game';
import { loadFromSlot } from '@/engine/persistence';
import { formatPeso } from '@/lib/utils';
import { Modal, Button, Badge } from '@/components/ui';
import { formatGameDate, formatPlayTime } from '@/components/ui/gameLabels';
import { useText } from '@/i18n';
import { ContextTip } from '@/components/ui/ContextTip';
import { ListFeedback } from '@/components/ui/ListFeedback';

const SLOTS: SaveSlotId[] = ['auto', 'slot-1', 'slot-2', 'slot-3'];

export function readSaveList(listSaves: () => SaveSlotSummary[]) {
  const saves = listSaves();
  const bySlot = new Map(saves.map((save) => [save.slotId, save]));
  const broken = new Set(SLOTS.filter((id) => {
    if (bySlot.has(id)) return false;
    const result = loadFromSlot(id);
    return !result.ok && result.code !== 'not_found';
  }));
  return { saves, bySlot, broken };
}

export interface SaveLoadModalProps {
  open: boolean;
  onClose: () => void;
  /** True when opened from TitleScreen (hides Save & Export buttons). */
  loadOnly?: boolean;
}

export function SaveLoadModal({ open, onClose, loadOnly = false }: SaveLoadModalProps) {
  const t = useText();
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);
  const fileRef = useRef<HTMLInputElement>(null);

  const [refreshTick, setRefreshTick] = useState(0);
  const [slots, setSlots] = useState<ReturnType<typeof readSaveList> | null>(null);
  const [listError, setListError] = useState(false);
  const [importing, setImporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<SaveSlotId | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) {
      setSlots(null);
      setListError(false);
      setConfirmDelete(null);
      setFeedback(null);
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        setSlots(readSaveList(actions.listSaves));
        setListError(false);
      } catch {
        setListError(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [actions, open, refreshTick]);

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
    setImporting(true);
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
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('saves')}
      description="Manage local browser slots or back up your label as JSON."
      size="lg"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {!loadOnly && state && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download />
                {t('exportSave')}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={importing}
              onClick={() => {
                audioEngine.playSfx('click');
                fileRef.current?.click();
              }}
            >
              <Upload />
              {t(importing ? 'importing' : 'importSave')}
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
            {t('close')}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <ContextTip topic={t('saves')}>{t('tipSaves')}</ContextTip>
        {((!slots && !listError) || importing) && <ListFeedback kind="loading" />}
        {(listError || Boolean(slots?.broken.size)) && (
          <ListFeedback kind="error" retry={() => setRefreshTick((n) => n + 1)}>{t('brokenSaves')}</ListFeedback>
        )}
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

        {slots && <div className="grid gap-2.5">
          {SLOTS.map((id, index) => {
            const summary = slots.bySlot.get(id);
            const corrupt = slots.broken.has(id);
            const isAuto = id === 'auto';
            const label = isAuto ? t('autoSlot') : t('saveSlot', { number: index });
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
                      !corrupt && <Badge variant="outline">{t('empty')}</Badge>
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
                    <p className="text-xs text-muted-foreground">{t(corrupt ? 'brokenSaves' : 'emptySlot')}</p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {!loadOnly && state && !isAuto && (
                    <Button variant="primary" size="xs" onClick={() => handleSave(id)}>
                      <Save />
                      {t('save')}
                    </Button>
                  )}
                  {summary && (
                    <Button variant="teal" size="xs" onClick={() => handleLoad(id)}>
                      <FolderOpen />
                      {t('load')}
                    </Button>
                  )}
                  {(summary || corrupt) &&
                    (confirmDelete === id ? (
                      <div className="flex items-center gap-1">
                        <Button variant="destructive" size="xs" onClick={() => handleDelete(id)}>
                          {t('confirm')}
                        </Button>
                        <Button variant="ghost" size="xs" onClick={() => setConfirmDelete(null)}>
                          {t('cancel')}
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
        </div>}
      </div>
    </Modal>
  );
}
