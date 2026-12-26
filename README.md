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

- **Actor directory (all offices)** — head of state, head of government, ministers,
  MPs/senators, mayors, governors, party leaders and local councils in one searchable
  list. Filter by office category, country, term period and project category; sort only
  by explicitly named counts/sums (project count, documented budget, overrun, promises,
  data coverage).
- **Actor profiles** — offices and terms (history preserved), party, photos, biography,
  related projects with raw budget figures, promises with evidence, office chain
  (predecessor/successor), co-actors, related institutions, device-local complaints,
  and a field-by-field **data-gap indicator** (recorded / not disclosed / unverified).
- **Public budget & spending module** — announced vs realized amounts kept apart,
  original currency preserved, USD shown only via documented amounts or documented FX
  rates, documented overruns, financing source, contractor, and annual documented
  spending from country year-records with quality flags.
- **Institution pages** — generated only from institutions named in project/promise
  records: projects, documented budgets, related actors, sources and missing-field list.
- **Term comparison** — the same office or country across successive administrations:
  projects inside the term, budgets, promises, complaints. No winner is declared and no
  delta score is invented.
- **Verification system** — every record gets a source-derived status: official-verified,
  multi-source, citizen-reported, pending, insufficient, conflicting or stale (ongoing
  records whose newest source is older than 5 years).
- **Country + year explorer** — pick a country and a year; see head of state /
  government, ruling parties, system of government, economy (GDP, inflation, debt,
  growth, unemployment), spending breakdown by category, and notable events.
- **Project case pages** — purpose, institution, actor roles (proposer/implementer/
  completer), initial budget vs realised cost, budget revisions, tender documents,
  subcontractors, completion, benefits, data gaps, sources.
- **Project directory** — filter by country, status (11 states), category, verification
  status and free text; sort by year, amount or overrun rate.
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
- **Global search** — countries, actors, projects, years, promises, institutions,
  contractors, cities, sources and your own local complaints, grouped by category.
- **Citizen complaints** — 16 categories, attach actor/institution/project, photo/video/
  document links, support counter, follow switch, official reply + reply date, update
  history, duplicate suggestion, and petition export. Stored on the device only and
  never published; personal data is masked before saving.
- **Promise tracker** — promise statuses with evidence notes and source links; never
  presented as fulfilled without a document or project record.
- **Data assistant** — deterministic, source-cited answers over the bundled dataset:
  profiles, budgets, largest documented amounts, delays, term comparisons, institutions,
  budget revisions and data coverage. It refuses to invent data and gives no verdicts.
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
npm test               # engine + module + data-integrity tests (62 assertions)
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
`public/data/dataset.json` (194 countries, 2 752 people, 3 205 office terms,
160 project records, 36 promises, 985 year-records, 176 sources in the seed).
Run `npm run data:build` after editing; `npm test` also verifies referential
integrity and the new module logic.

### Data model extensions

Records can carry optional, fully backwards-compatible fields:

- projects: `actorRoles` (proposer/implementer/completer), `subContractors`,
  `tenderDocuments`, `budgetRevisions`, `verification`;
- people: `officialWebsite`, `socialMedia`, `assetDeclarations`;
- complaints (device): `attachments`, `history`, `following`, `responseDate`.

These fields are **not** filled with invented values. When a field is absent the UI
prints "not disclosed" in the data-gap panel. Institutions, verification statuses and
actor metrics are derived at runtime — there is no fake table behind them.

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
