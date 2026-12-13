// Cloud saves on the title screen (PLAN item 215): sign in with Darkoi, see the sync,
// and choose a copy when the device and the cloud both changed a file.
import React, { useEffect, useState } from 'react';
import { cloudSync } from '../account/cloudBoot';
import { LOGIN_URL, type CloudStatus, type SaveMeta } from '../account/cloudSync';
import { saveSlotLabel } from '../storage/saveSlots';
import { chapters } from '../core/data/chapterData';

const box: React.CSSProperties = {
  display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end', maxWidth: '420px',
  fontSize: '12px', color: '#cbd5e1', textAlign: 'right',
};
const button: React.CSSProperties = {
  padding: '6px 12px', backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.2)',
  borderRadius: '16px', color: '#e2e8f0', fontSize: '12px', cursor: 'pointer', textDecoration: 'none',
};

const describe = (meta: SaveMeta): string => {
  const chapter = chapters[meta.chapterId]?.name ?? meta.chapterId;
  return `${chapter}, turn ${meta.turnNumber}, saved ${new Date(meta.timestamp).toLocaleString()}`;
};

export const CloudSavePanel: React.FC = () => {
  const [status, setStatus] = useState<CloudStatus>(cloudSync.current);
  useEffect(() => cloudSync.subscribe(setStatus), []);

  if (status.state === 'unavailable' || status.state === 'checking') return null;

  return (
    <div style={box} data-testid="cloud-save-panel">
      {status.state === 'not-configured' && <span>Cloud saves are not set up on this site. Saves stay on this device.</span>}
      {status.state === 'offline' && <span>Darkoi accounts cannot be reached. Saves stay on this device.</span>}
      {status.state === 'signed-out' && (
        <>
          <a href={LOGIN_URL} style={button}>☁ Sign in with Darkoi to keep saves in the cloud</a>
          <span>Optional. Without it, saves stay on this device.</span>
        </>
      )}
      {status.state === 'active' && (
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <span>☁ Signed in as {status.handle || 'Darkoi player'}</span>
          <button type="button" style={button} disabled={status.busy} onClick={() => void cloudSync.syncAll()}>Sync now</button>
          <button type="button" style={button} onClick={() => void cloudSync.signOut()}>Sign out</button>
        </div>
      )}
      {status.message && <span role="status">{status.message}</span>}
      {status.conflicts.map((c) => (
        <div key={c.slot} role="alertdialog" aria-label={`Choose a copy of ${saveSlotLabel(c.slot)}`}
          style={{ border: '1px solid #facc15', borderRadius: '8px', padding: '8px', background: 'rgba(15,23,42,0.9)', textAlign: 'left' }}>
          <div style={{ fontWeight: 700, color: '#facc15' }}>{saveSlotLabel(c.slot)} changed on this device and in the cloud. Which copy do you keep?</div>
          <div>This device: {describe(c.local)}</div>
          <div>Cloud: {describe(c.cloud)}</div>
          <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
            <button type="button" style={button} onClick={() => void cloudSync.resolve(c.slot, 'device')}>Keep this device's copy</button>
            <button type="button" style={button} onClick={() => void cloudSync.resolve(c.slot, 'cloud')}>Use the cloud copy</button>
          </div>
        </div>
      ))}
    </div>
  );
};
