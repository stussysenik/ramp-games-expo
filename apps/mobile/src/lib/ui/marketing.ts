/**
 * marketing.ts — the brand layer, ported from the web arcade. Deliberately
 * quiet but on-message: the game is the hero, Ramp is the vibe. The wink is
 * earned, not shouted ("get on ramp" / "time is money. land both.").
 */

export const CREDIT = 'stüssy senik';

/** Display-only pace-setters — "the desk next to you". Never written to the
 *  real board; real runs outrank these. Keeps the standings populated. */
export const RIVALS: Record<'skate' | 'hoops' | 'ping', { name: string; score: number }[]> = {
  skate: [
    { name: 'treasury', score: 1280 },
    { name: 'the intern', score: 940 },
    { name: 'controller', score: 760 },
    { name: 'sales floor', score: 520 },
  ],
  hoops: [
    { name: 'treasury', score: 4200 },
    { name: 'the intern', score: 2800 },
    { name: 'controller', score: 1900 },
    { name: 'sales floor', score: 1100 },
  ],
  ping: [
    { name: 'treasury', score: 2400 },
    { name: 'the intern', score: 1600 },
    { name: 'controller', score: 1050 },
    { name: 'sales floor', score: 640 },
  ],
};

/** Per-game front-of-house copy. The game is the hero; Ramp is the vibe. */
export const GAME_COPY = {
  skate: {
    title: 'Ramp · Skate',
    start: 'get on ramp',
    cue: 'tap to drop in',
    tagline: 'time is money. land both.',
    over: 'run over',
    by: `a creative-producer audition by ${CREDIT}`,
  },
  hoops: {
    title: 'Ramp · Hoops',
    start: 'take the shot',
    cue: 'drag to shoot',
    tagline: 'pay the bill. nothing but net.',
    over: 'buzzer',
    by: `a creative-producer audition by ${CREDIT}`,
  },
  ping: {
    title: 'Ramp · Ping',
    start: 'serve it up',
    cue: 'swipe to return',
    tagline: 'keep the rally. settle the score.',
    over: 'game over',
    by: `a creative-producer audition by ${CREDIT}`,
  },
} as const;

/** Back-compat alias for the skate HUD (was the only consumer). */
export const COPY = GAME_COPY.skate;
