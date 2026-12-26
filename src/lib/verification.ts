// ============================================================================
// Verification & data-gap engine.
// ----------------------------------------------------------------------------
// Every record gets a verification status derived ONLY from its cited sources:
//   official-verified  one official source (budget, audit report, statistics
//                      office, parliament, procurement record)
//   multi-source       two or more independent publishers agree
//   pending            a source exists but no official document backs it yet
//   insufficient       no source, or the source itself is estimated/missing
//   conflicting        an explicit conflict note was recorded by maintainers
//   stale              an ongoing record relies on a source older than 5 years
//   citizen-reported   the record comes from a citizen submission only
//
// The data-gap panel lists, field by field, what is present, what is missing
// and what is not publicly disclosed. Only "missing" and "unverified" are
// shown as gaps — we never fill them with invented values.
// ============================================================================
import type {
  DataQuality,
  Decision,
  Person,
  Promise as PromiseRec,
  Source,
  Term,
  VerificationStatus,
  VerificationRecord,
} from "@/data/types";

export const VERIFICATION_LABEL: Record<VerificationStatus, [string, string]> = {
  "official-verified": ["Resmî kaynakla doğrulandı", "Verified by an official source"],
  "multi-source": ["Birden fazla kaynakla doğrulandı", "Verified by multiple sources"],
  "citizen-reported": ["Vatandaş tarafından bildirildi", "Reported by a citizen"],
  pending: ["Doğrulama bekliyor", "Pending verification"],
  insufficient: ["Kaynak yetersiz", "Insufficient source"],
  conflicting: ["Çelişkili bilgi mevcut", "Conflicting information"],
  stale: ["Güncelliği kontrol edilmeli", "Needs a freshness check"],
};

export interface VerificationResult {
  status: VerificationStatus;
  sources: Source[];
  officialCount: number;
  distinctPublishers: number;
  /** True when the status comes from an explicit maintainer record. */
  fromRecord: boolean;
  method?: string;
  lastChecked?: string;
  note?: string;
  /** 0–1 confidence proxy used only for ranking coverage, never a verdict. */
  coverage: number;
}

const QUALITY_RANK: Record<DataQuality, number> = {
  official: 4,
  verified: 3,
  estimated: 1,
  missing: 0,
};

function newestPublished(sources: Source[]): number | null {
  let best: number | null = null;
  for (const s of sources) {
    const y = s.published ? parseInt(String(s.published).slice(0, 4), 10) : NaN;
    if (isFinite(y) && (best === null || y > best)) best = y;
  }
  return best;
}

export function recordVerification(
  rec: {
    sourceIds?: string[];
    year?: number;
    verification?: VerificationRecord;
  },
  sourceMap: Map<string, Source>,
  currentYear: number,
  opts: { ongoing?: boolean; citizenReported?: boolean } = {},
): VerificationResult {
  const sources = (rec.sourceIds ?? [])
    .map((id) => sourceMap.get(id))
    .filter(Boolean) as Source[];
  const officialSources = sources.filter((s) => s.verification === "official");
  const officialCount = officialSources.length;
  const distinctPublishers = new Set(sources.map((s) => s.publisher)).size;
  const bestQuality = sources.reduce<DataQuality>(
    (best, s) => (QUALITY_RANK[s.verification] > QUALITY_RANK[best] ? s.verification : best),
    "missing",
  );

  if (rec.verification) {
    return {
      status: rec.verification.status,
      sources,
      officialCount,
      distinctPublishers,
      fromRecord: true,
      method: rec.verification.method,
      lastChecked: rec.verification.lastChecked,
      note: rec.verification.note,
      coverage: statusCoverage(rec.verification.status),
    };
  }

  let status: VerificationStatus;
  if (opts.citizenReported) status = "citizen-reported";
  else if (sources.length === 0) status = "insufficient";
  else if (officialCount >= 1 && distinctPublishers >= 2) status = "multi-source";
  else if (officialCount >= 1) status = "official-verified";
  else if (bestQuality === "verified" || bestQuality === "estimated") status = "pending";
  else status = "insufficient";

  // Freshness: only ongoing records can become stale. Completed projects keep
  // their historical verification.
  if (status !== "insufficient" && opts.ongoing) {
    const newest = newestPublished(sources);
    const refYear = newest ?? (rec.year ?? null);
    if (refYear === null || currentYear - refYear > 5) status = "stale";
  }

  return {
    status,
    sources,
    officialCount,
    distinctPublishers,
    fromRecord: false,
    coverage: statusCoverage(status),
  };
}

function statusCoverage(s: VerificationStatus): number {
  switch (s) {
    case "official-verified":
    case "multi-source":
      return 1;
    case "pending":
      return 0.6;
    case "stale":
      return 0.5;
    case "citizen-reported":
      return 0.35;
    case "conflicting":
      return 0.25;
    default:
      return 0;
  }
}

export function verificationLabel(status: VerificationStatus, lang: "tr" | "en"): string {
  const v = VERIFICATION_LABEL[status];
  return lang === "tr" ? v[0] : v[1];
}

// ---------------------------------------------------------------------------
// Data-gap indicator
// ---------------------------------------------------------------------------
export type GapState = "present" | "missing" | "unverified";

export interface GapItem {
  key: string;
  labelTr: string;
  labelEn: string;
  state: GapState;
  detail?: string;
}

export interface GapSummary {
  items: GapItem[];
  present: number;
  missing: number;
  unverified: number;
  /** present / total, 0–1 */
  ratio: number;
  /** Fields listed as "kamuya açıklanmamış" — nothing found in any source. */
  notPublic: string[];
}

function summarize(items: GapItem[]): GapSummary {
  const present = items.filter((i) => i.state === "present").length;
  const unverified = items.filter((i) => i.state === "unverified").length;
  const missing = items.filter((i) => i.state === "missing").length;
  return {
    items,
    present,
    missing,
    unverified,
    ratio: items.length ? present / items.length : 0,
    notPublic: items.filter((i) => i.state === "missing").map((i) => i.labelTr),
  };
}

function gap(key: string, labelTr: string, labelEn: string, ok: boolean, unverified = false): GapItem {
  return { key, labelTr, labelEn, state: ok ? "present" : unverified ? "unverified" : "missing" };
}

const TEMPLATE_BIO = "olarak görev yapmaktadır";

export function actorGaps(args: {
  person: Person;
  terms: Term[];
  decisions: Decision[];
  promises: PromiseRec[];
  sourceMap: Map<string, Source>;
  citizenComplaints: number;
  citizenResponses: number;
}): GapSummary {
  const { person, terms, decisions, promises, sourceMap, citizenComplaints, citizenResponses } = args;
  const hasPhoto = Boolean(person.images?.current);
  const bioIsReal = Boolean(person.bio) && !person.bio.includes(TEMPLATE_BIO);
  const hasParty = terms.some((t) => t.partyId);
  const hasStart = terms.some((t) => t.startYear > 0);
  const withBudget = decisions.filter((d) => d.initialBudgetUSD || d.initialBudgetLocal || d.realizedCostUSD);
  const hasContractor = decisions.some((d) => d.contractor);
  const hasTender = decisions.some((d) => (d.tenderDocuments ?? []).length > 0);
  const hasSource = decisions.some((d) => d.sourceIds.length > 0) || promises.some((p) => p.sourceIds.length > 0);
  const hasAssets = (person.assetDeclarations ?? []).length > 0;

  const items: GapItem[] = [
    gap("photo", "Profil fotoğrafı", "Profile photo", hasPhoto),
    gap("bio", "Resmî biyografi", "Official biography", bioIsReal),
    gap("term", "Görev ve dönem tarihleri", "Office and term dates", terms.length > 0 && hasStart),
    gap("party", "Parti / bağımsız statüsü", "Party / independent status", hasParty),
    gap("website", "Resmî internet sitesi", "Official website", Boolean(person.officialWebsite)),
    gap("social", "Kamuya açık sosyal medya", "Public social media", (person.socialMedia ?? []).length > 0),
    gap("assets", "Mal varlığı beyanı", "Asset declaration", hasAssets),
    gap("projects", "Proje kayıtları", "Project records", decisions.length > 0),
    gap("budget", "Proje bütçeleri", "Project budgets", withBudget.length > 0),
    gap("contractor", "Yüklenici bilgisi", "Contractor information", hasContractor),
    gap("tender", "İhale belgeleri", "Tender documents", hasTender),
    gap("promises", "Vaat kayıtları", "Promise records", promises.length > 0),
    gap(
      "complaints",
      "Kurum cevabı olan vatandaş başvurusu",
      "Citizen complaints with an institution reply",
      citizenResponses > 0,
      citizenComplaints > 0,
    ),
  ];

  // Cited sources exist but are not official => "unverified" instead of "missing".
  const official = decisions
    .flatMap((d) => d.sourceIds)
    .concat(promises.flatMap((p) => p.sourceIds))
    .some((id) => sourceMap.get(id)?.verification === "official");
  if (hasSource && !official) {
    const idx = items.findIndex((i) => i.key === "projects");
    if (idx >= 0) items[idx] = { ...items[idx], detail: "kaynak var, resmî belge doğrulanmadı" };
  }

  return summarize(items);
}

export function projectGaps(d: Decision, sourceMap: Map<string, Source>): GapSummary {
  const hasOfficialSource = d.sourceIds.some((id) => sourceMap.get(id)?.verification === "official");
  const items: GapItem[] = [
    gap("purpose", "Proje açıklaması", "Project description", Boolean(d.purpose)),
    gap("institution", "Yürüten kurum", "Implementing institution", Boolean(d.institution)),
    gap("city", "Şehir / bölge", "City / region", Boolean(d.city)),
    gap("category", "Proje kategorisi", "Project category", Boolean(d.category)),
    gap("initial", "İlk açıklanan bütçe", "Initial announced budget", Boolean(d.initialBudgetUSD || d.initialBudgetLocal)),
    gap("realized", "Gerçekleşen harcama", "Realized spending", Boolean(d.realizedCostUSD || d.realizedCostLocal)),
    gap("financing", "Finansman kaynağı", "Financing source", Boolean(d.financingSource)),
    gap("contractor", "Yüklenici şirket", "Contractor company", Boolean(d.contractor)),
    gap("subcontractors", "Alt yükleniciler", "Subcontractors", (d.subContractors ?? []).length > 0),
    gap("tender", "İhale dokümanları", "Tender documents", (d.tenderDocuments ?? []).length > 0),
    gap("plannedEnd", "Planlanan bitiş", "Planned completion", Boolean(d.plannedEndYear)),
    gap("actualEnd", "Gerçek bitiş", "Actual completion", Boolean(d.actualEndYear)),
    gap("progress", "İlerleme oranı", "Progress rate", d.completionPct != null),
    gap("revisions", "Bütçe revizyonları", "Budget revisions", (d.budgetRevisions ?? []).length > 0),
    gap("sources", "Resmî kaynak", "Official source", hasOfficialSource, d.sourceIds.length > 0),
  ];
  return summarize(items);
}

/** Compact text for tables: "3/14 alan eksik". */
export function gapShort(g: GapSummary, lang: "tr" | "en"): string {
  return lang === "tr"
    ? `${g.present}/${g.items.length} alan kayıtlı · ${g.missing} eksik`
    : `${g.present}/${g.items.length} fields recorded · ${g.missing} missing`;
}
