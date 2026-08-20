/**
 * index.tsx — the arcade Home hub (the "front door"), in a LIGHT poster-paper
 * design: warm paper ground, crisp ink type, hard accent edges per cabinet.
 * A small village of finance games in one 2.5D house style; tap a cabinet to
 * drop in. Deep-links map to /skate, /hoops and /ping just like the web router.
 */
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { C, S, R, FW, TRACK_WIDE } from '../src/theme';

interface Cabinet {
  slug: '/skate' | '/hoops' | '/ping';
  name: string;
  ramp: string;
  primitive: string;
  accent: string;
  glyph: string;
  hero?: boolean;
}

const CABINETS: Cabinet[] = [
  { slug: '/hoops', name: 'Ramp Hoops', ramp: 'Bill Pay', primitive: 'aim · power · nothing but net', accent: C.orange, glyph: '◓', hero: true },
  { slug: '/ping', name: 'Ramp Ping', ramp: 'Reconcile', primitive: 'timing · placement · rally', accent: C.blue, glyph: '◑' },
  { slug: '/skate', name: 'Ramp Skate', ramp: 'Expense', primitive: 'timing · completion', accent: C.pink, glyph: '◣' },
];

export default function Home() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + S.s6, paddingBottom: insets.bottom + S.s6 },
        ]}
      >
        <Text style={styles.mark}>◣ RAMP</Text>
        <Text style={styles.title}>Pocket Arcade</Text>
        <Text style={styles.tagline}>finance games on the timeless primitives —{'\n'}probability · timing · completion</Text>

        <View style={styles.cabinets}>
          {CABINETS.map((c) => (
            <Pressable
              key={c.slug}
              style={({ pressed }) => [styles.cabinet, { borderColor: c.accent }, pressed && styles.cabinetPressed]}
              onPress={() => router.push(c.slug)}
            >
              <View style={[styles.glyphWrap, { backgroundColor: c.accent }]}>
                <Text style={styles.cabGlyph}>{c.glyph}</Text>
              </View>
              <View style={styles.cabBody}>
                <View style={styles.cabNameRow}>
                  <Text style={styles.cabName}>{c.name}</Text>
                  {c.hero ? <Text style={[styles.heroTag, { backgroundColor: c.accent }]}>headliner</Text> : null}
                </View>
                <Text style={styles.cabPrimitive}>{c.primitive}</Text>
              </View>
              <View style={[styles.cabPill, { borderColor: c.accent }]}>
                <Text style={[styles.cabPillText, { color: c.accent }]}>{c.ramp}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        <Text style={styles.credit}>a creative-producer audition by stüssy senik</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper },
  scroll: { paddingHorizontal: S.s5, alignItems: 'center' },
  mark: { color: C.limeDeep, fontSize: 34, fontWeight: FW.display, letterSpacing: TRACK_WIDE },
  title: { color: C.ink, fontSize: 30, fontWeight: FW.display, marginTop: S.s2 },
  tagline: { color: C.inkSoft, fontSize: 13, fontWeight: FW.med, textAlign: 'center', marginTop: S.s3, lineHeight: 19 },
  cabinets: { width: '100%', maxWidth: 440, marginTop: S.s6, gap: S.s4 },
  cabinet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.s4,
    padding: S.s4,
    borderRadius: R.r4,
    borderWidth: 2,
    backgroundColor: '#ffffff',
    // hard offset poster shadow
    shadowColor: C.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 0,
    elevation: 3,
  },
  cabinetPressed: { transform: [{ translateX: 2 }, { translateY: 2 }], shadowOffset: { width: 2, height: 2 } },
  glyphWrap: { width: 52, height: 52, borderRadius: R.r3, alignItems: 'center', justifyContent: 'center' },
  cabGlyph: { fontSize: 30, fontWeight: FW.display, color: C.paper },
  cabBody: { flex: 1 },
  cabNameRow: { flexDirection: 'row', alignItems: 'center', gap: S.s2, flexWrap: 'wrap' },
  cabName: { color: C.ink, fontSize: 19, fontWeight: FW.display },
  heroTag: { color: C.paper, fontSize: 9, fontWeight: FW.bold, letterSpacing: 0.5, textTransform: 'uppercase', paddingVertical: 2, paddingHorizontal: 6, borderRadius: R.pill, overflow: 'hidden' },
  cabPrimitive: { color: C.inkSoft, fontSize: 12, fontWeight: FW.med, marginTop: 3 },
  cabPill: { paddingVertical: 4, paddingHorizontal: S.s3, borderRadius: R.pill, borderWidth: 1.5 },
  cabPillText: { fontSize: 11, fontWeight: FW.bold, letterSpacing: 0.5 },
  credit: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med, marginTop: S.s6, textAlign: 'center' },
});
