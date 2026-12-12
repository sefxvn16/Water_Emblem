/// <reference types="vite/client" />
// Entry point of the hosted build (vite.config.ts swaps it in for main.tsx when building).
// The admin record is read from the server first, and only then is appMain loaded, so the
// record is in the data before any game module reads it (PLAN item 210). If no server answers
// within the wait, the game starts as before.
// A top-level await inside contentBoot's imports would not do this: modules that do not import
// contentBoot (the game data) would then run before it, and the record would be applied too late.
import { loadServerPack } from './content/serverPack';

void loadServerPack((input, init) => window.fetch(input, init)).finally(() => import('./appMain'));
