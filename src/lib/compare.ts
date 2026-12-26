// ============================================================================
// Term comparison — the same office, institution or country across successive
// administrations. This answers "what did each period record?" with objective,
// documented figures per period. It never crowns a winner: a project may span
// several terms and is reported under the term in which it was recorded, with
// an explicit note.
// ============================================================================
import type { Decision, Person, Promise as PromiseRec, Source, Term } from "@/data/types";
import type { Complaint } from "@/lib/complaints";
import { roleCategory, type RoleCategory } from "@/lib/actorStats";

export interface TermComparisonRow {
  termId: string;
  personId: string;
  personName: string;
  position: string;
  partyId?: string;
  startYear: number;
  endYear: number | null;
  roleCategory: RoleCategory;
  projectsAttributed: number;
  projectsWithinTerm: number;
  completed: number;
  ongoing: number;
  cancelled: number;
  delayed: number;
  announcedUSD: number;
  realizedUSD: number;
  excessUSD: number;
  promises: number;
  promisesCompleted: number;
  complaints: number;
  sourcesLinked: number;
  /** present / total data fields for this actor. */
  coverage: number;
}

export function compareTerms(args: {
  countryId: string;
  terms: Term[];
  decisions: Decision[];
  promises: PromiseRec[];
  personMap: Map<string, Person>;
  sourceMap: Map<string, Source>;
  complaints: Complaint[];
  currentYear: number;
  positionFilter?: RoleCategory | "all";
}): TermComparisonRow[] {
  const { countryId, terms, decisions, promises, personMap, sourceMap, complaints, currentYear } = args;
  const rows: TermComparisonRow[] = [];

  for (const term of terms) {
    if (term.countryId !== countryId) continue;
    const cat = roleCategory(term.position);
    if (args.positionFilter && args.positionFilter !== "all" && cat !== args.positionFilter) continue;
    const person = personMap.get(term.personId);
    if (!person) continue;
    const end = term.endYear ?? currentYear;
    const mine = decisions.filter((d) => d.actorIds.includes(term.personId));
    const within = mine.filter((d) => d.year >= term.startYear && d.year <= end);
    const mineP = promises.filter((p) => p.personId === term.personId);
    const mineC = complaints.filter((c) => c.personId === term.personId);

    const row: TermComparisonRow = {
      termId: term.id,
      personId: term.personId,
      personName: person.name,
      position: term.position,
      partyId: term.partyId,
      startYear: term.startYear,
      endYear: term.endYear ?? null,
      roleCategory: cat,
      projectsAttributed: mine.length,
      projectsWithinTerm: within.length,
      completed: 0,
      ongoing: 0,
      cancelled: 0,
      delayed: 0,
      announcedUSD: 0,
      realizedUSD: 0,
      excessUSD: 0,
      promises: mineP.length,
      promisesCompleted: mineP.filter((p) => p.status === "completed").length,
      complaints: mineC.length,
      sourcesLinked: new Set([...mine.flatMap((d) => d.sourceIds), ...mineP.flatMap((p) => p.sourceIds)]).size,
      coverage: 0,
    };

    for (const d of mine) {
      if (d.status === "completed") row.completed++;
      else if (d.status === "cancelled") row.cancelled++;
      else if (d.status === "delayed" || d.status === "stalled" || d.status === "suspended") row.delayed++;
      else row.ongoing++;
      if (d.initialBudgetUSD) row.announcedUSD += d.initialBudgetUSD;
      if (d.realizedCostUSD) row.realizedUSD += d.realizedCostUSD;
      if (d.initialBudgetUSD && d.realizedCostUSD && d.realizedCostUSD > d.initialBudgetUSD) {
        row.excessUSD += d.realizedCostUSD - d.initialBudgetUSD;
      }
    }

    // Coverage here is intentionally simple and reproducible: does the record
    // set contain a photo, a real bio, a party, at least one cited source and
    // at least one budget figure?
    const checks = [
      Boolean(person.images?.current),
      Boolean(person.bio) && !person.bio.includes("olarak görev yapmaktadır"),
      Boolean(term.partyId),
      row.sourcesLinked > 0,
      row.announcedUSD > 0 || row.realizedUSD > 0,
      mine.length > 0,
    ];
    row.coverage = checks.filter(Boolean).length / checks.length;
    void sourceMap;
    rows.push(row);
  }

  return rows.sort((a, b) => a.startYear - b.startYear || a.personName.localeCompare(b.personName));
}

export const POSITION_FILTERS: { id: RoleCategory | "all"; tr: string; en: string }[] = [
  { id: "all", tr: "Tüm görevler", en: "All offices" },
  { id: "head-state", tr: "Devlet başkanı", en: "Head of state" },
  { id: "head-government", tr: "Hükümet başkanı", en: "Head of government" },
  { id: "minister", tr: "Bakan", en: "Minister" },
  { id: "parliament", tr: "Milletvekili / senatör", en: "MP / senator" },
  { id: "mayor", tr: "Belediye başkanı", en: "Mayor" },
  { id: "governor", tr: "Vali / kaymakam", en: "Governor" },
  { id: "party-leader", tr: "Parti lideri", en: "Party leader" },
  { id: "local-council", tr: "Meclis üyesi / muhtar", en: "Council / muhtar" },
];
