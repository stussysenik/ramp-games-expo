# Ramp Pocket Arcade

A unified roster of pocket finance games on **one r3f engine**, shipped to **native (Expo)** and **web (Vite)**. Every game shares a single 2.5D poster look, a swipe-first control language, and one live global leaderboard.

> Each cabinet is a finance ramp in disguise: *Ramp Skate* = Expense (timing · completion), *Ramp Hoops* = Bill Pay (timing · probability). The game is the hero; Ramp is the vibe.

## Status

| Piece | State |
|---|---|
| **Ramp Hoops** (mobile) | ✅ Fully playable — **the headliner**. Flick-to-shoot 3D basketball: drag for power + aim, real ballistic arc, swish/bucket/brick detection, combo × on-beat, drifting rim by level, clutch slow-mo, lives + run-over flow |
| **Ramp Ping** (mobile) | ✅ Fully playable — table-tennis rally: timing-window returns, swipe to place the shot, an AI you can ace, combo × on-beat, speed ramp by level, lives + run-over flow |
| **Ramp Skate** (mobile) | ✅ Fully playable — 2.5D r3f world, swipe-combo trick controls (←flip →heel ↓shuv ↻spin ↑pop), slow-mo windows, scoring, run-over flow |
| **Home hub** | ✅ Arcade front door, **light poster-paper design** — tap a cabinet to drop in; deep-links to `/hoops`, `/ping` and `/skate` |
| **Live leaderboard** | ✅ One shared global board across web + mobile (Vercel function + Upstash Redis) |
| **`apps/web`** (Vite + r3f) | ⬜ Planned — proves the engine unifies end-to-end in a browser |

## Architecture

A pnpm-workspaces monorepo. The **engine is the headless layer** (sim, data, three geometry — platform-agnostic), and each **app owns its view layer** (RN vs DOM diverge, so scene/HUD/gesture binding live per-platform).

```
ramp-games-expo/
├── apps/
│   └── mobile/          @ramp/mobile — Expo SDK 56, expo-router, r3f/native + expo-gl
│       ├── app/         routes: index (hub) · hoops · ping · skate
│       └── src/         view layer per game: {Hoops,Ping,Skate}Scene + Hud, gestures, stores, theme
└── packages/
    └── engine/          @ramp/engine — shared TS source, consumed by Metro AND Vite
```

**Stack:** r3f + three (both targets) · pnpm monorepo · Metro/Babel (mobile) · rolldown-vite/oxc (web, planned) · oxlint repo-wide. No Threlte, no Theatre.js — both are web-only and break the unify.

The engine is consumed as **TypeScript source** (not a build artifact), so Metro and Vite each compile it with their own toolchain — no separate build step.

## Prerequisites

- **Node** ≥ 20 (developed on 26)
- **pnpm** ≥ 11 (`corepack enable` or `npm i -g pnpm`)
- **Expo Go** on your phone (App Store / Play Store) for device runs

## Setup

```bash
pnpm install
```

## Run

Run scripts from the **repo root** — they delegate to the right workspace. Running `expo` from the root directly will fail (`expo` lives in `apps/mobile`, not root).

```bash
pnpm mobile      # start the Expo dev server (Metro)
pnpm ios         # open on the iOS simulator
pnpm android     # open on an Android emulator/device
pnpm web         # apps/web Vite dev server (once it exists)
```

### On a physical phone (Expo Go)

This is a **managed** Expo project (no `ios/`/`android/` native dirs), so device runs go through **Expo Go over your network** — no USB cable required.

1. `pnpm mobile` (or `cd apps/mobile && npx expo start`)
2. Phone and Mac on the **same Wi-Fi**
3. Scan the QR with the iOS **Camera app** (Android: scan inside Expo Go), or open the `exp://<lan-ip>:8081` URL manually in Expo Go

If your Wi-Fi isolates clients (guest/corporate networks), use tunnel mode:

```bash
cd apps/mobile && npx expo start --tunnel
```

## Quality

```bash
pnpm lint        # oxlint across apps + packages
pnpm typecheck   # tsc --noEmit in every workspace
```

## Roadmap

1. **Extract the engine** — move rig/gestures/store/HUD primitives/leaderboard from `apps/mobile/src` into `packages/engine` so games share it (three games now prove the shared pattern: store + scene + gesture + HUD).
2. **`apps/web`** — Vite + r3f, the games playable in a browser off the same engine (proves the unify end-to-end).
3. **More games** — head-soccer → billiards, on the same template.

## License

See [LICENSE](./LICENSE).
