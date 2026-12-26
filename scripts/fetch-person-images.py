#!/usr/bin/env python3
"""
Fetch leader portraits from Wikimedia (free-licensed Commons images).

For every person in the seed dataset this script downloads:
  * a current / latest portrait  -> public/persons/<id>-current.jpg
  * a portrait from around the start of their first term in office
                                   -> public/persons/<id>-at-start.jpg
and writes attribution metadata to scripts/person-images.json, which
scripts/build-data.mjs merges into dataset.json (person.images).

Rules enforced here (data-honesty policy):
  * Only freely licensed Commons images are used (CC / public domain).
    Non-free (fair-use) Wikipedia images are rejected.
  * The "at start" photo is chosen by the date closest to the first term,
    and its real photo date is stored, so the UI can caption it honestly
    (e.g. "2004" for a 2003 inauguration-era portrait).
  * Credit, license and source page are recorded for every photo.

Run:  npm run images:fetch        (needs internet; stdlib + Pillow)
"""
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from io import BytesIO
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "persons"
META_PATH = ROOT / "scripts" / "person-images.json"
UA = "GlobalPublicAccountability/1.0 (open-source research platform; python-image-fetch)"

ENWIKI = "https://en.wikipedia.org/w/api.php"
COMMONS = "https://commons.wikimedia.org/w/api.php"

# Person id -> English Wikipedia article title (when it differs from the name)
TITLE_OVERRIDES = {
    "us-trump": "Donald Trump",
}

# Persons without a term in the dataset (photo target year only)
FIRST_TERM_OVERRIDE = {
    "tr-ozkan": (1991, 6),  # first became Prime Minister in 1991
}

BAD_TITLE_WORDS = [
    "signature", "logo", "coat of arms", "seal", "map", "flag", "poster",
    "stamp", "coin", "banknote", "document", "conference table", "summit group",
]


def api_get(base, params, retries=5):
    params = {**params, "format": "json", "formatversion": "2"}
    url = base + "?" + urllib.parse.urlencode(params)
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                data = json.load(r)
            if "error" in data:
                raise RuntimeError(str(data["error"]))
            return data
        except Exception as e:  # noqa: BLE001 - retry transient API errors
            wait = min(2 ** attempt, 20)
            print(f"  ! API retry {attempt + 1}/{retries} after {wait}s ({e})", flush=True)
            time.sleep(wait)
    raise RuntimeError(f"API failed: {url}")


def fetch_bytes(url, retries=4):
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            if attempt == retries - 1:
                raise
            time.sleep(2 * (attempt + 1))
    raise RuntimeError("unreachable")


def clean_html(s):
    if not s:
        return ""
    s = re.sub(r"<[^>]+>", " ", s)
    s = s.replace("&nbsp;", " ").strip()
    return re.sub(r"\s+", " ", s)


def meta(em, key):
    return clean_html((em.get(key) or {}).get("value", ""))


def normalize(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    return s.lower()


def photo_date(em, title):
    """Best-effort photo date (datetime.date or None) from Commons metadata/title."""
    raw = meta(em, "DateTimeOriginal") or meta(em, "DateTime")
    m = re.search(r"(\d{4})-(\d{2})-(\d{2})", raw or "")
    if m:
        try:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            pass
    m = re.search(r"\b((?:19|20)\d{2})\b", (title or "") + " " + (raw or ""))
    if m:
        return date(int(m.group(1)), 1, 1)
    return None


def imageinfo_record(page):
    """Normalize a Commons/enwiki imageinfo payload into one dict."""
    infos = page.get("imageinfo") or []
    if not infos:
        return None
    ii = infos[0]
    em = ii.get("extmetadata", {}) or {}
    license_name = meta(em, "LicenseShortName")
    is_free = bool(license_name) and "fair use" not in license_name.lower() and "non-free" not in license_name.lower()
    return {
        "title": page.get("title", ""),
        "thumbUrl": (ii.get("thumburl") or "").split("?")[0],
        "url": (ii.get("url") or "").split("?")[0],
        "sourceUrl": ii.get("descriptionurl", ""),
        "width": ii.get("width") or 0,
        "height": ii.get("height") or 0,
        "mime": ii.get("mime", ""),
        "license": license_name,
        "credit": meta(em, "Credit") or meta(em, "Artist"),
        "description": meta(em, "ImageDescription"),
        "date": photo_date(em, page.get("title", "")),
        "free": is_free,
    }


def commons_file(filename):
    """imageinfo for a Commons file title (without 'File:' prefix ok)."""
    title = filename if filename.startswith("File:") else f"File:{filename}"
    d = api_get(COMMONS, {
        "action": "query", "titles": title, "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata", "iiurlwidth": "640",
    })
    pages = d.get("query", {}).get("pages", [])
    if not pages or pages[0].get("missing"):
        return None
    return imageinfo_record(pages[0])


def enwiki_pageimage(title):
    d = api_get(ENWIKI, {
        "action": "query", "titles": title, "prop": "pageimages",
        "piprop": "original|thumbnail", "pithumbsize": "640",
    })
    pages = d.get("query", {}).get("pages", [])
    if not pages or pages[0].get("missing"):
        return None, None
    page = pages[0]
    return page.get("title"), page


def current_photo(person):
    title = TITLE_OVERRIDES.get(person["id"], person["name"])
    resolved, page = enwiki_pageimage(title)
    if page:
        original = ((page.get("original") or {}).get("source") or "").split("?")[0]
        filename = urllib.parse.unquote(original.rstrip("/").split("/")[-1]) if original else ""
        if filename:
            rec = commons_file(filename)
            if rec and rec["free"] and rec["thumbUrl"]:
                return rec
            # Not on Commons (or not free): try enwiki imageinfo, accept only if free
            d = api_get(ENWIKI, {
                "action": "query", "titles": f"File:{filename}", "prop": "imageinfo",
                "iiprop": "url|size|mime|extmetadata", "iiurlwidth": "640",
            })
            pages = d.get("query", {}).get("pages", [])
            if pages and not pages[0].get("missing"):
                rec = imageinfo_record(pages[0])
                if rec and rec["free"] and rec["thumbUrl"]:
                    return rec
    return None


def commons_search(query, limit=10):
    d = api_get(COMMONS, {
        "action": "query", "generator": "search", "gsrsearch": query,
        "gsrlimit": str(limit), "gsrnamespace": "6",
        "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata", "iiurlwidth": "640",
    })
    out = []
    for p in d.get("query", {}).get("pages", []):
        rec = imageinfo_record(p)
        if rec:
            out.append(rec)
    return out


def surname_tokens(name):
    parts = normalize(name).split()
    keep = [p for p in parts if p not in {"de", "del", "la", "jr", "sr", "ii", "iii"}]
    return keep[-2:] if keep else parts[-1:]


def start_photo(person, target):
    name = person["name"]
    year = target.year
    queries = [
        f"{name} {year}",
        f"{name} {year} portrait",
        f"{name} {year + 1}",
        f"{name} official portrait",
    ]
    candidates = []
    seen = set()
    for q in queries:
        time.sleep(0.6)
        try:
            results = commons_search(q, limit=10)
        except Exception as e:  # noqa: BLE001
            print(f"  ! search failed ({q}): {e}", flush=True)
            continue
        for rec in results:
            if rec["title"] in seen:
                continue
            seen.add(rec["title"])
            candidates.append(rec)

    toks = surname_tokens(name)
    best, best_score = None, -10**9
    for rec in candidates:
        if not rec["free"] or not rec["thumbUrl"]:
            continue
        if rec["mime"] not in ("image/jpeg", "image/png"):
            continue
        title_l = normalize(rec["title"])
        desc_l = normalize(rec["description"])
        if any(w in title_l for w in BAD_TITLE_WORDS):
            continue
        if not any(tok in title_l or tok in desc_l for tok in toks):
            continue
        if rec["width"] < 250:
            continue
        ratio = (rec["height"] / rec["width"]) if rec["width"] else 0
        score = 0.0
        if rec["date"] is not None:
            diff_years = abs((rec["date"] - target).days) / 365.25
            if diff_years > 8:
                continue
            score -= diff_years * 12
            if rec["date"].year == year:
                score += 25
        else:
            score -= 40  # undated: only as last resort
        if ratio >= 1.1:
            score += 20
        elif ratio >= 0.8:
            score += 10
        elif ratio < 0.6:
            score -= 12
        if all(normalize(w) in title_l for w in toks):
            score += 10
        if normalize(name.split()[0]) in desc_l:
            score += 5
        for kw in ("portrait", "inaugur", "official", "sworn", "taking office", "president", "prime minister", "chancellor"):
            if kw in title_l or kw in desc_l:
                score += 4
        if " and " in title_l:
            score -= 8  # likely a group photo
        if score > best_score:
            best, best_score = rec, score
    return best


def save_image(rec, dest):
    from PIL import Image  # Pillow: normalize to JPEG <=640px wide
    data = fetch_bytes(rec["thumbUrl"])
    img = Image.open(BytesIO(data)).convert("RGB")
    if img.width > 640:
        img = img.resize((640, round(img.height * 640 / img.width)))
    dest.parent.mkdir(parents=True, exist_ok=True)
    img.save(dest, "JPEG", quality=82)
    return dest


def public_record(rec, dest, extra=None):
    out = {
        "src": f"persons/{dest.name}",
        "title": rec["title"].removeprefix("File:").replace("_", " "),
        "sourceUrl": rec["sourceUrl"],
        "credit": rec["credit"][:300],
        "license": rec["license"],
        "year": rec["date"].year if rec["date"] else None,
        "date": rec["date"].isoformat() if rec["date"] else None,
    }
    if extra:
        out.update(extra)
    return out


def main():
    dataset = json.loads((ROOT / "public" / "data" / "dataset.json").read_text(encoding="utf-8"))
    terms_by_person = {}
    for t in dataset["terms"]:
        terms_by_person.setdefault(t["personId"], []).append(t)

    results = {}
    failures = []
    for person in dataset["persons"]:
        pid = person["id"]
        print(f"[{pid}] {person['name']}", flush=True)
        entry = {}

        # --- current portrait ---
        try:
            rec = current_photo(person)
            if rec:
                dest = OUT_DIR / f"{pid}-current.jpg"
                save_image(rec, dest)
                entry["current"] = public_record(rec, dest)
                print(f"  current: {rec['title']} ({rec['license']})", flush=True)
            else:
                print("  current: NOT FOUND (free)", flush=True)
                failures.append(f"{pid}:current")
        except Exception as e:  # noqa: BLE001
            print(f"  current FAILED: {e}", flush=True)
            failures.append(f"{pid}:current")

        # --- at-start-of-first-term portrait ---
        terms = sorted(terms_by_person.get(pid, []), key=lambda t: (t["startYear"], t.get("startMonth") or 1))
        if pid in FIRST_TERM_OVERRIDE:
            y, m = FIRST_TERM_OVERRIDE[pid]
            target = date(y, m, 1)
        elif terms:
            t0 = terms[0]
            target = date(t0["startYear"], t0.get("startMonth") or 1, 1)
        else:
            target = date(2000, 1, 1)
        try:
            rec = start_photo(person, target)
            if rec:
                dest = OUT_DIR / f"{pid}-at-start.jpg"
                save_image(rec, dest)
                entry["atStart"] = public_record(rec, dest, {"targetYear": target.year})
                print(f"  at-start(target {target.year}): {rec['title']} date={rec['date']} ({rec['license']})", flush=True)
            else:
                print(f"  at-start(target {target.year}): NOT FOUND", flush=True)
                failures.append(f"{pid}:atStart")
        except Exception as e:  # noqa: BLE001
            print(f"  at-start FAILED: {e}", flush=True)
            failures.append(f"{pid}:atStart")

        if entry:
            results[pid] = entry
        time.sleep(0.4)

    META_PATH.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nWrote {META_PATH} ({len(results)} people)")
    if failures:
        print("MISSING:", ", ".join(failures))
        sys.exit(2)


if __name__ == "__main__":
    main()
