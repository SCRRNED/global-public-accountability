import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { PersonAvatar } from "@/components/Cards";
import { ROLE_CATEGORY_LABELS, roleCategory, type RoleCategory } from "@/lib/actorStats";
import { buildActorMetrics, sortMetrics, METRIC_SORT_LABEL, type MetricSortKey } from "@/lib/metrics";
import { loadComplaints, type Complaint } from "@/lib/complaints";
import { formatCompactUSD, formatPercent } from "@/lib/format";

const PAGE = 150;

const ROLE_ORDER: RoleCategory[] = [
  "head-state", "head-government", "deputy-head", "minister", "parliament",
  "mayor", "governor", "party-leader", "local-council", "other",
];

const PERIODS = [
  { id: "all", tr: "Tüm dönemler", en: "All periods" },
  { id: "active", tr: "Hâlâ görevde", en: "Still in office" },
  { id: "2020", tr: "2020 ve sonrası", en: "2020 and later" },
  { id: "2010", tr: "2010–2019", en: "2010–2019" },
  { id: "2000", tr: "2000–2009", en: "2000–2009" },
  { id: "older", tr: "2000 öncesi", en: "Before 2000" },
];

export function ActorsScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [role, setRole] = useState<string>(params.get("role") ?? "all");
  const [countryId, setCountryId] = useState<string>(params.get("country") ?? "all");
  const [period, setPeriod] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [sortKey, setSortKey] = useState<MetricSortKey>("projects");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [limit, setLimit] = useState(PAGE);
  const [complaints, setComplaints] = useState<Complaint[]>([]);

  useEffect(() => setComplaints(loadComplaints()), []);

  const roleByPerson = useMemo(() => {
    const m = new Map<string, Set<RoleCategory>>();
    if (!repo) return m;
    for (const [pid, terms] of repo.termsByPerson) {
      m.set(pid, new Set(terms.map((x) => roleCategory(x.position))));
    }
    return m;
  }, [repo]);

  const projectCategories = useMemo(
    () => (repo ? Array.from(new Set([...repo.decisionMap.values()].map((d) => d.category).filter(Boolean))) as string[] : []),
    [repo],
  );

  const countriesWithPersons = useMemo(() => {
    if (!repo) return [];
    const ids = new Set(repo.persons.map((p) => p.countryId));
    return [...ids].map((id) => repo.countryMap.get(id)).filter(Boolean).sort((a, b) => a!.name.localeCompare(b!.name));
  }, [repo]);

  const actorsByCategory = useMemo(() => {
    const m = new Map<string, Set<string>>();
    if (!repo) return m;
    for (const d of repo.decisionMap.values()) {
      if (!d.category) continue;
      const set = m.get(d.category) ?? new Set<string>();
      for (const a of d.actorIds) set.add(a);
      m.set(d.category, set);
    }
    return m;
  }, [repo]);

  const metrics = useMemo(() => {
    if (!repo) return new Map();
    return buildActorMetrics({
      persons: repo.persons,
      termsByPerson: repo.termsByPerson,
      decisions: [...repo.decisionMap.values()],
      promises: repo.promises,
      sourceMap: repo.sourceMap,
      complaints,
      currentYear: repo.currentYear,
    });
  }, [repo, complaints]);

  const filtered = useMemo(() => {
    if (!repo) return [];
    const needle = q.trim().toLowerCase();
    const now = repo.currentYear;
    return repo.persons
      .filter((p) => {
        if (needle && !p.name.toLowerCase().includes(needle)) return false;
        if (countryId !== "all" && p.countryId !== countryId) return false;
        const roles = roleByPerson.get(p.id) ?? new Set<RoleCategory>();
        if (role !== "all" && !roles.has(role as RoleCategory)) return false;
        const terms = repo.termsByPerson.get(p.id) ?? [];
        if (period !== "all") {
          if (period === "active") {
            if (!terms.some((x) => x.endYear == null)) return false;
          } else if (period === "2020") {
            if (!terms.some((x) => (x.endYear ?? now) >= 2020)) return false;
          } else if (period === "2010") {
            if (!terms.some((x) => x.startYear <= 2019 && (x.endYear ?? now) >= 2010)) return false;
          } else if (period === "2000") {
            if (!terms.some((x) => x.startYear <= 2009 && (x.endYear ?? now) >= 2000)) return false;
          } else if (period === "older") {
            if (!terms.some((x) => x.startYear < 2000)) return false;
          }
        }
        if (category !== "all" && !actorsByCategory.get(category)?.has(p.id)) return false;
        return true;
      })
      .map((p) => ({ person: p, metrics: metrics.get(p.id)! }))
      .filter((x) => x.metrics);
  }, [repo, q, countryId, role, period, category, roleByPerson, actorsByCategory, metrics]);

  const sorted = useMemo(
    () => sortMetrics(filtered.map((x) => ({ metrics: x.metrics, name: x.person.name })), sortKey, dir),
    [filtered, sortKey, dir],
  );
  const shown = sorted.slice(0, limit);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  const withProjects = filtered.filter((x) => x.metrics.projectsTotal > 0).length;

  return (
    <div>
      <PageHeader
        title={tr ? "Siyasi aktörler" : "Political actors"}
        sub={tr
          ? "Cumhurbaşkanından muhtara kadar bütün görevler tek dizinde. Profiller yalnızca belgeli kayıtları gösterir; platform hiçbir aktöre öznel başarı puanı vermez."
          : "Every office from head of state to local council in one directory. Profiles show documented records only; the platform assigns no subjective success score."}
      />

      <div className="hero-stats rank-stats">
        <div><strong>{filtered.length}</strong><span>{tr ? "aktör" : "actors"}</span></div>
        <div><strong>{withProjects}</strong><span>{tr ? "projesi kayıtlı" : "with recorded projects"}</span></div>
        <div><strong>{repo.promises.length}</strong><span>{tr ? "vaat kaydı" : "promise records"}</span></div>
      </div>

      <div className="filter-row rank-controls">
        <input
          type="search"
          className="rank-search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setLimit(PAGE); updateParam("q", e.target.value); }}
          placeholder={tr ? "İsme göre ara…" : "Search by name…"}
          aria-label={tr ? "İsim ara" : "Search name"}
        />
        <label className="muted small">
          {t("rank.category")}{" "}
          <select value={role} onChange={(e) => { setRole(e.target.value); setLimit(PAGE); updateParam("role", e.target.value); }}>
            <option value="all">{t("rank.allCategories")}</option>
            {ROLE_ORDER.map((r) => (
              <option key={r} value={r}>{tr ? ROLE_CATEGORY_LABELS[r][0] : ROLE_CATEGORY_LABELS[r][1]}</option>
            ))}
          </select>
        </label>
        <label className="muted small">
          {t("rank.byCountry")}{" "}
          <select value={countryId} onChange={(e) => { setCountryId(e.target.value); setLimit(PAGE); updateParam("country", e.target.value); }}>
            <option value="all">{t("rank.allCountries")}</option>
            {countriesWithPersons.map((c) => (
              <option key={c!.id} value={c!.id}>{c!.flag} {c!.name}</option>
            ))}
          </select>
        </label>
        <label className="muted small">
          {tr ? "Dönem" : "Period"}{" "}
          <select value={period} onChange={(e) => { setPeriod(e.target.value); setLimit(PAGE); }}>
            {PERIODS.map((p) => <option key={p.id} value={p.id}>{tr ? p.tr : p.en}</option>)}
          </select>
        </label>
        <label className="muted small">
          {tr ? "Proje kategorisi" : "Project category"}{" "}
          <select value={category} onChange={(e) => { setCategory(e.target.value); setLimit(PAGE); }}>
            <option value="all">{tr ? "Tümü" : "All"}</option>
            {projectCategories.map((c) => <option key={c} value={c}>{t("category." + c)}</option>)}
          </select>
        </label>
        <label className="muted small">
          {tr ? "Sırala" : "Sort"}{" "}
          <select value={sortKey} onChange={(e) => setSortKey(e.target.value as MetricSortKey)}>
            {(Object.keys(METRIC_SORT_LABEL) as MetricSortKey[]).map((k) => (
              <option key={k} value={k}>{tr ? METRIC_SORT_LABEL[k][0] : METRIC_SORT_LABEL[k][1]}</option>
            ))}
          </select>
        </label>
        <button className="chip-btn" onClick={() => setDir(dir === "asc" ? "desc" : "asc")} title={tr ? "Yönü çevir" : "Flip direction"}>
          {dir === "asc" ? "↑" : "↓"}
        </button>
      </div>

      <div className="table-wrap">
        <table className="data-table rank-table actors-table">
          <thead>
            <tr>
              <th>{tr ? "Aktör" : "Actor"}</th>
              <th>{t("rank.byCountry")}</th>
              <th>{tr ? "Görev / dönem" : "Office / period"}</th>
              <th>{t("rank.projectsN")}</th>
              <th>{tr ? "Tamam." : "Done"}</th>
              <th>{tr ? "Sürüyor" : "Live"}</th>
              <th>{tr ? "Gecikme" : "Delay"}</th>
              <th>{tr ? "Açıklanan (USD)" : "Announced (USD)"}</th>
              <th>{tr ? "Gerçekleşen (USD)" : "Realized (USD)"}</th>
              <th>{tr ? "Belgeli aşım" : "Overrun"}</th>
              <th>{tr ? "Vaat" : "Promises"}</th>
              <th>{tr ? "Başvuru" : "Complaints"}</th>
              <th>{tr ? "Veri kapsamı" : "Coverage"}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ metrics: m, name }) => {
              const person = repo.personMap.get(m.personId);
              if (!person) return null;
              const country = repo.countryMap.get(person.countryId);
              const terms = [...(repo.termsByPerson.get(person.id) ?? [])].sort((a, b) => b.startYear - a.startYear);
              const latest = terms[0];
              return (
                <tr key={m.personId}>
                  <td>
                    <Link className="rank-person" to={`/person/${person.id}`}>
                      <PersonAvatar person={person} className="sm" />
                      <strong>{name}</strong>
                    </Link>
                  </td>
                  <td>{country ? `${country.flag} ${country.name}` : "—"}</td>
                  <td>
                    {latest ? `${latest.position} · ${latest.startYear}–${latest.endYear ?? (tr ? "günümüz" : "now")}` : "—"}
                    {m.termCount > 1 && <span className="muted small"> (+{m.termCount - 1})</span>}
                  </td>
                  <td>{m.projectsTotal}</td>
                  <td>{m.completed}</td>
                  <td>{m.ongoing}</td>
                  <td>{m.delayed}</td>
                  <td>{m.announcedUSD ? formatCompactUSD(m.announcedUSD) : "—"}</td>
                  <td>{m.realizedUSD ? formatCompactUSD(m.realizedUSD) : "—"}</td>
                  <td>{m.excessUSD ? formatCompactUSD(m.excessUSD) : "—"}</td>
                  <td>{m.promisesTotal}</td>
                  <td>{m.complaintsTotal}</td>
                  <td>
                    <span title={`${m.gaps.present}/${m.gaps.items.length}`}>{formatPercent(m.gaps.ratio * 100, 0)}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 && <p className="muted">{tr ? "Bu filtrelere uyan aktör yok." : "No actor matches these filters."}</p>}
      {sorted.length > shown.length && (
        <p style={{ marginTop: 12 }}>
          <button className="chip-btn" onClick={() => setLimit(limit + PAGE)}>
            {tr ? `Daha fazla göster (${sorted.length - shown.length})` : `Show more (${sorted.length - shown.length})`}
          </button>
        </p>
      )}

      <p className="note-box">
        ℹ {tr
          ? "Tablodaki sütunlar yalnızca sayım ve belgeli tutarları gösterir. Proje sayısı, açıklanan bütçe veya başvuru sayısı tek başına başarı ya da başarısızlık anlamına gelmez. Veri kapsamı, profilde kayıtlı alanların oranıdır."
          : "Columns show counts and documented sums only. Project counts, announced budgets or complaint counts alone do not imply success or failure. Coverage is the share of profile fields that have a recorded value."}
      </p>
    </div>
  );
}
