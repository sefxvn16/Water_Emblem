/// <reference types="vite/client" />
import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { defaultRNG } from './core/combat/rng';

// ?seed=<int> makes combat RNG reproducible for browser tests (dev server only).
const seedParam = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('seed') : null;
if (seedParam !== null && /^-?\d+$/.test(seedParam)) {
  defaultRNG.setSeed(Number(seedParam));
}

// Loaded only on `/?editor`, so the game bundle does not carry the editor.
const StageEditor = lazy(() => import('./ui/stageEditor/StageEditor'));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* `/?editor` opens the stage editor (PLAN item 180) instead of the game. */}
    {new URLSearchParams(window.location.search).has('editor') ? <Suspense fallback={null}><StageEditor /></Suspense> : <App />}
  </React.StrictMode>
);
