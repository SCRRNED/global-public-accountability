import { useMemo, useState } from "react";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { CountryCard } from "@/components/Cards";
import { PageHeader } from "@/components/Layout";
import { WorldMap } from "@/components/WorldMap";

export function CountriesScreen() {
  const { repo, loading, error } = useRepo();
  const { t } = useI18n();
  const [region, setRegion] = useState("all");

  const regions = useMemo(() => (repo ? Array.from(new Set(repo.countries.map((c) => c.region))) : []), [repo]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  const list = repo.countries.filter((c) => region === "all" || c.region === region);

  return (
    <div>
      <PageHeader title={t("nav.countries")} sub={t("home.stats") + `: ${repo.countries.length} · ${t("home.statDecisions")}: ${repo.decisionMap.size}`} />
      <WorldMap countries={repo.countries} />
      <div className="filter-row">
        <button className={"chip-btn" + (region === "all" ? " active" : "")} onClick={() => setRegion("all")}>{t("home.allRegions")}</button>
        {regions.map((r) => (
          <button key={r} className={"chip-btn" + (region === r ? " active" : "")} onClick={() => setRegion(r)}>{r}</button>
        ))}
      </div>
      <div className="grid cards-grid">
        {list.map((c) => <CountryCard key={c.id} country={c} />)}
      </div>
    </div>
  );
}
