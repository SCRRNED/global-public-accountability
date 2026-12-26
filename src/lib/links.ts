/** Central place for outbound official-contact links and repo URL.
 *  Change GITHUB_REPO to your fork after publishing; issue forms use it. */
export const GITHUB_REPO = "https://github.com/your-org/global-public-accountability";

export interface CountryContact {
  label: string;
  url: string;
  note?: string;
}

/** Official citizen-contact / petition / ombudsman entry points per country.
 *  These are well-known public portals; verify before submitting sensitive data. */
export const OFFICIAL_CONTACTS: Record<string, CountryContact[]> = {
  TR: [
    { label: "CİMER — Presidency Communication Centre", url: "https://www.cimer.gov.tr" },
    { label: "TBMM — Grand National Assembly", url: "https://www.tbmm.gov.tr" },
    { label: "Sayıştay — Court of Accounts", url: "https://www.sayistay.gov.tr" },
  ],
  US: [
    { label: "USA.gov — Contact government", url: "https://www.usa.gov/contact" },
    { label: "White House — Contact", url: "https://www.whitehouse.gov/contact/" },
    { label: "Congress.gov — Find your representative", url: "https://www.congress.gov" },
  ],
  DE: [
    { label: "Bundesregierung — Contact", url: "https://www.bundesregierung.de/breg-en/service/contact" },
    { label: "Bundestag — Petitions committee", url: "https://www.bundestag.de/en" },
  ],
  AR: [
    { label: "Argentina.gob.ar — Contact", url: "https://www.argentina.gob.ar" },
  ],
  JP: [
    { label: "Japan Government — Cabinet Office", url: "https://www.japan.go.jp" },
  ],
  RU: [
    { label: "Government.ru — Contacts", url: "http://government.ru/en/" },
  ],
  GB: [
    { label: "GOV.UK — Contact government", url: "https://www.gov.uk/contact" },
    { label: "UK Parliament — Petitions", url: "https://petition.parliament.uk" },
  ],
  BR: [
    { label: "Gov.br — Contact", url: "https://www.gov.br/governodigital/en" },
  ],
};
