/// <reference types="vite/client" />
// Entry point. On the hosted site the admin record (names, pictures, numbers) is read from
// the server first, then the game loads, so the record is in the data before any game module
// reads it (PLAN item 210). With no server (local dev, browser tests) the game starts as before.
import { loadServerPack } from './content/serverPack';

void loadServerPack((input, init) => window.fetch(input, init)).finally(() => import('./appMain'));
