/**
 * SkateHud.tsx — the game UI layered over the GL canvas. A pure view over the
 * `skate` store (never simulates), switching on phase: ready / playing / over.
 *
 * THE REDESIGN MADE VISIBLE: when a trick window opens, the prompt shows the
 * trick's SWIPE COMBO as a row of arrow tokens (← ↓ ↻ ↑). Matched flicks light
 * up left-to-right; the next one pulses. You read the arrows and flick them —
 * no keyboard is ever summoned. The chips below are an always-on TAP fallback.
 *
 * ZERO-OVERLAP BY CONSTRUCTION: the playing overlay is a single flex column
 * (top stats · flexible center prompt · bottom dock) padded by the safe-area
 * insets, so the three zones can never collide on any screen or orientation —
 * the "pre-solved responsive" layout. Transient stickers (flash/bail) are
 * centered overlays but are time-exclusive with the prompt.
 */
import React, { useSyncExternalStore } from 'react';
import { View, Text, Pressable, TextInput, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { skate } from '../lib/game/skateStore';
import { HERO_TRICKS, TOKEN_META, COMBO_BY_NAME, type Trick } from '../lib/game/tricks';
import { COPY, RIVALS } from '../lib/ui/marketing';
import { C, S, R, FW, TRACK_WIDE } from '../theme';

const fmt = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export default function SkateHud({
  windowFrac,
  onHome,
}: {
  windowFrac: SharedValue<number>;
  onHome: () => void;
}) {
  const snap = useSyncExternalStore(skate.subscribe, skate.getSnapshot);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 380;

  if (snap.phase === 'ready') return <ReadyScreen insets={insets} board={snap.board} />;
  if (snap.phase === 'over') return <OverScreen snap={snap} onHome={onHome} insets={insets} />;

  // ── playing: the zero-overlap flex column ──────────────────────────────
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.fill,
        { paddingTop: insets.top + S.s2, paddingBottom: insets.bottom + S.s2 },
      ]}
    >
      {/* TOP zone — stats + the timed prompt live here so the skater's
          airborne trick in screen-center is never occluded. */}
      <View pointerEvents="box-none">
        <StatsBar snap={snap} compact={compact} />
        <Standings board={snap.board} liveScore={snap.score} />
        <View style={styles.promptSlot} pointerEvents="box-none">
          {snap.windowOpen && snap.target ? (
            <TrickPrompt
              target={snap.target}
              combos={snap.combos}
              progress={snap.comboProgress}
              miss={snap.inputStatus === 'miss'}
              windowFrac={windowFrac}
            />
          ) : snap.flash ? (
            <FlashSticker
              label={snap.flash.trick.label}
              gained={snap.flash.gained}
              mult={snap.flash.mult}
              color={snap.flash.trick.color}
            />
          ) : null}
        </View>
      </View>

      {/* CENTER zone — left clear for the skater; only the transient bail
          stamp flashes here (time-exclusive with an airborne trick). */}
      <View style={styles.center} pointerEvents="box-none">
        {snap.bail ? <BailSticker /> : null}
      </View>

      {/* BOTTOM zone */}
      <Dock target={snap.target} />
    </View>
  );
}

// ── top: score · combo · level · lives ────────────────────────────────────
function StatsBar({ snap, compact }: { snap: ReturnType<typeof skate.getSnapshot>; compact: boolean }) {
  return (
    <View style={[styles.stats, compact && { paddingHorizontal: S.s3 }]}>
      <Stat k="score" v={fmt(snap.score)} />
      <Stat k="combo" v={`×${Math.max(1, snap.combo)}`} hot={snap.combo > 1} />
      <Stat k="level" v={`${snap.level}`} hot={snap.level >= 4} />
      <View style={styles.stat}>
        <Text style={styles.statK}>lives</Text>
        <View style={styles.pips}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.pip, i >= snap.lives && styles.pipOut]} />
          ))}
        </View>
      </View>
    </View>
  );
}

function Stat({ k, v, hot }: { k: string; v: string; hot?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statK}>{k}</Text>
      <Text style={[styles.statV, hot && { color: C.pink }]}>{v}</Text>
    </View>
  );
}

// ── always-on standings: who you're chasing ───────────────────────────────
function Standings({ board, liveScore }: { board: { name: string; score: number }[]; liveScore: number }) {
  const rows = (board.length ? board : RIVALS.skate).slice(0, 1);
  const top = rows[0];
  if (!top) return null;
  const ahead = top.score - liveScore;
  return (
    <View style={styles.standings}>
      <Text style={styles.standingsText} numberOfLines={1}>
        chasing <Text style={styles.standingsWho}>{top.name}</Text>
        {ahead > 0 ? `  ·  ${fmt(ahead)} to catch` : '  ·  you lead'}
      </Text>
    </View>
  );
}

// ── center: the timed gesture-combo prompt ────────────────────────────────
function TrickPrompt({
  target,
  combos,
  progress,
  miss,
  windowFrac,
}: {
  target: Trick;
  combos: ReturnType<typeof COMBO_BY_NAME.get>;
  progress: number;
  miss: boolean;
  windowFrac: SharedValue<number>;
}) {
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: windowFrac.value }] }));
  const tokens = combos ?? ['pop'];
  return (
    <View style={[styles.prompt, { borderColor: target.color }, miss && styles.promptMiss]}>
      <Text style={styles.promptTag}>swipe it</Text>
      <Text style={[styles.promptWord, { color: target.color }]}>{target.label}</Text>
      <View style={styles.arrows}>
        {tokens.map((tok, i) => {
          const done = i < progress;
          const next = i === progress;
          return (
            <View
              key={i}
              style={[
                styles.arrow,
                done && { backgroundColor: target.color, borderColor: target.color },
                next && { borderColor: target.color, transform: [{ scale: 1.12 }] },
              ]}
            >
              <Text style={[styles.arrowGlyph, done && { color: C.ink }, next && { color: target.color }]}>
                {TOKEN_META[tok].glyph}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.bar}>
        <Animated.View style={[styles.barFill, { backgroundColor: target.color }, fillStyle]} />
      </View>
    </View>
  );
}

function FlashSticker({ label, gained, mult, color }: { label: string; gained: number; mult: number; color: string }) {
  return (
    <View style={[styles.flash, { borderColor: color }]}>
      <Text style={[styles.flashName, { color }]}>{label}</Text>
      <Text style={styles.flashPts}>
        +{fmt(gained)}
        {mult > 1 ? <Text style={{ color }}> ×{mult}</Text> : null}
      </Text>
    </View>
  );
}

function BailSticker() {
  return (
    <View style={styles.bail}>
      <Text style={styles.bailText}>bail</Text>
    </View>
  );
}

// ── bottom dock: tappable trick chips (the touch fallback) ─────────────────
function Dock({ target }: { target: Trick | null }) {
  return (
    <View pointerEvents="box-none">
      <Text style={styles.hint}>tap the lit move · or swipe its arrows</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        {HERO_TRICKS.map((trick) => {
          const armed = target?.name === trick.name;
          return (
            <Pressable
              key={trick.name}
              onPress={() => skate.tap(trick)}
              style={[styles.chip, { borderColor: trick.color }, armed && { backgroundColor: trick.color }]}
            >
              <Text style={[styles.chipName, armed && { color: C.ink }]}>{trick.label}</Text>
              <Text style={[styles.chipPts, armed && { color: C.ink }]}>{trick.points}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ── ready screen ───────────────────────────────────────────────────────────
function ReadyScreen({ insets, board }: { insets: { top: number; bottom: number }; board: { name: string; score: number }[] }) {
  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]} pointerEvents="box-none">
      <View style={styles.card}>
        <Text style={styles.mark}>◣ RAMP</Text>
        <Text style={styles.cardTag}>{COPY.title}</Text>
        <Pressable style={styles.cue} onPress={() => skate.start()}>
          <Text style={styles.cueKey}>{COPY.start}</Text>
          <Text style={styles.cueSub}>{COPY.cue}</Text>
        </Pressable>
        <Text style={styles.tagline}>{COPY.tagline}</Text>
        {board.length ? (
          <View style={styles.board}>
            <Text style={styles.boardH}>best runs</Text>
            {board.slice(0, 5).map((e, i) => (
              <View key={`${i}-${e.name}-${e.score}`} style={styles.row}>
                <Text style={styles.rank}>{i + 1}</Text>
                <Text style={styles.who} numberOfLines={1}>{e.name}</Text>
                <Text style={styles.pts}>{fmt(e.score)}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={styles.credit}>{COPY.by}</Text>
      </View>
    </View>
  );
}

// ── run-over screen ─────────────────────────────────────────────────────────
function OverScreen({
  snap,
  onHome,
  insets,
}: {
  snap: ReturnType<typeof skate.getSnapshot>;
  onHome: () => void;
  insets: { top: number; bottom: number };
}) {
  const live = [...snap.board];
  live.push({ name: snap.nameEntry.trim() || '…', score: snap.pendingScore });
  live.sort((a, b) => b.score - a.score);
  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]} pointerEvents="box-none">
      <View style={styles.card}>
        <Text style={styles.overTag}>{COPY.over}</Text>
        <Text style={styles.overScore}>{fmt(snap.pendingScore)}</Text>
        <Text style={styles.overSub}>{snap.madeBoard ? 'you made the board —' : 'name your run —'} (optional)</Text>
        <TextInput
          style={styles.nameInput}
          value={snap.nameEntry}
          onChangeText={(t) => skate.setName(t)}
          placeholder="your name"
          placeholderTextColor={C.inkSoft}
          maxLength={12}
          autoCapitalize="none"
          returnKeyType="done"
        />
        <View style={styles.board}>
          {live.slice(0, 6).map((e, i) => {
            const isLive = e.score === snap.pendingScore && (e.name === (snap.nameEntry.trim() || '…'));
            return (
              <View key={`${i}-${e.name}-${e.score}`} style={[styles.row, isLive && styles.rowLive]}>
                <Text style={styles.rank}>{i + 1}</Text>
                <Text style={styles.who} numberOfLines={1}>{e.name}</Text>
                <Text style={styles.pts}>{fmt(e.score)}</Text>
              </View>
            );
          })}
        </View>
        <View style={styles.cueRow}>
          <Pressable style={[styles.cue, styles.cueSmall]} onPress={() => skate.commit()}>
            <Text style={styles.cueKey}>play again</Text>
          </Pressable>
          <Pressable
            style={[styles.cue, styles.cueSmall, styles.cueGhost]}
            onPress={() => {
              skate.commit();
              onHome();
            }}
          >
            <Text style={[styles.cueKey, { color: C.ink }]}>arcade</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  promptSlot: { alignItems: 'center', justifyContent: 'flex-start', marginTop: S.s3, minHeight: 128 },

  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: S.s4,
    gap: S.s3,
  },
  stat: { alignItems: 'flex-start' },
  statK: { color: C.inkSoft, fontSize: 10, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },
  statV: { color: C.paper, fontSize: 22, fontWeight: FW.display },
  pips: { flexDirection: 'row', gap: 4, marginTop: 4 },
  pip: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.lime },
  pipOut: { backgroundColor: 'rgba(255,255,255,0.22)' },

  standings: { paddingHorizontal: S.s4, marginTop: S.s2 },
  standingsText: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med },
  standingsWho: { color: C.lime, fontWeight: FW.bold },

  prompt: {
    alignItems: 'center',
    paddingVertical: S.s4,
    paddingHorizontal: S.s5,
    borderRadius: R.r4,
    borderWidth: 2,
    backgroundColor: C.glassInk,
    minWidth: 220,
  },
  promptMiss: { borderColor: C.pink },
  promptTag: { color: C.inkSoft, fontSize: 11, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },
  promptWord: { fontSize: 30, fontWeight: FW.display, marginVertical: S.s2 },
  arrows: { flexDirection: 'row', gap: S.s2, marginBottom: S.s3 },
  arrow: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowGlyph: { fontSize: 22, fontWeight: FW.display, color: 'rgba(255,255,255,0.55)' },
  bar: { width: 200, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  barFill: { width: 200, height: 6, borderRadius: 3, alignSelf: 'flex-start' },

  flash: {
    alignItems: 'center',
    paddingVertical: S.s3,
    paddingHorizontal: S.s5,
    borderRadius: R.r4,
    borderWidth: 2,
    backgroundColor: C.glassInk,
  },
  flashName: { fontSize: 26, fontWeight: FW.display },
  flashPts: { color: C.paper, fontSize: 18, fontWeight: FW.bold, marginTop: 2 },

  bail: { position: 'absolute', paddingVertical: S.s2, paddingHorizontal: S.s5, backgroundColor: C.pink, borderRadius: R.pill },
  bailText: { color: C.paper, fontSize: 20, fontWeight: FW.display, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },

  hint: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med, textAlign: 'center', marginBottom: S.s2 },
  chips: { paddingHorizontal: S.s4, gap: S.s2, alignItems: 'center' },
  chip: {
    paddingVertical: S.s2,
    paddingHorizontal: S.s3,
    borderRadius: R.r3,
    borderWidth: 2,
    backgroundColor: C.glassInk,
    alignItems: 'center',
    minWidth: 76,
  },
  chipName: { color: C.paper, fontSize: 13, fontWeight: FW.bold },
  chipPts: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med },

  // ready / over shared
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: S.s4 },
  card: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    padding: S.s5,
    borderRadius: R.r4,
    backgroundColor: C.glassInk,
    borderWidth: 1,
    borderColor: C.line,
  },
  mark: { color: C.lime, fontSize: 30, fontWeight: FW.display, letterSpacing: TRACK_WIDE },
  cardTag: { color: C.inkSoft, fontSize: 12, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase', marginTop: S.s2 },
  cue: {
    marginTop: S.s4,
    paddingVertical: S.s3,
    paddingHorizontal: S.s5,
    borderRadius: R.pill,
    backgroundColor: C.lime,
    alignItems: 'center',
  },
  cueSmall: { flex: 1, paddingHorizontal: S.s3 },
  cueGhost: { backgroundColor: 'transparent', borderWidth: 2, borderColor: C.lime },
  cueKey: { color: C.ink, fontSize: 18, fontWeight: FW.display },
  cueSub: { color: C.ink, fontSize: 11, fontWeight: FW.med, opacity: 0.7, marginTop: 2 },
  tagline: { color: C.paper, fontSize: 14, fontWeight: FW.med, marginTop: S.s4, fontStyle: 'italic' },

  board: { width: '100%', marginTop: S.s4 },
  boardH: { color: C.inkSoft, fontSize: 11, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase', marginBottom: S.s2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: S.s3, borderTopWidth: 1, borderTopColor: C.line },
  rowLive: { backgroundColor: 'rgba(214,251,81,0.14)', borderRadius: 6 },
  rank: { color: C.inkSoft, fontSize: 13, fontWeight: FW.bold, width: 22 },
  who: { color: C.paper, fontSize: 14, fontWeight: FW.med, flex: 1 },
  pts: { color: C.lime, fontSize: 14, fontWeight: FW.bold },
  credit: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med, marginTop: S.s4, textAlign: 'center' },

  overTag: { color: C.pink, fontSize: 13, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },
  overScore: { color: C.paper, fontSize: 44, fontWeight: FW.display, marginVertical: S.s2 },
  overSub: { color: C.inkSoft, fontSize: 12, fontWeight: FW.med, textAlign: 'center' },
  nameInput: {
    width: '100%',
    marginTop: S.s3,
    paddingVertical: S.s3,
    paddingHorizontal: S.s4,
    borderRadius: R.r3,
    borderWidth: 2,
    borderColor: C.line,
    color: C.paper,
    fontSize: 18,
    fontWeight: FW.bold,
    textAlign: 'center',
  },
  cueRow: { flexDirection: 'row', gap: S.s3, marginTop: S.s4, width: '100%' },
});
