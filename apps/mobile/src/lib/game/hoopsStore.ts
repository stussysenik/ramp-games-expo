/**
 * hoopsStore.ts — the reactive brain of Ramp Hoops (the basketball cabinet, our
 * hero game). Same shape as the skate store so the whole arcade shares one
 * mental model: a framework-agnostic class that the r3f scene reads every frame
 * (via `pose`), while the HUD subscribes to discrete snapshots through
 * useSyncExternalStore and never re-renders 60×/s.
 *
 * THE LOOP — flick-to-shoot, pure skill:
 *   1. The ball sits at the free-throw spot. You DRAG: vertical = power,
 *      horizontal = aim. Release to launch a real ballistic arc.
 *   2. The sim integrates gravity and checks the descending crossing of the
 *      rim plane — a swish (dead center), a make (in the rim), or a miss.
 *   3. A make builds score × combo (doubled on the musical beat); a miss costs
 *      a life. Every few makes the level climbs and the hoop starts to DRIFT,
 *      so you must read the new position and re-aim. Three misses ends the run.
 *
 * The physics constants were tuned by simulation so power ≈ 0.5 is a perfect
 * centered shot and aim maps linearly to lateral hoop offset (see the make-band
 * search committed alongside this).
 */

import { fetchBoard, submitScore, loadLocalBoard, saveLocalBoard, type Score } from '../leaderboard';
import { sfx } from '../audio/sfx';

// ── shot physics (tuned by simulation) ────────────────────────────────────
const GRAV = 30;
const LAUNCH = { x: 0, y: 2.2, z: 18 };
const HOOP_Y = 9.0;
const HOOP_Z = -6;
const ANGLE = (52 * Math.PI) / 180;
const SPEED_MIN = 22;
const SPEED_MAX = 40;
const AIM_SPEED = 5.0;
const RIM_MAKE = 2.0; //   horizontal distance to rim center that still drops
const RIM_SWISH = 0.7; //  dead-center bonus radius

const START_LIVES = 3;
const REST_TIME = 0.85; //   pause after a shot resolves before the next ball
const LB_MAX = 10;
const SLOWMO_CLUTCH = 0.35; // time scale when the ball nears the rim

export type Phase = 'ready' | 'playing' | 'over';
export type ShotState = 'aim' | 'fly' | 'rest';
export type ShotKind = 'swish' | 'bucket' | 'miss';

export interface BallPose {
  x: number; y: number; z: number;
  spin: number; //   accumulated roll for the visible ball spin
}

/** Per-frame channel written on the UI thread (Reanimated shared values fit). */
export interface HoopsFrame {
  slowmo: { value: number };
  shake: { value: number };
}

export interface HoopsSnapshot {
  phase: Phase;
  shotState: ShotState;
  score: number;
  combo: number;
  best: number;
  lives: number;
  level: number;
  makes: number;
  attempts: number;
  result: { kind: ShotKind; gained: number; mult: number } | null;
  board: Score[];
  nameEntry: string;
  pendingScore: number;
  madeBoard: boolean;
}

const noopFrame: HoopsFrame = { slowmo: { value: 0 }, shake: { value: 0 } };

class HoopsStore {
  phase: Phase = 'ready';
  shotState: ShotState = 'aim';
  clock = 0;
  realClock = 0;

  pose: BallPose = { x: LAUNCH.x, y: LAUNCH.y, z: LAUNCH.z, spin: 0 };
  private vel = { x: 0, y: 0, z: 0 };
  private prevY = LAUNCH.y;
  private resolved = false;
  private restUntil = 0;

  hoopX = 0;
  private driftPhase = 0;

  timeScale = 1;
  shake = 0;

  score = 0;
  combo = 0;
  best = 0;
  lives = START_LIVES;
  makes = 0;
  attempts = 0;
  private prevLevel = 1;

  result: { kind: ShotKind; gained: number; mult: number } | null = null;
  private resultClearAt = 0;

  board: Score[] = loadLocalBoard('hoops');
  nameEntry = '';
  pendingScore = 0;

  private listeners = new Set<() => void>();
  private version = 0;
  private cachedSnap: HoopsSnapshot | null = null;
  private cachedVersion = -1;
  private lastSig = '';
  private frame: HoopsFrame = noopFrame;

  constructor() {
    void this.refresh();
  }

  bindFrameChannel(ch: HoopsFrame) {
    this.frame = ch;
  }
  unbindFrameChannel() {
    this.frame = noopFrame;
  }

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  getSnapshot = (): HoopsSnapshot => {
    if (this.cachedSnap && this.cachedVersion === this.version) return this.cachedSnap;
    this.cachedVersion = this.version;
    this.cachedSnap = {
      phase: this.phase,
      shotState: this.shotState,
      score: Math.round(this.score),
      combo: this.combo,
      best: Math.round(this.best),
      lives: this.lives,
      level: this.level,
      makes: this.makes,
      attempts: this.attempts,
      result: this.result,
      board: this.board,
      nameEntry: this.nameEntry,
      pendingScore: Math.round(this.pendingScore),
      madeBoard: this.madeBoard,
    };
    return this.cachedSnap;
  };

  private emit() {
    this.version++;
    for (const cb of this.listeners) cb();
  }

  get multiplier() {
    return Math.max(1, this.combo);
  }
  get level() {
    return 1 + Math.min(4, Math.floor(this.makes / 3));
  }
  /** 0 (real time) → 1 (deepest slow-mo). Drives the camera FOV breath. */
  get slowmo() {
    return Math.max(0, Math.min(1, (1 - this.timeScale) / (1 - SLOWMO_CLUTCH)));
  }
  get madeBoard() {
    return (
      this.board.length < LB_MAX ||
      this.pendingScore > (this.board[this.board.length - 1]?.score ?? 0)
    );
  }

  async refresh() {
    const remote = await fetchBoard('hoops');
    if (remote) {
      this.board = remote.slice(0, LB_MAX);
      saveLocalBoard(this.board, 'hoops');
      this.emit();
    }
  }

  start() {
    this.phase = 'playing';
    this.shotState = 'aim';
    this.score = 0;
    this.combo = 0;
    this.lives = START_LIVES;
    this.makes = 0;
    this.attempts = 0;
    this.prevLevel = 1;
    this.result = null;
    this.hoopX = 0;
    this.driftPhase = 0;
    this.timeScale = 1;
    this.resetBall();
    sfx.play('start');
    sfx.startBeat();
    this.emit();
  }

  private resetBall() {
    this.pose = { x: LAUNCH.x, y: LAUNCH.y, z: LAUNCH.z, spin: this.pose.spin };
    this.vel = { x: 0, y: 0, z: 0 };
    this.prevY = LAUNCH.y;
    this.resolved = false;
    this.shotState = 'aim';
  }

  /** Launch the ball. `power` ∈ [0,1] (drag-up), `aim` ∈ [-1,1] (drag-x). */
  shoot(power: number, aim: number) {
    if (this.phase === 'ready') {
      this.start();
      return;
    }
    if (this.phase !== 'playing' || this.shotState !== 'aim') return;
    const p = Math.max(0, Math.min(1, power));
    const a = Math.max(-1, Math.min(1, aim));
    const speed = SPEED_MIN + p * (SPEED_MAX - SPEED_MIN);
    this.vel = {
      x: a * AIM_SPEED,
      y: speed * Math.sin(ANGLE),
      z: -speed * Math.cos(ANGLE),
    };
    this.shotState = 'fly';
    this.attempts += 1;
    this.resolved = false;
    this.onBeatShot = sfx.onBeat();
    sfx.play('flick');
    this.emit();
  }
  private onBeatShot = false;

  private resolve(kind: ShotKind) {
    if (this.resolved) return;
    this.resolved = true;
    this.shotState = 'rest';
    this.restUntil = this.realClock + REST_TIME;

    if (kind === 'miss') {
      this.combo = 0;
      this.result = { kind, gained: 0, mult: 1 };
      this.kick(0.7);
      sfx.play('miss');
      this.lives -= 1;
      if (this.lives <= 0) this.endRun();
    } else {
      this.makes += 1;
      this.combo += 1;
      const base = kind === 'swish' ? 100 : 50;
      const onBeat = this.onBeatShot;
      const gained = base * this.multiplier * (onBeat ? 2 : 1);
      this.score += gained;
      this.best = Math.max(this.best, this.score);
      this.result = { kind, gained, mult: this.multiplier };
      if (this.level > this.prevLevel) sfx.play('levelup');
      this.prevLevel = this.level;
      if (onBeat) sfx.play('onbeat');
      sfx.play(kind === 'swish' ? 'swish' : 'bucket');
      this.kick(kind === 'swish' ? 0.45 : 0.3);
    }
    this.resultClearAt = this.realClock + 1.4;
    this.emit();
  }

  private kick(amount: number) {
    this.shake = Math.min(1, this.shake + amount);
  }

  update(delta: number) {
    const rdt = Math.min(delta, 1 / 20);
    this.realClock += rdt;

    // clutch slow-mo as the ball drops toward the rim
    let target = 1;
    if (this.shotState === 'fly' && this.pose.z < HOOP_Z + 6 && this.vel.y < 0) {
      target = SLOWMO_CLUTCH;
    }
    const lambda = target < this.timeScale ? 18 : 8;
    this.timeScale += (target - this.timeScale) * (1 - Math.exp(-lambda * rdt));
    this.shake = Math.max(0, this.shake - rdt * 3.0);

    const dt = rdt * this.timeScale;
    this.clock += dt;

    // hoop drift grows with level (level 1 is a static, centered hoop)
    const driftAmp = (this.level - 1) * 1.15;
    if (driftAmp > 0) {
      this.driftPhase += dt * (0.7 + this.level * 0.12);
      this.hoopX = Math.sin(this.driftPhase) * driftAmp;
    } else {
      this.hoopX = 0;
    }

    if (this.phase === 'playing' && this.shotState === 'fly') {
      this.prevY = this.pose.y;
      this.vel.y -= GRAV * dt;
      const nx = this.pose.x + this.vel.x * dt;
      const ny = this.pose.y + this.vel.y * dt;
      const nz = this.pose.z + this.vel.z * dt;
      this.pose = { x: nx, y: ny, z: nz, spin: this.pose.spin + dt * 6 };

      // descending crossing of the rim plane → score test
      if (this.prevY >= HOOP_Y && ny < HOOP_Y && this.vel.y < 0) {
        const f = (this.prevY - HOOP_Y) / (this.prevY - ny || 1);
        const xc = nx - this.vel.x * dt * (1 - f);
        const zc = nz - this.vel.z * dt * (1 - f);
        const d = Math.hypot(xc - this.hoopX, zc - HOOP_Z);
        if (d < RIM_MAKE) this.resolve(d < RIM_SWISH ? 'swish' : 'bucket');
      }
      // floored / flew past / timed out → a clean miss
      if (!this.resolved && (ny < 0 || nz < HOOP_Z - 8)) this.resolve('miss');
    }

    if (this.shotState === 'rest' && this.realClock >= this.restUntil) {
      if (this.phase === 'playing') this.resetBall();
      this.emit();
    }

    // write the continuous UI-thread channel (no React work)
    this.frame.slowmo.value = this.slowmo;
    this.frame.shake.value = this.shake;

    let dirty = false;
    if (this.result && this.realClock >= this.resultClearAt) {
      this.result = null;
      dirty = true;
    }

    const sig = `${this.phase}|${this.shotState}|${Math.round(this.score)}|${this.combo}|${this.lives}|${this.level}|${this.result?.kind ?? ''}`;
    if (sig !== this.lastSig || dirty) {
      this.lastSig = sig;
      this.emit();
    }
  }

  private endRun() {
    this.phase = 'over';
    this.pendingScore = this.score;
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
    saveLocalBoard(this.board, 'hoops');
    void submitScore('hoops', name, Math.round(this.pendingScore)).then((remote) => {
      if (remote) {
        this.board = remote.slice(0, LB_MAX);
        saveLocalBoard(this.board, 'hoops');
        this.emit();
      }
    });
    this.phase = 'ready';
    this.shotState = 'aim';
    this.emit();
  }
}

export const hoops = new HoopsStore();
export const HOOP_GEOM = { LAUNCH, HOOP_Y, HOOP_Z, RIM_MAKE };
