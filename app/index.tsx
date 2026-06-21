/**
 * index.tsx — the arcade Home hub (the "front door"). A small village of
 * finance games in one 2.5D house style; tap a cabinet to drop in. Deep-links
 * map to /skate and /hoops just like the web slug router.
 */
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { C, S, R, FW, TRACK_WIDE } from '../src/theme';

interface Cabinet {
  slug: '/skate' | '/hoops';
  name: string;
  ramp: string;
  primitive: string;
  accent: string;
  glyph: string;
  ready: boolean;
}

const CABINETS: Cabinet[] = [
  { slug: '/skate', name: 'Ramp Skate', ramp: 'Expense', primitive: 'timing · completion', accent: C.pink, glyph: '◣', ready: true },
  { slug: '/hoops', name: 'Ramp Hoops', ramp: 'Bill Pay', primitive: 'timing · probability', accent: C.orange, glyph: '◓', ready: true },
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
              <Text style={[styles.cabGlyph, { color: c.accent }]}>{c.glyph}</Text>
              <View style={styles.cabBody}>
                <Text style={styles.cabName}>{c.name}</Text>
                <Text style={styles.cabPrimitive}>{c.primitive}</Text>
              </View>
              <View style={[styles.cabPill, { backgroundColor: c.accent }]}>
                <Text style={styles.cabPillText}>{c.ramp}</Text>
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
  root: { flex: 1, backgroundColor: '#0c0b12' },
  scroll: { paddingHorizontal: S.s5, alignItems: 'center' },
  mark: { color: C.lime, fontSize: 34, fontWeight: FW.display, letterSpacing: TRACK_WIDE },
  title: { color: C.paper, fontSize: 28, fontWeight: FW.display, marginTop: S.s2 },
  tagline: { color: C.inkSoft, fontSize: 13, fontWeight: FW.med, textAlign: 'center', marginTop: S.s3, lineHeight: 19 },
  cabinets: { width: '100%', maxWidth: 440, marginTop: S.s6, gap: S.s4 },
  cabinet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.s4,
    padding: S.s4,
    borderRadius: R.r4,
    borderWidth: 2,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  cabinetPressed: { backgroundColor: 'rgba(255,255,255,0.10)', transform: [{ scale: 0.98 }] },
  cabGlyph: { fontSize: 38, fontWeight: FW.display },
  cabBody: { flex: 1 },
  cabName: { color: C.paper, fontSize: 19, fontWeight: FW.display },
  cabPrimitive: { color: C.inkSoft, fontSize: 12, fontWeight: FW.med, marginTop: 2 },
  cabPill: { paddingVertical: 4, paddingHorizontal: S.s3, borderRadius: R.pill },
  cabPillText: { color: C.ink, fontSize: 11, fontWeight: FW.bold, letterSpacing: 0.5 },
  credit: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med, marginTop: S.s6, textAlign: 'center' },
});
