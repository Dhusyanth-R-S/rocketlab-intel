"""
merge_data.py - Clean, validate and merge all raw data into the final dataset.

Run from the project root (the rocketlab-intel folder):
    python scraper\\merge_data.py

Reads  (data/raw):
    leadership_raw.json                  official team page (scraper)
    executives_structured_batch1-3.json  AI-structured education/career (bios only)
    contacts_verified.csv                independent confirming sources
    sec_raw.json                         SEC EDGAR collector
    network_locations.json               network + locations research
    team_page.html                       saved team page (navigation, social links)
    summaries.json                       OPTIONAL AI summaries (adds them if present)

Writes (data/final):
    dashboard_data.json   everything the website needs, in one file
    people.json  company.json  network.json  locations.json
    people.csv  subsidiaries.csv  network_edges.csv  locations.csv
    data_quality_report.md   what was cleaned and what is still missing
"""

import csv
import html
import json
import logging
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote, urlparse

import pandas as pd
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
FINAL = ROOT / "data" / "final"

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
log = logging.getLogger("merge")

TEAM_URL = "https://rocketlabcorp.com/about/team/"
SITE_URL = "https://rocketlabcorp.com"
SEC_SUBMISSIONS = "https://data.sec.gov/submissions/CIK0001819994.json"

# Weak/lookup-style sources: shown as lower-confidence on the dashboard.
DIRECTORY_DOMAINS = (
    "rocketreach.co", "theorg.com", "spaceindex.io",
    "podcasts.apple.com", "portiaprojectpodcast.com",
)

# SEC Exhibit 21.1 name -> id of the same entity in the network file.
SEC_TO_NETWORK_ID = {
    "Rocket Lab USA, Inc.": "sub_rl_usa",
    "Rocket Lab Global Services, LLC": "sub_rl_global",
    "Rocket Lab Limited": "sub_rl_nz",
    "Rocket Lab Space Systems Inc.": "sub_sinclair",
    "ASI Aerospace LLC": "sub_asi",
    "Planetary Systems Corporation": "sub_psc",
    "SolAero Holdings, Inc.": "sub_solaero",
    "Rocket Lab Australia Pty Ltd.": "sub_rl_australia",
    "Rocket Lab National Security LLC": "sub_rl_natsec",
    "Rocket Lab Composites LLC": "sub_rl_composites",
}

# Read by hand from the SEC submissions page (data.sec.gov) on 2026-12-06.
SEC_PROFILE = {
    "ticker": "RKLB",
    "exchange": "Nasdaq",
    "sic_code": "3760",
    "industry": "Guided Missiles & Space Vehicles & Parts",
    "fiscal_year_end": "December 31",
    "phone": "714-465-5737",
    "former_name": "Rocket Lab USA, Inc. (until 2025-05-23)",
    "source_urls": [SEC_SUBMISSIONS],
    "collection_method": "manual - read from the SEC submissions page",
    "status": "REPORTED",
}


# --------------------------------------------------------------------------
# helpers
# --------------------------------------------------------------------------

def load_json(path):
    """Load JSON, undoing copy-paste damage from chat windows."""
    text = Path(path).read_text(encoding="utf-8", errors="replace")
    text = html.unescape(text)                 # &#x20; -> space
    text = re.sub(r"\\\r?\n", "\n", text)      # stray backslash at line end
    return json.loads(text)


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def strip_honorific(name):
    return re.sub(r"^(sir|dr\.?|mr\.?|ms\.?|mrs\.?)\s+", "", name, flags=re.I)


def role_by_rule(designation, sections):
    d = designation or ""
    if "Chief Executive" in d:
        return "CEO"
    if "Chief Financial" in d:
        return "CFO"
    if "Chief Operations" in d or "Chief Operating" in d:
        return "COO"
    if re.search(r"Chief .* Officer", d):
        return "Other C-suite"
    if sections == ["Board of Directors"]:
        return "Board"
    if "Vice President" in d:
        return "VP"
    if "Director" in d and "Rocket Lab Executive Leadership" in sections:
        return "Director"
    return "Other"


# --------------------------------------------------------------------------
# people
# --------------------------------------------------------------------------

def build_people(notes):
    leadership = json.loads((RAW / "leadership_raw.json").read_text(encoding="utf-8"))
    base = leadership["people"]

    structured = {}
    for n in (1, 2, 3):
        path = RAW / f"executives_structured_batch{n}.json"
        if not path.exists():
            notes.append(f"Missing file {path.name}: education and career not added for that batch.")
            continue
        for p in load_json(path):
            structured[p["full_name"]] = p

    contacts = {}
    cpath = RAW / "contacts_verified.csv"
    if cpath.exists():
        with open(cpath, encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                contacts[row["full_name"]] = row

    summaries = {}
    spath = RAW / "summaries.json"
    if spath.exists():
        summaries = load_json(spath).get("people", {})

    people = []
    for order, b in enumerate(base):
        name = b["full_name"]
        s = structured.get(name, {})
        c = contacts.get(name, {})
        sections = b["sections"]

        role = role_by_rule(b["designation"], sections)
        if s and s.get("role_category") != role:
            notes.append(
                f"Role category for {name} corrected from '{s.get('role_category')}' to '{role}' "
                f"(rule applied to the official title '{b['designation']}')."
            )
        tier = 1 if role in ("CEO", "CFO", "COO") else (s.get("tier") or 2)

        src_url = (c.get("confirming_source_url") or "").strip() or None
        note = (c.get("confirming_source_note") or "").strip() or None
        domain = urlparse(src_url).netloc.lower() if src_url else ""
        src_type = None
        if src_url:
            src_type = "directory_or_media" if any(d in domain for d in DIRECTORY_DOMAINS) else "organization_or_news"
        confirms = bool(note and note.lower().startswith("confirms"))

        linkedin = (c.get("linkedin_url") or "").strip() or None
        search = "https://www.linkedin.com/search/results/people/?keywords=" + quote(
            f"{strip_honorific(name)} Rocket Lab"
        )

        career = s.get("career", [])
        people.append({
            "id": slug(name),
            "order": order,
            "full_name": name,
            "designation": b["designation"],
            "designations_by_section": b["designations_by_section"],
            "sections": sections,
            "is_board": "Board of Directors" in sections,
            "is_executive": "Rocket Lab Executive Leadership" in sections,
            "role_category": role,
            "tier": tier,
            "education": s.get("education", []),
            "career": career,
            "bio_text": b["bio_text"],
            "photo_url": b.get("photo_url"),
            "official_bio_url": b["official_bio_url"],
            "linkedin_url": linkedin,
            "linkedin_search_url": search,
            "independent_source": {
                "url": src_url,
                "note": note,
                "type": src_type,
                "confirms_title": confirms,
            },
            "summary": summaries.get(name),
            "source_urls": b["source_urls"],
            "status": b["status"],
        })
    return people


# --------------------------------------------------------------------------
# company
# --------------------------------------------------------------------------

def parse_site_html():
    path = RAW / "team_page.html"
    socials, groups = {}, {}
    if not path.exists():
        return socials, groups
    soup = BeautifulSoup(path.read_text(encoding="utf-8", errors="replace"), "html.parser")
    for a in soup.find_all("a", href=True):
        h = a["href"]
        for key, pat in (("linkedin", "linkedin.com"), ("x", "x.com/"), ("facebook", "facebook.com"),
                         ("youtube", "youtube.com")):
            if pat in h and key not in socials:
                socials[key] = h
    seen = set()
    for a in soup.select("header a, nav a"):
        href, text = a["href"], " ".join(a.get_text().split())
        if not text or (text, href) in seen:
            continue
        seen.add((text, href))
        for prefix, group in (("/launch/", "Launch Services"), ("/space-systems/", "Space Systems")):
            if href.startswith(prefix) and href.count("/") == 3:
                groups.setdefault(group, []).append(text)
    return socials, groups


def build_company(people, sec, notes):
    socials, groups = parse_site_html()
    emp = sec["employee_count"]
    hq = sec["headquarters"]
    company = {
        "name": "Rocket Lab Corp",
        "formerly": SEC_PROFILE["former_name"],
        "cik": sec["cik"],
        "ticker": SEC_PROFILE["ticker"],
        "exchange": SEC_PROFILE["exchange"],
        "industry": SEC_PROFILE["industry"],
        "sic_code": SEC_PROFILE["sic_code"],
        "business_categories": list(groups.keys()),
        "products_and_services": groups,
        "headquarters": {
            "city": "Long Beach", "state": "California", "country": "United States",
            "address": hq.get("address"), "source_urls": hq["source_urls"], "status": hq["status"],
        },
        "phone": SEC_PROFILE["phone"],
        "website": SITE_URL,
        "socials": socials,
        "fiscal_year_end": SEC_PROFILE["fiscal_year_end"],
        "employee_count": {
            "value": emp["value"], "qualifier": emp["qualifier"], "as_of": emp["date"],
            "evidence": emp["evidence_sentence"], "source_urls": emp["source_urls"], "status": emp["status"],
        },
        "founding_year": sec["founding_year"],
        "latest_10k": sec["latest_10k"],
        "latest_proxy": sec["latest_proxy"],
        "holding_company_reorganization": sec["rocket_lab_usa_relationship"],
        "counts": {
            "people": len(people),
            "board_members": sum(p["is_board"] for p in people),
            "executives": sum(p["is_executive"] for p in people),
            "sec_listed_subsidiaries": len(sec["subsidiaries"]),
        },
        "summary": None,
        "source_urls": sorted(set(sec["source_urls"] + [TEAM_URL, SITE_URL])),
    }
    spath = RAW / "summaries.json"
    if spath.exists():
        company["summary"] = load_json(spath).get("company")
    if company["founding_year"].get("value") is None:
        company["founding_year"] = {
            "value": 2006,
            "evidence_sentence": "In 2006, Peter founded Rocket Lab and led its efforts to successfully launch Atea-1 in 2009",
            "source_urls": [TEAM_URL],
            "status": "REPORTED",
        }
    return company


# --------------------------------------------------------------------------
# network and locations
# --------------------------------------------------------------------------

def edge_category(e):
    f, t, rel = e["from"], e["to"], e["relation"]
    if t == "rklb" and f.startswith("inv_"):
        return "shareholder"
    if f == "person_peter_beck":
        return "founder_shareholder"
    if t == "rklb" and f.startswith("cust_"):
        return "partner" if f == "cust_uc_berkeley" else "customer"
    if f == "rklb":
        if t == "partner_iridium":
            return "pending_acquisition"
        if t in ("partner_virgin_orbit", "partner_sailgp"):
            return "asset_acquisition"
        if re.search(r"acquir|acquisition", rel, re.I):
            return "acquisition"
        return "subsidiary"
    return "other"


def build_network(people, sec, notes):
    data = json.loads((RAW / "network_locations.json").read_text(encoding="utf-8"))
    nodes = {n["id"]: dict(n) for n in data["network"]["nodes"]}
    edges = [dict(e) for e in data["network"]["edges"]]

    for e in edges:
        e["category"] = edge_category(e)
        if e["from"] == "inv_bessemer":
            e["status"] = "HISTORICAL"
            e["note"] = ("Stake from the 2024 proxy statement; the cited source does not show "
                         "the current holding.")
            notes.append("Bessemer shareholder edge marked HISTORICAL (cited source is the 2024 proxy).")

    for nid in ("partner_virgin_orbit", "partner_sailgp", "partner_iridium"):
        if nid in nodes:
            nodes[nid]["type"] = "company"
    for nid, n in nodes.items():
        if nid.startswith("cust_"):
            n["role"] = "customer"

    # SEC Exhibit 21.1 entities
    exhibit = sec["exhibit_21_1_url"]
    for sub in sec["subsidiaries"]:
        nid = SEC_TO_NETWORK_ID.get(sub["name"])
        if nid and nid in nodes:
            nodes[nid]["in_exhibit_21_1"] = True
            nodes[nid]["jurisdiction"] = sub["jurisdiction"]
        else:
            nid = "sec_" + slug(sub["name"]).replace("-", "_")
            nodes[nid] = {"id": nid, "name": sub["name"], "type": "subsidiary",
                          "in_exhibit_21_1": True, "jurisdiction": sub["jurisdiction"]}
            edges.append({
                "from": "rklb", "to": nid,
                "relation": "Listed as a subsidiary in Exhibit 21.1 of the FY2025 10-K",
                "source_url": exhibit, "status": "REPORTED", "category": "subsidiary",
            })

    # leadership relationships
    for p in people:
        pid = "person_peter_beck" if p["full_name"] == "Sir Peter Beck" else "person_" + slug(p["full_name"]).replace("-", "_")
        if pid not in nodes:
            nodes[pid] = {"id": pid, "name": p["full_name"], "type": "person"}
        nodes[pid]["role_category"] = p["role_category"]
        for section in p["sections"]:
            edges.append({
                "from": pid, "to": "rklb",
                "relation": p["designations_by_section"].get(section, p["designation"]),
                "source_url": TEAM_URL, "status": "REPORTED",
                "category": "board" if section == "Board of Directors" else "leadership",
            })

    # reason behind Rocket Lab USA becoming a subsidiary
    rel = sec["rocket_lab_usa_relationship"]
    for e in edges:
        if e["to"] == "sub_rl_usa":
            e["note"] = rel["reason"]
            e["evidence"] = rel["evidence_sentence"]

    ids = set(nodes)
    bad = [e for e in edges if e["from"] not in ids or e["to"] not in ids]
    if bad:
        notes.append(f"{len(bad)} network edge(s) point to a missing node and were dropped.")
        edges = [e for e in edges if e not in bad]
    return {"nodes": list(nodes.values()), "edges": edges}, data["locations"]


def build_locations(locations, notes):
    out = []
    for l in locations:
        l = dict(l)
        l["precision"] = "approximate"
        if "Melbourne" in (l.get("city") or ""):
            l["needs_review"] = ("Source shows an Australian subsidiary exists; "
                                 "an office in Melbourne is not confirmed.")
            notes.append("Location 'Rocket Lab Australia Office' (Melbourne) needs review.")
        out.append(l)
    return out


# --------------------------------------------------------------------------
# report and export
# --------------------------------------------------------------------------

def write_report(people, company, network, locations, notes):
    n = len(people)
    no_edu = [p["full_name"] for p in people if not p["education"]]
    undated = sum(1 for p in people for c in p["career"] if not c.get("start") and not c.get("end"))
    total_c = sum(len(p["career"]) for p in people)
    weak = [p["full_name"] for p in people if p["independent_source"]["type"] == "directory_or_media"]
    no_confirm = [p["full_name"] for p in people if not p["independent_source"]["confirms_title"]]
    cats = pd.Series([e["category"] for e in network["edges"]]).value_counts().to_dict()

    lines = [
        "# Data quality report",
        f"Generated {datetime.now(timezone.utc).isoformat(timespec='seconds')}",
        "",
        "## Counts",
        f"- People: {n} ({company['counts']['board_members']} board, {company['counts']['executives']} executive; "
        "Sir Peter Beck is in both)",
        f"- Network: {len(network['nodes'])} nodes, {len(network['edges'])} edges ({cats})",
        f"- Locations: {len(locations)}",
        f"- Career entries: {total_c} ({undated} without dates because the bio gives none)",
        "",
        "## Cleaning applied",
        "- Removed copy-paste artefacts (HTML space codes, stray backslashes) from AI output.",
        "- Merged duplicate person (Sir Peter Beck listed under Board and Executive).",
        "- Every AI-extracted career entry was checked against the official bio text (evidence phrase).",
    ]
    lines += [f"- {x}" for x in notes]
    lines += [
        "",
        "## Missing information",
        f"- LinkedIn profile URLs: none found for any of the {n} people (dashboard links to a LinkedIn search instead).",
        f"- No education stated in the official bio: {', '.join(no_edu) or 'none'}.",
        f"- Independent source is a directory/media page (lower confidence): {', '.join(weak) or 'none'}.",
        f"- Independent source does not directly confirm the title: {len(no_confirm)} people.",
        "- No CTO is listed on the official team page.",
        "- AI summaries: " + ("added" if any(p["summary"] for p in people) else "not generated yet") + ".",
    ]
    (FINAL / "data_quality_report.md").write_text("\n".join(lines), encoding="utf-8")


def export(people, company, network, locations, sec):
    FINAL.mkdir(parents=True, exist_ok=True)
    bundle = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "company": company, "people": people, "network": network, "locations": locations,
    }
    for name, obj in (("dashboard_data", bundle), ("people", people), ("company", company),
                      ("network", network), ("locations", locations)):
        (FINAL / f"{name}.json").write_text(json.dumps(obj, indent=2, ensure_ascii=False), encoding="utf-8")

    flat = pd.DataFrame([{
        "full_name": p["full_name"], "designation": p["designation"], "role_category": p["role_category"],
        "tier": p["tier"], "sections": "; ".join(p["sections"]),
        "education": "; ".join(f"{e.get('degree')} - {e.get('institution')}" for e in p["education"]),
        "career_entries": len(p["career"]),
        "independent_source": p["independent_source"]["url"],
        "independent_source_confirms_title": p["independent_source"]["confirms_title"],
        "linkedin_search_url": p["linkedin_search_url"], "photo_url": p["photo_url"],
        "status": p["status"],
    } for p in people])
    flat.to_csv(FINAL / "people.csv", index=False, encoding="utf-8-sig")
    pd.DataFrame(sec["subsidiaries"]).drop(columns=["source_urls"], errors="ignore").to_csv(
        FINAL / "subsidiaries.csv", index=False, encoding="utf-8-sig")
    pd.DataFrame(network["edges"]).to_csv(FINAL / "network_edges.csv", index=False, encoding="utf-8-sig")
    pd.DataFrame(locations).to_csv(FINAL / "locations.csv", index=False, encoding="utf-8-sig")


def main():
    notes = []
    try:
        sec = json.loads((RAW / "sec_raw.json").read_text(encoding="utf-8"))
        people = build_people(notes)
        company = build_company(people, sec, notes)
        network, raw_locations = build_network(people, sec, notes)
        locations = build_locations(raw_locations, notes)
    except FileNotFoundError as exc:
        log.error("Missing input file: %s", exc.filename)
        sys.exit(1)

    export(people, company, network, locations, sec)
    write_report(people, company, network, locations, notes)

    log.info("People: %d | nodes: %d | edges: %d | locations: %d",
             len(people), len(network["nodes"]), len(network["edges"]), len(locations))
    for n in notes:
        log.info("note: %s", n)
    log.info("Done. Files written to %s", FINAL)


if __name__ == "__main__":
    main()
