/**
 * trickGestures.ts — the swipe-combo recogniser for Ramp Skate.
 *
 * This is the native replacement for the web build's clunky soft keyboard. The
 * whole interaction is "flick a direction" — a token vocabulary the player
 * chains during the slow-mo trick window:
 *
 *   ↑ pop   ← flip   → heel   ↓ shuv   ↻/↺ spin
 *
 * Classification runs entirely on the UI thread (a gesture-handler Pan worklet),
 * so flicks register with zero JS-bridge lag — the "snappy, not clunky" feel.
 * Each finger press→move→release is ONE token, so combos are just fast
 * successive flicks. The only curved gesture is the spin, detected robustly by
 * ARC CURVATURE (path length ≫ straight-line distance) rather than a fragile
 * circle-trace, with the turn direction from the accumulated cross-product.
 */
import { useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue, runOnJS } from 'react-native-reanimated';
import type { GestureToken } from '../game/tricks';

const MIN_FLICK = 26; //   px of straight travel for a flick to count
const MIN_ARC_LEN = 130; // px of path length before a curve can be a spin
const ARC_RATIO = 1.7; //  pathLen / straightDist above which it's an arc, not a flick

export interface TrickGestureCallbacks {
  onToken: (t: GestureToken) => void;
  /** a tap (no real travel) — used to start a run from the ready screen */
  onTap: () => void;
}

/**
 * Build the composed gesture for the full-surface play layer. Wrap a
 * `<GestureDetector>` around a flex-filling transparent View with this.
 */
export function useTrickGestures({ onToken, onTap }: TrickGestureCallbacks) {
  // Per-gesture scratch (UI thread). Reset on each press.
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const lastX = useSharedValue(0);
  const lastY = useSharedValue(0);
  const prevDX = useSharedValue(0);
  const prevDY = useSharedValue(0);
  const pathLen = useSharedValue(0);
  const crossSum = useSharedValue(0);
  const haveSeg = useSharedValue(0);

  return useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(1)
      .onBegin((e) => {
        'worklet';
        sx.value = e.x;
        sy.value = e.y;
        lastX.value = e.x;
        lastY.value = e.y;
        prevDX.value = 0;
        prevDY.value = 0;
        pathLen.value = 0;
        crossSum.value = 0;
        haveSeg.value = 0;
      })
      .onUpdate((e) => {
        'worklet';
        const cdx = e.x - lastX.value;
        const cdy = e.y - lastY.value;
        const seg = Math.hypot(cdx, cdy);
        if (seg < 0.5) return; // ignore micro-jitter so curvature stays clean
        pathLen.value += seg;
        if (haveSeg.value === 1) {
          // signed turning: + / - distinguishes the two spin directions
          crossSum.value += prevDX.value * cdy - prevDY.value * cdx;
        }
        prevDX.value = cdx;
        prevDY.value = cdy;
        lastX.value = e.x;
        lastY.value = e.y;
        haveSeg.value = 1;
      })
      .onEnd((e) => {
        'worklet';
        const ndx = e.x - sx.value;
        const ndy = e.y - sy.value;
        const straight = Math.hypot(ndx, ndy);

        // A barely-moved release is a tap (start the run from ready).
        if (straight < MIN_FLICK && pathLen.value < MIN_ARC_LEN) {
          runOnJS(onTap)();
          return;
        }

        // Curved swipe → spin. Arc if the finger travelled much further than the
        // straight-line displacement (it curled around).
        const ratio = pathLen.value / Math.max(straight, 1);
        if (pathLen.value > MIN_ARC_LEN && ratio > ARC_RATIO) {
          // screen y is down; crossSum<0 reads as a clockwise swirl.
          runOnJS(onToken)(crossSum.value < 0 ? 'spinCW' : 'spinCCW');
          return;
        }

        // Otherwise a cardinal flick — dominant axis wins.
        if (straight < MIN_FLICK) return;
        if (Math.abs(ndy) >= Math.abs(ndx)) {
          runOnJS(onToken)(ndy < 0 ? 'pop' : 'shuv');
        } else {
          runOnJS(onToken)(ndx < 0 ? 'flipL' : 'flipR');
        }
      });

    return pan;
    // shared values are stable refs; callbacks captured once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onToken, onTap]);
}
