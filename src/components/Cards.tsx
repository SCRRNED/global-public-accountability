import { Link } from "react-router-dom";
import type { Country, Decision, Person } from "@/data/types";
import { useRepo } from "@/data/RepoContext";
import { useI18n } from "@/i18n";
import { formatCompactUSD, formatLocal } from "@/lib/format";
import { PartyChips } from "./PartyChip";

export function CountryCard({ country }: { country: Country }) {
  const { repo } = useRepo();
  const years = repo?.yearsByCountry.get(country.id)?.length ?? 0;
  const decisions = repo?.decisionByCountry.get(country.id)?.length ?? 0;
  return (
    <Link to={`/country/${country.id}`} className="card country-card">
      <div className="country-card-top">
        <span className="flag">{country.flag}</span>
        <span className="tag">{country.region}</span>
      </div>
      <h3>{country.name}</h3>
      <p className="muted small clamp2">{country.summary}</p>
      <div className="card-meta">
        <span>{country.governmentSystem}</span>
        <span className="muted">{country.currency.code} · {years} yrs · {decisions} cases</span>
      </div>
    </Link>
  );
}

/** Absolute (base-relative) URL of a person's portrait, if one was fetched. */
export function personPhotoSrc(person: Person, kind: "current" | "atStart" = "current"): string | undefined {
  const rec = kind === "atStart" ? person.images?.atStart : person.images?.current;
  return rec ? import.meta.env.BASE_URL + rec.src : undefined;
}

export function PersonAvatar({ person, className = "" }: { person: Person; className?: string }) {
  const src = personPhotoSrc(person);
  if (src) {
    return (
      <span className={`avatar photo-avatar ${className}`} aria-hidden>
        <img src={src} alt="" loading="lazy" />
      </span>
    );
  }
  return <span className={`avatar ${className}`} aria-hidden>{initials(person.name)}</span>;
}

export function PersonLine({ person, roleHint }: { person?: Person; roleHint?: string }) {
  if (!person) return <span className="muted">—</span>;
  return (
    <span className="person-line">
      <PersonAvatar person={person} className="xs" />
      <Link to={`/person/${person.id}`} className="person-link">{person.name}</Link>
      {roleHint && <span className="muted"> · {roleHint}</span>}
    </span>
  );
}

export function DecisionCard({ decision }: { decision: Decision }) {
  const { repo } = useRepo();
  const { t } = useI18n();
  const country = repo?.countryMap.get(decision.countryId);
  const pvLocal = decision.presentValue && decision.presentValue.originalAmount > 0 && decision.presentValue.originalCurrency !== "USD" && !decision.presentValue.isUSD;
  const amount = decision.realizedCostUSD || decision.initialBudgetUSD || (pvLocal ? null : decision.presentValue?.originalAmount);
  return (
    <Link to={`/decision/${decision.id}`} className="card decision-card">
      <div className="decision-card-top">
        <span className="tag">{country?.flag} {country?.name ?? decision.countryId}</span>
        <span className="tag ghost">{decision.year}</span>
        <span className={`badge badge-status-${decision.status}`}>{t("common.status." + decision.status)}</span>
      </div>
      <h3>{decision.title}</h3>
      <p className="muted small clamp2">{decision.purpose}</p>
      <div className="card-meta">
        {amount ? <span className="amount">{formatCompactUSD(amount)}{decision.presentValue?.originalCurrency === "USD" || !decision.presentValue ? " USD" : ""}</span>
          : pvLocal ? <span className="amount">{formatLocal(decision.presentValue!.originalAmount, decision.presentValue!.originalCurrency)}</span>
          : <span className="muted">—</span>}
        <span className="muted">{t("decision.institution")}: {decision.institution}</span>
      </div>
      <div className="method-row">
        {(decision.method || "").split(",").map((m) => m.trim()).filter(Boolean).map((m) => (
          <span key={m} className="method-chip" title={m}>{m}</span>
        ))}
      </div>
    </Link>
  );
}

export function PersonCard({ person }: { person: Person }) {
  const { repo } = useRepo();
  const terms = repo?.termsByPerson.get(person.id) ?? [];
  const country = repo?.countryMap.get(person.countryId);
  const partyIds = Array.from(new Set(terms.map((t) => t.partyId).filter(Boolean) as string[]));
  return (
    <Link to={`/person/${person.id}`} className="card person-card">
      <div className="avatar" aria-hidden>{initials(person.name)}</div>
      <div>
        <h3>{person.name}</h3>
        <p className="muted small">{country?.flag} {country?.name}</p>
        <p className="small">{terms.map((t) => t.position).filter((v, i, a) => a.indexOf(v) === i).join(" · ")}</p>
        <PartyChips ids={partyIds} />
      </div>
    </Link>
  );
}

export function initials(name: string) {
  const parts = name.replace(/[^A-Za-zÀ-ÿ ]/g, "").split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "");
}
