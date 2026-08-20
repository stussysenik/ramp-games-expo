# Ramp E2E test harness (flowdeck + maestro)

Two tools, two jobs:

- **flowdeck** — build/run/install the dev app on a simulator or cabled device,
  and ad-hoc UI automation (screenshots, taps, swipes, a11y tree) while iterating.
- **maestro** — declarative, real-time E2E flows that drive the standalone app
  and assert on-screen state. These are the regression tests.

Both target the **standalone dev build** (`com.senik.ramparcade`), not Expo Go —
so flows exercise the real app with no launcher shell in the way.

## One-time per machine
```bash
# build + install the dev app on a booted simulator (also starts Metro)
cd apps/mobile && npx expo run:ios
# …or onto a cabled iPhone:
cd apps/mobile && npx expo run:ios --device
```

## Run the flows
```bash
maestro test apps/mobile/maestro/skate-smoke.yaml      # one flow
maestro test apps/mobile/maestro/                      # all flows
```

## Iterate visually with flowdeck (simulator)
```bash
SIM="iPhone 17 Pro Max"
flowdeck ui simulator screen  --simulator "$SIM"          # screenshot + a11y tree
flowdeck ui simulator tap     --point 50%,42% --simulator "$SIM"
flowdeck ui simulator swipe   --from 50%,58% --to 50%,36% --simulator "$SIM"
```

## Notes / gotchas learned
- The real-time sim keeps running **between** discrete tool calls, so judging
  difficulty from stop-motion screenshots is unreliable — use a maestro flow
  (tight real-time) or feel it on-device.
- flowdeck's exact-label `tap "Text"` is flaky on RN text nodes; prefer
  `--point` fractional coordinates.
- The trick prompt lives in the **top** HUD zone on purpose — the skater pops up
  through screen-center, so a centered prompt would occlude the trick.
