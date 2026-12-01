# LIPTAP: Battle Rap Manager

An installable, offline-capable Kairosoft-style pixel-art management & battle-rap simulation game inspired by Pinoy hip-hop battle leagues.

- **Build your label & studio**: Place and upgrade stations (`Writing Desk`, `Vocal Booth`, `Cypher Corner`, `Heavy Bag`, `Video Lab`, `Beat Station`), hire beatmakers/hype men/videographers/managers, and discover Kairosoft-style training combos.
- **Train & scout Pinoy MCs**: Level up `bars`, `delivery`, `flow`, `freestyle`, `presence`, and `stamina`, equip gear, and balance energy & choke risk.
- **3-Round Battle Engine**: Choose round tactics (`Wordplay Scheme`, `Personals`, `Comedy Angle`, `Speed Flow`, `Rebuttal Counter`, `Haymaker`), ride the beat BPM, swing the signed crowd hype meter, survive choke checks, win 3-judge verdicts, and ride weekly YouTube viral ad revenue.
- **Tournaments & Brackets**: Climb from the *Barangay Court* to *Araneta Coliseum* through *Rookie Cypher Open*, *VisMin Bakbakan*, *Dos Por Dos Tag Cup* (2v2), *Bwelta Balentong*, and the *Isabuhay Grand Championship*.

---

## Local Development

```powershell
npm.cmd ci
npm.cmd run dev
```

### Typecheck, Test & Production Build

```powershell
npx.cmd tsc -b --noEmit
npm.cmd run test
npm.cmd run build
npm.cmd run preview
```

---

## Install as an App (PWA)

LIPTAP ships with `vite-plugin-pwa`, a full `manifest.webmanifest`, and a Workbox offline service worker precaching all code, fonts, icons, and assets.

- **Desktop (Chrome / Edge / Brave)**: Open the deployed HTTPS URL (or `npm.cmd run preview` on `http://localhost:4173`), then click the **Install app** icon in the address bar (or **Settings → Install LIPTAP**).
- **Android (Chrome)**: Open the URL → tap `⋮` menu → **Add to Home screen / Install app**. Launches fullscreen in `standalone` mode and runs offline.
- **iPhone / iPad (Safari)**: Open the URL in Safari → tap **Share** → **Add to Home Screen**. The web app includes the 180×180 Apple touch icon and portrait launch screens for 375×812, 390×844, 393×852, and 430×932 at 3×.

Once the first offline download completes, the game can start and load careers without a network. The app shows its offline status and prompts **New version available** when an update is ready. **Reload** flushes pending autosave changes before switching versions. The installed **Continue** shortcut opens the autosave or most recent manual save. **New Battle** opens the Showcase Matchmaking screen and asks for a career setup if this is the first launch.

### Production Preview Checks

| Check | Local result |
| --- | --- |
| Lighthouse 13.6 mobile Performance | 55 / 100 in default headless Chrome and 70 / 100 with GPU disabled and the renderer limit set to two |
| Lighthouse 13.6 mobile Accessibility | 100 / 100 in both runs |
| Chromium installability | Passed with zero installability errors |
| Initial JavaScript, including module preloads | 294.2 KB raw / 94.1 KB gzip |
| Title stylesheet | 38.2 KB raw / 7.85 KB gzip |
| Studio at 3× for 60.015 seconds | 200 ticks, zero ticks while hidden, zero tasks over 50 ms |

Both Lighthouse runs used the default simulated mobile throttling. Performance remains below the target of 90. Simulated total blocking time was 6.88 seconds in default headless Chrome and 1.27 seconds with GPU disabled and the renderer limit set to two.

The production build emits separate chunks for the live battle stage, tournaments, the career log, audio, and the gameplay stylesheet. The browser checks exercise both shortcuts offline and verify the manifest screenshots, the Apple touch icon, and the iPhone launch image dimensions. Chromium's installability check covers the PWA criteria separately from the Lighthouse scores.

Run the checks from a built preview in PowerShell. The studio trace samples 60 seconds at 3× after the first drill and a deferred weekly event, then checks that the clock pauses while the document is hidden. An earlier run that decoded the install artwork before sampling recorded tasks of 53 ms and 669 ms. The saved trace comes from the repeat with artwork checks after sampling. [Studio performance trace](docs/studio-performance.json)

```powershell
# Start the preview in one terminal
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1

# Audit from another terminal
node scripts/verify-preview.mjs docs/studio-performance.json
npx.cmd --yes lighthouse@13.6.0 http://127.0.0.1:4173/ --only-categories=performance,accessibility --chrome-flags="--headless"
npx.cmd --yes lighthouse@13.6.0 http://127.0.0.1:4173/ --only-categories=performance,accessibility --chrome-flags="--headless --disable-gpu --renderer-process-limit=2"
```

### Back Up a Career

In **Save / Load**, export your current career as a `.liptap` file. The Android app opens the system share sheet so you can choose where to keep the file. Import from the title screen or **Save / Load**. Older `.json` exports still import. Autosave coalesces gameplay writes over five seconds, keeps the three previous snapshots, and flushes pending changes when leaving the page. If the current autosave is unreadable, choose **Restore backup** to load the newest readable rotation.

---

## Deploy to GitHub Pages (Included)

This repo uses a relative Vite base (`base: './'`) and includes `.github/workflows/deploy.yml`.

1. Push to GitHub on the `main` branch.
2. Open your repo on GitHub → **Settings → Pages → Source** → select **GitHub Actions**.
3. Every push to `main` typechecks, runs tests, builds the PWA, and deploys automatically to `https://<username>.github.io/<repo>/`.

You can also deploy `dist/` directly to **Vercel**, **Netlify**, or **Cloudflare Pages** (`npm.cmd run build`, output folder `dist`).

---

## Build an Android Debug APK

1. Install Node.js 24 LTS and Android Studio 2025.2.1 or newer. In Android Studio, open **Tools → SDK Manager** and install **Android SDK Platform 36** and **Android SDK Build-Tools 36.0.0**. Set **Gradle JDK** to Android Studio’s bundled JDK (21 or newer) under **Settings → Build, Execution, Deployment → Build Tools → Gradle**. [Capacitor environment setup](https://capacitorjs.com/docs/v8/getting-started/environment-setup)
2. From the repository root in PowerShell, build and sync the web app. The generated `android/` project is local to each checkout.

   ```powershell
   npm.cmd ci
   npm.cmd run build
   if (-not (Test-Path android)) { npx.cmd cap add android }
   npm.cmd run android:sync
   npm.cmd run android:open
   ```

3. Wait for Android Studio to finish Gradle sync. Open **View → Tool Windows → Build Variants** and select **debug** for the `app` module. Then select **Build → Generate Bundle(s) / APK(s) → Generate APK(s)**. The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. [Android Studio build options](https://developer.android.com/build/build-for-release)
4. After changing web code, run `npm.cmd run build` and `npm.cmd run android:sync` before generating a new APK. For command-line Gradle builds, point `ANDROID_HOME` to the SDK path shown in SDK Manager and `JAVA_HOME` to a JDK 21 installation.

Pushing a Git tag runs the [Android build workflow](.github/workflows/android.yml) and uploads the APK as the `liptap-android-debug` artifact.

The Windows checkout synced successfully with `npx.cmd cap sync android`. Local APK assembly still requires Android SDK 36 and JDK 21. The SDK path was unset and the system `java` reported Java 8 during verification.
