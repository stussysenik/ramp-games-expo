/**
 * skateStore.ts — the single reactive brain of Ramp Skate.
 *
 * Ported from the web arcade's Svelte-runes store to a framework-agnostic
 * class. The simulation is identical; only two things changed for native:
 *
 *   1. INPUT is now a SWIPE COMBO, not typed characters. A window opens with a
 *      target trick whose `combo` is a short token sequence (← ↓ ↻ ↑); the
 *      player flicks the tokens in order. `pushToken` is the gesture analogue
 *      of the old per-keystroke matcher — forgiving (a wrong flick shakes but
 *      never resets progress).
 *
 *   2. REACTIVITY is split so React never re-renders 60×/s. Discrete HUD state
 *      (score, combo, lives, target, phase…) flows through useSyncExternalStore
 *      (`subscribe`/`getSnapshot`), emitted only when a HUD-visible field
 *      changes. The continuously-draining window bar + slow-mo are written to
 *      injected Reanimated shared values (`bindFrameChannel`) so they animate on
 *      the UI thread with zero React work. The 3D scene reads `pose` directly
 *      inside its render loop, also bypassing React.
 */

import * as THREE from 'three';
import { surfacePoint, WIDTH } from './halfpipe';
import { HERO_TRICKS, COMBO_BY_NAME, type Trick, type GestureToken } from './tricks';
import { fetchBoard, submitScore, loadLocalBoard, saveLocalBoard, type Score } from '../leaderboard';
import { sfx } from '../audio/sfx';

const POP_HEIGHT = 5.4;
const BASE_SPEED = 1.0;
const OPEN_AT = 0.46;
const TRAIL_LEN = 72;

const SKILL_RISE = 0.26;
const SKILL_DROP = 0.2;
const WINDOW_BASE = 2.4;
const WINDOW_FLOOR = 1.05;
const WINDOW_TIGHTEN = 1.0;

const START_LIVES = 3;
const SLOWMO_WINDOW = 0.66;
const SLOWMO_TYPING = 0.52;
const HITSTOP = 0.09;
const LB_MAX = 10;

export interface SkaterPose {
  x: number; y: number; z: number;
  slope: number; facing: number;
  roll: number; yaw: number; shuv: number;
  squash: number;
  airing: boolean;
}

export type Phase = 'ready' | 'playing' | 'over';
export type InputStatus = 'idle' | 'typing' | 'miss';

/** Minimal shape of the per-frame animation channel (Reanimated SharedValues fit). */
export interface FrameChannel {
  windowFrac: { value: number };
  slowmo: { value: number };
  shake: { value: number };
}

/** Immutable snapshot the HUD reads via useSyncExternalStore. */
export interface SkateSnapshot {
  phase: Phase;
  score: number;
  combo: number;
  best: number;
  lives: number;
  level: number;
  landed: number;
  missed: number;
  windowOpen: boolean;
  target: Trick | null;
  combos: GestureToken[];
  comboProgress: number;
  inputStatus: InputStatus;
  flash: { trick: Trick; gained: number; mult: number } | null;
  bail: boolean;
  board: Score[];
  nameEntry: string;
  pendingScore: number;
  madeBoard: boolean;
}

/** Non-reactive ring buffer of recent board positions for the neon trail. */
export const trailPoints: THREE.Vector3[] = Array.from(
  { length: TRAIL_LEN },
  () => new THREE.Vector3(0, 0, 0)
);
let trailHead = 0;

const noopChannel: FrameChannel = {
  windowFrac: { value: 0 },
  slowmo: { value: 0 },
  shake: { value: 0 },
};

class SkateStore {
  // ── phase + clock + motion ──────────────────────────────────────
  phase: Phase = 'ready';
  clock = 0;
  realClock = 0;
  pose: SkaterPose = {
    x: 0, y: 0, z: 0, slope: 0, facing: 1,
    roll: 0, yaw: 0, shuv: 0, squash: 1, airing: false,
  };

  timeScale = 1;
  shake = 0;
  private hitStopUntil = 0;

  activeTrick: Trick | null = null;
  private trickStart = 0;
  private squashPulse = 0;

  windowOpen = false;
  target: Trick | null = null;
  combos: GestureToken[] = [];
  comboProgress = 0;
  private armed = true;
  private openThresh = OPEN_AT;
  private landedThisWindow = false;
  private windowOpenedAt = 0;
  private windowDur = 1;
  inputStatus: InputStatus = 'idle';
  private missClearAt = 0;

  skill = 0;

  score = 0;
  combo = 0;
  best = 0;
  landed = 0;
  missed = 0;
  lives = START_LIVES;
  private prevLevel = 1;

  board: Score[] = loadLocalBoard();
  nameEntry = '';
  pendingScore = 0;

  flash: { trick: Trick; gained: number; mult: number } | null = null;
  bail = false;
  private flashClearAt = 0;
  private bailClearAt = 0;

  // ── reactivity plumbing ─────────────────────────────────────────
  private listeners = new Set<() => void>();
  private version = 0;
  private cachedSnap: SkateSnapshot | null = null;
  private cachedVersion = -1;
  private lastSig = '';
  private frame: FrameChannel = noopChannel;

  constructor() {
    void this.refresh();
  }

  /** Inject the UI-thread animation channel (Reanimated shared values). */
  bindFrameChannel(ch: FrameChannel) {
    this.frame = ch;
  }
  unbindFrameChannel() {
    this.frame = noopChannel;
  }

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  getSnapshot = (): SkateSnapshot => {
    if (this.cachedSnap && this.cachedVersion === this.version) return this.cachedSnap;
    this.cachedVersion = this.version;
    this.cachedSnap = {
      phase: this.phase,
      score: Math.round(this.score),
      combo: this.combo,
      best: Math.round(this.best),
      lives: this.lives,
      level: this.level,
      landed: this.landed,
      missed: this.missed,
      windowOpen: this.windowOpen,
      target: this.target,
      combos: this.combos,
      comboProgress: this.comboProgress,
      inputStatus: this.inputStatus,
      flash: this.flash,
      bail: this.bail,
      board: this.board,
      nameEntry: this.nameEntry,
      pendingScore: Math.round(this.pendingScore),
      madeBoard: this.madeBoard,
    };
    return this.cachedSnap;
  };

  /** Bump the HUD version and notify subscribers (only on real discrete change). */
  private emit() {
    this.version++;
    for (const cb of this.listeners) cb();
  }

  // ── derived ─────────────────────────────────────────────────────
  get multiplier() {
    return Math.max(1, this.combo);
  }
  private get speed() {
    return BASE_SPEED + Math.min(this.combo, 12) * 0.018 + this.skill * 0.5;
  }
  get level() {
    return 1 + Math.min(4, Math.floor(this.skill * 5));
  }
  get windowFrac() {
    if (!this.windowOpen) return 0;
    return Math.max(0, Math.min(1, 1 - (this.clock - this.windowOpenedAt) / this.windowDur));
  }
  /** 0 (real time) → 1 (deepest slow-mo). Drives the gentle camera FOV breath. */
  get slowmo() {
    return Math.max(0, Math.min(1, (1 - this.timeScale) / (1 - SLOWMO_TYPING)));
  }
  get madeBoard() {
    return (
      this.board.length < LB_MAX ||
      this.pendingScore > (this.board[this.board.length - 1]?.score ?? 0)
    );
  }

  async refresh() {
    const remote = await fetchBoard('skate');
    if (remote) {
      this.board = remote.slice(0, LB_MAX);
      saveLocalBoard(this.board);
      this.emit();
    }
  }

  // ── lifecycle ───────────────────────────────────────────────────
  start() {
    this.phase = 'playing';
    this.score = 0;
    this.combo = 0;
    this.landed = 0;
    this.missed = 0;
    this.lives = START_LIVES;
    this.skill = 0;
    this.activeTrick = null;
    this.flash = null;
    this.bail = false;
    this.closeWindow();
    this.armed = true;
    this.openThresh = OPEN_AT;
    this.timeScale = 1;
    this.prevLevel = 1;
    sfx.play('start');
    sfx.startBeat();
    this.emit();
  }

  // ── gesture-combo input (replaces typed characters) ─────────────
  /** Feed one recognised flick token; matches it against the open target. */
  pushToken(tok: GestureToken) {
    if (this.phase === 'ready') {
      this.start();
      return;
    }
    if (this.phase !== 'playing' || !this.windowOpen || !this.target) return;
    const expected = this.combos[this.comboProgress];
    if (tok === expected) {
      this.comboProgress += 1;
      this.inputStatus = 'typing';
      if (this.comboProgress >= this.combos.length) this.land(this.target);
      else this.emit();
    } else {
      // Forgiving: wrong flick shakes but never resets progress.
      this.inputStatus = 'miss';
      this.missClearAt = this.realClock + 0.3;
      this.emit();
    }
  }

  /** Tap the lit chip — the touch fallback. Lands only the open target. */
  tap(trick: Trick) {
    if (this.phase === 'ready') {
      this.start();
      return;
    }
    if (this.phase !== 'playing' || !this.windowOpen || !this.target) return;
    if (trick === this.target) {
      this.comboProgress = this.combos.length;
      this.land(this.target);
    } else {
      this.inputStatus = 'miss';
      this.missClearAt = this.realClock + 0.3;
      this.emit();
    }
  }

  private land(trick: Trick) {
    const react = this.windowFrac;
    const sample = Math.min(1, react * 0.78 + (Math.min(this.combo, 10) / 10) * 0.22);
    this.skill += (sample - this.skill) * SKILL_RISE;

    sfx.play(react > 0.6 ? 'swish' : 'bucket');
    if (this.level > this.prevLevel) sfx.play('levelup');
    this.prevLevel = this.level;

    const onBeat = sfx.onBeat();
    if (onBeat) sfx.play('onbeat');

    this.activeTrick = trick;
    this.trickStart = this.clock;
    this.combo += 1;
    const gained = trick.points * this.multiplier * (onBeat ? 2 : 1);
    this.score += gained;
    this.best = Math.max(this.best, this.score);
    this.landed += 1;
    this.flash = { trick, gained, mult: this.multiplier };
    this.flashClearAt = this.realClock + 1.5;
    this.landedThisWindow = true;
    this.squashPulse = 1;
    this.hitStopUntil = this.realClock + HITSTOP;
    this.kick(0.5 + Math.min(this.combo, 10) * 0.03);
    this.closeWindow();
    this.emit();
  }

  private openWindow() {
    this.windowOpen = true;
    this.comboProgress = 0;
    this.landedThisWindow = false;
    this.target = this.pickTarget();
    this.combos = COMBO_BY_NAME.get(this.target.name) ?? ['pop'];
    this.windowOpenedAt = this.clock;
    const comboLen = this.combos.length;
    const lenBonus = Math.max(0, comboLen - 3) * 0.34;
    const hang = Math.max(WINDOW_FLOOR, WINDOW_BASE - this.skill * WINDOW_TIGHTEN + lenBonus);
    const jitter = 0.88 + Math.random() * 0.24;
    this.windowDur = (hang * jitter) / this.speed;
    this.inputStatus = 'idle';
    this.emit();
  }

  private closeWindow() {
    this.windowOpen = false;
    this.comboProgress = 0;
    this.inputStatus = 'idle';
  }

  private pickTarget(): Trick {
    const maxTier = Math.min(3, 1 + Math.floor(this.combo / 4) + Math.round(this.skill * 1.4));
    let pool = HERO_TRICKS.filter((t) => t.tier <= maxTier && t !== this.target);
    if (this.skill > 0.55) {
      const spicy = pool.filter((t) => t.tier >= 2);
      if (spicy.length) pool = spicy;
    }
    return pool[Math.floor(Math.random() * pool.length)] ?? HERO_TRICKS[0];
  }

  private kick(amount: number) {
    this.shake = Math.min(1, this.shake + amount);
  }

  // ── per-frame update (called from the r3f render loop) ──────────
  update(delta: number) {
    const rdt = Math.min(delta, 1 / 20);
    this.realClock += rdt;

    let target = 1;
    if (this.phase === 'playing' && this.windowOpen) {
      target = this.comboProgress > 0 ? SLOWMO_TYPING : SLOWMO_WINDOW;
    }
    if (this.realClock < this.hitStopUntil) target = 0.02;
    const lambda = target < this.timeScale ? 24 : 7;
    this.timeScale += (target - this.timeScale) * (1 - Math.exp(-lambda * rdt));

    this.shake = Math.max(0, this.shake - rdt * 3.0);

    const dt = rdt * this.timeScale;
    this.clock += dt;
    const t = this.clock;

    const phase = Math.sin(t * this.speed);
    const vel = Math.cos(t * this.speed);
    const absP = Math.abs(phase);
    const outward = Math.sign(phase) === Math.sign(vel);
    const s = surfacePoint(phase);

    if (absP < 0.25 && !this.armed) {
      this.armed = true;
      this.openThresh = OPEN_AT + (Math.random() - 0.5) * 0.12;
    }
    if (this.phase === 'playing' && this.armed && !this.windowOpen && outward && absP > this.openThresh) {
      this.armed = false;
      this.openWindow();
    }
    if (this.windowOpen && t - this.windowOpenedAt >= this.windowDur) {
      if (!this.landedThisWindow) this.miss();
      this.closeWindow();
    }

    let popY = 0, roll = 0, yaw = 0, shuv = 0, airing = false;
    if (this.activeTrick) {
      const k = (t - this.trickStart) / this.activeTrick.air;
      if (k >= 1) {
        this.activeTrick = null;
        this.squashPulse = 1;
      } else {
        airing = true;
        popY = Math.sin(k * Math.PI) * POP_HEIGHT;
        const tau = Math.PI * 2;
        roll = this.activeTrick.flip * tau * k;
        yaw = this.activeTrick.spin * tau * k;
        shuv = this.activeTrick.shuv * tau * k;
      }
    }

    this.squashPulse = Math.max(0, this.squashPulse - dt * 4);
    const squash = airing ? 1.1 : 1 - this.squashPulse * 0.28;

    const facing = absP < 0.02 ? this.pose.facing : Math.sign(vel) || 1;
    this.pose = {
      x: s.x, y: s.y + popY, z: 0,
      slope: s.slope, facing,
      roll, yaw, shuv, squash, airing,
    };

    trailHead = (trailHead + 1) % TRAIL_LEN;
    trailPoints[trailHead].set(this.pose.x, this.pose.y + 0.6, this.pose.z);

    // Write the continuous channel to the UI thread (no React work).
    this.frame.windowFrac.value = this.windowFrac;
    this.frame.slowmo.value = Math.max(0, Math.min(1, (1 - this.timeScale) / (1 - SLOWMO_TYPING)));
    this.frame.shake.value = this.shake;

    let dirty = false;
    if (this.inputStatus === 'miss' && this.realClock >= this.missClearAt) {
      this.inputStatus = 'typing';
      dirty = true;
    }
    if (this.flash && this.realClock >= this.flashClearAt) {
      this.flash = null;
      dirty = true;
    }
    if (this.bail && this.realClock >= this.bailClearAt) {
      this.bail = false;
      dirty = true;
    }

    // Emit only when a HUD-visible value actually changed this frame.
    const sig = `${this.phase}|${Math.round(this.score)}|${this.combo}|${this.lives}|${this.level}|${this.windowOpen ? 1 : 0}|${this.target?.name ?? ''}|${this.comboProgress}|${this.inputStatus}|${this.bail ? 1 : 0}`;
    if (sig !== this.lastSig || dirty) {
      this.lastSig = sig;
      this.emit();
    }
  }

  private miss() {
    this.skill = Math.max(0, this.skill - SKILL_DROP);
    this.combo = 0;
    this.bail = true;
    this.bailClearAt = this.realClock + 1.0;
    this.missed += 1;
    this.kick(0.85);
    sfx.play('miss');
    this.lives -= 1;
    if (this.lives <= 0) this.endRun();
  }

  private endRun() {
    this.phase = 'over';
    this.pendingScore = this.score;
    this.activeTrick = null;
    this.closeWindow();
    sfx.stopBeat();
    sfx.play('over');
    void this.refresh();
  }

  setName(name: string) {
    this.nameEntry = name.slice(0, 12);
    this.emit();
  }

  commit() {
    const name = (this.nameEntry.trim() || 'anon').slice(0, 12);
    this.board = [...this.board, { name, score: Math.round(this.pendingScore) }]
      .sort((a, b) => b.score - a.score)
      .slice(0, LB_MAX);
    saveLocalBoard(this.board);
    void submitScore('skate', name, Math.round(this.pendingScore)).then((remote) => {
      if (remote) {
        this.board = remote.slice(0, LB_MAX);
        saveLocalBoard(this.board);
        this.emit();
      }
    });
    this.phase = 'ready';
    this.emit();
  }

  orderedTrail(): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    for (let i = 1; i <= TRAIL_LEN; i++) {
      out.push(trailPoints[(trailHead + i) % TRAIL_LEN]);
    }
    return out;
  }
}

export const skate = new SkateStore();
export const RAMP_WIDTH = WIDTH;
