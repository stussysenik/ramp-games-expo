/**
 * @ramp/engine — the shared arcade engine.
 *
 * Everything platform-agnostic that the games stand on lives here and is
 * consumed as TS source by BOTH bundlers (Metro for mobile, Vite for web), so a
 * game is written once and runs on native and web.
 *
 * Extraction is incremental: the skate game's rig, gesture recogniser, store
 * pattern, HUD primitives, leaderboard client and beat clock move in here one
 * verified slice at a time (tracked in the project tasks). This entry is the
 * public surface; re-exports are added as each module lands.
 */

export const ENGINE_VERSION = '0.0.0';
