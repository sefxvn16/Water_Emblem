// Entry point. The game itself is in appMain.tsx. On the hosted site, contentBoot.ts (the
// first thing appMain imports) waits for the admin record through serverPackBoot.ts, so the
// record is in the data before any game module reads it (PLAN item 210).
import './appMain';
