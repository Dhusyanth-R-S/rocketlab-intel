"""
leadership.py - Scrape Rocket Lab's official team page.

Run from the project root (the rocketlab-intel folder):
    python scraper\\leadership.py

Output: data/raw/leadership_raw.json
Also saves the raw page to data/raw/team_page.html (for reproducibility).

Offline test against a saved copy of the page:
    python scraper\\leadership.py --file data\\raw\\team_page.html

Page structure (verified): each person is a card <div class="team__member"> with
data-gallery="StaffModalGalleryNN". The bio lives in a hidden pop-up slide
<div data-modal-gallery="StaffModalGalleryNN"> on the same page. There are no
per-person profile URLs, so the team page itself is the source.
"""

import argparse
import json
import logging
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

TEAM_URL = "https://rocketlabcorp.com/about/team/"
SECTION_NAMES = ["Board of Directors", "Rocket Lab Executive Leadership"]
USER_AGENT = "Mozilla/5.0 (compatible; RocketLabStudyProject/1.0)"

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = PROJECT_ROOT / "data" / "raw"
HTML_FILE = RAW_DIR / "team_page.html"
OUT_FILE = RAW_DIR / "leadership_raw.json"

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
log = logging.getLogger("leadership")


def fetch_html():
    log.info("Downloading %s", TEAM_URL)
    resp = requests.get(TEAM_URL, headers={"User-Agent": USER_AGENT}, timeout=30)
    resp.raise_for_status()
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    HTML_FILE.write_text(resp.text, encoding="utf-8")
    log.info("Saved raw page to %s", HTML_FILE)
    return resp.text


def clean(text):
    return " ".join((text or "").split())


def section_of(card):
    """Return the section heading (Board / Executive Leadership) that precedes a card."""
    heading = card.find_previous(
        lambda t: t.name in ("h1", "h2", "h3", "h4")
        and clean(t.get_text()) in SECTION_NAMES
    )
    return clean(heading.get_text()) if heading else None


def parse(html):
    soup = BeautifulSoup(html, "html.parser")

    # bio pop-ups, keyed by gallery id
    slides = {}
    for slide in soup.select("[data-modal-gallery]"):
        slides[slide["data-modal-gallery"]] = slide

    people = {}  # keyed by full name so people listed twice are merged
    for card in soup.select("div.team__member"):
        name_tag = card.select_one(".team__member-name")
        role_tag = card.select_one(".team__member-role")
        if not name_tag:
            continue
        name = clean(name_tag.get_text())
        role = clean(role_tag.get_text()) if role_tag else None
        section = section_of(card)

        gallery_id = card.get("data-gallery")
        slide = slides.get(gallery_id)
        bio = None
        photo = None
        if slide:
            desc = slide.select_one(".team__staff-modal-description")
            if desc:
                bio = clean(desc.get_text(" ")) or None
            img = slide.select_one("img")
            if img and img.get("src"):
                photo = urljoin(TEAM_URL, img["src"])
        if not photo:
            style = card.select_one(".team__member-image")
            if style and "url(" in (style.get("style") or ""):
                raw = style["style"].split("url(")[1].split(")")[0].strip("'\" ")
                photo = urljoin(TEAM_URL, raw)

        person = people.setdefault(
            name,
            {
                "full_name": name,
                "designation": None,
                "designations_by_section": {},
                "sections": [],
                "bio_text": None,
                "photo_url": None,
                "official_bio_url": TEAM_URL,
                "source_urls": [TEAM_URL],
                "status": "REPORTED",
            },
        )
        if section and section not in person["sections"]:
            person["sections"].append(section)
        if section and role:
            person["designations_by_section"][section] = role
        # prefer the executive-section title as the main designation
        if role and (person["designation"] is None or section == SECTION_NAMES[1]):
            person["designation"] = role
        if bio and not person["bio_text"]:
            person["bio_text"] = bio
        if photo and not person["photo_url"]:
            person["photo_url"] = photo

    return list(people.values())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", help="parse a saved copy of the page instead of downloading")
    args = parser.parse_args()

    try:
        if args.file:
            html = Path(args.file).read_text(encoding="utf-8", errors="replace")
            log.info("Parsing local file %s", args.file)
        else:
            html = fetch_html()
    except Exception as exc:  # noqa: BLE001
        log.error("Could not get the page: %s", exc)
        sys.exit(1)

    people = parse(html)

    missing_role = [p["full_name"] for p in people if not p["designation"]]
    missing_bio = [p["full_name"] for p in people if not p["bio_text"]]
    log.info("People found: %d", len(people))
    log.info("Without designation: %s", missing_role or "none")
    log.info("Without bio text: %s", missing_bio or "none")

    result = {
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "source_url": TEAM_URL,
        "count": len(people),
        "people": people,
    }
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    log.info("Saved %s", OUT_FILE)


if __name__ == "__main__":
    main()
