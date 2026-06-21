/**
 * leaderboard.ts — native client for the shared leaderboard.
 *
 * Points at the SAME live Vercel function the web arcade uses
 * (`ramp-skate-game.vercel.app/api/scores`, backed by Upstash Redis), so the
 * phone app and the website share one global board for free — no backend work.
 *
 * Built to never block or break the game: every request has a hard timeout
 * (AbortController), transient failures retry with backoff+jitter, and any
 * unrecoverable failure resolves to `null` so the caller falls back to the
 * in-memory session cache. Dependency-free.
 *
 * NOTE: the deployed function currently keys one global sorted set, so the
 * `game` param is forwarded for forward-compat but both games read one board.
 */

const BASE = 'https://ramp-skate-game.vercel.app';
const API = `${BASE}/api/scores`;
const TIMEOUT_MS = 6000;
const MAX_RETRIES = 2;

export interface Score {
  name: string;
  score: number;
}

interface BoardResponse {
  board?: Score[];
  error?: string;
}

// In-memory cache so the board survives screen navigation within a session.
const sessionCache: Record<string, Score[]> = {};

export function loadLocalBoard(game = 'skate'): Score[] {
  return sessionCache[game] ?? [];
}
export function saveLocalBoard(board: Score[], game = 'skate') {
  sessionCache[game] = board;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const backoff = (attempt: number) => sleep(250 * 2 ** attempt + Math.random() * 250);

function isValidBoard(b: unknown): b is Score[] {
  return (
    Array.isArray(b) &&
    b.every((r) => r && typeof (r as Score).name === 'string' && typeof (r as Score).score === 'number')
  );
}

async function request(method: 'GET' | 'POST', game: string, body?: unknown): Promise<Score[] | null> {
  const url = `${API}?game=${encodeURIComponent(game)}`;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const init: RequestInit = { method, signal: ctrl.signal };
      if (body !== undefined) {
        init.headers = { 'content-type': 'application/json' };
        init.body = JSON.stringify(body);
      }
      const res = await fetch(url, init);
      clearTimeout(timer);

      if (res.status === 503 || res.status === 404) return null;

      const data = (await res.json().catch(() => null)) as BoardResponse | null;
      if (res.ok) {
        if (!data) return null;
        return isValidBoard(data.board) ? data.board : [];
      }
      if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) {
        await backoff(attempt);
        continue;
      }
      return null;
    } catch {
      clearTimeout(timer);
      if (attempt < MAX_RETRIES) {
        await backoff(attempt);
        continue;
      }
      return null;
    }
  }
  return null;
}

/** Fetch the global top-N for a game. `null` if the remote is unreachable. */
export function fetchBoard(game = 'skate'): Promise<Score[] | null> {
  return request('GET', game);
}

/** Submit a run; resolves with the fresh global top-N, or `null` on failure. */
export function submitScore(game: string, name: string, score: number): Promise<Score[] | null> {
  return request('POST', game, { name, score, game });
}
