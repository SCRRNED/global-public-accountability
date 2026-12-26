import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { availableYears, officeHoldersForYear, yearRecord } from "@/data/repo";
import { formatCompactUSD, formatLocal, formatNumber, formatPercent } from "@/lib/format";
import { BarChart, LineChart } from "@/components/charts";
import { DecisionCard, PersonAvatar, PersonCard, PersonLine } from "@/components/Cards";
import { PartyChips } from "@/components/PartyChip";
import { QualityBadge } from "@/components/QualityBadge";
import { SourceList } from "@/components/SourceList";
import { PageHeader } from "@/components/Layout";
import { OFFICIAL_CONTACTS } from "@/lib/links";

const SPENDING_COLORS: Record<string, string> = {
  "tax-revenue": "#4da3ff", debt: "#b15cff", interest: "#ff5c7a", defense: "#ffa94d",
  education: "#3ddc97", health: "#ff8fab", transport: "#ffd166", infrastructure: "#6ee7e0",
  energy: "#f9c74f", social: "#90be6d", personnel: "#577590", procurement: "#f9844a",
  "state-entities": "#43aa8b", other: "#8d99ae",
};

export function CountryDetailScreen() {
  const { id, year: yearParam } = useParams<{ id: string; year?: string }>();
  const { repo, loading, error } = useRepo();
  const { t, lang } = useI18n();

  const countryId = (id ?? "").toUpperCase();
  const country = repo?.countryMap.get(countryId);

  const years = useMemo(() => (repo && country ? availableYears(repo, country.id) : []), [repo, country]);
  const selectedYear = useMemo(() => {
    const p = yearParam ? Number(yearParam) : NaN;
    if (!isNaN(p)) return p;
    return years.length ? years[years.length - 1] : repo?.currentYear ?? 2026;
  }, [yearParam, years, repo]);

  if (loading) return <div className="state-box">{t("loading")}</div>;
  if (error) return <div className="state-box error">⚠ {error}</div>;
  if (!repo || !country) {
    return (
      <div>
        <PageHeader title={t("country.notFound")} back="/" />
        <p className="muted">“{id}” is not in the dataset yet. <Link to="/countries">Browse countries →</Link></p>
      </div>
    );
  }

  const rec = yearRecord(repo, country.id, selectedYear);
  const holders = officeHoldersForYear(repo, country.id, selectedYear);
  const terms = [...(repo.termsByCountry.get(country.id) ?? [])].sort((a, b) => a.startYear - b.startYear);
  const decisions = [...(repo.decisionByCountry.get(country.id) ?? [])].sort((a, b) => b.year - a.year);
  const persons = Array.from(new Set(terms.map((x) => x.personId))).map((pid) => repo.personMap.get(pid)).filter(Boolean);
  const contacts = OFFICIAL_CONTACTS[country.id] ?? [];

  const econ = rec?.economic;
  const gdpPoints = (repo.yearsByCountry.get(country.id) ?? []).filter((y) => y.economic.gdpNominalUSD).map((y) => ({ x: y.year, y: y.economic.gdpNominalUSD! }));
  const inflPoints = (repo.yearsByCountry.get(country.id) ?? []).filter((y) => y.economic.inflationPct != null).map((y) => ({ x: y.year, y: y.economic.inflationPct! }));
  const debtPoints = (repo.yearsByCountry.get(country.id) ?? []).filter((y) => y.economic.publicDebtPctGDP != null).map((y) => ({ x: y.year, y: y.economic.publicDebtPctGDP! }));

  const spendData = (rec?.spending ?? [])
    .map((s) => ({ label: s.label, value: s.amountUSD ?? s.amountLocal ?? 0, quality: s.quality }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);

  const minTermYear = terms.length ? Math.min(...terms.map((x) => x.startYear)) : selectedYear;
  const maxTermYear = Math.max(selectedYear, ...terms.map((x) => x.endYear ?? repo.currentYear), repo.currentYear);

  return (
    <div>
      <PageHeader back="/countries" title={`${country.flag} ${country.name}`} />
      <p className="lede">{country.summary}</p>

      <div className="meta-strip">
        <span><strong>{t("country.system")}:</strong> {country.governmentSystem}</span>
        <span><strong>{t("country.currency")}:</strong> {country.currency.name} ({country.currency.code})</span>
        <span><strong>{t("country.region")}:</strong> {country.region}</span>
        {country.wikipedia && <a href={country.wikipedia} target="_blank" rel="noopener noreferrer">Wikipedia ↗</a>}
      </div>

      {/* Year selector */}
      <section className="card-block">
        <div className="flex-between wrap-gap">
          <h2 style={{ margin: 0 }}>{t("country.selectYear")}: <span className="accent">{selectedYear}</span></h2>
          <Link to="/accountability" className="btn btn-ghost btn-sm">{t("accountability.report")}</Link>
        </div>
        <div className="year-chips">
          {years.map((y) => (
            <Link key={y} to={`/country/${country.id}/${y}`} className={"chip-btn" + (y === selectedYear ? " active" : "")}>{y}</Link>
          ))}
          {years.length === 0 && <span className="muted">—</span>}
        </div>
        {!rec && (
          <p className="note-box warn">⚠ {t("country.yearNotFound")} <QualityBadge quality="missing" /></p>
        )}
      </section>

      {/* Leaders */}
      <section className="card-block">
        <h2>{t("year.leaders")} · {selectedYear}</h2>
        <div className="leaders-grid">
          <LeaderBox label={lang === "tr" ? "Devlet Başkanı" : "Head of state"} person={holders.headOfState} />
          <LeaderBox label={lang === "tr" ? "Hükümet Başkanı" : "Head of government"} person={holders.headOfGovernment} />
          <div className="leader-box">
            <div className="muted small">{t("country.government")}</div>
            <div className="party-line"><PartyChips ids={holders.rulingParties} /></div>
            <div className="muted small">{rec?.governmentLabel ?? rec?.governmentSystem ?? country.governmentSystem}</div>
          </div>
        </div>
        {holders.headOfState && holders.headOfState.id === holders.headOfGovernment?.id && (
          <p className="muted small">({lang === "tr" ? "Aynı kişi iki görevi de yürütüyor." : "Same person holds both offices in this system/period."})</p>
        )}
      </section>

      {/* Economy */}
      <section className="card-block">
        <h2>{t("country.economy")} · {selectedYear} {econ && <QualityBadge quality={econ.quality} />}</h2>
        {econ ? (
          <>
            <div className="kpi-grid">
              <Kpi label={lang === "tr" ? "GSYİH" : "GDP"} value={econ.gdpNominalUSD ? formatCompactUSD(econ.gdpNominalUSD) : "—"} />
              <Kpi label={lang === "tr" ? "Kişi başı GSYİH" : "GDP per capita"} value={econ.gdpPerCapitaUSD ? formatCompactUSD(econ.gdpPerCapitaUSD) : "—"} />
              <Kpi label={lang === "tr" ? "Büyüme" : "Growth"} value={formatPercent(econ.gdpGrowthPct)} />
              <Kpi label={t("chart.inflation")} value={formatPercent(econ.inflationPct)} />
              <Kpi label={t("chart.debt")} value={formatPercent(econ.publicDebtPctGDP)} />
              <Kpi label={lang === "tr" ? "İşsizlik" : "Unemployment"} value={formatPercent(econ.unemploymentPct)} />
              <Kpi label={econ.govRevenuePctGDP != null ? (lang === "tr" ? "Gelir/GSYİH" : "Revenue/GDP") : (lang === "tr" ? "Vergi geliri/GSYİH" : "Tax revenue/GDP")} value={formatPercent(econ.govRevenuePctGDP ?? econ.taxRevenuePctGDP)} />
              <Kpi label={lang === "tr" ? "Harcama/GSYİH" : "Expenditure/GDP"} value={formatPercent(econ.govExpenditurePctGDP)} />
            </div>
            <div className="charts-row">
              {gdpPoints.length > 1 && (
                <div className="chart-box">
                  <h4>{t("chart.gdp")}</h4>
                  <LineChart points={gdpPoints} format={(n) => formatCompactUSD(n)} />
                </div>
              )}
              {inflPoints.length > 1 && (
                <div className="chart-box">
                  <h4>{t("chart.inflation")} (%)</h4>
                  <LineChart points={inflPoints} format={(n) => formatPercent(n)} color="#ff5c7a" />
                </div>
              )}
              {debtPoints.length > 1 && (
                <div className="chart-box">
                  <h4>{t("chart.debt")} (%)</h4>
                  <LineChart points={debtPoints} format={(n) => formatPercent(n)} color="#b15cff" />
                </div>
              )}
            </div>
            {econ.sourceId && <SourceList ids={[econ.sourceId]} />}
          </>
        ) : (
          <p className="muted">{lang === "tr" ? "Bu yıl için ekonomik kayıt yok." : "No economic record for this year."} <QualityBadge quality="missing" /></p>
        )}
      </section>

      {/* Spending */}
      <section className="card-block">
        <h2>{t("country.spending")} · {selectedYear}</h2>
        {rec && spendData.length > 0 ? (
          <>
            <BarChart
              data={spendData.map((s) => ({ label: s.label, value: s.value, color: SPENDING_COLORS[(rec.spending.find((x) => x.label === s.label)?.category ?? "other")] }))}
              format={(n) => formatCompactUSD(n)}
            />
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>{lang === "tr" ? "Kategori" : "Category"}</th><th>{lang === "tr" ? "Tutar (yerel)" : "Amount (local)"}</th><th>{lang === "tr" ? "Kalite" : "Quality"}</th><th>{lang === "tr" ? "Kaynak" : "Source"}</th></tr></thead>
                <tbody>
                  {rec.spending.map((s, i) => {
                    const src = s.sourceId ? repo.sourceMap.get(s.sourceId) : undefined;
                    return (
                      <tr key={i}>
                        <td><span className="swatch" style={{ background: SPENDING_COLORS[s.category] }} /> {s.label}{s.note && <span className="muted small"> — {s.note}</span>}</td>
                        <td>{s.amountLocal ? formatLocal(s.amountLocal, country.currency.code) : s.amountUSD ? formatCompactUSD(s.amountUSD) : "—"}</td>
                        <td><QualityBadge quality={s.quality} /></td>
                        <td>{src ? <a href={src.url} target="_blank" rel="noopener noreferrer">{src.publisher} ↗</a> : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="muted">{lang === "tr" ? "Bu yıl için harcama dökümü yok." : "No spending breakdown for this year."} <QualityBadge quality="missing" /></p>
        )}
      </section>

      {/* Highlights */}
      {rec?.highlights && rec.highlights.length > 0 && (
        <section className="card-block">
          <h2>{t("year.highlights")}</h2>
          <ul className="plain-list">{rec.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
        </section>
      )}

      {/* Timeline of terms */}
      <section className="card-block">
        <h2>{lang === "tr" ? "Liderlik zaman çizelgesi" : "Leadership timeline"}</h2>
        <div className="timeline">
          {terms.map((term) => {
            const p = repo.personMap.get(term.personId);
            const start = term.startYear;
            const end = term.endYear ?? repo.currentYear;
            const left = ((start - minTermYear) / Math.max(1, maxTermYear - minTermYear)) * 100;
            const width = Math.max(4, ((end - start) / Math.max(1, maxTermYear - minTermYear)) * 100);
            const active = start <= selectedYear && selectedYear <= end;
            return (
              <div key={term.id} className={"timeline-row" + (active ? " active-row" : "")}>
                <div className="timeline-label">
                  <PersonLine person={p} /> <span className="muted small">· {term.position}</span>
                </div>
                <div className="timeline-track">
                  <div className="timeline-bar" style={{ left: left + "%", width: width + "%" }} title={`${term.position} ${start}–${term.endYear ?? "present"}`}>
                    <span>{start}–{term.endYear ?? (lang === "tr" ? "günümüz" : "now")}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="timeline-axis"><span>{minTermYear}</span><span>{maxTermYear}</span></div>
      </section>

      {/* People */}
      {persons.length > 0 && (
        <section>
          <h2>{t("country.leaders")}</h2>
          <div className="grid cards-grid">{persons.map((p) => p && <PersonCard key={p.id} person={p} />)}</div>
        </section>
      )}

      {/* Decisions */}
      <section>
        <div className="section-head">
          <h2>{t("country.decisions")} ({decisions.length})</h2>
        </div>
        {decisions.length ? (
          <div className="grid cards-grid">{decisions.map((d) => <DecisionCard key={d.id} decision={d} />)}</div>
        ) : (
          <p className="muted">—</p>
        )}
      </section>

      {/* Contacts */}
      {contacts.length > 0 && (
        <section className="card-block">
          <h2>{t("accountability.contacts")}</h2>
          <ul className="plain-list">
            {contacts.map((c) => (
              <li key={c.url}><a href={c.url} target="_blank" rel="noopener noreferrer">{c.label} ↗</a></li>
            ))}
          </ul>
          <p className="muted small">{t("accountability.contactNote")}</p>
        </section>
      )}
    </div>
  );
}

function LeaderBox({ label, person }: { label: string; person?: import("@/data/types").Person }) {
  return (
    <div className="leader-box">
      <div className="muted small">{label}</div>
      {person ? (
        <div className="leader-flex">
          <PersonAvatar person={person} />
          <Link to={`/person/${person.id}`} className="leader-name">{person.name}</Link>
        </div>
      ) : (
        <span className="muted">—</span>
      )}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value ?? "—"}</div>
    </div>
  );
}

export { formatNumber };
