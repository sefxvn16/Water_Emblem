/// <reference types="vite/client" />
// Must stay the first import: names and pictures from the content pack are
// written into the game data before anything else reads it (PLAN item 183).
import './content/contentBoot';
import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { defaultRNG } from './core/combat/rng';
import { STAGE_PLAY_KEY, registerStage } from './core/data/customStage';
import { browserWatchHost, startAccountWatch } from './account/accountWatch';

// On the hosted site, a locked or signed-out Darkoi account stops the game (PLAN item 184).
if (import.meta.env.PROD) startAccountWatch(browserWatchHost(window));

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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* `/?editor` opens the stage editor (PLAN item 180) instead of the game. */}
    {new URLSearchParams(window.location.search).has('editor')
      ? <Suspense fallback={null}><StageEditor /></Suspense>
      : new URLSearchParams(window.location.search).has('admin')
        // `/?admin` opens the content admin page (PLAN item 183).
        ? <Suspense fallback={null}><ContentAdmin /></Suspense>
      : stageError !== null
        ? <p role="alert" style={{ color: '#fff', padding: 24, fontFamily: 'system-ui, sans-serif' }}>Không mở được màn: {stageError}</p>
        : <App />}
  </React.StrictMode>
);
