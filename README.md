# Ramp Pocket Arcade

Three pocket finance games share one headless r3f engine and one live leaderboard.

**Reviewed 2026-11-27** · 2026-06-21 → 2026-08-20 · 4 commits

- **What it is** — A pnpm-workspace arcade: Ramp Hoops, Ramp Ping and Ramp Skate, each a swipe-first 2.5D cabinet.
- **Focus** — One simulation and scoring core that serves native and web without duplicating game logic.
- **Learning outcome** — Compile a single TypeScript engine through both Metro and Vite while each platform keeps its own scene and HUD.
- **Innovation** — The engine is imported as source, not a build artifact, so each bundler compiles it with its own toolchain and no extra build step.
- **Build** — 60 days, 4 commits

## Screenshots / evidence

No captured visual surface — only app icons, favicons and a splash image are committed; no gameplay capture exists.

## Run

```bash
pnpm install
pnpm mobile      # start the Expo dev server (Metro)
pnpm ios         # open on the iOS simulator
pnpm android     # open on an Android emulator/device
pnpm web         # apps/web Vite dev server (once it exists)
```

## Details

- Each cabinet maps to a Ramp product: Hoops = Bill Pay, Ping = Expense, Skate = timing and completion.
- The shared board uses a Vercel function with an Upstash Redis sorted set; without credentials the client silently uses localStorage.
