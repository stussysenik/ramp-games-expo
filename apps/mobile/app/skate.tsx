/**
 * skate.tsx — the Ramp Skate screen. Composes three layers, bottom → top:
 *   1. <Canvas>     the r3f/native 2.5D world (SkateScene drives the sim loop)
 *   2. gesture View the full-surface swipe-combo catcher (trickGestures)
 *   3. <SkateHud>   the responsive, zero-overlap game UI
 *
 * The HUD is box-none, so its buttons catch taps while every other touch falls
 * through to the gesture catcher beneath it — taps and swipes never fight.
 */
import { useCallback, useEffect } from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import { Canvas } from '@react-three/fiber/native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as THREE from 'three';
import SkateScene from '../src/scene/SkateScene';
import SkateHud from '../src/components/SkateHud';
import { useTrickGestures } from '../src/lib/input/trickGestures';
import { skate } from '../src/lib/game/skateStore';
import { RIG } from '../src/scene/rig';
import { C } from '../src/theme';
import type { GestureToken } from '../src/lib/game/tricks';

export default function SkateScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // UI-thread animation channel: the store writes these every frame; the HUD
  // bar reads windowFrac via useAnimatedStyle — no React re-render per frame.
  const windowFrac = useSharedValue(0);
  const slowmo = useSharedValue(0);
  const shake = useSharedValue(0);

  useEffect(() => {
    skate.bindFrameChannel({ windowFrac, slowmo, shake });
    return () => skate.unbindFrameChannel();
  }, [windowFrac, slowmo, shake]);

  const onToken = useCallback((t: GestureToken) => skate.pushToken(t), []);
  const onTap = useCallback(() => {
    if (skate.phase === 'ready') skate.start();
  }, []);
  const gesture = useTrickGestures({ onToken, onTap });

  const goHome = useCallback(() => router.replace('/'), [router]);

  return (
    <View style={styles.root}>
      <Canvas
        shadows
        camera={{ fov: RIG.fov, position: [0, 10.5, 43], near: 0.1, far: 200 }}
        gl={{ antialias: true }}
      >
        <SkateScene />
      </Canvas>

      {/* full-surface swipe catcher (under the HUD) */}
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} />
      </GestureDetector>

      <SkateHud windowFrac={windowFrac} onHome={goHome} />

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
