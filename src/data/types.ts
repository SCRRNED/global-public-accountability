// ============================================================================
// Global Public Accountability — Core Data Model
// ----------------------------------------------------------------------------
// All data is static JSON (no backend, no paid services). Every numeric fact
// carries a `quality` flag and a `sourceId` so the UI can separate verified,
// estimated and missing data, and always show provenance.
// ============================================================================

export type DataQuality = "official" | "verified" | "estimated" | "missing";

/** A cited source. Mirrors the platform's required evidence system. */
export interface Source {
  id: string;
  title: string;
  publisher: string; // e.g. "World Bank", "IMF", "Sayıştay (Turkish Court of Accounts)"
  url: string;
  published?: string; // ISO date or year the data/source was published
  kind:
    | "official-budget"
    | "audit-report"
    | "statistics-office"
    | "parliament"
    | "multilateral" // World Bank / IMF / OECD
    | "procurement"
    | "academic"
    | "opendata";
  verification: DataQuality;
  note?: string;
}

export interface Country {
  id: string; // ISO 3166-1 alpha-2
  iso3: string;
  name: string;
  localName?: string;
  region: string;
  currency: { code: string; name: string; symbol: string };
  /** Free-text description of the system of government (parliamentary, presidential, ...). */
  governmentSystem: string;
  flag: string; // emoji flag
  summary: string;
  wikipedia?: string;
  /** Approximate position on the schematic home-page map (percent coordinates). */
  mapPos?: { x: number; y: number };
}

export interface Party {
  id: string;
  countryId: string;
  name: string;
  abbreviation?: string;
  ideology?: string;
  color: string; // hex, used in UI chips
}

/** A freely licensed portrait (Wikimedia Commons), stored locally under public/persons/. */
export interface PersonImage {
  /** Relative path served from the app base, e.g. "persons/tr-erdogan-current.jpg". */
  src: string;
  title: string;
  /** Commons file page (attribution / license). */
  sourceUrl: string;
  credit?: string;
  license?: string;
  /** Year the photo was taken/shown (from Commons metadata). */
  year?: number | null;
  date?: string | null;
  /** First-term start year this photo was matched to (atStart only). */
  targetYear?: number;
}

export interface PersonImages {
  /** Latest / current portrait. */
  current?: PersonImage;
  /** Portrait from around the start of the first term in office. */
  atStart?: PersonImage;
}

export interface SocialAccount {
  label: string;
  url: string;
}

/** A publicly declared asset statement (only stored when a source is known). */
export interface AssetDeclaration {
  year: number;
  url?: string;
  sourceId?: string;
  note?: string;
}

export interface Person {
  id: string;
  name: string;
  countryId: string;
  born?: string;
  bio: string;
  /** Previous / other roles beyond the head-of-government terms tracked here. */
  otherRoles?: string[];
  /** Portraits fetched by scripts/fetch-person-images.py (merged at data build). */
  images?: PersonImages;
  wikipedia?: string;
  /** Official website, only when the office/person publishes one. */
  officialWebsite?: string;
  /** Public social-media accounts, only when officially published. */
  socialMedia?: SocialAccount[];
  /** Published asset declarations, only when a source document is known. */
  assetDeclarations?: AssetDeclaration[];
}

/** A held office (president, PM, minister, ...) over a date range. */
export interface Term {
  id: string;
  personId: string;
  countryId: string;
  position: string; // "President", "Prime Minister", "Minister of Finance"...
  partyId?: string;
  startYear: number;
  startMonth?: number;
  endYear?: number; // undefined => still in office
  endMonth?: number;
  governmentLabel?: string; // e.g. "58th Government"
  note?: string;
}

export interface SpendingItem {
  category: SpendingCategoryId;
  label: string;
  /** Amount in the country's local currency for that year (if known). */
  amountLocal?: number;
  /** Amount converted to USD (if provided directly). */
  amountUSD?: number;
  quality: DataQuality;
  sourceId?: string;
  note?: string;
}

export type SpendingCategoryId =
  | "tax-revenue"
  | "debt"
  | "interest"
  | "defense"
  | "education"
  | "health"
  | "transport"
  | "infrastructure"
  | "energy"
  | "social"
  | "personnel"
  | "procurement"
  | "state-entities"
  | "other";

export interface EconomicSnapshot {
  gdpNominalUSD?: number;
  gdpPerCapitaUSD?: number;
  gdpGrowthPct?: number;
  inflationPct?: number; // annual average CPI inflation
  publicDebtPctGDP?: number;
  unemploymentPct?: number;
  govRevenuePctGDP?: number;
  /** Tax revenue (% of GDP) — World Bank GC.TAX.TOTL.GD.ZS. */
  taxRevenuePctGDP?: number;
  govExpenditurePctGDP?: number;
  quality: DataQuality;
  sourceId?: string;
}

export interface YearRecord {
  countryId: string;
  year: number;
  headOfState?: string; // personId
  headOfGovernment?: string; // personId
  rulingParties: string[]; // party ids
  governmentSystem: string;
  governmentLabel?: string;
  economic: EconomicSnapshot;
  spending: SpendingItem[];
  highlights?: string[]; // notable political/economic events this year
}

export type DecisionStatus =
  | "completed" | "ongoing" | "cancelled" | "stalled"
  | "planned" | "announced" | "tender" | "started" | "delayed" | "suspended" | "unverified";

export type DecisionCategoryId =
  | "transport" | "energy" | "water" | "health" | "education" | "environment"
  | "housing" | "industry" | "tourism" | "digital" | "culture" | "defense" | "other";

export interface PresentValueInput {
  originalAmount: number;
  originalCurrency: string; // ISO code of the amount as recorded
  originalYear: number;
  /** If the recorded amount is already USD, set this true to skip FX. */
  isUSD?: boolean;
}

// ----------------------------------------------------------------------------
// Verification — one status per record, derived from its cited sources.
// ----------------------------------------------------------------------------
export type VerificationStatus =
  | "official-verified"
  | "multi-source"
  | "citizen-reported"
  | "pending"
  | "insufficient"
  | "conflicting"
  | "stale";

export interface VerificationRecord {
  status: VerificationStatus;
  /** Where the verification comes from, e.g. "Sayıştay 2022 report p.44". */
  method?: string;
  officialDocument?: boolean;
  sourceIds?: string[];
  secondSourceIds?: string[];
  lastChecked?: string;
  note?: string;
}

export interface PublicDocumentRef {
  title: string;
  url: string;
  date?: string;
  sourceId?: string;
  kind?: "tender" | "contract" | "audit" | "statement" | "report" | "other";
}

export interface BudgetRevision {
  year: number;
  amountLocal?: number;
  amountUSD?: number;
  currency?: string;
  note?: string;
  sourceId?: string;
}

/** How an actor relates to a project (a project can outlive one office term). */
export type ProjectActorRole = "proposed" | "implemented" | "completed" | "supervised" | "involved";

export interface ProjectActorLink {
  personId: string;
  role: ProjectActorRole;
  note?: string;
}

export interface Decision {
  id: string;
  countryId: string;
  year: number; // year the decision / commitment was made
  title: string;
  date?: string; // ISO date
  institution: string;
  actorIds: string[]; // person ids involved
  purpose: string;
  initialBudgetLocal?: number;
  initialBudgetUSD?: number;
  realizedCostLocal?: number;
  realizedCostUSD?: number;
  status: DecisionStatus;
  completionPct?: number;
  economicImpact?: string;
  benefits?: string; // non-monetary benefits, to avoid judging by cost alone
  /** Documented financial loss from audits / records (if any). */
  documentedLossUSD?: number;
  documentedLossNote?: string;
  /** Estimated opportunity cost (THEORETICAL — always flagged as estimated). */
  opportunityCostUSD?: number;
  /** Debt / interest cost attributed to this decision, if documented. */
  debtInterestUSD?: number;
  /** City / place of the project (free text, as documented). */
  city?: string;
  category?: DecisionCategoryId;
  plannedEndYear?: number;
  actualEndYear?: number;
  /** e.g. "Çin kredisi", "AB hibesi", "yap-işlet-devret (PPP)" */
  financingSource?: string;
  contractor?: string;
  delayNote?: string;
  cancellationReason?: string;
  presentValue?: PresentValueInput; // used to compute today's equivalent
  method: string; // which calculation methods apply (A-G)
  assumptions: string[];
  sourceIds: string[];
  relatedDecisionIds?: string[];
  /** Explicit actor roles (proposer, implementer, completer) when documented. */
  actorRoles?: ProjectActorLink[];
  subContractors?: string[];
  tenderDocuments?: PublicDocumentRef[];
  /** Documented budget revisions over time. */
  budgetRevisions?: BudgetRevision[];
  /** Record-level verification, overrides the source-derived status. */
  verification?: VerificationRecord;
}

/** Runtime institution profile, derived from projects and promises. */
export interface Institution {
  key: string;
  name: string;
  countryIds: string[];
  actorIds: string[];
  projectIds: string[];
  promiseIds: string[];
  announcedUSD: number;
  realizedUSD: number;
  excessUSD: number;
  completed: number;
  ongoing: number;
  cancelled: number;
  delayed: number;
  other: number;
  sourceIds: string[];
  years: number[];
  categories: string[];
}

/** Annual macro time-series used by the calculation engine. */
export interface MacroSeries {
  countryId: string;
  currency: string;
  /** year -> annual average CPI inflation (%). Sparse; missing years => unknown. */
  inflation: Record<number, number>;
  /** year -> local currency units per 1 USD (annual average). Sparse. */
  fxPerUSD: Record<number, number>;
  /** Representativeness note for the series. */
  note?: string;
}

export type PromiseStatus =
  | "announced" | "planned" | "in-progress" | "completed" | "partial" | "cancelled" | "unverified";

/** A public electoral promise / pledge tracked against documented outcomes. */
export interface Promise {
  id: string;
  personId: string;
  countryId?: string;
  title: string;
  description: string;
  institution?: string;
  announcedYear: number;
  targetYear?: number;
  plannedBudgetUSD?: number;
  status: PromiseStatus;
  /** How fulfillment was verified (official document / project record / press). */
  evidenceNote?: string;
  sourceIds: string[];
}

export interface Dataset {
  meta: {
    name: string;
    version: string;
    currentYear: number;
    generatedAt: string;
    disclaimer: string;
  };
  countries: Country[];
  parties: Party[];
  persons: Person[];
  terms: Term[];
  years: YearRecord[];
  decisions: Decision[];
  promises?: Promise[];
  macro: MacroSeries[];
  sources: Source[];
}

// ----------------------------------------------------------------------------
// Runtime helper types
// ----------------------------------------------------------------------------
export interface SearchHit {
  kind:
    | "country"
    | "person"
    | "decision"
    | "year"
    | "promise"
    | "institution"
    | "contractor"
    | "city"
    | "source"
    | "complaint";
  id: string;
  title: string;
  subtitle: string;
  url: string;
  countryId?: string;
  score: number;
}
