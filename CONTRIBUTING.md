# Contributing

Thanks for helping make public money traceable. Everything here is free and
open-source (AGPL-3.0); contributions are welcome in English or Turkish.

## Ground rules (non-negotiable)

1. **Every number needs a source.** Add a `Source` record first (publisher, URL,
   kind, verification level), then reference its `id`.
2. **Quality flags are mandatory:** `official` (published by the responsible
   authority), `verified` (corroborated by reliable reporting/audit),
   `estimated` (approximation — say why), `missing` (better to omit the field
   than guess).
3. **No fabricated data.** If a source can't be found, mark the value
   `estimated`/`missing` or leave it out. The build validates references and
   will fail otherwise.
4. **Separate claim from evidence.** Documented losses (method C) need an audit
   or official record. Opportunity costs (E) are theoretical estimates — always
   labelled. Never auto-attribute unproven blame to a named person.
5. **Respect different systems of government.** Heads of state ≠ heads of
   government in parliamentary systems; record both via terms.

## Add data (most welcome)

Edit [`scripts/build-data.mjs`](scripts/build-data.mjs) — it is the single
source of truth and regenerates `public/data/dataset.json`:

```bash
npm run data:build   # must pass with no integrity errors
npm test             # calculation engine + integrity smoke tests
npm run dev          # eyeball your new page
```

- **Country:** add to `countries` (+ currency, system, flag), a `macro` series
  (annual CPI % and local-per-USD anchors — sparse anchors are fine; the engine
  interpolates and flags them), parties, people, terms.
- **Year record:** at least leaders + economic snapshot; spending categories
  only with sources.
- **Decision:** institution, actors (person ids), purpose, initial vs realised
  costs (local + USD), `method` letters (A–G), assumptions, `sourceIds`.
  If a present-value input is in local currency, give `presentValue` with the
  original year so methods A/B can be computed transparently.

## Code

```bash
npm install
npm run typecheck   # strict TypeScript must pass
npm run build       # production build must pass
```

- Keep dependencies minimal and free/open-source. No paid services, no ads SDKs,
  no analytics/trackers, no backend requirements.
- UI text goes through `src/i18n/index.tsx` (EN + TR). Add both languages.
- No dead buttons, no placeholder charts: if it renders, it must work with real
  dataset values.

## Reporting errors / suggesting documents

Use the in-app “Hold to account” form (creates a pre-filled GitHub issue for
maintainer review) or open an issue directly. Include: country, year/page,
what's wrong, and a link to a reliable source.
