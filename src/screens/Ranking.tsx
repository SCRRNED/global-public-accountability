import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { PersonAvatar } from "@/components/Cards";
import { formatCompactUSD, formatPercent } from "@/lib/format";
import { roleCategory, ROLE_CATEGORY_LABELS, type RoleCategory } from "@/lib/actorStats";
import {
  rankCountries,
  rankPersons,
  rankProjects,
  displayScore,
  type PersonSort,
} from "@/lib/score";

type Tab = "persons" | "projects" | "countries";

function statusLabel(status: string, tr: boolean): string {
  const map: Record<string, [string, string]> = {
    completed: ["Tamamlandı", "Completed"],
    ongoing: ["Devam ediyor", "Ongoing"],
    stalled: ["Tıkandı / durdu", "Stalled"],
    cancelled: ["İptal edildi", "Cancelled"],
    abandoned: ["Yarım bırakıldı", "Abandoned"],
  };
  const v = map[status];
  return v ? (tr ? v[0] : v[1]) : status;
}

export function RankingScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [tab, setTab] = useState<Tab>("persons");
  const [sort, setSort] = useState<PersonSort>("total");
  const [countryFilter, setCountryFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [projBy, setProjBy] = useState<"points" | "excess">("points");

  const decisions = useMemo(() => (repo ? [...repo.decisionMap.values()] : []), [repo]);

  const persons = useMemo(() => (repo ? rankPersons(decisions, sort) : []), [repo, decisions, sort]);
  const projects = useMemo(() => rankProjects(decisions, projBy), [decisions, projBy]);
  const countriesRank = useMemo(() => rankCountries(decisions), [decisions]);

  const categoryByPerson = useMemo(() => {
    const m = new Map<string, Set<string>>();
    if (!repo) return m;
    for (const [pid, terms] of repo.termsByPerson) {
      m.set(pid, new Set(terms.map((t) => roleCategory(t.position))));
    }
    return m;
  }, [repo]);
  const categoryOptions = useMemo(() => {
    const present = new Set<string>();
    for (const p of persons) for (const c of categoryByPerson.get(p.personId) ?? []) present.add(c);
    return [...present].sort();
  }, [persons, categoryByPerson]);

  const filteredPersons = useMemo(() => {
    if (!repo) return [];
    const needle = q.trim().toLowerCase();
    return persons.filter((p) => {
      const person = repo.personMap.get(p.personId);
      if (!person) return false;
      if (countryFilter !== "all" && person.countryId !== countryFilter) return false;
      if (categoryFilter !== "all" && !(categoryByPerson.get(p.personId)?.has(categoryFilter))) return false;
      if (needle && !person.name.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [repo, persons, countryFilter, categoryFilter, categoryByPerson, q]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error) return <div className="state-box error">⚠ {error}</div>;
  if (!repo) return null;

  const maxPoints = Math.max(1, ...persons.map((p) => p.totalPoints));
  const totalExcess = persons.reduce((s, p) => s + p.excessUSD, 0);
  const countryOptions = Array.from(new Set(persons.map((p) => repo.personMap.get(p.personId)?.countryId).filter(Boolean) as string[])).sort();

  return (
    <div>
      <PageHeader back="/" title={t("rank.title")} />
      <p className="lead">{t("rank.sub")}</p>

      <div className="hero-stats rank-stats">
        <div><strong>{persons.length}</strong><span>{t("rank.ranked")}</span></div>
        <div><strong>{projects.length}</strong><span>{t("rank.projectsN")}</span></div>
        <div><strong>{formatCompactUSD(totalExcess)}</strong><span>{t("rank.totalExcess")}</span></div>
      </div>

      <div className="filter-row rank-tabs" role="tablist" aria-label={t("rank.title")}>
        <button className={"chip-btn" + (tab === "persons" ? " active" : "")} onClick={() => setTab("persons")}>{t("rank.persons")}</button>
        <button className={"chip-btn" + (tab === "projects" ? " active" : "")} onClick={() => setTab("projects")}>{t("rank.projects")}</button>
        <button className={"chip-btn" + (tab === "countries" ? " active" : "")} onClick={() => setTab("countries")}>{t("rank.countries")}</button>
      </div>

      {tab === "persons" && (
        <>
          <div className="filter-row rank-controls">
            <input
              type="search"
              className="rank-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("rank.searchPh")}
              aria-label={t("rank.searchPh")}
            />
            <label className="muted small">
              {t("rank.byCountry")}{" "}
              <select value={countryFilter} onChange={(e) => setCountryFilter(e.target.value)} aria-label={t("rank.byCountry")}>
                <option value="all">{t("rank.allCountries")}</option>
                {countryOptions.map((id) => (
                  <option key={id} value={id}>{repo.countryMap.get(id)?.name ?? id}</option>
                ))}
              </select>
            </label>
            <label className="muted small">
              {t("rank.category")}{" "}
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label={t("rank.category")}>
                <option value="all">{t("rank.allCategories")}</option>
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>{tr ? ROLE_CATEGORY_LABELS[c as RoleCategory][0] : ROLE_CATEGORY_LABELS[c as RoleCategory][1]}</option>
                ))}
              </select>
            </label>
            <label className="muted small">
              {tr ? "Sıralama" : "Sort"}{" "}
              <select value={sort} onChange={(e) => setSort(e.target.value as PersonSort)} aria-label={tr ? "Sıralama" : "Sort"}>
                <option value="total">{t("rank.sortTotal")}</option>
                <option value="average">{t("rank.sortAverage")}</option>
                <option value="excess">{t("rank.sortExcess")}</option>
              </select>
            </label>
          </div>

          <div className="table-wrap">
            <table className="data-table rank-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{tr ? "Siyasetçi" : "Politician"}</th>
                  <th>{t("rank.score")}</th>
                  <th>{t("rank.excess")}</th>
                  <th>{t("rank.loss")}</th>
                  <th>{t("rank.projectsN")}</th>
                  <th>{t("rank.worst")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredPersons.map((p, i) => {
                  const person = repo.personMap.get(p.personId);
                  if (!person) return null;
                  const country = repo.countryMap.get(person.countryId);
                  const score = displayScore(p.totalPoints);
                  const barW = Math.max(2, Math.round((p.totalPoints / maxPoints) * 100));
                  return (
                    <tr key={p.personId}>
                      <td className="rank-num">{i + 1}</td>
                      <td>
                        <Link className="rank-person" to={`/person/${person.id}`}>
                          <PersonAvatar person={person} className="sm" />
                          <span>
                            <strong>{person.name}</strong>
                            <span className="muted small"> {country ? `${country.flag} ${country.name}` : ""}</span>
                          </span>
                        </Link>
                      </td>
                      <td>
                        <span className={"score-badge" + (score < 0 ? " neg" : score > 0 ? " pos" : "")}>{score > 0 ? `+${score}` : score}</span>
                        <span className="score-bar" aria-hidden="true"><span style={{ width: `${barW}%` }} /></span>
                      </td>
                      <td>{p.excessUSD > 0 ? formatCompactUSD(p.excessUSD) : "—"}</td>
                      <td>{p.lossUSD > 0 ? formatCompactUSD(p.lossUSD) : "—"}</td>
                      <td>{p.decisionCount}</td>
                      <td>
                        {p.worst ? (
                          <Link to={`/decision/${p.worst.decisionId}`}>{p.worst.decision.title}</Link>
                        ) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredPersons.length === 0 && <p className="muted">{t("rank.noResults")}</p>}
        </>
      )}

      {tab === "projects" && (
        <>
          <div className="filter-row rank-controls">
            <label className="muted small">
              {tr ? "Sıralama" : "Sort"}{" "}
              <select value={projBy} onChange={(e) => setProjBy(e.target.value as "points" | "excess")} aria-label={tr ? "Sıralama" : "Sort"}>
                <option value="points">{t("rank.sortTotal")}</option>
                <option value="excess">{t("rank.sortExcess")}</option>
              </select>
            </label>
          </div>
          <div className="table-wrap">
            <table className="data-table rank-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{tr ? "Proje / Karar" : "Project / Decision"}</th>
                  <th>{t("rank.score")}</th>
                  <th>{t("rank.overrun")}</th>
                  <th>{t("rank.excess")}</th>
                  <th>{t("rank.loss")}</th>
                  <th>{t("rank.status")}</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((dmg, i) => {
                  const d = dmg.decision;
                  const country = repo.countryMap.get(d.countryId);
                  const score = displayScore(dmg.points);
                  return (
                    <tr key={dmg.decisionId}>
                      <td className="rank-num">{i + 1}</td>
                      <td>
                        <Link to={`/decision/${d.id}`}><strong>{d.title}</strong></Link>{" "}
                        <span className="muted small">{country ? `${country.flag} ${country.name}` : ""} · {d.year}</span>
                      </td>
                      <td><span className={"score-badge" + (score < 0 ? " neg" : score > 0 ? " pos" : "")}>{score > 0 ? `+${score}` : score}</span></td>
                      <td>{dmg.overrunPct != null ? formatPercent(dmg.overrunPct) : "—"}</td>
                      <td>{dmg.excessUSD != null && dmg.excessUSD > 0 ? formatCompactUSD(dmg.excessUSD) : "—"}</td>
                      <td>{dmg.lossUSD > 0 ? formatCompactUSD(dmg.lossUSD) : "—"}</td>
                      <td>{statusLabel(d.status, tr)}</td>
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
                <th>{t("rank.score")}</th>
                <th>{t("rank.excess")}</th>
                <th>{t("rank.loss")}</th>
                <th>{t("rank.projectsN")}</th>
              </tr>
            </thead>
            <tbody>
              {countriesRank.map((c, i) => {
                const country = repo.countryMap.get(c.countryId);
                const score = displayScore(c.totalPoints);
                return (
                  <tr key={c.countryId}>
                    <td className="rank-num">{i + 1}</td>
                    <td>{country && <Link to={`/country/${country.id}`}>{country.flag} <strong>{country.name}</strong></Link>}</td>
                    <td><span className={"score-badge" + (score < 0 ? " neg" : score > 0 ? " pos" : "")}>{score > 0 ? `+${score}` : score}</span></td>
                    <td>{c.excessUSD > 0 ? formatCompactUSD(c.excessUSD) : "—"}</td>
                    <td>{c.lossUSD > 0 ? formatCompactUSD(c.lossUSD) : "—"}</td>
                    <td>{c.decisionCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <section className="card-block rank-method">
        <h2>{t("rank.methodTitle")}</h2>
        <ul>
          <li><strong>{t("rank.methodOverrun")}</strong> {t("rank.methodOverrunBody")}</li>
          <li><strong>{t("rank.methodLoss")}</strong> {t("rank.methodLossBody")}</li>
          <li><strong>{t("rank.methodUnfinished")}</strong> {t("rank.methodUnfinishedBody")}</li>
        </ul>
        <p className="muted small">{t("rank.note")} {tr ? "Proje sayıları ve bütçe toplamları gibi nesnel faaliyet verileri her profil sayfasında ayrıca gösterilir; bu sayılar tek başına başarı veya başarısızlık anlamına gelmez." : "Objective activity data such as project counts and budget totals are also shown on each profile; these numbers alone do not imply success or failure."}</p>
      </section>
    </div>
  );
}
