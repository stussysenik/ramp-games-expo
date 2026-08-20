/**
 * swingGesture.ts — the return-swing recogniser for Ramp Ping.
 *
 * One flick IS a return: the horizontal travel becomes the placement aim
 * (-1 left → +1 right). A barely-moved release is a straight return (aim 0),
 * which also serves to start a run from the ready screen. Everything runs on the
 * UI thread (a gesture-handler Pan worklet) so returns register with zero lag.
 */
import { useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue, runOnJS } from 'react-native-reanimated';

const AIM_RANGE = 120; // px of sideways travel mapped to full placement
const TAP_SLOP = 12; //  px below which a release is a straight return / start

export interface SwingGestureCallbacks {
  /** aim ∈ [-1,1]; a tap arrives as aim 0 */
  onSwing: (aim: number) => void;
}

export function useSwingGesture({ onSwing }: SwingGestureCallbacks) {
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);

  return useMemo(() => {
    return Gesture.Pan()
      .minDistance(1)
      .onBegin((e) => {
        'worklet';
        sx.value = e.x;
        sy.value = e.y;
      })
      .onEnd((e) => {
        'worklet';
        const dx = e.x - sx.value;
        const dy = e.y - sy.value;
        if (Math.hypot(dx, dy) < TAP_SLOP) {
          runOnJS(onSwing)(0);
          return;
        }
        const aim = Math.max(-1, Math.min(1, dx / AIM_RANGE));
        runOnJS(onSwing)(aim);
      });
    // shared values are stable refs; callback captured once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSwing]);
}
