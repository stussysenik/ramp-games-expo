/**
 * ping.tsx — the Ramp Ping screen (table tennis). Composes three layers,
 * bottom → top, exactly like the other cabinets:
 *   1. <Canvas>      the r3f/native table (PingScene drives the sim loop)
 *   2. gesture View  the full-surface swipe catcher (swingGesture)
 *   3. <PingHud>     the responsive, zero-overlap game UI
 *
 * The frame channel (windowFrac/slowmo/shake) is owned here and bound to the
 * store so the timing bar drains on the UI thread with zero React work.
 */
import { useCallback, useEffect } from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import { Canvas } from '@react-three/fiber/native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import PingScene from '../src/scene/PingScene';
import PingHud from '../src/components/PingHud';
import { useSwingGesture } from '../src/lib/input/swingGesture';
import { ping } from '../src/lib/game/pingStore';
import { RIG } from '../src/scene/rig';
import { C } from '../src/theme';

export default function PingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const windowFrac = useSharedValue(0);
  const slowmo = useSharedValue(0);
  const shake = useSharedValue(0);

  useEffect(() => {
    ping.bindFrameChannel({ windowFrac, slowmo, shake });
    return () => ping.unbindFrameChannel();
  }, [windowFrac, slowmo, shake]);

  const onSwing = useCallback((aim: number) => ping.swing(aim), []);
  const gesture = useSwingGesture({ onSwing });

  const goHome = useCallback(() => router.replace('/'), [router]);

  return (
    <View style={styles.root}>
      <Canvas
        shadows
        camera={{ fov: RIG.fov, position: [0, 13, 23], near: 0.1, far: 200 }}
        gl={{ antialias: true }}
      >
        <PingScene />
      </Canvas>

      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} />
      </GestureDetector>

      <PingHud windowFrac={windowFrac} onHome={goHome} />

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
