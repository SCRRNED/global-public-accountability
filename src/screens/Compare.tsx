import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { PersonAvatar } from "@/components/Cards";
import { loadComplaints, type Complaint } from "@/lib/complaints";
import { compareTerms, POSITION_FILTERS, type TermComparisonRow } from "@/lib/compare";
import { formatCompactUSD, formatPercent } from "@/lib/format";
import type { RoleCategory } from "@/lib/actorStats";

type MetricKey =
  | "projectsAttributed"
  | "projectsWithinTerm"
  | "completed"
  | "ongoing"
  | "cancelled"
  | "delayed"
  | "announcedUSD"
  | "realizedUSD"
  | "excessUSD"
  | "promises"
  | "promisesCompleted"
  | "complaints"
  | "sourcesLinked"
  | "coverage";

const METRICS: { key: MetricKey; tr: string; en: string; money?: boolean; pct?: boolean }[] = [
  { key: "projectsAttributed", tr: "Atfedilen proje", en: "Attributed projects" },
  { key: "projectsWithinTerm", tr: "Dönem yıllarındaki proje", en: "Projects inside the term" },
  { key: "completed", tr: "Tamamlanan", en: "Completed" },
  { key: "ongoing", tr: "Süren / planlanan", en: "Ongoing / planned" },
  { key: "delayed", tr: "Gecikmede", en: "Delayed" },
  { key: "cancelled", tr: "İptal", en: "Cancelled" },
  { key: "announcedUSD", tr: "Açıklanan bütçe", en: "Announced budget", money: true },
  { key: "realizedUSD", tr: "Gerçekleşen harcama", en: "Realized spending", money: true },
  { key: "excessUSD", tr: "Belgeli aşım", en: "Documented overrun", money: true },
  { key: "promises", tr: "Vaat", en: "Promises" },
  { key: "promisesCompleted", tr: "Tamamlanan vaat", en: "Completed promises" },
  { key: "complaints", tr: "Vatandaş başvurusu (cihaz)", en: "Citizen complaints (device)" },
  { key: "sourcesLinked", tr: "Bağlı kaynak", en: "Linked sources" },
  { key: "coverage", tr: "Veri kapsamı", en: "Data coverage", pct: true },
];

const fmt = (row: TermComparisonRow, m: (typeof METRICS)[number], lang: "tr" | "en") => {
  const v = row[m.key] as number;
  if (m.money) return v ? formatCompactUSD(v) : "—";
  if (m.pct) return formatPercent(v * 100, 0);
  return String(v);
};

export function CompareScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [countryId, setCountryId] = useState("TR");
  const [position, setPosition] = useState<RoleCategory | "all">("all");
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => setComplaints(loadComplaints()), []);

  const rows = useMemo(() => {
    if (!repo) return [];
    return compareTerms({
      countryId,
      terms: repo.terms,
      decisions: [...repo.decisionMap.values()],
      promises: repo.promises,
      personMap: repo.personMap,
      sourceMap: repo.sourceMap,
      complaints,
      currentYear: repo.currentYear,
      positionFilter: position,
    });
  }, [repo, countryId, position, complaints]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  const picked = selected
    .map((id) => rows.find((r) => r.termId === id))
    .filter((r): r is TermComparisonRow => Boolean(r));
  const country = repo.countryMap.get(countryId);

  const toggle = (termId: string) => {
    setSelected((prev) => {
      if (prev.includes(termId)) return prev.filter((x) => x !== termId);
      if (prev.length >= 2) return [prev[1], termId];
      return [...prev, termId];
    });
  };

  return (
    <div>
      <PageHeader
        title={tr ? "Görev dönemleri karşılaştırması" : "Compare office terms"}
        sub={tr
          ? "Aynı kurumun ya da ülkenin farklı yönetim dönemlerinde kaydedilen projeleri, bütçeleri, vaatleri ve başvuruları yan yana. Amaç bir dönemi 'kazanan' ilan etmek değil; her dönemin belgeli kaydını göstermek."
          : "Projects, budgets, promises and complaints recorded in different administrations of the same institution or country, side by side. The goal is not to declare a winning term but to show each term's documented record."}
      />

      <div className="filter-row rank-controls">
        <label className="muted small">
          {t("rank.byCountry")}{" "}
          <select value={countryId} onChange={(e) => { setCountryId(e.target.value); setSelected([]); }}>
            {repo.countries.map((c) => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
          </select>
        </label>
        <label className="muted small">
          {tr ? "Görev türü" : "Office type"}{" "}
          <select value={position} onChange={(e) => { setPosition(e.target.value as RoleCategory | "all"); setSelected([]); }}>
            {POSITION_FILTERS.map((p) => <option key={p.id} value={p.id}>{tr ? p.tr : p.en}</option>)}
          </select>
        </label>
        <span className="muted small">{rows.length} {tr ? "dönem" : "terms"}</span>
      </div>

      {picked.length > 0 && (
        <section className="card-block highlight">
          <h2>{tr ? "Seçili dönemler" : "Selected terms"}</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{tr ? "Gösterge" : "Indicator"}</th>
                  {picked.map((r) => (
                    <th key={r.termId}>
                      <Link to={`/person/${r.personId}`}>{r.personName}</Link>
                      <div className="muted small">{r.position} · {r.startYear}–{r.endYear ?? (tr ? "günümüz" : "now")}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {METRICS.map((m) => (
                  <tr key={m.key}>
                    <td>{tr ? m.tr : m.en}</td>
                    {picked.map((r) => <td key={r.termId}>{fmt(r, m, lang)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">
            {tr
              ? "Fark sütunu yoktur: farklı dönemlerde farklı sayıda proje kaydı olması, dönemlerin başarısını ölçmez. Projeler dönemler arasında devam edebilir; 'dönem yıllarındaki proje' sütunu bunu ayırmak içindir."
              : "There is no delta column: a different number of recorded projects does not measure a term's success. Projects can span terms; the 'projects inside the term' column separates this."}
          </p>
        </section>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{tr ? "Seç" : "Pick"}</th>
              <th>{tr ? "Dönem" : "Term"}</th>
              <th>{t("rank.byCountry")}</th>
              <th>{tr ? "Proje (dönem içi)" : "Projects (in term)"}</th>
              <th>{tr ? "Tamam." : "Done"}</th>
              <th>{tr ? "Açıklanan" : "Announced"}</th>
              <th>{tr ? "Gerçekleşen" : "Realized"}</th>
              <th>{tr ? "Vaat" : "Promises"}</th>
              <th>{tr ? "Kapsam" : "Coverage"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const person = repo.personMap.get(r.personId);
              const office = repo.terms.find((x) => x.id === r.termId);
              const party = office?.partyId ? repo.partyMap.get(office.partyId) : undefined;
              return (
                <tr key={r.termId} className={selected.includes(r.termId) ? "selected-row" : ""}>
                  <td><input type="checkbox" checked={selected.includes(r.termId)} onChange={() => toggle(r.termId)} aria-label={r.personName} /></td>
                  <td>
                    {person && (
                      <Link className="rank-person" to={`/person/${person.id}`}>
                        <PersonAvatar person={person} className="xs" />
                        <span><strong>{person.name}</strong><span className="muted small"> · {r.position} · {r.startYear}–{r.endYear ?? (tr ? "günümüz" : "now")}</span></span>
                      </Link>
                    )}
                  </td>
                  <td>{country ? `${country.flag} ${country.name}` : countryId}{party ? ` · ${party.abbreviation ?? party.name}` : ""}</td>
                  <td>{r.projectsWithinTerm} / {r.projectsAttributed}</td>
                  <td>{r.completed}</td>
                  <td>{r.announcedUSD ? formatCompactUSD(r.announcedUSD) : "—"}</td>
                  <td>{r.realizedUSD ? formatCompactUSD(r.realizedUSD) : "—"}</td>
                  <td>{r.promises}</td>
                  <td>{formatPercent(r.coverage * 100, 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="muted">{tr ? "Bu filtreye uygun görev dönemi yok." : "No office term matches this filter."}</p>}

      <p className="note-box">
        ⚖ {tr
          ? "Bu ekran yalnızca karşılaştırma yapar, puan vermez. Bir projenin bir dönemde başlayıp başka bir dönemde tamamlanması normaldir; sorumluluk dönemlere bölünerek okunmalıdır. Vatandaş başvuruları yalnızca bu cihazda kayıtlı olanlardır."
          : "This screen only compares; it does not score. A project may start in one term and finish in another; responsibility should be read across periods. Citizen complaints counted here are only those saved on this device."}
      </p>
    </div>
  );
}
