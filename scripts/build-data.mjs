// ============================================================================
// Data build script — generates public/data/dataset.json
// ----------------------------------------------------------------------------
// This is the single source of truth for the platform's seed dataset. It is
// intentionally a plain Node script (no dependencies) so any contributor can
// run `npm run data:build` and verify referential integrity.
//
// DATA HONESTY POLICY
//   - Every number carries a `quality` flag: "official" | "verified" |
//     "estimated" | "missing".
//   - Macro figures are approximate annual values sourced from multilateral
//     institutions (World Bank / IMF) and national statistics offices.
//   - Category-level spending splits that could not be verified are marked
//     "estimated" or omitted ("missing") rather than invented.
//   - This is a SEED dataset to demonstrate the platform. Contributors expand
//     it via pull requests (see CONTRIBUTING.md).
// ============================================================================
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, "../public/data");
mkdirSync(OUT, { recursive: true });

// Leader portraits (current + at-start-of-first-term) fetched from Wikimedia
// Commons by scripts/fetch-person-images.py; merged into persons below if present.
const personImagesPath = resolve(__dirname, "person-images.json");
const personImages = existsSync(personImagesPath) ? JSON.parse(readFileSync(personImagesPath, "utf8")) : {};

const CURRENT_YEAR = 2026;

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------
const sources = [
  { id: "wb", title: "Dünya Bankası Açık Verisi", publisher: "Dünya Bankası", url: "https://data.worldbank.org", kind: "multilateral", verification: "official", note: "GSYİH, enflasyon, borç ve kalkınma göstergeleri (yaklaşık yıllık değerler)." },
  { id: "wiki-tr-enc", title: "Türkçe Vikipedi", publisher: "Wikimedia", url: "https://tr.wikipedia.org", kind: "academic", verification: "verified", note: "Vaat kayıtlarının arka plan doğrulaması için kullanılır." },
  { id: "wiki-en-enc", title: "English Wikipedia", publisher: "Wikimedia", url: "https://en.wikipedia.org", kind: "academic", verification: "verified", note: "Used for background verification of promise records." },
  { id: "imf", title: "IMF Verileri", publisher: "International Monetary Fund", url: "https://www.imf.org/en/Data", kind: "multilateral", verification: "official" },
  { id: "oecd", title: "OECD Verileri", publisher: "OECD", url: "https://data.oecd.org", kind: "multilateral", verification: "official" },
  { id: "tuik", title: "TÜİK — Türkiye İstatistik Kurumu", publisher: "Türkiye İstatistik Kurumu", url: "https://www.tuik.gov.tr", kind: "statistics-office", verification: "official" },
  { id: "sayistay", title: "Sayıştay Raporları", publisher: "Sayıştay", url: "https://www.sayistay.gov.tr", kind: "audit-report", verification: "official" },
  { id: "tcmb", title: "Türkiye Cumhuriyeti Merkez Bankası", publisher: "TCMB", url: "https://www.tcmb.gov.tr", kind: "statistics-office", verification: "official" },
  { id: "bea", title: "Ekonomik Analiz Bürosu (BEA)", publisher: "ABD Ticaret Bakanlığı", url: "https://www.bea.gov", kind: "statistics-office", verification: "official" },
  { id: "treasury", title: "ABD Hazine Bakanlığı", publisher: "ABD Hazinesi", url: "https://home.treasury.gov", kind: "official-budget", verification: "official" },
  { id: "cbo", title: "Kongre Bütçe Ofisi", publisher: "CBO", url: "https://www.cbo.gov", kind: "official-budget", verification: "official" },
  { id: "destatis", title: "Destatis — Almanya Federal İstatistik Ofisi", publisher: "Destatis", url: "https://www.destatis.de", kind: "statistics-office", verification: "official" },
  { id: "indecon", title: "INDEC — Arjantin Ulusal İstatistik Enstitüsü", publisher: "INDEC", url: "https://www.indec.gob.ar", kind: "statistics-office", verification: "official" },
  { id: "imf-arg", title: "IMF Arjantin Personel Raporları", publisher: "IMF", url: "https://www.imf.org/en/Countries/ARG", kind: "multilateral", verification: "official" },
  { id: "japan-mof", title: "Japonya Maliye Bakanlığı", publisher: "Mof.go.jp", url: "https://www.mof.go.jp", kind: "official-budget", verification: "official" },
  { id: "rosstat", title: "Rosstat — Rusya Federal Devlet İstatistik Servisi", publisher: "Rosstat", url: "https://rosstat.gov.ru", kind: "statistics-office", verification: "official" },
  { id: "ons", title: "Ulusal İstatistik Ofisi (Birleşik Krallık)", publisher: "ONS", url: "https://www.ons.gov.uk", kind: "statistics-office", verification: "official" },
  { id: "nao", title: "Birleşik Krallık Ulusal Denetim Ofisi", publisher: "NAO", url: "https://www.nao.org.uk", kind: "audit-report", verification: "official" },
  { id: "ibge", title: "IBGE — Brezilya Coğrafya ve İstatistik Enstitüsü", publisher: "IBGE", url: "https://www.ibge.gov.br", kind: "statistics-office", verification: "official" },
  { id: "costsofwar", title: "Savaşların Maliyeti Projesi", publisher: "Brown University Watson Institute", url: "https://watson.brown.edu/costsofwar", kind: "academic", verification: "verified", note: "11 Eylül sonrası savaşların bütçe ve ekonomik maliyetlerine ilişkin bağımsız akademik tahminler." },
  { id: "marmaray", title: "Marmaray Projesi Resmî Kayıtları", publisher: "TCDD / Ulaştırma Bakanlığı (TR)", url: "https://www.tcddtasimacilik.gov.tr", kind: "official-budget", verification: "official" },
  { id: "canakkale", title: "1915 Çanakkale Köprüsü Resmî Sayfası", publisher: "Ulaştırma Bakanlığı (TR)", url: "https://www.uab.gov.tr", kind: "official-budget", verification: "official" },
  { id: "ist-airport", title: "İstanbul Havalimanı Proje Kayıtları", publisher: "DHMİ / Ulaştırma Bakanlığı (TR)", url: "https://www.dhmi.gov.tr", kind: "official-budget", verification: "official" },
  { id: "tokyo2020", title: "Tokyo 2020 Organizasyon Komitesi Denetimi", publisher: "Tokyo 2020 / Japonya Denetim Kurulu", url: "https://www.tokyo2020.org", kind: "audit-report", verification: "verified" },
  { id: "sochi2014", title: "Soçi 2014 Maliyet Raporları", publisher: "IOC / Rusya Denetimi", url: "https://www.olympics.com", kind: "audit-report", verification: "verified" },
  { id: "hs2", title: "High Speed Two (HS2) — NAO / Ulaştırma Bakanlığı", publisher: "UK NAO", url: "https://www.nao.org.uk/hs2", kind: "audit-report", verification: "verified" },
  { id: "london2012", title: "Londra 2012 Olimpiyat Oyunları — Nihai Rapor", publisher: "UK NAO", url: "https://www.nao.org.uk", kind: "audit-report", verification: "verified" },
  { id: "fifa-wc-2014", title: "Brezilya 2014 FIFA Dünya Kupası Maliyetleri", publisher: "IBGE / TCU (Brezilya Sayıştayı)", url: "https://www.tcu.gov.br", kind: "audit-report", verification: "estimated" },
  { id: "energiewende", title: "Energiewende Maliyet Değerlendirmeleri", publisher: "Agora Energiewende / BMWi", url: "https://www.agora-energiewende.de", kind: "academic", verification: "estimated" },
  { id: "ira", title: "Enflasyonu Düşürme Yasası — CBO Değerlendirmesi", publisher: "Kongre Bütçe Ofisi", url: "https://www.cbo.gov", kind: "official-budget", verification: "official" },
  { id: "tarp", title: "TARP Aylık Kongre Raporu", publisher: "ABD Hazinesi", url: "https://home.treasury.gov/tarp", kind: "official-budget", verification: "official" },
  { id: "arg-2001", title: "Arjantin 2001 Krizi — IMF Arşivi", publisher: "IMF", url: "https://www.imf.org/en/Countries/ARG", kind: "multilateral", verification: "official" },
];

// ---------------------------------------------------------------------------
// Countries
// ---------------------------------------------------------------------------
const countries = [
  { id: "TR", iso3: "TUR", name: "Türkiye", localName: "Türkiye", region: "Avrupa / Asya", currency: { code: "TRY", name: "Türk lirası", symbol: "₺" }, governmentSystem: "Başkanlık cumhuriyeti (üniter)", flag: "🇹🇷", summary: "Türkiye 2018'e kadar parlamenter sistemdi; bu tarihten sonra yürütme başkanlığı sistemine geçildi. 2002'den sonra ulaştırma ve altyapıya kamu yatırımları önemli ölçüde arttı.", wikipedia: "https://en.wikipedia.org/wiki/Turkey" },
  { id: "US", iso3: "USA", name: "Amerika Birleşik Devletleri", localName: "United States", region: "Kuzey Amerika", currency: { code: "USD", name: "ABD doları", symbol: "$" }, governmentSystem: "Federal başkanlık cumhuriyeti", flag: "🇺🇸", summary: "Federal başkanlık cumhuriyeti. Federal bütçeleme, savaş maliyetleri ve teşvik programları kamu hesap verebilirliği tartışmasının merkezindedir.", wikipedia: "https://en.wikipedia.org/wiki/United_States" },
  { id: "DE", iso3: "DEU", name: "Almanya", localName: "Germany", region: "Avrupa", currency: { code: "EUR", name: "Avro", symbol: "€" }, governmentSystem: "Federal parlamenter cumhuriyet", flag: "🇩🇪", summary: "Federal parlamenter cumhuriyet. Enerji politikası (Energiewende) ve 2022 sonrası enerji destekleri mali tartışmalara hâkimdir.", wikipedia: "https://en.wikipedia.org/wiki/Germany" },
  { id: "AR", iso3: "ARG", name: "Arjantin", localName: "Argentina", region: "Güney Amerika", currency: { code: "ARS", name: "Arjantin pesosu", symbol: "$" }, governmentSystem: "Federal başkanlık cumhuriyeti", flag: "🇦🇷", summary: "Egemen borç temerrütleri (2001) ve çok yüksek enflasyon dönemleriyle bilinen federal başkanlık cumhuriyeti.", wikipedia: "https://en.wikipedia.org/wiki/Argentina" },
  { id: "JP", iso3: "JPN", name: "Japonya", localName: "Japan", region: "Asya", currency: { code: "JPY", name: "Japon yeni", symbol: "¥" }, governmentSystem: "Üniter parlamenter anayasal monarşi", flag: "🇯🇵", summary: "Üniter parlamenter anayasal monarşi. Tokyo 2020 Olimpiyatları'na (2021'de yapıldı) salgın koşullarında ev sahipliği yaptı.", wikipedia: "https://en.wikipedia.org/wiki/Japan" },
  { id: "RU", iso3: "RUS", name: "Rusya", localName: "Russia", region: "Avrupa / Asya", currency: { code: "RUB", name: "Rus rublesi", symbol: "₽" }, governmentSystem: "Federal yarı-başkanlık cumhuriyeti", flag: "🇷🇺", summary: "Federal yarı-başkanlık cumhuriyeti. Büyük etkinlik harcamaları (Soçi 2014) ve yaptırımların mali etkileri öne çıkar.", wikipedia: "https://en.wikipedia.org/wiki/Russia" },
  { id: "GB", iso3: "GBR", name: "Birleşik Krallık", localName: "United Kingdom", region: "Avrupa", currency: { code: "GBP", name: "İngiliz sterlini", symbol: "£" }, governmentSystem: "Üniter parlamenter anayasal monarşi", flag: "🇬🇧", summary: "Üniter parlamenter anayasal monarşi. Büyük altyapı (HS2) ve olimpiyat projeleri başlıca hesap verebilirlik vakalarıdır.", wikipedia: "https://en.wikipedia.org/wiki/United_Kingdom" },
  { id: "BR", iso3: "BRA", name: "Brezilya", localName: "Brazil", region: "Güney Amerika", currency: { code: "BRL", name: "Brezilya reali", symbol: "R$" }, governmentSystem: "Federal başkanlık cumhuriyeti", flag: "🇧🇷", summary: "Federal başkanlık cumhuriyeti. 2014 FIFA Dünya Kupası'na ve Rio 2016 Olimpiyatları'na ev sahipliği yaptı; maliyetleri geniş biçimde tartışıldı.", wikipedia: "https://en.wikipedia.org/wiki/Brazil" },
];

// ---------------------------------------------------------------------------
// Parties
// ---------------------------------------------------------------------------
const parties = [
  { id: "akp", countryId: "TR", name: "Adalet ve Kalkınma Partisi", abbreviation: "AKP", ideology: "Muhafazakâr / merkez sağ", color: "#d81e2c" },
  { id: "chp", countryId: "TR", name: "Cumhuriyet Halk Partisi", abbreviation: "CHP", ideology: "Kemalci / merkez sol", color: "#c0392b" },
  { id: "democrat", countryId: "US", name: "Demokrat Parti", abbreviation: "DEM", ideology: "Merkez sol", color: "#1f6fd6" },
  { id: "republican", countryId: "US", name: "Cumhuriyetçi Parti", abbreviation: "GOP", ideology: "Merkez sağ", color: "#b22234" },
  { id: "cdu", countryId: "DE", name: "Hristiyan Demokrat Birliği", abbreviation: "CDU", ideology: "Hristiyan demokrasi / merkez sağ", color: "#000000" },
  { id: "spd", countryId: "DE", name: "Sosyal Demokrat Parti", abbreviation: "SPD", ideology: "Sosyal demokrasi", color: "#e3000f" },
  { id: "pj", countryId: "AR", name: "Adaletçi Parti (Peronist)", abbreviation: "PJ", ideology: "Peronizm", color: "#1d4ee8" },
  { id: "pro", countryId: "AR", name: "Cumhuriyetçi Teklif", abbreviation: "PRO", ideology: "Liberal muhafazakârlık", color: "#3aa7e0" },
  { id: "lapit", countryId: "AR", name: "La Libertad Avanza", abbreviation: "LLA", ideology: "Sağ liberal", color: "#5b3fa0" },
  { id: "libdem", countryId: "JP", name: "Liberal Demokrat Parti", abbreviation: "LDP", ideology: "Muhafazakâr", color: "#1f5fbf" },
  { id: "ur", countryId: "RU", name: "Birleşik Rusya", abbreviation: "UR", ideology: "Merkezcilik / devletçilik", color: "#0b3d8f" },
  { id: "conservative", countryId: "GB", name: "Muhafazakâr Parti", abbreviation: "CON", ideology: "Merkez sağ", color: "#0087dc" },
  { id: "labour", countryId: "GB", name: "İşçi Partisi", abbreviation: "LAB", ideology: "Merkez sol", color: "#e4003b" },
  { id: "pt", countryId: "BR", name: "Emekçiler Partisi", abbreviation: "PT", ideology: "Sol", color: "#e01b22" },
  { id: "pl", countryId: "BR", name: "Liberal Parti", abbreviation: "PL", ideology: "Sağ", color: "#1c8b3b" },
];

// ---------------------------------------------------------------------------
// Persons
// ---------------------------------------------------------------------------
const persons = [
  { id: "tr-erdogan", countryId: "TR", name: "Recep Tayyip Erdoğan", born: "1954", bio: "2003–2014 arasında Başbakanlık, 2017 anayasa referandumuyla yürürlüğe giren yürütme başkanlığı sisteminin ardından 2014–günümüz arasında Cumhurbaşkanlığı yaptı." },
  { id: "tr-gul", countryId: "TR", name: "Abdullah Gül", born: "1950", bio: "2007–2014 arasında Türkiye Cumhurbaşkanı; öncesinde 2002–2003 arasında Başbakan ve Dışişleri Bakanı." },
  { id: "tr-yildirim", countryId: "TR", name: "Binali Yıldırım", born: "1955", bio: "2016–2017 arasında Başbakan, daha sonra Türkiye Büyük Millet Meclisi Başkanı." },
  { id: "tr-ozkan", countryId: "TR", name: "Mesut Yılmaz", born: "1947", bio: "1990'ların sonunda Türkiye Başbakanı (ANAP)." },

  { id: "us-bush", countryId: "US", name: "George W. Bush", born: "1946", bio: "Amerika Birleşik Devletleri'nin 43. Başkanı (2001–2009). 11 Eylül saldırılarına tepkiyi ve Irak işgalini yönetti." },
  { id: "us-obama", countryId: "US", name: "Barack Obama", born: "1961", bio: "Amerika Birleşik Devletleri'nin 44. Başkanı (2009–2017). 2008 finans krizine tepki verdi." },
  { id: "us-trump", countryId: "US", name: "Donald J. Trump", born: "1946", bio: "Amerika Birleşik Devletleri'nin 45. ve 47. Başkanı (2017–2021, 2025–günümüz)." },
  { id: "us-biden", countryId: "US", name: "Joe Biden", born: "1942", bio: "Amerika Birleşik Devletleri'nin 46. Başkanı (2021–2025). Enflasyonu Düşürme Yasası'nı imzaladı." },

  { id: "de-schroeder", countryId: "DE", name: "Gerhard Schröder", born: "1944", bio: "Almanya Şansölyesi (1998–2005), SPD." },
  { id: "de-merkel", countryId: "DE", name: "Angela Merkel", born: "1954", bio: "Almanya Şansölyesi (2005–2021), CDU. Energiewende sürecini başlattı." },
  { id: "de-scholz", countryId: "DE", name: "Olaf Scholz", born: "1958", bio: "Almanya Şansölyesi (2021–günümüz), SPD. 2022 enerji krizini yönetti." },

  { id: "ar-delarua", countryId: "AR", name: "Fernando de la Rúa", born: "1937", bio: "Arjantin Başkanı (1999–2001). Aralık 2001 krizi sırasında istifa etti." },
  { id: "ar-kirchner", countryId: "AR", name: "Néstor Kirchner", born: "1950", bio: "Arjantin Başkanı (2003–2007), Peronist." },
  { id: "ar-cristina", countryId: "AR", name: "Cristina Fernández de Kirchner", born: "1953", bio: "Arjantin Başkanı (2007–2015); daha sonra Başkan Yardımcısı (2019–2023)." },
  { id: "ar-macri", countryId: "AR", name: "Mauricio Macri", born: "1959", bio: "Arjantin Başkanı (2015–2019), PRO." },
  { id: "ar-alberto", countryId: "AR", name: "Alberto Fernández", born: "1959", bio: "Arjantin Başkanı (2019–2023), Peronist." },
  { id: "ar-milei", countryId: "AR", name: "Javier Milei", born: "1970", bio: "Arjantin Başkanı (2023–günümüz), La Libertad Avanza. Sert dezenflasyon programı uyguladı." },

  { id: "jp-koizumi", countryId: "JP", name: "Junichiro Koizumi", born: "1942", bio: "Japonya Başbakanı (2001–2006), LDP." },
  { id: "jp-abe", countryId: "JP", name: "Shinzo Abe", born: "1954", bio: "Japonya Başbakanı (2006–2007, 2012–2020), LDP. 'Abenomics' politikalarını başlattı." },
  { id: "jp-suga", countryId: "JP", name: "Yoshihide Suga", born: "1948", bio: "Japonya Başbakanı (2020–2021), LDP." },
  { id: "jp-kishida", countryId: "JP", name: "Fumio Kishida", born: "1957", bio: "Japonya Başbakanı (2021–2024), LDP." },
  { id: "jp-ishiba", countryId: "JP", name: "Shigeru Ishiba", born: "1957", bio: "Japonya Başbakanı (2024–günümüz), LDP." },

  { id: "ru-putin", countryId: "RU", name: "Vladimir Putin", born: "1952", bio: "Rusya Başkanı (2000–2008, 2012–günümüz) ve Başbakanı (2008–2012)." },
  { id: "ru-medvedev", countryId: "RU", name: "Dmitry Medvedev", born: "1965", bio: "Rusya Başkanı (2008–2012), Birleşik Rusya." },

  { id: "gb-brown", countryId: "GB", name: "Gordon Brown", born: "1951", bio: "Birleşik Krallık Başbakanı (2007–2010), İşçi Partisi." },
  { id: "gb-cameron", countryId: "GB", name: "David Cameron", born: "1966", bio: "Birleşik Krallık Başbakanı (2010–2016), Muhafazakâr Parti." },
  { id: "gb-may", countryId: "GB", name: "Theresa May", born: "1956", bio: "Birleşik Krallık Başbakanı (2016–2019), Muhafazakâr Parti." },
  { id: "gb-johnson", countryId: "GB", name: "Boris Johnson", born: "1964", bio: "Birleşik Krallık Başbakanı (2019–2022), Muhafazakâr Parti." },
  { id: "gb-sunak", countryId: "GB", name: "Rishi Sunak", born: "1980", bio: "Birleşik Krallık Başbakanı (2022–2024), Muhafazakâr Parti." },
  { id: "gb-starmer", countryId: "GB", name: "Keir Starmer", born: "1962", bio: "Birleşik Krallık Başbakanı (2024–günümüz), İşçi Partisi." },

  { id: "br-lula", countryId: "BR", name: "Luiz Inácio Lula da Silva", born: "1945", bio: "Brezilya Başkanı (2003–2010, 2023–günümüz), Emekçiler Partisi." },
  { id: "br-dilma", countryId: "BR", name: "Dilma Rousseff", born: "1947", bio: "Brezilya Başkanı (2011–2016), Emekçiler Partisi." },
  { id: "br-bolsonaro", countryId: "BR", name: "Jair Bolsonaro", born: "1955", bio: "Brezilya Başkanı (2019–2022), Liberal Parti." },
];

// ---------------------------------------------------------------------------
// Terms (held offices)
// ---------------------------------------------------------------------------
const terms = [
  // Türkiye
  { id: "t1", personId: "tr-erdogan", countryId: "TR", position: "Başbakan", partyId: "akp", startYear: 2003, startMonth: 3, endYear: 2014, endMonth: 8, governmentLabel: "58.-61. Hükümetler" },
  { id: "t2", personId: "tr-erdogan", countryId: "TR", position: "Cumhurbaşkanı", partyId: "akp", startYear: 2014, startMonth: 8, governmentLabel: "Yürütme başkanlığı (2018–)" },
  { id: "t3", personId: "tr-gul", countryId: "TR", position: "Cumhurbaşkanı", partyId: "akp", startYear: 2007, startMonth: 8, endYear: 2014, endMonth: 8 },
  { id: "t4", personId: "tr-yildirim", countryId: "TR", position: "Başbakan", partyId: "akp", startYear: 2016, startMonth: 5, endYear: 2017, endMonth: 7 },
  // US
  { id: "t10", personId: "us-bush", countryId: "US", position: "Başkan", partyId: "republican", startYear: 2001, endYear: 2009 },
  { id: "t11", personId: "us-obama", countryId: "US", position: "Başkan", partyId: "democrat", startYear: 2009, endYear: 2017 },
  { id: "t12", personId: "us-trump", countryId: "US", position: "Başkan", partyId: "republican", startYear: 2017, endYear: 2021 },
  { id: "t13", personId: "us-biden", countryId: "US", position: "Başkan", partyId: "democrat", startYear: 2021, endYear: 2025 },
  { id: "t13b", personId: "us-trump", countryId: "US", position: "Başkan", partyId: "republican", startYear: 2025 },
  // Germany
  { id: "t20", personId: "de-schroeder", countryId: "DE", position: "Şansölye", partyId: "spd", startYear: 1998, endYear: 2005 },
  { id: "t21", personId: "de-merkel", countryId: "DE", position: "Şansölye", partyId: "cdu", startYear: 2005, endYear: 2021 },
  { id: "t22", personId: "de-scholz", countryId: "DE", position: "Şansölye", partyId: "spd", startYear: 2021 },
  // Argentina
  { id: "t30", personId: "ar-delarua", countryId: "AR", position: "Başkan", startYear: 1999, endYear: 2001 },
  { id: "t31", personId: "ar-kirchner", countryId: "AR", position: "Başkan", partyId: "pj", startYear: 2003, endYear: 2007 },
  { id: "t32", personId: "ar-cristina", countryId: "AR", position: "Başkan", partyId: "pj", startYear: 2007, endYear: 2015 },
  { id: "t33", personId: "ar-macri", countryId: "AR", position: "Başkan", partyId: "pro", startYear: 2015, endYear: 2019 },
  { id: "t34", personId: "ar-alberto", countryId: "AR", position: "Başkan", partyId: "pj", startYear: 2019, endYear: 2023 },
  { id: "t35", personId: "ar-milei", countryId: "AR", position: "Başkan", partyId: "lapit", startYear: 2023 },
  // Japan
  { id: "t40", personId: "jp-koizumi", countryId: "JP", position: "Başbakan", partyId: "libdem", startYear: 2001, endYear: 2006 },
  { id: "t41", personId: "jp-abe", countryId: "JP", position: "Başbakan", partyId: "libdem", startYear: 2006, endYear: 2007 },
  { id: "t42", personId: "jp-abe", countryId: "JP", position: "Başbakan", partyId: "libdem", startYear: 2012, endYear: 2020 },
  { id: "t43", personId: "jp-suga", countryId: "JP", position: "Başbakan", partyId: "libdem", startYear: 2020, endYear: 2021 },
  { id: "t44", personId: "jp-kishida", countryId: "JP", position: "Başbakan", partyId: "libdem", startYear: 2021, endYear: 2024 },
  { id: "t45", personId: "jp-ishiba", countryId: "JP", position: "Başbakan", partyId: "libdem", startYear: 2024 },
  // Russia
  { id: "t50", personId: "ru-putin", countryId: "RU", position: "Başkan", partyId: "ur", startYear: 2000, endYear: 2008 },
  { id: "t51", personId: "ru-medvedev", countryId: "RU", position: "Başkan", partyId: "ur", startYear: 2008, endYear: 2012 },
  { id: "t52", personId: "ru-putin", countryId: "RU", position: "Başkan", partyId: "ur", startYear: 2012 },
  { id: "t53", personId: "ru-putin", countryId: "RU", position: "Başbakan", partyId: "ur", startYear: 2008, endYear: 2012 },
  // UK
  { id: "t60", personId: "gb-brown", countryId: "GB", position: "Başbakan", partyId: "labour", startYear: 2007, endYear: 2010 },
  { id: "t61", personId: "gb-cameron", countryId: "GB", position: "Başbakan", partyId: "conservative", startYear: 2010, endYear: 2016 },
  { id: "t62", personId: "gb-may", countryId: "GB", position: "Başbakan", partyId: "conservative", startYear: 2016, endYear: 2019 },
  { id: "t63", personId: "gb-johnson", countryId: "GB", position: "Başbakan", partyId: "conservative", startYear: 2019, endYear: 2022 },
  { id: "t64", personId: "gb-sunak", countryId: "GB", position: "Başbakan", partyId: "conservative", startYear: 2022, endYear: 2024 },
  { id: "t65", personId: "gb-starmer", countryId: "GB", position: "Başbakan", partyId: "labour", startYear: 2024 },
  // Brazil
  { id: "t70", personId: "br-lula", countryId: "BR", position: "Başkan", partyId: "pt", startYear: 2003, endYear: 2010 },
  { id: "t71", personId: "br-dilma", countryId: "BR", position: "Başkan", partyId: "pt", startYear: 2011, endYear: 2016 },
  { id: "t72", personId: "br-bolsonaro", countryId: "BR", position: "Başkan", partyId: "pl", startYear: 2019, endYear: 2022 },
  { id: "t73", personId: "br-lula", countryId: "BR", position: "Başkan", partyId: "pt", startYear: 2023 },
];

// ---------------------------------------------------------------------------
// Macro series (inflation %, fx local-per-USD) — approximate annual averages
// ---------------------------------------------------------------------------
const macro = [
  { countryId: "TR", currency: "TRY", note: "Yaklaşık yıllık ortalamalar. Türkiye'de 2018'den itibaren çok yüksek enflasyon görüldü; 2025–2026 değerleri son tahminlerdir.",
    inflation: { 2002: 45.0, 2005: 8.2, 2010: 8.6, 2015: 7.7, 2018: 16.3, 2020: 12.3, 2021: 19.6, 2022: 72.3, 2023: 53.9, 2024: 44.0, 2025: 33.0, 2026: 28.0 },
    fxPerUSD: { 2002: 1.65, 2005: 1.34, 2010: 1.50, 2015: 2.72, 2018: 4.83, 2020: 7.01, 2021: 8.97, 2022: 16.57, 2023: 23.8, 2024: 32.3, 2026: 40.0 } },
  { countryId: "US", currency: "USD", note: "ABD doları bazlı; kur = 1.",
    inflation: { 2003: 2.3, 2008: 3.8, 2009: -0.4, 2010: 1.6, 2015: 0.1, 2016: 1.3, 2018: 2.4, 2020: 1.2, 2021: 4.7, 2022: 8.0, 2023: 4.1, 2024: 3.0, 2025: 2.7, 2026: 2.5 },
    fxPerUSD: { 2003: 1, 2008: 1, 2009: 1, 2010: 1, 2015: 1, 2016: 1, 2018: 1, 2020: 1, 2021: 1, 2022: 1, 2023: 1, 2024: 1, 2026: 1 } },
  { countryId: "DE", currency: "EUR", note: "Avro bölgesi; yaklaşık ortalamalar.",
    inflation: { 2008: 2.8, 2010: 1.1, 2015: 0.5, 2018: 1.5, 2020: 0.5, 2021: 3.1, 2022: 8.7, 2023: 5.9, 2024: 2.5, 2025: 2.2, 2026: 2.0 },
    fxPerUSD: { 2008: 0.68, 2010: 0.75, 2015: 0.90, 2018: 0.85, 2020: 0.88, 2021: 0.85, 2022: 0.95, 2023: 0.92, 2024: 0.92, 2026: 0.93 } },
  { countryId: "AR", currency: "ARS", note: "Arjantin tekrarlayan kur krizleri yaşadı; değerler yaklaşıktır.",
    inflation: { 2001: -0.9, 2002: 41.0, 2010: 10.5, 2015: 27.0, 2018: 47.6, 2019: 53.8, 2020: 36.0, 2021: 50.9, 2022: 94.8, 2023: 211.0, 2024: 118.0, 2025: 55.0, 2026: 40.0 },
    fxPerUSD: { 2001: 1.0, 2002: 3.0, 2010: 3.9, 2015: 9.0, 2018: 28.0, 2019: 60.0, 2020: 70.0, 2021: 95.0, 2022: 180.0, 2023: 900.0, 2024: 1000.0, 2026: 1200.0 } },
  { countryId: "JP", currency: "JPY", note: "Japonya'da uzun yıllar sıfıra yakın/negatif enflasyon görüldü; 2022 sonrası enflasyon yükseldi.",
    inflation: { 2008: 1.4, 2010: -0.7, 2015: 0.8, 2018: 1.0, 2020: 0.0, 2021: -0.2, 2022: 2.5, 2023: 3.3, 2024: 2.8, 2025: 2.5, 2026: 2.0 },
    fxPerUSD: { 2008: 103, 2010: 87, 2015: 121, 2018: 111, 2020: 106, 2021: 110, 2022: 131, 2023: 140, 2024: 150, 2026: 150 } },
  { countryId: "RU", currency: "RUB", note: "Ruble değerleri yaklaşıktır; 2014 ve 2022 sonrası yaptırımlar karşılaştırılabilirliği etkiler.",
    inflation: { 2008: 14.0, 2010: 8.8, 2015: 15.5, 2018: 4.3, 2020: 3.4, 2021: 6.7, 2022: 13.8, 2023: 7.4, 2024: 7.0, 2025: 6.5, 2026: 6.0 },
    fxPerUSD: { 2008: 25, 2010: 30, 2015: 61, 2018: 63, 2020: 72, 2021: 74, 2022: 69, 2023: 92, 2024: 92, 2026: 95 } },
  { countryId: "GB", currency: "GBP", note: "Sterlin; yaklaşık ortalamalar.",
    inflation: { 2008: 3.6, 2010: 3.3, 2015: 0.0, 2018: 2.5, 2020: 1.0, 2021: 2.6, 2022: 9.1, 2023: 7.3, 2024: 3.5, 2025: 3.0, 2026: 2.5 },
    fxPerUSD: { 2008: 1.85, 2010: 1.55, 2015: 1.53, 2018: 1.33, 2020: 1.28, 2021: 1.38, 2022: 1.35, 2023: 1.27, 2024: 1.27, 2026: 1.27 } },
  { countryId: "BR", currency: "BRL", note: "Brezilya reali; yaklaşık ortalamalar.",
    inflation: { 2008: 5.9, 2010: 5.0, 2015: 9.0, 2018: 3.7, 2020: 3.2, 2021: 8.3, 2022: 5.8, 2023: 4.6, 2024: 4.5, 2025: 4.2, 2026: 4.0 },
    fxPerUSD: { 2008: 1.84, 2010: 1.76, 2015: 3.33, 2018: 3.65, 2020: 5.16, 2021: 5.40, 2022: 5.05, 2023: 5.05, 2024: 5.40, 2026: 5.40 } },
];

// ---------------------------------------------------------------------------
// Year records (economic snapshot + spending). Spending splits marked
// "estimated" where not directly sourced; "missing" when omitted.
// ---------------------------------------------------------------------------
// Helper to build a spending item quickly
const s = (category, label, amountLocal, quality, sourceId, note) => ({ category, label, amountLocal, quality, sourceId, note });

const years = [
  // ---- Türkiye ----
  { countryId: "TR", year: 2002, headOfGovernment: "tr-erdogan", rulingParties: ["akp"], governmentSystem: "Parlamenter cumhuriyet", governmentLabel: "58. Hükümet",
    economic: { gdpNominalUSD: 232e9, gdpPerCapitaUSD: 3500, gdpGrowthPct: 6.2, inflationPct: 45.0, publicDebtPctGDP: 74.0, unemploymentPct: 10.3, quality: "official", sourceId: "wb" },
    spending: [
      s("tax-revenue", "Vergi geliri", 61e9, "estimated", "tuik", "Yaklaşık değer; yerel para birimi (TRY)."),
      s("defense", "Savunma", 6.8e9, "estimated", "tuik"),
      s("education", "Eğitim", 9.1e9, "estimated", "tuik"),
      s("health", "Sağlık", 6.2e9, "estimated", "tuik"),
      s("interest", "Faiz ödemeleri", 28e9, "estimated", "tuik", "2002'de çok yüksek borç servisi yükü."),
      s("social", "Sosyal yardım", 4.0e9, "estimated", "tuik"),
    ],
    highlights: ["AKP, Kasım 2002 genel seçimini kazandı; Recep Tayyip Erdoğan Mart 2003'te Başbakan oldu.", "2001 krizi sonrası istikrar programı sürdü."] },

  { countryId: "TR", year: 2010, headOfGovernment: "tr-erdogan", rulingParties: ["akp"], governmentSystem: "Parlamenter cumhuriyet",
    economic: { gdpNominalUSD: 772e9, gdpPerCapitaUSD: 10400, gdpGrowthPct: 8.5, inflationPct: 8.6, publicDebtPctGDP: 42.0, unemploymentPct: 11.9, quality: "official", sourceId: "wb" },
    spending: [
      s("tax-revenue", "Vergi geliri", 248e9, "estimated", "tuik"),
      s("defense", "Savunma", 14e9, "estimated", "tuik"),
      s("education", "Eğitim", 34e9, "estimated", "tuik"),
      s("health", "Sağlık", 28e9, "estimated", "tuik"),
      s("transport", "Ulaşım", 18e9, "estimated", "tuik", "Büyük köprü ve demiryolu programları başladı."),
      s("interest", "Faiz ödemeleri", 42e9, "estimated", "tuik"),
    ],
    highlights: ["Marmaray tüp geçidi (açılışı 2013; kararı 2004) gündemdeydi.", "Büyük kamu altyapı hamlesi başladı."] },

  { countryId: "TR", year: 2015, headOfGovernment: "tr-erdogan", rulingParties: ["akp"], governmentSystem: "Parlamenter cumhuriyet (geçiş dönemi)",
    economic: { gdpNominalUSD: 863e9, gdpPerCapitaUSD: 11000, gdpGrowthPct: 6.1, inflationPct: 7.7, publicDebtPctGDP: 33.0, unemploymentPct: 10.3, quality: "official", sourceId: "wb" },
    spending: [
      s("tax-revenue", "Vergi geliri", 440e9, "estimated", "tuik"),
      s("defense", "Savunma", 18e9, "estimated", "tuik"),
      s("education", "Eğitim", 110e9, "estimated", "tuik"),
      s("health", "Sağlık", 80e9, "estimated", "tuik"),
      s("transport", "Ulaşım", 45e9, "estimated", "tuik"),
      s("infrastructure", "Altyapı", 38e9, "estimated", "tuik"),
      s("interest", "Faiz ödemeleri", 55e9, "estimated", "tuik"),
    ],
    highlights: ["Kasım 2015 seçimi AKP'yi yeniden tek başına iktidara taşıdı.", "1915 Çanakkale Köprüsü projesi başlatıldı (açılış 2022)."] },

  { countryId: "TR", year: 2023, headOfState: "tr-erdogan", rulingParties: ["akp"], governmentSystem: "Başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 1110e9, gdpPerCapitaUSD: 13000, gdpGrowthPct: 4.5, inflationPct: 53.9, publicDebtPctGDP: 34.0, unemploymentPct: 9.0, quality: "official", sourceId: "wb" },
    spending: [
      s("tax-revenue", "Vergi geliri", 5800e9, "estimated", "tuik", "Yerel para birimi (TRY) — lira değer kaybına dikkat."),
      s("defense", "Savunma", 220e9, "estimated", "tuik"),
      s("education", "Eğitim", 740e9, "estimated", "tuik"),
      s("health", "Sağlık", 520e9, "estimated", "tuik"),
      s("transport", "Ulaşım", 430e9, "estimated", "tuik"),
      s("interest", "Faiz ödemeleri", 720e9, "estimated", "tuik"),
      s("social", "Sosyal yardım", 900e9, "estimated", "tuik"),
    ],
    highlights: ["Cumhuriyet'in yüzüncü yılı; başkanlık sistemi tam olarak yürürlükte.", "Yüksek enflasyon ve lira değer kaybı mali rakamları yeniden şekillendirdi."] },

  // ---- United States ----
  { countryId: "US", year: 2008, headOfState: "us-bush", rulingParties: ["republican"], governmentSystem: "Federal başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 14.7e12, gdpPerCapitaUSD: 48000, gdpGrowthPct: -0.1, inflationPct: 3.8, publicDebtPctGDP: 74.0, unemploymentPct: 5.8, quality: "official", sourceId: "bea" },
    spending: [
      s("tax-revenue", "Federal gelir", 2521e9, "official", "bea"),
      s("defense", "Savunma", 698e9, "official", "bea"),
      s("health", "Sağlık (Medicare/Medicaid)", 740e9, "official", "bea"),
      s("interest", "Borç faizi", 252e9, "official", "bea"),
      s("social", "Sosyal Güvenlik", 615e9, "official", "bea"),
    ],
    highlights: ["Küresel finans krizi başladı; TARP Ekim 2008'de yasalaştı."] },

  { countryId: "US", year: 2010, headOfState: "us-obama", rulingParties: ["democrat"], governmentSystem: "Federal başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 15.0e12, gdpPerCapitaUSD: 48300, gdpGrowthPct: 2.5, inflationPct: 1.6, publicDebtPctGDP: 90.0, unemploymentPct: 9.6, quality: "official", sourceId: "bea" },
    spending: [
      s("tax-revenue", "Federal gelir", 2163e9, "official", "bea"),
      s("defense", "Savunma", 693e9, "official", "bea"),
      s("health", "Sağlık (Medicare/Medicaid)", 822e9, "official", "bea"),
      s("interest", "Borç faizi", 196e9, "official", "bea"),
      s("social", "Sosyal Güvenlik", 701e9, "official", "bea"),
    ],
    highlights: ["Finans krizi sonrası toparlanma; Irak Savaşı harcamaları sürdü."] },

  { countryId: "US", year: 2023, headOfState: "us-biden", rulingParties: ["democrat"], governmentSystem: "Federal başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 27.4e12, gdpPerCapitaUSD: 82000, gdpGrowthPct: 2.5, inflationPct: 4.1, publicDebtPctGDP: 121.0, unemploymentPct: 3.6, quality: "official", sourceId: "bea" },
    spending: [
      s("tax-revenue", "Federal gelir", 4471e9, "official", "bea"),
      s("defense", "Savunma", 820e9, "official", "bea"),
      s("health", "Sağlık (Medicare/Medicaid)", 1760e9, "official", "bea"),
      s("interest", "Borç faizi", 659e9, "official", "bea", "Faiz giderleri ilk kez savunma harcamalarını aştı."),
      s("social", "Sosyal Güvenlik", 1300e9, "official", "bea"),
    ],
    highlights: ["Enflasyonu Düşürme Yasası uygulanmaya başlandı.", "Net faiz giderleri savunma harcamalarını aştı."] },

  // ---- Germany ----
  { countryId: "DE", year: 2015, headOfState: undefined, headOfGovernment: "de-merkel", rulingParties: ["cdu", "spd"], governmentSystem: "Federal parlamenter cumhuriyet",
    economic: { gdpNominalUSD: 3.36e12, gdpPerCapitaUSD: 41200, gdpGrowthPct: 1.5, inflationPct: 0.5, publicDebtPctGDP: 71.0, unemploymentPct: 4.6, quality: "official", sourceId: "destatis" },
    spending: [
      s("tax-revenue", "Federal gelir", 1330e9, "estimated", "destatis"),
      s("defense", "Savunma", 37e9, "estimated", "destatis"),
      s("education", "Eğitim", 130e9, "estimated", "destatis"),
      s("health", "Sağlık", 350e9, "estimated", "destatis"),
      s("social", "Sosyal harcama", 950e9, "estimated", "destatis"),
      s("interest", "Faiz ödemeleri", 28e9, "estimated", "destatis"),
    ],
    highlights: ["Energiewende enerji dönüşümü sürdü.", "Borç freni (Schuldenbremse) açıkları sınırladı."] },

  { countryId: "DE", year: 2023, headOfGovernment: "de-scholz", rulingParties: ["spd"], governmentSystem: "Federal parlamenter cumhuriyet",
    economic: { gdpNominalUSD: 4.46e12, gdpPerCapitaUSD: 53000, gdpGrowthPct: -0.3, inflationPct: 5.9, publicDebtPctGDP: 64.0, unemploymentPct: 3.0, quality: "official", sourceId: "destatis" },
    spending: [
      s("tax-revenue", "Federal gelir", 1900e9, "estimated", "destatis"),
      s("defense", "Savunma", 67e9, "estimated", "destatis", "2022 sonrası artırıldı."),
      s("energy", "Enerji desteği (doğalgaz fiyat freni)", 200e9, "estimated", "destatis", "Rus gazının kesilmesi sonrası 200 milyar avroluk paket."),
      s("social", "Sosyal harcama", 1200e9, "estimated", "destatis"),
      s("interest", "Faiz ödemeleri", 55e9, "estimated", "destatis"),
    ],
    highlights: ["Rus gazının kesilmesi sonrası 200 milyar avroluk enerji destek paketi.", "Zeitenwende: savunma harcamalarında artış."] },

  // ---- Argentina ----
  { countryId: "AR", year: 2001, headOfState: "ar-delarua", rulingParties: [], governmentSystem: "Federal başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 270e9, gdpPerCapitaUSD: 7300, gdpGrowthPct: -4.4, inflationPct: -0.9, publicDebtPctGDP: 50.0, unemploymentPct: 18.0, quality: "official", sourceId: "indecon" },
    spending: [ s("debt", "Kamu borcu stoku", 145e9, "estimated", "arg-2001"), s("social", "Sosyal yardım", 8e9, "estimated", "indecon") ],
    highlights: ["Aralık 2001 krizi: mevduat dondurma, ayaklanmalar, yaklaşık 100 milyar dolarlık borçta temerrüt ve pesonun devalüasyonu."] },

  { countryId: "AR", year: 2015, headOfState: "ar-macri", rulingParties: ["pro"], governmentSystem: "Federal başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 580e9, gdpPerCapitaUSD: 13000, gdpGrowthPct: 2.7, inflationPct: 27.0, publicDebtPctGDP: 53.0, unemploymentPct: 6.5, quality: "official", sourceId: "indecon" },
    spending: [ s("tax-revenue", "Federal gelir", 4000e9, "estimated", "indecon"), s("defense", "Savunma", 60e9, "estimated", "indecon"), s("social", "Sosyal yardım", 600e9, "estimated", "indecon") ],
    highlights: ["Macri döviz kontrollerini kaldırdı; enflasyon yüksek kaldı."] },

  { countryId: "AR", year: 2023, headOfState: "ar-milei", rulingParties: ["lapit"], governmentSystem: "Federal başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 640e9, gdpPerCapitaUSD: 14000, gdpGrowthPct: -1.6, inflationPct: 211.0, publicDebtPctGDP: 85.0, unemploymentPct: 6.0, quality: "official", sourceId: "indecon" },
    spending: [ s("tax-revenue", "Federal gelir", 90000e9, "estimated", "indecon"), s("social", "Sosyal yardım", 30000e9, "estimated", "indecon"), s("interest", "Faiz ödemeleri", 12000e9, "estimated", "indecon") ],
    highlights: ["Javier Milei başkanlık görevini devraldı; sert mali kemer sıkma ve dezenflasyon programı uygulandı."] },

  // ---- Japan ----
  { countryId: "JP", year: 2008, headOfGovernment: "jp-abe", rulingParties: ["libdem"], governmentSystem: "Parlamenter anayasal monarşi",
    economic: { gdpNominalUSD: 5.04e12, gdpPerCapitaUSD: 39500, gdpGrowthPct: -1.0, inflationPct: 1.4, publicDebtPctGDP: 191.0, unemploymentPct: 4.0, quality: "official", sourceId: "japan-mof" },
    spending: [ s("tax-revenue", "Genel hesap geliri", 52e12, "estimated", "japan-mof"), s("social", "Sosyal güvenlik", 22e12, "estimated", "japan-mof"), s("debt", "Borç servisi", 19e12, "estimated", "japan-mof") ],
    highlights: ["Küresel kriz ihracatçı ekonomiyi vurdu; borç zaten çok yüksekti."] },

  { countryId: "JP", year: 2015, headOfGovernment: "jp-abe", rulingParties: ["libdem"], governmentSystem: "Parlamenter anayasal monarşi",
    economic: { gdpNominalUSD: 4.39e12, gdpPerCapitaUSD: 34500, gdpGrowthPct: 1.4, inflationPct: 0.8, publicDebtPctGDP: 215.0, unemploymentPct: 3.4, quality: "official", sourceId: "japan-mof" },
    spending: [ s("social", "Sosyal güvenlik", 31e12, "estimated", "japan-mof"), s("defense", "Savunma", 5e12, "estimated", "japan-mof") ],
    highlights: ["Abenomics parasal gevşemesi sürdü.", "Tokyo, 2020 Olimpiyatları'na ev sahipliği kazandı (2021'de yapıldı)."] },

  { countryId: "JP", year: 2023, headOfGovernment: "jp-kishida", rulingParties: ["libdem"], governmentSystem: "Parlamenter anayasal monarşi",
    economic: { gdpNominalUSD: 4.21e12, gdpPerCapitaUSD: 34000, gdpGrowthPct: 1.7, inflationPct: 3.3, publicDebtPctGDP: 255.0, unemploymentPct: 2.6, quality: "official", sourceId: "japan-mof" },
    spending: [ s("social", "Sosyal güvenlik", 37e12, "estimated", "japan-mof"), s("defense", "Savunma", 7e12, "estimated", "japan-mof", "Savunma harcamalarında artış açıklandı.") ],
    highlights: ["Savunma harcamalarında artış açıklandı.", "Yen, ABD dolarına karşı onlarca yılın en düşük seviyelerindeydi."] },

  // ---- Russia ----
  { countryId: "RU", year: 2008, headOfState: "ru-medvedev", rulingParties: ["ur"], governmentSystem: "Federal yarı-başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 1.66e12, gdpPerCapitaUSD: 11700, gdpGrowthPct: 5.2, inflationPct: 14.0, publicDebtPctGDP: 7.0, unemploymentPct: 6.0, quality: "official", sourceId: "rosstat" },
    spending: [ s("tax-revenue", "Federal gelir", 9000e9, "estimated", "rosstat"), s("defense", "Savunma", 1300e9, "estimated", "rosstat"), s("social", "Sosyal politika", 3000e9, "estimated", "rosstat") ],
    highlights: ["Soçi, 2014 Kış Olimpiyatları'nı düzenleme hakkını kazandı; petrol gelirleri yüksekti."] },

  { countryId: "RU", year: 2015, headOfState: "ru-putin", rulingParties: ["ur"], governmentSystem: "Federal yarı-başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 1.36e12, gdpPerCapitaUSD: 9300, gdpGrowthPct: -2.0, inflationPct: 15.5, publicDebtPctGDP: 16.0, unemploymentPct: 5.6, quality: "official", sourceId: "rosstat" },
    spending: [ s("defense", "Savunma", 3300e9, "estimated", "rosstat"), s("social", "Sosyal politika", 5000e9, "estimated", "rosstat") ],
    highlights: ["Yaptırımlar ve petrol fiyatlarındaki düşüş resesyona yol açtı.", "Kırım'ın ilhakı (2014) yaptırımlarla karşılandı."] },

  { countryId: "RU", year: 2023, headOfState: "ru-putin", rulingParties: ["ur"], governmentSystem: "Federal yarı-başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 2.0e12, gdpPerCapitaUSD: 13800, gdpGrowthPct: 3.6, inflationPct: 7.4, publicDebtPctGDP: 18.0, unemploymentPct: 3.2, quality: "official", sourceId: "rosstat" },
    spending: [ s("defense", "Savunma", 11000e9, "estimated", "rosstat", "Keskin artış."), s("social", "Sosyal politika", 9000e9, "estimated", "rosstat") ],
    highlights: ["Savunma harcamaları hızla arttı.", "Yaptırımlar ticareti Batılı olmayan ortaklara yönlendirdi."] },

  // ---- United Kingdom ----
  { countryId: "GB", year: 2008, headOfGovernment: "gb-brown", rulingParties: ["labour"], governmentSystem: "Parlamenter anayasal monarşi",
    economic: { gdpNominalUSD: 2.92e12, gdpPerCapitaUSD: 47000, gdpGrowthPct: -0.3, inflationPct: 3.6, publicDebtPctGDP: 52.0, unemploymentPct: 5.7, quality: "official", sourceId: "ons" },
    spending: [ s("tax-revenue", "Kamu sektörü geliri", 550e9, "estimated", "ons"), s("defense", "Savunma", 38e9, "estimated", "ons"), s("health", "Sağlık (NHS)", 110e9, "estimated", "ons"), s("social", "Refah yardımı", 180e9, "estimated", "ons") ],
    highlights: ["Finans krizi; banka kurtarmaları.", "Londra 2012 Olimpiyat hazırlıkları sürüyordu."] },

  { countryId: "GB", year: 2015, headOfGovernment: "gb-cameron", rulingParties: ["conservative"], governmentSystem: "Parlamenter anayasal monarşi",
    economic: { gdpNominalUSD: 2.93e12, gdpPerCapitaUSD: 44600, gdpGrowthPct: 2.4, inflationPct: 0.0, publicDebtPctGDP: 85.0, unemploymentPct: 5.3, quality: "official", sourceId: "ons" },
    spending: [ s("defense", "Savunma", 44e9, "estimated", "ons"), s("health", "Sağlık (NHS)", 145e9, "estimated", "ons"), s("transport", "Ulaşım (HS2)", 2.4e9, "estimated", "hs2", "HS2'nin ilk harcamaları.") ],
    highlights: ["HS2 yüksek hızlı tren programı resmileşti.", "Kemer sıkma politikası sürdü."] },

  { countryId: "GB", year: 2023, headOfGovernment: "gb-sunak", rulingParties: ["conservative"], governmentSystem: "Parlamenter anayasal monarşi",
    economic: { gdpNominalUSD: 3.33e12, gdpPerCapitaUSD: 49000, gdpGrowthPct: 0.4, inflationPct: 7.3, publicDebtPctGDP: 101.0, unemploymentPct: 4.0, quality: "official", sourceId: "ons" },
    spending: [ s("defense", "Savunma", 54e9, "estimated", "ons"), s("health", "Sağlık (NHS)", 190e9, "estimated", "ons"), s("transport", "Ulaşım (HS2)", 9e9, "estimated", "hs2", "İnceleme sonrası harcamalar; kuzey ayağı iptal edildi.") ],
    highlights: ["HS2 gözden geçirildi; ikinci etap (kuzey) iptal edildi ve maliyetler yukarı revize edildi.", "Kamu borcu GSYİH'nin %100'ünü aştı."] },

  // ---- Brazil ----
  { countryId: "BR", year: 2008, headOfState: "br-lula", rulingParties: ["pt"], governmentSystem: "Federal başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 1.66e12, gdpPerCapitaUSD: 8600, gdpGrowthPct: 5.1, inflationPct: 5.9, publicDebtPctGDP: 63.0, unemploymentPct: 7.9, quality: "official", sourceId: "ibge" },
    spending: [ s("tax-revenue", "Federal gelir", 700e9, "estimated", "ibge"), s("social", "Sosyal (Bolsa Família)", 14e9, "estimated", "ibge"), s("defense", "Savunma", 30e9, "estimated", "ibge") ],
    highlights: ["Yükseliş yılları; sosyal programlar genişledi.", "2014 Dünya Kupası ve 2016 Olimpiyatları düzenleme hakları kazanıldı."] },

  { countryId: "BR", year: 2015, headOfState: "br-dilma", rulingParties: ["pt"], governmentSystem: "Federal başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 1.8e12, gdpPerCapitaUSD: 8700, gdpGrowthPct: -3.5, inflationPct: 9.0, publicDebtPctGDP: 73.0, unemploymentPct: 8.5, quality: "official", sourceId: "ibge" },
    spending: [ s("social", "Sosyal harcama", 700e9, "estimated", "ibge"), s("defense", "Savunma", 50e9, "estimated", "ibge") ],
    highlights: ["Derin resesyon; siyasi kriz.", "2014 Dünya Kupası maliyeti tartışıldı; 2016 Olimpiyat hazırlıkları sürdü."] },

  { countryId: "BR", year: 2023, headOfState: "br-lula", rulingParties: ["pt"], governmentSystem: "Federal başkanlık cumhuriyeti",
    economic: { gdpNominalUSD: 2.17e12, gdpPerCapitaUSD: 10100, gdpGrowthPct: 2.9, inflationPct: 4.6, publicDebtPctGDP: 84.0, unemploymentPct: 7.8, quality: "official", sourceId: "ibge" },
    spending: [ s("social", "Sosyal harcama", 1100e9, "estimated", "ibge"), s("defense", "Savunma", 120e9, "estimated", "ibge") ],
    highlights: ["Lula başkanlığa döndü; sosyal harcamalar genişletildi."] },
];

// ---------------------------------------------------------------------------
// Decisions (key public-spending / policy cases) with present-value inputs
// ---------------------------------------------------------------------------
const decisions = [
  { id: "tr-marmaray", countryId: "TR", year: 2004, title: "Marmaray (Boğaz tüp geçidi)", date: "2004-05-09", institution: "Türkiye Cumhuriyeti Ulaştırma Bakanlığı", actorIds: ["tr-erdogan"], purpose: "Avrupa ile Asya'yı birbirine bağlayan Boğaz altı demiryolu tüp geçidi; Anadolu'yu boydan boya geçen demiryolu koridorunun parçası.", initialBudgetLocal: 1.0e9, initialBudgetUSD: 0.77e9, realizedCostLocal: 4.6e9, realizedCostUSD: 2.7e9, status: "completed", completionPct: 100, economicImpact: "İstanbul içi bütünleşik banliyö demiryolu ve Asya-Avrupa arasında yük bağlantısı.", benefits: "Günlük yolcu sayısı 150 bini aşıyor; bağlantılılıkta büyük kazanç.", presentValue: { originalAmount: 4.6e9, originalCurrency: "TRY", originalYear: 2013 }, method: "A,B,D", assumptions: ["Maliyetler yıllık ortalama TRY/USD kurlarıyla çevrildi.", "Türkiye TÜFE serisiyle 2026'ya enflasyon düzeltmesi."], sourceIds: ["marmaray", "tuik", "wb"] },

  { id: "tr-canakkale", countryId: "TR", year: 2017, title: "1915 Çanakkale Köprüsü", date: "2017-03-18", institution: "Türkiye Cumhuriyeti Ulaştırma Bakanlığı", actorIds: ["tr-erdogan"], purpose: "Çanakkale Boğazı üzerinde, dünyanın en uzun asma köprü açıklığına sahip köprü; feribot bekleme sürelerini azaltır.", initialBudgetLocal: 2.7e9, initialBudgetUSD: 2.7e9, realizedCostLocal: 2.8e9, realizedCostUSD: 2.8e9, status: "completed", completionPct: 100, economicImpact: "Geçiş süresini yaklaşık 1,5 saatten (feribot) yaklaşık 6 dakikaya indirir.", benefits: "Yük ve yolcular için lojistikte zaman tasarrufu.", presentValue: { originalAmount: 2.8e9, originalCurrency: "USD", originalYear: 2022, isUSD: true }, method: "A,D", assumptions: ["ABD doları cinsinden kaydedildi; ABD TÜFE'siyle 2026'ya enflasyon düzeltmesi."], sourceIds: ["canakkale", "wb"] },

  { id: "tr-ist-airport", countryId: "TR", year: 2013, title: "İstanbul Havalimanı", date: "2013-05-03", institution: "DHMİ / Ulaştırma Bakanlığı (yap-işlet-devret)", actorIds: ["tr-erdogan"], purpose: "Yap-işlet-devret modeliyle inşa edilen yeni mega aktarma merkezi havalimanı.", initialBudgetLocal: 35e9, initialBudgetUSD: 11e9, realizedCostLocal: 35e9, realizedCostUSD: 11e9, status: "ongoing", completionPct: 80, economicImpact: "Yolcu kapasitesi bakımından dünyanın en büyük havalimanlarından biri.", benefits: "Büyük aktarma merkezi konumu; istihdam yaratımı.", presentValue: { originalAmount: 35e9, originalCurrency: "TRY", originalYear: 2018 }, method: "A,B", assumptions: ["Proje maliyeti büyük ölçüde TRY cinsinden; 2018 ortalama kuruyla çevrildi, sonra enflasyona göre düzeltildi."], sourceIds: ["ist-airport", "tuik", "wb"] },

  { id: "us-iraq-war", countryId: "US", year: 2003, title: "Irak Savaşı (2003–2011) — toplam maliyet", date: "2003-03-20", institution: "Amerika Birleşik Devletleri, Savunma Bakanlığı / Koalisyon", actorIds: ["us-bush"], purpose: "Irak'a askerî müdahale.", initialBudgetUSD: 0, realizedCostUSD: 2.0e12, status: "completed", completionPct: 100, economicImpact: "Gaziler için bakım giderleri dahil uzun vadeli bütçe ve ekonomik maliyetler.", benefits: "Tartışmalı; platform parasal olmayan sonuçları yargılamaz.", documentedLossUSD: 2.0e12, documentedLossNote: "Brown Üniversitesi Savaşların Maliyeti projesi, ABD toplam maliyetini yaklaşık 2 trilyon ABD doları olarak tahmin ediyor (2050'ye kadar bütçe + faiz + gaziler).", presentValue: { originalAmount: 2.0e12, originalCurrency: "USD", originalYear: 2003, isUSD: true }, method: "A,C,F", assumptions: ["Savaşların Maliyeti projesi tahminleri; ABD TÜFE'siyle 2026'ya enflasyon düzeltmesi."], sourceIds: ["costsofwar", "cbo"] },

  { id: "us-tarp", countryId: "US", year: 2008, title: "Sorunlu Varlıkları Kurtarma Programı (TARP)", date: "2008-10-03", institution: "ABD Hazine Bakanlığı", actorIds: ["us-bush", "us-obama"], purpose: "2008 krizi sırasında finans sistemini istikrara kavuşturmak.", initialBudgetUSD: 700e9, realizedCostUSD: 426e9, status: "completed", completionPct: 100, economicImpact: "Fonların çoğu geri ödendi; net maliyet yetkilendirilen tavanın çok altında kaldı.", benefits: "Daha geniş sistemik çöküşü önledi (Hazine/CBO'ya göre).", presentValue: { originalAmount: 426e9, originalCurrency: "USD", originalYear: 2010, isUSD: true }, method: "A,D", assumptions: ["Net ödenen maliyet; 2026'ya enflasyon düzeltmesi."], sourceIds: ["tarp", "cbo"] },

  { id: "us-ira", countryId: "US", year: 2022, title: "Enflasyonu Düşürme Yasası", date: "2022-08-16", institution: "ABD Kongresi / Yürütme", actorIds: ["us-biden"], purpose: "İklim, enerji ve sağlık harcamaları ile vergi düzenlemeleri.", initialBudgetUSD: 783e9, realizedCostUSD: 783e9, status: "ongoing", completionPct: 60, economicImpact: "ABD'nin en büyük iklim yatırımı; CBO açık etkilerini puanlar.", benefits: "Temiz enerji yaygınlaştırması; açık azaltma hükümleri.", opportunityCostUSD: 783e9, presentValue: { originalAmount: 783e9, originalCurrency: "USD", originalYear: 2022, isUSD: true }, method: "A,E", assumptions: ["CBO puanlaması; fırsat maliyeti = başka yerlere ayrılabilecek fonlar (TEORİK, tahmini)."], sourceIds: ["ira", "cbo"] },

  { id: "de-energiewende", countryId: "DE", year: 2010, title: "Energiewende (Enerji Dönüşümü)", date: "2010-09-28", institution: "Almanya Federal Cumhuriyeti", actorIds: ["de-merkel"], purpose: "Nükleer ve kömürden çıkışı tamamlamak; yenilenebilir enerjiyi yaygınlaştırmak.", initialBudgetUSD: 0, realizedCostUSD: 0, status: "ongoing", completionPct: 70, economicImpact: "Şebeke, yenilenebilir enerji teşvikleri ve kömürden çıkış için büyük kümülatif maliyetler.", benefits: "Emisyon azaltımları; enerji güvenliği.", opportunityCostUSD: 500e9, presentValue: { originalAmount: 500e9, originalCurrency: "EUR", originalYear: 2023 }, method: "E", assumptions: ["Agora Energiewende, kümülatif maliyetleri yüzlerce milyar avro olarak tahmin ediyor (tahmini). Fırsat maliyeti teoriktir."], sourceIds: ["energiewende"] },

  { id: "de-gasbrake", countryId: "DE", year: 2022, title: "Gaspreisbremse (Doğalgaz Fiyat Freni) — 200 milyar avroluk paket", date: "2022-09-29", institution: "Almanya Federal Cumhuriyeti", actorIds: ["de-scholz"], purpose: "Rus gazının kesilmesi sonrası 2022'deki enerji fiyatı şoklarına karşı hanehalkı ve firmaları korumak.", initialBudgetUSD: 195e9, realizedCostUSD: 195e9, status: "completed", completionPct: 100, economicImpact: "Büyük malî paket; kısmen borçlanmayla finanse edildi.", benefits: "Enerji şoku sırasında yaygın iflasları önledi.", debtInterestUSD: 12e9, presentValue: { originalAmount: 195e9, originalCurrency: "EUR", originalYear: 2022 }, method: "A,F", assumptions: ["200 milyar avroluk paket; örnek niteliğinde borç-faiz maliyeti tahmini (nota bakınız)."], sourceIds: ["destatis", "wb"] },

  { id: "ar-2001-default", countryId: "AR", year: 2001, title: "2001 egemen borç temerrüdü ve peso devalüasyonu", date: "2001-12-23", institution: "Arjantin Cumhuriyeti", actorIds: ["ar-delarua"], purpose: "Para kurulu sisteminin sonu; kamu borcunda temerrüt.", initialBudgetUSD: 0, realizedCostUSD: 0, status: "completed", completionPct: 100, economicImpact: "Dönemin en büyük egemen temerrüdü (yaklaşık 100 milyar ABD doları); derin resesyon ve devalüasyon.", benefits: "Sürdürülemez sabit kurdan çıkış (tartışmalı).", documentedLossUSD: 100e9, documentedLossNote: "Arjantin, Aralık 2001'de yaklaşık 100 milyar ABD doları borcunda temerrüde düştü (IMF arşivi).", presentValue: { originalAmount: 100e9, originalCurrency: "USD", originalYear: 2001, isUSD: true }, method: "C,D,F", assumptions: ["Belgelenmiş temerrüt tutarı; 2026'ya enflasyon düzeltmesi."], sourceIds: ["arg-2001", "imf"] },

  { id: "jp-tokyo2020", countryId: "JP", year: 2013, title: "Tokyo 2020 Olimpiyat Oyunları", date: "2013-09-07", institution: "Tokyo 2020 Organizasyon Komitesi", actorIds: ["jp-abe"], purpose: "Olimpiyat ve Paralimpik Oyunları'na ev sahipliği yapmak (COVID-19 nedeniyle 2021'de yapıldı).", initialBudgetLocal: 0.73e12, initialBudgetUSD: 7.3e9, realizedCostLocal: 1.4e12, realizedCostUSD: 13e9, status: "completed", completionPct: 100, economicImpact: "Maliyet aşımları yaygın biçimde rapor edildi; salgın nedeniyle seyircisiz yapıldı.", benefits: "Küresel etkinlik; altyapı mirası.", presentValue: { originalAmount: 1.4e12, originalCurrency: "JPY", originalYear: 2021 }, method: "A,B,D", assumptions: ["Resmî organizasyon komitesi bütçesi ile toplam tahmini maliyet karşılaştırması; 2026'ya enflasyon düzeltmesi."], sourceIds: ["tokyo2020", "japan-mof"] },

  { id: "jp-abenomics", countryId: "JP", year: 2012, title: "Abenomics", date: "2012-12-26", institution: "Japonya Hükümeti", actorIds: ["jp-abe"], purpose: "Deflasyonu bitirmek için parasal gevşeme, malî teşvik ve yapısal reform.", initialBudgetUSD: 0, realizedCostUSD: 0, status: "ongoing", completionPct: 60, economicImpact: "Japonya Merkez Bankası bilanço genişlemesi; yen değer kaybı.", benefits: "Deflasyondan çıkış (kısmen).", opportunityCostUSD: 0, presentValue: { originalAmount: 0, originalCurrency: "JPY", originalYear: 2013 }, method: "E", assumptions: ["Para politikası ayrı bir bütçe kalemi değildir; fırsat maliyeti nicelleştirilmedi."], sourceIds: ["japan-mof", "wb"] },

  { id: "ru-sochi2014", countryId: "RU", year: 2007, title: "Soçi 2014 Kış Olimpiyat Oyunları", date: "2007-07-04", institution: "Rusya Federasyonu", actorIds: ["ru-putin"], purpose: "Kış Olimpiyat Oyunları'na ev sahipliği yapmak.", initialBudgetUSD: 12e9, realizedCostUSD: 51e9, status: "completed", completionPct: 100, economicImpact: "Dönemin en pahalı Olimpiyatları olarak rapor edildi.", benefits: "Tesis altyapısı; miras değeri tartışmalı.", presentValue: { originalAmount: 51e9, originalCurrency: "USD", originalYear: 2014, isUSD: true }, method: "A,D", assumptions: ["Yaygın biçimde bildirilen maliyet yaklaşık 51 milyar ABD doları; 2026'ya enflasyon düzeltmesi."], sourceIds: ["sochi2014"] },

  { id: "ru-crimea2014", countryId: "RU", year: 2014, title: "Kırım ilhakı ve yaptırımlar (2014)", date: "2014-03-18", institution: "Rusya Federasyonu", actorIds: ["ru-putin"], purpose: "Kırım'ın ilhakı ve ardından gelen uluslararası yaptırımlar.", initialBudgetUSD: 0, realizedCostUSD: 0, status: "completed", completionPct: 100, economicImpact: "Yaptırımlar, karşı yaptırımlar, sermaye çıkışı ve ruble değer kaybı.", benefits: "Bu platform tarafından yargılanmamıştır.", documentedLossUSD: 0, presentValue: { originalAmount: 0, originalCurrency: "USD", originalYear: 2014, isUSD: true }, method: "C,F", assumptions: ["Yaptırımların ekonomik etkisi niteldir; belgelenmiş tek bir zarar rakamı ileri sürülmemektedir."], sourceIds: ["rosstat", "wb"] },

  { id: "gb-hs2", countryId: "GB", year: 2012, title: "HS2 Yüksek Hızlı Treni", date: "2012-01-10", institution: "Birleşik Krallık Ulaştırma Bakanlığı", actorIds: ["gb-cameron", "gb-johnson", "gb-sunak"], purpose: "Londra'yı Midlands ve Kuzey ile bağlayacak yüksek hızlı tren hattı.", initialBudgetLocal: 32e9, initialBudgetUSD: 50e9, realizedCostLocal: 71e9, realizedCostUSD: 90e9, status: "stalled", completionPct: 35, economicImpact: "Revize maliyet tahminleri keskin biçimde arttı; kuzey ayağı 2023'te iptal edildi.", benefits: "Batı Sahili Ana Hattı'nda kapasite rahatlaması (tamamlanan bölümler için).", presentValue: { originalAmount: 71e9, originalCurrency: "GBP", originalYear: 2023 }, method: "A,B,D", assumptions: ["2010 tahmini 32 milyar sterlin (2010 fiyatlarıyla) ile 2023 tahmini yaklaşık 71 milyar sterlin karşılaştırması; 2026'ya enflasyon düzeltmesi."], sourceIds: ["hs2", "nao", "ons"] },

  { id: "gb-london2012", countryId: "GB", year: 2005, title: "Londra 2012 Olimpiyat Oyunları", date: "2005-07-06", institution: "Londra Organizasyon Komitesi (LOCOG)", actorIds: ["gb-brown", "gb-cameron"], purpose: "Olimpiyat ve Paralimpik Oyunları'na ev sahipliği yapmak.", initialBudgetLocal: 2.4e9, initialBudgetUSD: 4.2e9, realizedCostLocal: 8.9e9, realizedCostUSD: 14e9, status: "completed", completionPct: 100, economicImpact: "(Revize) bütçesine yakın tamamlandı; iyi yönetildiği yaygın biçimde gösterildi.", benefits: "Doğu Londra'nın yenilenmesi; kalıcı tesisler.", presentValue: { originalAmount: 8.9e9, originalCurrency: "GBP", originalYear: 2012 }, method: "A,B,D", assumptions: ["İlk 2,4 milyar sterlin (2005) ile nihai yaklaşık 8,9 milyar sterlin (2012) karşılaştırması; 2026'ya enflasyon düzeltmesi."], sourceIds: ["london2012", "nao"] },

  { id: "br-wc2014", countryId: "BR", year: 2007, title: "2014 FIFA Dünya Kupası (Brezilya)", date: "2007-10-30", institution: "Brezilya / FIFA", actorIds: ["br-lula", "br-dilma"], purpose: "FIFA Dünya Kupası'na ev sahipliği yapmak.", initialBudgetUSD: 11.6e9, realizedCostUSD: 11.6e9, status: "completed", completionPct: 100, economicImpact: "12 şehirde stadyumlar; birkaçı yetersiz kullanıldı.", benefits: "Küresel etkinlik; bazı ulaşım iyileştirmeleri.", presentValue: { originalAmount: 11.6e9, originalCurrency: "USD", originalYear: 2014, isUSD: true }, method: "A,D", assumptions: ["Tahmini toplam maliyet yaklaşık 11,6 milyar ABD doları; 2026'ya enflasyon düzeltmesi."], sourceIds: ["fifa-wc-2014", "ibge"] },

  { id: "br-rio2016", countryId: "BR", year: 2009, title: "Rio 2016 Olimpiyat Oyunları", date: "2009-10-02", institution: "Brezilya / IOC", actorIds: ["br-lula", "br-dilma"], purpose: "Olimpiyat ve Paralimpik Oyunları'na ev sahipliği yapmak.", initialBudgetUSD: 13e9, realizedCostUSD: 13e9, status: "completed", completionPct: 100, economicImpact: "Maliyet aşımları; miras tesisleri tartışıldı.", benefits: "Rio'da kentsel hareketlilik projeleri.", presentValue: { originalAmount: 13e9, originalCurrency: "USD", originalYear: 2016, isUSD: true }, method: "A,D", assumptions: ["Tahmini toplam maliyet yaklaşık 13 milyar ABD doları; 2026'ya enflasyon düzeltmesi."], sourceIds: ["ibge", "fifa-wc-2014"] },
];


// ---------------------------------------------------------------------------
// Electoral promises (vaatler) — only promises documented by public sources.
// Status reflects documented evidence, not political judgment.
// ---------------------------------------------------------------------------
const promises = [
  { id: "pr-erdogan-ist-airport", personId: "tr-erdogan", countryId: "TR", title: "İstanbul Havalimanı'nı tamamlayıp açmak", description: "İstanbul'da dünyanın en büyük havalimanlarından birini işletmeye almak.", institution: "DHMİ / Ulaştırma Bakanlığı", announcedYear: 2013, targetYear: 2018, status: "completed", evidenceNote: "Havalimanı 2018'de açıldı; fazlar hâlinde genişleme sürüyor.", sourceIds: ["ist-airport"] },
  { id: "pr-erdogan-canakkale", personId: "tr-erdogan", countryId: "TR", title: "1915 Çanakkale Köprüsü'nü tamamlamak", description: "Çanakkale Boğazı'nda asma köprü ve otoyol bağlantısı.", institution: "Karayolları Genel Müdürlüğü", announcedYear: 2016, targetYear: 2023, status: "completed", evidenceNote: "Köprü 18 Mart 2022'de açıldı.", sourceIds: ["canakkale"] },
  { id: "pr-erdogan-kanal", personId: "tr-erdogan", countryId: "TR", title: "Kanal İstanbul'u yapmak", description: "Karadeniz–Marmara arasında yapay su yolu.", institution: "Ulaştırma Bakanlığı", announcedYear: 2011, status: "unverified", evidenceNote: "Resmi takvim açıklanmasına rağmen inşaatın başladığına dair doğrulanmış kayıt bulunmuyor.", sourceIds: ["wiki-tr-enc"] },
  { id: "pr-erdogan-togg", personId: "tr-erdogan", countryId: "TR", title: "Yerli otomobil TOGG'u üretmek", description: "Türkiye'nin yerli elektrikli otomobil markasını seri üretime almak.", institution: "TOGG / Sanayi Bakanlığı", announcedYear: 2017, status: "completed", evidenceNote: "T10X modeli 2022'de banttan indi, 2023'te satışa çıktı.", sourceIds: ["wiki-tr-enc"] },
  { id: "pr-erdogan-top10", personId: "tr-erdogan", countryId: "TR", title: "2023 hedefleri: dünyanın en büyük 10 ekonomisi arasına girmek", description: "2023 yılı için açıklanan ekonomik büyüklük hedefi.", institution: "Cumhurbaşkanlığı", announcedYear: 2011, targetYear: 2023, status: "cancelled", evidenceNote: "Türkiye 2023'te IMF nominal GSYİH sıralamasında ilk 10'da yer almadı (yaklaşık 17. sıra).", sourceIds: ["imf"] },
  { id: "pr-erdogan-inflation", personId: "tr-erdogan", countryId: "TR", title: "Enflasyonu tek haneye indirmek", description: "Çeşitli dönemlerde tekrarlanan enflasyon hedefi.", institution: "TCMB / Ekonomi Yönetimi", announcedYear: 2018, status: "unverified", evidenceNote: "Enflasyon 2022'de yaklaşık %85'e yükseldi; hedef dönemsel olarak tutmadı.", sourceIds: ["tcmb", "tuik"] },
  { id: "pr-yildirim-canakkale", personId: "tr-yildirim", countryId: "TR", title: "Çanakkale Köprüsü'nün temelini atmak", description: "1915 Çanakkale Köprüsü'nün inşaatına başlamak.", institution: "Karayolları Genel Müdürlüğü", announcedYear: 2016, targetYear: 2017, status: "completed", evidenceNote: "Temel atma töreni 18 Mart 2017'de yapıldı; köprü halefi dönemde açıldı.", sourceIds: ["canakkale"] },
  { id: "pr-biden-iija", personId: "us-biden", countryId: "US", title: "Altyapı Yatırım ve İstihdam Yasası'nı (IIJA) geçirmek", description: "1,2 trilyon dolarlık altyapı paketini yasalaştırmak.", institution: "ABD Kongresi", announcedYear: 2021, status: "completed", evidenceNote: "Yasa 15 Kasım 2021'de imzalandı.", sourceIds: ["wp-us-iija"] },
  { id: "pr-biden-ira", personId: "us-biden", countryId: "US", title: "Enflasyonu Düşürme Yasası'nı (IRA) geçirmek", description: "İklim, enerji ve sağlık harcamalarını içeren yasayı çıkarmak.", institution: "ABD Kongresi", announcedYear: 2022, status: "completed", evidenceNote: "Yasa 16 Ağustos 2022'de imzalandı.", sourceIds: ["ira"] },
  { id: "pr-trump-wall", personId: "us-trump", countryId: "US", title: "ABD–Meksika sınır duvarını tamamlamak", description: "Sınır boyunca fiziksel bariyer inşası.", institution: "ABD İç Güvenlik Bakanlığı", announcedYear: 2016, status: "partial", evidenceNote: "Bazı kesimler inşa edildi; tamamlama iddiaları dönem sonunda tartışmalı kaldı.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-trump-usmca", personId: "us-trump", countryId: "US", title: "USMCA ticaret anlaşmasını yürürlüğe koymak", description: "NAFTA yerine USMCA müzakeresi ve onayı.", institution: "ABD Ticaret Temsilciliği", announcedYear: 2017, status: "completed", evidenceNote: "USMCA 1 Temmuz 2020'de yürürlüğe girdi.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-obama-aca", personId: "us-obama", countryId: "US", title: "Kapsamlı sağlık reformunu (ACA) yasalaştırmak", description: "2008 kampanya vaadi: herkes için sağlık sigortası reformu.", institution: "ABD Kongresi", announcedYear: 2008, status: "completed", evidenceNote: "Hasta Koruma ve Uygun Fiyatlı Bakım Yasası 2010'da imzalandı.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-bush-iraq-wmd", personId: "us-bush", countryId: "US", title: "Irak'taki kitle imha silahlarını bulmak", description: "2003 işgalinin gerekçesi olarak sunulan silah programlarını ortaya çıkarmak.", institution: "ABD Hükümeti", announcedYear: 2003, status: "cancelled", evidenceNote: "Resmi araştırmalar (Duelfer Raporu) stok programı bulamadı.", sourceIds: ["costsofwar"] },
  { id: "pr-schroeder-hartz", personId: "de-schroeder", countryId: "DE", title: "Hartz reformlarıyla işsizliği azaltmak", description: "Çalışma piyasası ve sosyal güvenlik reformları.", institution: "Almanya Federal Hükümeti", announcedYear: 2002, status: "completed", evidenceNote: "Reformlar 2003–2005 arasında yasalaştı; işsizlik geriledi.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-merkel-nuclear", personId: "de-merkel", countryId: "DE", title: "Nükleer enerjiden çıkış (Atomimitsizleşme)", description: "Tüm nükleer santralleri 2022'ye kadar kapatmak.", institution: "Almanya Federal Hükümeti", announcedYear: 2011, status: "completed", evidenceNote: "Son üç santral Nisan 2023'te kapatıldı.", sourceIds: ["energiewende"] },
  { id: "pr-scholz-climate-neutral", personId: "de-scholz", countryId: "DE", title: "2045'e kadar iklim nötrlüğü hedefini yasalaştırmak", description: "İklim Koruma Yasası ile bağlayıcı hedef.", institution: "Almanya Federal Hükümeti", announcedYear: 2021, status: "in-progress", evidenceNote: "Hedef yasayla sabitlendi; uygulama ara hedeflerle izleniyor.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-milei-inflation", personId: "ar-milei", countryId: "AR", title: "Enflasyonu düşürmek ve mali dengeyi sağlamak", description: "2023 kampanyasının merkez vaadi.", institution: "Arjantin Hükümeti", announcedYear: 2023, status: "in-progress", evidenceNote: "Aylık enflasyon 2024'te belirgin geriledi; yıllık oran hedefin altında.", sourceIds: ["indecon"] },
  { id: "pr-abe-abenomics", personId: "jp-abe", countryId: "JP", title: "Abenomik: deflasyondan çıkış ve %2 enflasyon hedefi", description: "Üç oklu ekonomik programın merkez hedefi.", institution: "Japonya Hükümeti / BOJ", announcedYear: 2012, targetYear: 2015, status: "partial", evidenceNote: "Hedef sürede tutmadı; enflasyon ancak görev sonrası dönemde %2'yi aştı.", sourceIds: ["japan-mof"] },
  { id: "pr-putin-sochi", personId: "ru-putin", countryId: "RU", title: "Sochi 2014 Kış Olimpiyatları'nı düzenlemek", description: "Kış olimpiyatlarına ev sahipliği.", institution: "Rusya Olimpiyat Komitesi", announcedYear: 2007, targetYear: 2014, status: "completed", evidenceNote: "Oyunlar Şubat 2014'te yapıldı.", sourceIds: ["sochi2014"] },
  { id: "pr-cameron-hs2", personId: "gb-cameron", countryId: "GB", title: "HS2 yüksek hızlı trenini tamamlamak", description: "Londra–Birmingham–Kuzey hattı.", institution: "Birleşik Krallık Ulaştırma Bakanlığı", announcedYear: 2012, status: "cancelled", evidenceNote: "Kuzey ayağı 2023'te iptal edildi; hat kısaltıldı.", sourceIds: ["hs2"] },
  { id: "pr-starmer-clean-energy", personId: "gb-starmer", countryId: "GB", title: "Temiz enerji 'süper gücü' olmak", description: "2030'a kadar temiz elektrik sistemi hedefi.", institution: "Birleşik Krallık Hükümeti", announcedYear: 2024, targetYear: 2030, status: "in-progress", evidenceNote: "Hükümet programında ilan edildi; ara kilometre taşları izleniyor.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-lula-amazon", personId: "br-lula", countryId: "BR", title: "Amazon ormansızlaşmasını azaltmak", description: "Yasadışı kesimle mücadele ve izleme.", institution: "Brezilya Çevre Bakanlığı", announcedYear: 2022, status: "in-progress", evidenceNote: "2023–2024 verilerinde ormansızlaşma oranlarında düşüş raporlandı (INPE).", sourceIds: ["ibge"] },
  { id: "pr-bolsonaro-pension", personId: "br-bolsonaro", countryId: "BR", title: "Emeklilik reformunu geçirmek", description: "Emeklilik sistemi reformu (daraltılmış kapsamla).", institution: "Brezilya Kongresi", announcedYear: 2018, status: "completed", evidenceNote: "Reform 2019'da kabul edildi.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-macron-olympics", personId: "fr-emmanuel-macron", countryId: "FR", title: "Paris 2024 Olimpiyat Oyunları'nı düzenlemek", description: "Yaz Olimpiyatları'na ev sahipliği.", institution: "Fransa Hükümeti / Paris 2024", announcedYear: 2017, targetYear: 2024, status: "completed", evidenceNote: "Oyunlar Temmuz–Ağustos 2024'te yapıldı.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-modi-chandrayaan", personId: "in-narendra-modi", countryId: "IN", title: "Ay'a yumuşak iniş yapmak (Chandrayaan-3)", description: "Hindistan uzay programının ay görevi.", institution: "ISRO", announcedYear: 2019, targetYear: 2023, status: "completed", evidenceNote: "Chandrayaan-3 Ağustos 2023'te ayın güney kutbu yakınlarına indi.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-xi-poverty", personId: "cn-si-cinping", countryId: "CN", title: "Aşırı yoksulluğu ortadan kaldırmak", description: "2021 hedefi olarak açıklanan yoksullukla mücadele kampanyası.", institution: "Çin Hükümeti", announcedYear: 2015, targetYear: 2021, status: "completed", evidenceNote: "Devlet 2021'de aşırı yoksulluğun ortadan kalktığını ilan etti.", sourceIds: ["wb"] },
  { id: "pr-albanese-emissions", personId: "au-anthony-albanese", countryId: "AU", title: "2030'a kadar emisyonları %43 azaltmak", description: "Paris hedefinin yasayla bağlayıcı hâle getirilmesi.", institution: "Avustralya Hükümeti", announcedYear: 2022, targetYear: 2030, status: "in-progress", evidenceNote: "İklim Değişikliği Yasası 2022'de kabul edildi.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-carney-carbon", personId: "ca-mark-carney", countryId: "CA", title: "Tüketici karbon vergisini kaldırmak", description: "2025 seçim vaadi.", institution: "Kanada Hükümeti", announcedYear: 2025, status: "completed", evidenceNote: "Tüketici karbon vergisi Nisan 2025'te kaldırıldı.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-sanchez-renewables", personId: "es-pedro-sanchez", countryId: "ES", title: "2030'a kadar yenilenebilir elektrik payını artırmak", description: "Ulusal enerji ve iklim planı hedefi.", institution: "İspanya Hükümeti", announcedYear: 2023, targetYear: 2030, status: "in-progress", evidenceNote: "Planda hedef yukarı revize edildi; yıllık ilerleme raporlanıyor.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-tusk-rule-of-law", personId: "pl-donald-tusk", countryId: "PL", title: "AB fonlarını serbest bıraktırmak ve yargı reformu", description: "2023 koalisyonunun AB ile ilişki vaadi.", institution: "Polonya Hükümeti", announcedYear: 2023, status: "partial", evidenceNote: "AB fonları aşamalı serbest bırakıldı; yargı reformları sürüyor.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-ramaphosa-electricity", personId: "za-cyril-ramaphosa", countryId: "ZA", title: "Elektrik kesintilerini (load-shedding) sona erdirmek", description: "Enerji arz krizine çözüm taahhüdü.", institution: "Güney Afrika Hükümeti / Eskom", announcedYear: 2022, status: "partial", evidenceNote: "2024'te kesintiler uzun süre durdu; arz güvenliği tamamen sağlanmış değil.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-sisi-new-capital", personId: "eg-abdulfettah-sisi", countryId: "EG", title: "Yeni idari başkenti inşa etmek", description: "Kahire'nin doğusunda yeni başkent projesi.", institution: "Mısır Hükümeti", announcedYear: 2015, status: "in-progress", evidenceNote: "Bakanlıkların taşınması başladı; proje fazlar hâlinde sürüyor.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-ruto-housing", personId: "ke-william-ruto", countryId: "KE", title: "Yılda 200.000 konut üretmek", description: "Konut programı taahhüdü.", institution: "Kenya Hükümeti", announcedYear: 2022, status: "in-progress", evidenceNote: "Konut vergisi ve projeler başladı; üretim hedefi tartışmalı.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-abiy-gerd", personId: "et-abiy-ahmed-ali", countryId: "ET", title: "GERD barajını tamamlamak", description: "Büyük Rönesans Barajı'nın tamamlanması.", institution: "Etiyopya Elektrik Kurumu", announcedYear: 2018, status: "in-progress", evidenceNote: "Türbinler kademeli devreye alındı.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-yunus-transition", personId: "bd-muhammed-yunus", countryId: "BD", title: "Geçiş takvimini açıklamak", description: "Geçiş hükümeti döneminde seçim ve reform takvimi taahhüdü.", institution: "Bangladeş Geçiş Hükümeti", announcedYear: 2024, status: "announced", evidenceNote: "Takvim tartışmaları sürüyor.", sourceIds: ["wiki-en-enc"] },
  { id: "pr-dissanayake-imf", personId: "lk-anura-kumara-dissanayake", countryId: "LK", title: "IMF programı çerçevesinde ekonomik istikrarı sürdürmek", description: "Borç yeniden yapılandırma ve istikrar programı.", institution: "Sri Lanka Hükümeti", announcedYear: 2024, status: "in-progress", evidenceNote: "Program gözden geçirmeleri tamamlandı.", sourceIds: ["wiki-en-enc"] },
];

// ---------------------------------------------------------------------------
// Merge worldwide expansion (scripts/world.json, generated by gen-world.py)
// Seed entries win on id conflicts; years dedupe by country+year, macro by country.
// ---------------------------------------------------------------------------
const worldPath = resolve(__dirname, "world.json");
if (existsSync(worldPath)) {
  const world = JSON.parse(readFileSync(worldPath, "utf8"));
  const addById = (arr, items) => {
    const seen = new Set(arr.map((x) => x.id));
    for (const it of items || []) if (!seen.has(it.id)) { arr.push(it); seen.add(it.id); }
  };
  addById(countries, world.countries);
  addById(parties, world.parties);
  addById(persons, world.persons);
  addById(terms, world.terms);
  addById(decisions, world.decisions);
  addById(sources, world.sources);
  { const seen = new Set(years.map((y) => `${y.countryId}/${y.year}`));
    const worldYearByKey = new Map((world.years || []).map((y) => [`${y.countryId}/${y.year}`, y]));
    for (const y of world.years || []) { const k = `${y.countryId}/${y.year}`; if (!seen.has(k)) { years.push(y); seen.add(k); } }
    // Fill WB tax/expenditure gaps on seed years from the matching world year.
    for (const y of years) {
      const wy = worldYearByKey.get(`${y.countryId}/${y.year}`);
      if (!wy) continue;
      if (y.economic.taxRevenuePctGDP == null && wy.economic.taxRevenuePctGDP != null) y.economic.taxRevenuePctGDP = wy.economic.taxRevenuePctGDP;
      if (y.economic.govExpenditurePctGDP == null && wy.economic.govExpenditurePctGDP != null) y.economic.govExpenditurePctGDP = wy.economic.govExpenditurePctGDP;
    } }
  { const seen = new Set(macro.map((m) => m.countryId));
    for (const m of world.macro || []) if (!seen.has(m.countryId)) { macro.push(m); seen.add(m.countryId); } }
  console.log(`Merged world.json: ${countries.length} countries, ${persons.length} persons, ${decisions.length} decisions, ${years.length} year-records.`);
}

// ---------------------------------------------------------------------------
// Validate referential integrity
// ---------------------------------------------------------------------------
const errs = [];
const countryIds = new Set(countries.map((c) => c.id));
const personIds = new Set(persons.map((p) => p.id));
const partyIds = new Set(parties.map((p) => p.id));
const sourceIds = new Set(sources.map((s) => s.id));

for (const p of parties) if (!countryIds.has(p.countryId)) errs.push(`party ${p.id} bad country ${p.countryId}`);
for (const p of persons) if (!countryIds.has(p.countryId)) errs.push(`person ${p.id} bad country`);
for (const t of terms) {
  if (!personIds.has(t.personId)) errs.push(`term ${t.id} bad person ${t.personId}`);
  if (!countryIds.has(t.countryId)) errs.push(`term ${t.id} bad country`);
  if (t.partyId && !partyIds.has(t.partyId)) errs.push(`term ${t.id} bad party ${t.partyId}`);
}
for (const y of years) {
  if (!countryIds.has(y.countryId)) errs.push(`year rec bad country ${y.countryId}`);
  if (y.headOfState && !personIds.has(y.headOfState)) errs.push(`year ${y.countryId}/${y.year} bad headOfState ${y.headOfState}`);
  if (y.headOfGovernment && !personIds.has(y.headOfGovernment)) errs.push(`year ${y.countryId}/${y.year} bad headOfGovernment ${y.headOfGovernment}`);
  for (const pid of y.rulingParties) if (!partyIds.has(pid)) errs.push(`year ${y.countryId}/${y.year} bad party ${pid}`);
  if (y.economic.sourceId && !sourceIds.has(y.economic.sourceId)) errs.push(`year ${y.countryId}/${y.year} bad eco source`);
  for (const si of y.spending) if (si.sourceId && !sourceIds.has(si.sourceId)) errs.push(`year ${y.countryId}/${y.year} bad spending source ${si.sourceId}`);
}
for (const d of decisions) {
  if (!countryIds.has(d.countryId)) errs.push(`decision ${d.id} bad country`);
  for (const a of d.actorIds) if (!personIds.has(a)) errs.push(`decision ${d.id} bad actor ${a}`);
  for (const sid of d.sourceIds) if (!sourceIds.has(sid)) errs.push(`decision ${d.id} bad source ${sid}`);
}
for (const m of macro) if (!countryIds.has(m.countryId)) errs.push(`macro bad country ${m.countryId}`);
for (const pr of promises) {
  if (!personIds.has(pr.personId)) errs.push(`promise ${pr.id} bad person ${pr.personId}`);
  for (const sid of pr.sourceIds) if (!sourceIds.has(sid)) errs.push(`promise ${pr.id} bad source ${sid}`);
}

if (errs.length) {
  console.error("DATA VALIDATION FAILED:");
  for (const e of errs) console.error("  - " + e);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Emit
// ---------------------------------------------------------------------------
// Attach portraits (if fetched) and Wikipedia links to persons.
for (const p of persons) {
  if (personImages[p.id]) p.images = personImages[p.id];
  const wikiTitle = { "us-trump": "Donald Trump" }[p.id] ?? p.name;
  if (!p.wikipedia) p.wikipedia = "https://en.wikipedia.org/wiki/" + encodeURIComponent(wikiTitle.replace(/ /g, "_"));
}

const dataset = {
  meta: {
    name: "Küresel Kamu Hesap Verebilirliği — Başlangıç Veri Seti",
    version: "1.0.0",
    currentYear: CURRENT_YEAR,
    generatedAt: new Date().toISOString(),
    disclaimer:
      "Bu, platformu gösteren bir BAŞLANGIÇ veri setidir. Makro değerler çok taraflı kurumlardan ve ulusal istatistik ofislerinden alınan yaklaşık yıllık değerlerdir (kaynaklara bakınız). Doğrudan kaynaklandırılamayan kategori bazlı harcama dökümleri 'tahmini' olarak işaretlenir veya dışarıda bırakılır. Katkıda bulunanlar verileri pull request ile genişletir ve düzeltir — hiçbir sayı, atıf yapılan kaynağı kontrol edilmeden nihai kabul edilmemelidir.",
  },
  countries,
  parties,
  persons,
  terms,
  years,
  decisions,
  promises,
  macro,
  sources,
};

writeFileSync(resolve(OUT, "dataset.json"), JSON.stringify(dataset, null, 2));
console.log(`Wrote dataset.json (${JSON.stringify(dataset).length} bytes) with ${countries.length} countries, ${persons.length} persons, ${decisions.length} decisions, ${years.length} year-records.`);
