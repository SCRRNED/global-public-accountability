import { useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useI18n } from "@/i18n";
import { useTheme } from "@/theme";

export function Layout({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) {
      navigate("/search?q=" + encodeURIComponent(q.trim()));
      setMenuOpen(false);
    }
  };

  const linkCls = ({ isActive }: { isActive: boolean }) => "nav-link" + (isActive ? " active" : "");

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
            <span className="brand-mark" aria-hidden>◎</span>
            <span className="brand-text">
              <span className="brand-name">{t("app.name")}</span>
              <span className="brand-sub">{t("brand.sub")}</span>
            </span>
          </Link>

          <nav className={"main-nav" + (menuOpen ? " open" : "")} aria-label="Ana gezinme">
            <NavLink to="/" end className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.home")}</NavLink>
            <NavLink to="/countries" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.countries")}</NavLink>
            <NavLink to="/actors" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.actors")}</NavLink>
            <NavLink to="/decisions" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.decisions")}</NavLink>
            <NavLink to="/budgets" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.budgets")}</NavLink>
            <NavLink to="/institutions" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.institutions")}</NavLink>
            <NavLink to="/compare" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.compare")}</NavLink>
            <NavLink to="/ranking" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.ranking")}</NavLink>
            <NavLink to="/sources" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.sources")}</NavLink>
            <NavLink to="/accountability" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.accountability")}</NavLink>
            <NavLink to="/complaints" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.complaints")}</NavLink>
            <NavLink to="/promises" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.promises")}</NavLink>
            <NavLink to="/assistant" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.assistant")}</NavLink>
            <NavLink to="/about" className={linkCls} onClick={() => setMenuOpen(false)}>{t("nav.about")}</NavLink>
          </nav>

          <form className="top-search" onSubmit={submit} role="search">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("nav.search")}
              aria-label={t("nav.search")}
              type="search"
            />
            <button type="submit" className="btn btn-ghost btn-sm">{t("action.search")}</button>
          </form>

          <div className="top-actions">
            <button
              className="icon-btn lang-btn"
              onClick={() => setLang(lang === "en" ? "tr" : "en")}
              title={t("lang.label") + ": " + lang.toUpperCase()}
              aria-label={t("lang.label")}
            >
              {lang === "en" ? "TR" : "EN"}
            </button>
            <button className="icon-btn" onClick={toggle} title={t("theme.label")} aria-label={t("theme.label")}>
              {theme === "dark" ? "☀" : "☾"}
            </button>
            <button className="icon-btn menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menü" aria-expanded={menuOpen}>
              ☰
            </button>
          </div>
        </div>
      </header>

      <main className="page">{children}</main>

      <footer className="footer">
        <div className="footer-inner">
          <div>
            <strong>{t("app.name")}</strong>
            <p className="muted small">{t("footer.disclaimer")}</p>
            <p className="muted small">{t("footer.built")} · {t("footer.license")} · <a href="https://github.com/your-org/global-public-accountability" target="_blank" rel="noopener noreferrer">{t("footer.github")} ↗</a></p>
          </div>
          <div className="footer-links">
            <Link to="/about">{t("nav.about")}</Link>
            <Link to="/sources">{t("nav.sources")}</Link>
            <Link to="/accountability">{t("nav.accountability")}</Link>
            <a href="https://data.worldbank.org" target="_blank" rel="noopener noreferrer">Dünya Bankası ↗</a>
            <a href="https://www.imf.org/en/Data" target="_blank" rel="noopener noreferrer">IMF ↗</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function PageHeader({ title, sub, back }: { title: string; sub?: string; back?: string }) {
  const { t } = useI18n();
  return (
    <div className="page-head">
      {back && <Link to={back} className="back-link">← {t("action.back")}</Link>}
      <h1>{title}</h1>
      {sub && <p className="lede">{sub}</p>}
    </div>
  );
}
