/// <reference types="vite/client" />
// Entry point for local dev and the browser tests. The game itself is in appMain.tsx.
// It is imported directly, so the game is on screen by the time the page has loaded, which the
// browser tests rely on. The hosted build starts from mainHosted.tsx instead (see vite.config.ts).
import './appMain';
