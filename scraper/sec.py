CONTACT_EMAIL = "your_email_here"

import json
import logging
import re
import sys
import time
from datetime import datetime
from html.parser import HTMLParser
from pathlib import Path

import requests


# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

CIK = "0001819994"
BASE_DIR = Path(__file__).resolve().parent.parent
OUTPUT_DIR = BASE_DIR / "data" / "raw"
OUTPUT_FILE = OUTPUT_DIR / "sec_raw.json"

SUBMISSIONS_URL = (
    f"https://data.sec.gov/submissions/CIK{CIK}.json"
)

EXHIBIT_21_URL = (
    "https://www.sec.gov/Archives/edgar/data/1819994/"
    "000181999426000013/rklb-2025xex21_1.htm"
)

SEC_ARCHIVES = "https://www.sec.gov/Archives/edgar/data"

USER_AGENT = "RocketLabStudyProject " + CONTACT_EMAIL
REQUEST_INTERVAL = 0.25  # 4 requests per second; SEC limit is 10/sec.

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("rocketlab_sec")

session = requests.Session()
session.headers.update(
    {
        "User-Agent": USER_AGENT,
        "Accept-Encoding": "gzip, deflate",
    }
)

last_request_time = 0.0


# ---------------------------------------------------------------------------
# SEC request handling
# ---------------------------------------------------------------------------

def sec_get(url, timeout=45):
    """GET a SEC URL while respecting the request-rate limit."""
    global last_request_time

    elapsed = time.monotonic() - last_request_time
    if elapsed < REQUEST_INTERVAL:
        time.sleep(REQUEST_INTERVAL - elapsed)

    last_request_time = time.monotonic()

    try:
        response = session.get(url, timeout=timeout)
        response.raise_for_status()
        return response
    except requests.RequestException as exc:
        logger.error("SEC request failed for %s: %s", url, exc)
        raise


def sec_json(url):
    response = sec_get(url)
    return response.json()


# ---------------------------------------------------------------------------
# HTML parsing
# ---------------------------------------------------------------------------

class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        if data:
            self.parts.append(data)


def html_to_text(html):
    parser = TextExtractor()
    parser.feed(html)
    text = " ".join(parser.parts)
    return re.sub(r"\s+", " ", text).strip()


class TableExtractor(HTMLParser):
    """Extract table rows and their cell text from an HTML document."""

    def __init__(self):
        super().__init__()
        self.rows = []
        self.current_row = None
        self.current_cell = None
        self.in_cell = False

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()

        if tag == "tr":
            self.current_row = []

        elif tag in ("td", "th") and self.current_row is not None:
            self.current_cell = []
            self.in_cell = True

    def handle_data(self, data):
        if self.in_cell and self.current_cell is not None:
            self.current_cell.append(data)

    def handle_endtag(self, tag):
        tag = tag.lower()

        if tag in ("td", "th") and self.in_cell:
            cell_text = re.sub(
                r"\s+",
                " ",
                " ".join(self.current_cell),
            ).strip()

            self.current_row.append(cell_text)
            self.current_cell = None
            self.in_cell = False

        elif tag == "tr" and self.current_row is not None:
            if self.current_row:
                self.rows.append(self.current_row)

            self.current_row = None


# ---------------------------------------------------------------------------
# Filing discovery
# ---------------------------------------------------------------------------

def get_recent_filings(submissions):
    recent = submissions.get("filings", {}).get("recent", {})
    forms = recent.get("form", [])
    accessions = recent.get("accessionNumber", [])
    dates = recent.get("filingDate", [])
    documents = recent.get("primaryDocument", [])

    filings = []

    for index, form in enumerate(forms):
        if index >= len(accessions) or index >= len(documents):
            continue

        filings.append(
            {
                "form": form,
                "accession": accessions[index],
                "filing_date": (
                    dates[index] if index < len(dates) else None
                ),
                "primary_document": documents[index],
            }
        )

    return filings


def find_latest_filing(filings, accepted_forms):
    candidates = [
        filing
        for filing in filings
        if filing["form"] in accepted_forms
    ]

    if not candidates:
        return None

    candidates.sort(
        key=lambda item: item.get("filing_date") or "",
        reverse=True,
    )
    return candidates[0]


def filing_url(filing):
    accession_no_dashes = filing["accession"].replace("-", "")
    return (
        f"{SEC_ARCHIVES}/1819994/"
        f"{accession_no_dashes}/"
        f"{filing['primary_document']}"
    )


# ---------------------------------------------------------------------------
# Evidence extraction
# ---------------------------------------------------------------------------

def find_sentence(text, pattern):
    """Return the complete sentence containing the first regex match."""
    match = re.search(pattern, text, flags=re.IGNORECASE)

    if not match:
        return None

    start = text.rfind(".", 0, match.start()) + 1
    end = text.find(".", match.end())

    if end == -1:
        end = len(text)
    else:
        end += 1

    return text[start:end].strip()


def extract_headquarters(text, source_url):
    pattern = (
        r"Our corporate headquarters are located at "
        r"(?P<address>[^.]+),\s*and our telephone number"
    )
    match = re.search(pattern, text, flags=re.IGNORECASE)

    if not match:
        return {
            "value": None,
            "address": None,
            "evidence_sentence": None,
            "source_urls": [source_url],
            "status": "UNVERIFIED",
        }

    address = match.group("address").strip()
    evidence = find_sentence(text, pattern)

    # Keep the requested concise HQ value, while preserving the full address.
    city_state_match = re.search(
        r"(?P<city>Long Beach),\s*(?P<state>California)",
        address,
        flags=re.IGNORECASE,
    )

    value = (
        f"{city_state_match.group('city')}, "
        f"{city_state_match.group('state')}"
        if city_state_match
        else address
    )

    return {
        "value": value,
        "address": address,
        "evidence_sentence": evidence,
        "source_urls": [source_url],
        "status": "REPORTED",
    }


def parse_date_for_sorting(date_text):
    """Convert SEC evidence dates into sortable date values."""
    date_text = date_text.strip()

    for date_format in (
        "%B %d, %Y",
        "%B %Y",
        "%b %d, %Y",
        "%b %Y",
        "%m/%d/%Y",
        "%Y",
    ):
        try:
            parsed = datetime.strptime(date_text, date_format)

            # Month-only dates sort at the end of that month.
            if date_format in ("%B %Y", "%b %Y"):
                return parsed.replace(day=28)

            return parsed
        except ValueError:
            continue

    return None


def extract_employee_count(text, source_url):
    """
    Find every employee-count statement tied to an 'as of' date,
    then select the figure associated with the latest date.

    This prevents an earlier historical figure in a sentence from
    being mistaken for the current employee count.
    """
    employee_pattern = re.compile(
        r"(?P<qualifier>"
        r"approximately|approx\.?|about|over|more than|at least|"
        r"nearly|approximately|fewer than|less than"
        r")?\s*"
        r"(?P<count>\d[\d,]*)\s+employees?"
        r"\s+(?:as of|at)\s+"
        r"(?P<date>"
        r"(?:January|February|March|April|May|June|July|August|"
        r"September|October|November|December)"
        r"\s+\d{1,2},\s+\d{4}"
        r"|"
        r"(?:January|February|March|April|May|June|July|August|"
        r"September|October|November|December)"
        r"\s+\d{4}"
        r")",
        flags=re.IGNORECASE,
    )

    candidates = []

    for match in employee_pattern.finditer(text):
        date_text = match.group("date").strip()
        parsed_date = parse_date_for_sorting(date_text)

        if parsed_date is None:
            continue

        qualifier = (match.group("qualifier") or "").strip().lower()
        count = int(match.group("count").replace(",", ""))

        sentence_start = text.rfind(".", 0, match.start()) + 1
        sentence_end = text.find(".", match.end())

        if sentence_end == -1:
            sentence_end = len(text)
        else:
            sentence_end += 1

        evidence_sentence = text[sentence_start:sentence_end].strip()

        candidates.append(
            {
                "value": count,
                "qualifier": qualifier or None,
                "date": date_text,
                "parsed_date": parsed_date,
                "evidence_sentence": evidence_sentence,
            }
        )

    if not candidates:
        logger.warning("No dated employee-count statement found.")
        return {
            "value": None,
            "qualifier": None,
            "date": None,
            "evidence_sentence": None,
            "source_urls": [source_url],
            "status": "UNVERIFIED",
        }

    # Select the count associated with the latest explicit date.
    latest = max(
        candidates,
        key=lambda item: item["parsed_date"],
    )

    logger.info(
        "Selected employee count: %s %s, as of %s",
        latest["qualifier"] or "",
        latest["value"],
        latest["date"],
    )

    return {
        "value": latest["value"],
        "qualifier": latest["qualifier"],
        "date": latest["date"],
        "evidence_sentence": latest["evidence_sentence"],
        "source_urls": [source_url],
        "status": "REPORTED",
    }


def extract_founding_year(text, source_url):
    """
    Only report a founding year if the filing explicitly states
    that the company was founded or established in that year.
    """
    patterns = [
        r"(?:Rocket Lab|the Company)\s+"
        r"(?:was\s+)?(?:founded|established)\s+in\s+(?P<year>20\d{2})",
        r"(?:founded|established)\s+in\s+(?P<year>20\d{2})",
    ]

    for pattern in patterns:
        match = re.search(pattern, text, flags=re.IGNORECASE)

        if match:
            year = int(match.group("year"))
            evidence = find_sentence(text, pattern)

            return {
                "value": year,
                "evidence_sentence": evidence,
                "source_urls": [source_url],
                "status": "REPORTED",
            }

    return {
        "value": None,
        "evidence_sentence": None,
        "source_urls": [source_url],
        "status": "UNVERIFIED",
    }


# ---------------------------------------------------------------------------
# Exhibit 21.1 subsidiary extraction
# ---------------------------------------------------------------------------

def extract_subsidiaries(exhibit_url):
    logger.info("Downloading Exhibit 21.1: %s", exhibit_url)
    response = sec_get(exhibit_url)

    parser = TableExtractor()
    parser.feed(response.text)

    subsidiaries = []

    for row in parser.rows:
        if len(row) < 2:
            continue

        company_name = row[0].strip()
        jurisdiction = row[1].strip()

        if not company_name or not jurisdiction:
            continue

        if company_name.lower() in (
            "company name",
            "name of subsidiary",
            "subsidiary",
        ):
            continue

        if jurisdiction.lower() in (
            "jurisdiction",
            "jurisdiction of incorporation",
        ):
            continue

        subsidiaries.append(
            {
                "name": company_name,
                "jurisdiction": jurisdiction,
                "source_urls": [exhibit_url],
                "status": "REPORTED",
            }
        )

    if not subsidiaries:
        raise RuntimeError(
            "No subsidiary rows were extracted from Exhibit 21.1. "
            "Check the filing URL or table structure."
        )

    logger.info(
        "Extracted %d subsidiary rows from Exhibit 21.1.",
        len(subsidiaries),
    )

    return subsidiaries


# ---------------------------------------------------------------------------
# Rocket Lab USA relationship extraction
# ---------------------------------------------------------------------------

def extract_rocket_lab_usa_relationship(
    ten_k_text,
    ten_k_url,
    exhibit_url,
    subsidiaries,
):
    rocket_lab_usa_found = any(
        item["name"].strip().lower() == "rocket lab usa, inc."
        for item in subsidiaries
    )

    if not rocket_lab_usa_found:
        return {
            "parent": "Rocket Lab Corp.",
            "subsidiary": "Rocket Lab USA, Inc.",
            "relationship": None,
            "reason": None,
            "evidence_sentence": None,
            "source_urls": [exhibit_url, ten_k_url],
            "status": "UNVERIFIED",
        }

    relationship_pattern = (
        r"Merger Sub merged with and into Rocket Lab USA, "
        r"with Rocket Lab USA continuing as the surviving "
        r"corporation and a wholly owned subsidiary of Rocket Lab"
    )

    evidence = find_sentence(ten_k_text, relationship_pattern)

    if evidence:
        reason = (
            "The 2025 holding-company reorganization resulted in "
            "Rocket Lab USA, Inc. continuing as a wholly owned "
            "subsidiary of Rocket Lab Corp."
        )
        status = "REPORTED"
        relationship = "wholly owned subsidiary"
    else:
        reason = None
        status = "UNVERIFIED"
        relationship = "listed subsidiary in Exhibit 21.1"

    return {
        "parent": "Rocket Lab Corp.",
        "subsidiary": "Rocket Lab USA, Inc.",
        "relationship": relationship,
        "reason": reason,
        "evidence_sentence": evidence,
        "source_urls": [exhibit_url, ten_k_url],
        "status": status,
    }


# ---------------------------------------------------------------------------
# Overall status
# ---------------------------------------------------------------------------

def determine_overall_status(result):
    """
    Overall status is REPORTED only when all required sections
    contain reported, non-null information.
    """
    required_sections = [
        result.get("latest_10k"),
        result.get("latest_proxy"),
        result.get("headquarters"),
        result.get("employee_count"),
        result.get("founding_year"),
        result.get("subsidiaries"),
        result.get("rocket_lab_usa_relationship"),
    ]

    for section in required_sections:
        if section is None:
            return "UNVERIFIED"

        if isinstance(section, dict):
            if section.get("status") != "REPORTED":
                return "UNVERIFIED"

            if section.get("value") is None and "value" in section:
                return "UNVERIFIED"

        elif isinstance(section, list):
            if not section:
                return "UNVERIFIED"

            if any(item.get("status") != "REPORTED" for item in section):
                return "UNVERIFIED"

    return "REPORTED"


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    logger.info("Starting Rocket Lab SEC data collection.")
    logger.info("Using CIK %s", CIK)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # Download SEC submissions metadata.
    submissions = sec_json(SUBMISSIONS_URL)

    company_name = submissions.get("name")
    filings = get_recent_filings(submissions)

    latest_10k_filing = find_latest_filing(
        filings,
        {"10-K", "10-K/A"},
    )
    latest_proxy_filing = find_latest_filing(
        filings,
        {"DEF 14A"},
    )

    if not latest_10k_filing:
        raise RuntimeError("Could not find a 10-K filing in SEC submissions.")

    if not latest_proxy_filing:
        logger.warning("Could not find a DEF 14A filing in recent submissions.")

    ten_k_url = filing_url(latest_10k_filing)
    ten_k_date = latest_10k_filing.get("filing_date")

    logger.info("Latest 10-K: %s", ten_k_url)

    latest_10k = {
        "form": latest_10k_filing["form"],
        "filing_date": ten_k_date,
        "url": ten_k_url,
        "source_urls": [ten_k_url],
        "status": "REPORTED",
    }

    latest_proxy = None

    if latest_proxy_filing:
        proxy_url = filing_url(latest_proxy_filing)
        latest_proxy = {
            "form": latest_proxy_filing["form"],
            "filing_date": latest_proxy_filing.get("filing_date"),
            "url": proxy_url,
            "source_urls": [proxy_url],
            "status": "REPORTED",
        }

    # Download and normalize the 10-K.
    logger.info("Downloading latest 10-K.")
    ten_k_response = sec_get(ten_k_url)
    ten_k_text = html_to_text(ten_k_response.text)

    # Extract 10-K facts.
    headquarters = extract_headquarters(
        ten_k_text,
        ten_k_url,
    )

    employee_count = extract_employee_count(
        ten_k_text,
        ten_k_url,
    )

    founding_year = extract_founding_year(
        ten_k_text,
        ten_k_url,
    )

    # Extract every subsidiary row from the specified Exhibit 21.1.
    subsidiaries = extract_subsidiaries(EXHIBIT_21_URL)

    # Record Rocket Lab USA's relationship to Rocket Lab Corp.
    rocket_lab_usa_relationship = extract_rocket_lab_usa_relationship(
        ten_k_text,
        ten_k_url,
        EXHIBIT_21_URL,
        subsidiaries,
    )

    result = {
        "company": company_name,
        "cik": CIK,
        "collection_date": datetime.now().astimezone().isoformat(),
        "latest_10k": latest_10k,
        "latest_proxy": latest_proxy,
        "headquarters": headquarters,
        "employee_count": employee_count,
        "founding_year": founding_year,
        "exhibit_21_1_url": EXHIBIT_21_URL,
        "subsidiaries": subsidiaries,
        "rocket_lab_usa_relationship": rocket_lab_usa_relationship,
        "source_urls": [
            SUBMISSIONS_URL,
            ten_k_url,
            EXHIBIT_21_URL,
        ],
        "status": None,
    }

    if latest_proxy:
        result["source_urls"].append(latest_proxy["url"])

    result["status"] = determine_overall_status(result)

    # Save JSON.
    with OUTPUT_FILE.open("w", encoding="utf-8") as output:
        json.dump(
            result,
            output,
            indent=2,
            ensure_ascii=False,
        )

    logger.info("SEC data saved to %s", OUTPUT_FILE)
    logger.info("Overall status: %s", result["status"])

    logger.info(
        "Employee count result: value=%s, qualifier=%s, date=%s",
        employee_count.get("value"),
        employee_count.get("qualifier"),
        employee_count.get("date"),
    )

    if (
        employee_count.get("value") == 2600
        and employee_count.get("qualifier") == "over"
        and employee_count.get("date") == "December 31, 2025"
    ):
        logger.info(
            "Employee-count validation passed: over 2,600 "
            "as of December 31, 2025."
        )
    else:
        logger.warning(
            "Employee-count result differs from the expected "
            "FY2025 figure. Review the extracted evidence sentence."
        )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        logger.exception("SEC collection failed: %s", exc)
        sys.exit(1)