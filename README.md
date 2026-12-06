# Rocket Lab - Executive & Corporate Intelligence Dashboard

An interactive company intelligence website for **Rocket Lab (NASDAQ: RKLB)**, built for the Stage-X Space Data Analyst assessment. Everything shown on the site was collected automatically from public sources, processed with AI tools, verified against those sources, and presented in a dashboard.

- **Live website:** [EDIT: paste the deployed URL here]
- **Repository:** [EDIT: paste this GitHub repo URL here]
- **Author:** [EDIT: your name]

## What the website shows

| Section | Content |
|---|---|
| Overview | Company profile, key numbers, headquarters, industry, business groups and products |
| Leadership | Hierarchy of 25 leaders (CEO, CFO, COO, executives, board), searchable and filterable directory, profile pop-ups |
| Careers | Education and career timelines taken from official biographies |
| Charts | Leadership by designation, workforce and location distribution, business categories |
| Network | Subsidiaries, acquisitions, shareholders, customers and links between key people and the company |
| Locations | Interactive map of 17 facilities and launch sites |

Dark (platinum black) and light (silver white) modes are available from the sidebar.

## How the data was collected (automation)

Run order: `leadership.py` -> `sec.py` -> `merge_data.py` -> `build_site_data.py`.

1. **`scraper/leadership.py`** - requests + BeautifulSoup scrape of the official team page (rocketlabcorp.com/about/team). It captures names, titles, photos and full biographies for the board and executive team, and merges people who appear in both lists (for example the CEO).
2. **`scraper/sec.py`** - uses the public SEC EDGAR API to find the latest 10-K and proxy statement, then parses Exhibit 21.1 (15 subsidiaries with jurisdictions), the headquarters address and the employee count with its date.
3. **AI-assisted research** - web research for acquisitions, shareholders, customers, facilities and independent confirmation of titles, with a source URL required for every row.
4. **AI structuring** - biographies were converted into structured education and career fields. Every career entry carries an exact evidence phrase copied from the biography.
5. **`scraper/merge_data.py`** - cleans, de-duplicates, validates and merges everything into `data/final/` (JSON and CSV), and writes a data quality report listing what is still missing.
6. **`scraper/build_site_data.py`** - packages the final dataset for the website (`site/data.js`).

## How to run it

```
pip install requests beautifulsoup4 pandas
python scraper\leadership.py
python scraper\sec.py          (set CONTACT_EMAIL at the top of the file first; SEC requires a contact)
python scraper\merge_data.py
python scraper\build_site_data.py
```

Then open `site/index.html` in a browser. No server or database is needed.

## Dataset

Files in `data/final/`: `dashboard_data.json` (everything the site uses), `people.json`, `company.json`, `network.json`, `locations.json`, `people.csv`, `subsidiaries.csv`, `network_edges.csv`, `locations.csv`, `data_quality_report.md`.

Current size: 25 people, 61 network nodes, 62 relationships, 17 locations, 15 SEC-listed subsidiaries.

## Accuracy and verification

- Every fact carries a status: **REPORTED** (backed by a source URL), **ESTIMATED** or **UNVERIFIED**.
- The executive roster comes only from the current official team page. Older Rocket Lab domains show outdated rosters and were not used.
- AI output was checked against the source text. All 105 AI-extracted career entries were checked against the biographies by exact phrase matching, and wrong AI summaries (two incorrect job titles) were caught and corrected.
- Known gaps, shown honestly instead of filled in: no CTO is listed on the official page; LinkedIn profile URLs were not found in public search, so the site links to a LinkedIn search for each person; the founding year is not stated in a form the 10-K scraper could read; map coordinates are city-level (approximate); the Melbourne office needs review; one shareholder edge is marked historical (2024 proxy).

## AI tools used

- **ChatGPT** - drafting the scrapers and structuring biographies into education and career fields.
- **Gemini** - search-based research (network, locations, independent confirmations) and short summaries.
- **Claude** - project coordination, code review and fixes, data merging pipeline, and front-end development.

[EDIT: add one or two sentences in your own words about how you directed and checked the AI tools.]

## Challenges and how they were solved

| Challenge | Solution |
|---|---|
| The team page has no profile links; biographies sit in hidden pop-ups in the same HTML | Inspected the saved page and parsed the pop-up content directly, so no extra requests were needed |
| The SEC request failed with a 404 after a script revision | Found a hard-coded Host header that pointed requests for data.sec.gov at the wrong server and removed it |
| The employee count script took the 2022 figure from a sentence that also contained the 2025 figure | Changed the extraction to use the figure tied to the latest date (over 2,600 as of 31 December 2025) |
| AI models produced wrong job titles and weak sources | Compared every output to the official biographies and flagged lower-confidence sources on the dashboard |
| Copy-pasted JSON from chat windows contained stray characters | Added a loader that cleans the text before parsing |
| Several AI tools were used at once | Fixed a shared data schema first so every output could be merged |

[EDIT: add one challenge of your own and how you handled it.]

## Project structure

```
rocketlab-intel/
  scraper/    leadership.py, sec.py, merge_data.py, build_site_data.py
  data/raw/   collected source data
  data/final/ cleaned dataset (JSON and CSV) and quality report
  site/       index.html, style.css, app.js, section files, data.js
```

## Limitations and next steps

- Add direct LinkedIn profile URLs where they become publicly available.
- Add the company founding year once a citable source is processed by the pipeline.
- Schedule the scrapers to refresh the dataset automatically.

