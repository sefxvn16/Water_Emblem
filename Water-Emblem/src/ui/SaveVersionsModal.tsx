// Older copies of one save file (PLAN item 217): the last saves kept on this device and,
// for a signed-in player, in the cloud. Restoring one saves it again as a new save, so the
// copy it replaces stays in the list and the restore itself can be undone.
import React, { useEffect, useState } from 'react';
import { cloudSync } from '../account/cloudBoot';
import { CLOUD_SLOTS, type CloudSlot } from '../account/cloudSync';
import { chapters } from '../core/data/chapterData';
import { deviceBackups, listBackups, mergeCopies, type Copy } from '../storage/saveBackups';
import { saveGameState } from '../storage/saveLoad';
import { saveSlotLabel } from '../storage/saveSlots';

interface Props {
  slotId: string;
  currentTimestamp: number | null;
  onClose: () => void;
  onRestored: (message: string) => void;
}

const isCloudSlot = (slot: string): slot is CloudSlot => (CLOUD_SLOTS as readonly string[]).includes(slot);
const button: React.CSSProperties = {
  padding: '6px 12px', backgroundColor: '#334155', border: '1px solid #475569', borderRadius: '6px',
  color: '#e2e8f0', fontSize: '12px', cursor: 'pointer',
};

export const SaveVersionsModal: React.FC<Props> = ({ slotId, currentTimestamp, onClose, onRestored }) => {
  const [copies, setCopies] = useState<Copy[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = saveSlotLabel(slotId);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const device = await listBackups(deviceBackups, slotId).catch(() => []);
      const cloud = isCloudSlot(slotId) ? await cloudSync.listVersions(slotId) : [];
      if (alive) setCopies(mergeCopies(device, cloud, currentTimestamp));
    })();
    return () => { alive = false; };
  }, [slotId, currentTimestamp]);

  const restore = async (copy: Copy) => {
    const when = new Date(copy.timestamp).toLocaleString();
    if (!window.confirm(`Put the copy saved ${when} back into ${name}? The copy there now is kept in this list.`)) return;
    setBusy(true);
    setError('');
    const data = copy.data ?? (isCloudSlot(slotId) ? await cloudSync.fetchVersion(slotId, copy.timestamp) : null);
    const ok = data ? await saveGameState(data, slotId) : false;
    setBusy(false);
    if (ok) onRestored(`${name} is back to the copy saved ${when}.`);
    else setError(data ? `Could not save ${name}. Nothing was changed.` : 'Could not read that copy. Nothing was changed.');
  };

  return (
    <div onClick={(e) => { e.stopPropagation(); onClose(); }} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(560px, 92vw)', maxHeight: '80vh', overflowY: 'auto', backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '10px', padding: '18px', color: '#e2e8f0' }}>
        <h3 style={{ margin: '0 0 4px 0', color: '#60a5fa' }}>Older copies of {name}</h3>
        <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#94a3b8' }}>
          The last saves of this file are kept so you can go back after a mistake or a broken save.
        </p>
        {copies === null && <p style={{ fontSize: '13px' }}>Loading…</p>}
        {copies?.length === 0 && <p style={{ fontSize: '13px' }}>No older copies yet. They appear after you save this file again.</p>}
        {copies?.map((c) => (
          <div key={c.timestamp} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '8px 0', borderTop: '1px solid #1e293b' }}>
            <div style={{ fontSize: '13px' }}>
              <div>{chapters[c.chapterId]?.name ?? c.chapterId}, turn {c.turnNumber}</div>
              <div style={{ color: '#94a3b8', fontSize: '12px' }}>{new Date(c.timestamp).toLocaleString()} · {c.where}</div>
            </div>
            <button disabled={busy} onClick={() => void restore(c)} style={button}>Restore</button>
          </div>
        ))}
        {error && <p style={{ color: '#fca5a5', fontSize: '12px' }}>{error}</p>}
        <div style={{ textAlign: 'right', marginTop: '12px' }}>
          <button onClick={onClose} style={button}>Close</button>
        </div>
      </div>
    </div>
  );
};
