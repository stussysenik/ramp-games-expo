/**
 * shootGesture.ts — the flick-to-shoot recogniser for Ramp Hoops.
 *
 * One drag IS the shot. The whole interaction runs on the UI thread (a
 * gesture-handler Pan worklet) so the power/aim gauge tracks the finger with
 * zero JS-bridge lag:
 *
 *   · vertical drag UP   → power   (how hard / far the ball is launched)
 *   · horizontal drag    → aim     (lateral placement, to chase a drifting rim)
 *
 * The live values are written straight into caller-owned shared values
 * (`power`, `aim`, `dragging`) which the HUD gauge reads via useAnimatedStyle —
 * the scene/store never see the in-progress drag. On release we hand the final
 * power/aim to JS (`onShoot`); a barely-moved release is a tap (start the run).
 */
import { useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue, runOnJS, type SharedValue } from 'react-native-reanimated';

const POWER_RANGE = 220; // px of upward travel that maps to full power
const AIM_RANGE = 150; //   px of sideways travel that maps to full aim
const TAP_SLOP = 14; //     px below which a release counts as a tap

export interface ShootGestureChannel {
  power: SharedValue<number>; //    live 0 → 1
  aim: SharedValue<number>; //      live -1 → 1
  dragging: SharedValue<number>; // 1 while a drag is in progress
}

export interface ShootGestureCallbacks {
  onShoot: (power: number, aim: number) => void;
  onTap: () => void;
}

export function useShootGesture(
  { power, aim, dragging }: ShootGestureChannel,
  { onShoot, onTap }: ShootGestureCallbacks,
) {
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);

  return useMemo(() => {
    return Gesture.Pan()
      .minDistance(1)
      .onBegin((e) => {
        'worklet';
        sx.value = e.x;
        sy.value = e.y;
        power.value = 0;
        aim.value = 0;
        dragging.value = 1;
      })
      .onUpdate((e) => {
        'worklet';
        const up = sy.value - e.y; // dragging up is positive
        const side = e.x - sx.value;
        power.value = Math.max(0, Math.min(1, up / POWER_RANGE));
        aim.value = Math.max(-1, Math.min(1, side / AIM_RANGE));
      })
      .onEnd((e) => {
        'worklet';
        const up = sy.value - e.y;
        const side = e.x - sx.value;
        dragging.value = 0;
        if (Math.hypot(side, up) < TAP_SLOP) {
          runOnJS(onTap)();
          return;
        }
        const p = Math.max(0, Math.min(1, up / POWER_RANGE));
        const a = Math.max(-1, Math.min(1, side / AIM_RANGE));
        runOnJS(onShoot)(p, a);
      })
      .onFinalize(() => {
        'worklet';
        dragging.value = 0;
      });
    // shared values are stable refs; callbacks captured once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onShoot, onTap]);
}
