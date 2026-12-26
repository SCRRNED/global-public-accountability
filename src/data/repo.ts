import type {
  Country,
  Decision,
  MacroSeries,
  Party,
  Person,
  Promise as PromiseRec,
  SearchHit,
  Source,
  Term,
  YearRecord,
} from "./types";
import { loadDataset } from "./load";

export interface Repo {
  countries: Country[];
  countryMap: Map<string, Country>;
  persons: Person[];
  personMap: Map<string, Person>;
  partyMap: Map<string, Party>;
  sourceMap: Map<string, Source>;
  macroMap: Map<string, MacroSeries>;
  termsByCountry: Map<string, Term[]>;
  termsByPerson: Map<string, Term[]>;
  yearsByCountry: Map<string, YearRecord[]>;
  decisionByCountry: Map<string, Decision[]>;
  decisionMap: Map<string, Decision>;
  promises: PromiseRec[];
  promisesByPerson: Map<string, PromiseRec[]>;
  terms: Term[];
  sources: Source[];
  currentYear: number;
}

let repo: Repo | null = null;

export async function getRepo(): Promise<Repo> {
  if (repo) return repo;
  const d = await loadDataset();

  const countryMap = new Map(d.countries.map((c) => [c.id, c]));
  const personMap = new Map(d.persons.map((p) => [p.id, p]));
  const partyMap = new Map(d.parties.map((p) => [p.id, p]));
  const sourceMap = new Map(d.sources.map((s) => [s.id, s]));
  const macroMap = new Map(d.macro.map((m) => [m.countryId, m]));
  const decisionMap = new Map(d.decisions.map((x) => [x.id, x]));

  const termsByCountry = new Map<string, Term[]>();
  const termsByPerson = new Map<string, Term[]>();
  for (const t of d.terms) {
    (termsByCountry.get(t.countryId) ?? termsByCountry.set(t.countryId, []).get(t.countryId)!).push(t);
    (termsByPerson.get(t.personId) ?? termsByPerson.set(t.personId, []).get(t.personId)!).push(t);
  }

  const yearsByCountry = new Map<string, YearRecord[]>();
  for (const y of d.years.sort((a, b) => a.year - b.year)) {
    (yearsByCountry.get(y.countryId) ?? yearsByCountry.set(y.countryId, []).get(y.countryId)!).push(y);
  }

  const promises: PromiseRec[] = d.promises ?? [];
  const promisesByPerson = new Map<string, PromiseRec[]>();
  for (const pr of promises) {
    (promisesByPerson.get(pr.personId) ?? promisesByPerson.set(pr.personId, []).get(pr.personId)!).push(pr);
  }

  const decisionByCountry = new Map<string, Decision[]>();
  for (const x of d.decisions) {
    (decisionByCountry.get(x.countryId) ?? decisionByCountry.set(x.countryId, []).get(x.countryId)!).push(x);
  }

  repo = {
    countries: d.countries,
    countryMap,
    persons: d.persons,
    personMap,
    partyMap,
    sourceMap,
    macroMap,
    termsByCountry,
    termsByPerson,
    yearsByCountry,
    decisionByCountry,
    decisionMap,
    promises,
    promisesByPerson,
    terms: d.terms,
    sources: d.sources,
    currentYear: d.meta.currentYear,
  };
  return repo;
}

// ----- Convenience accessors -----
export function getCountry(r: Repo, id: string) {
  return r.countryMap.get(id);
}
export function getPerson(r: Repo, id: string) {
  return r.personMap.get(id);
}
export function getParty(r: Repo, id?: string) {
  return id ? r.partyMap.get(id) : undefined;
}
export function getSource(r: Repo, id?: string) {
  return id ? r.sourceMap.get(id) : undefined;
}
export function getMacro(r: Repo, countryId: string) {
  return r.macroMap.get(countryId);
}
export function getDecision(r: Repo, id: string) {
  return r.decisionMap.get(id);
}

/** Terms active (inclusive) during a given year for a country. */
export function termsForYear(r: Repo, countryId: string, year: number): Term[] {
  return (r.termsByCountry.get(countryId) ?? []).filter((t) => {
    const end = t.endYear ?? r.currentYear + 1;
    return t.startYear <= year && end >= year;
  });
}

/** Who was head of state / government for a year, preferring the year record. */
export function officeHoldersForYear(r: Repo, countryId: string, year: number) {
  const yr = (r.yearsByCountry.get(countryId) ?? []).find((y) => y.year === year);
  if (yr) {
    return {
      headOfState: yr.headOfState ? r.personMap.get(yr.headOfState) : undefined,
      headOfGovernment: yr.headOfGovernment ? r.personMap.get(yr.headOfGovernment) : undefined,
      rulingParties: yr.rulingParties,
    };
  }
  const terms = termsForYear(r, countryId, year);
  const headOfState = terms.find((t) => /başkan|cumhurbaşkanı|president/i.test(t.position))?.personId;
  const headOfGovernment = terms.find((t) => /başbakan|şansölye|prime minister|chancellor|premier/i.test(t.position))?.personId;
  return {
    headOfState: headOfState ? r.personMap.get(headOfState) : undefined,
    headOfGovernment: headOfGovernment ? r.personMap.get(headOfGovernment) : undefined,
    rulingParties: Array.from(new Set(terms.map((t) => t.partyId).filter(Boolean) as string[])),
  };
}

export function yearRecord(r: Repo, countryId: string, year: number): YearRecord | undefined {
  return (r.yearsByCountry.get(countryId) ?? []).find((y) => y.year === year);
}

export function availableYears(r: Repo, countryId: string): number[] {
  return (r.yearsByCountry.get(countryId) ?? []).map((y) => y.year);
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------
export function search(r: Repo, query: string, limit = 30): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/);
  const hits: SearchHit[] = [];

  const scoreText = (text: string) => {
    const t = text.toLowerCase();
    let s = 0;
    if (t.includes(q)) s += 100;
    for (const tok of tokens) if (tok && t.includes(tok)) s += 10;
    return s;
  };

  for (const c of r.countries) {
    const s = scoreText(c.name + " " + c.localName + " " + c.iso3 + " " + c.region);
    if (s > 0)
      hits.push({ kind: "country", id: c.id, title: c.name, subtitle: c.governmentSystem, url: `/country/${c.id}`, countryId: c.id, score: s });
  }
  for (const p of r.persons.values()) {
    const c = r.countryMap.get(p.countryId);
    const s = scoreText(p.name + " " + (c?.name ?? ""));
    if (s > 0)
      hits.push({ kind: "person", id: p.id, title: p.name, subtitle: c?.name ?? "", url: `/person/${p.id}`, countryId: p.countryId, score: s });
  }
  for (const d of r.decisionMap.values()) {
    const c = r.countryMap.get(d.countryId);
    const s = scoreText(d.title + " " + d.purpose + " " + d.institution + " " + (c?.name ?? ""));
    if (s > 0)
      hits.push({ kind: "decision", id: d.id, title: d.title, subtitle: c?.name + " · " + d.year, url: `/decision/${d.id}`, countryId: d.countryId, score: s });
  }
  for (const y of r.yearsByCountry.values()) {
    for (const rec of y) {
      const c = r.countryMap.get(rec.countryId);
      const s = scoreText(c?.name + " " + rec.year + " " + (rec.highlights?.join(" ") ?? ""));
      if (s > 0)
        hits.push({ kind: "year", id: rec.countryId + "-" + rec.year, title: `${c?.name ?? rec.countryId} · ${rec.year}`, subtitle: rec.governmentSystem, url: `/country/${rec.countryId}/${rec.year}`, countryId: rec.countryId, score: s });
    }
  }

  for (const pr of r.promises) {
    const person = r.personMap.get(pr.personId);
    const s = scoreText(pr.title + " " + pr.description + " " + (person?.name ?? ""));
    if (s > 0)
      hits.push({ kind: "promise", id: pr.id, title: pr.title, subtitle: person?.name ?? "", url: `/promises`, countryId: pr.countryId ?? person?.countryId, score: s });
  }
  const institutions = new Map<string, number>();
  for (const d of r.decisionMap.values()) {
    const key = d.institution;
    const s = scoreText(key);
    if (s > 0) institutions.set(key, Math.max(institutions.get(key) ?? 0, s));
  }
  for (const [name, s] of [...institutions.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)) {
    hits.push({ kind: "institution", id: "inst-" + name, title: name, subtitle: "", url: `/decisions`, score: s });
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
