# LIPTAP Design System

LIPTAP is a vibrant, full-screen `100dvh` Kairosoft-inspired battle rap management game (*Game Dev Story* / *March to a Million* / *Boxing Gym Story* meets a sunny Pinoy FlipTop barangay). The UI uses a glossy toy-box pixel aesthetic: crisp dark-chocolate `2px` outlines (`#2a1d15`), hard `0 3px 0` pixel drop steps, bright cream window interiors (`#fffdf5`), warm parchment sub-rows (`#f6efd9`), a sunny Pinoy sky exterior backdrop (`#8ad3f5` to `#cbeeff`), and color-coded jewel accents.

## Color and Typography

All text pairings meet WCAG AA (`>= 4.5:1` for normal text). Bright jewel highlights (`#148f82`, `#38a1db`, `#3cb858`, `#e64545`) are applied as glossy top bevel caps and icon accents over deep high-contrast jewel fills so white/cream labels stay razor sharp while keeping the cheerful Kairosoft shine.

| Role | Token | Color | Contrast / Notes |
| --- | --- | --- | --- |
| Sky backdrop (top -> bottom) | `--sky-top` / `--sky-bottom` | `#8ad3f5` -> `#cbeeff` | Full-bleed viewport & exterior backdrop |
| Window interiors | `--card`, `--cream` | `#fffdf5` | Crisp opaque Kairosoft floating windows |
| Warm parchment sub-rows | `--background`, `--muted` | `#f6efd9` | Inset rows, stat tracks, sub-cards |
| Outline & primary ink | `--ink`, `--foreground` | `#2a1d15` | `2px` borders, pixel drop steps (`16:1` on cream) |
| Muted copy | `--muted-foreground` | `#5b4631` | Secondary labels & metadata (`8.7:1` on cream) |
| Primary Gold / Amber | `--primary` / `--primary-bevel` | `#ffbe2e` / `#c9830c` | Dark ink `#2a1d15` (`9.85:1`); text on cream uses `--gold` (`#824505`) |
| Jeepney Teal | `--teal` (cap `--teal-bright` / bevel) | `#0e6e63` (`#148f82` / `#0b5b52`) | Cream text `#fffdf5` (`6.0:1`); Almanac & player status |
| Kairosoft Sky Blue | `--sky` (cap `--sky-bright` / bevel) | `#1872a6` (`#38a1db` / `#125075`) | Cream text `#fffdf5` (`5.16:1`); Roster & Continue actions |
| Kairosoft Emerald | `--emerald` (cap `--emerald-bright` / bevel) | `#1d7530` (`#3cb858` / `#134f20`) | Cream text `#fffdf5` (`5.67:1`); Studio & Start actions |
| Coral Crimson | `--crimson` (cap `--crimson-bright` / bevel) | `#c42b2b` (`#e64545` / `#9e2020`) | Cream text `#fffdf5` (`5.53:1`); Battle, rival, danger & pause |
| Studio wood floor | `--wood` | `#e9b970` | Isometric cutaway floor accent |

- **Silkscreen** (`--font-pixel`): reserved for the chunky `LIPTAP` title logo, `BATTLE RAP MANAGER` enamel badge, and short arcade callouts.
- **Atkinson Hyperlegible Next Variable** (`--font-game`, `--font-sans`): headings, HUD pills, speed controls, navigation dock keys, buttons, badges, MC names, instructions, lyrics, and form copy (avoids ambiguous small-digit glyphs and ligatures).
- Disable ligatures globally (`font-variant-ligatures: none; font-feature-settings: 'liga' 0, 'clig' 0, 'dlig' 0;`) and use `tabular-nums` on all numeric counters, pesos, dates, percentages, and stats.
- No indigo/purple gradients, no glowing orbs, no eyebrow kickers above headings, and no emoji icons. Use crisp `<PixelIcon>` sprites in the HUD, title screen, navigation dock, and overlays.

## Layout and Interaction

- **Title screen**: Full-bleed `h-dvh` edge-to-edge animated `barangay-studio.webp` scene with gentle pan and drifting pixel clouds (respecting `prefers-reduced-motion`). Top-corner compact glossy pills provide language switching (`EN / Taglish / FIL`), PWA install (when installable), and save import. The chunky `LIPTAP` logo and `BATTLE RAP MANAGER` enamel badge sit upper-center; `New Career` and `Continue (N)` sit in the lower-center thumb zone with zero scrolling on `390x844` and desktop. Both open crisp Kairosoft floating window modals (with `StarterPicker` passing `mcId` to `McPortrait` and showing animated `<McSprite anim="hype">`).
- **Zero-scroll `100dvh` game shell**: `.game-shell` is locked to `h-dvh overflow-hidden flex flex-col`. The page never scrolls; only modal and sheet interiors scroll.
- **Persistent live world**: `<StudioView />` stays mounted whenever `!hasLiveBattle`. Secondary tabs (`roster`, `battle` matchmaker, `tournament`, `log`) open inside a floating `.kairo-sheet` cream window with a color-coded glossy header bar and `×` close button returning to `'studio'`, keeping the bustling studio peeking around the edges (`aria-hidden` + `inert` while covered). During a live battle (`hasLiveBattle`), `<BattleHub />` expands full-bleed `h-full` inside the main viewport without unmounting across the verdict transition.
- **Top status strip**: Compact floating glossy pills for cash, fame, calendar date with week progress, `Simulation speed` (`Pause / 1x / 2x / 3x`), and right-corner icon buttons (`Settings`, `Notifications` with badge, `Save`, plus audio mute on `md+`). Label name appears on wide screens (`lg+`) to avoid awkward mobile truncation.
- **Bottom corner action dock**: Optional slim dark-ink/gold news ticker (hidden during live battles) above a single 5-key `<nav aria-label="Main navigation">` dock (`Studio`, `Roster`, `Battle`, `Leagues`, `Almanac`) with color-coded glossy pixel buttons, crisp active indicators, and notification pips.
- **Accessibility & touch**: Interactive controls maintain `>= 44x44` CSS pixel targets on coarse/mobile pointers, crisp `focus-visible` outlines, safe-area inset padding, `prefers-reduced-motion` and in-game `reducedMotion` guards, and clean support for up to `130%` root text size without horizontal overflow.
