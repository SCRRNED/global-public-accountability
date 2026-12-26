// ============================================================================
// Deterministic data assistant — answers ONLY from the bundled dataset.
// No generation, no guessing: when the data does not contain an answer it
// says so explicitly and lists what it can answer instead. Every numeric
// claim is traceable to a record page via the returned citations.
// ============================================================================
import type { Country, Decision, Person, Promise as PromiseRec, Source, Term, YearRecord } from "@/data/types";
import { formatCompactUSD, formatPercent } from "@/lib/format";
import { actorStats } from "@/lib/actorStats";
import { buildInstitutions } from "@/lib/institutions";
import { compareTerms } from "@/lib/compare";
import { COMPLAINT_CATEGORIES } from "@/lib/complaints";
import { recordVerification } from "@/lib/verification";

export interface AssistantData {
  persons: Person[];
  countries: Country[];
  decisions: Decision[];
  promises: PromiseRec[];
  years: YearRecord[];
  terms: Term[];
  sources: Source[];
}

export interface AssistantCite {
  label: string;
  url: string;
}

export interface AssistantAnswer {
  text: string;
  cites: AssistantCite[];
  intent: string;
}

function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/â/g, "a");
}

const money = (n?: number | null) => (n != null && n !== 0 ? formatCompactUSD(n) : "—");

export function answerQuestion(rawQ: string, data: AssistantData, lang: "tr" | "en", localComplaints = 0): AssistantAnswer {
  const tr = lang === "tr";
  const L = (t: string, e: string) => (tr ? t : e);
  const q = fold(rawQ || "");
  const personById = new Map(data.persons.map((p) => [p.id, p]));
  const countryById = new Map(data.countries.map((c) => [c.id, c]));
  const sourceMap = new Map(data.sources.map((s) => [s.id, s]));

  const findPerson = (): Person | null => {
    let best: Person | null = null;
    let bestLen = 0;
    for (const p of data.persons) {
      const nameF = fold(p.name);
      if (nameF.length >= 5 && q.includes(nameF) && nameF.length > bestLen) {
        best = p; bestLen = nameF.length;
      }
    }
    if (best) return best;
    // reversed name order ("Erdoğan Recep Tayyip")
    const qTokens = new Set(q.split(/[^a-z0-9]+/).filter((w) => w.length >= 4));
    for (const p of data.persons) {
      const parts = fold(p.name).split(/\s+/).filter((w) => w.length >= 4);
      if (parts.length >= 2 && parts.every((w) => qTokens.has(w)) && p.name.length > bestLen) {
        best = p; bestLen = p.name.length;
      }
    }
    return best;
  };

  const findCountry = (): Country | null => {
    let best: Country | null = null;
    let bestLen = 0;
    for (const c of data.countries) {
      const nf = fold(c.name);
      if (nf.length >= 4 && q.includes(nf) && nf.length > bestLen) { best = c; bestLen = nf.length; }
    }
    return best;
  };

  const personStatsText = (p: Person): { text: string; cites: AssistantCite[] } => {
    const st = actorStats(p.id, data.decisions, data.promises);
    const country = countryById.get(p.countryId);
    const myTerms = data.terms.filter((t) => t.personId === p.id);
    const cites: AssistantCite[] = [{ label: p.name, url: `/person/${p.id}` }];
    const lines: string[] = [];
    lines.push(L(
      `${p.name}${country ? ` — ${country.name}` : ""}. Kendisine atfedilen ${st.projectsTotal} proje kaydı var: ${st.completed} tamamlanan, ${st.ongoing} devam eden, ${st.cancelled} iptal, ${st.delayedOrStalled} gecikmede/durdu.`,
      `${p.name}${country ? ` — ${country.name}` : ""}. ${st.projectsTotal} attributed project records: ${st.completed} completed, ${st.ongoing} ongoing, ${st.cancelled} cancelled, ${st.delayedOrStalled} delayed/stalled.`
    ));
    if (st.announcedBudgetUSD > 0 || st.realizedUSD > 0) {
      lines.push(L(
        `Belgelı bütçeler: açıklanan toplam ${money(st.announcedBudgetUSD)}, gerçekleşen ${money(st.realizedUSD)}, belgeli aşım ${money(st.excessUSD)} (${st.overrunCount} projede aşım), belgeli kayıp ${money(st.lossUSD)}.`,
        `Documented budgets: announced ${money(st.announcedBudgetUSD)}, realized ${money(st.realizedUSD)}, documented excess ${money(st.excessUSD)} (${st.overrunCount} projects over budget), documented loss ${money(st.lossUSD)}.`
      ));
    }
    if (st.promisesTotal > 0) {
      lines.push(L(
        `Vaat takibi: ${st.promisesTotal} vaat — ${st.promisesCompleted} tamamlanan, ${st.promisesInProgress} sürüyor/planlı, ${st.promisesPartial} kısmi, ${st.promisesCancelled} iptal, ${st.promisesUnverified} doğrulanamadı.`,
        `Promise tracking: ${st.promisesTotal} promises — ${st.promisesCompleted} completed, ${st.promisesInProgress} in progress/planned, ${st.promisesPartial} partial, ${st.promisesCancelled} cancelled, ${st.promisesUnverified} unverified.`
      ));
    }
    if (myTerms.length) {
      lines.push(L(
        `Görevleri: ${myTerms.slice(0, 5).map((t) => `${t.position} (${t.startYear}${t.endYear ? "–" + t.endYear : "–" + L("günümüz", "present")})`).join(", ")}${myTerms.length > 5 ? "…" : ""}.`,
        `Offices: ${myTerms.slice(0, 5).map((t) => `${t.position} (${t.startYear}${t.endYear ? "–" + t.endYear : "–" + L("günümüz", "present")})`).join(", ")}${myTerms.length > 5 ? "…" : ""}.`
      ));
    }
    if (st.projectsTotal === 0) {
      lines.push(L(
        "Bu kişi için belgelenmiş proje kaydı bulunmuyor; bu, kriterlerimizi karşılayan bir kayıt olmadığı anlamına gelir — kişinin başka faaliyetleri olabilir.",
        "No documented project record exists for this person in the dataset; this means no record meeting our sourcing criteria — the person may have other activities."
      ));
    }
    return { text: lines.join("\n"), cites };
  };

  const person = findPerson();

  // 1) Person-specific questions
  if (person) {
    if (/(vaat|promise|pledge|soz)/.test(q)) {
      const mine = data.promises.filter((p) => p.personId === person.id);
      if (!mine.length) {
        return {
          text: L(
            `${person.name} için sistemde kayıtlı vaat bulunmuyor. Vaatler yalnızca resmi kaynakla belgelendiğinde eklenir.`,
            `No tracked promises exist for ${person.name}. Promises are added only when documented by official sources.`
          ),
          cites: [{ label: person.name, url: `/person/${person.id}` }],
          intent: "person-promises-none",
        };
      }
      const label = (s: string) =>
        ({ completed: L("Tamamlandı", "Completed"), "in-progress": L("Sürüyor", "In progress"), planned: L("Planlandı", "Planned"), announced: L("Açıklandı", "Announced"), partial: L("Kısmi", "Partial"), cancelled: L("İptal", "Cancelled"), unverified: L("Doğrulanamadı", "Unverified") } as Record<string, string>)[s] ?? s;
      return {
        text: mine.map((p) => `• ${p.title} [${label(p.status)}]`).join("\n"),
        cites: [{ label: L("Vaatler sayfası", "Promises page"), url: "/promises" }, { label: person.name, url: `/person/${person.id}` }],
        intent: "person-promises",
      };
    }
    if (/(proje|project|butce|budget|harcama|spending)/.test(q)) {
      const mine = data.decisions.filter((d) => d.actorIds.includes(person.id));
      if (!mine.length) {
        return { ...personStatsText(person), intent: "person-projects-none" };
      }
      const lines = mine.slice(0, 8).map((d) => {
        const ex = d.initialBudgetUSD && d.realizedCostUSD ? ` · ${L("aşım", "overrun")} ${formatPercent(((d.realizedCostUSD - d.initialBudgetUSD) / d.initialBudgetUSD) * 100)}` : "";
        return `• ${d.title} (${d.year})${ex}`;
      });
      return {
        text: L(`${person.name} projeleri:\n`, `${person.name}'s projects:\n`) + lines.join("\n") + (mine.length > 8 ? `\n… (${mine.length})` : ""),
        cites: [{ label: person.name, url: `/person/${person.id}` }],
        intent: "person-projects",
      };
    }
    const s = personStatsText(person);
    return { text: s.text, cites: s.cites, intent: "person-summary" };
  }

  // 2) Objective largest records (no subjective verdict)
  if (/(en buyuk butce|en yuksek butce|largest budget|highest budget|en cok harcama)/.test(q)) {
    const top = [...data.decisions]
      .filter((d) => d.realizedCostUSD || d.initialBudgetUSD)
      .sort((a, b) => (b.realizedCostUSD ?? b.initialBudgetUSD ?? 0) - (a.realizedCostUSD ?? a.initialBudgetUSD ?? 0))
      .slice(0, 5);
    const text = top
      .map((d, i) => `${i + 1}. ${d.title} (${d.year}) — ${money(d.realizedCostUSD ?? d.initialBudgetUSD)}`)
      .join("\n");
    return {
      text: L("Belgeli tutarı en yüksek 5 proje (bu bir başarı sıralaması değildir):\n", "Top 5 projects by documented amount (this is not a success ranking):\n") + text,
      cites: [{ label: L("Veri tabloları", "Data tables"), url: "/ranking" }],
      intent: "largest-budget",
    };
  }

  // 2b) Term comparison
  if (/(donem karsilastir|term comparison|karsilastir|compare terms)/.test(q)) {
    const country = findCountry();
    const cid = country?.id ?? "TR";
    const rows = compareTerms({
      countryId: cid,
      terms: data.terms,
      decisions: data.decisions,
      promises: data.promises,
      personMap: personById,
      sourceMap,
      complaints: [],
      currentYear: 2026,
    }).slice(-8);
    if (!rows.length) return { text: L("Bu ülke için görev dönemi kaydı yok.", "No office-term records for this country."), cites: [], intent: "term-compare-none" };
    const text = rows.map((r) => `• ${r.personName} — ${r.position} (${r.startYear}–${r.endYear ?? "…"}): ${r.projectsAttributed} ${L("proje", "projects")}, ${money(r.announcedUSD)} ${L("açıklanan", "announced")}, ${money(r.realizedUSD)} ${L("gerçekleşen", "realized")}`).join("\n");
    return {
      text: L(`${country?.name ?? cid} — son dönemlerin belgeli kayıtları:\n`, `${country?.name ?? cid} — documented records of recent terms:\n`) + text,
      cites: [{ label: L("Dönem karşılaştırması", "Term comparison"), url: `/compare?country=${cid}` }],
      intent: "term-compare",
    };
  }

  // 2c) Budget changes / revisions
  if (/(butce degis|butce revizyon|budget revision|butce artis|butce artisi)/.test(q)) {
    const revised = data.decisions.filter((d) => (d.budgetRevisions ?? []).length > 0);
    if (!revised.length) {
      return {
        text: L("Sistemde belgeli bütçe revizyonu kaydı bulunmuyor. Bütçe revizyonları yalnızca resmî belgeyle eklenir.", "No documented budget revisions exist in the dataset. Revisions are added only with an official document."),
        cites: [{ label: L("Bütçe", "Budget"), url: "/budgets" }],
        intent: "budget-revisions-none",
      };
    }
    const text = revised.slice(0, 8).map((d) => `• ${d.title}: ${(d.budgetRevisions ?? []).map((r) => `${r.year} ${r.amountUSD ? money(r.amountUSD) : r.amountLocal ?? ""}`).join(", ")}`).join("\n");
    return { text: L("Belgeli bütçe revizyonları:\n", "Documented budget revisions:\n") + text, cites: [{ label: L("Bütçe", "Budget"), url: "/budgets" }], intent: "budget-revisions" };
  }

  // 2d) Institution profile
  const institutions = buildInstitutions(data.decisions, data.promises, personById, 2026);
  let bestInst: (typeof institutions)[number] | null = null;
  let bestInstScore = 0;
  for (const inst of institutions) {
    const nf = fold(inst.name);
    if (nf.length >= 5 && q.includes(nf) && nf.length > bestInstScore) {
      bestInst = inst;
      bestInstScore = nf.length;
    }
  }
  if (bestInst) {
    const lines = [
      L(`${bestInst.name} — ${bestInst.projectIds.length} proje, ${bestInst.promiseIds.length} vaat kaydı.`, `${bestInst.name} — ${bestInst.projectIds.length} project, ${bestInst.promiseIds.length} promise records.`),
      L(`Açıklanan bütçe: ${money(bestInst.announcedUSD)}, gerçekleşen: ${money(bestInst.realizedUSD)}, belgeli aşım: ${money(bestInst.excessUSD)}.`, `Announced budget: ${money(bestInst.announcedUSD)}, realized: ${money(bestInst.realizedUSD)}, documented overrun: ${money(bestInst.excessUSD)}.`),
      L(`Durum: ${bestInst.completed} tamamlanan, ${bestInst.ongoing} süren, ${bestInst.delayed} gecikmede, ${bestInst.cancelled} iptal.`, `Status: ${bestInst.completed} completed, ${bestInst.ongoing} ongoing, ${bestInst.delayed} delayed, ${bestInst.cancelled} cancelled.`),
    ];
    return { text: lines.join("\n"), cites: [{ label: bestInst.name, url: `/institution/${bestInst.key}` }], intent: "institution" };
  }

  // 3) Delayed projects
  if (/(gecik|delay|tikan|stalled|sark)/.test(q)) {
    const delayed = data.decisions.filter((d) => {
      const s: string = d.status;
      return s === "stalled" || s === "delayed" || s === "suspended" || (s === "ongoing" && d.completionPct != null && d.completionPct < 50);
    });
    const lines = delayed.slice(0, 5).map((d) => `• ${d.title} (${d.year}) — ${d.status}${d.completionPct != null ? `, %${d.completionPct}` : ""}`).join("\n");
    return {
      text: L(`${delayed.length} proje gecikmede/durdu olarak kayıtlı. İlk örnekler:\n`, `${delayed.length} projects are recorded as delayed/stalled. First examples:\n`) + (lines || L("Kayıt yok.", "No records.")),
      cites: [{ label: L("Projeler", "Projects"), url: "/decisions" }],
      intent: "delayed",
    };
  }

  // 4) Project lookup by keyword
  const qTokens = q.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  let bestProj: Decision | null = null;
  let bestScore = 0;
  for (const d of data.decisions) {
    const t = fold(d.title);
    const s = qTokens.reduce((acc, w) => acc + (t.includes(w) ? 1 : 0), 0);
    if (s > bestScore) { bestScore = s; bestProj = d; }
  }
  if (bestProj && bestScore >= 2) {
    const d = bestProj;
    const actors = d.actorIds.map((id) => personById.get(id)?.name).filter(Boolean).join(", ");
    const parts = [
      L(`Proje: ${d.title} (${d.year}) — ${d.institution}`, `Project: ${d.title} (${d.year}) — ${d.institution}`),
      actors ? L(`Sorumlu(lar): ${actors}`, `Responsible: ${actors}`) : "",
      d.initialBudgetUSD ? L(`Açıklanan bütçe: ${money(d.initialBudgetUSD)}`, `Announced budget: ${money(d.initialBudgetUSD)}`) : "",
      d.realizedCostUSD ? L(`Gerçekleşen: ${money(d.realizedCostUSD)}`, `Realized: ${money(d.realizedCostUSD)}`) : "",
      d.initialBudgetUSD && d.realizedCostUSD
        ? L(`Aşım: ${formatPercent(((d.realizedCostUSD - d.initialBudgetUSD) / d.initialBudgetUSD) * 100)} (${money(d.realizedCostUSD - d.initialBudgetUSD)}).`, `Overrun: ${formatPercent(((d.realizedCostUSD - d.initialBudgetUSD) / d.initialBudgetUSD) * 100)} (${money(d.realizedCostUSD - d.initialBudgetUSD)}).`)
        : "",
      d.delayNote ? d.delayNote : "",
      d.cancellationReason ? d.cancellationReason : "",
    ].filter(Boolean);
    return { text: parts.join("\n"), cites: [{ label: d.title, url: `/decision/${d.id}` }], intent: "project" };
  }

  // 5) Country economy
  const country = findCountry();
  if (country && /(ekonomi|gsyih|vergi|borc|enflasyon|buyume|issizlik|economy|gdp|tax|debt|inflation|growth|unemploy)/.test(q)) {
    const recs = data.years.filter((y) => y.countryId === country.id).sort((a, b) => b.year - a.year);
    const latest = recs[0];
    if (!latest) {
      return { text: L(`${country.name} için yıl kaydı bulunmuyor.`, `No year records exist for ${country.name}.`), cites: [{ label: country.name, url: `/country/${country.id}` }], intent: "country-economy-none" };
    }
    const e = latest.economic;
    const lines = [
      L(`${country.name} — ${latest.year} (en güncel kayıt):`, `${country.name} — ${latest.year} (latest record):`),
      `GSYİH / GDP: ${money(e.gdpNominalUSD)}`,
      `${L("Vergi geliri (GSYİH %)", "Tax revenue (% GDP)")}: ${e.taxRevenuePctGDP != null ? formatPercent(e.taxRevenuePctGDP) : e.govRevenuePctGDP != null ? formatPercent(e.govRevenuePctGDP) : "—"}`,
      `${L("Kamu gideri (GSYİH %)", "Public expenditure (% GDP)")}: ${e.govExpenditurePctGDP != null ? formatPercent(e.govExpenditurePctGDP) : "—"}`,
      `${L("Borç (GSYİH %)", "Debt (% GDP)")}: ${e.publicDebtPctGDP != null ? formatPercent(e.publicDebtPctGDP) : "—"}`,
      `${L("Enflasyon", "Inflation")}: ${e.inflationPct != null ? formatPercent(e.inflationPct) : "—"} · ${L("Büyüme", "Growth")}: ${e.gdpGrowthPct != null ? formatPercent(e.gdpGrowthPct) : "—"} · ${L("İşsizlik", "Unemployment")}: ${e.unemploymentPct != null ? formatPercent(e.unemploymentPct) : "—"}`,
    ];
    return { text: lines.join("\n"), cites: [{ label: country.name, url: `/country/${country.id}/${latest.year}` }], intent: "country-economy" };
  }

  // 6) Missing data report
  if (/(eksik veri|missing data|hangi veriler yok|ne eksik)/.test(q)) {
    const noPhoto = data.persons.filter((p) => !p.images?.current).length;
    const templateBio = data.persons.filter((p) => (p.bio || "").includes("olarak görev yapmaktadır")).length;
    const countriesWithProjects = new Set(data.decisions.map((d) => d.countryId)).size;
    const yearsWithSpending = data.years.filter((y) => (y.spending ?? []).length > 0).length;
    let official = 0;
    let insufficient = 0;
    let pending = 0;
    for (const d of data.decisions) {
      const v = recordVerification(d, sourceMap, 2026, { ongoing: d.status === "ongoing" });
      if (v.status === "official-verified" || v.status === "multi-source") official++;
      else if (v.status === "insufficient" || v.status === "conflicting") insufficient++;
      else pending++;
    }
    const text = [
      L("Veri kapsamı raporu:", "Data coverage report:"),
      `${L("Toplam kişi", "Total persons")}: ${data.persons.length} · ${L("güncel fotoğrafı olmayan", "without current photo")}: ${noPhoto}`,
      `${L("Şablon biyografi", "Template biographies")}: ${templateBio}`,
      `${L("Projesi olan ülke", "Countries with projects")}: ${countriesWithProjects}/${data.countries.length}`,
      `${L("Harcama dökümlü yıl kaydı", "Year records with spending breakdown")}: ${yearsWithSpending}/${data.years.length}`,
      `${L("Proje kaydı", "Project records")}: ${data.decisions.length} · ${L("Vaat kaydı", "Promise records")}: ${data.promises.length}`,
      L(
        `Kaynak durumu: ${official} proje resmî/çok kaynaklı, ${pending} proje doğrulama bekliyor, ${insufficient} projede kaynak yetersiz. Eksik alanlar tahminle doldurulmaz.`,
        `Source status: ${official} projects official/multi-source, ${pending} pending verification, ${insufficient} with insufficient sources. Missing fields are never filled by guessing.`
      ),
    ].join("\n");
    return { text, cites: [{ label: L("Kaynaklar ve kapsam", "Sources & coverage"), url: "/sources" }], intent: "missing-data" };
  }

  // 7) Complaints
  if (/(şikayet|sikayet|complaint)/.test(q)) {
    return {
      text: L(
        `Şikâyet sistemi: 16 kategori (altyapı, ulaşım, su, çevre, kamu harcamaları, proje gecikmeleri, ihale şeffaflığı, eğitim, sağlık, sosyal yardımlar, konut, işsizlik, kamu hizmetleri, imar, açıklanmayan bilgiler, diğer). Şikâyetler bu cihazda güvenle saklanır; kişisel bilgileriniz otomatik gizlenir. Bu cihazda ${localComplaints} şikâyetiniz kayıtlı.`,
        `Complaint system: 16 categories (infrastructure, transport, water, environment, public spending, project delays, tender transparency, education, health, social aid, housing, unemployment, public services, zoning, undisclosed info, other). Complaints are stored securely on this device; personal data is masked automatically. ${localComplaints} complaint(s) on this device.`
      ),
      cites: [{ label: L("Şikâyet oluştur", "File a complaint"), url: "/complaints" }],
      intent: "complaints",
    };
  }

  // 8) Simple counts
  if (/(kaç ülke|how many countries)/.test(q)) return { text: `${data.countries.length}`, cites: [], intent: "count-countries" };
  if (/(kaç proje|how many projects)/.test(q)) return { text: `${data.decisions.length}`, cites: [{ label: L("Projeler", "Projects"), url: "/decisions" }], intent: "count-projects" };
  if (/(kaç kişi|kaç siyaset|how many (people|politicians|persons))/.test(q)) {
    const withTerms = new Set(data.terms.map((t) => t.personId)).size;
    return { text: L(`${data.persons.length} kişi kaydı; ${withTerms} kişinin görev kaydı var.`, `${data.persons.length} person records; ${withTerms} have office terms.`), cites: [], intent: "count-persons" };
  }

  // Fallback — never invent
  void COMPLAINT_CATEGORIES;
  return {
    text: L(
      "Bu sorunun cevabı sistemdeki verilerde bulunamadı. Veri uydurmak yerine şunu yapabilirim:\n• Bir kişinin adını yazın → profil özeti, projeleri ve vaatleri\n• Bir proje veya kurum adı yazın → bütçe ve aşım bilgisi\n• \"Geciken projeler\", \"dönem karşılaştır\" veya \"bütçe revizyonu\" yazın\n• Bir ülke adı + \"ekonomisi\" yazın → güncel makro veriler\n• \"Eksik veriler\" yazın → kapsam raporu",
      "The answer to this question was not found in the dataset. Instead of inventing data, I can:\n• Type a person's name → profile summary, projects and promises\n• Type a project or institution name → budget and overrun info\n• Type \"delayed projects\", \"compare terms\" or \"budget revisions\"\n• Type a country name + \"economy\" → latest macro data\n• Type \"missing data\" → coverage report"
    ),
    cites: [],
    intent: "fallback",
  };
}
