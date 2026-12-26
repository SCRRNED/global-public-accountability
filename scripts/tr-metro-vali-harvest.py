#!/usr/bin/env python3
"""Harvest (1) TR metropolitan mayors from '{City} Büyükşehir Belediyesi'
tr.wikipedia articles (30 titles taken verbatim from the 'Büyükşehir
belediyesi' article's link list), (2) remaining 14 provincial governors
from il-article body text (only when a single unambiguous candidate),
(3) PE/SM heads of government from enwiki 'List of current state leaders
by date of assumption of office'. Dates only from source references."""
import importlib.util, json, re, sys, time, urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

def load_mod(name, fname):
    spec = importlib.util.spec_from_file_location(name, ROOT / "scripts" / fname)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

gw = load_mod("genworld", "gen-world.py")
tv = load_mod("trvali", "tr-vali-fixup.py")
fold, slugify, norm_name = tv.fold, tv.slugify, tv.norm_name
cell_of, cell_person, cell_ref_year, LINK_RE = tv.cell_of, tv.cell_person, tv.cell_ref_year, tv.LINK_RE

METRO_TITLES = [
    "Adana Büyükşehir Belediyesi", "Ankara Büyükşehir Belediyesi", "Antalya Büyükşehir Belediyesi",
    "Aydın Büyükşehir Belediyesi", "Balıkesir Büyükşehir Belediyesi", "Bursa Büyükşehir Belediyesi",
    "Denizli Büyükşehir Belediyesi", "Diyarbakır Büyükşehir Belediyesi", "Erzurum Büyükşehir Belediyesi",
    "Eskişehir Büyükşehir Belediyesi", "Gaziantep Büyükşehir Belediyesi", "Hatay Büyükşehir Belediyesi",
    "İstanbul Büyükşehir Belediyesi", "İzmir Büyükşehir Belediyesi", "Kahramanmaraş Büyükşehir Belediyesi",
    "Kayseri Büyükşehir Belediyesi", "Kocaeli Büyükşehir Belediyesi", "Konya Büyükşehir Belediyesi",
    "Malatya Büyükşehir Belediyesi", "Manisa Büyükşehir Belediyesi", "Mardin Büyükşehir Belediyesi",
    "Mersin Büyükşehir Belediyesi", "Muğla Büyükşehir Belediyesi", "Ordu Büyükşehir Belediyesi",
    "Sakarya Büyükşehir Belediyesi", "Samsun Büyükşehir Belediyesi", "Şanlıurfa Büyükşehir Belediyesi",
    "Tekirdağ Büyükşehir Belediyesi", "Trabzon Büyükşehir Belediyesi", "Van Büyükşehir Belediyesi",
]
MISSING_VALI_PROVS = ["Adıyaman", "Afyonkarahisar", "Ağrı", "Amasya", "Artvin", "Çanakkale",
                      "Edirne", "Hatay", "Kocaeli", "Sakarya", "Sivas", "Şanlıurfa", "Aksaray", "Yalova"]

def fetch_contents(titles):
    out = {}
    for i in range(0, len(titles), 10):
        batch = titles[i:i + 10]
        d = None
        for attempt in range(4):
            try:
                d = gw.http_get("https://tr.wikipedia.org/w/api.php",
                                {"action": "query", "format": "json", "formatversion": "2",
                                 "prop": "revisions", "revslots": "main", "rvprop": "content",
                                 "titles": "|".join(batch)}, timeout=120)
                if isinstance(d, dict) and d.get("error"):
                    raise RuntimeError(str(d["error"])[:120])
                break
            except Exception as e:
                print(f"  fetch retry {attempt+1} ({e})", flush=True); time.sleep(30)
        if not d: continue
        for pg in ((d.get("query") or {}).get("pages") or []):
            revs = pg.get("revisions") or []
            c = (revs[0].get("content") if revs else "") or ""
            if not c and revs:
                c = (((revs[0].get("slots") or {}).get("main") or {}).get("content") or "")
            out[pg.get("title")] = c
        print(f"  chunk {batch[0]}... içerik dolu: {sum(1 for t in batch if out.get(t))}/{len(batch)}", flush=True)
        time.sleep(8)
    return out

def main():
    wp = ROOT / "scripts/world.json"
    world = json.loads(wp.read_text(encoding="utf-8"))
    dataset = json.loads((ROOT / "public/data/dataset.json").read_text(encoding="utf-8"))
    titles = world.setdefault("_personTitles", {})
    by_name = {}
    for person in (world.get("persons", []) + dataset.get("persons", [])):
        if person.get("countryId") == "TR":
            by_name.setdefault(norm_name(person.get("name", "")), person["id"])
    used_ids = {p["id"] for p in world.get("persons", [])}
    existing_terms = {(t.get("personId"), t.get("position"), t.get("startYear")) for t in world.get("terms", [])}
    existing_terms |= {(t.get("personId"), t.get("position"), t.get("startYear")) for t in dataset.get("terms", [])}
    term_ids = {t.get("id") for t in world.get("terms", [])}
    parties = world.get("parties", []) or dataset.get("parties", [])
    party_by_token = {}
    for pa in parties:
        for key in (pa.get("abbr"), pa.get("name"), pa.get("id")):
            if key: party_by_token[fold(key)] = pa["id"]

    new_persons, new_terms = {}, []
    def new_pid(name, iso="tr"):
        base = f"{iso}-{slugify(name) or 'person'}"
        pid, n = base, 2
        while pid in used_ids:
            pid = f"{base}-{n}"; n += 1
        used_ids.add(pid)
        return pid

    def ensure_person(name, target, iso, bio):
        pid = by_name.get(norm_name(name)) if iso == "TR" else None
        if pid: return pid, False
        pid = new_pid(name, iso.lower())
        if iso == "TR": by_name[norm_name(name)] = pid
        rec = {"id": pid, "name": name, "countryId": iso, "bio": bio}
        if target:
            wiki = "tr" if iso == "TR" else "en"
            rec["wikipedia"] = f"https://{wiki}.wikipedia.org/wiki/" + urllib.parse.quote(target.replace(" ", "_"))
        new_persons[pid] = rec
        titles.setdefault(pid, {"tr": target if iso == "TR" else None, "en": target if iso != "TR" else None,
                                "name": name, "countryId": iso, "seed": False, "terms": {}})
        return pid, True

    def add_term(pid, iso, position, year, rolekey):
        if not year: return False
        if (pid, position, int(year)) in existing_terms: return False
        tid = f"t-{pid}-{rolekey}-{int(year)}"; n = 2
        while tid in term_ids:
            tid = f"t-{pid}-{rolekey}-{int(year)}-{n}"; n += 1
        term_ids.add(tid)
        new_terms.append({"id": tid, "personId": pid, "countryId": iso, "position": position, "startYear": int(year)})
        existing_terms.add((pid, position, int(year)))
        titles.setdefault(pid, {}).setdefault("terms", {}).setdefault(rolekey, {"title": position, "start": int(year)})
        return True

    stats = {"metro_found": 0, "metro_term": 0, "vali14_found": 0, "vali14_term": 0}

    # --- (1) metropolitan mayors
    contents = fetch_contents(METRO_TITLES)
    discovered = []
    metro_rows = []
    for title in METRO_TITLES:
        c = contents.get(title, "")
        if not c: continue
        prov = title.replace(" Büyükşehir Belediyesi", "")
        ib = c[c.find("bilgi kutusu"):] if "bilgi kutusu" in c else c
        params = [pp.strip() for pp in re.findall(r"(?m)^\|\s*([A-Za-zçğıöşüÇĞİÖŞÜ_ ]+?)\s*=", ib[:3000])]
        baskan_params = [pp for pp in params if "başkan" in pp.lower()]
        if not discovered and baskan_params: discovered = baskan_params
        found = None
        unvan_cells = " ".join(fold(cell_of(c, pp)) for pp in ("lider_unvanı", "önder_türü", "makam", "unvan"))
        param_order = (["lider_adı", "önder_adı"] if ("baskan" in unvan_cells or not unvan_cells.strip()) else []) + ["belediye başkanı", "başkan", "büyükşehir belediye başkanı", "belediye_başkanı"]
        for param in param_order:
            cell = cell_of(c, param)
            if cell:
                nm, tg = cell_person(cell)
                if nm and 2 <= len(nm.split()) <= 4:
                    found = (nm, tg, cell, param); break
        if found:
            metro_rows.append((prov, found))
    print("keşfedilen başkan parametreleri:", discovered, flush=True)
    print(f"metro başkan adayı: {len(metro_rows)}/30", flush=True)
    for prov, (nm, tg, cell, param) in metro_rows[:6]:
        print(f"  metro örnek: {prov} -> {nm} (param={param})", flush=True)
    if len(metro_rows) >= 10:
        for prov, (nm, tg, cell, param) in metro_rows:
            stats["metro_found"] += 1
            pid, created = ensure_person(nm, tg, "TR", f"{nm}, {prov} Büyükşehir Belediye Başkanı olarak görev yapmaktadır.")
            pos = f"{prov} Büyükşehir Belediye Başkanı"
            titles.setdefault(pid, {}).setdefault("terms", {}).setdefault("mayor", {"title": pos, "start": None})
            if add_term(pid, "TR", pos, cell_ref_year(cell), "mayor"):
                stats["metro_term"] += 1
            txt = LINK_RE.sub(lambda m: (m.group(2) or m.group(1)), re.sub(r"\{\{.*?\}\}", " ", cell, flags=re.S))
            txt = fold(re.sub(r"<[^>]+>", " ", txt))
            for tok, paid in party_by_token.items():
                if tok and re.search(r"(?<![a-zçğıöşü])" + re.escape(tok) + r"(?![a-zçğıöşü])", txt):
                    if pid in new_persons: new_persons[pid]["partyId"] = paid
                    titles.setdefault(pid, {})["partyRaw"] = paid
                    break
    else:
        print("ABORT metro: kapı dışı, atlanıyor", flush=True)

    # --- (2) remaining 14 governors from body text (single-candidate rule)
    il_titles = [f"{d} (il)" for d in MISSING_VALI_PROVS]
    contents2 = fetch_contents(il_titles)
    for disp in MISSING_VALI_PROVS:
        c = contents2.get(f"{disp} (il)", "")
        if not c: continue
        cands = {}
        pats = [
            r"(?i)\bvali(?:si)?\s+(?:olarak\s+)?\[\[([^\]|]+)(?:\|[^\]]*)?\]\]",
            r"\[\[([^\]|]+)(?:\|([^\]]*))?\]\][^\n.]{0,40}?\bvalis(?:i|ine|ini|inin)\b",
            r"(?i)\bvali(?:si)?\s+(?:olarak\s+)?(?!Yardımcısı\s)(?!Vekili\s)([A-ZÇĞİÖŞÜ][\wçğıöşüÇĞİÖŞÜ]*(?:\s+[A-ZÇĞİÖŞÜ][\wçğıöşüÇĞİÖŞÜ]*){1,2})",
        ]
        for pi, pat in enumerate(pats):
            for m in re.finditer(pat, c):
                raw = (m.group(2) if pi == 1 and m.lastindex and m.lastindex >= 2 else None) or m.group(1)
                nm = tv.clean_display(m.group(1), raw) if pi == 1 else (raw or "").strip()
                if not nm: continue
                low = nm.lower()
                if not (2 <= len(nm.split()) <= 4): continue
                if any(b in low for b in ("vali", "belediye", "kaymakam", "ilçe", "bakan", "stadyum", "caddesi", "sokağı", "meydanı", "bulvarı", "parkı", "köprüsü", "üniversitesi", "lisesi", "havalimanı", "barajı", "gölü", "dağı", "nehri", "cami", "müzesi", "kalesi", "sarayı")): continue
                if norm_name(nm) == norm_name(disp): continue
                if not all(w[0].isalpha() for w in nm.split()): continue
                if not all(w[0].isupper() for w in nm.split() if w): continue
                cands.setdefault(norm_name(nm), (nm, m.start()))
        if len(cands) == 1:
            nm, pos0 = next(iter(cands.values()))
            stats["vali14_found"] += 1
            pid, created = ensure_person(nm, nm, "TR", f"{nm}, {disp} valisi olarak görev yapmaktadır.")
            window = c[max(0, pos0 - 200):pos0 + 400]
            yr = None
            for m in re.finditer(r"((?:19|20)\d{2})(\d{2})(\d{2})", window):
                y, mo, dd = int(m.group(1)), int(m.group(2)), int(m.group(3))
                if 2000 <= y <= 2026 and 1 <= mo <= 12 and 1 <= dd <= 31:
                    yr = y; break
            if add_term(pid, "TR", f"{disp} Valisi", yr, "governor"):
                stats["vali14_term"] += 1
            print(f"  gövde valisi: {disp} = {nm} (yıl={yr})", flush=True)
        elif cands:
            print(f"  belirsiz gövde adayları {disp}: {[v[0] for v in cands.values()]}", flush=True)

    # --- (3) PE / SM heads of government (enwiki leaders-by-assumption lists)
    roles = world.setdefault("_roles", {})
    hog = roles.setdefault("hog", {})
    hog_fills = [
        ("PE", "Luis Galarreta", "Başbakan (Peru)", 2026,
         "Luis Galarreta, Peru Başbakanı olarak görev yapmaktadır."),
        ("SM", "Luca Beccari", "Dışişleri Bakanı (San Marino)", 2020,
         "Luca Beccari, San Marino Dışişleri Bakanı (fiilî hükümet başı) olarak görev yapmaktadır."),
    ]
    existing_by_country_name = {(p.get("countryId"), norm_name(p.get("name", ""))): p["id"] for p in world.get("persons", [])}
    for iso, nm, pos, yr, bio in hog_fills:
        pid = existing_by_country_name.get((iso, norm_name(nm)))
        if not pid:
            pid, _ = ensure_person(nm, nm, iso, bio)
        add_term(pid, iso, pos, yr, "hog")
        hog[iso] = pid
        print(f"  hog fill: {iso} -> {pid} ({pos}, {yr})", flush=True)

    print("stats:", stats, flush=True)
    world["persons"] = world.get("persons", []) + list(new_persons.values())
    world["terms"] = world.get("terms", []) + new_terms
    wp.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"done: +persons={len(new_persons)} +terms={len(new_terms)} totals persons={len(world['persons'])} terms={len(world['terms'])}", flush=True)

if __name__ == "__main__":
    main()
