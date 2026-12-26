// ============================================================================
// Objective actor metrics.
// ----------------------------------------------------------------------------
// Every number here is a COUNT or a documented SUM. None of them is a score:
// the platform does not rank politicians by an invented success/failure value.
// Sorting is allowed only on these explicit, reproducible fields and the UI
// always says what the sort means.
// ============================================================================
import type { Decision, Person, Promise as PromiseRec, Source, Term } from "@/data/types";
import { actorGaps, recordVerification, type GapSummary } from "@/lib/verification";
import type { Complaint } from "@/lib/complaints";

export interface ActorMetrics {
  personId: string;
  projectsTotal: number;
  completed: number;
  ongoing: number;
  cancelled: number;
  delayed: number;
  planned: number;
  unverifiedStatus: number;
  announcedUSD: number;
  realizedUSD: number;
  excessUSD: number;
  overrunCount: number;
  avgCompletionPct: number | null;
  documentedLossUSD: number;
  promisesTotal: number;
  promisesCompleted: number;
  promisesInProgress: number;
  promisesPartial: number;
  promisesCancelled: number;
  promisesUnverified: number;
  complaintsTotal: number;
  complaintsOpen: number;
  complaintsResolved: number;
  termCount: number;
  firstYear: number | null;
  lastYear: number | null;
  sourcesLinked: number;
  gaps: GapSummary;
}

const inTermYear = (d: Decision, terms: Term[], currentYear: number): boolean =>
  terms.some((t) => d.year >= t.startYear && d.year <= (t.endYear ?? currentYear));

export function actorMetrics(args: {
  personId: string;
  person: Person;
  currentYear: number;
  terms: Term[];
  decisions: Decision[];
  promises: PromiseRec[];
  sourceMap: Map<string, Source>;
  complaints: Complaint[];
}): ActorMetrics {
  const { personId, person, currentYear, terms, decisions, promises, sourceMap, complaints } = args;
  const mine = decisions.filter((d) => d.actorIds.includes(personId));
  const mineP = promises.filter((p) => p.personId === personId);
  const mineC = complaints.filter((c) => c.personId === personId);

  const st: ActorMetrics = {
    personId,
    projectsTotal: mine.length,
    completed: 0,
    ongoing: 0,
    cancelled: 0,
    delayed: 0,
    planned: 0,
    unverifiedStatus: 0,
    announcedUSD: 0,
    realizedUSD: 0,
    excessUSD: 0,
    overrunCount: 0,
    avgCompletionPct: null,
    documentedLossUSD: 0,
    promisesTotal: mineP.length,
    promisesCompleted: 0,
    promisesInProgress: 0,
    promisesPartial: 0,
    promisesCancelled: 0,
    promisesUnverified: 0,
    complaintsTotal: mineC.length,
    complaintsOpen: mineC.filter((c) => c.status === "open").length,
    complaintsResolved: mineC.filter((c) => c.status === "resolved").length,
    termCount: terms.length,
    firstYear: terms.length ? Math.min(...terms.map((t) => t.startYear)) : null,
    lastYear: terms.length ? Math.max(...terms.map((t) => t.endYear ?? currentYear)) : null,
    sourcesLinked: new Set([...mine.flatMap((d) => d.sourceIds), ...mineP.flatMap((p) => p.sourceIds)]).size,
    gaps: actorGaps({
      person,
      terms,
      decisions: mine,
      promises: mineP,
      sourceMap,
      citizenComplaints: mineC.length,
      citizenResponses: mineC.filter((c) => c.status === "responded" || c.status === "resolved").length,
    }),
  };

  let completionSum = 0;
  let completionN = 0;
  for (const d of mine) {
    const status: string = d.status;
    if (status === "completed") st.completed++;
    else if (status === "cancelled") st.cancelled++;
    else if (status === "delayed" || status === "stalled" || status === "suspended") st.delayed++;
    else if (status === "planned" || status === "announced" || status === "tender" || status === "started") st.planned++;
    else if (status === "unverified") st.unverifiedStatus++;
    else st.ongoing++;

    if (d.initialBudgetUSD) st.announcedUSD += d.initialBudgetUSD;
    if (d.realizedCostUSD) st.realizedUSD += d.realizedCostUSD;
    if (d.initialBudgetUSD && d.realizedCostUSD && d.realizedCostUSD > d.initialBudgetUSD) {
      st.excessUSD += d.realizedCostUSD - d.initialBudgetUSD;
      st.overrunCount++;
    }
    st.documentedLossUSD += Math.max(0, d.documentedLossUSD ?? 0);
    if (d.completionPct != null) {
      completionSum += d.completionPct;
      completionN++;
    }
  }
  st.avgCompletionPct = completionN ? Math.round(completionSum / completionN) : null;

  for (const pr of mineP) {
    if (pr.status === "completed") st.promisesCompleted++;
    else if (pr.status === "in-progress" || pr.status === "planned" || pr.status === "announced") st.promisesInProgress++;
    else if (pr.status === "partial") st.promisesPartial++;
    else if (pr.status === "cancelled") st.promisesCancelled++;
    else st.promisesUnverified++;
  }
  void inTermYear;
  return st;
}

export function buildActorMetrics(args: {
  persons: Person[];
  termsByPerson: Map<string, Term[]>;
  decisions: Decision[];
  promises: PromiseRec[];
  sourceMap: Map<string, Source>;
  complaints: Complaint[];
  currentYear: number;
}): Map<string, ActorMetrics> {
  const out = new Map<string, ActorMetrics>();
  for (const person of args.persons) {
    out.set(
      person.id,
      actorMetrics({
        personId: person.id,
        person,
        currentYear: args.currentYear,
        terms: args.termsByPerson.get(person.id) ?? [],
        decisions: args.decisions,
        promises: args.promises,
        sourceMap: args.sourceMap,
        complaints: args.complaints,
      }),
    );
  }
  return out;
}

export type MetricSortKey =
  | "name"
  | "projects"
  | "completed"
  | "ongoing"
  | "delayed"
  | "announced"
  | "realized"
  | "excess"
  | "promises"
  | "complaints"
  | "tenure"
  | "coverage";

export const METRIC_SORT_LABEL: Record<MetricSortKey, [string, string]> = {
  name: ["İsim", "Name"],
  projects: ["Kayıtlı proje sayısı", "Recorded projects"],
  completed: ["Tamamlanan proje", "Completed projects"],
  ongoing: ["Devam eden proje", "Ongoing projects"],
  delayed: ["Gecikmede / durdu", "Delayed / stalled"],
  announced: ["Açıklanan bütçe (USD)", "Announced budget (USD)"],
  realized: ["Gerçekleşen harcama (USD)", "Realized spending (USD)"],
  excess: ["Belgeli bütçe aşımı (USD)", "Documented overrun (USD)"],
  promises: ["Vaat sayısı", "Promises recorded"],
  complaints: ["Vatandaş başvurusu (cihaz)", "Citizen complaints (device)"],
  tenure: ["Görev süresi başlangıcı", "Term start"],
  coverage: ["Veri kapsamı", "Data coverage"],
};

function sortValue(m: ActorMetrics, key: MetricSortKey, name: string): number | string {
  switch (key) {
    case "name": return name;
    case "projects": return m.projectsTotal;
    case "completed": return m.completed;
    case "ongoing": return m.ongoing;
    case "delayed": return m.delayed;
    case "announced": return m.announcedUSD;
    case "realized": return m.realizedUSD;
    case "excess": return m.excessUSD;
    case "promises": return m.promisesTotal;
    case "complaints": return m.complaintsTotal;
    case "tenure": return m.firstYear ?? 0;
    case "coverage": return m.gaps.ratio;
  }
}

export function sortMetrics(
  list: { metrics: ActorMetrics; name: string }[],
  key: MetricSortKey,
  dir: "asc" | "desc",
): { metrics: ActorMetrics; name: string }[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...list].sort((a, b) => {
    const va = sortValue(a.metrics, key, a.name);
    const vb = sortValue(b.metrics, key, b.name);
    if (typeof va === "string" || typeof vb === "string") {
      return String(va).localeCompare(String(vb), "tr") * sign;
    }
    return (va - vb) * sign || a.name.localeCompare(b.name, "tr");
  });
}

// Re-export so screens can show per-record verification without importing
// both modules.
export { recordVerification };
