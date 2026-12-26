# -*- coding: utf-8 -*-
"""Generate the worldwide expansion dataset (scripts/world.json) plus portraits.

Data sources (all public APIs):
  - REST Countries v3.1      : country list, Turkish names, capitals, flags, lat/lng, currencies
  - Wikidata SPARQL          : current heads of state/government (+ birth years, term starts)
  - Wikipedia (trwiki)       : Turkish lead paragraphs (country summaries, person bios)
  - World Bank API           : GDP, growth, inflation, debt, unemployment, revenue/expenditure
                               shares and spending-by-function ratios (health/education/defense/interest)
  - Wikipedia pageimages     : current portraits (free-licensed Commons files only)
  - Commons year categories  : "in office" era portraits for major-country leaders

Phases (argv[1]): data | photos | atstart | mps | all
Outputs: scripts/world.json, scripts/person-images.json, public/persons/*.jpg
Existing seed data (public/data/dataset.json) is never overwritten here;
scripts/build-data.mjs merges world.json with seed precedence.
"""
import json, re, subprocess, sys, time, unicodedata, urllib.parse, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from world_tables import MAJOR, EXTRA_TERMS  # noqa
from world_projects import DECS  # noqa

UA = "GlobalPublicAccountability/1.0 (open-source research platform; contact via GitHub)"
CURRENT_YEAR = 2026

CUR_TR = {
 "USD":"ABD doları","EUR":"Avro","GBP":"Sterlin","JPY":"Japon yeni","CHF":"İsviçre frangı",
 "CAD":"Kanada doları","AUD":"Avustralya doları","NZD":"Yeni Zelanda doları","CNY":"Çin yuanı",
 "HKD":"Hong Kong doları","SGD":"Singapur doları","INR":"Hindistan rupisi","PKR":"Pakistan rupisi",
 "BDT":"Bangladeş takası","LKR":"Sri Lanka rupisi","NPR":"Nepal rupisi","KRW":"Güney Kore wonu",
 "TRY":"Türk lirası","RUB":"Rus rublesi","BYN":"Belarus rublesi","UAH":"Ukrayna grivnası",
 "PLN":"Polonya zlotisi","CZK":"Çek korunası","HUF":"Macar forinti","SEK":"İsveç kronu",
 "NOK":"Norveç kronu","DKK":"Danimarka kronu","ISK":"İzlanda kronu","RON":"Rumen leyi",
 "BGN":"Bulgar levası","RSD":"Sırp dinarı","ALL":"Arnavutluk leki","MKD":"Kuzey Makedonya dinarı",
 "GEL":"Gürcü larisi","AMD":"Ermeni dramı","AZN":"Azerbaycan manatı","KZT":"Kazakistan tengesi",
 "UZS":"Özbekistan somu","TJS":"Tacikistan somonisi","KGS":"Kırgızistan somu","TMT":"Türkmenistan manatı",
 "AFN":"Afganistan afganisi","IRR":"İran riyali","IQD":"Irak dinarı","SAR":"Suudi Arabistan riyali",
 "AED":"BAE dirhemi","QAR":"Katar riyali","KWD":"Kuveyt dinarı","OMR":"Umman riyali",
 "BHD":"Bahreyn dinarı","JOD":"Ürdün dinarı","LBP":"Lübnan lirası","EGP":"Mısır lirası",
 "ILS":"Yeni İsrail şekeli","MAD":"Fas dirhemi","DZD":"Cezayir dinarı","TND":"Tunus dinarı",
 "LYD":"Libya dinarı","NGN":"Nijerya nairası","KES":"Kenya şilini","ZAR":"Güney Afrika randı",
 "GHS":"Gana sedisi","XOF":"Batı Afrika CFA frangı","XAF":"Orta Afrika CFA frangı","ETB":"Etiyopya birrı",
 "ARS":"Arjantin pesosu","BRL":"Brezilya reali","MXN":"Meksika pesosu","CLP":"Şili pesosu",
 "COP":"Kolombiya pesosu","PEN":"Peru solu","UYU":"Uruguay pesosu","PYG":"Paraguay guaranisi",
 "BOB":"Bolivya bolivyanosu","VES":"Venezuela bolivarı","IDR":"Endonezya rupisi","MYR":"Malezya ringiti",
 "THB":"Tayland bahtı","VND":"Vietnam dongu","PHP":"Filipin pesosu","MMK":"Myanmar kyatı",
 "KHR":"Kamboçya rieli","LAK":"Laos kipi","BND":"Brunei doları","MNT":"Moğolistan tugriki",
 "FJD":"Fiji doları","PGK":"Papua Yeni Gine kinası","TOP":"Tonga pa'angası","WST":"Samoa talası",
 "VUV":"Vanuatu vatusu","GYD":"Guyana doları","JMD":"Jamaika doları","TTD":"Trinidad ve Tobago doları",
 "BBD":"Barbados doları","BSD":"Bahamalar doları","BZD":"Belize doları","GTQ":"Guatemala ketzali",
 "HNL":"Honduras lempirası","NIO":"Nikaragua kordobası","CRC":"Kosta Rika kolonu","PAB":"Panama balboası",
 "DOP":"Dominik pesosu","CUP":"Küba pesosu","HTG":"Haiti gurdu","SRD":"Surinam doları",
 "XCD":"Doğu Karayipler doları","AWG":"Aruba florini","BMD":"Bermuda doları","KYD":"Cayman Adaları doları",
 "FKP":"Falkland Adaları sterlini","SHP":"Saint Helena sterlini","MUR":"Mauritius rupisi",
 "SZL":"Svaziland lilangeni","LSL":"Lesotho lotisi","NAD":"Namibya doları","ZMW":"Zambiya kwachası",
 "MWK":"Malavi kwachası","MZN":"Mozambik metikali","AOA":"Angola kwanzası","BIF":"Burundi frangı",
 "DJF":"Cibuti frangı","ERN":"Eritre nakfası","SSP":"Güney Sudan lirası","SDG":"Sudan lirası",
 "SOS":"Somali şilini","UGX":"Uganda şilini","TZS":"Tanzanya şilini","RWF":"Ruanda frangı",
 "KMF":"Komor frangı","MGA":"Madagaskar ariarisi","SCR":"Seyşeller rupisi","STN":"São Tomé dobrası",
 "CVE":"Yeşil Burun Adaları eskudosu","GMD":"Gambiya dalasisi","GNF":"Gine frangı","LRD":"Liberya doları",
 "SLE":"Sierra Leone leonesi","MRU":"Moritanya ukiyası","CDF":"Kongo frangı","XKX":"Kosova avrosu",
 "GGP":"Guernsey sterlini","JEP":"Jersey sterlini","IMP":"Man Adası sterlini","GIP":"Cebelitarık sterlini",
}
REGION_TR = {"Europe":"Avrupa","Asia":"Asya","Americas":"Amerika","Africa":"Afrika","Oceania":"Okyanusya","Antarctic":"Antarktika"}

# ---------------------------------------------------------------- helpers
def fold(s: str) -> str:
    s = s.replace("ı", "i").replace("İ", "I")
    s = unicodedata.normalize("NFKD", s)
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    return s.lower()

def slugify(s: str) -> str:
    s = fold(s)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:44].strip("-")

def norm_name(s: str) -> str:
    return re.sub(r"\s+", " ", fold(s).replace(".", "")).strip()

def tokens(s: str):
    return [t for t in norm_name(s).split(" ") if t]

_HOST_CACHE = {}
# Wikimedia anycast frontend (stable); used only as a last-resort --resolve
# target when the sandbox DNS resolver throttles bursts of lookups.
_SEED_IPS = {
    "tr.wikipedia.org": "198.35.26.224", "en.wikipedia.org": "198.35.26.224",
    "upload.wikimedia.org": "198.35.26.240", "commons.wikimedia.org": "198.35.26.224",
    "www.wikidata.org": "198.35.26.224", "thumb.wikimedia.org": "198.35.26.224",
}
def resolve_host(host):
    if host in _HOST_CACHE: return _HOST_CACHE[host]
    import socket
    for delay in (0, 4, 12):
        if delay: time.sleep(delay)
        try:
            infos = socket.getaddrinfo(host, 443, socket.AF_INET)
            ip = infos[0][4][0]
            _HOST_CACHE[host] = ip
            return ip
        except Exception:
            continue
    ip = _SEED_IPS.get(host)
    if ip: _HOST_CACHE[host] = ip
    return ip

def _curl_get(url, raw):
    args = ["curl", "-sL", "--max-time", "90", "-A", UA]
    try:
        host = urllib.parse.urlparse(url).hostname or ""
        if host.endswith("wikipedia.org") or host.endswith("wikimedia.org") or host == "www.wikidata.org":
            ip = resolve_host(host)
            if ip: args += ["--resolve", f"{host}:443:{ip}"]
    except Exception:
        pass
    args.append(url)
    last_err = None
    for attempt in range(2):
        try:
            r = subprocess.run(args, capture_output=True, timeout=150)
            if r.returncode == 0 and r.stdout:
                if raw: return r.stdout
                doc = json.loads(r.stdout.decode("utf-8", "replace"))
                if isinstance(doc, dict) and doc.get("error"):
                    raise RuntimeError(f"api error: {doc['error'].get('code')}")
                return doc
            last_err = RuntimeError(f"curl rc={r.returncode}")
        except Exception as e:
            last_err = e
        if attempt == 0: time.sleep(3)
    raise last_err

def http_get(url, params=None, timeout=60, retries=3, raw=False):
    if params:
        url = url + "?" + urllib.parse.urlencode(params, doseq=True)
    _host = urllib.parse.urlparse(url).hostname or ""
    if _host.endswith("wikipedia.org") or _host.endswith("wikimedia.org") or _host == "www.wikidata.org":
        # Go straight to curl+--resolve for Wikimedia hosts: the sandbox DNS
        # throttles lookup bursts from urllib, while --resolve needs no DNS.
        try:
            return _curl_get(url, raw)
        except Exception:
            pass  # fall through to urllib attempts
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data = r.read()
            return data if raw else json.loads(data.decode("utf-8", "replace"))
        except urllib.error.HTTPError as e:
            last = e
            if e.code in (429, 500, 502, 503, 504) and attempt < retries - 1:
                time.sleep([10, 30, 60, 120, 180][min(attempt, 4)]); continue
            raise
        except Exception as e:  # noqa
            last = e
            if attempt < retries - 1:
                time.sleep([1, 3, 7, 15, 30][min(attempt, 4)]); continue
            # urllib sometimes hits transient DNS failures in this sandbox while
            # curl succeeds — fall back to curl once before giving up.
            try:
                return _curl_get(url, raw)
            except Exception:
                raise last
    raise last

def http_post_json(url, data_dict, timeout=120):
    data = urllib.parse.urlencode(data_dict).encode()
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA,
        "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))

def strip_html(s):
    if not s: return ""
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", s).strip()

def clean_bio(text, limit=480):
    if not text: return ""
    t = re.sub(r"\s+", " ", text).strip()
    t = re.sub(r"^Bu madde[^.]*\.", "", t).strip()
    if len(t) <= limit: return t
    cut = t[:limit]
    idx = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    return (cut[:idx + 1] if idx > 120 else cut).strip()

def chunks(seq, n):
    for i in range(0, len(seq), n):
        yield seq[i:i + n]

def year_of(dt):
    if not dt: return None
    m = re.search(r"(-?\d{3,4})", str(dt))
    return int(m.group(1)) if m else None

# ---------------------------------------------------------------- wikipedia batches
def wiki_extracts(wiki, titles):
    """titles: list[str] -> {title: extract} for existing pages (batch 20)."""
    out = {}
    lang = wiki[:-4] if wiki.endswith("wiki") else wiki
    base = f"https://{lang}.wikipedia.org/w/api.php"
    for batch in chunks(titles, 20):
        try:
            d = http_get(base, {"action": "query", "prop": "extracts", "explaintext": 1, "exintro": 1,
                                "redirects": 1, "format": "json", "titles": "|".join(batch)}, timeout=60, retries=5)
        except Exception as e:
            print(f"  [wiki] {wiki} extract batch failed: {e}", flush=True); continue
        pages = (d.get("query") or {}).get("pages") or {}
        norm = {}
        for item in (d.get("query") or {}).get("normalized") or []:
            norm[item.get("to")] = item.get("from")
        for p in pages.values():
            if "missing" in p: continue
            title = p.get("title")
            ex = clean_bio(p.get("extract") or "")
            if ex: out[title] = ex
        time.sleep(0.5)
    return out

def wiki_pageimages(wiki, titles):
    """Requested title -> merged imageinfo dict (with thumburl).

    Two-step because prop=pageimages|imageinfo suppresses imageinfo:
    step 1 gets the lead-image thumbnail (filename), step 2 gets
    Commons imageinfo (license/credit/date/thumb) for that file.
    """
    lang = wiki[:-4] if wiki.endswith("wiki") else wiki
    base = f"https://{lang}.wikipedia.org/w/api.php"

    def alias_map(d):
        alias = {}
        for item in (d.get("query") or {}).get("normalized") or []:
            alias[item.get("from")] = item.get("to")
        for item in (d.get("query") or {}).get("redirects") or []:
            alias[item.get("from")] = item.get("to")
        def resolve(t, seen=None):
            seen = seen or set()
            while t in alias and t not in seen:
                seen.add(t); t = alias[t]
            return t
        return resolve

    # step 1: lead image filename per requested title
    file_by_req = {}   # requested -> (File title, thumbnail url)
    for batch in chunks(titles, 40):
        try:
            d = http_get(base, {"action": "query", "prop": "pageimages", "piprop": "thumbnail",
                                "pithumbsize": 640, "redirects": 1, "format": "json",
                                "titles": "|".join(batch)}, timeout=60, retries=5)
        except Exception as e:
            print(f"  [wiki] {wiki} pageimages(step1) failed: {e}", flush=True); continue
        resolve = alias_map(d)
        by_final = {}
        for pg in (d.get("query") or {}).get("pages", {}).values():
            th = pg.get("thumbnail") or {}
            src = th.get("source") or ""
            if src and pg.get("title"):
                parts = urllib.parse.urlparse(src).path.split("/")
                if "thumb" in parts:
                    ti = parts.index("thumb")
                    fname = parts[ti + 3] if len(parts) > ti + 3 else parts[-1]
                else:
                    fname = parts[-1] if parts else ""
                fname = urllib.parse.unquote(fname)
                if fname: by_final[pg["title"]] = (f"File:{fname}", src)
        for req_title in batch:
            fin = resolve(req_title)
            hit = by_final.get(fin) or by_final.get(req_title)
            if hit: file_by_req[req_title] = hit
        time.sleep(1.2)
    if not file_by_req:
        return {}
    # step 2: imageinfo for the files
    file_titles = sorted({v[0] for v in file_by_req.values()})
    thumb_by_file = {}
    for batch in chunks(file_titles, 40):
        try:
            d = http_get(base, {"action": "query", "prop": "imageinfo",
                                "iiprop": "url|size|extmetadata|timestamp", "iiurlwidth": 640,
                                "redirects": 1, "format": "json", "titles": "|".join(batch)}, timeout=60, retries=5)
        except Exception as e:
            print(f"  [wiki] {wiki} imageinfo(step2) failed: {e}", flush=True); continue
        resolve = alias_map(d)
        by_final = {}
        for pg in (d.get("query") or {}).get("pages", {}).values():
            ii = (pg.get("imageinfo") or [{}])[0]
            if ii.get("thumburl") and pg.get("title"):
                by_final[pg["title"]] = ii
        for req_title in batch:
            fin = resolve(req_title)
            hit = by_final.get(fin) or by_final.get(req_title)
            if hit: thumb_by_file[req_title] = hit
        time.sleep(1.2)
    out = {}
    for req_title, (ftitle, thumbsrc) in file_by_req.items():
        ii = dict(thumb_by_file.get(ftitle) or {})
        if not ii.get("thumburl"):
            # fall back to Commons Special:FilePath thumbnail (640px) for the file
            fname = ftitle[5:] if ftitle.startswith("File:") else ftitle
            ii["thumburl"] = "https://commons.wikimedia.org/wiki/Special:FilePath/" + urllib.parse.quote(fname) + "?width=640"
            ii.setdefault("title", ftitle)
            if not ii.get("descriptionurl"):
                ii["descriptionurl"] = "https://commons.wikimedia.org/wiki/" + urllib.parse.quote("File:" + fname.replace(" ", "_"))
        if ii.get("thumburl"):
            ii.setdefault("title", ftitle)
            out[req_title] = ii
    return out

def wikidata_sitelinks(qids, wiki):
    out = {}
    for batch in chunks(qids, 50):
        try:
            d = http_get("https://www.wikidata.org/w/api.php",
                         {"action": "wbgetentities", "ids": "|".join(batch), "props": "sitelinks",
                          "sitefilter": wiki, "format": "json"}, timeout=60)
        except Exception as e:
            print(f"  [wd] sitelinks {wiki} failed: {e}", flush=True); continue
        for q, ent in (d.get("entities") or {}).items():
            sl = (ent.get("sitelinks") or {}).get(wiki)
            if sl and sl.get("title"): out[q] = sl["title"]
        time.sleep(0.1)
    return out

# ---------------------------------------------------------------- title mapping (EN/TR position label -> TR title)
def title_tr(pos_label, role, hos_is_monarch=False):
    lab = fold(pos_label or "")
    if role == "hos":
        if "kralice" in lab or "queen" in lab: return "Kraliçe"
        if "kral" in lab or "king" in lab or "monarch" in lab: return "Kral"
        if "imparator" in lab or "emperor" in lab: return "İmparator"
        if "sultan" in lab: return "Sultan"
        if "papa" in lab or "pope" in lab: return "Papa"
        if "co-prince" in lab or "eş-prens" in lab or "es-prens" in lab: return "Eş-Prens"
        if "captain regent" in lab or "kaptan" in lab: return "Kaptan-Naip"
        if "cumhurbaskani" in lab or "president" in lab or "baskani" in lab: return "Cumhurbaşkanı"
        return "Devlet Başkanı"
    # head of government
    if "sansolye" in lab or "chancellor" in lab: return "Şansölye"
    if "basbakan" in lab or "prime minister" in lab or "premier" in lab: return "Başbakan"
    if "cumhurbaskani" in lab or "president" in lab: return "Başkan"
    if hos_is_monarch: return "Başbakan"
    return "Başkan"

def gov_system_from_text(text, fallback=""):
    t = fold(text or "")
    bits = []
    if "federal" in t: bits.append("Federal")
    if "parlamenter" in t: bits.append("parlamenter")
    if "başkanlık" in t: bits.append("başkanlık")
    if "yarı başkanlık" in t or "yari baskanlik" in t: bits = ["Yarı başkanlık"]
    if "anayasal monarşi" in t or "anayasal monarsi" in t: return "Anayasal monarşi"
    if "mutlak monarşi" in t or "mutlak monarsi" in t: return "Mutlak monarşi"
    if "monarşi" in t or "monarsi" in t or "krallık" in t: return "Monarşi"
    if "cumhuriyet" in t:
        s = " ".join(bits).strip()
        return (("Federal " if "Federal" in bits else "") + ("parlamenter " if "parlamenter" in bits else "")
                + ("başkanlık " if "başkanlık" in bits else "") + "cumhuriyet").strip().capitalize()
    return fallback

# ---------------------------------------------------------------- main data phase
def load_seed():
    ds_path = ROOT / "public/data/dataset.json"
    ds = json.loads(ds_path.read_text(encoding="utf-8")) if ds_path.exists() else {}
    persons_by_country = {}
    for p in ds.get("persons", []):
        persons_by_country.setdefault(p.get("countryId"), []).append(p)
    parties = ds.get("parties", [])
    return ds, persons_by_country, parties

def seed_person_match(country_id, name, persons_by_country):
    cands = persons_by_country.get(country_id) or []
    if not cands: return None
    nn = norm_name(name); tk = tokens(name)
    for p in cands:
        if norm_name(p["name"]) == nn: return p
    if len(tk) >= 2:
        for p in cands:
            pt = tokens(p["name"])
            if len(pt) >= 2 and pt[0] == tk[0] and pt[-1] == tk[-1]:
                return p
    return None

def sparql_heads(prop):
    q = f"""
SELECT ?c ?iso2 ?person ?personLabel ?birth ?start ?end WHERE {{
  ?c wdt:P31 wd:Q6256; wdt:P297 ?iso2; p:{prop} ?st.
  ?st ps:{prop} ?person.
  OPTIONAL {{ ?st pq:P580 ?start }}
  OPTIONAL {{ ?st pq:P582 ?end }}
  OPTIONAL {{ ?person wdt:P569 ?birth }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "tr,en" }}
}}"""
    d = http_post_json("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, timeout=180)
    rows = []
    for b in d.get("results", {}).get("bindings", []):
        def v(k):
            x = b.get(k); return x.get("value") if x else None
        rows.append({
            "country_qid": v("c").rsplit("/", 1)[-1] if v("c") else None,
            "iso2": v("iso2"), "qid": v("person").rsplit("/", 1)[-1] if v("person") else None,
            "label": v("personLabel"), "birth": year_of(v("birth")),
            "start": year_of(v("start")), "end": year_of(v("end")),
        })
    return rows

def current_positions(qids):
    """qid -> list of (pos_label, start_year) for current P39 positions."""
    out = {}
    for batch in chunks(qids, 80):
        vals = " ".join(f"wd:{q}" for q in batch)
        q = f"""
SELECT ?person ?posLabel ?start ?end WHERE {{
  VALUES ?person {{ {vals} }}
  ?person p:P39 ?st. ?st ps:P39 ?pos.
  OPTIONAL {{ ?st pq:P580 ?start }}
  OPTIONAL {{ ?st pq:P582 ?end }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "tr,en" }}
}}
LIMIT 5000"""
        try:
            d = http_post_json("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, timeout=180)
        except Exception as e:
            print(f"  [wd] positions batch failed: {e}", flush=True); continue
        for b in d.get("results", {}).get("bindings", []):
            pq = (b.get("person") or {}).get("value", "").rsplit("/", 1)[-1]
            end = year_of((b.get("end") or {}).get("value"))
            if end and end < CURRENT_YEAR: continue
            lab = (b.get("posLabel") or {}).get("value") or ""
            st = year_of((b.get("start") or {}).get("value"))
            out.setdefault(pq, []).append((lab, st))
        time.sleep(3.0)
    return out

def pick_current(rows):
    """rows for one (country, role): prefer no-end with latest start."""
    live = [r for r in rows if not r["end"] or r["end"] >= CURRENT_YEAR]
    pool = live or rows
    pool.sort(key=lambda r: (r["start"] or 0), reverse=True)
    return pool

def rest_countries():
    # REST Countries v3.1 was deprecated; use its underlying open dataset
    # (mledoze/countries on GitHub — same schema incl. tur translations & flags).
    d = http_get("https://raw.githubusercontent.com/mledoze/countries/master/dist/countries.json", timeout=120)
    out = []
    for c in d:
        cca2 = c.get("cca2") or ""
        if len(cca2) != 2 or cca2 == "AQ": continue
        if not (c.get("unMember") or c.get("independent")): continue
        out.append(c)
    return out

def wb_series(iso3_codes, indicator, date_from=2015, date_to=2025):
    """-> {iso3: {year: value}}"""
    out = {}
    for batch in chunks(iso3_codes, 55):
        url = ("https://api.worldbank.org/v2/country/" + ";".join(batch) +
               f"/indicator/{indicator}?format=json&per_page=20000&date={date_from}:{date_to}")
        try:
            d = http_get(url, timeout=120)
        except Exception as e:
            print(f"  [wb] {indicator} failed: {e}", flush=True); continue
        if not isinstance(d, list) or len(d) < 2: continue
        for row in d[1] or []:
            if row.get("value") is None: continue
            code = row.get("countryiso3code")
            try: yr = int(row.get("date"))
            except Exception: continue
            out.setdefault(code, {})[yr] = float(row["value"])
        time.sleep(0.2)
    return out

WB_INDS = {
    "gdp": "NY.GDP.MKTP.CD", "gdppc": "NY.GDP.PCAP.CD", "growth": "NY.GDP.MKTP.KD.ZG",
    "infl": "FP.CPI.TOTL.ZG", "debt": "GC.DOD.TOTL.GD.ZS", "unemp": "SL.UEM.TOTL.ZS",
    "rev": "GC.REV.TOTL.GD.ZS", "exp": "GC.XPN.TOTL.GD.ZS",
    "health": "SH.XPD.GHED.GD.ZS", "edu": "SE.XPD.TOTL.GD.ZS",
    "def": "MS.MIL.XPND.GD.ZS", "interest": "GC.XPN.INT.TOTL.GD.ZS",
    "fx": "PA.NUS.FCRF",
}

def fmt_money(v):
    if v is None: return "?"
    if v >= 1e12: s = f"{v/1e12:.2f} trilyon"
    elif v >= 1e9: s = f"{v/1e9:.1f} milyar"
    elif v >= 1e6: s = f"{v/1e6:.0f} milyon"
    else: s = f"{v:,.0f}"
    return s.replace(".", ",").replace(",0 ", " ").replace(",00", "")

def data_phase():
    ds, seed_persons_by_country, seed_parties = load_seed()
    seed_party_by_id = {p["id"]: p for p in seed_parties}
    seed_party_by_cc_name = {}
    for p in seed_parties:
        seed_party_by_cc_name[(p.get("countryId"), norm_name(p.get("name", "")))] = p

    print("[1/6] REST Countries ...", flush=True)
    rcl = rest_countries()
    rc_by_iso2 = {}
    for c in rcl:
        rc_by_iso2[c["cca2"]] = c
    print(f"  countries: {len(rcl)}", flush=True)

    print("[2/6] Wikidata heads of state/government ...", flush=True)
    hos_rows = pick_current(sparql_heads("P35")) if False else sparql_heads("P35")
    hog_rows = sparql_heads("P6")
    print(f"  hos rows {len(hos_rows)}, hog rows {len(hog_rows)}", flush=True)

    def group(rows):
        g = {}
        for r in rows:
            if r.get("iso2") and r.get("qid") and r.get("label"):
                g.setdefault(r["iso2"], []).append(r)
        return g
    hos_g, hog_g = group(hos_rows), group(hog_rows)

    # current persons per country/role (may be multiple persons: co-heads)
    heads = {}  # (iso2, role) -> [rows current]
    for iso, rows in hos_g.items(): heads[(iso, "hos")] = pick_current(rows)
    for iso, rows in hog_g.items(): heads[(iso, "hog")] = pick_current(rows)
    # keep only rows that are "live" if any live exists
    def live_only(rows):
        live = [r for r in rows if not r["end"] or r["end"] >= CURRENT_YEAR]
        return live if live else rows[:1]
    for k in list(heads): heads[k] = live_only(heads[k])
    all_qids = sorted({r["qid"] for rows in heads.values() for r in rows})
    live_qids = [q for q in all_qids if not any(r["qid"] == q and r["end"] and r["end"] < CURRENT_YEAR for rows in heads.values() for r in rows)]
    print(f"  head persons (wd): {len(all_qids)}", flush=True)

    print("[3/6] Wikidata current positions (titles/starts) ...", flush=True)
    positions = current_positions(all_qids)

    print("[4/6] Sitelinks + Turkish extracts ...", flush=True)
    tr_titles = wikidata_sitelinks(all_qids, "trwiki")
    en_titles = wikidata_sitelinks(all_qids, "enwiki")
    # fix possible duplicate-name mapping by qid is preserved via dicts above

    # country TR summaries from trwiki (by TR common name)
    country_tr_title = {}
    for c in rcl:
        nm = ((c.get("translations") or {}).get("tur") or {}).get("common") or (c.get("name") or {}).get("common")
        if nm: country_tr_title[c["cca2"]] = nm
    c_extracts = wiki_extracts("trwiki", sorted(set(country_tr_title.values())))

    persons = []           # generated person records (non-seed)
    person_id_by_qid = {}  # qid -> app person id (seed or generated)
    person_meta = {}       # app id -> dict(name, countryId, born, trTitle, enTitle, seed)
    used_ids = set()
    roles = {}             # iso2 -> {hos: id, hog: id, vp: id, mayor: id, big: id, hos_start, hog_start}
    role_start = {}        # (iso2, role) -> startYear

    def new_person_id(iso2, name):
        base = f"{iso2.lower()}-{slugify(name) or 'person'}"
        pid, i = base, 2
        while pid in used_ids:
            pid = f"{base}-{i}"; i += 1
        used_ids.add(pid)
        return pid

    # --- heads first ---
    qid_info = {}  # qid -> (iso2, name, birth)
    for (iso, role), rows in sorted(heads.items()):
        if iso not in rc_by_iso2: continue
        maj = MAJOR.get(iso, {})
        for r in rows:
            qid, name = r["qid"], r["label"].strip()
            qid_info.setdefault(qid, (iso, name, r.get("birth") or next((x.get("birth") for rows2 in heads.values() for x in rows2 if x["qid"] == qid and x.get("birth")), None)))
            # resolve app id
            if (qid, iso) in person_id_by_qid:
                pid = person_id_by_qid[(qid, iso)]
            else:
                sp = seed_person_match(iso, name, seed_persons_by_country)
                if sp:
                    pid = sp["id"]; person_id_by_qid[(qid, iso)] = pid
                    person_meta[pid] = dict(name=sp["name"], countryId=iso, born=sp.get("born"),
                                            trTitle=tr_titles.get(qid), enTitle=en_titles.get(qid), seed=True, qid=qid)
                else:
                    pid = new_person_id(iso, name); person_id_by_qid[(qid, iso)] = pid
                    person_meta[pid] = dict(name=name, countryId=iso, born=str(r["birth"]) if r.get("birth") else None,
                                            trTitle=tr_titles.get(qid), enTitle=en_titles.get(qid), seed=False, qid=qid)
            # positions of this person
            pos_list = positions.get(qid) or []
            # role title + start
            maj_title = maj.get("hos" if role == "hos" else "hog")
            hos_monarch = (maj.get("hos") in ("Kral", "Kraliçe", "İmparator", "Sultan", "Emir"))
            # choose matching position: prefer labels suggesting the office
            pos_lab, pos_start = None, None
            for lab, st in pos_list:
                fl = fold(lab)
                if role == "hos" and any(k in fl for k in ("president", "cumhurbaskani", "king", "queen", "kral", "emperor", "sultan", "emir", "pope", "papa", "monarch", "chairman of the standing", "head of state")):
                    pos_lab, pos_start = lab, st; break
                if role == "hog" and any(k in fl for k in ("prime minister", "basbakan", "chancellor", "sansolye", "premier", "president", "cumhurbaskani")):
                    pos_lab, pos_start = lab, st; break
            if not pos_lab and pos_list:
                # earliest-start current position as fallback signal
                cand = sorted(pos_list, key=lambda x: (x[1] or 0), reverse=True)
                pos_lab, pos_start = cand[0]
            start_year = pos_start or r.get("start")
            title = maj_title or title_tr(pos_lab or "", role, hos_monarch)
            rr = roles.setdefault(iso, {})
            key = role
            if key not in rr:
                rr[key] = pid
                rr[key + "_title"] = title
                rr[key + "_start"] = start_year
                role_start[(iso, role)] = start_year
            # store term candidates on meta (one per role with title/start/row)
            m = person_meta[pid]
            m.setdefault("role_terms", {})[role] = dict(title=title, start=start_year, stmt_start=r.get("start"))

    # --- hand persons: VP / mayors (majors) ---
    def add_hand_person(iso, name, title, start_year, rolekey):
        # dedupe by normalized name+country against existing generated/seed
        sp = seed_person_match(iso, name, seed_persons_by_country)
        if sp:
            pid = sp["id"]
            person_meta.setdefault(pid, dict(name=sp["name"], countryId=iso, born=sp.get("born"), trTitle=None, enTitle=None, seed=True))
        else:
            # generated match?
            pid = None
            for ex_id, meta in person_meta.items():
                if meta.get("countryId") == iso and norm_name(meta.get("name", "")) == norm_name(name):
                    pid = ex_id; break
            if not pid:
                pid = new_person_id(iso, name)
                person_meta[pid] = dict(name=name, countryId=iso, born=None, trTitle=name, enTitle=name, seed=False, qid=None)
                persons.append(pid)  # mark for creation later (order set)
        roles.setdefault(iso, {})
        if rolekey not in roles[iso]:
            roles[iso][rolekey] = pid
            roles[iso][rolekey + "_title"] = title
            roles[iso][rolekey + "_start"] = start_year
            role_start[(iso, rolekey)] = start_year
        person_meta[pid].setdefault("role_terms", {})[rolekey] = dict(title=title, start=start_year, stmt_start=start_year)
        return pid

    for iso, maj in MAJOR.items():
        if iso not in rc_by_iso2: continue
        if maj.get("vp"):
            nm, yr, tt = maj["vp"]; add_hand_person(iso, nm, tt, yr, "vp")
        if maj.get("mayor"):
            nm, yr, tt = maj["mayor"]; add_hand_person(iso, nm, tt, yr, "mayor")
        if maj.get("big"):
            nm, yr, tt = maj["big"]; add_hand_person(iso, nm, tt, yr, "big")

    # bios for generated persons (trwiki extract by title)
    print("  trwiki bios ...", flush=True)
    gen_ids = [pid for pid, m in person_meta.items() if not m.get("seed")]
    bio_titles = {}
    for pid in gen_ids:
        m = person_meta[pid]
        t = m.get("trTitle") or m.get("name")
        if t: bio_titles[pid] = t
    extracts = wiki_extracts("trwiki", sorted(set(bio_titles.values())))
    # enwiki titles for hand persons that lacked trwiki: still need photos later; bio stays template (Turkish UI)

    # --- build person records ---
    out_persons = []
    for pid in gen_ids:
        m = person_meta[pid]
        iso = m["countryId"]
        cname = country_tr_title.get(iso) or ((rc_by_iso2.get(iso, {}).get("name") or {}).get("common") or iso)
        bio = extracts.get(bio_titles.get(pid, ""), "")
        if not bio or len(bio) < 40:
            rt = m.get("role_terms") or {}
            first = next(iter(rt.values()), {}) if rt else {}
            tt = first.get("title", "siyasetçi")
            sy = first.get("start")
            born_part = f" ({m['born']})" if m.get("born") else ""
            bio = f"{m['name']}{born_part}, {cname} {tt} olarak görev yapmaktadır." + (f" Görev başlangıcı: {sy}." if sy else "")
        rec = {"id": pid, "name": m["name"], "countryId": iso, "bio": bio}
        if m.get("born"): rec["born"] = str(m["born"])
        # wikipedia link (tr preferred)
        wt = m.get("trTitle") or m.get("enTitle")
        if wt:
            wiki = "tr" if m.get("trTitle") else "en"
            rec["wikipedia"] = f"https://{wiki}.wikipedia.org/wiki/" + urllib.parse.quote(wt.replace(" ", "_"))
        out_persons.append(rec)
    # also register seed-matched persons' wiki titles are unnecessary (seed keeps its own)

    # --- parties ---
    out_parties = []
    party_id_by_key = {}   # (iso2, suffix) -> app party id
    party_name_by_id = {}
    for p in seed_parties:
        party_name_by_id[p["id"]] = p.get("name", p["id"])
    def resolve_party(iso, suffix, name=None, abbr=None, ideology=None, color=None):
        if not suffix: return None
        if (iso, suffix) in party_id_by_key: return party_id_by_key[(iso, suffix)]
        if suffix in seed_party_by_id and seed_party_by_id[suffix].get("countryId") == iso:
            party_id_by_key[(iso, suffix)] = suffix; return suffix
        # name match against seed parties of this country
        if name:
            sp = seed_party_by_cc_name.get((iso, norm_name(name)))
            if sp:
                party_id_by_key[(iso, suffix)] = sp["id"]; return sp["id"]
        pid = f"{iso.lower()}-{suffix}"
        i = 2
        existing = {p["id"] for p in out_parties} | set(seed_party_by_id)
        while pid in existing:
            pid = f"{iso.lower()}-{suffix}-{i}"; i += 1
        rec = {"id": pid, "countryId": iso, "name": name or suffix, "color": color or "#64748b"}
        if abbr: rec["abbreviation"] = abbr
        if ideology: rec["ideology"] = ideology
        out_parties.append(rec); party_name_by_id[pid] = rec["name"]
        party_id_by_key[(iso, suffix)] = pid
        return pid

    for iso, maj in MAJOR.items():
        for (suffix, nm, abbr, ideo, color) in (maj.get("parties") or []):
            resolve_party(iso, suffix, nm, abbr, ideo, color)

    # --- terms ---
    out_terms = []
    def add_term(pid, iso, rolekey, title, start_year, party_id=None, note=None):
        if not title: return
        tid = f"t-{pid}-{rolekey}"
        rec = {"id": tid, "personId": pid, "countryId": iso, "position": title,
               "startYear": int(start_year) if start_year else 2022}
        if party_id: rec["partyId"] = party_id
        if note: rec["note"] = note
        # dedupe: same person+position+start
        for t in out_terms:
            if t["personId"] == pid and t["position"] == title and t["startYear"] == rec["startYear"]:
                return
        out_terms.append(rec)

    for pid, m in person_meta.items():
        iso = m["countryId"]; maj = MAJOR.get(iso, {})
        rt = m.get("role_terms") or {}
        if m.get("seed"):
            # seed hos/hog terms already exist (EXTRA_TERMS covers party chairs);
            # still emit hand-added vp/mayor roles if a seed person matched one.
            rt = {k: v for k, v in rt.items() if k in ("vp", "mayor", "big")}
            if not rt: continue
        # hos/hog merge when same person & same title
        done = set()
        for role in ("hos", "hog", "vp", "mayor", "big"):
            if role not in rt or role in done: continue
            info = rt[role]
            title = info["title"]; start = info.get("start") or info.get("stmt_start")
            note = None if (info.get("start") or info.get("stmt_start")) else "Başlangıç yılı yaklaşık (Wikidata kaydı)."
            party = None
            if role == "hos" and maj.get("hosp"): party = resolve_party(iso, maj["hosp"])
            if role == "hog" and maj.get("hogp"): party = resolve_party(iso, maj["hogp"])
            if role in ("vp", "mayor", "big") and maj.get("hogp"): party = resolve_party(iso, maj["hogp"])
            add_term(pid, iso, role, title, start, party, note)
            # party-leader extra term
            pl_year = maj.get("hogpl") if role == "hog" else (maj.get("hospl") if role == "hos" else None)
            pl_party_suffix = maj.get("hogp") if role == "hog" else (maj.get("hosp") if role == "hos" else None)
            if pl_year and pl_party_suffix:
                plp = resolve_party(iso, pl_party_suffix)
                pname = party_name_by_id.get(plp, "")
                if pname:
                    add_term(pid, iso, "pl", f"{pname} Genel Başkanı", pl_year, plp)
                if role == "hos" and "hog" in rt and rt["hog"]["title"] == title:
                    done.add("hog")
            if role == "hos" and "hog" in rt and rt["hog"]["title"] == title:
                done.add("hog")
    # extra terms for seed persons
    seed_person_country = {}
    for lst in seed_persons_by_country.values():
        for p in lst: seed_person_country[p["id"]] = p.get("countryId")
    for (pid, position, syear, party_id) in EXTRA_TERMS:
        iso = seed_person_country.get(pid)
        if iso:
            add_term(pid, iso, "pl", position, syear, party_id)

    # --- countries ---
    print("[5/6] Countries + World Bank ...", flush=True)
    out_countries = []
    for c in rcl:
        iso2 = c["cca2"]; iso3 = c.get("cca3") or iso2
        tr_name = country_tr_title.get(iso2) or (c.get("name") or {}).get("common") or iso2
        summary_ex = c_extracts.get(tr_name, "")
        summary = clean_bio(summary_ex, 420)
        capital = (c.get("capital") or [None])[0]
        if not summary:
            summary = f"{tr_name}, {REGION_TR.get(c.get('region'), '')} bölgesinde bir ülkedir." + (f" Başkenti {capital}'dir." if capital else "")
        maj = MAJOR.get(iso2, {})
        govsys = maj.get("gov") or gov_system_from_text(summary_ex, "")
        if not govsys: govsys = "Cumhuriyet" if "cumhuriyet" in fold(summary_ex) else "Hükümet sistemi kaydı eksik"
        curs = c.get("currencies") or {}
        cur_code, cur_name, cur_sym = None, None, ""
        if curs:
            cur_code = sorted(curs.keys())[0]
            ci = curs[cur_code] or {}
            cur_name = CUR_TR.get(cur_code) or ci.get("name") or cur_code
            cur_sym = ci.get("symbol") or ""
        rec = {"id": iso2, "iso3": iso3, "name": tr_name,
               "region": REGION_TR.get(c.get("region"), c.get("region") or ""),
               "currency": {"code": cur_code or "USD", "name": cur_name or "ABD doları", "symbol": cur_sym},
               "governmentSystem": govsys, "flag": c.get("flag") or "", "summary": summary}
        native = (((c.get("name") or {}).get("nativeName") or {}).get(list(((c.get("name") or {}).get("nativeName") or {}).keys())[0] or {}) if ((c.get("name") or {}).get("nativeName")) else {}).get("common")
        if native and native != tr_name: rec["localName"] = native
        # extract fetch used tr_name as title: article exists if summary_ex present
        if summary_ex:
            rec["wikipedia"] = "https://tr.wikipedia.org/wiki/" + urllib.parse.quote(tr_name.replace(" ", "_"))
        ll = c.get("latlng") or []
        if len(ll) == 2:
            try:
                lat, lon = float(ll[0]), float(ll[1])
                x = max(1.0, min(99.0, (lon + 180) / 360 * 100))
                y = max(1.0, min(99.0, (90 - lat) / 180 * 100))
                rec["mapPos"] = {"x": round(x, 1), "y": round(y, 1)}
            except Exception: pass
        out_countries.append(rec)

    # --- World Bank years + macro + spending ---
    iso3_list = []
    iso3_to_iso2 = {}
    for c in rcl:
        if c.get("cca3"):
            iso3_list.append(c["cca3"]); iso3_to_iso2[c["cca3"]] = c["cca2"]
    wb = {}
    for key, ind in WB_INDS.items():
        print(f"  WB {key} ({ind}) ...", flush=True)
        wb[key] = wb_series(iso3_list, ind)

    out_years, out_macro = [], []
    SPEND_LABELS = [("health", "Sağlık harcamaları (kamu)", "health"),
                    ("edu", "Eğitim harcamaları", "education"),
                    ("def", "Savunma harcamaları", "defense"),
                    ("interest", "Faiz ödemeleri", "interest")]
    for c in out_countries:
        iso2 = c["id"]; iso3 = c.get("iso3")
        if not iso3: continue
        infl = wb.get("infl", {}).get(iso3, {})
        fx = wb.get("fx", {}).get(iso3, {})
        macro_rec = {"countryId": iso2, "currency": c["currency"]["code"]}
        if infl: macro_rec["inflation"] = {int(k): round(v, 3) for k, v in sorted(infl.items()) if 2000 <= int(k) <= 2025}
        if fx: macro_rec["fxPerUSD"] = {int(k): round(v, 6) for k, v in sorted(fx.items()) if 2000 <= int(k) <= 2025}
        macro_rec["note"] = "Dünya Bankası verileri (yıllık ortalama değerler)."
        if macro_rec.get("inflation") or macro_rec.get("fxPerUSD"):
            out_macro.append(macro_rec)
        gdp = wb.get("gdp", {}).get(iso3, {})
        years_avail = sorted([y for y in gdp if 2019 <= y <= 2024], reverse=True)[:6]
        if not years_avail: continue
        latest = max(years_avail)
        rr = roles.get(iso2, {})
        for yr in sorted(years_avail):
            def gv(ind):
                return (wb.get(ind, {}).get(iso3, {}) or {}).get(yr)
            econ = {"quality": "official", "sourceId": "wb"}
            if gv("gdp") is not None: econ["gdpNominalUSD"] = round(gv("gdp"))
            if gv("gdppc") is not None: econ["gdpPerCapitaUSD"] = round(gv("gdppc"))
            if gv("growth") is not None: econ["gdpGrowthPct"] = round(gv("growth"), 2)
            if gv("infl") is not None: econ["inflationPct"] = round(gv("infl"), 2)
            if gv("debt") is not None: econ["publicDebtPctGDP"] = round(gv("debt"), 2)
            if gv("unemp") is not None: econ["unemploymentPct"] = round(gv("unemp"), 2)
            if gv("rev") is not None: econ["govRevenuePctGDP"] = round(gv("rev"), 2)
            if gv("exp") is not None: econ["govExpenditurePctGDP"] = round(gv("exp"), 2)
            yrec = {"countryId": iso2, "year": yr, "rulingParties": [],
                    "governmentSystem": c["governmentSystem"], "economic": econ, "spending": []}
            hs = rr.get("hos"); hg = rr.get("hog")
            if hs and (rr.get("hos_start") is None or yr >= rr["hos_start"]): yrec["headOfState"] = hs
            if hg and (rr.get("hog_start") is None or yr >= rr["hog_start"]): yrec["headOfGovernment"] = hg
            maj = MAJOR.get(iso2, {})
            if maj.get("hogp") and hg and (rr.get("hog_start") is None or yr >= rr["hog_start"]):
                pp = resolve_party(iso2, maj["hogp"])
                if pp: yrec["rulingParties"] = [pp]
            if yr == latest and gv("gdp"):
                g = gv("gdp"); items = []; known_pct = 0.0
                if gv("rev") is not None:
                    items.append({"category": "tax-revenue", "label": "Vergi ve diğer gelirler",
                                  "amountUSD": round(g * gv("rev") / 100), "quality": "estimated", "sourceId": "wb",
                                  "note": f"{yr} yılı genel devlet geliri (Dünya Bankası oranı × GSYİH; tahmini)."})
                for ind, label, cat in SPEND_LABELS:
                    v = gv(ind)
                    if v is not None:
                        known_pct += v
                        items.append({"category": cat, "label": label,
                                      "amountUSD": round(g * v / 100), "quality": "estimated", "sourceId": "wb",
                                      "note": f"{yr} yılı kamu harcaması oranı (Dünya Bankası × GSYİH; tahmini)."})
                if gv("exp") is not None:
                    other = gv("exp") - known_pct
                    if other > 0.3:
                        items.append({"category": "other", "label": "Diğer kamu harcamaları (sosyal koruma, altyapı, personel vb.)",
                                      "amountUSD": round(g * other / 100), "quality": "estimated", "sourceId": "wb",
                                      "note": f"{yr} yılı; toplam kamu giderinden kalan kalem (Dünya Bankası; tahmini)."})
                yrec["spending"] = items
            out_years.append(yrec)

    # --- decisions + sources ---
    print("[6/6] Decisions ...", flush=True)
    out_decisions, out_sources = [], []
    for (did, iso2, yr, title, inst, role, status, pct, cost, init, pvy,
         purpose, impact, benefits, src_url, src_title) in DECS:
        rr = roles.get(iso2, {})
        actor = rr.get(role)
        if not actor:
            print(f"  !! decision {did}: actor role '{role}' unresolved for {iso2}, skipped", flush=True)
            continue
        sid = f"wp-{did}"
        out_sources.append({"id": sid, "title": src_title, "publisher": "Wikipedia (proje sayfası)",
                            "url": src_url, "kind": "opendata", "verification": "estimated",
                            "note": "Proje maliyeti yaklaşık tutardır; kapsam ve ayrıntı için kaynak sayfasına bakınız."})
        dec = {"id": did, "countryId": iso2, "year": yr, "title": title, "institution": inst,
               "actorIds": [actor], "purpose": purpose, "status": status,
               "economicImpact": impact, "benefits": benefits,
               "method": "A,D" if (init and cost) else "A",
               "assumptions": [], "sourceIds": [sid, "wb"]}
        if pct is not None: dec["completionPct"] = pct
        if init: dec["initialBudgetUSD"] = init
        if cost: dec["realizedCostUSD"] = cost
        if cost and pvy:
            dec["presentValue"] = {"originalAmount": cost, "originalCurrency": "USD", "originalYear": pvy, "isUSD": True}
        if init and cost:
            dec["assumptions"].append(f"İlk bütçe yaklaşık {fmt_money(init)} ABD doları, gerçekleşen maliyet yaklaşık {fmt_money(cost)} ABD doları (tahmini).")
        elif cost:
            dec["assumptions"].append(f"Maliyet yaklaşık {fmt_money(cost)} ABD doları olarak kaydedildi (tahmini); kapsam için kaynak sayfasına bakınız.")
        elif init:
            dec["assumptions"].append(f"Bütçe/tahmini toplam tutar yaklaşık {fmt_money(init)} ABD doları olarak kaydedildi (tahmini); gerçekleşen maliyet henüz kesinleşmemiştir.")
        else:
            dec["assumptions"].append("Maliyet tutarı kaynakta kesinleşmemiştir.")
        dec["assumptions"].append("Bugünkü değer hesabında ABD enflasyonu kullanılır (metot A).")
        out_decisions.append(dec)

    world = {"countries": out_countries, "parties": out_parties, "persons": out_persons,
             "terms": out_terms, "years": out_years, "macro": out_macro,
             "decisions": out_decisions, "sources": out_sources,
             "_roles": {k: {kk: vv for kk, vv in v.items() if not kk.endswith("_title") and not kk.endswith("_start")} for k, v in roles.items()},
             "_personTitles": {pid: {"tr": m.get("trTitle"), "en": m.get("enTitle"), "name": m.get("name"),
                                     "countryId": m.get("countryId"), "seed": bool(m.get("seed")),
                                     "terms": {rk: {"title": ti.get("title"), "start": ti.get("start") or ti.get("stmt_start")} for rk, ti in (m.get("role_terms") or {}).items()}}
                               for pid, m in person_meta.items()}}
    (ROOT / "scripts/world.json").write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"world.json written: countries={len(out_countries)} persons={len(out_persons)} terms={len(out_terms)} "
          f"years={len(out_years)} macro={len(out_macro)} decisions={len(out_decisions)} parties={len(out_parties)} sources={len(out_sources)}", flush=True)
    return world

# ---------------------------------------------------------------- photos phase
def load_images_meta():
    p = ROOT / "scripts/person-images.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}

def save_images_meta(meta):
    (ROOT / "scripts/person-images.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

FREE_LICENSE_PREFIXES = ("CC ", "CC0", "Public domain", "GFDL", "OGL", "GODL")
BAD_FILE_WORDS = ("logo", "seal", "coat of arms", "emblem", "signature", "flag of")

def _thumb_candidates(src_url):
    """Candidate URLs to try (best first): thumbor widths, then the original."""
    cands = [src_url]
    try:
        u = urllib.parse.urlparse(src_url)
        if (u.hostname or "") == "upload.wikimedia.org" and "/thumb/" not in u.path:
            parts = [seg for seg in u.path.split("/") if seg]
            if len(parts) >= 4 and parts[0] == "wikipedia":
                fname = urllib.parse.unquote(parts[-1])
                prefix = "/" + "/".join(parts[:2])
                qf = urllib.parse.quote(fname, safe="")
                for w in (512, 640):
                    cands.insert(0, f"https://thumb.wikimedia.org{prefix}/thumb/{urllib.parse.quote(parts[2])}/{urllib.parse.quote(parts[3])}/{qf}/{w}px-{qf}")
                cands.insert(0, "https://commons.wikimedia.org/wiki/Special:FilePath/" + qf + "?width=512")
    except Exception:
        pass
    # de-dupe preserving order
    seen, out = set(), []
    for c in cands:
        if c not in seen: seen.add(c); out.append(c)
    return out

def normalize_and_save(src_url, dest: Path):
    from PIL import Image
    import io
    last_err = None
    for cand in _thumb_candidates(src_url):
        for attempt in range(2):
            try:
                data = http_get(cand, timeout=60, raw=True, retries=3)
            except Exception as e:
                last_err = e; time.sleep(2 * (attempt + 1)); continue
            if not (data[:2] == b"\xff\xd8" or data[:4] in (b"\x89PNG", b"GIF8", b"RIFF")):
                last_err = ValueError("non-image body"); time.sleep(2 * (attempt + 1)); continue
            try:
                im = Image.open(io.BytesIO(data)); im.load()
            except Exception as e:
                last_err = e; time.sleep(2 * (attempt + 1)); continue
            im = im.convert("RGB")
            if im.width > 640:
                im.thumbnail((640, 640), Image.LANCZOS)
            dest.parent.mkdir(parents=True, exist_ok=True)
            im.save(dest, "JPEG", quality=82)
            return im.size
    raise last_err or ValueError("unreadable image body")

def photos_phase():
    for h in ("tr.wikipedia.org", "en.wikipedia.org", "upload.wikimedia.org"):
        resolve_host(h)
    world = json.loads((ROOT / "scripts/world.json").read_text(encoding="utf-8"))
    meta = load_images_meta()
    titles = world.get("_personTitles") or {}
    # persons needing a current photo: generated (non-seed) without one
    todo = []
    for pid, t in titles.items():
        if t.get("seed"): continue
        if (meta.get(pid) or {}).get("current"): continue
        todo.append(pid)
    print(f"current photos needed: {len(todo)}", flush=True)

    cand_path = ROOT / "scripts/photo-candidates.json"
    def load_cand():
        try:
            return json.loads(cand_path.read_text(encoding="utf-8")) if cand_path.exists() else {}
        except Exception:
            return {}
    def save_cand(c):
        cand_path.write_text(json.dumps(c, ensure_ascii=False), encoding="utf-8")

    def fetch_batched(pids, wiki_key, wiki):
        cache = load_cand()
        need = [pid for pid in pids if pid not in cache]
        req = {}
        for pid in need:
            t = titles[pid].get(wiki_key) or titles[pid].get("name")
            if t: req.setdefault(t, []).append(pid)
        for group in chunks(sorted(req.keys()), 40):
            try:
                imgs = wiki_pageimages(wiki, group)
            except Exception as e:
                print(f"  batch error {wiki}: {e}", flush=True); time.sleep(15); continue
            for title, ii in imgs.items():
                for pid in req.get(title, []):
                    cache[pid] = ii
            save_cand(cache)
            print(f"  {wiki} candidates cached: {len(cache)}", flush=True)
            time.sleep(0.5)
        return {pid: cache[pid] for pid in pids if pid in cache}

    found = fetch_batched(todo, "tr", "trwiki")
    missing = [p_ for p_ in todo if p_ not in found]
    print(f"  trwiki pageimages: {len(found)}; trying enwiki for {len(missing)}", flush=True)
    if missing:
        found.update(fetch_batched(missing, "en", "enwiki"))

    cache = load_cand()
    for pid, ii in found.items():
        cache.setdefault(pid, ii)
    save_cand(cache)
    print(f"  candidates cached: {len(cache)}", flush=True)

    ok = skip = 0
    for i, pid in enumerate(todo):
        ii = found.get(pid)
        if not ii:
            skip += 1; continue
        em = ii.get("extmetadata") or {}
        def ev(k):
            return strip_html((em.get(k) or {}).get("value", ""))
        lic = ev("LicenseShortName")
        if lic and not lic.startswith(FREE_LICENSE_PREFIXES):
            print(f"  skip {pid}: non-free license '{lic}'", flush=True); skip += 1; continue
        fname = (ii.get("title") or "").replace("File:", "")
        if any(w in fold(fname) for w in BAD_FILE_WORDS):
            skip += 1; continue
        dest = ROOT / "public/persons" / f"{pid}-current.jpg"
        try:
            normalize_and_save(ii.get("thumburl"), dest)
        except Exception as e:
            print(f"  download fail {pid}: {e}", flush=True); skip += 1; continue
        terms = titles[pid].get("terms") or {}
        first_start = min([v.get("start") for v in terms.values() if v.get("start")], default=None)
        date_raw = ev("DateTimeOriginal") or ev("DateTime") or (ii.get("timestamp") or "")[:10]
        meta.setdefault(pid, {})["current"] = {
            "src": f"persons/{pid}-current.jpg",
            "title": fname.replace("_", " "),
            "sourceUrl": ii.get("descriptionurl", ""),
            "credit": (ev("Credit") or ev("Artist"))[:220],
            "license": lic,
            "year": year_of(date_raw),
            "date": str(date_raw)[:10] if date_raw else None,
            "targetYear": first_start,
        }
        ok += 1
        if ok % 25 == 0:
            save_images_meta(meta); print(f"  ...{ok} saved (flushed)", flush=True)
        time.sleep(3.0)
    save_images_meta(meta)
    print(f"current photos done: saved={ok} skipped={skip}", flush=True)

def photosdl_phase():
    """Downloads only, from scripts/photo-candidates.json (no Wikipedia API calls).

    Wikimedia's CDN throttles this egress IP probabilistically (most requests
    get a small HTML error page, ~1 in 5 succeeds). Strategy: many fast
    single-attempt passes over the missing set, salvaging whoever succeeds.
    """
    for h in ("upload.wikimedia.org", "thumb.wikimedia.org", "commons.wikimedia.org"):
        resolve_host(h)
    import io as _io
    from PIL import Image as _Image
    world = json.loads((ROOT / "scripts/world.json").read_text(encoding="utf-8"))
    titles = world.get("_personTitles") or {}
    meta = load_images_meta()
    cand_path = ROOT / "scripts/photo-candidates.json"
    cand = json.loads(cand_path.read_text(encoding="utf-8")) if cand_path.exists() else {}

    def try_download(pid):
        ii = cand[pid]
        em = ii.get("extmetadata") or {}
        def ev(k): return strip_html((em.get(k) or {}).get("value", ""))
        lic = ev("LicenseShortName")
        if lic and not lic.startswith(FREE_LICENSE_PREFIXES):
            return "skip"
        fname = (ii.get("title") or "").replace("File:", "")
        if any(w in fold(fname) for w in BAD_FILE_WORDS):
            return "skip"
        dest = ROOT / "public/persons" / f"{pid}-current.jpg"
        for cand_url in _thumb_candidates(ii.get("thumburl")):
            try:
                data = http_get(cand_url, timeout=30, raw=True, retries=1)
            except Exception:
                continue
            if not (data[:2] == b"\xff\xd8" or data[:4] in (b"\x89PNG", b"GIF8", b"RIFF")):
                continue
            try:
                im = _Image.open(_io.BytesIO(data)); im.load()
            except Exception:
                continue
            im = im.convert("RGB")
            if im.width > 640: im.thumbnail((640, 640), _Image.LANCZOS)
            dest.parent.mkdir(parents=True, exist_ok=True)
            im.save(dest, "JPEG", quality=82)
            terms = (titles.get(pid) or {}).get("terms") or {}
            first_start = min([v.get("start") for v in terms.values() if v.get("start")], default=None)
            date_raw = ev("DateTimeOriginal") or (ii.get("timestamp") or "")[:10]
            meta.setdefault(pid, {})["current"] = {
                "src": f"persons/{pid}-current.jpg", "title": fname.replace("_", " "),
                "sourceUrl": ii.get("descriptionurl", ""), "credit": (ev("Credit") or ev("Artist"))[:220],
                "license": lic, "year": year_of(date_raw),
                "date": str(date_raw)[:10] if date_raw else None, "targetYear": first_start,
            }
            return "ok"
        return "fail"

    remaining = [pid for pid in cand if not (meta.get(pid) or {}).get("current") and not titles.get(pid, {}).get("seed")]
    print(f"photosdl: {len(remaining)} to download", flush=True)
    total_ok = 0
    for pass_no in range(1, 9):
        if not remaining: break
        ok = skip = fail = 0
        still = []
        for pid in remaining:
            r = try_download(pid)
            if r == "ok": ok += 1; total_ok += 1
            elif r == "skip": skip += 1
            else: fail += 1; still.append(pid)
            time.sleep(0.35)
        remaining = still
        save_images_meta(meta)
        print(f"  pass {pass_no}: ok={ok} skip={skip} fail={fail} remaining={len(remaining)}", flush=True)
        if ok == 0 and pass_no >= 2:
            break
        time.sleep(15)
    save_images_meta(meta)
    print(f"photosdl done: saved={total_ok} still_missing={len(remaining)}", flush=True)

BAD_START_WORDS = ("seal", "coat", "flag", "logo", "signature", "map", "poster", "meeting",
                   "cabinet", "group", "parliament", "press conference", "rally", "crowd", "ceremony")

def commons_atstart(pid, name, en_title, target_year):
    """Try Commons year categories; return (thumburl, imageinfo) or None."""
    base = "https://commons.wikimedia.org/w/api.php"
    names = []
    for cand in (en_title, name):
        if cand and cand not in names: names.append(cand)
    for dy in (0, -1, 1, -2, 2):
        y = target_year + dy
        for nm in names:
            cat = f"Category:{nm} in {y}"
            try:
                d = http_get(base, {"action": "query", "list": "categorymembers", "cmtitle": cat,
                                    "cmtype": "file", "cmlimit": 80, "format": "json"}, timeout=50)
            except Exception:
                continue
            members = (d.get("query") or {}).get("categorymembers") or []
            surnames = [fold(t) for t in fold(nm).split() if len(t) > 2]
            cand_titles = []
            for m in members:
                t = m.get("title") or ""
                ft = fold(t.replace("_", " "))
                if any(w in ft for w in BAD_START_WORDS): continue
                last = surnames[-1] if surnames else ""
                score = 0
                if last and last in ft: score += 40
                if "portrait" in ft: score += 10
                if "official" in ft: score += 8
                cand_titles.append((score, t))
            if not cand_titles: continue
            cand_titles.sort(reverse=True)
            pick = [t for _, t in cand_titles[:10]]
            try:
                di = http_get(base, {"action": "query", "prop": "imageinfo", "iiprop": "url|size|extmetadata|timestamp",
                                     "iiurlwidth": 640, "format": "json", "titles": "|".join(pick)}, timeout=50)
            except Exception:
                continue
            best = None
            for p in (di.get("query") or {}).get("pages", {}).values():
                ii = (p.get("imageinfo") or [{}])[0]
                em = ii.get("extmetadata") or {}
                lic = strip_html((em.get("LicenseShortName") or {}).get("value", ""))
                if lic and not lic.startswith(FREE_LICENSE_PREFIXES): continue
                w, h = ii.get("width") or 0, ii.get("height") or 0
                if w < 280 or h < 280 or h < w * 0.72: continue
                dt = strip_html((em.get("DateTimeOriginal") or {}).get("value", "")) or (ii.get("timestamp") or "")[:10]
                yr = year_of(dt)
                ft = fold((p.get("title") or "").replace("_", " "))
                last = (fold(nm).split() or [""])[-1]
                score = (40 if last and last in ft else 0) + (30 if yr == target_year else 0) + (12 if yr == y else 0) + min(w // 100, 12)
                if yr and abs(yr - target_year) > 3: score -= 60
                if not best or score > best[0]: best = (score, ii, lic, dt)
            if best and best[0] >= 25:
                return best[1], best[2], best[3], y
            time.sleep(0.2)
    return None

def atstart_phase():
    for h in ("commons.wikimedia.org", "upload.wikimedia.org"):
        resolve_host(h)
    world = json.loads((ROOT / "scripts/world.json").read_text(encoding="utf-8"))
    meta = load_images_meta()
    titles = world.get("_personTitles") or {}
    ok = fail = skip = 0
    for pid, t in sorted(titles.items()):
        if (meta.get(pid) or {}).get("atStart"): continue
        if (meta.get(pid) or {}).get("_atStartTried"): skip += 1; continue
        iso = t.get("countryId")
        if iso not in MAJOR: continue
        terms = t.get("terms") or {}
        # target = earliest hos/hog/vp term start
        starts = {k: v.get("start") for k, v in terms.items() if v.get("start") and k in ("hos", "hog", "vp")}
        if not starts: continue
        role = min(starts, key=lambda k: starts[k])
        target_year = starts[role]
        res = commons_atstart(pid, t.get("name") or "", t.get("en") or t.get("name") or "", int(target_year))
        if not res:
            meta.setdefault(pid, {})["_atStartTried"] = True; fail += 1
            if fail % 10 == 0: save_images_meta(meta)
            continue
        ii, lic, dt, cat_year = res
        dest = ROOT / "public/persons" / f"{pid}-at-start.jpg"
        try:
            normalize_and_save(ii.get("thumburl"), dest)
        except Exception:
            print(f"  atstart download fail {pid}", flush=True)
            meta.setdefault(pid, {})["_atStartTried"] = True; fail += 1; continue
        if False:
            print(f"  atstart download fail {pid}", flush=True)
            meta.setdefault(pid, {})["_atStartTried"] = True; fail += 1; continue
        em = ii.get("extmetadata") or {}
        def ev(k): return strip_html((em.get(k) or {}).get("value", ""))
        meta.setdefault(pid, {})["atStart"] = {
            "src": f"persons/{pid}-at-start.jpg",
            "title": (ii.get("title") or "").replace("File:", "").replace("_", " "),
            "sourceUrl": ii.get("descriptionurl", ""),
            "credit": (ev("Credit") or ev("Artist"))[:220],
            "license": lic, "year": year_of(dt), "date": str(dt)[:10] if dt else None,
            "targetYear": int(target_year),
        }
        meta[pid].pop("_atStartTried", None)
        ok += 1
        print(f"  atstart {pid}: {meta[pid]['atStart']['title'][:50]} ({cat_year})", flush=True)
        if ok % 10 == 0: save_images_meta(meta)
        time.sleep(0.25)
    # strip scratch markers before final save? keep them (build ignores) — remove to keep file clean
    for pid in list(meta):
        meta[pid].pop("_atStartTried", None)
    save_images_meta(meta)
    print(f"atstart done: saved={ok} failed={fail} skipped={skip}", flush=True)


# ---------------------------------------------------------------- MP photos (TBMM members, trwiki pageimages by name)
def mpphotos_phase():
    for h in ("tr.wikipedia.org", "en.wikipedia.org", "upload.wikimedia.org", "thumb.wikimedia.org"):
        resolve_host(h)
    world = json.loads((ROOT / "scripts/world.json").read_text(encoding="utf-8"))
    meta = load_images_meta()
    terms_by_person = {}
    for t in world.get("terms", []):
        terms_by_person.setdefault(t.get("personId"), []).append(t)
    todo = []
    for person in world.get("persons", []):
        pid = person.get("id") or ""
        if not pid.startswith("tr-mp-"): continue
        if (meta.get(pid) or {}).get("current"): continue
        if (meta.get(pid) or {}).get("_mpTried"): continue
        todo.append(person)
    print(f"mpphotos: {len(todo)} MPs without current photo", flush=True)
    ok = skip = tried = 0
    # batch in chunks of 20 titles per API call (trwiki first, then enwiki)
    for wiki in ("trwiki", "enwiki"):
        remaining = [p for p in todo if not (meta.get(p["id"]) or {}).get("current")]
        if not remaining: break
        for group in chunks(remaining, 20):
            titles = [p["name"] for p in group]
            try:
                found = wiki_pageimages(wiki, titles)
            except Exception as e:
                print(f"  mpphotos {wiki} batch error: {e}", flush=True); time.sleep(10); continue
            for person in group:
                pid = person["id"]
                ii = found.get(person["name"])
                if not ii:
                    continue
                em = ii.get("extmetadata") or {}
                def ev(k, em=em): return strip_html((em.get(k) or {}).get("value", ""))
                lic = ev("LicenseShortName")
                if lic and not lic.startswith(FREE_LICENSE_PREFIXES):
                    skip += 1; continue
                fname = (ii.get("title") or "").replace("File:", "")
                if any(w in fold(fname) for w in BAD_FILE_WORDS):
                    skip += 1; continue
                dest = ROOT / "public/persons" / f"{pid}-current.jpg"
                try:
                    normalize_and_save(ii.get("thumburl"), dest)
                except Exception:
                    continue
                date_raw = ev("DateTimeOriginal") or (ii.get("timestamp") or "")[:10]
                starts = [t.get("startYear") for t in terms_by_person.get(pid, []) if t.get("startYear")]
                meta.setdefault(pid, {})["current"] = {
                    "src": f"persons/{pid}-current.jpg", "title": fname.replace("_", " "),
                    "sourceUrl": ii.get("descriptionurl", ""), "credit": (ev("Credit") or ev("Artist"))[:220],
                    "license": lic, "year": year_of(date_raw),
                    "date": str(date_raw)[:10] if date_raw else None,
                    "targetYear": min(starts) if starts else None,
                }
                ok += 1
                print(f"  mpphoto {pid} ({wiki}): {fname[:60]}", flush=True)
                if ok % 10 == 0: save_images_meta(meta)
            tried += len(group)
            save_images_meta(meta)
            time.sleep(0.5)
        # mark everyone attempted on this wiki as tried so reruns are incremental
        for person in todo:
            if not (meta.get(person["id"]) or {}).get("current"):
                meta.setdefault(person["id"], {})["_mpTried"] = wiki
        save_images_meta(meta)
    for pid in list(meta): meta[pid].pop("_mpTried", None)
    save_images_meta(meta)
    have = sum(1 for p in todo if (meta.get(p["id"]) or {}).get("current"))
    print(f"mpphotos done: saved={ok} skipped_license={skip} have_photo={have}/{len(todo)}", flush=True)



# ---------------------------------------------------------------- more people: historic heads, VPs, capital mayors
def more_phase():
    """Append historic heads of state/government (dated terms, >=1700), fill
    missing current roles, sweep current VPs / opposition & party leaders from
    P39 labels of current holders, and add current capital-city mayors for all
    countries. Dedupe against existing world persons/terms and seed records."""
    wp = ROOT / "scripts/world.json"
    world = json.loads(wp.read_text(encoding="utf-8"))
    ds, seed_by_country, _seed_parties = load_seed()
    persons_by_id = {p["id"]: p for p in world.get("persons", [])}
    by_name = {}
    for person in world.get("persons", []):
        by_name.setdefault((person.get("countryId"), norm_name(person.get("name", ""))), person["id"])
    used_ids = set(persons_by_id)
    titles = world.setdefault("_personTitles", {})
    roles = world.setdefault("_roles", {})
    country_ids = {c["id"] for c in world.get("countries", [])}
    country_name = {c["id"]: c.get("name", c["id"]) for c in world.get("countries", [])}
    existing_terms = set()
    for t in world.get("terms", []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    for t in (ds.get("terms") or []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    term_ids = {t.get("id") for t in world.get("terms", [])}
    new_persons, new_terms = [], []
    qid_to_pid = {}

    def new_pid(iso, name):
        base = f"{iso.lower()}-{slugify(name) or 'person'}"
        pid, i = base, 2
        while pid in used_ids:
            pid = f"{base}-{i}"; i += 1
        used_ids.add(pid)
        return pid

    def resolve(iso, name, qid=None, birth=None):
        sp = seed_person_match(iso, name, seed_by_country)
        if sp:
            if qid: qid_to_pid[qid] = sp["id"]
            return sp["id"]
        pid = by_name.get((iso, norm_name(name)))
        if pid:
            if qid: qid_to_pid[qid] = pid
            return pid
        pid = new_pid(iso, name)
        by_name[(iso, norm_name(name))] = pid
        rec = {"id": pid, "name": name, "countryId": iso,
               "bio": f"{name}{(f' ({birth})' if birth else '')}, {country_name.get(iso, iso)} siyasetçisi olarak görev yapmaktadır."}
        if birth: rec["born"] = str(birth)
        persons_by_id[pid] = rec
        new_persons.append(rec)
        titles.setdefault(pid, {"tr": None, "en": None, "name": name, "countryId": iso, "seed": False, "terms": {}})
        if qid: qid_to_pid[qid] = pid
        return pid

    def add_term(pid, iso, title, start, end, rolekey):
        if not start or start < 1700: return False
        key = (pid, title, int(start))
        if key in existing_terms: return False
        tid = f"t-{pid}-{rolekey}-{int(start)}"
        i = 2
        while tid in term_ids:
            tid = f"t-{pid}-{rolekey}-{int(start)}-{i}"; i += 1
        term_ids.add(tid)
        term = {"id": tid, "personId": pid, "countryId": iso, "position": title, "startYear": int(start)}
        if end: term["endYear"] = int(end)
        new_terms.append(term)
        existing_terms.add(key)
        tt = titles.setdefault(pid, {}).setdefault("terms", {})
        tt.setdefault(rolekey, {"title": title, "start": int(start)})
        return True

    def monarch_country(iso):
        for t in world.get("terms", []):
            if t.get("countryId") == iso and t.get("position") and any(k in t["position"] for k in ("Kral", "Kraliçe", "İmparator", "Sultan", "Emir", "Papa", "Prens")):
                return True
        return False

    live_holders = []  # (qid, iso, name)
    for prop, role in (("P35", "hos"), ("P6", "hog")):
        try:
            rows = sparql_heads(prop)
        except Exception as e:
            print(f"  [more] {prop} SPARQL failed: {e}", flush=True); continue
        grouped = {}
        for r in rows:
            if r.get("iso2") in country_ids and r.get("qid") and r.get("label") and not r["label"][0] == "Q":
                grouped.setdefault(r["iso2"], []).append(r)
        for iso, rrows in grouped.items():
            maj = MAJOR.get(iso, {})
            monarch = monarch_country(iso)
            live = [r for r in rrows if not r.get("end") or r["end"] >= CURRENT_YEAR]
            live.sort(key=lambda r: (r.get("start") or 0), reverse=True)
            for r in live[:3]:
                live_holders.append((r["qid"], iso, r["label"].strip()))
            for r in rrows:
                if not r.get("start") or r["start"] < 1700: continue
                pid = resolve(iso, r["label"].strip(), r["qid"], r.get("birth"))
                title = maj.get("hos" if role == "hos" else "hog") or title_tr("", role, monarch)
                add_term(pid, iso, title, r["start"], r.get("end"), role)
            # fill missing current role
            rr = roles.setdefault(iso, {})
            if role not in rr and live:
                pid = resolve(iso, live[0]["label"].strip(), live[0]["qid"], live[0].get("birth"))
                rr[role] = pid
        print(f"  [more] {prop}: grouped={len(grouped)} new_persons_so_far={len(new_persons)} new_terms={len(new_terms)}", flush=True)

    # --- current VP / opposition / party-leader sweep over live holders' P39 labels
    try:
        pos_map = current_positions(sorted({q for q, _, _ in live_holders}))
    except Exception as e:
        print(f"  [more] positions sweep failed: {e}", flush=True); pos_map = {}
    holder_by_qid = {}
    for qid, iso, name in live_holders:
        holder_by_qid[qid] = (iso, name)
    vp_added = extra_terms = 0
    for qid, lst in pos_map.items():
        iso_name = holder_by_qid.get(qid)
        if not iso_name: continue
        iso, name = iso_name
        pid = resolve(iso, name, qid)
        for lab, st in lst:
            if not st: continue
            fl = fold(lab)
            maj = MAJOR.get(iso, {})
            if any(k in fl for k in ("vice president", "vice-president", "deputy prime minister", "deputy pm", "vice chancellor", "vice premier", "deputy premier", "baskan yardimcisi", "basbakan yardimcisi")):
                title = (maj.get("vp") or [None, None, "Başkan Yardımcısı"])[2]
                if add_term(pid, iso, title, st, None, "vp"):
                    vp_added += 1
                    rr = roles.setdefault(iso, {})
                    if "vp" not in rr: rr["vp"] = pid
            elif any(k in fl for k in ("leader of the opposition", "main opposition")):
                if add_term(pid, iso, "Ana Muhalefet Lideri", st, None, "opp"): extra_terms += 1
            elif any(k in fl for k in ("party leader", "leader of the party")):
                if add_term(pid, iso, "Parti Lideri", st, None, "plead"): extra_terms += 1
    print(f"  [more] vp_terms={vp_added} extra_leader_terms={extra_terms}", flush=True)

    # --- current capital-city mayors (all countries)
    q = """
SELECT ?iso2 ?person ?personLabel ?birth ?start ?end WHERE {
  ?city wdt:P31 wd:Q5119; wdt:P17 ?country.
  ?country wdt:P297 ?iso2.
  ?city p:P6 ?st. ?st ps:P6 ?person.
  OPTIONAL { ?st pq:P580 ?start }
  OPTIONAL { ?st pq:P582 ?end }
  OPTIONAL { ?person wdt:P569 ?birth }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en" }
}"""
    try:
        d = http_post_json("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, timeout=180)
        bindings = d.get("results", {}).get("bindings", [])
    except Exception as e:
        print(f"  [more] capital mayors SPARQL failed: {e}", flush=True); bindings = []
    mayor_rows = {}
    for b in bindings:
        def v(k, b=b):
            x = b.get(k); return x.get("value") if x else None
        iso = v("iso2")
        if iso not in country_ids: continue
        qid = (v("person") or "").rsplit("/", 1)[-1]
        lab = v("personLabel") or ""
        if not qid or not lab or lab[0] == "Q": continue
        mayor_rows.setdefault(iso, []).append({"qid": qid, "label": lab.strip(), "birth": year_of(v("birth")),
                                                 "start": year_of(v("start")), "end": year_of(v("end"))})
    mayor_added = 0
    for iso, rrows in mayor_rows.items():
        live = [r for r in rrows if not r.get("end") or r["end"] >= CURRENT_YEAR]
        pool = sorted(live or rrows, key=lambda r: (r.get("start") or 0), reverse=True)
        if not pool: continue
        r = pool[0]
        pid = resolve(iso, r["label"], r["qid"], r.get("birth"))
        maj = MAJOR.get(iso, {})
        title = (maj.get("mayor") or [None, None, "Başkent Belediye Başkanı"])[2]
        if r.get("start") and add_term(pid, iso, title, r["start"], None, "mayor"):
            mayor_added += 1
        rr = roles.setdefault(iso, {})
        if "mayor" not in rr: rr["mayor"] = pid
    print(f"  [more] capital mayors added={mayor_added}", flush=True)

    # --- sitelinks for brand-new persons (tr/en titles for bios+photos phases)
    new_qids = [q for q, pid in qid_to_pid.items() if persons_by_id.get(pid) in new_persons]
    if new_qids:
        for wiki, key in (("trwiki", "tr"), ("enwiki", "en")):
            try:
                sl = wikidata_sitelinks(sorted(set(new_qids)), wiki)
            except Exception as e:
                print(f"  [more] sitelinks {wiki} failed: {e}", flush=True); sl = {}
            for qid, title in sl.items():
                pid = qid_to_pid.get(qid)
                if not pid: continue
                titles.setdefault(pid, {})[key] = title
                rec = persons_by_id.get(pid)
                if rec is not None and not rec.get("wikipedia"):
                    rec["wikipedia"] = f"https://{'tr' if wiki == 'trwiki' else 'en'}.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"))
        print(f"  [more] sitelinks done for {len(new_qids)} qids", flush=True)

    world["persons"] = list(persons_by_id.values())
    world["terms"] = world.get("terms", []) + new_terms
    wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    vp_cov = sum(1 for v in roles.values() if v.get("vp"))
    mayor_cov = sum(1 for v in roles.values() if v.get("mayor"))
    print(f"more done: +persons={len(new_persons)} +terms={len(new_terms)} totals persons={len(world['persons'])} terms={len(world['terms'])} vp_countries={vp_cov} mayor_countries={mayor_cov}", flush=True)



# ---------------------------------------------------------------- more2: VP/PM sweeps by citizenship + capital fill via P1376
def more2_phase():
    wp = ROOT / "scripts/world.json"
    world = json.loads(wp.read_text(encoding="utf-8"))
    ds, seed_by_country, _sp = load_seed()
    persons_by_id = {p["id"]: p for p in world.get("persons", [])}
    by_name = {}
    for person in world.get("persons", []):
        by_name.setdefault((person.get("countryId"), norm_name(person.get("name", ""))), person["id"])
    used_ids = set(persons_by_id)
    titles = world.setdefault("_personTitles", {})
    roles = world.setdefault("_roles", {})
    country_ids = {c["id"] for c in world.get("countries", [])}
    country_name = {c["id"]: c.get("name", c["id"]) for c in world.get("countries", [])}
    existing_terms = set()
    for t in world.get("terms", []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    for t in (ds.get("terms") or []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    term_ids = {t.get("id") for t in world.get("terms", [])}
    new_persons, new_terms = [], []

    def new_pid(iso, name):
        base = f"{iso.lower()}-{slugify(name) or 'person'}"
        pid, i = base, 2
        while pid in used_ids:
            pid = f"{base}-{i}"; i += 1
        used_ids.add(pid)
        return pid

    def resolve(iso, name, birth=None):
        sp = seed_person_match(iso, name, seed_by_country)
        if sp: return sp["id"]
        pid = by_name.get((iso, norm_name(name)))
        if pid: return pid
        pid = new_pid(iso, name)
        by_name[(iso, norm_name(name))] = pid
        rec = {"id": pid, "name": name, "countryId": iso,
               "bio": f"{name}{(f' ({birth})' if birth else '')}, {country_name.get(iso, iso)} siyasetçisi olarak görev yapmaktadır."}
        if birth: rec["born"] = str(birth)
        persons_by_id[pid] = rec
        new_persons.append(rec)
        titles.setdefault(pid, {"tr": None, "en": None, "name": name, "countryId": iso, "seed": False, "terms": {}})
        return pid

    def add_term(pid, iso, title, start, end, rolekey):
        if not start or start < 1990: return False
        key = (pid, title, int(start))
        if key in existing_terms: return False
        tid = f"t-{pid}-{rolekey}-{int(start)}"
        i = 2
        while tid in term_ids:
            tid = f"t-{pid}-{rolekey}-{int(start)}-{i}"; i += 1
        term_ids.add(tid)
        term = {"id": tid, "personId": pid, "countryId": iso, "position": title, "startYear": int(start)}
        if end: term["endYear"] = int(end)
        new_terms.append(term)
        existing_terms.add(key)
        titles.setdefault(pid, {}).setdefault("terms", {}).setdefault(rolekey, {"title": title, "start": int(start)})
        return True

    def sparql(q):
        d = http_post_json("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, timeout=240)
        return d.get("results", {}).get("bindings", [])

    def rows_to_records(bindings):
        out = []
        for b in bindings:
            def v(k, b=b):
                x = b.get(k); return x.get("value") if x else None
            lab = v("personLabel") or ""
            if not lab or lab[0] == "Q": continue
            out.append({"iso2": v("iso2"), "name": lab.strip(), "pos": v("posLabel") or "",
                        "start": year_of(v("start")), "end": year_of(v("end")), "birth": year_of(v("birth"))})
        return out

    base_q = """
SELECT ?person ?personLabel ?posLabel ?start ?iso2 WHERE {
  ?pos rdfs:label ?posLabel.
  FILTER(LANG(?posLabel) = "en")
  %s
  ?person p:P39 ?st. ?st ps:P39 ?pos.
  FILTER NOT EXISTS { ?st pq:P582 ?anyEnd }
  OPTIONAL { ?st pq:P580 ?start }
  ?person wdt:P27 ?cit.
  ?cit wdt:P297 ?iso2.
  SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en" }
} LIMIT 10000"""

    # 1) Vice presidents / deputy PMs by citizenship
    vp_added = 0
    try:
        recs = rows_to_records(sparql(base_q % 'FILTER(REGEX(?posLabel, "^(Vice President|Vice-President|Vice Chancellor|Deputy Prime Minister|Deputy PM|Vice Premier|Deputy Premier|Second Deputy Prime Minister)", "i"))'))
    except Exception as e:
        print(f"  [more2] VP sweep failed: {e}", flush=True); recs = []
    seen_vp = set()
    for r in recs:
        iso = r["iso2"]
        if iso not in country_ids or not r["start"]: continue
        skey = (iso, norm_name(r["name"]))
        if skey in seen_vp: continue
        seen_vp.add(skey)
        pid = resolve(iso, r["name"], r["birth"])
        maj = MAJOR.get(iso, {})
        title = (maj.get("vp") or [None, None, "Başkan Yardımcısı"])[2]
        if add_term(pid, iso, title, r["start"], None, "vp"):
            vp_added += 1
            rr = roles.setdefault(iso, {})
            if "vp" not in rr: rr["vp"] = pid
    print(f"  [more2] VP terms added={vp_added} (records={len(recs)})", flush=True)

    # 2) Fill missing heads of government via PM-label sweep
    missing_hog = [cid for cid in country_ids if not (roles.get(cid) or {}).get("hog")]
    hog_added = 0
    if missing_hog:
        try:
            recs = rows_to_records(sparql(base_q % 'FILTER(REGEX(?posLabel, "^(Prime Minister|Prime minister|Chancellor|Premier)", "i"))'))
        except Exception as e:
            print(f"  [more2] PM sweep failed: {e}", flush=True); recs = []
        best = {}
        for r in recs:
            if r["iso2"] in missing_hog and r["start"]:
                cur = best.get(r["iso2"])
                if cur is None or (r["start"] or 0) > (cur["start"] or 0):
                    best[r["iso2"]] = r
        for iso, r in best.items():
            pid = resolve(iso, r["name"], r["birth"])
            maj = MAJOR.get(iso, {})
            title = maj.get("hog") or title_tr(r["pos"], "hog", False)
            if add_term(pid, iso, title, r["start"], None, "hog"):
                hog_added += 1
                roles.setdefault(iso, {})["hog"] = pid
    print(f"  [more2] hog filled={hog_added} (missing was {missing_hog})", flush=True)

    # 3) Capital mayors via P1376 for countries still missing a mayor
    missing_mayor = [cid for cid in country_ids if not (roles.get(cid) or {}).get("mayor")]
    mayor_added = 0
    if missing_mayor:
        q = """
SELECT ?iso2 ?personLabel ?start ?end ?birth WHERE {
  ?city wdt:P1376 ?country; p:P6 ?st.
  ?country wdt:P297 ?iso2.
  ?st ps:P6 ?person.
  FILTER NOT EXISTS { ?st pq:P582 ?anyEnd2 }
  OPTIONAL { ?st pq:P580 ?start }
  OPTIONAL { ?person wdt:P569 ?birth }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en" }
}"""
        try:
            recs = rows_to_records(sparql(q)) if False else None
        except Exception:
            recs = None
        # rows_to_records expects posLabel; do manual parse:
        try:
            bindings = sparql(q)
        except Exception as e:
            print(f"  [more2] P1376 mayors failed: {e}", flush=True); bindings = []
        per = {}
        for b in bindings:
            def v(k, b=b):
                x = b.get(k); return x.get("value") if x else None
            iso = v("iso2"); lab = v("personLabel") or ""
            if iso not in missing_mayor or not lab or lab[0] == "Q": continue
            rec = {"name": lab.strip(), "start": year_of(v("start")), "birth": year_of(v("birth"))}
            cur = per.get(iso)
            if cur is None or (rec["start"] or 0) > (cur["start"] or 0):
                per[iso] = rec
        for iso, r in per.items():
            if not r["start"]: continue
            pid = resolve(iso, r["name"], r["birth"])
            maj = MAJOR.get(iso, {})
            title = (maj.get("mayor") or [None, None, "Başkent Belediye Başkanı"])[2]
            if add_term(pid, iso, title, r["start"], None, "mayor"):
                mayor_added += 1
                roles.setdefault(iso, {})["mayor"] = pid
    print(f"  [more2] mayors via P1376 added={mayor_added}", flush=True)

    world["persons"] = list(persons_by_id.values())
    world["terms"] = world.get("terms", []) + new_terms
    wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"more2 done: +persons={len(new_persons)} +terms={len(new_terms)} totals persons={len(world['persons'])} terms={len(world['terms'])} "
          f"vp={sum(1 for v in roles.values() if v.get('vp'))} mayor={sum(1 for v in roles.values() if v.get('mayor'))} hog={sum(1 for v in roles.values() if v.get('hog'))}", flush=True)



# ---------------------------------------------------------------- roles2: governors, mayors (TR+US), senators, ministers sweeps
def roles2_phase():
    """Current-office sweeps by citizenship + P39 label patterns:
    TR mayors/governors, US governors & senators, and ministers worldwide.
    Each query is isolated: a WDQS failure skips that sweep, never the phase."""
    import re as _re
    wp = ROOT / "scripts/world.json"
    world = json.loads(wp.read_text(encoding="utf-8"))
    ds, seed_by_country, _sp = load_seed()
    persons_by_id = {p["id"]: p for p in world.get("persons", [])}
    by_name = {}
    for person in world.get("persons", []):
        by_name.setdefault((person.get("countryId"), norm_name(person.get("name", ""))), person["id"])
    used_ids = set(persons_by_id)
    titles = world.setdefault("_personTitles", {})
    roles = world.setdefault("_roles", {})
    country_ids = {c["id"] for c in world.get("countries", [])}
    country_name = {c["id"]: c.get("name", c["id"]) for c in world.get("countries", [])}
    existing_terms = set()
    for t in world.get("terms", []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    for t in (ds.get("terms") or []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    term_ids = {t.get("id") for t in world.get("terms", [])}
    new_persons, new_terms = [], []

    def new_pid(iso, name):
        base = f"{iso.lower()}-{slugify(name) or 'person'}"
        pid, i = base, 2
        while pid in used_ids:
            pid = f"{base}-{i}"; i += 1
        used_ids.add(pid)
        return pid

    def resolve(iso, name, birth=None):
        sp = seed_person_match(iso, name, seed_by_country)
        if sp: return sp["id"]
        pid = by_name.get((iso, norm_name(name)))
        if pid: return pid
        pid = new_pid(iso, name)
        by_name[(iso, norm_name(name))] = pid
        rec = {"id": pid, "name": name, "countryId": iso,
               "bio": f"{name}{(f' ({birth})' if birth else '')}, {country_name.get(iso, iso)} siyasetçisi olarak görev yapmaktadır."}
        if birth: rec["born"] = str(birth)
        persons_by_id[pid] = rec
        new_persons.append(rec)
        titles.setdefault(pid, {"tr": None, "en": None, "name": name, "countryId": iso, "seed": False, "terms": {}})
        return pid

    def add_term(pid, iso, title, start, rolekey):
        if not start or start < 1990: return False
        key = (pid, title, int(start))
        if key in existing_terms: return False
        tid = f"t-{pid}-{rolekey}-{int(start)}"
        i = 2
        while tid in term_ids:
            tid = f"t-{pid}-{rolekey}-{int(start)}-{i}"; i += 1
        term_ids.add(tid)
        new_terms.append({"id": tid, "personId": pid, "countryId": iso, "position": title, "startYear": int(start)})
        existing_terms.add(key)
        titles.setdefault(pid, {}).setdefault("terms", {}).setdefault(rolekey, {"title": title, "start": int(start)})
        return True

    def sweep(label, regex, iso_filter, title_fn, rolekey, limit):
        q = f"""
SELECT ?personLabel ?posLabel ?start ?birth ?iso2 WHERE {{
  ?person p:P39 ?st; wdt:P27 ?cit.
  ?cit wdt:P297 ?iso2.
  ?st ps:P39 ?pos.
  FILTER NOT EXISTS {{ ?st pq:P582 ?anyEnd }}
  OPTIONAL {{ ?st pq:P580 ?start }}
  OPTIONAL {{ ?person wdt:P569 ?birth }}
  ?pos rdfs:label ?posLabel.
  FILTER(LANG(?posLabel) = "en")
  FILTER(REGEX(?posLabel, "{regex}", "i"))
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en" }}
}} LIMIT {limit}"""
        try:
            d = http_post_json("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, timeout=240)
            bindings = d.get("results", {}).get("bindings", [])
        except Exception as e:
            print(f"  [roles2] {label} FAILED: {e}", flush=True); return 0
        added = 0
        seen = set()
        for b in bindings:
            def v(k, b=b):
                x = b.get(k); return x.get("value") if x else None
            iso = v("iso2"); name = (v("personLabel") or "").strip(); lab = v("posLabel") or ""
            start = year_of(v("start"))
            if iso not in country_ids or not name or name[0] == "Q" or not start: continue
            if iso_filter and iso not in iso_filter: continue
            skey = (iso, norm_name(name), lab)
            if skey in seen: continue
            seen.add(skey)
            title = title_fn(lab)
            if not title: continue
            pid = resolve(iso, name, year_of(v("birth")))
            if add_term(pid, iso, title, start, rolekey):
                added += 1
        print(f"  [roles2] {label}: records={len(bindings)} terms_added={added} new_persons={len(new_persons)}", flush=True)
        return added

    def mayor_title(lab):
        m = _re.match(r"Mayor of (.+)$", lab, _re.I)
        return f"{m.group(1).strip()} Belediye Başkanı" if m else lab
    def governor_title(lab):
        m = _re.match(r"Governor of (.+)$", lab, _re.I)
        return f"{m.group(1).strip()} Valisi" if m else lab

    # TR: mayors + governors (ilçe/büyükşehir belediye başkanları where Wikidata has them)
    sweep("TR mayors", r"^Mayor of ", {"TR"}, mayor_title, "mayor", 3000)
    sweep("TR governors", r"^Governor of ", {"TR"}, governor_title, "governor", 200)
    # US governors + senators
    sweep("US governors", r"^Governor of [A-Z]", {"US"}, governor_title, "governor", 300)
    sweep("US senators", r"^United States Senator$", {"US"}, lambda lab: "Senatör (ABD)", "senator", 200)

    # Ministers worldwide (citizenship-driven, label patterns)
    PORTFOLIO_TR = {
        "finance": "Maliye", "foreign affairs": "Dışişleri", "interior": "İçişleri",
        "defence": "Savunma", "defense": "Savunma", "health": "Sağlık", "education": "Eğitim",
        "justice": "Adalet", "transport": "Ulaştırma", "energy": "Enerji", "agriculture": "Tarım",
        "economy": "Ekonomi", "trade": "Ticaret", "labour": "Çalışma", "labor": "Çalışma",
        "environment": "Çevre", "culture": "Kültür", "tourism": "Turizm", "industry": "Sanayi",
        "technology": "Teknoloji", "science": "Bilim", "housing": "Konut", "family": "Aile",
        "youth": "Gençlik", "sport": "Spor", "social affairs": "Sosyal İşler",
    }
    def minister_title(lab):
        low = fold(lab)
        prefix = ""
        m = _re.match(r"^(deputy|vice|deputy minister|vice minister)\b", low)
        mm = _re.match(r"^(?:deputy minister|vice minister|minister) of ([a-z ]+?)(?: of | for | and |$)", low)
        if m: prefix = "Bakan Yardımcısı"
        if mm:
            port = mm.group(1).strip()
            tr_port = PORTFOLIO_TR.get(port)
            if prefix: return prefix if not tr_port else f"{tr_port} Bakan Yardımcısı"
            return f"{tr_port} Bakanı" if tr_port else lab
        return prefix or lab
    sweep("ministers", r"^(Minister of|Deputy Minister|Vice Minister)", None, minister_title, "minister", 8000)

    world["persons"] = list(persons_by_id.values())
    world["terms"] = world.get("terms", []) + new_terms
    wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"roles2 done: +persons={len(new_persons)} +terms={len(new_terms)} totals persons={len(world['persons'])} terms={len(world['terms'])}", flush=True)



# ---------------------------------------------------------------- roles3: indexed position-item sweeps (governors/mayors/senators/ministers)
def roles3_phase():
    """Discover position items by English label pattern (small result), then
    fetch current holders via VALUES (?pos) — indexed ps:P39 scans like
    sparql_heads, unlike the citizenship-driven scans WDQS rejects."""
    import re as _re
    wp = ROOT / "scripts/world.json"
    world = json.loads(wp.read_text(encoding="utf-8"))
    ds, seed_by_country, _sp = load_seed()
    persons_by_id = {p["id"]: p for p in world.get("persons", [])}
    by_name = {}
    for person in world.get("persons", []):
        by_name.setdefault((person.get("countryId"), norm_name(person.get("name", ""))), person["id"])
    used_ids = set(persons_by_id)
    titles = world.setdefault("_personTitles", {})
    country_ids = {c["id"] for c in world.get("countries", [])}
    country_name = {c["id"]: c.get("name", c["id"]) for c in world.get("countries", [])}
    existing_terms = set()
    for t in world.get("terms", []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    for t in (ds.get("terms") or []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    term_ids = {t.get("id") for t in world.get("terms", [])}
    new_persons, new_terms = [], []

    def new_pid(iso, name):
        base = f"{iso.lower()}-{slugify(name) or 'person'}"
        pid, i = base, 2
        while pid in used_ids:
            pid = f"{base}-{i}"; i += 1
        used_ids.add(pid)
        return pid

    def resolve(iso, name, birth=None):
        sp = seed_person_match(iso, name, seed_by_country)
        if sp: return sp["id"]
        pid = by_name.get((iso, norm_name(name)))
        if pid: return pid
        pid = new_pid(iso, name)
        by_name[(iso, norm_name(name))] = pid
        rec = {"id": pid, "name": name, "countryId": iso,
               "bio": f"{name}{(f' ({birth})' if birth else '')}, {country_name.get(iso, iso)} siyasetçisi olarak görev yapmaktadır."}
        if birth: rec["born"] = str(birth)
        persons_by_id[pid] = rec
        new_persons.append(rec)
        titles.setdefault(pid, {"tr": None, "en": None, "name": name, "countryId": iso, "seed": False, "terms": {}})
        return pid

    def add_term(pid, iso, title, start, rolekey):
        if not start or start < 1990: return False
        key = (pid, title, int(start))
        if key in existing_terms: return False
        tid = f"t-{pid}-{rolekey}-{int(start)}"
        i = 2
        while tid in term_ids:
            tid = f"t-{pid}-{rolekey}-{int(start)}-{i}"; i += 1
        term_ids.add(tid)
        new_terms.append({"id": tid, "personId": pid, "countryId": iso, "position": title, "startYear": int(start)})
        existing_terms.add(key)
        titles.setdefault(pid, {}).setdefault("terms", {}).setdefault(rolekey, {"title": title, "start": int(start)})
        return True

    def sparql(q):
        d = http_post_json("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, timeout=240)
        return d.get("results", {}).get("bindings", [])

    def discover(regex):
        q = f"""
SELECT DISTINCT ?pos ?posLabel WHERE {{
  ?pos rdfs:label ?posLabel.
  FILTER(LANG(?posLabel) = "en")
  FILTER(REGEX(?posLabel, "{regex}", "i"))
}} LIMIT 5000"""
        out = {}
        for b in sparql(q):
            def v(k, b=b):
                x = b.get(k); return x.get("value") if x else None
            qid = (v("pos") or "").rsplit("/", 1)[-1]
            if qid and v("posLabel"): out[qid] = v("posLabel")
        return out

    def holders(pos_items, iso_filter, title_fn, rolekey, label):
        added = 0
        items = sorted(pos_items.items())
        for group in chunks(items, 80):
            vals = " ".join(f"wd:{q}" for q, _ in group)
            label_by_qid = dict(group)
            q = f"""
SELECT ?personLabel ?pos ?start ?birth ?iso2 WHERE {{
  VALUES ?pos {{ {vals} }}
  ?person p:P39 ?st. ?st ps:P39 ?pos.
  FILTER NOT EXISTS {{ ?st pq:P582 ?anyEnd }}
  OPTIONAL {{ ?st pq:P580 ?start }}
  OPTIONAL {{ ?person wdt:P569 ?birth }}
  ?person wdt:P27 ?cit. ?cit wdt:P297 ?iso2.
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en" }}
}}"""
            try:
                bindings = sparql(q)
            except Exception as e:
                print(f"  [roles3] {label} holders chunk FAILED: {e}", flush=True); continue
            for b in bindings:
                def v(k, b=b):
                    x = b.get(k); return x.get("value") if x else None
                iso = v("iso2"); name = (v("personLabel") or "").strip()
                pos_qid = (v("pos") or "").rsplit("/", 1)[-1]
                lab = label_by_qid.get(pos_qid, "")
                start = year_of(v("start"))
                if iso not in country_ids or not name or name[0] == "Q" or not start: continue
                if iso_filter and iso not in iso_filter: continue
                title = title_fn(lab)
                if not title: continue
                pid = resolve(iso, name, year_of(v("birth")))
                if add_term(pid, iso, title, start, rolekey):
                    added += 1
            time.sleep(1.0)
        print(f"  [roles3] {label}: items={len(items)} terms_added={added} new_persons={len(new_persons)}", flush=True)
        return added

    def mayor_title(lab):
        m = _re.match(r"Mayor of (.+)$", lab, _re.I)
        return f"{m.group(1).strip()} Belediye Başkanı" if m else None
    def governor_title(lab):
        m = _re.match(r"Governor of (.+)$", lab, _re.I)
        return f"{m.group(1).strip()} Valisi" if m else None

    sweeps = [
        ("US senators", r"^United States Senator$", {"US"}, lambda lab: "Senatör (ABD)", "senator"),
        ("US governors", r"^Governor of [A-Z]", {"US"}, governor_title, "governor"),
        ("TR governors", r"^Governor of ", {"TR"}, governor_title, "governor"),
        ("TR mayors", r"^Mayor of ", {"TR"}, mayor_title, "mayor"),
    ]
    for label, regex, isos, tf, rk in sweeps:
        try:
            items = discover(regex)
        except Exception as e:
            print(f"  [roles3] {label} discover FAILED: {e}", flush=True); continue
        print(f"  [roles3] {label}: {len(items)} position items", flush=True)
        if items: holders(items, isos, tf, rk, label)

    PORTFOLIO_TR = {
        "finance": "Maliye", "foreign affairs": "Dışişleri", "interior": "İçişleri",
        "defence": "Savunma", "defense": "Savunma", "health": "Sağlık", "education": "Eğitim",
        "justice": "Adalet", "transport": "Ulaştırma", "energy": "Enerji", "agriculture": "Tarım",
        "economy": "Ekonomi", "trade": "Ticaret", "labour": "Çalışma", "labor": "Çalışma",
        "environment": "Çevre", "culture": "Kültür", "tourism": "Turizm", "industry": "Sanayi",
        "technology": "Teknoloji", "housing": "Konut", "social affairs": "Sosyal İşler",
    }
    def minister_title(lab):
        low = fold(lab)
        deputy = bool(_re.match(r"^(deputy|vice)", low))
        mm = _re.match(r"^(?:deputy minister|vice minister|minister) of ([a-z ]+?)(?: of | for | and |$)", low)
        if mm:
            tr_port = PORTFOLIO_TR.get(mm.group(1).strip())
            if deputy: return f"{tr_port} Bakan Yardımcısı" if tr_port else "Bakan Yardımcısı"
            return f"{tr_port} Bakanı" if tr_port else lab
        return "Bakan Yardımcısı" if deputy else None
    try:
        items = discover(r"^(Minister of|Deputy Minister|Vice Minister)")
        print(f"  [roles3] ministers: {len(items)} position items", flush=True)
        if items: holders(items, None, minister_title, "minister", "ministers")
    except Exception as e:
        print(f"  [roles3] ministers FAILED: {e}", flush=True)

    world["persons"] = list(persons_by_id.values())
    world["terms"] = world.get("terms", []) + new_terms
    wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"roles3 done: +persons={len(new_persons)} +terms={len(new_terms)} totals persons={len(world['persons'])} terms={len(world['terms'])}", flush=True)



# ---------------------------------------------------------------- wikilists: governors/senators from Wikipedia list tables
def wikilists_phase():
    """Parse CURRENT office-holder list tables (US Senate, US governors,
    Turkish provincial governors) from Wikipedia wikitext. Strict sanity
    gates: a sweep whose parsed count is implausible is skipped entirely."""
    import re as _re
    wp = ROOT / "scripts/world.json"
    world = json.loads(wp.read_text(encoding="utf-8"))
    ds, seed_by_country, _sp = load_seed()
    persons_by_id = {p["id"]: p for p in world.get("persons", [])}
    by_name = {}
    for person in world.get("persons", []):
        by_name.setdefault((person.get("countryId"), norm_name(person.get("name", ""))), person["id"])
    used_ids = set(persons_by_id)
    titles = world.setdefault("_personTitles", {})
    country_ids = {c["id"] for c in world.get("countries", [])}
    country_name = {c["id"]: c.get("name", c["id"]) for c in world.get("countries", [])}
    existing_terms = set()
    for t in world.get("terms", []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    for t in (ds.get("terms") or []):
        existing_terms.add((t.get("personId"), t.get("position"), t.get("startYear")))
    term_ids = {t.get("id") for t in world.get("terms", [])}
    new_persons, new_terms = [], []

    def new_pid(iso, name):
        base = f"{iso.lower()}-{slugify(name) or 'person'}"
        pid, i = base, 2
        while pid in used_ids:
            pid = f"{base}-{i}"; i += 1
        used_ids.add(pid)
        return pid

    def resolve(iso, name, wiki_title=None):
        sp = seed_person_match(iso, name, seed_by_country)
        if sp:
            pid = sp["id"]
        else:
            pid = by_name.get((iso, norm_name(name)))
            if not pid:
                pid = new_pid(iso, name)
                by_name[(iso, norm_name(name))] = pid
                rec = {"id": pid, "name": name, "countryId": iso,
                       "bio": f"{name}, {country_name.get(iso, iso)} siyasetçisi olarak görev yapmaktadır."}
                persons_by_id[pid] = rec
                new_persons.append(rec)
                titles.setdefault(pid, {"tr": None, "en": wiki_title, "name": name, "countryId": iso, "seed": False, "terms": {}})
                if wiki_title:
                    rec["wikipedia"] = "https://en.wikipedia.org/wiki/" + urllib.parse.quote(wiki_title.replace(" ", "_"))
        if wiki_title:
            titles.setdefault(pid, {}).setdefault("en", wiki_title)
        return pid

    def add_term(pid, iso, title, start, rolekey):
        if not start or start < 1990: return False
        key = (pid, title, int(start))
        if key in existing_terms: return False
        tid = f"t-{pid}-{rolekey}-{int(start)}"
        i = 2
        while tid in term_ids:
            tid = f"t-{pid}-{rolekey}-{int(start)}-{i}"; i += 1
        term_ids.add(tid)
        new_terms.append({"id": tid, "personId": pid, "countryId": iso, "position": title, "startYear": int(start)})
        existing_terms.add(key)
        titles.setdefault(pid, {}).setdefault("terms", {}).setdefault(rolekey, {"title": title, "start": int(start)})
        return True

    def fetch_wikitext(wiki, title):
        params = {"action": "parse", "prop": "wikitext", "format": "json", "page": title, "formatversion": "2"}
        js = http_get(f"https://{wiki}.wikipedia.org/w/api.php", params, timeout=120)
        if isinstance(js, (bytes, bytearray)):
            js = json.loads(js.decode("utf-8", "replace"))
        return ((js.get("parse") or {}).get("wikitext") or "")

    SORTNAME_RE = _re.compile(r"\{\{sortname\|([^}]+)\}\}")
    DTS_RE = _re.compile(r"\{\{dts\|((?:19|20)\d\d)")
    SORTVAL_RE = _re.compile(r'data-sort-value="((?:19|20)\d\d)/')
    SEN_STATE_RE = _re.compile(r"List of United States senators from ([^|\]}]+)")
    GOV_STATE_RE = _re.compile(r"\[\[Governor of ([^|\]]+)(?:\|[^\]]*)?\]\]")

    def row_chunks(text):
        # wikitable rows are separated by lines starting with |-
        parts = _re.split(r"(?m)^\|-+", text)
        return [c for c in parts if "{{sortname" in c]

    JUNK_WORDS = ("university", "college", "house of representatives", "senate",
                  "secretary", "province", "school district", "public schools",
                  "city council", "county,", "attorney general", "mayor of",
                  "law center", "high school", "academy", "air force",
                  "navy", "army", "national committee", "institute", "u.s. state")

    def parse_sortname_rows(text, kind):
        """US Senate/governor tables store person names in {{sortname|Given|Surname}}
        (optional 3rd param = full name/link). State comes from the row (senators:
        'List of United States senators from X', carried over for rowspan rows;
        governors: [[Governor of X|...]]). Term start: {{dts|YYYY}} or
        data-sort-value="YYYY/..." after the name cell."""
        rows, state = [], None
        for chunk in row_chunks(text):
            if kind == "senator":
                ms = SEN_STATE_RE.search(chunk)
                if ms: state = ms.group(1).strip()
            else:
                mg = GOV_STATE_RE.search(chunk)
                if mg: state = mg.group(1).strip()
            m = SORTNAME_RE.search(chunk)
            if not m: continue
            parts = [pp.strip() for pp in m.group(1).split("|")]
            parts = [pp for pp in parts if pp and "{{" not in pp and "}}" not in pp]
            if len(parts) >= 3 and 2 <= len(parts[2].split()) <= 4 and all(t[0].isalpha() for t in parts[2].split()):
                name = wiki = parts[2]
            elif len(parts) >= 2:
                name = wiki = f"{parts[0]} {parts[1]}"
            else:
                continue
            toks = name.split()
            if not (2 <= len(toks) <= 4): continue
            if any(not t[0].isalpha() for t in toks): continue
            if any(ch.isdigit() for ch in name): continue
            if any(bad in fold(name) for bad in JUNK_WORDS): continue
            tail = chunk[m.end():]
            md = DTS_RE.search(tail) or SORTVAL_RE.search(tail)
            start = int(md.group(1)) if md else None
            rows.append({"name": name, "wiki": wiki, "state": state, "start": start})
        return rows

    def apply_rows(rows, iso, title_fn, rolekey, gate, label):
        uniq = {}
        for r in rows:
            uniq.setdefault(norm_name(r["name"]), r)
        rows = list(uniq.values())
        print(f"  [wikilists] {label}: parsed={len(rows)} expected={gate}", flush=True)
        if not (gate[0] <= len(rows) <= gate[1]):
            print(f"  [wikilists] {label} SKIPPED (count outside gate)", flush=True)
            return 0
        before_p = len(new_persons)
        added_t = 0
        for r in rows:
            pid = resolve(iso, r["name"], r.get("wiki"))
            if add_term(pid, iso, title_fn(r), r.get("start"), rolekey):
                added_t += 1
        added_p = len(new_persons) - before_p
        print(f"  [wikilists] {label}: +persons={added_p} +terms={added_t}", flush=True)
        return added_t

    # --- US senators (100 seats)
    try:
        wt = fetch_wikitext("en", "List of current United States senators")
        rows = parse_sortname_rows(wt, "senator")
        apply_rows(rows, "US", lambda r: "Senatör (ABD)", "senator", (95, 105), "US senators")
    except Exception as e:
        print(f"  [wikilists] US senators failed: {e}", flush=True)

    # --- US governors (50 states + DC/territories)
    try:
        wt = fetch_wikitext("en", "List of current United States governors")
        rows = parse_sortname_rows(wt, "governor")
        apply_rows(rows, "US", lambda r: f"{r['state']} Valisi" if r.get("state") else "Eyalet Valisi", "governor", (52, 62), "US governors")
    except Exception as e:
        print(f"  [wikilists] US governors failed: {e}", flush=True)

    # NOTE: TR provincial governors / metropolitan mayors have no list table with a
    # governor column on en/tr Wikipedia (Provinces of Turkey & Türkiye'nin illeri
    # tables carry no governor column) -> left pending official sources, no guessing.

    world["persons"] = list(persons_by_id.values())
    world["terms"] = world.get("terms", []) + new_terms
    wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wikilists done: +persons={len(new_persons)} +terms={len(new_terms)} totals persons={len(world['persons'])} terms={len(world['terms'])}", flush=True)


# ---------------------------------------------------------------- bios fixup (curl-backed extracts)
def bios_phase():
    for h in ("tr.wikipedia.org", "en.wikipedia.org"):
        resolve_host(h)
    wp = ROOT / "scripts/world.json"
    world = json.loads(wp.read_text(encoding="utf-8"))
    titles = world.get("_personTitles") or {}
    by_id = {p["id"]: p for p in world.get("persons", [])}
    targets = [pid for pid, rec in by_id.items() if "olarak görev yapmaktadır" in (rec.get("bio") or "")]
    req = {}
    for pid in targets:
        t = titles.get(pid) or {}
        title = t.get("tr") or t.get("name")
        if title: req[pid] = title
    print(f"bios fixup: {len(req)} persons", flush=True)
    fixed = 0
    uniq_titles = sorted(set(req.values()))
    by_title = {}
    for pid, title in req.items():
        by_title.setdefault(title, []).append(pid)
    for group in chunks(uniq_titles, 40):
        try:
            extracts = wiki_extracts("trwiki", group)
        except Exception as e:
            print(f"  bios batch error: {e}", flush=True); extracts = {}
        for title in group:
            ex = extracts.get(title, "")
            if ex and len(ex) >= 60:
                for pid in by_title.get(title, []):
                    by_id[pid]["bio"] = ex; fixed += 1
        wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"  bios progress: fixed={fixed}", flush=True)
        time.sleep(0.5)
    print(f"  person bios fixed: {fixed}", flush=True)
    cnames = [c["name"] for c in world.get("countries", []) if "bölgesinde bir ülkedir" in (c.get("summary") or "")]
    cex = wiki_extracts("trwiki", sorted(set(cnames))) if cnames else {}
    cfixed = 0
    for c in world.get("countries", []):
        ex = cex.get(c["name"], "")
        if ex and len(ex) >= 60:
            c["summary"] = ex
            c["wikipedia"] = "https://tr.wikipedia.org/wiki/" + urllib.parse.quote(c["name"].replace(" ", "_"))
            cfixed += 1
    print(f"  country summaries fixed: {cfixed}/{len(cnames)}", flush=True)
    wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print("bios phase written", flush=True)

# ---------------------------------------------------------------- MPs phase (TBMM pilot)
def mps_phase():
    world_p = ROOT / "scripts/world.json"
    world = json.loads(world_p.read_text(encoding="utf-8"))
    # find TBMM member position QID
    res = http_get("https://www.wikidata.org/w/api.php",
                   {"action": "wbsearchentities", "search": "Member of the Grand National Assembly of Turkey",
                    "language": "en", "type": "item", "limit": 5, "format": "json"}, timeout=60)
    hits = res.get("search") or []
    if not hits:
        print("MP position QID not found via en search; trying tr...", flush=True)
        res = http_get("https://www.wikidata.org/w/api.php",
                       {"action": "wbsearchentities", "search": "Türkiye Büyük Millet Meclisi milletvekili",
                        "language": "tr", "type": "item", "limit": 5, "format": "json"}, timeout=60)
        hits = res.get("search") or []
    if not hits:
        print("!! TBMM member position not found; MPs phase aborted", flush=True); return
    qid = hits[0]["id"]
    print(f"TBMM member position: {qid} ({(hits[0].get('label') or '')})", flush=True)
    q = f"""
SELECT ?person ?personLabel ?birth ?start ?end ?partyLabel ?party WHERE {{
  ?person p:P39 ?st. ?st ps:P39 wd:{qid}.
  OPTIONAL {{ ?st pq:P580 ?start }}
  OPTIONAL {{ ?st pq:P582 ?end }}
  OPTIONAL {{ ?person wdt:P569 ?birth }}
  OPTIONAL {{ ?person wdt:P102 ?party }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "tr,en" }}
}} LIMIT 5000"""
    d = http_post_json("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, timeout=240)
    rows = []
    for b in d.get("results", {}).get("bindings", []):
        def v(k): return (b.get(k) or {}).get("value")
        end = year_of(v("end"))
        if end and end < CURRENT_YEAR: continue
        label = v("personLabel")
        if not label: continue
        rows.append({"qid": (v("person") or "").rsplit("/", 1)[-1], "label": label.strip(),
                     "birth": year_of(v("birth")), "start": year_of(v("start")),
                     "party": v("partyLabel"), "partyQid": (v("party") or "").rsplit("/", 1)[-1] if v("party") else None})
    # dedupe by qid (latest start)
    byq = {}
    for r in rows:
        if r["qid"] not in byq or (r["start"] or 0) > (byq[r["qid"]]["start"] or 0):
            byq[r["qid"]] = r
    rows = [r for r in byq.values() if r.get("start") and r["start"] >= 2018]
    print(f"current TBMM members from Wikidata (term start >= 2018, no end before 2026): {len(rows)}", flush=True)

    # seed parties for name matching
    ds, _, seed_parties = load_seed()
    seed_party_by_cc_name = {(p.get("countryId"), norm_name(p.get("name", ""))): p["id"] for p in seed_parties}
    existing_party_ids = {p["id"] for p in world.get("parties", [])}
    existing_party_key = {}
    for p in world.get("parties", []):
        existing_party_key[(p.get("countryId"), norm_name(p.get("name", "")))] = p["id"]
    def party_for(label_name):
        if not label_name: return None
        k = ("TR", norm_name(label_name))
        if k in seed_party_by_cc_name: return seed_party_by_cc_name[k]
        if k in existing_party_key: return existing_party_key[k]
        pid = f"tr-mp-{slugify(label_name) or 'party'}"
        base, i = pid, 2
        while pid in existing_party_ids:
            pid = f"{base}-{i}"; i += 1
        existing_party_ids.add(pid); existing_party_key[k] = pid
        world["parties"].append({"id": pid, "countryId": "TR", "name": label_name, "color": "#64748b"})
        return pid

    existing_ids = {p["id"] for p in world.get("persons", [])}
    existing_keys = {(p.get("countryId"), norm_name(p.get("name", ""))) for p in world.get("persons", [])}
    # include seed persons
    for p in ds.get("persons", []):
        existing_keys.add((p.get("countryId"), norm_name(p.get("name", ""))))
    added_p = added_t = 0
    for r in sorted(rows, key=lambda x: slugify(x["label"])):
        key = ("TR", norm_name(r["label"]))
        if key in existing_keys: continue
        base = f"tr-mp-{slugify(r['label']) or 'uye'}"
        pid, i = base, 2
        while pid in existing_ids:
            pid = f"{base}-{i}"; i += 1
        existing_ids.add(pid); existing_keys.add(key)
        born = f" ({r['birth']})" if r.get("birth") else ""
        sy = r.get("start") or 2023
        world["persons"].append({
            "id": pid, "name": r["label"], "countryId": "TR",
            "bio": f"{r['label']}{born}, Türkiye Büyük Millet Meclisi milletvekili (görev başlangıcı: {sy}).",
        })
        if r.get("birth"):
            world["persons"][-1]["born"] = str(r["birth"])
        term = {"id": f"t-{pid}-mp", "personId": pid, "countryId": "TR",
                "position": "Milletvekili", "startYear": int(sy)}
        pp = party_for(r.get("party"))
        if pp: term["partyId"] = pp
        world["terms"].append(term)
        added_p += 1; added_t += 1
    world_p.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"MPs added: persons={added_p} terms={added_t}; world totals persons={len(world['persons'])} terms={len(world['terms'])}", flush=True)

if __name__ == "__main__":
    phase = sys.argv[1] if len(sys.argv) > 1 else "all"
    if phase in ("data", "all"):
        data_phase()
    if phase in ("bios", "all"):
        bios_phase()
    if phase in ("photos", "all"):
        photos_phase()
    if phase in ("photosdl", "all"):
        photosdl_phase()
    if phase in ("atstart", "all"):
        atstart_phase()
    if phase in ("mps", "all"):
        mps_phase()
    if phase in ("mpphotos",):
        mpphotos_phase()
    if phase in ("more",):
        more_phase()
    if phase in ("more2",):
        more2_phase()
    if phase in ("roles2",):
        roles2_phase()
    if phase in ("roles3",):
        roles3_phase()
    if phase in ("wikilists",):
        wikilists_phase()
    print("GEN-WORLD DONE", flush=True)
