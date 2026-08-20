/**
 * HoopsHud.tsx — the game UI layered over the basketball canvas. A pure view
 * over the `hoops` store (never simulates), switching on phase: ready /
 * playing / over — the same zero-overlap flex column the skate cabinet uses, so
 * the arcade's HUDs read as one family.
 *
 * THE SHOT MADE VISIBLE: while you drag, a live POWER meter (with a green
 * "make zone" band the ball drops through) and an AIM ticker track your finger
 * on the UI thread via shared values — zero React work mid-drag. Release to
 * shoot; the result stamps a SWISH / BUCKET / MISS sticker.
 */
import React, { useSyncExternalStore } from 'react';
import { View, Text, Pressable, TextInput, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { hoops } from '../lib/game/hoopsStore';
import { GAME_COPY, RIVALS } from '../lib/ui/marketing';
import { C, S, R, FW, TRACK_WIDE } from '../theme';

const COPY = GAME_COPY.hoops;
const fmt = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export default function HoopsHud({
  power,
  aim,
  dragging,
  onHome,
}: {
  power: SharedValue<number>;
  aim: SharedValue<number>;
  dragging: SharedValue<number>;
  onHome: () => void;
}) {
  const snap = useSyncExternalStore(hoops.subscribe, hoops.getSnapshot);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 380;

  if (snap.phase === 'ready') return <ReadyScreen insets={insets} board={snap.board} />;
  if (snap.phase === 'over') return <OverScreen snap={snap} onHome={onHome} insets={insets} />;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.fill, { paddingTop: insets.top + S.s2, paddingBottom: insets.bottom + S.s2 }]}
    >
      <View pointerEvents="box-none">
        <StatsBar snap={snap} compact={compact} />
        <Standings board={snap.board} liveScore={snap.score} />
      </View>

      <View style={styles.center} pointerEvents="box-none">
        {snap.result ? (
          <ResultSticker kind={snap.result.kind} gained={snap.result.gained} mult={snap.result.mult} />
        ) : (
          <Gauge power={power} aim={aim} dragging={dragging} />
        )}
      </View>

      <Text style={styles.hint}>drag up to shoot · slide to aim the rim</Text>
    </View>
  );
}

function StatsBar({ snap, compact }: { snap: ReturnType<typeof hoops.getSnapshot>; compact: boolean }) {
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
      <Text style={[styles.statV, hot && { color: C.orange }]}>{v}</Text>
    </View>
  );
}

function Standings({ board, liveScore }: { board: { name: string; score: number }[]; liveScore: number }) {
  const rows = (board.length ? board : RIVALS.hoops).slice(0, 1);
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

/** The live power + aim gauge. All motion runs on the UI thread. */
function Gauge({ power, aim, dragging }: { power: SharedValue<number>; aim: SharedValue<number>; dragging: SharedValue<number> }) {
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleY: power.value }] }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: aim.value * 70 }] }));
  const wrap = useAnimatedStyle(() => ({ opacity: 0.35 + dragging.value * 0.65 }));
  return (
    <Animated.View style={[styles.gauge, wrap]}>
      <View style={styles.meter}>
        {/* make-zone band: power ~0.45–0.55 drops through the rim */}
        <View style={styles.makeZone} />
        <Animated.View style={[styles.meterFill, fill]} />
      </View>
      <Text style={styles.gaugeLabel}>power</Text>
      <View style={styles.aimTrack}>
        <View style={styles.aimCenter} />
        <Animated.View style={[styles.aimKnob, knob]} />
      </View>
      <Text style={styles.gaugeLabel}>aim</Text>
    </Animated.View>
  );
}

function ResultSticker({ kind, gained, mult }: { kind: 'swish' | 'bucket' | 'miss'; gained: number; mult: number }) {
  const color = kind === 'swish' ? C.lime : kind === 'bucket' ? C.orange : C.pink;
  const word = kind === 'swish' ? 'swish!' : kind === 'bucket' ? 'bucket' : 'brick';
  return (
    <View style={[styles.result, { borderColor: color }]}>
      <Text style={[styles.resultWord, { color }]}>{word}</Text>
      {kind !== 'miss' ? (
        <Text style={styles.resultPts}>
          +{fmt(gained)}
          {mult > 1 ? <Text style={{ color }}> ×{mult}</Text> : null}
        </Text>
      ) : (
        <Text style={styles.resultPts}>−1 life</Text>
      )}
    </View>
  );
}

function ReadyScreen({ insets, board }: { insets: { top: number; bottom: number }; board: { name: string; score: number }[] }) {
  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]} pointerEvents="box-none">
      <View style={styles.card}>
        <Text style={styles.mark}>◓ RAMP</Text>
        <Text style={styles.cardTag}>{COPY.title}</Text>
        <Pressable style={styles.cue} onPress={() => hoops.start()}>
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

function OverScreen({
  snap,
  onHome,
  insets,
}: {
  snap: ReturnType<typeof hoops.getSnapshot>;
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
          onChangeText={(t) => hoops.setName(t)}
          placeholder="your name"
          placeholderTextColor={C.inkSoft}
          maxLength={12}
          autoCapitalize="none"
          returnKeyType="done"
        />
        <View style={styles.board}>
          {live.slice(0, 6).map((e, i) => {
            const isLive = e.score === snap.pendingScore && e.name === (snap.nameEntry.trim() || '…');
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
          <Pressable style={[styles.cue, styles.cueSmall]} onPress={() => hoops.commit()}>
            <Text style={styles.cueKey}>shoot again</Text>
          </Pressable>
          <Pressable
            style={[styles.cue, styles.cueSmall, styles.cueGhost]}
            onPress={() => {
              hoops.commit();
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

  stats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: S.s4, gap: S.s3 },
  stat: { alignItems: 'flex-start' },
  statK: { color: C.inkSoft, fontSize: 10, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },
  statV: { color: C.paper, fontSize: 22, fontWeight: FW.display },
  pips: { flexDirection: 'row', gap: 4, marginTop: 4 },
  pip: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.orange },
  pipOut: { backgroundColor: 'rgba(255,255,255,0.22)' },

  standings: { paddingHorizontal: S.s4, marginTop: S.s2 },
  standingsText: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med },
  standingsWho: { color: C.orange, fontWeight: FW.bold },

  gauge: { alignItems: 'center', gap: S.s2 },
  meter: {
    width: 26,
    height: 180,
    borderRadius: 13,
    backgroundColor: 'rgba(20,19,26,0.55)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  makeZone: { position: 'absolute', left: 0, right: 0, bottom: 180 * 0.45, height: 180 * 0.1, backgroundColor: 'rgba(214,251,81,0.4)' },
  meterFill: { width: '100%', height: 180, backgroundColor: C.orange, alignSelf: 'flex-end' },
  gaugeLabel: { color: C.inkSoft, fontSize: 10, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },
  aimTrack: { width: 160, height: 8, borderRadius: 4, backgroundColor: 'rgba(20,19,26,0.55)', marginTop: S.s2, justifyContent: 'center' },
  aimCenter: { position: 'absolute', left: '50%', width: 2, height: 16, marginLeft: -1, top: -4, backgroundColor: 'rgba(255,255,255,0.4)' },
  aimKnob: { position: 'absolute', left: '50%', marginLeft: -8, width: 16, height: 16, borderRadius: 8, backgroundColor: C.orange },

  result: { alignItems: 'center', paddingVertical: S.s3, paddingHorizontal: S.s5, borderRadius: R.r4, borderWidth: 2, backgroundColor: C.glassInk },
  resultWord: { fontSize: 34, fontWeight: FW.display },
  resultPts: { color: C.paper, fontSize: 18, fontWeight: FW.bold, marginTop: 2 },

  hint: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med, textAlign: 'center' },

  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: S.s4 },
  card: { width: '100%', maxWidth: 380, alignItems: 'center', padding: S.s5, borderRadius: R.r4, backgroundColor: C.glassInk, borderWidth: 1, borderColor: C.line },
  mark: { color: C.orange, fontSize: 30, fontWeight: FW.display, letterSpacing: TRACK_WIDE },
  cardTag: { color: C.inkSoft, fontSize: 12, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase', marginTop: S.s2 },
  cue: { marginTop: S.s4, paddingVertical: S.s3, paddingHorizontal: S.s5, borderRadius: R.pill, backgroundColor: C.orange, alignItems: 'center' },
  cueSmall: { flex: 1, paddingHorizontal: S.s3 },
  cueGhost: { backgroundColor: 'transparent', borderWidth: 2, borderColor: C.orange },
  cueKey: { color: C.ink, fontSize: 18, fontWeight: FW.display },
  cueSub: { color: C.ink, fontSize: 11, fontWeight: FW.med, opacity: 0.7, marginTop: 2 },
  tagline: { color: C.paper, fontSize: 14, fontWeight: FW.med, marginTop: S.s4, fontStyle: 'italic' },

  board: { width: '100%', marginTop: S.s4 },
  boardH: { color: C.inkSoft, fontSize: 11, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase', marginBottom: S.s2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: S.s3, borderTopWidth: 1, borderTopColor: C.line },
  rowLive: { backgroundColor: 'rgba(245,132,38,0.16)', borderRadius: 6 },
  rank: { color: C.inkSoft, fontSize: 13, fontWeight: FW.bold, width: 22 },
  who: { color: C.paper, fontSize: 14, fontWeight: FW.med, flex: 1 },
  pts: { color: C.orange, fontSize: 14, fontWeight: FW.bold },
  credit: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med, marginTop: S.s4, textAlign: 'center' },

  overTag: { color: C.orange, fontSize: 13, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },
  overScore: { color: C.paper, fontSize: 44, fontWeight: FW.display, marginVertical: S.s2 },
  overSub: { color: C.inkSoft, fontSize: 12, fontWeight: FW.med, textAlign: 'center' },
  nameInput: { width: '100%', marginTop: S.s3, paddingVertical: S.s3, paddingHorizontal: S.s4, borderRadius: R.r3, borderWidth: 2, borderColor: C.line, color: C.paper, fontSize: 18, fontWeight: FW.bold, textAlign: 'center' },
  cueRow: { flexDirection: 'row', gap: S.s3, marginTop: S.s4, width: '100%' },
});
