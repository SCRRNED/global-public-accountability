#!/usr/bin/env python3
"""Harvest current Turkish provincial governors ('Vali') and city mayors
('belediye başkanı' infobox param) from tr.wikipedia province articles
({{Türkiye il bilgi kutusu}}). No fabricated dates: a term startYear is
only set when the vali cell's own reference carries a YYYYMMDD date
(typically the Resmî Gazete appointment decree). Writes scripts/world.json.
"""
import json, re, sys, time, unicodedata, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UA = {"User-Agent": "GlobalPublicAccountability/1.0 (research; tr-il-harvest)"}

def fold(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    return s.lower().replace("ı", "i").replace("ş", "s").replace("ğ", "g")

def slugify(name):
    s = fold(name)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:60]

def norm_name(name):
    return re.sub(r"\s+", " ", fold(name)).strip()

def http_get_json(url, params, timeout=90):
    full = url + "?" + urllib.parse.urlencode(params)
    for attempt in range(4):
        try:
            req = urllib.request.Request(full, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8", "replace"))
        except Exception as e:
            wait = 5 * (attempt + 1)
            print(f"  retry {attempt+1} after {wait}s ({e})", flush=True)
            time.sleep(wait)
    raise RuntimeError(f"fetch failed: {full[:120]}")

def province_titles():
    """(title, display) pairs from trwiki 'Türkiye'nin illeri' wikitext if
    cached at /tmp/triller.json, else fetch. Display = link text."""
    p = Path("/tmp/triller.json")
    if p.exists():
        d = json.loads(p.read_text(encoding="utf-8"))
        wt = ((d.get("parse") or {}).get("wikitext") or "")
    else:
        d = http_get_json("https://tr.wikipedia.org/w/api.php",
                          {"action": "parse", "prop": "wikitext", "format": "json",
                           "formatversion": "2", "page": "Türkiye'nin illeri"})
        wt = ((d.get("parse") or {}).get("wikitext") or "")
    out = []
    for m in re.finditer(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", wt):
        if m.group(1).strip().endswith("(il)"):
            disp = (m.group(2) or "").strip() or re.sub(r"\s*\(il\)$", "", m.group(1).strip())
            out.append((m.group(1).strip(), disp))
    seen, res = set(), []
    for t, disp in out:
        if t not in seen:
            seen.add(t); res.append((t, disp))
    return res

LINK_RE = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]*))?\]\]")

def clean_display(target, disp):
    name = (disp or target or "").strip()
    name = re.sub(r"\s*\((vali|siyasetçi|büyükşehir belediye başkanı|belediye başkanı)\)\s*$", "", name, flags=re.I)
    return name.strip()

def cell_of(content, param):
    m = re.search(r"(?m)^\|\s*" + re.escape(param) + r"\s*=\s*(.*?)(?=^\||^\}\})", content, re.S)
    return m.group(1).strip() if m else ""

def strip_refs(cell):
    return re.sub(r"\{\{.*?\}\}", " ", cell, flags=re.S)

def cell_person(cell):
    """(display_name, link_target) or (None, None)."""
    lm = LINK_RE.search(cell)
    if lm:
        return clean_display(lm.group(1), lm.group(2)), lm.group(1).strip()
    txt = re.sub(r"<[^>]+>", " ", strip_refs(cell))
    txt = re.sub(r"\s+", " ", txt).strip(" .")
    # plain text: take first 1-4 word chunk before '('
    txt = txt.split("(")[0].strip()
    words = txt.split()
    if 2 <= len(words) <= 4 and all(w[0].isalpha() for w in words if w):
        return txt, None
    return None, None

TR_MONTHS = r"(?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)"
def cell_ref_year(cell):
    mt = re.search(r"\d{1,2}\s+" + TR_MONTHS + r"\s+((?:19|20)\d{2})", cell)
    if mt and 2000 <= int(mt.group(1)) <= 2026:
        return int(mt.group(1))
    mi = re.search(r"\b((?:19|20)\d{2})[-/](?:0[1-9]|1[0-2])[-/](?:0[1-9]|[12]\d|3[01])\b", cell)
    if mi and 2000 <= int(mi.group(1)) <= 2026:
        return int(mi.group(1))
    for m in re.finditer(r"((?:19|20)\d{2})(\d{2})(\d{2})", cell):
        y, mo, dd = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if 2000 <= y <= 2026 and 1 <= mo <= 12 and 1 <= dd <= 31:
            return y
    return None

def main():
    wp = ROOT / "scripts/world.json"
    world = json.loads(wp.read_text(encoding="utf-8"))
    dataset = json.loads((ROOT / "public/data/dataset.json").read_text(encoding="utf-8"))
    titles = world.setdefault("_personTitles", {})
    by_name = {}
    for person in dataset.get("persons", []):
        if person.get("countryId") == "TR":
            by_name.setdefault(norm_name(person.get("name", "")), person["id"])
    world_ids = {p["id"] for p in world.get("persons", [])}
    parties = world.get("parties", []) or dataset.get("parties", [])
    party_by_token = {}
    for pa in parties:
        for key in (pa.get("abbr"), pa.get("name"), pa.get("id")):
            if key:
                party_by_token[fold(key)] = pa["id"]
    print("TR parti eşlemeleri örnek:", {k: v for k, v in list(party_by_token.items())[:6]}, flush=True)

    provs = province_titles()
    print(f"il makalesi: {len(provs)}", flush=True)
    if not (75 <= len(provs) <= 85):
        print("ABORT: il sayısı beklenmedik", flush=True); return

    contents = {}
    for i in range(0, len(provs), 40):
        batch = provs[i:i + 40]
        d = http_get_json("https://tr.wikipedia.org/w/api.php",
                          {"action": "query", "format": "json", "formatversion": "2",
                           "prop": "revisions", "revslots": "main", "rvprop": "content",
                           "titles": "|".join(t for t, _ in batch)})
        for pg in ((d.get("query") or {}).get("pages") or []):
            revs = pg.get("revisions") or []
            c = (revs[0].get("content") if revs else "") or ""
            if not c and revs:
                c = (((revs[0].get("slots") or {}).get("main") or {}).get("content") or "")
            contents[pg.get("title")] = c
        print(f"  batch {i//40+1}: {len(batch)} makale", flush=True)
        time.sleep(4)

    existing_terms = {(t.get("personId"), t.get("position"), t.get("startYear")) for t in world.get("terms", [])}
    existing_terms |= {(t.get("personId"), t.get("position"), t.get("startYear")) for t in dataset.get("terms", [])}
    term_ids = {t.get("id") for t in world.get("terms", [])}
    used_ids = set(world_ids)

    def new_pid(name):
        base = f"tr-{slugify(name) or 'person'}"
        pid, n = base, 2
        while pid in used_ids or pid in by_name.values():
            pid = f"{base}-{n}"; n += 1
        used_ids.add(pid)
        return pid

    new_persons, new_terms = {}, []
    stats = {"vali_found": 0, "vali_new": 0, "vali_term": 0, "mayor_found": 0, "mayor_new": 0, "mayor_term": 0, "matched_existing": 0}

    def ensure_person(name, link_target, bio_kind, prov_display):
        key = norm_name(name)
        pid = by_name.get(key)
        if pid:
            stats["matched_existing"] += 1
        else:
            pid = new_pid(name)
            by_name[key] = pid
            rec = {"id": pid, "name": name, "countryId": "TR",
                   "bio": f"{name}, {prov_display} {bio_kind} olarak görev yapmaktadır."}
            if link_target:
                rec["wikipedia"] = "https://tr.wikipedia.org/wiki/" + urllib.parse.quote(link_target.replace(" ", "_"))
            new_persons[pid] = rec
            titles.setdefault(pid, {"tr": link_target, "en": None, "name": name, "countryId": "TR", "seed": False, "terms": {}})
            if bio_kind == "belediye başkanı": stats["mayor_new"] += 1
            else: stats["vali_new"] += 1
        tt = titles.setdefault(pid, {})
        if link_target and not tt.get("tr"):
            tt["tr"] = link_target
        return pid

    def add_term(pid, position, year, rolekey):
        if not year: return False
        key = (pid, position, int(year))
        if key in existing_terms: return False
        tid = f"t-{pid}-{rolekey}-{int(year)}"
        n = 2
        while tid in term_ids:
            tid = f"t-{pid}-{rolekey}-{int(year)}-{n}"; n += 1
        term_ids.add(tid)
        new_terms.append({"id": tid, "personId": pid, "countryId": "TR", "position": position, "startYear": int(year)})
        existing_terms.add(key)
        titles.setdefault(pid, {}).setdefault("terms", {}).setdefault(rolekey, {"title": position, "start": int(year)})
        return True

    missing_vali = []
    for title, disp in provs:
        content = contents.get(title, "")
        if not content:
            missing_vali.append(title + " (içerik yok)"); continue
        # --- Vali
        cell = cell_of(content, "vali")
        if cell:
            name, target = cell_person(cell)
            if name and 2 <= len(name.split()) <= 4:
                stats["vali_found"] += 1
                pid = ensure_person(name, target, "valisi", disp)
                if add_term(pid, f"{disp} Valisi", cell_ref_year(cell), "governor"):
                    stats["vali_term"] += 1
            else:
                missing_vali.append(title)
        # --- Belediye başkanı (il makalesindeki güncel başkan)
        cell = cell_of(content, "belediye başkanı")
        if cell:
            name, target = cell_person(cell)
            if name and 2 <= len(name.split()) <= 4:
                stats["mayor_found"] += 1
                pid = ensure_person(name, target, "belediye başkanı", disp)
                # term year: ref dates in cell are unreliable for mayors -> skip year
                tt = titles.setdefault(pid, {}).setdefault("terms", {})
                tt.setdefault("mayor", {"title": f"{disp} Belediye Başkanı", "start": None})
                # party: strip refs/links, search known tokens
                txt = LINK_RE.sub(lambda m: (m.group(2) or m.group(1)), strip_refs(cell))
                txt = fold(re.sub(r"<[^>]+>", " ", txt))
                for tok, paid in party_by_token.items():
                    if tok and re.search(r"(?<![a-zçğıöşü])" + re.escape(tok) + r"(?![a-zçğıöşü])", txt):
                        if pid in new_persons:
                            new_persons[pid]["partyId"] = paid
                        tt["partyRaw"] = paid
                        break

    print("stats:", stats, flush=True)
    print("vali bulunamayan iller:", missing_vali, flush=True)
    if stats["vali_found"] < 60 or stats["vali_found"] < 0.7 * len(provs):
        print("ABORT: vali sayısı kapı dışında, yazılmıyor", flush=True); return
    world["persons"] = world.get("persons", []) + list(new_persons.values())
    world["terms"] = world.get("terms", []) + new_terms
    wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"tr-il-harvest done: +persons={len(new_persons)} +terms={len(new_terms)} totals persons={len(world['persons'])} terms={len(world['terms'])}", flush=True)

if __name__ == "__main__":
    main()
