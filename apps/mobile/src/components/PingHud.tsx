/**
 * PingHud.tsx — the game UI over the table-tennis canvas. A pure view over the
 * `ping` store (never simulates), switching on phase: ready / playing / over —
 * the same zero-overlap flex column the rest of the arcade uses.
 *
 * THE RALLY MADE VISIBLE: when the ball nears your paddle a RETURN prompt opens
 * with a draining timing bar (read via a shared value, UI-thread, zero React
 * work) and a left/right placement hint. Swipe in time to return; the outcome
 * stamps a RALLY / ACE / MISS sticker.
 */
import React, { useSyncExternalStore } from 'react';
import { View, Text, Pressable, TextInput, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { ping } from '../lib/game/pingStore';
import { GAME_COPY, RIVALS } from '../lib/ui/marketing';
import { C, S, R, FW, TRACK_WIDE } from '../theme';

const COPY = GAME_COPY.ping;
const fmt = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export default function PingHud({ windowFrac, onHome }: { windowFrac: SharedValue<number>; onHome: () => void }) {
  const snap = useSyncExternalStore(ping.subscribe, ping.getSnapshot);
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
        <View style={styles.promptSlot} pointerEvents="box-none">
          {snap.windowOpen ? (
            <ReturnPrompt windowFrac={windowFrac} />
          ) : snap.result ? (
            <ResultSticker kind={snap.result.kind} gained={snap.result.gained} mult={snap.result.mult} />
          ) : null}
        </View>
      </View>

      <View style={styles.center} pointerEvents="box-none" />

      <Text style={styles.hint}>swipe to return · aim left or right to ace</Text>
    </View>
  );
}

function StatsBar({ snap, compact }: { snap: ReturnType<typeof ping.getSnapshot>; compact: boolean }) {
  return (
    <View style={[styles.stats, compact && { paddingHorizontal: S.s3 }]}>
      <Stat k="score" v={fmt(snap.score)} />
      <Stat k="rally" v={`${snap.rally}`} hot={snap.rally > 4} />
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

function Standings({ board, liveScore }: { board: { name: string; score: number }[]; liveScore: number }) {
  const rows = (board.length ? board : RIVALS.ping).slice(0, 1);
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

function ReturnPrompt({ windowFrac }: { windowFrac: SharedValue<number> }) {
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: windowFrac.value }] }));
  return (
    <View style={[styles.prompt, { borderColor: C.pink }]}>
      <Text style={styles.promptTag}>return</Text>
      <View style={styles.arrowRow}>
        <Text style={styles.arrowBig}>←</Text>
        <Text style={styles.promptWord}>swipe</Text>
        <Text style={styles.arrowBig}>→</Text>
      </View>
      <View style={styles.bar}>
        <Animated.View style={[styles.barFill, fillStyle]} />
      </View>
    </View>
  );
}

function ResultSticker({ kind, gained, mult }: { kind: 'rally' | 'ace' | 'miss'; gained: number; mult: number }) {
  const color = kind === 'ace' ? C.lime : kind === 'rally' ? C.blue : C.pink;
  const word = kind === 'ace' ? 'ace!' : kind === 'rally' ? 'return' : 'missed';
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
        <Text style={styles.mark}>◑ RAMP</Text>
        <Text style={styles.cardTag}>{COPY.title}</Text>
        <Pressable style={styles.cue} onPress={() => ping.start()}>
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
  snap: ReturnType<typeof ping.getSnapshot>;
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
          onChangeText={(t) => ping.setName(t)}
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
          <Pressable style={[styles.cue, styles.cueSmall]} onPress={() => ping.commit()}>
            <Text style={styles.cueKey}>play again</Text>
          </Pressable>
          <Pressable
            style={[styles.cue, styles.cueSmall, styles.cueGhost]}
            onPress={() => {
              ping.commit();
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
  center: { flex: 1 },
  promptSlot: { alignItems: 'center', justifyContent: 'flex-start', marginTop: S.s3, minHeight: 120 },

  stats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: S.s4, gap: S.s3 },
  stat: { alignItems: 'flex-start' },
  statK: { color: C.inkSoft, fontSize: 10, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },
  statV: { color: C.paper, fontSize: 22, fontWeight: FW.display },
  pips: { flexDirection: 'row', gap: 4, marginTop: 4 },
  pip: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.pink },
  pipOut: { backgroundColor: 'rgba(255,255,255,0.22)' },

  standings: { paddingHorizontal: S.s4, marginTop: S.s2 },
  standingsText: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med },
  standingsWho: { color: C.blue, fontWeight: FW.bold },

  prompt: { alignItems: 'center', paddingVertical: S.s4, paddingHorizontal: S.s5, borderRadius: R.r4, borderWidth: 2, backgroundColor: C.glassInk, minWidth: 240 },
  promptTag: { color: C.inkSoft, fontSize: 11, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },
  arrowRow: { flexDirection: 'row', alignItems: 'center', gap: S.s3, marginVertical: S.s2 },
  arrowBig: { color: C.pink, fontSize: 30, fontWeight: FW.display },
  promptWord: { color: C.paper, fontSize: 26, fontWeight: FW.display },
  bar: { width: 210, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  barFill: { width: 210, height: 6, borderRadius: 3, alignSelf: 'flex-start', backgroundColor: C.pink },

  result: { alignItems: 'center', paddingVertical: S.s3, paddingHorizontal: S.s5, borderRadius: R.r4, borderWidth: 2, backgroundColor: C.glassInk },
  resultWord: { fontSize: 32, fontWeight: FW.display },
  resultPts: { color: C.paper, fontSize: 18, fontWeight: FW.bold, marginTop: 2 },

  hint: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med, textAlign: 'center' },

  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: S.s4 },
  card: { width: '100%', maxWidth: 380, alignItems: 'center', padding: S.s5, borderRadius: R.r4, backgroundColor: C.glassInk, borderWidth: 1, borderColor: C.line },
  mark: { color: C.blue, fontSize: 30, fontWeight: FW.display, letterSpacing: TRACK_WIDE },
  cardTag: { color: C.inkSoft, fontSize: 12, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase', marginTop: S.s2 },
  cue: { marginTop: S.s4, paddingVertical: S.s3, paddingHorizontal: S.s5, borderRadius: R.pill, backgroundColor: C.blue, alignItems: 'center' },
  cueSmall: { flex: 1, paddingHorizontal: S.s3 },
  cueGhost: { backgroundColor: 'transparent', borderWidth: 2, borderColor: C.blue },
  cueKey: { color: C.paper, fontSize: 18, fontWeight: FW.display },
  cueSub: { color: C.paper, fontSize: 11, fontWeight: FW.med, opacity: 0.8, marginTop: 2 },
  tagline: { color: C.paper, fontSize: 14, fontWeight: FW.med, marginTop: S.s4, fontStyle: 'italic' },

  board: { width: '100%', marginTop: S.s4 },
  boardH: { color: C.inkSoft, fontSize: 11, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase', marginBottom: S.s2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: S.s3, borderTopWidth: 1, borderTopColor: C.line },
  rowLive: { backgroundColor: 'rgba(29,143,225,0.16)', borderRadius: 6 },
  rank: { color: C.inkSoft, fontSize: 13, fontWeight: FW.bold, width: 22 },
  who: { color: C.paper, fontSize: 14, fontWeight: FW.med, flex: 1 },
  pts: { color: C.blue, fontSize: 14, fontWeight: FW.bold },
  credit: { color: C.inkSoft, fontSize: 11, fontWeight: FW.med, marginTop: S.s4, textAlign: 'center' },

  overTag: { color: C.pink, fontSize: 13, fontWeight: FW.bold, letterSpacing: TRACK_WIDE, textTransform: 'uppercase' },
  overScore: { color: C.paper, fontSize: 44, fontWeight: FW.display, marginVertical: S.s2 },
  overSub: { color: C.inkSoft, fontSize: 12, fontWeight: FW.med, textAlign: 'center' },
  nameInput: { width: '100%', marginTop: S.s3, paddingVertical: S.s3, paddingHorizontal: S.s4, borderRadius: R.r3, borderWidth: 2, borderColor: C.line, color: C.paper, fontSize: 18, fontWeight: FW.bold, textAlign: 'center' },
  cueRow: { flexDirection: 'row', gap: S.s3, marginTop: S.s4, width: '100%' },
});
