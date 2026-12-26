#!/usr/bin/env python3
"""Second pass for provinces whose il article uses the generic settlement
infobox (no 'vali' param): try the province article again with alternate
params, then the '{Province} Valiliği' article. Also covers any province
missing from the first pass. No fabricated dates (ref-date years only)."""
import json, re, sys, time, unicodedata, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UA = {"User-Agent": "GlobalPublicAccountability/1.0 (research; tr-vali-fixup)"}

def fold(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    return s.lower().replace("ı", "i").replace("ş", "s").replace("ğ", "g")

def slugify(name):
    s = re.sub(r"[^a-z0-9]+", "-", fold(name)).strip("-")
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

def fetch_contents(titles, wiki="tr"):
    out = {}
    for i in range(0, len(titles), 40):
        batch = titles[i:i + 40]
        d = http_get_json(f"https://{wiki}.wikipedia.org/w/api.php",
                          {"action": "query", "format": "json", "formatversion": "2",
                           "prop": "revisions", "revslots": "main", "rvprop": "content",
                           "titles": "|".join(batch)})
        for pg in ((d.get("query") or {}).get("pages") or []):
            revs = pg.get("revisions") or []
            c = (revs[0].get("content") if revs else "") or ""
            if not c and revs:
                c = (((revs[0].get("slots") or {}).get("main") or {}).get("content") or "")
            out[pg.get("title")] = c
        time.sleep(4)
    return out

LINK_RE = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]*))?\]\]")
TR_MONTHS = r"(?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)"

def clean_display(target, disp):
    name = (disp or target or "").strip()
    return re.sub(r"\s*\((vali|siyasetçi|belediye başkanı)\)\s*$", "", name, flags=re.I).strip()

def cell_of(content, param):
    m = re.search(r"(?m)^\|\s*" + re.escape(param) + r"\s*=\s*(.*?)(?=^\||^\}\})", content, re.S)
    return m.group(1).strip() if m else ""

def cell_person(cell):
    lm = LINK_RE.search(cell)
    if lm:
        return clean_display(lm.group(1), lm.group(2)), lm.group(1).strip()
    txt = re.sub(r"<[^>]+>", " ", re.sub(r"\{\{.*?\}\}", " ", cell, flags=re.S))
    txt = re.sub(r"\s+", " ", txt).strip(" .").split("(")[0].strip()
    words = txt.split()
    if 2 <= len(words) <= 4 and all(w[0].isalpha() for w in words if w):
        return txt, None
    return None, None

def cell_ref_year(cell):
    mt = re.search(r"\d{1,2}\s+" + TR_MONTHS + r"\s+((?:19|20)\d{2})", cell)
    if mt and 2000 <= int(mt.group(1)) <= 2026: return int(mt.group(1))
    mi = re.search(r"\b((?:19|20)\d{2})[-/](?:0[1-9]|1[0-2])[-/](?:0[1-9]|[12]\d|3[01])\b", cell)
    if mi and 2000 <= int(mi.group(1)) <= 2026: return int(mi.group(1))
    for m in re.finditer(r"((?:19|20)\d{2})(\d{2})(\d{2})", cell):
        y, mo, dd = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if 2000 <= y <= 2026 and 1 <= mo <= 12 and 1 <= dd <= 31: return y
    return None

def enwiki_provinces():
    cache = Path("/tmp/tr.json")
    if cache.exists():
        d = json.loads(cache.read_text(encoding="utf-8"))
        wt = ((d.get("parse") or {}).get("wikitext") or "")
    else:
        d = http_get_json("https://en.wikipedia.org/w/api.php",
                          {"action": "parse", "prop": "wikitext", "format": "json",
                           "formatversion": "2", "page": "Provinces of Turkey"})
        wt = ((d.get("parse") or {}).get("wikitext") or "")
    names = []
    for c in re.split(r"(?m)^\|-+", wt):
        if re.search(r"\|\s*\d{2}\s*\n", c):
            lm = re.search(r"\|\s*\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", c)
            if lm: names.append((lm.group(2) or lm.group(1)).strip())
    return names

def main():
    wp = ROOT / "scripts/world.json"
    world = json.loads(wp.read_text(encoding="utf-8"))
    dataset = json.loads((ROOT / "public/data/dataset.json").read_text(encoding="utf-8"))
    titles = world.setdefault("_personTitles", {})

    # provinces already covered (term or template bio from first pass)
    covered = set()
    for t in world.get("terms", []):
        if t.get("countryId") == "TR" and (t.get("position") or "").endswith("Valisi"):
            covered.add(norm_name(t["position"].rsplit(" Valisi", 1)[0]))
    for p in dataset.get("persons", []):
        m = re.search(r",\s*(.+?)\s+valisi olarak görev yapmaktadır", p.get("bio") or "")
        if m and p.get("countryId") == "TR":
            covered.add(norm_name(m.group(1)))

    provs_en = enwiki_provinces()
    print(f"enwiki il: {len(provs_en)}, kapsanan: {len(covered)}", flush=True)
    # normalize enwiki names to tr display (İstanbul etc.)
    norm_fix = {"istanbul": "İstanbul", "Istanbul": "İstanbul"}
    todo = []
    for name in provs_en:
        disp = norm_fix.get(name, name)
        if norm_name(disp) not in covered:
            todo.append(disp)
    print(f"yapılacak: {len(todo)} -> {todo}", flush=True)
    if not todo:
        print("yapılacak iş yok"); return

    by_name = {}
    for person in dataset.get("persons", []):
        if person.get("countryId") == "TR":
            by_name.setdefault(norm_name(person.get("name", "")), person["id"])
    used_ids = {p["id"] for p in world.get("persons", [])}
    existing_terms = {(t.get("personId"), t.get("position"), t.get("startYear")) for t in world.get("terms", [])}
    existing_terms |= {(t.get("personId"), t.get("position"), t.get("startYear")) for t in dataset.get("terms", [])}
    term_ids = {t.get("id") for t in world.get("terms", [])}

    def new_pid(name):
        base = f"tr-{slugify(name) or 'person'}"
        pid, n = base, 2
        while pid in used_ids:
            pid = f"{base}-{n}"; n += 1
        used_ids.add(pid)
        return pid

    new_persons, new_terms = {}, []
    def ensure_person(name, target, disp):
        pid = by_name.get(norm_name(name))
        if pid: return pid, False
        pid = new_pid(name)
        by_name[norm_name(name)] = pid
        rec = {"id": pid, "name": name, "countryId": "TR",
               "bio": f"{name}, {disp} valisi olarak görev yapmaktadır."}
        if target:
            rec["wikipedia"] = "https://tr.wikipedia.org/wiki/" + urllib.parse.quote(target.replace(" ", "_"))
        new_persons[pid] = rec
        titles.setdefault(pid, {"tr": target, "en": None, "name": name, "countryId": "TR", "seed": False, "terms": {}})
        return pid, True

    def add_term(pid, disp, year):
        if not year: return False
        pos = f"{disp} Valisi"
        if (pid, pos, int(year)) in existing_terms: return False
        tid = f"t-{pid}-governor-{int(year)}"; n = 2
        while tid in term_ids:
            tid = f"t-{pid}-governor-{int(year)}-{n}"; n += 1
        term_ids.add(tid)
        new_terms.append({"id": tid, "personId": pid, "countryId": "TR", "position": pos, "startYear": int(year)})
        existing_terms.add((pid, pos, int(year)))
        titles.setdefault(pid, {}).setdefault("terms", {}).setdefault("governor", {"title": pos, "start": int(year)})
        return True

    # Round 1: il articles (vali or önder_adı params)
    il_titles = [f"{d} (il)" for d in todo]
    contents = fetch_contents(il_titles)
    remaining = []
    for disp in todo:
        c = contents.get(f"{disp} (il)", "")
        found = None
        for param in ("vali", "önder_adı", "onder_adı"):
            cell = cell_of(c, param) if c else ""
            if cell:
                nm, tg = cell_person(cell)
                if nm and 2 <= len(nm.split()) <= 4:
                    found = (nm, tg, cell); break
        if found:
            nm, tg, cell = found
            pid, _ = ensure_person(nm, tg, disp)
            add_term(pid, disp, cell_ref_year(cell))
            print(f"  il makalesinden: {disp} valisi = {nm}", flush=True)
        else:
            remaining.append(disp)
    # Round 2: Valiliği articles
    if remaining:
        v_titles = [f"{d} Valiliği" for d in remaining]
        vcontents = fetch_contents(v_titles)
        still = []
        for disp in remaining:
            c = vcontents.get(f"{disp} Valiliği", "")
            found = None
            for param in ("vali", "vali_adı", "başkan", "önder_adı"):
                cell = cell_of(c, param) if c else ""
                if cell:
                    nm, tg = cell_person(cell)
                    if nm and 2 <= len(nm.split()) <= 4:
                        found = (nm, tg, cell); break
            if found:
                nm, tg, cell = found
                pid, _ = ensure_person(nm, tg, disp)
                add_term(pid, disp, cell_ref_year(cell))
                print(f"  Valilik makalesinden: {disp} valisi = {nm}", flush=True)
            else:
                still.append(disp)
                if c:
                    ib = c[c.find("bilgi kutusu"):c.find("bilgi kutusu")+250]
                    print(f"  bulunamadı {disp}; kutu başı: {ib[:200]!r}", flush=True)
        remaining = still
    print("hâlâ eksik:", remaining, flush=True)
    world["persons"] = world.get("persons", []) + list(new_persons.values())
    world["terms"] = world.get("terms", []) + new_terms
    wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"tr-vali-fixup done: +persons={len(new_persons)} +terms={len(new_terms)}", flush=True)

if __name__ == "__main__":
    main()
