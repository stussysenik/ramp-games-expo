/**
 * pingStore.ts — the reactive brain of Ramp Ping (table tennis). Same shape as
 * the skate and hoops stores: a framework-agnostic class the r3f scene reads
 * every frame (`pose`/paddle positions), while the HUD subscribes to discrete
 * snapshots and never re-renders 60×/s.
 *
 * THE LOOP — timing + placement, a real rally:
 *   1. The ball comes at you. A timing WINDOW opens as it nears your paddle
 *      (the draining bar = your reaction time). Swipe to return.
 *   2. Swipe DIRECTION places the shot left/right. The AI paddle chases the
 *      ball with a finite reach — place it wide and fast and the AI whiffs:
 *      an ACE (bonus points). Otherwise the rally continues.
 *   3. Land the return for rally points × combo (doubled on the beat). Let the
 *      ball pass un-hit and you lose the point — and a life. Three misses ends
 *      it. Every several rallies the level climbs: faster ball, sharper AI.
 */

import { fetchBoard, submitScore, loadLocalBoard, saveLocalBoard, type Score } from '../leaderboard';
import { sfx } from '../audio/sfx';

// ── table geometry ────────────────────────────────────────────────────────
const PLAYER_Z = 13; //   your paddle line
const AI_Z = -13; //      opponent paddle line
const HIT_OPEN = 2; //    z at which your timing window opens
const TABLE_HALF = 6; //  ball bounces inside ±TABLE_HALF in x
const AIM_SPREAD = 5.2; // how far a full swipe places the return in x

const START_LIVES = 3;
const RALLY_PTS = 50;
const ACE_PTS = 150;
const LB_MAX = 10;
const SLOWMO_WINDOW = 0.62;

export type Phase = 'ready' | 'playing' | 'over';
export type RallyKind = 'rally' | 'ace' | 'miss';

export interface PingPose {
  x: number; y: number; z: number;
  playerX: number;
  aiX: number;
}

export interface PingFrame {
  windowFrac: { value: number };
  slowmo: { value: number };
  shake: { value: number };
}

export interface PingSnapshot {
  phase: Phase;
  score: number;
  combo: number;
  best: number;
  lives: number;
  level: number;
  rally: number;
  windowOpen: boolean;
  result: { kind: RallyKind; gained: number; mult: number } | null;
  board: Score[];
  nameEntry: string;
  pendingScore: number;
  madeBoard: boolean;
}

const noopFrame: PingFrame = { windowFrac: { value: 0 }, slowmo: { value: 0 }, shake: { value: 0 } };

class PingStore {
  phase: Phase = 'ready';
  clock = 0;
  realClock = 0;

  // ball
  private bx = 0;
  private bz = 0;
  private vx = 0;
  private vz = 0;
  pose: PingPose = { x: 0, y: 1.2, z: 0, playerX: 0, aiX: 0 };

  private playerX = 0;
  private aiX = 0;

  windowOpen = false;
  private armed = false; //  can still hit on this approach
  private aiArmed = false; // AI still has its return on this approach

  timeScale = 1;
  shake = 0;

  score = 0;
  combo = 0;
  best = 0;
  lives = START_LIVES;
  rally = 0;
  private prevLevel = 1;

  result: { kind: RallyKind; gained: number; mult: number } | null = null;
  private resultClearAt = 0;
  private onBeatHit = false;

  board: Score[] = loadLocalBoard('ping');
  nameEntry = '';
  pendingScore = 0;

  private listeners = new Set<() => void>();
  private version = 0;
  private cachedSnap: PingSnapshot | null = null;
  private cachedVersion = -1;
  private lastSig = '';
  private frame: PingFrame = noopFrame;

  constructor() {
    void this.refresh();
  }

  bindFrameChannel(ch: PingFrame) {
    this.frame = ch;
  }
  unbindFrameChannel() {
    this.frame = noopFrame;
  }

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  getSnapshot = (): PingSnapshot => {
    if (this.cachedSnap && this.cachedVersion === this.version) return this.cachedSnap;
    this.cachedVersion = this.version;
    this.cachedSnap = {
      phase: this.phase,
      score: Math.round(this.score),
      combo: this.combo,
      best: Math.round(this.best),
      lives: this.lives,
      level: this.level,
      rally: this.rally,
      windowOpen: this.windowOpen,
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
    return 1 + Math.min(4, Math.floor(this.rally / 6));
  }
  /** ball speed toward a paddle, growing with level */
  private get approachSpeed() {
    return 8 + (this.level - 1) * 2.2;
  }
  private get returnSpeed() {
    return 10 + (this.level - 1) * 2.0;
  }
  private get aiSpeed() {
    return 5 + (this.level - 1) * 1.7;
  }
  private get aiReach() {
    return 2.4 + (this.level - 1) * 0.45;
  }
  /** time remaining in the hit window, 1 (just opened) → 0 (at the paddle) */
  get windowFrac() {
    if (!this.windowOpen) return 0;
    return Math.max(0, Math.min(1, (PLAYER_Z - this.bz) / (PLAYER_Z - HIT_OPEN)));
  }
  get slowmo() {
    return Math.max(0, Math.min(1, (1 - this.timeScale) / (1 - SLOWMO_WINDOW)));
  }
  get madeBoard() {
    return this.board.length < LB_MAX || this.pendingScore > (this.board[this.board.length - 1]?.score ?? 0);
  }

  async refresh() {
    const remote = await fetchBoard('ping');
    if (remote) {
      this.board = remote.slice(0, LB_MAX);
      saveLocalBoard(this.board, 'ping');
      this.emit();
    }
  }

  start() {
    this.phase = 'playing';
    this.score = 0;
    this.combo = 0;
    this.lives = START_LIVES;
    this.rally = 0;
    this.prevLevel = 1;
    this.result = null;
    this.aiX = 0;
    this.playerX = 0;
    this.timeScale = 1;
    this.serve();
    sfx.play('start');
    sfx.startBeat();
    this.emit();
  }

  /** Send a fresh ball toward the player (after a point is decided). */
  private serve() {
    this.bx = (Math.random() - 0.5) * 4;
    this.bz = 0;
    this.vx = (Math.random() - 0.5) * 2;
    this.vz = this.approachSpeed; // toward player (+z)
    this.windowOpen = false;
    this.armed = true;
    this.aiArmed = false;
  }

  /** A swipe: `aim` ∈ [-1,1] places the return. Tap = aim 0. */
  swing(aim: number) {
    if (this.phase === 'ready') {
      this.start();
      return;
    }
    if (this.phase !== 'playing') return;
    if (!this.windowOpen || !this.armed || this.vz <= 0) {
      // a swipe outside the window is a harmless whiff (tiny shake, no penalty)
      this.kick(0.12);
      return;
    }
    const a = Math.max(-1, Math.min(1, aim));
    this.armed = false;
    this.windowOpen = false;
    this.aiArmed = true;

    // return toward the AI; placement is the swipe direction
    this.vz = -this.returnSpeed;
    const target = a * AIM_SPREAD;
    const flight = (PLAYER_Z - AI_Z) / this.returnSpeed;
    this.vx = (target - this.bx) / flight;

    this.onBeatHit = sfx.onBeat();
    this.rally += 1;
    this.combo += 1;
    const onBeat = this.onBeatHit;
    const gained = RALLY_PTS * this.multiplier * (onBeat ? 2 : 1);
    this.score += gained;
    this.best = Math.max(this.best, this.score);
    this.result = { kind: 'rally', gained, mult: this.multiplier };
    this.resultClearAt = this.realClock + 0.9;
    if (this.level > this.prevLevel) sfx.play('levelup');
    this.prevLevel = this.level;
    if (onBeat) sfx.play('onbeat');
    sfx.play('flick');
    this.kick(0.28);
    this.emit();
  }

  private ace() {
    this.combo += 1;
    const gained = ACE_PTS * this.multiplier;
    this.score += gained;
    this.best = Math.max(this.best, this.score);
    this.result = { kind: 'ace', gained, mult: this.multiplier };
    this.resultClearAt = this.realClock + 1.3;
    sfx.play('swish');
    this.kick(0.5);
    this.serve();
    this.emit();
  }

  private miss() {
    this.combo = 0;
    this.result = { kind: 'miss', gained: 0, mult: 1 };
    this.resultClearAt = this.realClock + 1.3;
    this.lives -= 1;
    sfx.play('miss');
    this.kick(0.8);
    if (this.lives <= 0) this.endRun();
    else this.serve();
    this.emit();
  }

  private kick(amount: number) {
    this.shake = Math.min(1, this.shake + amount);
  }

  update(delta: number) {
    const rdt = Math.min(delta, 1 / 20);
    this.realClock += rdt;

    let target = 1;
    if (this.phase === 'playing' && this.windowOpen) target = SLOWMO_WINDOW;
    const lambda = target < this.timeScale ? 22 : 8;
    this.timeScale += (target - this.timeScale) * (1 - Math.exp(-lambda * rdt));
    this.shake = Math.max(0, this.shake - rdt * 3.0);

    const dt = rdt * this.timeScale;
    this.clock += dt;

    if (this.phase === 'playing') {
      // integrate ball; bounce off the side rails
      this.bx += this.vx * dt;
      this.bz += this.vz * dt;
      if (this.bx > TABLE_HALF) {
        this.bx = TABLE_HALF;
        this.vx = -Math.abs(this.vx);
      } else if (this.bx < -TABLE_HALF) {
        this.bx = -TABLE_HALF;
        this.vx = Math.abs(this.vx);
      }

      if (this.vz > 0) {
        // ball coming at the player
        this.windowOpen = this.armed && this.bz >= HIT_OPEN;
        this.playerX += (this.bx - this.playerX) * (1 - Math.exp(-8 * dt));
        if (this.bz > PLAYER_Z) {
          this.windowOpen = false;
          if (this.armed) this.miss();
        }
      } else {
        // ball heading to the AI — it chases once the ball is on its half
        this.windowOpen = false;
        if (this.bz < 0) {
          const step = this.aiSpeed * dt;
          const dx = this.bx - this.aiX;
          this.aiX += Math.max(-step, Math.min(step, dx));
        }
        if (this.bz < AI_Z && this.aiArmed) {
          this.aiArmed = false;
          if (Math.abs(this.aiX - this.bx) <= this.aiReach) {
            // AI returns — rally continues, ball comes back at the player
            this.bz = AI_Z;
            this.vz = this.approachSpeed;
            const aiTarget = (Math.random() - 0.5) * 2 * (TABLE_HALF - 1);
            const flight = (PLAYER_Z - AI_Z) / this.approachSpeed;
            this.vx = (aiTarget - this.bx) / flight;
            this.armed = true;
            sfx.play('bucket');
          } else {
            this.ace();
          }
        }
      }
    }

    // visual: one bounce arc as the ball crosses the table
    const yArc = 1.0 + Math.sin(((this.bz - AI_Z) / (PLAYER_Z - AI_Z)) * Math.PI) * 1.6;
    this.pose = { x: this.bx, y: yArc, z: this.bz, playerX: this.playerX, aiX: this.aiX };

    this.frame.windowFrac.value = this.windowFrac;
    this.frame.slowmo.value = this.slowmo;
    this.frame.shake.value = this.shake;

    let dirty = false;
    if (this.result && this.realClock >= this.resultClearAt) {
      this.result = null;
      dirty = true;
    }

    const sig = `${this.phase}|${Math.round(this.score)}|${this.combo}|${this.lives}|${this.level}|${this.windowOpen ? 1 : 0}|${this.result?.kind ?? ''}`;
    if (sig !== this.lastSig || dirty) {
      this.lastSig = sig;
      this.emit();
    }
  }

  private endRun() {
    this.phase = 'over';
    this.pendingScore = this.score;
    this.windowOpen = false;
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
    saveLocalBoard(this.board, 'ping');
    void submitScore('ping', name, Math.round(this.pendingScore)).then((remote) => {
      if (remote) {
        this.board = remote.slice(0, LB_MAX);
        saveLocalBoard(this.board, 'ping');
        this.emit();
      }
    });
    this.phase = 'ready';
    this.emit();
  }
}

export const ping = new PingStore();
export const PING_GEOM = { PLAYER_Z, AI_Z, TABLE_HALF };
