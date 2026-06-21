/**
 * tricks.ts — the trick "dictionary" for Ramp Skate (ported from the web arcade).
 *
 * Each trick is pure data describing rotations on three independent axes:
 *   - flip : board roll  (kickflip / heelflip)
 *   - spin : body vertical spin (180 / 360 / 540)
 *   - shuv : board yaw   (shuvit / bigspin)
 *
 * THE MOBILE REDESIGN: the web version made you *type* the trick name on a
 * clunky soft keyboard. Here every trick is instead a SWIPE COMBO derived from
 * its flip/spin/shuv signature (see `deriveCombo`) — harder tricks need more
 * swipes, which is what makes the run exciting on a phone. Keeping tricks as
 * data means the HUD, the matcher and the 3D animation all read one source of
 * truth: add a row and its gesture combo, chip and animation appear for free.
 */

export type GestureToken = 'flipL' | 'flipR' | 'spinCW' | 'spinCCW' | 'shuv' | 'pop';

/** HUD glyph + short label for each gesture token (the arrow prompts). */
export const TOKEN_META: Record<GestureToken, { glyph: string; label: string }> = {
  flipL: { glyph: '←', label: 'flip' },
  flipR: { glyph: '→', label: 'heel' },
  spinCW: { glyph: '↻', label: 'spin' },
  spinCCW: { glyph: '↺', label: 'spin' },
  shuv: { glyph: '↓', label: 'shuv' },
  pop: { glyph: '↑', label: 'pop' },
};

export interface Trick {
  /** stable id (was the typed name in the web build) */
  name: string;
  /** how it reads on the HUD */
  label: string;
  /** base score before the combo multiplier */
  points: number;
  /** full board flips (roll axis) over the air */
  flip: number;
  /** full body spins (vertical axis) over the air */
  spin: number;
  /** full shuvit rotations (board yaw) over the air */
  shuv: number;
  /** seconds of air time the animation lasts */
  air: number;
  /** accent color used for the flash + trail tint */
  color: string;
  /** difficulty tier, drives the chip styling */
  tier: 1 | 2 | 3;
  /** shown as a tappable chip in the curated dock set */
  hero: boolean;
}

// Knicks-coded heat ladder: tier 1 rides team blue, tier 2 ignites orange,
// tier 3 peaks at flame-orange. Ramp lime stays the brand mark elsewhere.
const KNICKS_BLUE = '#1d8fe1';
const KNICKS_ORANGE = '#f58426';
const KNICKS_FLAME = '#ff5a1f';

export const TRICKS: Trick[] = [
  // ── tier 1 · blue · flow & foundation ───────────────────────────────────
  { name: 'ollie',       label: 'Ollie',         points: 100,  flip: 0,  spin: 0,    shuv: 0,   air: 0.6,  color: KNICKS_BLUE,   tier: 1, hero: true },
  { name: 'nollie',      label: 'Nollie',        points: 150,  flip: 0,  spin: 0,    shuv: 0,   air: 0.6,  color: KNICKS_BLUE,   tier: 1, hero: false },
  { name: 'shuvit',      label: 'Shuv-it',       points: 220,  flip: 0,  spin: 0,    shuv: 1,   air: 0.7,  color: KNICKS_BLUE,   tier: 1, hero: true },
  { name: 'fsshuv',      label: 'FS Shuv',       points: 240,  flip: 0,  spin: 0,    shuv: -1,  air: 0.7,  color: KNICKS_BLUE,   tier: 1, hero: false },
  { name: 'fs180',       label: 'FS 180',        points: 280,  flip: 0,  spin: 0.5,  shuv: 0,   air: 0.7,  color: KNICKS_BLUE,   tier: 1, hero: false },
  { name: 'bs180',       label: 'BS 180',        points: 280,  flip: 0,  spin: -0.5, shuv: 0,   air: 0.7,  color: KNICKS_BLUE,   tier: 1, hero: false },
  // ── tier 2 · orange · flips & spins ──────────────────────────────────────
  { name: 'kickflip',    label: 'Kickflip',      points: 400,  flip: 1,  spin: 0,    shuv: 0,   air: 0.8,  color: KNICKS_ORANGE, tier: 2, hero: true },
  { name: 'heelflip',    label: 'Heelflip',      points: 420,  flip: -1, spin: 0,    shuv: 0,   air: 0.8,  color: KNICKS_ORANGE, tier: 2, hero: true },
  { name: '360',         label: '360 Spin',      points: 500,  flip: 0,  spin: 1,    shuv: 0,   air: 0.9,  color: KNICKS_ORANGE, tier: 2, hero: true },
  { name: 'varial',      label: 'Varial Flip',   points: 650,  flip: 1,  spin: 0,    shuv: 1,   air: 0.9,  color: KNICKS_ORANGE, tier: 2, hero: false },
  { name: 'treflip',     label: 'Tre Flip',      points: 720,  flip: 1,  spin: 0,    shuv: 1,   air: 0.95, color: KNICKS_ORANGE, tier: 2, hero: true },
  { name: 'varialheel',  label: 'Varial Heel',   points: 680,  flip: -1, spin: 0,    shuv: 1,   air: 0.9,  color: KNICKS_ORANGE, tier: 2, hero: false },
  // ── tier 3 · flame · peak burn ───────────────────────────────────────────
  { name: 'hardflip',    label: 'Hardflip',      points: 750,  flip: 1,  spin: 0.5,  shuv: 0,   air: 0.95, color: KNICKS_FLAME,  tier: 3, hero: true },
  { name: 'bigspin',     label: 'Bigspin',       points: 900,  flip: 0,  spin: 1,    shuv: 1,   air: 1.0,  color: KNICKS_FLAME,  tier: 3, hero: true },
  { name: '540',         label: '540 McTwist',   points: 1100, flip: 0,  spin: 1.5,  shuv: 0,   air: 1.1,  color: KNICKS_FLAME,  tier: 3, hero: true },
  { name: 'impossible',  label: 'Impossible',    points: 1300, flip: 2,  spin: 0,    shuv: 0,   air: 1.1,  color: KNICKS_FLAME,  tier: 3, hero: true },
  { name: 'laserflip',   label: 'Laser Flip',    points: 1000, flip: -1, spin: 0,    shuv: 1,   air: 1.0,  color: KNICKS_FLAME,  tier: 3, hero: false },
  { name: 'gazelle',     label: 'Gazelle Spin',  points: 1400, flip: 1,  spin: 1,    shuv: 1,   air: 1.2,  color: KNICKS_FLAME,  tier: 3, hero: false },
  { name: '720',         label: '720',           points: 1450, flip: 0,  spin: 2,    shuv: 0,   air: 1.2,  color: KNICKS_FLAME,  tier: 3, hero: false },
  { name: '900',         label: '900',           points: 2000, flip: 0,  spin: 2.5,  shuv: 0,   air: 1.3,  color: KNICKS_FLAME,  tier: 3, hero: false },
];

/**
 * Derive a trick's swipe combo from its rotation signature. Order reads like
 * how the trick actually goes down: flip the board, scoop the shuv, carry the
 * spin, then POP to launch + land (the final upward flick is the commit, so
 * every trick — even a plain ollie — ends on ↑). Magnitudes round to a token
 * count (≥1 when nonzero); the non-pop length is capped so the longest names
 * still fit inside the slow-mo window.
 */
const MAX_PRE_POP = 4;
export function deriveCombo(t: Trick): GestureToken[] {
  const tokens: GestureToken[] = [];
  const count = (v: number) => (v === 0 ? 0 : Math.max(1, Math.round(Math.abs(v))));

  for (let i = 0; i < count(t.flip); i++) tokens.push(t.flip > 0 ? 'flipL' : 'flipR');
  for (let i = 0; i < count(t.shuv); i++) tokens.push('shuv');
  for (let i = 0; i < count(t.spin); i++) tokens.push(t.spin > 0 ? 'spinCW' : 'spinCCW');

  return [...tokens.slice(0, MAX_PRE_POP), 'pop'];
}

/** Precomputed combo per trick (stable; tricks are immutable). */
export const COMBO_BY_NAME = new Map(TRICKS.map((t) => [t.name, deriveCombo(t)]));

/** The curated subset rendered as tappable chips on the dock. */
export const HERO_TRICKS = TRICKS.filter((t) => t.hero);

/** Fast lookup by id. */
export const TRICK_BY_NAME = new Map(TRICKS.map((t) => [t.name, t]));
