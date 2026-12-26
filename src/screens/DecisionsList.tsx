import { useMemo, useState } from "react";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { DecisionCard } from "@/components/Cards";
import { PageHeader } from "@/components/Layout";

export function DecisionsScreen() {
  const { repo, loading, error } = useRepo();
  const { t } = useI18n();
  const [countryId, setCountryId] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState<"year" | "amount">("year");

  const list = useMemo(() => {
    if (!repo) return [];
    let arr = [...repo.decisionMap.values()].filter(
      (d) => (countryId === "all" || d.countryId === countryId) && (status === "all" || d.status === status)
    );
    arr.sort(sort === "year" ? (a, b) => b.year - a.year : (a, b) => (b.realizedCostUSD ?? 0) - (a.realizedCostUSD ?? 0));
    return arr;
  }, [repo, countryId, status, sort]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  return (
    <div>
      <PageHeader title={t("nav.decisions")} sub={`${list.length} ${t("home.statDecisions").toLowerCase()}`} />
      <div className="filter-row wrap-gap">
        <select value={countryId} onChange={(e) => setCountryId(e.target.value)} aria-label="Ülke">
          <option value="all">🌍 Tüm ülkeler</option>
          {repo.countries.map((c) => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Durum">
          <option value="all">{t("decision.status")}: Tümü</option>
          {(["completed", "ongoing", "cancelled", "stalled"] as const).map((s) => (
            <option key={s} value={s}>{t("common.status." + s)}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as "year" | "amount")} aria-label="Sıralama">
          <option value="year">↓ Yıl</option>
          <option value="amount">↓ Tutar (USD)</option>
        </select>
      </div>
      <div className="grid cards-grid">
        {list.map((d) => <DecisionCard key={d.id} decision={d} />)}
      </div>
      {list.length === 0 && <div className="state-box">{t("search.noResults", { q: "" })}</div>}
    </div>
  );
}
