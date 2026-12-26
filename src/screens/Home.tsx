import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { CountryCard, DecisionCard } from "@/components/Cards";
import { recordVerification } from "@/lib/verification";
import { WorldMap } from "@/components/WorldMap";
import { METHOD_LABELS } from "@/lib/calc";

export function HomeScreen() {
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<string>("all");

  const regions = useMemo(() => {
    if (!repo) return [];
    return Array.from(new Set(repo.countries.map((c) => c.region)));
  }, [repo]);

  const featured = useMemo(() => {
    if (!repo) return [];
    return [...repo.decisionMap.values()]
      .filter((d) => d.realizedCostUSD || d.initialBudgetUSD)
      .sort((a, b) => (b.realizedCostUSD ?? 0) - (a.realizedCostUSD ?? 0))
      .slice(0, 6);
  }, [repo]);

  const verificationOverview = useMemo(() => {
    if (!repo) return { official: 0, pending: 0, insufficient: 0 };
    let official = 0, pending = 0, insufficient = 0;
    for (const d of repo.decisionMap.values()) {
      const v = recordVerification(d, repo.sourceMap, repo.currentYear, {
        ongoing: d.status === "ongoing" || d.status === "started" || d.status === "tender",
      });
      if (v.status === "official-verified" || v.status === "multi-source") official++;
      else if (v.status === "insufficient" || v.status === "conflicting") insufficient++;
      else pending++;
    }
    return { official, pending, insufficient };
  }, [repo]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error) return <div className="state-box error">⚠ {error}</div>;
  if (!repo) return null;

  const filtered = repo.countries.filter((c) => region === "all" || c.region === region);
  const totalYears = repo.countries.reduce((a, c) => a + (repo.yearsByCountry.get(c.id)?.length ?? 0), 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) navigate("/search?q=" + encodeURIComponent(q.trim()));
  };

  return (
    <div>
      <section className="hero">
        <div className="hero-inner">
          <span className="eyebrow">OPEN DATA · AGPL-3.0 · NO ADS · NO TRACKING</span>
          <h1>{t("home.heroTitle")}</h1>
          <p className="hero-sub">{t("home.heroSub")}</p>
          <form className="hero-search" onSubmit={submit} role="search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("nav.search")} aria-label={t("nav.search")} type="search" />
            <button className="btn btn-primary" type="submit">{t("action.search")}</button>
          </form>
          <div className="hero-examples">
            <span className="muted small">{t("home.try")}</span>
            {["Türkiye 2010", "Arjantin 2001", "HS2", "Irak Savaşı", "Marmaray"].map((s) => (
              <button key={s} className="chip-btn" onClick={() => navigate("/search?q=" + encodeURIComponent(s))}>{s}</button>
            ))}
          </div>
          <div className="hero-stats">
            <div><strong>{repo.countries.length}</strong><span>{t("home.statCountries")}</span></div>
            <div><strong>{repo.decisionMap.size}</strong><span>{t("home.statDecisions")}</span></div>
            <div><strong>{totalYears}</strong><span>{t("home.statYears")}</span></div>
            <div><strong>{repo.sources.length}</strong><span>{t("home.statSources")}</span></div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>{t("home.exploreCountries")}</h2>
          <Link to="/countries" className="link-arrow">{t("action.view")} →</Link>
        </div>
        <WorldMap countries={repo.countries} />
        <div className="filter-row">
          <span className="muted small">{t("home.byRegion")}:</span>
          <button className={"chip-btn" + (region === "all" ? " active" : "")} onClick={() => setRegion("all")}>{t("home.allRegions")}</button>
          {regions.map((r) => (
            <button key={r} className={"chip-btn" + (region === r ? " active" : "")} onClick={() => setRegion(r)}>{r}</button>
          ))}
        </div>
        <div className="grid cards-grid">
          {filtered.map((c) => <CountryCard key={c.id} country={c} />)}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>{t("home.featured")}</h2>
          <Link to="/decisions" className="link-arrow">{t("action.view")} →</Link>
        </div>
        <div className="grid cards-grid">
          {featured.map((d) => <DecisionCard key={d.id} decision={d} />)}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>{t("home.modulesTitle")}</h2>
        </div>
        <div className="grid cards-grid">
          <Link className="module-card" to="/actors"><span className="module-icon">👥</span><strong>{t("nav.actors")}</strong><span className="muted small">{lang === "tr" ? "Bütün görevler tek dizinde" : "Every office in one directory"}</span></Link>
          <Link className="module-card" to="/budgets"><span className="module-icon">💰</span><strong>{t("nav.budgets")}</strong><span className="muted small">{lang === "tr" ? "Açıklanan ve gerçekleşen tutarlar" : "Announced vs realized amounts"}</span></Link>
          <Link className="module-card" to="/institutions"><span className="module-icon">🏛</span><strong>{t("nav.institutions")}</strong><span className="muted small">{lang === "tr" ? "Kurum bazında projeler" : "Projects by institution"}</span></Link>
          <Link className="module-card" to="/compare"><span className="module-icon">↔</span><strong>{t("nav.compare")}</strong><span className="muted small">{lang === "tr" ? "Dönemleri yan yana incele" : "Review terms side by side"}</span></Link>
          <Link className="module-card" to="/complaints"><span className="module-icon">⚠</span><strong>{t("nav.complaints")}</strong><span className="muted small">{lang === "tr" ? "Şikâyet oluştur ve takip et" : "File and track complaints"}</span></Link>
          <Link className="module-card" to="/promises"><span className="module-icon">📜</span><strong>{t("nav.promises")}</strong><span className="muted small">{lang === "tr" ? "Vaatlerin gerçekleşmesini izle" : "Track promise fulfillment"}</span></Link>
          <Link className="module-card" to="/ranking"><span className="module-icon">📉</span><strong>{t("nav.ranking")}</strong><span className="muted small">{lang === "tr" ? "Belgeli kamu zararı sıralaması" : "Documented public-damage ranking"}</span></Link>
          <Link className="module-card" to="/assistant"><span className="module-icon">🤖</span><strong>{t("nav.assistant")}</strong><span className="muted small">{lang === "tr" ? "Veriye dayalı cevaplar" : "Data-grounded answers"}</span></Link>
          <Link className="module-card" to="/decisions"><span className="module-icon">🏗</span><strong>{t("nav.decisions")}</strong><span className="muted small">{lang === "tr" ? "Tüm kamu projeleri" : "All public projects"}</span></Link>
          <Link className="module-card" to="/accountability"><span className="module-icon">✏</span><strong>{t("nav.accountability")}</strong><span className="muted small">{lang === "tr" ? "Düzeltme ve veri bildirimi" : "Corrections and data reports"}</span></Link>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>{lang === "tr" ? "Veri doğrulama durumu" : "Data verification status"}</h2>
          <Link to="/sources" className="link-arrow">{t("nav.sources")} →</Link>
        </div>
        <p className="muted">{lang === "tr"
          ? "Her proje kaydı, kaynaklarına göre sınıflandırılır. Doğrulanmamış kayıtlar kesin bilgi gibi sunulmaz."
          : "Every project record is classified by its sources. Unverified records are never presented as fact."}</p>
        <div className="kpi-grid">
          <div className="kpi"><div className="kpi-label">{lang === "tr" ? "Resmî / çok kaynaklı" : "Official / multi-source"}</div><div className="kpi-value">{verificationOverview.official}</div></div>
          <div className="kpi"><div className="kpi-label">{lang === "tr" ? "Doğrulama bekliyor / güncel değil" : "Pending / stale"}</div><div className="kpi-value">{verificationOverview.pending}</div></div>
          <div className="kpi"><div className="kpi-label">{lang === "tr" ? "Kaynak yetersiz" : "Insufficient source"}</div><div className="kpi-value">{verificationOverview.insufficient}</div></div>
        </div>
      </section>

      <section className="section">
        <h2>{t("home.howItWorks")}</h2>
        <div className="methods-grid wide">
          {Object.entries(METHOD_LABELS).map(([k, v]) => (
            <div key={k} className="method-item">
              <strong>{v.title}</strong>
              <span className="muted small">{v.desc}</span>
            </div>
          ))}
        </div>
        <p className="note-box">🛡 {t("home.methodsNote")}</p>
      </section>
    </div>
  );
}
