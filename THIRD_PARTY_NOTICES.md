# Third-Party Asset & Software Notices

All third-party assets and audio libraries integrated into **LIPTAP: Battle Rap Manager** are permissively licensed (CC0-1.0, MIT, or OFL-1.1). No CC-BY-NC, GPL, AGPL, or proprietary assets are included.

---

## Visual Assets

### Kenney — Emote Pack (Pixel / Style 1)
- **Source:** [`shorepine/kenney`](https://github.com/shorepine/kenney) (`2d/Emote Pack/Pixel/Style 1/`)
- **Location:** `public/assets/sprites/emotes/`
- **License:** **CC0 1.0 Universal** (Public Domain Dedication)
- **Attribution:** Created by Kenney (`www.kenney.nl`).

### Kenney — UI Pack - Pixel Adventure
- **Source:** [`shorepine/kenney`](https://github.com/shorepine/kenney) (`ui/UI Pack - Pixel Adventure/Tiles/`)
- **Location:** `public/assets/ui/` (`panel-cream.png`, `panel-cream-ornate.png`, `panel-wood.png`, `panel-enamel.png`, `frame-enamel.png`, `button-normal.png`, `button-pressed.png`, `button-crimson.png`, `banner.png`, `slot.png`, `badge-hex.png`, `bar-bg.png`, `bar-fill.png`, `bar-fill-crimson.png`; `banner.png` composited from `Large tiles/Thick outline/tile_0056..0058.png`, pill/bar fills trimmed of outer transparent padding for crisp CSS `border-image` 9-slicing)
- **License:** **CC0 1.0 Universal** (Public Domain Dedication)
- **Attribution:** Created by Kenney (`www.kenney.nl`).

### Pixelarticons
- **Source:** [`halfmage/pixelarticons`](https://github.com/halfmage/pixelarticons) (`pixelarticons@2.4.2`)
- **License:** **MIT License**

### Sprite Compositor Pattern Inspiration
- **Source:** [`adelinoles/pixel-agents-construction-site`](https://github.com/adelinoles/pixel-agents-construction-site)
- **License:** **MIT License** (reference pattern for offscreen Canvas 2D pixel-grid rendering and caching in `src/sprites/pixelGrid.ts`; all LIPTAP MC, station, venue, and trophy pixel sprites are original).

---

## Audio Assets & Procedural Sound Libraries

### SFX Kit (`wyzowl/sfx-kit`)
- **Source:** [`wyzowl/sfx-kit`](https://github.com/wyzowl/sfx-kit)
- **Location:** `public/assets/sfx/` (`popper.wav`, `808-short.wav`, `808-medium.wav`, `cash-register.wav`, `coin-drop.wav`, `deflate.wav`, `alert.wav`, `fanfare.wav`, `sparkle.wav`). LIPTAP downsampled these clips to mono PCM.
- **License:** **CC0 1.0 Universal** (Public Domain Dedication)

### Kenney — Interface Sounds
- **Source:** [`Calinou/kenney-interface-sounds`](https://github.com/Calinou/kenney-interface-sounds)
- **Location:** `public/assets/sfx/` (`click.wav`, `round-bell.wav`, `confirm.wav`, `error.wav`, `scratch.wav`)
- **License:** **CC0 1.0 Universal** (Public Domain Dedication)
- **Attribution:** Created by Kenney (`www.kenney.nl`).
- LIPTAP downsampled `confirm.wav` to mono PCM.

### Original LIPTAP sound
- `crowd-roar.wav`, `crowd-pop.wav`, and `boom-hit.wav` are synthesized replacements generated with LIPTAP's deterministic RNG. The music and venue ambience are synthesized by the Web Audio engine.

### ZzFX
- **Source:** [`KilledByAPixel/ZzFX`](https://github.com/KilledByAPixel/ZzFX) (`zzfx@1.4.0`)
- **License:** **MIT License** (Copyright (c) 2019 Frank Force)

### plinkfx
- **Source:** [`maximilianfeix/plinkfx`](https://github.com/maximilianfeix/plinkfx) (`plinkfx@0.3.0`)
- **License:** **MIT AND CC0-1.0** (Code MIT; procedural sound presets CC0-1.0)

---

## Self-Hosted Fonts
- **Silkscreen**, **Pixelify Sans**, **Atkinson Hyperlegible Next** (`@fontsource/*`) — **SIL Open Font License 1.1**
