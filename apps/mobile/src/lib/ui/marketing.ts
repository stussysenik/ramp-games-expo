/**
 * marketing.ts — the brand layer, ported from the web arcade. Deliberately
 * quiet but on-message: the game is the hero, Ramp is the vibe. The wink is
 * earned, not shouted ("get on ramp" / "time is money. land both.").
 */

export const CREDIT = 'stüssy senik';

/** Display-only pace-setters — "the desk next to you". Never written to the
 *  real board; real runs outrank these. Keeps the standings populated. */
export const RIVALS: Record<'skate' | 'hoops', { name: string; score: number }[]> = {
  skate: [
    { name: 'treasury', score: 1280 },
    { name: 'the intern', score: 940 },
    { name: 'controller', score: 760 },
    { name: 'sales floor', score: 520 },
  ],
  hoops: [
    { name: 'treasury', score: 38 },
    { name: 'the intern', score: 27 },
    { name: 'controller', score: 21 },
    { name: 'sales floor', score: 14 },
  ],
};

export const COPY = {
  title: 'Ramp · Skate',
  start: 'get on ramp',
  cue: 'tap to drop in',
  tagline: 'time is money. land both.',
  over: 'run over',
  by: `a creative-producer audition by ${CREDIT}`,
};
