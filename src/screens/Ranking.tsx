import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { PersonAvatar } from "@/components/Cards";
import { formatCompactUSD, formatPercent } from "@/lib/format";
import { loadComplaints, type Complaint } from "@/lib/complaints";
import { buildActorMetrics } from "@/lib/metrics";
import { recordVerification, verificationLabel } from "@/lib/verification";
import { budgetRows, budgetTotals } from "@/lib/budget";
import type { VerificationStatus } from "@/data/types";

type Tab = "actors" | "projects" | "countries";

const VERIF_CLASS: Record<VerificationStatus, string> = {
  "official-verified": "badge-official",
  "multi-source": "badge-verified",
  "citizen-reported": "badge-estimated",
  pending: "badge-estimated",
  insufficient: "badge-missing",
  conflicting: "badge-missing",
  stale: "badge-estimated",
};

export function RankingScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [tab, setTab] = useState<Tab>("actors");
  const [sort, setSort] = useState<"projects" | "announced" | "realized" | "excess" | "promises" | "completed">("projects");
  const [countryFilter, setCountryFilter] = useState("all");
  const [complaints, setComplaints] = useState<Complaint[]>([]);

  useEffect(() => setComplaints(loadComplaints()), []);

  const decisions = useMemo(() => (repo ? [...repo.decisionMap.values()] : []), [repo]);

  const metrics = useMemo(() => {
    if (!repo) return [];
    const map = buildActorMetrics({
      persons: repo.persons,
      termsByPerson: repo.termsByPerson,
      decisions,
      promises: repo.promises,
      sourceMap: repo.sourceMap,
      complaints,
      currentYear: repo.currentYear,
    });
    return [...map.values()]
      .filter((m) => m.projectsTotal > 0 || m.promisesTotal > 0)
      .sort((a, b) => {
        switch (sort) {
          case "projects": return b.projectsTotal - a.projectsTotal;
          case "completed": return b.completed - a.completed;
          case "announced": return b.announcedUSD - a.announcedUSD;
          case "realized": return b.realizedUSD - a.realizedUSD;
          case "excess": return b.excessUSD - a.excessUSD;
          case "promises": return b.promisesTotal - a.promisesTotal;
        }
      });
  }, [repo, decisions, complaints, sort]);

  const rows = useMemo(
    () => (repo ? budgetRows(decisions, repo.countryMap, repo.sourceMap, repo.currentYear) : []),
    [repo, decisions],
  );
  const totals = useMemo(() => budgetTotals(rows), [rows]);

  const countryRows = useMemo(() => {
    if (!repo) return [];
    return repo.countries
      .map((c) => {
        const mine = rows.filter((r) => r.countryId === c.id);
        const tt = budgetTotals(mine);
        const prom = repo.promises.filter((p) => (p.countryId ?? repo.personMap.get(p.personId)?.countryId) === c.id).length;
        const complete = mine.filter((r) => r.status === "completed").length;
        return { country: c, ...tt, promises: prom, completedCount: complete };
      })
      .filter((x) => x.count > 0);
  }, [repo, rows]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  const sortLabel: Record<string, [string, string]> = {
    projects: ["Proje sayısı", "Project count"],
    completed: ["Tamamlanan proje", "Completed projects"],
    announced: ["Açıklanan bütçe", "Announced budget"],
    realized: ["Gerçekleşen harcama", "Realized spending"],
    excess: ["Belgeli aşırı maliyet", "Documented overrun"],
    promises: ["Vaat sayısı", "Promise count"],
  };

  const countryOptions = Array.from(new Set(decisions.map((d) => d.countryId))).sort();
  const filteredRows = countryFilter === "all" ? rows : rows.filter((r) => r.countryId === countryFilter);

  return (
    <div>
      <PageHeader
        title={tr ? "Veri tabloları" : "Data tables"}
        sub={tr
          ? "Aktörler, projeler ve ülkeler için nesnel sayımlar ve belgeli tutarlar. Platform siyasi kişilere öznel başarı/başarısızlık puanı vermez; sıralama yalnızca açıkça adlandırılmış bir sütuna göre yapılır."
          : "Objective counts and documented amounts for actors, projects and countries. The platform gives no subjective success/failure score; every sorting is by an explicitly named column."}
      />

      <div className="hero-stats rank-stats">
        <div><strong>{metrics.length}</strong><span>{tr ? "kaydı olan aktör" : "actors with records"}</span></div>
        <div><strong>{rows.length}</strong><span>{t("rank.projectsN")}</span></div>
        <div><strong>{formatCompactUSD(totals.excessUSD)}</strong><span>{tr ? "belgeli aşım toplamı" : "documented overrun total"}</span></div>
      </div>

      <div className="filter-row rank-tabs" role="tablist" aria-label={tr ? "Veri tabloları" : "Data tables"}>
        <button className={"chip-btn" + (tab === "actors" ? " active" : "")} onClick={() => setTab("actors")}>{tr ? "Aktörler" : "Actors"}</button>
        <button className={"chip-btn" + (tab === "projects" ? " active" : "")} onClick={() => setTab("projects")}>{tr ? "Projeler" : "Projects"}</button>
        <button className={"chip-btn" + (tab === "countries" ? " active" : "")} onClick={() => setTab("countries")}>{tr ? "Ülkeler" : "Countries"}</button>
      </div>

      {tab === "actors" && (
        <>
          <div className="filter-row rank-controls">
            <label className="muted small">
              {tr ? "Sıralama ölçütü" : "Sort by"}{" "}
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                {(Object.keys(sortLabel) as (keyof typeof sortLabel)[]).map((k) => (
                  <option key={k} value={k}>{tr ? sortLabel[k][0] : sortLabel[k][1]}</option>
                ))}
              </select>
            </label>
            <span className="muted small">{tr ? "Yalnızca belgeli kaydı olan aktörler listelenir." : "Only actors with documented records are listed."}</span>
          </div>
          <div className="table-wrap">
            <table className="data-table rank-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{tr ? "Aktör" : "Actor"}</th>
                  <th>{t("rank.projectsN")}</th>
                  <th>{tr ? "Tamam." : "Done"}</th>
                  <th>{tr ? "Sürüyor" : "Live"}</th>
                  <th>{tr ? "Gecikme" : "Delay"}</th>
                  <th>{tr ? "Açıklanan" : "Announced"}</th>
                  <th>{tr ? "Gerçekleşen" : "Realized"}</th>
                  <th>{tr ? "Aşım" : "Overrun"}</th>
                  <th>{tr ? "Vaat" : "Promises"}</th>
                  <th>{tr ? "Kapsam" : "Coverage"}</th>
                </tr>
              </thead>
              <tbody>
                {metrics.slice(0, 100).map((m, i) => {
                  const person = repo.personMap.get(m.personId);
                  if (!person) return null;
                  const country = repo.countryMap.get(person.countryId);
                  return (
                    <tr key={m.personId}>
                      <td className="rank-num">{i + 1}</td>
                      <td>
                        <Link className="rank-person" to={`/person/${person.id}`}>
                          <PersonAvatar person={person} className="sm" />
                          <span><strong>{person.name}</strong><span className="muted small"> {country ? `${country.flag} ${country.name}` : ""}</span></span>
                        </Link>
                      </td>
                      <td>{m.projectsTotal}</td>
                      <td>{m.completed}</td>
                      <td>{m.ongoing}</td>
                      <td>{m.delayed}</td>
                      <td>{m.announcedUSD ? formatCompactUSD(m.announcedUSD) : "—"}</td>
                      <td>{m.realizedUSD ? formatCompactUSD(m.realizedUSD) : "—"}</td>
                      <td>{m.excessUSD ? formatCompactUSD(m.excessUSD) : "—"}</td>
                      <td>{m.promisesTotal}</td>
                      <td>{formatPercent(m.gaps.ratio * 100, 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted small"><Link to="/actors">{tr ? "Filtreli tam aktör dizini" : "Full filtered actor directory"} →</Link></p>
        </>
      )}

      {tab === "projects" && (
        <>
          <div className="filter-row rank-controls">
            <label className="muted small">
              {t("rank.byCountry")}{" "}
              <select value={countryFilter} onChange={(e) => setCountryFilter(e.target.value)}>
                <option value="all">{t("rank.allCountries")}</option>
                {countryOptions.map((id) => <option key={id} value={id}>{repo.countryMap.get(id)?.name ?? id}</option>)}
              </select>
            </label>
          </div>
          <div className="table-wrap">
            <table className="data-table rank-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{tr ? "Proje" : "Project"}</th>
                  <th>{t("rank.status")}</th>
                  <th>{tr ? "İlk bütçe" : "Initial budget"}</th>
                  <th>{tr ? "Gerçekleşen" : "Realized"}</th>
                  <th>{tr ? "Aşım" : "Overrun"}</th>
                  <th>{tr ? "Doğrulama" : "Verification"}</th>
                </tr>
              </thead>
              <tbody>
                {[...filteredRows].sort((a, b) => (b.excessUSD ?? 0) - (a.excessUSD ?? 0) || b.year - a.year).map((r, i) => {
                  const c = repo.countryMap.get(r.countryId);
                  const d = repo.decisionMap.get(r.decisionId)!;
                  const ver = recordVerification(d, repo.sourceMap, repo.currentYear, { ongoing: d.status === "ongoing" });
                  return (
                    <tr key={r.decisionId}>
                      <td className="rank-num">{i + 1}</td>
                      <td>
                        <Link to={`/decision/${r.decisionId}`}><strong>{r.title}</strong></Link>{" "}
                        <span className="muted small">{c ? `${c.flag} ${c.name}` : ""} · {r.year}</span>
                      </td>
                      <td>{t("common.status." + r.status)}</td>
                      <td>{r.initialUSD ? formatCompactUSD(r.initialUSD) : "—"}</td>
                      <td>{r.realizedUSD ? formatCompactUSD(r.realizedUSD) : "—"}</td>
                      <td>{r.overrunPct != null ? formatPercent(r.overrunPct) : "—"}</td>
                      <td><span className={`badge ${VERIF_CLASS[ver.status]}`}><span className="dot" /> {verificationLabel(ver.status, lang)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "countries" && (
        <div className="table-wrap">
          <table className="data-table rank-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{t("rank.byCountry")}</th>
                <th>{t("rank.projectsN")}</th>
                <th>{tr ? "Tamamlanan" : "Completed"}</th>
                <th>{tr ? "Açıklanan" : "Announced"}</th>
                <th>{tr ? "Gerçekleşen" : "Realized"}</th>
                <th>{tr ? "Belgeli aşım" : "Documented overrun"}</th>
                <th>{tr ? "Vaat" : "Promises"}</th>
              </tr>
            </thead>
            <tbody>
              {[...countryRows].sort((a, b) => b.excessUSD - a.excessUSD || b.realizedUSD - a.realizedUSD).map((c, i) => (
                <tr key={c.country.id}>
                  <td className="rank-num">{i + 1}</td>
                  <td><Link to={`/country/${c.country.id}`}>{c.country.flag} <strong>{c.country.name}</strong></Link></td>
                  <td>{c.count}</td>
                  <td>{c.completedCount}</td>
                  <td>{c.announcedUSD ? formatCompactUSD(c.announcedUSD) : "—"}</td>
                  <td>{c.realizedUSD ? formatCompactUSD(c.realizedUSD) : "—"}</td>
                  <td>{c.excessUSD ? formatCompactUSD(c.excessUSD) : "—"}</td>
                  <td>{c.promises}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="card-block rank-method">
        <h2>{tr ? "Sıralama ve puanlama hakkında" : "About sorting and scoring"}</h2>
        <p>
          {tr
            ? "Bu platform siyasi aktörlere yapay zekâ ya da formülle öznel bir başarı, başarısızlık veya 'zarar' puanı vermez. Interaktif sıralama yalnızca açıkça adlandırılmış nesnel bir sütuna (proje sayısı, belgeli bütçe, belgeli aşım, vaat sayısı) göre yapılır. Proje sayısı, harcama tutarı veya şikâyet sayısı tek başına siyasi başarı ya da başarısızlık anlamına gelmez."
            : "This platform does not give political actors a subjective success, failure or 'harm' score. Interactive sorting uses only an explicitly named objective column (project count, documented budget, documented overrun, promise count). Project counts, spending totals or complaint counts alone do not imply political success or failure."}
        </p>
        <p className="muted small">
          {tr
            ? "Önceki sürümdeki otomatik 'kamu zararı puanı' kaldırıldı. Belgelediği rakamlar (bütçe aşımı, kayıtlı kayıp, tamamlanma oranı) hâlâ her proje ve aktör sayfasında ham veri olarak görünür."
            : "The earlier automatic 'public damage score' was removed. The figures behind it (overrun, recorded loss, completion rate) still appear as raw data on every project and actor page."}
        </p>
      </section>
    </div>
  );
}
