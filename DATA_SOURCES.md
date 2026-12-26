# Data sources

All seed data lives in `scripts/build-data.mjs` and is generated into
`public/data/dataset.json`. Every figure links to one of these sources in-app
(**Sources & evidence** page). Figures are approximate annual values; category
splits that could not be verified are flagged `estimated`.

## Multilateral / international

| Source | Used for | URL |
|---|---|---|
| World Bank Open Data | GDP, inflation, debt, macro anchors | https://data.worldbank.org |
| IMF Data / Country pages | Argentina programme/default context, fiscal data | https://www.imf.org/en/Data |
| OECD Data | cross-checks | https://data.oecd.org |

## National statistics & budgets

| Country | Office | URL |
|---|---|---|
| Türkiye | TÜİK (TurkStat) | https://www.tuik.gov.tr |
| Türkiye | TCMB (Central Bank) | https://www.tcmb.gov.tr |
| United States | BEA | https://www.bea.gov |
| United States | U.S. Treasury / CBO (TARP, IRA) | https://home.treasury.gov · https://www.cbo.gov |
| Germany | Destatis | https://www.destatis.de |
| Argentina | INDEC | https://www.indec.gob.ar |
| Japan | Ministry of Finance | https://www.mof.go.jp |
| Russia | Rosstat | https://rosstat.gov.ru |
| United Kingdom | ONS | https://www.ons.gov.uk |
| Brazil | IBGE | https://www.ibge.gov.br |

## Audit institutions & project records

| Source | Cases | URL |
|---|---|---|
| Sayıştay (TR Court of Accounts) | Turkish audit reports | https://www.sayistay.gov.tr |
| UK National Audit Office | HS2, London 2012 | https://www.nao.org.uk |
| TCU (Brazil Court of Accounts) | 2014 World Cup | https://www.tcu.gov.br |
| TCDD / Ministry of Transport (TR) | Marmaray | https://www.tcddtasimacilik.gov.tr |
| DHMİ / Ministry of Transport (TR) | Istanbul Airport, Çanakkale Bridge | https://www.dhmi.gov.tr |
| Tokyo 2020 / Audit Board of Japan | Tokyo Olympics costs | https://www.tokyo2020.org |
| IOC / Russian audit reporting | Sochi 2014 | https://www.olympics.com |
| Agora Energiewende | Energiewende cumulative cost estimates | https://www.agora-energiewende.de |
| Brown University — Costs of War | Iraq War total-cost estimates | https://watson.brown.edu/costsofwar |

## Official citizen-contact portals (linked, not scraped)

CİMER (TR), USA.gov / White House (US), Bundestag/Bundesregierung (DE),
GOV.UK + Parliamentary Petitions (GB, etc.) — see `src/lib/links.ts`.

## Quality policy

- `official` — published by the responsible authority
- `verified` — corroborated by audit / multiple reliable sources
- `estimated` — approximation (labelled in UI; interpolated macro years too)
- `missing` — shown as missing; no number is invented

Macro CPI/FX series in the seed are sparse anchors (e.g. every ~5 years plus
crisis years). The calculation engine linearly interpolates between anchors
and flags this in the UI ("Some years interpolated (sparse series)").
