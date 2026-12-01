# LIPTAP design

The title opens on a sunny barangay recording studio. The game uses the cream paper, amber paint, and teal enamel of that neighborhood throughout its menus. The studio is a playable cutaway with wood tiles, an acoustic wall, and visible MCs. Each venue supplies its own lighting.

## Color and type

| Role | Token | Color |
| --- | --- | --- |
| Workspace | `--background` | `#f8e7b8` |
| Paper panels | `--card` | `#fff9e9` |
| Text | `--foreground` | `#33251b` |
| Main actions | `--primary` | `#ffc052` |
| Navigation and player status | `--teal` | `#12645a` |
| Rival, danger and pause | `--crimson` | `#a8322e` |
| Studio floor | `--wood` | `#e9b970` |

Silkscreen is reserved for the logo and short arena callouts. Pixelify Sans is used for page titles, navigation, controls, and MC names. Use Atkinson Hyperlegible Next for instructions, lyrics, and descriptions. The title and gameplay styles share the color and type tokens in `src/theme.css`.

## Layout and interaction

- Keep frequent phone controls at least 44 CSS pixels tall. Reserve the bottom bar for navigation and account for the home indicator.
- The starter studio fits across a narrow phone. Larger studios scroll within the floor frame. Tapping a station opens its controls in a bottom sheet on phones and in a side panel on wide screens.
- The first session starts with the calendar paused. Studio guidance shows how to start a drill, run the clock, and book a showcase.
- Put the selected matchup and booking cost beside the booking button. On phones, show the tactic grid with stamina and beat fit first. Put the full counter guide below it.
- Keep player and rival names visible alongside the colors in the arena. Use an opaque surface for important callouts over moving venue art.
- The Year-End Awards use the Araneta stage with an opaque cream award placard, the Host, and portraits of the honorees. Reveal one category at a time. Confetti responds to both the game setting and system reduced motion.
- Treat the Career Log as a printed record. Use ruled rows for achievements and Hall of Fame entries, teal for earned status, and text for counts and dates. Group simultaneous milestone unlocks in one dialog.

## Art

The original daytime cover is bundled at `public/assets/art/barangay-studio.webp`. Character, station, and venue art is rendered locally. The cover and icons are included in the offline precache.
