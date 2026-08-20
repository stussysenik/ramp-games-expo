/**
 * hoops.tsx — the Ramp Hoops screen (the basketball cabinet, our hero game).
 * Composes three layers, bottom → top, exactly like the skate screen:
 *   1. <Canvas>      the r3f/native court (HoopsScene drives the sim loop)
 *   2. gesture View  the full-surface drag-to-shoot catcher (shootGesture)
 *   3. <HoopsHud>    the responsive, zero-overlap game UI
 *
 * The shared values (power/aim/dragging) are owned here and threaded to BOTH
 * the gesture recogniser (which writes them on the UI thread) and the HUD gauge
 * (which reads them) — so the power meter tracks the finger with zero React work.
 */
import { useCallback } from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import { Canvas } from '@react-three/fiber/native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import HoopsScene from '../src/scene/HoopsScene';
import HoopsHud from '../src/components/HoopsHud';
import { useShootGesture } from '../src/lib/input/shootGesture';
import { hoops } from '../src/lib/game/hoopsStore';
import { RIG } from '../src/scene/rig';
import { C } from '../src/theme';

export default function HoopsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const power = useSharedValue(0);
  const aim = useSharedValue(0);
  const dragging = useSharedValue(0);

  const onShoot = useCallback((p: number, a: number) => hoops.shoot(p, a), []);
  const onTap = useCallback(() => {
    if (hoops.phase === 'ready') hoops.start();
  }, []);
  const gesture = useShootGesture({ power, aim, dragging }, { onShoot, onTap });

  const goHome = useCallback(() => router.replace('/'), [router]);

  return (
    <View style={styles.root}>
      <Canvas
        shadows
        camera={{ fov: RIG.fov, position: [0, 6.5, 30], near: 0.1, far: 200 }}
        gl={{ antialias: true }}
      >
        <HoopsScene />
      </Canvas>

      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} />
      </GestureDetector>

      <HoopsHud power={power} aim={aim} dragging={dragging} onHome={goHome} />

      <Pressable
        style={[styles.back, { top: insets.top + 6, left: insets.left + 10 }]}
        onPress={goHome}
        hitSlop={12}
      >
        <Text style={styles.backText}>‹ arcade</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.sky },
  back: { position: 'absolute', paddingVertical: 4, paddingHorizontal: 8 },
  backText: { color: C.inkSoft, fontSize: 13, fontWeight: '700' },
});
