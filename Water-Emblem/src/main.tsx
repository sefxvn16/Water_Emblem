/// <reference types="vite/client" />
// Entry point. The game itself is in appMain.tsx, whose first import is contentBoot.ts.
// On the hosted site the admin record is read from the server first, and only then is
// appMain loaded, so the record is in the data before any game module reads it (PLAN item 210).
// Local dev and the browser tests have no server: they skip the request.
// A top-level await inside contentBoot's imports would not do this: modules that do not import
// contentBoot (the game data) would then run before it, and the record would be applied too late.
import { loadServerPack } from './content/serverPack';

const ready: Promise<unknown> = import.meta.env.DEV ? Promise.resolve() : loadServerPack((input, init) => window.fetch(input, init));
void ready.then(() => import('./appMain'));
