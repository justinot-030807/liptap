# LIPTAP: Open-Source Asset, Audio & Design Research

> **Owner:** `scout`  
> **Target Project:** **LIPTAP: Battle Rap Manager** (Kairosoft-style pixel-art management & FlipTop-inspired Pinoy battle-rap sim, installable offline PWA)  
> **Verification Rule:** Every repository URL, npm package, license, sprite dimension, and file path below was directly verified via GitHub raw/API inspection, the npm registry, and shell tooling during discovery.

---

## 1. Pixel-Art Sprites, Emotes, Tilesets & Icon Libraries

### 1.1 Verified Permissive Repositories & Packages (Approved for Integration)

| Resource | Repository / Package | Verified License | Verified Contents & Dimensions | Best Use in LIPTAP |
| :--- | :--- | :--- | :--- | :--- |
| **Kenney All-in-1 Tree** (`shorepine/kenney`) | `https://github.com/shorepine/kenney` (`main`) | **CC0 1.0 Universal** (verified in `LICENSE.txt` & `README.md`) | `48,194` indexed entries in `index.tsv` (`path`, `description`, `WxH`, `bytes`). Includes:<br>• `2d/RPG Urban Pack/` (`576` PNGs, `16x16` px — `486` `Tiles/` + `90` `Bonus/Tiles/`): urban buildings, sidewalks, props, 4-way characters<br>• `2d/Emote Pack/` (`240` PNGs, `16x16` px in `Pixel/Style 1/`): `emote_anger.png`, `emote_bars.png`, `emote_cash.png`, `emote_exclamation.png`, `emote_faceAngry.png`, `emote_faceHappy.png`, `emote_idea.png`, `emote_laugh.png`, `emote_music.png`, `emote_question.png`, `emote_sleep.png`, `emote_star.png`, `emote_stars.png`, `emote_swirl.png`, etc.<br>• `2d/Roguelike City Pack/` (`1,036` PNGs, `16x16` px)<br>• `2d/Tiny Town/` (`132` PNGs, `16x16` px)<br>• `2d/Isometric Tiles City/` (`139` PNGs, `32x32` / `22x37` / `22x46` px)<br>• `ui/UI Pack - Pixel Adventure/` (`504` PNGs, `32x32` px)<br>• `icons/Input Prompts Pixel/` (`816` PNGs, `16x16` px) | **Primary external PNG source:** overhead Kairosoft-style emote bubbles (`Emote Pack`), urban court/bar/stage props & tiles (`RPG Urban Pack`, `Roguelike City Pack`), and retro pixel HUD frames (`UI Pack - Pixel Adventure`). |
| **Pixel Agents (Chibi Sprite Sheets + TS Matrix Pattern)** (`adelinoles/pixel-agents-construction-site`) | `https://github.com/adelinoles/pixel-agents-construction-site` (`main`) | **MIT License** (`LICENSE`) for code; 6 character sprites derived from **JIK-A-4 MetroCity** (*"completely free asset pack for top down games. You can use it as you wish; credits appreciated"*) | • `webview-ui/public/assets/characters/char_0.png`..`char_5.png` — verified **`112x96` px** (`7 cols × 16px` wide, `3 rows × 32px` tall) top-down chibi walk/idle/work sheets<br>• `webview-ui/src/office/sprites/spriteData.ts` — pure TypeScript 2D hex-palette `SpriteData` (`string[][]`) matrices rendered onto Canvas 2D with `imageSmoothingEnabled = false` | **Reference architecture + optional chibi base templates:** adopt the exact `SpriteData` 2D hex-array + Canvas 2D colorize/cache pattern for our modular MC compositor & studio furniture (`writing_desk`, `vocal_booth`, `beat_station`, etc.). *(Note: Do NOT assume Donarg's office tileset is present; it is excluded from that repo as a paid asset.)* |
| **Pixelarticons** (`halfmage/pixelarticons`) | `https://github.com/halfmage/pixelarticons` (`master`) / npm `pixelarticons@2.4.2` | **MIT License** | `1,036` pixel-art SVG icons drawn on a strict `24x24` grid with zero anti-aliasing and `fill="currentColor"`. Available as raw SVGs, React components, or webfont. | **HUD & UI Pixel Icons:** crisp trophies, mics, cash, flames, calendars, locks, music notes, and navigation icons that tint cleanly via Tailwind `text-gold` / `text-teal` / `text-crimson`. |
| **HTML5 Pixel Sprite Generator** (`ArtBIT/pixel-sprite-generator`) | `https://github.com/ArtBIT/pixel-sprite-generator` (`master`) | **MIT License** | TypeScript + Vite procedural pixel-sprite mask & palette-ramp generator (`seed`-driven templates, mirroring, sprite-sheet export). | **Procedural Mask/Variation Reference:** useful pattern for `seed`-driven pixel variations (hats, hair, chains, props, trophy icons) on `Appearance.seed`. |
| **JS Procedural Sprite Generator** (`zfedoran/pixel-sprite-generator`) | `https://github.com/zfedoran/pixel-sprite-generator` (`master`) | **MIT License** | Compact combinatorial pixel-grid mask + shading outline generator (`Sprite`, `Mask`). | Lightweight reference for automatic 1px dark pixel outlines (`#14101f`) and highlight/shadow ramps on procedurally layered sprites. |
| **Kenney Roguelike Sprite Builder** (`matt-dray/roguelike-sprite-builder`) | `https://github.com/matt-dray/roguelike-sprite-builder` (`main`) | **MIT License** (uses Kenney CC0 parts) | Browser compositor pattern combining modular Kenney `16x16` character body/clothing/accessory layers. | Reference for layer-order compositing rules. |

### 1.2 Rejected / Avoided Visual Repos (Verified License or Scope Traps)

Do **not** pull assets from these repositories into `LIPTAP`:

1. **`LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator`**: Repo license is **GPL-3.0**, with mixed GPL / CC-BY-SA sprite layers (incompatible with MIT/clean commercial distribution without copyleft propagation), and `64x64` RPG fantasy proportions clash with Kairosoft-style `16x24` / `24x32` chibi aesthetics.
2. **`MCPBytes/mcpbytes-pixel-sprite`**: Licensed under **AGPL-3.0** (strong copyleft).
3. **`joangeldelarosa/pxlkit`**: Uses a split `LICENSE-CODE` (MIT) + custom `LICENSE-ASSETS` requiring visible product attribution and restricting standalone redistribution; `halfmage/pixelarticons` gives `1,036` icons under pure **MIT**.
4. **`ZieIony/TinySwords` (Pixel Frog Tiny Swords)**: Repo code is MIT, but Pixel Frog's official asset terms restrict bundling/redistribution of raw art files inside public source repositories.
5. **`pixel-boy/NinjaAdventure` (GitHub repo)**: Contains no root `LICENSE` file in the GitHub Godot project and only 4 sample characters (`ninja_blue`, `samurai_blue`, `samurai_green`, `pig`); the full CC0 pack is distributed separately on itch.io.
6. **Donarg `Office Interior Tileset (16x16)` / LimeZu `Modern Interiors`**: Paid commercial tilesets referenced in third-party virtual office projects—not free/open-source.

### 1.3 Verified Pull Commands for Visual Assets (`art-audio`)

Use `--filter=blob:none --sparse` on `shorepine/kenney` so you only download the exact `16x16` / `32x32` packs needed rather than all `48,194` files:

```powershell
# 1. Sparse-clone only needed CC0 Kenney packs into a temporary folder
git clone --depth 1 --filter=blob:none --sparse https://github.com/shorepine/kenney.git .tmp-kenney
cd .tmp-kenney
git sparse-checkout set "2d/RPG Urban Pack" "2d/Emote Pack/Pixel/Style 1" "2d/Roguelike City Pack" "ui/UI Pack - Pixel Adventure"
cd ..

# 2. Optional: install MIT pixel-art SVG icon library (matches Vite + React + Tailwind)
npm install pixelarticons

# 3. Optional: inspect MIT chibi sheet dimensions & sprite-matrix helpers
git clone --depth 1 --filter=blob:none --sparse https://github.com/adelinoles/pixel-agents-construction-site.git .tmp-pixel-agents
cd .tmp-pixel-agents
git sparse-checkout set "webview-ui/public/assets/characters" "webview-ui/src/office/sprites"
cd ..
```

*(Delete `.tmp-*` scratch clones after copying/adapting the needed CC0 PNGs into `public/assets/sprites/` or `src/assets/`.)*

---

## 2. Audio, Boom-Bap Beats & Retro/Hip-Hop SFX

### 2.1 Verified Permissive Audio Repos & npm Packages

| Resource | Repo / npm Package | Verified License | Verified Contents & Capabilities | Best Use in LIPTAP |
| :--- | :--- | :--- | :--- | :--- |
| **SFX Kit (`wyzowl/sfx-kit`)** | `https://github.com/wyzowl/sfx-kit` (`main`) | **CC0 1.0 Universal** (`LICENSE`) | `320` original WAVs with `sounds.json` + `catalogue.md` (duration, sync point, mix notes). Verified high-value categories:<br>• `sounds/celebration/`: `celebration-applause-big.wav` (`4.58s`), `celebration-applause-small.wav` (`2.94s`), `celebration-popper.wav` (`0.95s`), `celebration-confetti.wav` (`2.05s`)<br>• `sounds/booms-and-bass/`: `bass-808-short.wav` (`0.68s`), `bass-808-medium.wav` (`1.47s`), `bass-808-long.wav` (`2.55s`), `boom-drop-*.wav`, `boom-hit-*.wav`<br>• `sounds/interface/`: `click-clap-firm.wav`, `click-clap-medium.wav`, `click-clap-soft.wav`<br>• `sounds/money/`: `money-register.wav`, `money-coin-drop.wav`, `money-notes.wav`<br>• `sounds/notifications/`: `notification-alert-clear.wav`, `notification-error-clear.wav`, `notification-failure-deflate.wav` | **Curated CC0 WAV Library:** cherry-pick `10–15` lightweight clips (convert/trim to `.ogg`/`.mp3` or short `.wav` under `public/assets/sfx/`) for authentic crowd applause, 808 battle drops, cash-register payouts, and deflate choke cues. |
| **ZzFX (`KilledByAPixel/ZzFX`)** | `https://github.com/KilledByAPixel/ZzFX` / npm `zzfx@1.4.0` | **MIT License** | `<1 KB` zero-dependency Web Audio procedural SFX synthesizer using 20-number preset arrays. Built-in browser sound designer & precache buffer support. | **Core Retro Game SFX:** Kairosoft stat-up chimes, training progress ticks, combo fanfare arpeggios, level-up stings, and menu pops with `0 KB` audio file bloat. |
| **ZzFXM (`keithclark/ZzFXM` & `@zzfx-studio/zzfxm`)** | `https://github.com/keithclark/ZzFXM` / npm `@zzfx-studio/zzfxm@0.1.5` | **MIT License** | Tiny algorithmic MOD-style tracker built on ZzFX (`AudioBufferSourceNode` stereo loops, tracker + MOD converter). | **Optional Chiptune Menu/Studio Loops:** ultra-lightweight looping background chiptune themes for studio idle mode. |
| **plinkfx (`maximilianfeix/plinkfx`)** | `https://github.com/maximilianfeix/plinkfx` / npm `plinkfx@0.3.0` | **(MIT AND CC0-1.0)** | `274` CC0 procedural SFX in a `3.1 kB` player (`23.8 kB` gzipped full catalog, tree-shakeable). Features 4 auto-rotated takes per SFX, `cooldown` + max `voices` mix protection, `combo-chain` semitone pitch escalation, and a CLI to export WAV/OGG. | **Drop-In Kairosoft Mix-Protected UI/Combo SFX:** `play('combo-chain', { rate: 2 ** (n / 12) })` fits Kairosoft combo popups and rapid training tick spam without clipping. |
| **jsfxr (`chr15m/jsfxr`)** | `https://github.com/chr15m/jsfxr` / npm `jsfxr@1.4.1` | **Unlicense (Public Domain)** | Classic `sfxr` 8-bit synth (`pickupCoin`, `powerUp`, `hitHurt`, `explosion`, `blipSelect`) + JSON parameter serialization. | Alternative or companion 8-bit preset synthesizer for punchline hits & arcade buzzers. |
| **Kenney Interface & UI Audio (`Calinou/kenney-interface-sounds`, `Calinou/kenney-ui-audio`)** | `https://github.com/Calinou/kenney-interface-sounds` & `Calinou/kenney-ui-audio` (`master`) | **CC0 1.0 Universal** (`LICENSE.txt`) | `100` interface WAVs (`click_001..005.wav`, `confirmation_001..004.wav`, `error_001..006.wav`, `bong_001.wav`) + `50` UI WAVs (`switch1..`, `rollover1..`). | Crisp tactile clicks, toggle snaps, modal open/close, and error buzzes. |
| **Chip Sounds (`subsoap/chip-sounds`)** | `https://github.com/subsoap/chip-sounds` (`master`) | **CC0 1.0 Universal** (`LICENSE`) | `150+` ear-friendly lofi retro WAVs (`bonus_1..3.wav`, `boom_1..9.wav`, `flub_1..5.wav`, `dash_1..4.wav`). | `flub_*.wav` & `bonus_*.wav` pair directly with battle stumbles/chokes and training crits. |
| **Sound CC0 (`code4fukui/sound-cc0`)** | `https://github.com/code4fukui/sound-cc0` (`main`) | **Unlicense / CC0** (`LICENSE` + `sounds.csv`) | Compact CC0 WAV bundle including `bell1.wav`, `cracker1.wav`, `switch1.wav`, `wahaha.wav` (crowd laugh!). | `bell1.wav` (round start/time bell) & `wahaha.wav` (comedy-angle crowd laugh flavor). |
| **Tone.js (`Tonejs/Tone.js`)** | `https://github.com/Tonejs/Tone.js` / npm `tone@15.1.22` | **MIT License** | Full Web Audio DAW framework (transport, synths, samplers, effects). | Optional if advanced DSP is desired, though a **custom ~4 KB Web Audio Lookahead Sequencer** avoids adding ~150 KB to the PWA bundle. |

### 2.2 Rejected / Caution Audio Repos (Verified)

1. **`GoogleChromeLabs/airhorn`**: **DO NOT USE `airhorn.mp3` or images.** Verified `LICENSE` states: *"All image and audio files (including *.png, *.jpg, *.svg, *.mp3, *.wav and *.ogg) are licensed under the CC-BY-NC license."* (Non-commercial restriction!) Instead, synthesize the DJ airhorn directly via Web Audio API (see §5).
2. **`GareBear99/Free-808-Producer-Kit`**, **`tidalcycles/Dirt-Samples`**, **`danigb/samples` (root)**: No unified root `LICENSE` file in GitHub API (`license=NONE`), and `danigb/samples` mixes per-folder licenses (`CC0`, `CC-BY 3.0`, etc.). Prefer **`wyzowl/sfx-kit` (CC0-1.0)** + pure Web Audio synthesis so licensing stays 100% uniform and clean.

### 2.3 Exact Audio Pull Commands (`art-audio`)

```powershell
# Lightweight procedural SFX packages (choose zzfx + plinkfx or jsfxr; 100% offline, tiny bundle)
npm install zzfx plinkfx

# Sparse-pull only needed CC0 WAVs from wyzowl/sfx-kit & Calinou/kenney-interface-sounds
git clone --depth 1 --filter=blob:none --sparse https://github.com/wyzowl/sfx-kit.git .tmp-sfx-kit
cd .tmp-sfx-kit
git sparse-checkout set "sounds/celebration" "sounds/booms-and-bass" "sounds/money" "sounds/notifications" "sounds/interface"
cd ..

git clone --depth 1 https://github.com/Calinou/kenney-interface-sounds.git .tmp-kenney-sfx
```

---

## 3. UI, Design Guidance (`impeccable`) & `@21st-dev/cli` Findings

### 3.1 `impeccable` Design Skill Guidance

Reviewed `C:\Users\Hp\.gemini\skills\impeccable\SKILL.md`, `reference/new-work.md`, `reference/craft-floor.md`, and `reference/mode-operate.md`:

1. **Surface Mode Discipline (`Operate` + Embedded Pixel Diorama):**
   - LIPTAP's roster tables, training queues, shop, finances, and tournament brackets are **Operate** surfaces: users manage numbers, timers, and decisions quickly. Scanability, standard accessible controls, clear hierarchy, and `tabular-nums` outrank visual gimmicks.
   - The **"world"** ("barangay court at night under sodium lamps", already encoded in `src/index.css`) supplies **palette, pixel/game typography, density, and signature pixel stages** (Studio Diorama & Live Battle Stage)—never let decorative frames obscure controls or text legibility.
2. **Craft Floor Non-Negotiables (for `studio-ui` and `battle-ui`):**
   - **Contrast:** Body and placeholder text `>= 4.5:1`, large display text `>= 3:1`. Tint secondary text from the palette (`--muted-foreground: #b3a6c9` on `#14101f` / `#1f1930`), never uncalibrated gray.
   - **No AI Slop / Refused Defaults:**
     - **NEVER** use indigo/purple-to-blue neon gradients, generic glowing orbs, nested rounded cards, gradient text, or `border-left` / `border-right` stripe accents > `1px`.
     - **NEVER** add eyebrow/kicker labels above headings. Let headings stand on their own weight.
     - **NEVER** use raw emoji as UI icons (`🔥`, `🎤`, `💰` in HUD buttons) — use consistent `lucide-react` or `pixelarticons` SVG icons (plus `Emote Pack` pixel sprites inside the canvas stage).
   - **Complete UI States & Accessibility:** Provide explicit loading/empty/error/disabled/hover/`focus-visible` states, respect `prefers-reduced-motion` (already wired in `src/index.css`), and keep mobile responsive layouts clean for the installable PWA.

### 3.2 `@21st-dev/cli` & `npx` Shell Findings (Windows PowerShell)

Tested directly in `c:\Users\Hp\Downloads\LIPTAP`:

1. **PowerShell Execution Policy Gotcha (`npx.ps1` blocked):** Running `npx @21st-dev/cli ...` fails in this Windows PowerShell environment with `UnauthorizedAccess` (`npx.ps1 cannot be loaded because running scripts is disabled on this system`).
   - **Fix:** Always invoke **`npx.cmd @21st-dev/cli ...`** (or `cmd /c npx ...`). Same applies if invoking `npx.cmd shadcn@latest ...`.
2. **Auth Status of `@21st-dev/cli` (`v1.18.0`, MIT):**
   - `npx.cmd @21st-dev/cli logo "<brand>" --limit 5 --json` **WORKS FREE WITHOUT SIGN-IN** (uses `svgl.app`, verified with `npx.cmd @21st-dev/cli logo "youtube" --limit 3 --json`, returning clean SVG URLs usable for the in-game Viral Video / YouTube upload views screen).
   - `npx.cmd @21st-dev/cli search ...` and `usage --json` currently return: `Not signed in. Run 21st login or set TWENTYFIRST_TOKEN.`
3. **Recommended UI Component Workflow:**
   - `architect` has already initialized `components.json` (`style: "new-york"`, `tailwind.css: "src/index.css"`, `cssVariables: true`, `iconLibrary: "lucide"`) with Tailwind v4 (`@tailwindcss/vite`), `class-variance-authority`, `clsx`, `tailwind-merge`, and `lucide-react`.
   - Build/install standard shadcn primitives (`npx.cmd shadcn@latest add button card tabs dialog badge progress tooltip` if desired, or write lightweight Tailwind v4 components bound to `src/index.css` semantic tokens) + `pixelarticons` (`MIT`) for pixel-crisp HUD icons, and use `npx.cmd @21st-dev/cli logo ...` for any brand SVGs (e.g., YouTube viral icon). Whenever adding any external component, **sanitize all hardcoded Tailwind colors** to LIPTAP's semantic tokens (`bg-card`, `text-gold`, `bg-crimson`, `text-teal`, `border-border`).

---

## 4. Recommended Visual Architecture (Kairosoft × Pinoy Underground Hip-Hop)

### 4.1 Color Palette & Typography (Synced with `src/index.css` & `vite.config.ts`)

`architect`'s scaffold already establishes the exact **"Barangay Court at Night Under Sodium Lamps"** design tokens in `src/index.css`. Keep this exact system across `sprites/`, `studio-ui/`, and `battle-ui/`:

| Token / Role | Dark Mode (Default) | Light Parchment Fallback | Usage |
| :--- | :--- | :--- | :--- |
| `--background` | `#14101f` (Ink Plum Night) | `#f4ead5` (Warm Parchment) | App ground, canvas void, pixel sprite `1px` dark outline |
| `--card` / `--popover` | `#1f1930` / `#241d38` | `#fbf4e4` | HUD cards, MC dossier sheets, bracket nodes |
| `--primary` / `--gold` | `#f2b632` (Sodium Lamp Gold) | `#b9831a` | Primary CTA, wins, trophies, `₱` cash, FlipTop championship accents |
| `--destructive` / `--crimson` | `#e8384f` (Manila Crimson) | `#b81d33` | Rivals / Side B, choke alerts, negative traits, `3-0 Bodybag!` flashes |
| `--teal` / `--hype-a` | `#3cc4b8` (Jeepney Teal) | `#1b8a86` | Player label / Side A hype, stat-ups, combo sparkle accents |
| `--foreground` / `--cream` | `#f6ecd8` | `#1d1729` | Primary readable text |
| `--muted-foreground` | `#b3a6c9` | `#5f5470` | Secondary labels, captions (`>= 4.5:1` contrast on `#14101f` / `#1f1930`) |
| `--success` / `--warning` | `#6fd36a` / `#f29a32` | `#3f8f3a` / `#c77a12` | Energy recovery, combo discovery, stamina warning |

**Typography Pairing (already self-hosted offline via `@fontsource/*`):**
- **Display / Titles / Battle Popups (`--font-pixel`):** `'Silkscreen'` — crisp bitmap arcade geometry for *"TIME!"*, *"3-0 BODYBAG!"*, and section headers.
- **Game HUD / MC Names / Stats (`--font-game`):** `'Pixelify Sans'` — retro pixel personality while staying legible for Filipino/Taglish names and scores.
- **Body / Battle Bars / Brackets (`--font-sans`):** `'Atkinson Hyperlegible Next Variable'` with `font-variant-numeric: tabular-nums` — high-clarity legibility for multi-line battle punchlines, contracts, and tournament brackets on mobile & desktop.

### 4.2 Hybrid Sprite Architecture: Procedural Layered MC Compositor + CC0 Tiles

To make every MC in `src/types/game.ts` look unmistakably **Kairosoft-meets-FlipTop** (with `6` skin tones, `10` hair styles, `8` cap styles, `8` tops including `barong_hoodie` & `basketball_jersey`, `5` shades, `5` mics, `9` accessories including `rosary` / `towel` / `notebook`, `4` body builds, and `10` named `PaletteKey` ramps), pure static sprite sheets won't cover all combinations.

**Recommended Hybrid Approach (`src/sprites/`):**
1. **Chibi MC Layer Compositor (`24x32` logical pixel grid, rendered at integer scales `2x` / `3x` / `4x` on Canvas 2D with `imageSmoothingEnabled = false`):**
   - Adopt the pure TypeScript `SpriteData` (`string[][]` / indexed palette grid) approach proven in `adelinoles/pixel-agents-construction-site`, with automatic `1px` `#14101f` dark pixel outlining (per `ArtBIT/pixel-sprite-generator` / `zfedoran`).
   - Composite deterministically in **7 Z-ordered layers** directly from `MC['appearance']` + `MC['equippedGear']`:
     1. **Drop Shadow & Floor Ring** (player Side A `--teal` vs rival Side B `--crimson` subtle stage ring)
     2. **Body + Skin Ramp** (`BodyType`: `slim`, `regular`, `stocky`, `tall`; `SkinTone`: `kayumanggi_light`, `kayumanggi`, `morena`, `moreno_deep`, `mestizo`, `tan`)
     3. **Top / Outfit** (`hoodie`, `oversized_tee`, `basketball_jersey`, `sando`, `bomber`, `windbreaker`, `flannel`, `barong_hoodie` tinted with `topColor` + `PaletteKey` accent trim)
     4. **Face & Expression** (eyes/brow/mouth supporting `idle`, `spit_bars` open mouth, `choke_sweat` wide eyes, `hype_jump` grin)
     5. **Hair & Headwear** (`HairStyle` clipped under `CapStyle`: `snapback`, `fitted`, `bucket`, `beanie`, `durag`, `headband`, `backwards_cap` using `hairColor` / `capColor`)
     6. **Eyewear & Accessories** (`ShadesStyle`: `aviator`, `square`, `round`, `sport_visor`; `AccessoryStyle`: `chain`, `rosary`, `towel`, `headphones`, `notebook`, `grillz`, `earring`, `sleeve_tattoo`)
     7. **Hands + Mic** (`MicStyle`: `classic`, `gold`, `wireless`, `vintage`, `taped` animated during battle gestures)
   - **Required Animation States:** `idle` (2-frame Kairosoft head-bob), `walk` (4-frame side/front stroll between studio stations), `train` (station-specific pose: pen-scribble at `writing_desk`, head-nod at `beat_station`, shadowbox/bag-hit at `heavy_bag`, mic-stance at `vocal_booth` / `cypher_corner`, screen-glow at `video_lab`), `spit_bars` (4-frame arm-pump + mic bounce synced to BPM), `choke` (sweat drop + freeze), `hype` (victory jump).
   - **Cache:** Render each unique `MC` state frame into an offscreen `HTMLCanvasElement` / `ImageBitmap` keyed by `appearance + animationState + frameIndex` so 60fps studio & battle rendering costs near-zero CPU.
2. **CC0 Kenney Sprites for Environment, Props & Overhead Emotes (`public/assets/sprites/`):**
   - **`2d/Emote Pack/Pixel/Style 1/` (`16x16` CC0):** Map directly to training & battle events:
     - `emote_idea.png` / `emote_bars.png` → combo discovery / fire scheme
     - `emote_star.png` / `emote_stars.png` → `"GREAT!"` training crit / haymaker
     - `emote_drop.png` / `emote_swirl.png` → `stumble` / `blank` choke
     - `emote_anger.png` / `emote_faceAngry.png` → `personals` / `aggro` heat
     - `emote_laugh.png` / `emote_faceHappy.png` → `comedy_angle` pop
     - `emote_music.png` → `beat_station` / live beat active
     - `emote_cash.png` → purse / YouTube ad payout
   - **`2d/RPG Urban Pack/` + `2d/Roguelike City Pack/` (`16x16` CC0):** Use ground/road/brick/speaker/bench/lamp tiles to build the 6 `VenueDef['backdrop']` stages (`court`, `bar`, `club`, `tent`, `dome`, `arena`) and the isometric/top-down Studio floor & street border (`Barangay Covered Court` with sodium-lamp glow, `Underground Bar`, `B-Side Makati` courtyard, up to `Araneta Coliseum` spotlight rig), topped with pixel-art silhouette crowds bobbing in sync with `crowdHype`!
   - **6 Trophy Sprites (`TrophyDef['sprite']`):** Render `plaque`, `mic_bronze`, `mic_silver`, `mic_gold`, `belt`, `chain` as crisp `32x32` pixel plates (procedural `SpriteData` or pixelarticons-inspired vectors).

### 4.3 Recommended `PaletteKey` & `SkinTone` Color Ramps for `art-audio`

```ts
// Skin tones (base, shadow, highlight) for MC pixel compositor
export const SKIN_RAMPS = {
  kayumanggi_light: { base: '#d8a47f', shadow: '#b57c58', highlight: '#efc3a2' },
  kayumanggi:       { base: '#be845c', shadow: '#965f3d', highlight: '#d8a079' },
  morena:           { base: '#9d6744', shadow: '#77472a', highlight: '#ba825d' },
  moreno_deep:      { base: '#78492e', shadow: '#552f1b', highlight: '#946143' },
  mestizo:          { base: '#ebc3a7', shadow: '#c79779', highlight: '#fae0cb' },
  tan:              { base: '#c98e5b', shadow: '#9e683b', highlight: '#e0ab7b' },
} as const;

// 10 PaletteKey ramps (primary, secondary, trim) aligned to LIPTAP's night-court theme
export const PALETTE_RAMPS = {
  jeepney:        { primary: '#3cc4b8', secondary: '#f2b632', trim: '#e8384f' },
  sari_sari:      { primary: '#e8384f', secondary: '#f6ecd8', trim: '#3cc4b8' },
  barangay_night: { primary: '#2c2442', secondary: '#f2b632', trim: '#f6ecd8' },
  manila_bay:     { primary: '#f29a32', secondary: '#e8384f', trim: '#1f1930' },
  mango:          { primary: '#f2b632', secondary: '#6fd36a', trim: '#14101f' },
  tondo_rust:     { primary: '#b84a39', secondary: '#d8a47f', trim: '#f2b632' },
  cebu_sea:       { primary: '#2d8fa5', secondary: '#f6ecd8', trim: '#f2b632' },
  mindanao_gold:  { primary: '#d49b27', secondary: '#1f1930', trim: '#6fd36a' },
  monochrome:     { primary: '#d8d2c8', secondary: '#4d465e', trim: '#14101f' },
  crimson_gold:   { primary: '#e8384f', secondary: '#f2b632', trim: '#14101f' },
} as const;
```

---

## 5. Recommended Offline-First PWA Audio Architecture (`src/audio/`)

Because `vite-plugin-pwa` precaches all JS + static `.wav`/`.ogg` assets for full offline play, design `src/audio/` around a **100% Zero-Network Dual-Layer Engine** controlled by `GameState.settings` (`musicVolume`, `sfxVolume`, `muted`):

### 5.1 Layer 1: Lookahead Web Audio Boom-Bap Beat Sequencer (`src/audio/beatEngine.ts`)

Matches every `BeatStyle` and `bpm` defined in `src/data/battle.ts` (`80`–`142` BPM) with zero external loop MP3s required:

- **Timing Core:** Standard `AudioContext.currentTime` lookahead scheduler (`setInterval(..., 25ms)` scheduling `100ms` ahead) publishing beat/bar phase callbacks so MC head-bobs, crowd bounces, and battle-line reveals lock to the beat.
- **Synthesized Drum & Groove Voices (Web Audio nodes only):**
  - **Kick:** Sine oscillator pitch-swept (`150Hz → 48Hz` over `90ms`) + soft saturation waveshaper (`boom_bap` punchy, `trap`/`drill` sustained `808` tail).
  - **Snare / Clap:** Bandpass-filtered white noise burst (`1.8kHz`) + `180Hz` body triangle thump.
  - **Hi-Hat:** Highpass-filtered (`7kHz`) metallic noise bursts with swing offset (`56%` MPC swing on `boom_bap` and `jazz_rap`; triplet `16th`/`32nd` rolls on `trap` and `drill`).
  - **Melodic Chords / Bass:** Filtered sawtooth/triangle bassline + Rhodes-style electric piano chord stabs (`jazz_rap` / `boom_bap`) + subtle vinyl crackle noise bed.
  - **`acapella` (`bpm: 0`):** Disables drum loop, leaving only crowd room-ambience murmur and `BattleEvent` SFX cues!

### 5.2 Layer 2: Procedural Battle & Kairosoft SFX + Curated CC0 WAVs (`src/audio/sfxEngine.ts`)

| Game Trigger (`GameNotification` / `BattleEvent`) | Primary Offline Source | Implementation Detail |
| :--- | :--- | :--- |
| **Menu Click / Tab Switch / Hover** | `plinkfx` (`click`) or `Calinou/kenney-interface-sounds` (`click_001.wav`) | `cooldown: 0.03s` mix protection so rapid clicks never stack harshly |
| **Kairosoft Stat-Up / Training Tick** | `zzfx` / `plinkfx` (`combo-chain` pitched up per tick) | Escalate semitones `2 ** (step / 12)` during multi-stat gains |
| **`GREAT!` Training Crit & Combo Discovery** | `zzfx` bright 4-note arpeggio + `subsoap/chip-sounds` (`bonus_1.wav`) | Big celebratory chime synced to combo banner popup |
| **₱ Cash Earned / Shop Buy / Ad Revenue** | `wyzowl/sfx-kit` (`money-register.wav` / `money-coin-drop.wav`) + `jsfxr` `pickupCoin` fallback | Short, crisp, unmistakable peso feedback |
| **Round Start / `"TIME!"` Call** | `code4fukui/sound-cc0` (`bell1.wav`) + synthesized **DJ Airhorn** | **Synthesized Airhorn (zero CC-BY-NC risk):** 3 detuned sawtooth oscillators (`440Hz`, `443Hz`, `554Hz`) through a `1.4kHz` bandpass filter with sharp `15ms` attack and gated bursts (`da-da-daaa!`) |
| **Rebuttal / Beat Switch** | Synthesized **Vinyl Scratch** | Fast bidirectional pitch-envelope sweep on bandpass-filtered noise + short triangle chirp (`180ms`) |
| **Big Punchline / Crowd Pop (`+hypeDelta`)** | `wyzowl/sfx-kit` (`celebration-applause-small.wav` / `big.wav`) + `bass-808-short.wav` | Layer punchy 808 impact under crowd cheer roar |
| **Choke / Stumble / Crowd Boo** | `wyzowl/sfx-kit` (`notification-failure-deflate.wav`) + `subsoap/chip-sounds` (`flub_1.wav`) + synthesized **Mic Check / Crowd Boo** | Formant-filtered pink-noise groan swell (`220Hz→160Hz`) + mic thump |
| **3-0 Bodybag / Tournament Trophy Win** | `wyzowl/sfx-kit` (`celebration-applause-big.wav` + `celebration-popper.wav`) + `zzfx` fanfare | Triggered on `verdict_unanimous` & trophy ceremony |

### 5.3 Mobile PWA Audio Unlock Rule
iOS Safari and Android Chrome suspend `AudioContext` until a user gesture. `src/audio/` must expose an `unlockAudio()` helper invoked on the first `pointerdown` / `keydown` event, immediately resuming `AudioContext` and reading `GameState.settings.muted` / volumes cleanly.

---

## 6. Top 3 Recommended Picks Summary

1. **`shorepine/kenney` (CC0 1.0)** — Sparse-pull `2d/Emote Pack/Pixel/Style 1/`, `2d/RPG Urban Pack/`, and `ui/UI Pack - Pixel Adventure/` for ready-made Kairosoft overhead emote bubbles, `16x16` urban studio/venue tiles, and retro HUD frames.
2. **`KilledByAPixel/ZzFX` (`zzfx`, MIT) + `maximilianfeix/plinkfx` (`plinkfx`, MIT & CC0-1.0) + `wyzowl/sfx-kit` (CC0 1.0)** — Zero-bloat procedural Kairosoft chimes & combo escalation paired with curated CC0 crowd applause, 808 drops, and cash-register WAVs + a custom Web Audio boom-bap sequencer.
3. **`adelinoles/pixel-agents-construction-site` (`SpriteData` TS pattern, MIT) + `halfmage/pixelarticons` (`pixelarticons`, MIT)** — `SpriteData` Canvas 2D compositor architecture for layering all `MC.appearance` traits (`24x32` chibi MCs with FlipTop gear) + `1,036` crisp `24x24` MIT pixel SVG icons for UI HUDs.
