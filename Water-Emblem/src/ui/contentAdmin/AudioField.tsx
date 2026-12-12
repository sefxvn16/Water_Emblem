// Sound field of the content admin page (PLAN item 183): listen to the current
// file, upload a small replacement, or type the path of a file in public/audio.
import { useState } from 'react';
import { MAX_AUDIO_CHARS } from '../../core/content/contentPack';
import { DS_COLORS } from '../designSystem';

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được tệp này.'));
    reader.readAsDataURL(file);
  });
}

interface Props {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}

export function AudioField({ label, value, onChange }: Props) {
  const [error, setError] = useState<string | null>(null);
  const isData = value.startsWith('data:');
  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {value && <audio controls preload="none" src={value} aria-label={`Nghe ${label}`} style={{ height: 32, maxWidth: 260 }} />}
      <input aria-label={label} value={isData ? '(tệp đã tải lên)' : value} readOnly={isData}
        onChange={(e) => onChange(e.target.value)} style={{ width: 260 }} />
      <label style={{ fontSize: 12, cursor: 'pointer' }}>Tải tệp (tối đa khoảng 1,5 MB)
        <input type="file" accept="audio/ogg,audio/mpeg,audio/wav,audio/webm,audio/mp4,.ogg,.mp3,.wav,.m4a,.webm"
          aria-label={`Tải tệp ${label}`} style={{ display: 'block', fontSize: 11, maxWidth: 200 }}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            try {
              const url = await readAsDataUrl(file);
              if (url.length > MAX_AUDIO_CHARS) throw new Error('Tệp lớn quá: hãy chép tệp vào public/audio rồi ghi đường dẫn, ví dụ /audio/bgm/nhac_moi.mp3.');
              onChange(url);
              setError(null);
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : String(caught));
            }
          }} />
      </label>
      {error && <span style={{ color: DS_COLORS.enemy, fontSize: 12 }}>{error}</span>}
    </span>
  );
}
