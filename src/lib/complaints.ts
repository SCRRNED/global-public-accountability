// ============================================================================
// Citizen complaints — stored LOCALLY on the device (static app, no backend).
// Records are exportable as official petition text; the app never publishes
// them automatically and never presents citizen claims as verified facts.
// Personal data (phone/e-mail) is masked before saving where detected.
// ============================================================================

export type ComplaintStatus = "open" | "responded" | "resolved";

export type ComplaintEvidenceType = "photo" | "video" | "document" | "link";

export interface ComplaintEvidence {
  type: ComplaintEvidenceType;
  url: string;
}

export interface ComplaintHistoryEntry {
  at: string;
  note: string;
}

export interface Complaint {
  id: string;
  title: string;
  description: string;
  category: string;
  personId?: string;
  personName?: string;
  institution?: string;
  projectId?: string;
  city?: string;
  countryId?: string;
  evidenceUrl?: string;
  /** Photo / video / document links attached by the citizen (URLs only). */
  attachments?: ComplaintEvidence[];
  status: ComplaintStatus;
  supports: number;
  /** True when the citizen wants to follow updates on this complaint. */
  following?: boolean;
  createdAt: string;
  updatedAt: string;
  officialResponse?: string;
  /** Date the institution replied, when known. */
  responseDate?: string;
  /** Chronological update log kept on this device. */
  history?: ComplaintHistoryEntry[];
}

export const COMPLAINT_CATEGORIES: { id: string; tr: string; en: string }[] = [
  { id: "infrastructure", tr: "Altyapı", en: "Infrastructure" },
  { id: "transport", tr: "Yol ve ulaşım", en: "Roads & transport" },
  { id: "water", tr: "Su ve kanalizasyon", en: "Water & sewerage" },
  { id: "environment", tr: "Çevre", en: "Environment" },
  { id: "public-spending", tr: "Kamu harcamaları", en: "Public spending" },
  { id: "project-delay", tr: "Proje gecikmeleri", en: "Project delays" },
  { id: "tender-transparency", tr: "İhale şeffaflığı", en: "Tender transparency" },
  { id: "education", tr: "Eğitim", en: "Education" },
  { id: "health", tr: "Sağlık", en: "Health" },
  { id: "social-aid", tr: "Sosyal yardımlar", en: "Social aid" },
  { id: "housing", tr: "Konut", en: "Housing" },
  { id: "unemployment", tr: "İşsizlik", en: "Unemployment" },
  { id: "public-services", tr: "Kamu hizmetleri", en: "Public services" },
  { id: "zoning", tr: "İmar", en: "Zoning" },
  { id: "undisclosed-info", tr: "Kamuya açıklanmayan bilgiler", en: "Undisclosed information" },
  { id: "other", tr: "Diğer", en: "Other" },
];

export function categoryLabel(id: string, lang: string): string {
  const c = COMPLAINT_CATEGORIES.find((x) => x.id === id);
  return c ? (lang === "tr" ? c.tr : c.en) : id;
}

/** Mask obvious personal data (e-mail, phone numbers) before local storage. */
export function redactPII(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[e-posta gizlendi]")
    .replace(/(\+?90[\s\-()]*)?0?\s*5\d{2}[\s\-()]*\d{3}[\s\-()]*\d{2}[\s\-()]*\d{2}/g, "[telefon gizlendi]")
    .replace(/\b\d{11}\b/g, (m) => (/^[1-9]\d{10}$/.test(m) ? "[kimlik no gizlendi]" : m));
}

export function validateComplaintInput(input: {
  title: string;
  description: string;
  category: string;
}): string[] {
  const errs: string[] = [];
  if (!input.title || input.title.trim().length < 5) errs.push("title");
  if (!input.description || input.description.trim().length < 20) errs.push("description");
  if (!COMPLAINT_CATEGORIES.some((c) => c.id === input.category)) errs.push("category");
  return errs;
}

const KEY = "gpa.complaints.v2";
const LEGACY_KEY = "gpa.complaints.v1";

/** Reads v2 records and migrates any v1 records once (history/attachments). */
export function loadComplaints(): Complaint[] {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Complaint[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((c) => ({
      ...c,
      attachments: Array.isArray(c.attachments) ? c.attachments : c.evidenceUrl ? [{ type: "link" as const, url: c.evidenceUrl }] : [],
      history: Array.isArray(c.history) ? c.history : [{ at: c.createdAt, note: "Kayıt oluşturuldu" }],
      following: c.following ?? true,
    }));
  } catch {
    return [];
  }
}

export function saveComplaints(list: Complaint[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable (private mode) — silently keep in-memory state */
  }
}

/** Appends a timestamped entry to a complaint's local update history. */
export function withHistory(c: Complaint, note: string): Complaint {
  const at = new Date().toISOString();
  return {
    ...c,
    updatedAt: at,
    history: [...(c.history ?? []), { at, note: redactPII(note) }],
  };
}

export function newComplaintId(): string {
  return "cmp-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

export interface ComplaintStats {
  total: number;
  open: number;
  responded: number;
  resolved: number;
}

export function complaintStats(list: Complaint[], personId?: string): ComplaintStats {
  const mine = personId ? list.filter((c) => c.personId === personId) : list;
  return {
    total: mine.length,
    open: mine.filter((c) => c.status === "open").length,
    responded: mine.filter((c) => c.status === "responded").length,
    resolved: mine.filter((c) => c.status === "resolved").length,
  };
}

function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[ı]/g, "i").replace(/[ş]/g, "s").replace(/[ğ]/g, "g")
      .replace(/[ü]/g, "u").replace(/[ö]/g, "o").replace(/[ç]/g, "c")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4)
  );
}

/** Token-overlap similarity used to suggest merging duplicate complaints. */
export function findSimilar(
  candidates: Complaint[],
  title: string,
  description: string,
  excludeId?: string,
  limit = 3
): { complaint: Complaint; score: number }[] {
  const a = tokens(title + " " + description);
  if (!a.size) return [];
  const scored: { complaint: Complaint; score: number }[] = [];
  for (const c of candidates) {
    if (excludeId && c.id === excludeId) continue;
    const b = tokens(c.title + " " + c.description);
    if (!b.size) continue;
    let inter = 0;
    for (const w of a) if (b.has(w)) inter++;
    const union = new Set([...a, ...b]).size;
    const score = inter / union;
    if (score >= 0.25) scored.push({ complaint: c, score });
  }
  return scored.sort((x, y) => y.score - x.score).slice(0, limit);
}

/** Official-petition style plain text the citizen can submit via the institution's own channel. */
export function complaintToPetitionText(c: Complaint, lang: string): string {
  if (lang === "tr") {
    return [
      `KONU: ${c.title}`,
      ``,
      `İlgili kişi/kurum: ${c.personName ?? c.institution ?? "—"}`,
      `Kategori: ${categoryLabel(c.category, "tr")}`,
      `Şehir/Ülke: ${c.city ?? "—"}${c.countryId ? " (" + c.countryId + ")" : ""}`,
      `Tarih: ${c.createdAt.slice(0, 10)}`,
      ``,
      `AÇIKLAMA:`,
      c.description,
      c.evidenceUrl ? `\nKANIT BAĞLANTISI: ${c.evidenceUrl}` : "",
      ``,
      `Bu başvuru, Küresel Kamu Hesap Verebilirliği platformunda hazırlanmıştır. Resmi yanıt talep ediyorum.`,
    ].filter(Boolean).join("\n");
  }
  return [
    `SUBJECT: ${c.title}`,
    ``,
    `Related person/institution: ${c.personName ?? c.institution ?? "—"}`,
    `Category: ${categoryLabel(c.category, "en")}`,
    `City/Country: ${c.city ?? "—"}${c.countryId ? " (" + c.countryId + ")" : ""}`,
    `Date: ${c.createdAt.slice(0, 10)}`,
    ``,
    `DESCRIPTION:`,
    c.description,
    c.evidenceUrl ? `\nEVIDENCE LINK: ${c.evidenceUrl}` : "",
    ``,
    `This petition was prepared with the Global Public Accountability platform. I request an official reply.`,
  ].filter(Boolean).join("\n");
}
