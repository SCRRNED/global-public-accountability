# Global Public Accountability

**Follow the money. Hold power to account.**

A free, open-source, backend-free research platform where citizens can investigate
public spending, political decisions, and their documented financial consequences —
across countries and years. Runs on the web (mobile + desktop, installable PWA) and
on Android (same code base, bundled in a zero-dependency WebView shell).

- **100% free:** no paid APIs, no paid AI, no paid database, no paid hosting, no ads,
  no tracking, no accounts. Everything runs from static files.
- **License:** AGPL-3.0-or-later (see [`LICENSE`](LICENSE)).
- **Data honesty:** every figure carries a quality flag (`official` / `verified` /
  `estimated` / `missing`) and a cited source. Missing data is shown as missing —
  never invented. Unverified claims are never auto-published, and unproven harm is
  never auto-attributed to a politician.

## Features

- **Country + year explorer** — pick a country and a year; see head of state /
  government, ruling parties, system of government, economy (GDP, inflation, debt,
  growth, unemployment), spending breakdown by category, and notable events.
- **Politician profiles** — full office history (past + current), governments served,
  related decisions, and the economic context during their tenure.
- **Decision case pages** — purpose, institution, actors, initial budget vs realised
  cost, cost overrun, completion, benefits, sources.
- **Present-value engine (methods A–G):**
  - **A** Inflation update to today (purchasing-power equivalent)
  - **B** FX equivalent (past vs current exchange rates)
  - **C** Documented loss (audits / public records)
  - **D** Cost overrun (initial vs realised)
  - **E** Opportunity cost (theoretical — always flagged *estimated*)
  - **F** Debt & interest cost
  - **G** Alternative scenario ("what-if" sliders — clearly hypothetical)
  
  Every calculation shows its formula, source series, period and assumptions.
  Sparse macro series are linearly interpolated between anchors and flagged.
- **Global search** — countries, people, decisions, years ("Türkiye 2010", "HS2", …).
- **Sources & evidence library** — World Bank, IMF, OECD, national statistics
  offices, audit institutions (Sayıştay, NAO…), parliaments, open data.
- **Hold to account** — share research, suggest documents / report data errors via
  pre-filled GitHub issues (nothing auto-published), and jump to official contact /
  petition portals (CİMER, USA.gov, GOV.UK petitions…).
- **EN + TR interface**, dark/light themes, world-map country picker, leadership
  timeline, GDP/inflation/debt charts, spending charts.

## Quick start (web)

```bash
npm install
npm run data:build     # generate public/data/dataset.json (validates references)
npm run dev            # http://localhost:5173
```

Production build (type-checks, then builds the static site + PWA):

```bash
npm run build          # -> dist/
npm run preview        # serve dist/ locally on :4173
npm test               # calculation-engine smoke tests (17 assertions)
```

## Publish free (static hosting, no server cost)

Deploy the `dist/` folder to **any** free static host — no rewrites needed
the app uses hash routing:

| Host | How |
|---|---|
| GitHub Pages | Push repo → Settings → Pages → deploy from `gh-pages`/workflow; run `npm run build` in CI and publish `dist/` |
| Netlify | New site → drag `dist/` or connect repo, build `npm run build`, publish dir `dist` |
| Cloudflare Pages | Connect repo, build `npm run build`, output `dist` |
| Vercel | Import repo, framework Vite, output `dist` |

All four have free tiers sufficient for this ~360 KB static site.

## Android APK

One code base: the web app is copied into `android/app/src/main/assets/www`
(Gradle task `copyWebApp`) and served by a tiny dependency-free Java WebView
shell under a synthetic `https://gpa.local` origin (see
`android/app/src/main/java/com/gpa/app/MainActivity.java`). No third-party
libraries, **no INTERNET permission** — the app works fully offline.

```bash
bash scripts/build-apk.sh        # debug APK -> ./global-public-accountability.apk
```

Prerequisites (all free): Node 18+, JDK 17+ (with `jlink`, e.g. Temurin 21),
Android SDK platform 34 + build-tools 34.0.0 (`sdkmanager`, set `ANDROID_HOME`).

Debug APKs are test-signed and installable on any Android 7+ device
(`adb install global-public-accountability.apk` or copy & open).

### Signed release APK (free, self-hosted)

```bash
# 1) create your own keystore (free, local)
keytool -genkeypair -v -keystore release.jks -alias gpa -keyalg RSA -keysize 2048 -validity 10000
# 2) create android/keystore.properties (git-ignored):
#      storeFile=../release.jks  storePassword=...  keyAlias=gpa  keyPassword=...
# 3) build
bash scripts/build-apk.sh release
```

Keep the keystore safe and private — never commit it (see `.gitignore`).
For Play Store distribution you would enrol in Google Play (one-time fee);
side-loading / F-Droid (free) work without it.

## Data

Single source of truth: [`scripts/build-data.mjs`](scripts/build-data.mjs) →
`public/data/dataset.json` (8 countries, 33 people, 17 decision cases, 24
year-records, 30 sources in the seed). Run `npm run data:build` after editing;
the script fails on broken references.

Seed honesty notes: macro figures are approximate annual values from the cited
multilateral/national sources; category spending splits that could not be
verified are marked `estimated`. Verify against the cited source before reuse.
See [`DATA_SOURCES.md`](DATA_SOURCES.md).

## Project structure

```
scripts/build-data.mjs     seed dataset + validation  -> public/data/dataset.json
src/data/types.ts          data model (Source, Country, Person, Term, Decision…)
src/data/repo.ts           indexing + search + office-holder resolution
src/lib/calc.ts            present-value engine (methods A–G, interpolation)
src/lib/links.ts           official-contact portals per country
src/i18n/                  EN/TR dictionaries (extend freely)
src/components/            Layout, cards, charts, WorldMap, PresentValuePanel…
src/screens/               Home, Country, Person, Decision, Search, Sources…
android/                   WebView shell (Java, no dependencies)
```

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Add a country/year/decision/source in
`scripts/build-data.mjs`, run `npm run data:build && npm test`, open a PR.
Every number needs a source and a quality flag — no exceptions.

## Tech stack

React 18 · TypeScript · Vite 5 · vite-plugin-pwa (Workbox) · HashRouter ·
pure SVG charts · zero runtime backend. Android: framework WebView only.
