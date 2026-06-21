/**
 * sfx.ts — procedural-audio facade for the arcade.
 *
 * The web arcade synthesised every cue with WebAudio (zero downloads, always
 * plays). WebAudio doesn't exist in React Native, so this is staged:
 *
 *   v1 (now): cues are SILENT no-ops, BUT the musical transport is real — a
 *   112-BPM beat clock runs so the on-beat double-points reward still works and
 *   game timing stays honest. `startBeat`/`stopBeat`/`onBeat` are fully live.
 *
 *   v2 (task: wire audio): swap the no-op `play` for an expo-audio sample pool
 *   (small synthesised one-shots bundled as assets) and tick the transport off
 *   an expo-audio clock. The public surface here won't change.
 */

export type Cue =
  | 'start' | 'swish' | 'bucket' | 'levelup' | 'onbeat' | 'miss' | 'over'
  | 'flick' | 'clank' | 'rim';

const BPM = 112;
const BEAT_MS = (60 / BPM) * 1000;
const ON_BEAT_WINDOW_MS = 110; // how close to the pulse counts as "on beat"

class Sfx {
  private beatStart = 0;
  private running = false;

  /** Fire a one-shot cue. Silent in v1 (see file header). */
  play(_cue: Cue) {
    // no-op until the expo-audio sample pool lands
  }

  /** Start the musical transport (the 4/4 groove the games sync to). */
  startBeat() {
    this.beatStart = Date.now();
    this.running = true;
  }

  stopBeat() {
    this.running = false;
  }

  /** True if the caller acted within the on-beat window of the nearest pulse. */
  onBeat(): boolean {
    if (!this.running) return false;
    const elapsed = Date.now() - this.beatStart;
    const phase = elapsed % BEAT_MS; // 0 → just hit a beat
    const dist = Math.min(phase, BEAT_MS - phase);
    return dist <= ON_BEAT_WINDOW_MS;
  }
}

export const sfx = new Sfx();
