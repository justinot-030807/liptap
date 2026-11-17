# LIPTAP Architecture & Worker Ownership Boundaries

**LIPTAP: Battle Rap Manager** is an installable, offline-first PWA pixel-art management & battle-rap simulation game built with **React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Zustand + Vitest + vite-plugin-pwa**.

---

## 1. Strict Folder & File Ownership

Parallel workers MUST stay strictly inside their assigned directories to avoid merge/write conflicts.

| Owner | Owns (Read/Write) | Must NOT Edit |
|---|---|---|
| `architect` | `package.json`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`, `components.json`, `index.html`, `src/main.tsx`, `src/index.css`, `src/types/*`, `src/data/*`, `src/lib/*`, `scripts/*`, `.github/*`, `README.md`, `ARCHITECTURE.md` | `docs/` |
| `scout` | `docs/ASSETS_RESEARCH.md` | Everything outside `docs/` |
| `art-audio` | `src/assets/`, `src/sprites/`, `src/audio/`, `public/assets/`, `public/icons/` (polish), `public/favicon.*` (polish) | `src/types/`, `src/data/`, `src/engine/`, `src/components/`, `src/index.css` |
| `sim-engine` | `src/engine/`, `src/engine/__tests__/` | `src/sprites/`, `src/audio/`, `src/components/`, `src/types/` |
| `studio-ui` | `src/components/studio/`, `src/components/roster/`, `src/components/hud/`, `src/components/ui/` (shared shadcn primitives if needed — coordinate via board) | `src/engine/`, `src/sprites/`, `src/audio/`, `src/components/battle/`, `src/components/tournament/` |
| `battle-ui` | `src/components/battle/`, `src/components/tournament/` | `src/engine/`, `src/sprites/`, `src/audio/`, `src/components/studio/`, `src/components/roster/`, `src/components/hud/` |
| Integration / Coordinator | `src/App.tsx` (wires screens, HUD, audio unlock, feed toast/SFX bridge) | — |

> **Rule on shared contracts:** If any worker needs a new field in `src/types/game.ts`, `src/types/actions.ts`, or `src/data/`, request it on the swarm board (`@coordinator` / `@architect`) instead of duplicating or shadowing types locally.

---

## 2. Core Contracts

### Data & Types (`src/types/`, `src/data/`, `src/lib/`)
- `src/types/game.ts`: All domain models (`MC`, `Appearance`, `Studio`, `StudioStation`, `StaffMember`, `TrainingDrill`, `ComboRecipe`, `VenueDef`, `BattleSetup`, `BattleState`, `BattleEvent`, `BattleResult`, `ViralVideo`, `TournamentDef`, `TournamentInstance`, `GameState`, `SaveFile`).
- `src/types/actions.ts`: `GameStore`, `GameActions`, `ActionResult`, `GameFeedEvent`.
- `src/lib/rng.ts`: Deterministic `createRng(seed)` & `hashSeed(str)` — **all randomness in simulation and procedural sprites MUST use this** so replays and save reloads stay deterministic.
- `src/lib/utils.ts`: `cn()`, `formatPeso()`, `formatViews()`.
- `src/data/*`: Immutable starter content (`MC_POOL`, `DRILLS`, `COMBOS`, `STATION_DEFS`, `STAFF_CANDIDATES`, `STUDIO_TIERS`, `GEAR`, `VENUES`, `TOURNAMENTS`, `TACTICS`, `BEATS`, `JUDGES`, `BAR_LINES`, `POPUP_LINES`, `TRAITS`).

### Simulation Engine (`src/engine/` — owned by `sim-engine`)
Must export from `src/engine/store.ts` (and barrel `src/engine/index.ts`):
- `useGame`: Zustand store implementing `GameStore` from `@/types/actions`.
- Pure simulation sub-modules recommended inside `src/engine/`:
  - `clock.ts` (tick progression, weekly salary/upkeep, viral video decay & ad revenue, annual tournament opens, calendar events)
  - `training.ts` (start/complete drills, potential diminishing returns, "GREAT!" crits, Kairosoft combo detection)
  - `battle.ts` (3-round FlipTop-style engine, tactic RPS counters, beat synergy, stamina drain, choke checks, bar line interpolation, 3 judges + crowd hype `-100..+100`, `BattleEvent[]` log)
  - `tournament.ts` (4/8/16-slot knockout bracket generation, seeding, winner propagation, prize payouts, trophy awarding)
  - `persistence.ts` (`localStorage` save slots `auto`, `slot-1..3`, JSON export/import validation, version migration via `SAVE_VERSION`)
- Helper selectors (`getEffectiveStats(mc, state)` summing base + traits + equipped gear, etc.) exported cleanly for UI workers.

### Art, Sprites & Web Audio (`src/sprites/`, `src/audio/` — owned by `art-audio`)
- Read `docs/ASSETS_RESEARCH.md` first for verified assets & recommendations.
- `src/sprites/`:
  - Procedural / layered pixel sprite renderer driven by `MC['appearance']` (`skin`, `hair`, `cap`, `top`, `shades`, `mic`, `accessory`, `body`, `palette`, `seed`).
  - Provide clean React-friendly components or canvas helpers (e.g. `<McSprite appearance={...} anim="idle" | "walk" | "rap" | "choke" | "celebrate" scale={...} />`, `<StationSprite type={...} level={...} />`, `<VenueBackdrop backdrop={...} />`, `<TrophySprite sprite={...} />`).
  - Always set `image-rendering: pixelated` (or CSS class `.pixelated`).
- `src/audio/`:
  - 100% offline Web Audio API synthesizer + optional bundled CC0 samples in `public/assets/`:
    - Boom-bap / trap / jazz-rap / drill loop sequencer synced to `BeatDef['bpm']`
    - Retro & hip-hop SFX triggers: menu click, stat-up chime, `GREAT!` sparkle, combo fanfare, mic check, vinyl scratch, airhorn, crowd cheer/ooooh/boo, choke record-stop, cash register, trophy fanfare.
  - Respect `state.settings.musicVolume`, `sfxVolume`, `muted`. Handle browser autoplay unlock on first user gesture.

### Studio, Roster & HUD UI (`src/components/studio/`, `roster/`, `hud/` — owned by `studio-ui`)
- Consumes `useGame` (`@/types/actions`) and sprite/audio components.
- `hud/`: Top Kairosoft bar (date Week/Month/Year, cash `₱`, label fame, speed controls Pause/1x/2x/3x, active notifications/toasts, bottom/side tab nav, PWA install prompt button, Settings/Save-Load modal).
- `studio/`: Interactive Kairosoft-style studio floor grid (`StudioTierDef.gridSize`), placed `StudioStation` tiles with animated MCs training & speech-bubble shouts, build/move/upgrade station modal, studio tier upgrade, Staff hiring board (`STAFF_CANDIDATES`), Combo Book (`COMBOS` showing discovered vs `???` hints).
- `roster/`: Signed MC cards, detailed MC profile (6 core stats vs potential bars, traits, career record, YouTube viral video performance chart/list, gear inventory & equip slots, Scouting / Free Agent signing board).

### Battle & Tournament UI (`src/components/battle/`, `tournament/` — owned by `battle-ui`)
- `battle/`:
  - Pre-battle matchup card & Showcase booking modal (venue selector, opponent picker, 1v1 / 2v2 Dos Por Dos format).
  - Live 3-round Battle Stage: animated pixel MCs face-to-face on venue backdrop, crowd silhouettes reacting to signed `crowdHype` (-100..+100) meter, BPM pulse indicator, round tactic selector (`TACTIC_LIST` with RPS hints), scrolling Taglish bar feed + dramatic punchline/choke popups (`OHHHHH!`, `REBUTTAL!`, `Time!`, `3-0 Bodybag!`), 3-judge scorecard reveal & viral YouTube upload summary card.
- `tournament/`:
  - Seasonal tournament list & registration modal (entry fee, clout/fame gates, 1v1 or 2v2 team selection).
  - Full interactive knockout bracket tree (Round of 16 / QF / SF / Finals) showing seedings, scores, winner propagation, and Trophy Shelf.

---

## 3. Design System & Styling Rules

- **Theme**: Barangay court at night under sodium lamps — ink-plum background (`#14101f`), elevated plum cards (`#1f1930`), lamp-gold primary (`#f2b632`), crimson rivals/danger (`#e8384f`), jeepney-teal info/stat-ups (`#3cc4b8`), warm cream text (`#f6ecd8`).
- **Fonts** (self-hosted offline via `@fontsource`, configured in `src/index.css`):
  - `--font-pixel`: `'Silkscreen'` (headings, HUD badges, popups)
  - `--font-game`: `'Pixelify Sans'` (stats, buttons, roster names)
  - `--font-sans`: `'Atkinson Hyperlegible Next Variable'` (descriptions, bar lyrics, brackets)
- **Shadcn / 21st.dev**: `components.json` is configured for Tailwind v4 (`new-york`, `cssVariables: true`, `@/components/ui`). Any installed shadcn/21st.dev component MUST be sanitized to use semantic CSS variables (`bg-card`, `text-foreground`, `text-gold`, `border-border`) — never hardcoded `indigo-*`, `purple-*`, or neon gradients.
- **PWA & Relative Paths**: `vite.config.ts` uses `base: './'`. Any asset in `public/` MUST be referenced relative to `./` or `${import.meta.env.BASE_URL}` (never `/assets/...` with a leading slash) so GitHub Pages subpath deployments work cleanly.

---

## 4. Verification Commands

> **Windows PowerShell note:** Script execution policy may block `npm`/`npx` `.ps1` shims; use `npm.cmd` and `npx.cmd` in PowerShell.

```powershell
npx.cmd tsc -b --noEmit
npm.cmd run test
npm.cmd run build
```
