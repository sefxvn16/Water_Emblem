/// <reference types="vite/client" />
// The game itself, loaded by main.tsx once the admin record has been read (PLAN item 210).
// Must stay the first import: names, pictures and numbers from the packs are
// written into the game data before anything else reads it (PLAN items 183, 210).
import './content/contentBoot';
import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { defaultRNG } from './core/combat/rng';
import { STAGE_PLAY_KEY, registerStage } from './core/data/customStage';
import { ADMIN_PATH } from './content/adminPaths';
import { startCloudSync } from './account/cloudBoot';
import { startSaveBackups } from './storage/saveBackups';

// ?seed=<int> makes combat RNG reproducible for browser tests (dev server only).
const seedParam = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('seed') : null;
if (seedParam !== null && /^-?\d+$/.test(seedParam)) {
  defaultRNG.setSeed(Number(seedParam));
}

// `/?play-stage` opens the stage saved by the editor's Play button (PLAN item 181).
let stageError: string | null = null;
if (new URLSearchParams(window.location.search).has('play-stage')) {
  try {
    const saved = window.localStorage.getItem(STAGE_PLAY_KEY);
    if (saved === null) throw new Error('Không tìm thấy màn để chơi thử. Mở trình sửa (/?editor) rồi bấm Chơi thử.');
    registerStage(JSON.parse(saved));
  } catch (error) {
    stageError = error instanceof Error ? error.message : String(error);
  }
}

// Loaded only on `/?editor`, so the game bundle does not carry the editor.
const StageEditor = lazy(() => import('./ui/stageEditor/StageEditor'));
const ContentAdmin = lazy(() => import('./ui/contentAdmin/ContentAdmin'));

// The admin page lives at `/admin`, where Cloudflare Access guards it on the hosted site (PLAN item 210).
// `/?admin` still opens it locally; on the hosted site it moves to `/admin`.
const wantsAdmin = window.location.pathname === ADMIN_PATH || new URLSearchParams(window.location.search).has('admin');
if (import.meta.env.PROD && wantsAdmin && window.location.pathname !== ADMIN_PATH) window.location.replace(ADMIN_PATH);

// Cloud saves start only for the hosted game itself, not the editor, the admin page or `npm run dev`,
// which has no /auth/check to ask (PLAN item 215).
const playingGame = import.meta.env.PROD && !new URLSearchParams(window.location.search).has('editor') && !wantsAdmin && stageError === null;
if (playingGame) startCloudSync();
// The device keeps the last copies of each save file wherever the game runs (PLAN item 217).
if (!wantsAdmin) startSaveBackups();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* `/?editor` opens the stage editor (PLAN item 180) instead of the game. */}
    {new URLSearchParams(window.location.search).has('editor')
      ? <Suspense fallback={null}><StageEditor /></Suspense>
      : wantsAdmin
        // `/admin` (or `/?admin` locally) opens the content admin page (PLAN items 183, 210).
        ? <Suspense fallback={null}><ContentAdmin /></Suspense>
      : stageError !== null
        ? <p role="alert" style={{ color: '#fff', padding: 24, fontFamily: 'system-ui, sans-serif' }}>Không mở được màn: {stageError}</p>
        : <App />}
  </React.StrictMode>
);
