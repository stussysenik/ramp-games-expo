/**
 * hoops.tsx — Ramp Hoops placeholder.
 *
 * The web arcade's flick-to-shoot 3D basketball is already gesture-native (the
 * swipe IS the shot), so it ports cleanly onto the same r3f rig — that's the
 * next milestone. This keeps the /hoops deep-link live in the meantime.
 */
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { C, S, R, FW, TRACK_WIDE } from '../src/theme';

export default function HoopsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <Text style={[styles.glyph, { color: C.orange }]}>◓</Text>
      <Text style={styles.title}>Ramp Hoops</Text>
      <Text style={styles.sub}>flick-to-shoot · dropping next</Text>
      <Pressable style={styles.cue} onPress={() => router.replace('/')}>
        <Text style={styles.cueText}>‹ back to the arcade</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0c0b12', alignItems: 'center', justifyContent: 'center', padding: S.s5 },
  glyph: { fontSize: 64, fontWeight: FW.display },
  title: { color: C.paper, fontSize: 28, fontWeight: FW.display, marginTop: S.s3 },
  sub: { color: C.inkSoft, fontSize: 13, fontWeight: FW.med, letterSpacing: TRACK_WIDE, marginTop: S.s2 },
  cue: { marginTop: S.s6, paddingVertical: S.s3, paddingHorizontal: S.s5, borderRadius: R.pill, borderWidth: 2, borderColor: C.lime },
  cueText: { color: C.lime, fontSize: 15, fontWeight: FW.bold },
});
