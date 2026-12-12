// Entry point. The game itself is in appMain.tsx. On the hosted site the admin record is
// already in the page (server/contentApi.ts), and contentBoot.ts (the first thing appMain
// imports) writes it into the data before any game module reads it (PLAN item 210).
import './appMain';
