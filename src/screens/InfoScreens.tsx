import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { PageHeader } from "@/components/Layout";
import { ShareButtons, githubIssueUrl } from "@/components/ShareButtons";
import { METHOD_LABELS } from "@/lib/calc";
import { OFFICIAL_CONTACTS } from "@/lib/links";

// ---------------------------------------------------------------------------
// Accountability — backend-free by design: forms compose a pre-filled GitHub
// issue / e-mail. Nothing is auto-published; maintainers review first.
// ---------------------------------------------------------------------------
export function AccountabilityScreen() {
  const { repo } = useRepo();
  const [searchParams] = useSearchParams();
  const { t, lang } = useI18n();
  const [subject, setSubject] = useState(searchParams.get("subject") ?? "");
  const [details, setDetails] = useState("");
  const [kind, setKind] = useState<"error" | "document" | "research">("error");
  const [countryId, setCountryId] = useState<string>("TR");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const label = kind === "error" ? "Veri hatası" : kind === "document" ? "Belge önerisi" : "Araştırma isteği";
    const url = githubIssueUrl(label, subject || "(no subject)", `Country: ${countryId}\n\n${details}`);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const contacts = OFFICIAL_CONTACTS[countryId] ?? [];

  return (
    <div>
      <PageHeader title={t("accountability.title")} sub={t("accountability.intro")} />

      <div className="grid two-col">
        <section className="card-block">
          <h2>{t("accountability.report")} / {t("accountability.suggest")} / {t("accountability.research")}</h2>
          <p className="muted small">
            {lang === "tr"
              ? "Form, GitHub'da ön-doldurulmuş bir konu açar. Hiçbir şey otomatik yayımlanmaz; önce inceleme yapılır. Hesap veya kişisel veri gerekmez."
              : "The form opens a pre-filled GitHub issue. Nothing is auto-published; a maintainer reviews it first. No account or personal data required."}
          </p>
          <form onSubmit={submit} className="stack-form">
            <div className="segmented" role="tablist" aria-label="Tür">
              {([["error", t("accountability.report")], ["document", t("accountability.suggest")], ["research", t("accountability.research")]] as const).map(([v, label]) => (
                <button key={v} type="button" className={"seg-btn" + (kind === v ? " active" : "")} onClick={() => setKind(v)}>{label}</button>
              ))}
            </div>
            <label>
              {lang === "tr" ? "Ülke" : "Country"}
              <select value={countryId} onChange={(e) => setCountryId(e.target.value)}>
                {(repo?.countries ?? []).map((c) => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
              </select>
            </label>
            <label>
              {lang === "tr" ? "Konu" : "Subject"}
              <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={lang === "tr" ? "Örn. Türkiye 2010 harcama verisi hatası" : "e.g. Türkiye 2010 spending figure"} />
            </label>
            <label>
              {lang === "tr" ? "Ayrıntılar (kaynak bağlantısı ekleyin)" : "Details (add a source link)"}
              <textarea required rows={5} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={lang === "tr" ? "Ne yanlış / hangi belge öneriliyor? URL paylaşın." : "What is wrong / which document do you suggest? Share a URL."} />
            </label>
            <button className="btn btn-primary" type="submit">{t("action.report")} ↗ GitHub</button>
          </form>
        </section>

        <div className="stack-col">
          <section className="card-block">
            <h2>{t("accountability.contacts")}</h2>
            <label className="small-label">
              {lang === "tr" ? "Ülke seçin" : "Select country"}
              <select value={countryId} onChange={(e) => setCountryId(e.target.value)}>
                {(repo?.countries ?? []).map((c) => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
              </select>
            </label>
            <ul className="plain-list">
              {contacts.map((c) => <li key={c.url}><a href={c.url} target="_blank" rel="noopener noreferrer">{c.label} ↗</a></li>)}
            </ul>
            <p className="muted small">{t("accountability.contactNote")}</p>
          </section>

          <section className="card-block">
            <h2>{t("accountability.share")}</h2>
            <p className="muted small">{lang === "tr" ? "Bu sayfayı veya bir karar sayfasını paylaşın; bağlantı kaynakları da içerir." : "Share this page or any decision page; links carry the sources with them."}</p>
            <ShareButtons title={"Global Public Accountability — " + t("accountability.title")} />
            <p className="muted small" style={{ marginTop: 10 }}>
              {lang === "tr" ? "Popüler kararlar:" : "Popular cases:"}{" "}
              <Link to="/decision/tr-marmaray">Marmaray</Link> · <Link to="/decision/us-iraq-war">Irak Savaşı</Link> · <Link to="/decision/gb-hs2">HS2</Link> · <Link to="/decision/ar-2001-default">Arjantin 2001</Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// About
// ---------------------------------------------------------------------------
export function AboutScreen() {
  const { repo } = useRepo();
  const { t } = useI18n();
  return (
    <div>
      <PageHeader title={t("about.title")} sub={t("app.tagline")} />
      <section className="card-block">
        <h2>{t("about.mission")}</h2>
        <p>{t("home.heroSub")}</p>
        <div className="kpi-grid">
          <div className="kpi"><div className="kpi-label">{t("home.statCountries")}</div><div className="kpi-value">{repo?.countries.length ?? "—"}</div></div>
          <div className="kpi"><div className="kpi-label">{t("home.statDecisions")}</div><div className="kpi-value">{repo?.decisionMap.size ?? "—"}</div></div>
          <div className="kpi"><div className="kpi-label">{t("home.statSources")}</div><div className="kpi-value">{repo?.sources.length ?? "—"}</div></div>
        </div>
      </section>
      <section className="card-block">
        <h2>{t("about.openSource")}</h2>
        <p>{t("about.license")}</p>
        <p className="muted small">
          React + TypeScript + Vite ile tamamen statik (backend yok). GitHub Pages / Netlify / Cloudflare Pages / Vercel üzerinde ücretsiz barındırabilirsiniz.
          Android sürümü, aynı web uygulamasının ücretsiz bir WebView kabuğuna sarılmış hâlidir (bkz. <code>android/</code>). Veriler: <code>public/data/dataset.json</code>; <code>npm run data:build</code> ile yeniden üretilir.
        </p>
      </section>
      <section className="card-block">
        <h2>{t("about.dataHonesty")}</h2>
        <p>{t("about.dataHonestyText")}</p>
      </section>
      <section className="card-block">
        <h2>{t("about.methods")}</h2>
        <div className="methods-grid wide">
          {Object.entries(METHOD_LABELS).map(([k, v]) => (
            <div key={k} className="method-item"><strong>{v.title}</strong><span className="muted small">{v.desc}</span></div>
          ))}
        </div>
      </section>
      <section className="card-block">
        <h2>{t("about.contrib")}</h2>
        <p>{t("about.contribText")}</p>
        <p className="muted small">Seed dataset note: figures are approximate annual values from the cited sources; category splits that could not be verified are marked “estimated”. Verify against the source before reuse.</p>
        <Link to="/sources" className="btn btn-ghost btn-sm">{t("nav.sources")}</Link>
      </section>
    </div>
  );
}
