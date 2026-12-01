# Phase 8 QA report

Playwright 1.65.1 ran Chromium on Windows against a fresh production build served by `vite preview` under `/LIPTAP/`.

## Browser results

| Check | Desktop 1280×800 | Mobile 390×844 |
| --- | --- | --- |
| New career launches and Multis Notebook increases the roster Bars stat | Pass | Pass |
| Showcase plays three rounds, shows all three judges, and updates cash and fame | Pass | Pass |
| Rookie Cypher Open advances from quarterfinals through the final and awards the Rookie Cypher Plaque | Pass | Pass |
| Reload and Continue restore the manual save, including the active drill | Pass | Pass |
| The service worker serves the offline reload, and Studio and Roster boot offline | Pass | Pass |
| All five screenshot comparisons pass with reduced motion enabled | Pass | Pass |
| Visited screens fit the viewport and emit no console errors or uncaught exceptions | Pass | Pass |
| Exercised touch controls measure at least 44×44 CSS pixels | — | Pass |

The Playwright `?e2e` helper advances the game's normal clock and playback timers. Manager name `Echo` and one Multis Notebook drill give the tournament a deterministic starting point. The resume test compares the full saved state after accounting for the new write timestamp.

## Screenshot baselines

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Title | [PNG](tests/e2e/snapshots/win32/desktop/title.png) | [PNG](tests/e2e/snapshots/win32/mobile/title.png) |
| Studio | [PNG](tests/e2e/snapshots/win32/desktop/studio.png) | [PNG](tests/e2e/snapshots/win32/mobile/studio.png) |
| Battle Stage | [PNG](tests/e2e/snapshots/win32/desktop/battle-stage.png) | [PNG](tests/e2e/snapshots/win32/mobile/battle-stage.png) |
| Scorecard | [PNG](tests/e2e/snapshots/win32/desktop/scorecard.png) | [PNG](tests/e2e/snapshots/win32/mobile/scorecard.png) |
| Bracket | [PNG](tests/e2e/snapshots/win32/desktop/bracket.png) | [PNG](tests/e2e/snapshots/win32/mobile/bracket.png) |

## Local verification

| Command | Result |
| --- | --- |
| `npm.cmd run test:e2e` | Pass, 12 tests |
| `npx.cmd tsc -b --noEmit` | Pass |
| `npm.cmd run test` | Pass, 62 tests |
| `npm.cmd run build` | Pass |

To set up the test browser on Windows, run `npm.cmd ci` and `npx.cmd playwright install --only-shell chromium`. The [deployment workflow](.github/workflows/deploy.yml) runs checks on pushes and deploys `main` after both the build and browser jobs pass. The GitHub-hosted run is pending.
