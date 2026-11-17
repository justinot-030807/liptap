# LIPTAP: Battle Rap Manager

An installable, offline-capable Kairosoft-style pixel-art management & battle-rap simulation game inspired by Pinoy hip-hop battle leagues.

- **Build your label & studio**: Place and upgrade stations (`Writing Desk`, `Vocal Booth`, `Cypher Corner`, `Heavy Bag`, `Video Lab`, `Beat Station`), hire beatmakers/hype men/videographers/managers, and discover Kairosoft-style training combos.
- **Train & scout Pinoy MCs**: Level up `bars`, `delivery`, `flow`, `freestyle`, `presence`, and `stamina`, equip gear, and balance energy & choke risk.
- **3-Round Battle Engine**: Choose round tactics (`Wordplay Scheme`, `Personals`, `Comedy Angle`, `Speed Flow`, `Rebuttal Counter`, `Haymaker`), ride the beat BPM, swing the signed crowd hype meter, survive choke checks, win 3-judge verdicts, and ride weekly YouTube viral ad revenue.
- **Tournaments & Brackets**: Climb from the *Barangay Court* to *Araneta Coliseum* through *Rookie Cypher Open*, *VisMin Bakbakan*, *Dos Por Dos Tag Cup* (2v2), *Bwelta Balentong*, and the *Isabuhay Grand Championship*.

---

## Local Development

```bash
npm install
npm run dev
```

*(On Windows PowerShell if `.ps1` execution is restricted, use `npm.cmd` and `npx.cmd`.)*

### Typecheck, Test & Production Build

```bash
npx tsc -b --noEmit
npm test
npm run build
npm run preview
```

---

## Install as an App (PWA)

LIPTAP ships with `vite-plugin-pwa`, a full `manifest.webmanifest`, and a Workbox offline service worker precaching all code, fonts, icons, and assets.

- **Desktop (Chrome / Edge / Brave)**: Open the deployed HTTPS URL (or `npm run preview` on `http://localhost:4173`), then click the **Install app** icon in the address bar (or **Settings → Install LIPTAP**).
- **Android (Chrome)**: Open the URL → tap `⋮` menu → **Add to Home screen / Install app**. Launches fullscreen in `standalone` mode and runs offline.
- **iPhone / iPad (Safari)**: Open the URL in Safari → tap **Share** (`□↑`) → **Add to Home Screen**.

---

## Deploy to GitHub Pages (Included)

This repo uses a relative Vite base (`base: './'`) and includes `.github/workflows/deploy.yml`.

1. Push to GitHub on the `main` branch.
2. Open your repo on GitHub → **Settings → Pages → Source** → select **GitHub Actions**.
3. Every push to `main` typechecks, runs tests, builds the PWA, and deploys automatically to `https://<username>.github.io/<repo>/`.

You can also deploy `dist/` directly to **Vercel**, **Netlify**, or **Cloudflare Pages** (`npm run build`, output folder `dist`).

---

## Optional Native Wrappers (Capacitor / Electron)

Because LIPTAP is a self-contained static SPA with `base: './'`:
- **Android / iOS APK/IPA (Capacitor)**:
  ```bash
  npm install @capacitor/core @capacitor/cli @capacitor/android
  npx cap init LIPTAP ph.liptap.manager --web-dir=dist
  npm run build && npx cap add android && npx cap sync
  ```
- **Desktop EXE/DMG (Electron / Tauri)**: Point the window to `dist/index.html` or run `vite` in dev.
