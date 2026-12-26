import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { DecisionCard } from "@/components/Cards";
import { PageHeader } from "@/components/Layout";
import { recordVerification } from "@/lib/verification";
import type { VerificationStatus } from "@/data/types";

const STATUSES = [
  "completed", "ongoing", "delayed", "stalled", "cancelled",
  "planned", "announced", "tender", "started", "suspended", "unverified",
] as const;

const VERIF_FILTERS: { id: "all" | VerificationStatus; tr: string; en: string }[] = [
  { id: "all", tr: "Tüm doğrulanmışlık", en: "Any verification" },
  { id: "official-verified", tr: "Resmî kaynakla", en: "Official source" },
  { id: "multi-source", tr: "Çok kaynaklı", en: "Multiple sources" },
  { id: "pending", tr: "Doğrulama bekliyor", en: "Pending" },
  { id: "stale", tr: "Güncelliği kontrol edilmeli", en: "Stale" },
  { id: "insufficient", tr: "Kaynak yetersiz", en: "Insufficient" },
];

export function DecisionsScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const tr = lang === "tr";
  const [params] = useSearchParams();
  const [countryId, setCountryId] = useState("all");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [verif, setVerif] = useState<"all" | VerificationStatus>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"year" | "amount" | "overrun">("year");
  const city = params.get("city") ?? "";

  const categories = useMemo(
    () => (repo ? (Array.from(new Set([...repo.decisionMap.values()].map((d) => d.category).filter(Boolean))) as string[]).sort() : []),
    [repo],
  );

  const list = useMemo(() => {
    if (!repo) return [];
    const needle = q.trim().toLowerCase();
    let arr = [...repo.decisionMap.values()].filter((d) => {
      if (countryId !== "all" && d.countryId !== countryId) return false;
      if (status !== "all" && d.status !== status) return false;
      if (category !== "all" && d.category !== category) return false;
      if (city && d.city !== city) return false;
      if (needle && !(d.title + " " + d.purpose + " " + d.institution + " " + (d.city ?? "") + " " + (d.contractor ?? "")).toLowerCase().includes(needle)) return false;
      if (verif !== "all") {
        const v = recordVerification(d, repo.sourceMap, repo.currentYear, { ongoing: d.status === "ongoing" || d.status === "started" });
        if (v.status !== verif) return false;
      }
      return true;
    });
    arr = arr.sort((a, b) => {
      if (sort === "year") return b.year - a.year;
      if (sort === "amount") return (b.realizedCostUSD ?? b.initialBudgetUSD ?? 0) - (a.realizedCostUSD ?? a.initialBudgetUSD ?? 0);
      const oa = a.initialBudgetUSD && a.realizedCostUSD ? (a.realizedCostUSD - a.initialBudgetUSD) / a.initialBudgetUSD : -Infinity;
      const ob = b.initialBudgetUSD && b.realizedCostUSD ? (b.realizedCostUSD - b.initialBudgetUSD) / b.initialBudgetUSD : -Infinity;
      return ob - oa;
    });
    return arr;
  }, [repo, countryId, status, category, city, q, sort, verif]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error || !repo) return <div className="state-box error">⚠ {error}</div>;

  return (
    <div>
      <PageHeader
        title={tr ? "Kamu projeleri" : "Public projects"}
        sub={`${list.length} ${tr ? "kayıt" : "records"}${city ? ` · ${city}` : ""}`}
      />
      <div className="filter-row wrap-gap">
        <select value={countryId} onChange={(e) => setCountryId(e.target.value)} aria-label={t("rank.byCountry")}>
          <option value="all">🌍 {t("rank.allCountries")}</option>
          {repo.countries.map((c) => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("rank.status")}>
          <option value="all">{t("decision.status")}: {tr ? "Tümü" : "All"}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t("common.status." + s)}</option>)}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t("decision.category")}>
          <option value="all">{tr ? "Tüm kategoriler" : "All categories"}</option>
          {categories.map((c) => <option key={c} value={c}>{t("category." + c)}</option>)}
        </select>
        <select value={verif} onChange={(e) => setVerif(e.target.value as typeof verif)} aria-label={tr ? "Doğrulama" : "Verification"}>
          {VERIF_FILTERS.map((v) => <option key={v.id} value={v.id}>{tr ? v.tr : v.en}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label={tr ? "Sıralama" : "Sort"}>
          <option value="year">↓ {tr ? "Yıl" : "Year"}</option>
          <option value="amount">↓ {tr ? "Tutar (USD)" : "Amount (USD)"}</option>
          <option value="overrun">↓ {tr ? "Aşım oranı" : "Overrun rate"}</option>
        </select>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? "Proje, kurum, şehir, yüklenici…" : "Project, institution, city, contractor…"} aria-label={tr ? "Ara" : "Search"} />
      </div>
      <div className="grid cards-grid">
        {list.map((d) => <DecisionCard key={d.id} decision={d} />)}
      </div>
      {list.length === 0 && <div className="state-box">{t("search.noResults", { q: "" })}</div>}
    </div>
  );
}
