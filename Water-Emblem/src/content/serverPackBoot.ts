/// <reference types="vite/client" />
// On the hosted site, read the admin record before any game module runs (PLAN item 210).
// This file uses top-level await: every module that imports it (contentBoot.ts first)
// runs only after the server answered or the wait ran out. Local dev and the browser tests
// have no server, so they skip the request and the game starts with no delay.
import { loadServerPack } from './serverPack';

if (!import.meta.env.DEV) await loadServerPack((input, init) => window.fetch(input, init));
