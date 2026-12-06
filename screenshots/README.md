# Rocket Lab: Executive & Corporate Intelligence Dashboard

An interactive company intelligence website for **Rocket Lab (NASDAQ: RKLB)**, built for the Stage-X Space Data Analyst assessment. Every fact on the site was collected from public sources by scripts, structured with AI tools, checked against those sources, and presented in a dashboard.

**Built by [Dhusyanth R S](https://www.linkedin.com/in/dhusyanth-r-s-)**

| # | Submission item | Where to find it |
|---|---|---|
| 1 | Live website | https://dhusyanth-r-s.github.io/rocketlab-intel/site/ |
| 2 | GitHub repository | https://github.com/Dhusyanth-R-S/rocketlab-intel |
| 3 | Structured dataset | [`data/final/`](data/final) (JSON and CSV) |
| 4 | Scraping and automation | [How the data was collected](#how-the-data-was-collected) |
| 5 | AI tools used | [AI tools and how I used them](#ai-tools-and-how-i-used-them) |
| 6 | Dashboard screenshots | [Screenshots](#screenshots) |
| 7 | Challenges and solutions | [Challenges and how I solved them](#challenges-and-how-i-solved-them) |

## What the website shows

| Section | Content |
|---|---|
| Overview | Company profile, key facts, founding year, headquarters, industry, business groups |
| Leadership | Hierarchy of 25 leaders (board and executives), search, filters, profile pop-ups |
| Careers | Education and career timelines taken from official biographies |
| Charts | Leadership by designation, workforce and location distribution, business categories |
| Network | Subsidiaries, acquisitions, shareholders, customers, people-to-company links |
| Locations | Interactive map of 17 facilities and launch sites |

Dark (platinum black) and light (silver white) themes, both with a champagne-gold accent, switch from the sidebar.

## Screenshots

| | |
|---|---|
| ![Overview](screenshots/01-overview.png) **Overview** | ![Leadership](screenshots/02-leadership.png) **Leadership hierarchy** |
| ![Leader pop-up](screenshots/03-leader-popup.png) **Leader profile pop-up** | ![Careers](screenshots/04-careers.png) **Career timelines** |
| ![Charts](screenshots/05-charts.png) **Charts** | ![Network](screenshots/06-network.png) **Relationship map with a node selected** |
| ![Locations](screenshots/07-locations.png) **Locations map with a pin selected** | ![Light mode](screenshots/08-light-mode.png) **Light mode** |
| ![Key facts](screenshots/09-key-facts.png) **Key facts, including founding year** | |

## How the data was collected

Run order: `leadership.py` → `sec.py` → `merge_data.py` → `build_site_data.py`

1. **`scraper/leadership.py`**: Python (requests + BeautifulSoup) scrapes the official team page, `rocketlabcorp.com/about/team`. It captures names, titles, photos and full biographies, and merges people listed twice (the CEO is on both the board and the executive team).
2. **`scraper/sec.py`**: calls the public SEC EDGAR API for the latest 10-K, then parses Exhibit 21.1 (15 subsidiaries), the headquarters address and the employee count with its date.
3. **AI-assisted research**: acquisitions, shareholders, customers, facilities and independent title checks, with a source URL required for every row.
4. **AI structuring**: biographies converted into education and career fields, each career entry carrying an exact evidence phrase from the biography.
5. **`scraper/merge_data.py`**: cleans, de-duplicates, validates and merges everything into `data/final/`, and writes a data quality report. The founding year (2006) is taken from Sir Peter Beck's official biography on the team page, with the evidence sentence stored.
6. **`scraper/build_site_data.py`**: packages the dataset for the website (`site/data.js`).

## Run it

```
pip install requests beautifulsoup4 pandas
python scraper\leadership.py
python scraper\sec.py          # first set CONTACT_EMAIL at the top of the file to your own email (SEC requires one)
python scraper\merge_data.py
python scraper\build_site_data.py
```

Then open `site/index.html`. No server or database is needed.

## Dataset

Stored in `data/final/`: `dashboard_data.json` (what the site uses), `people.json/csv`, `company.json`, `network.json`, `network_edges.csv`, `locations.json/csv`, `subsidiaries.csv`, `data_quality_report.md`. Raw collected files are in `data/raw/`.

**Size:** 25 people · 61 network nodes · 62 relationships · 17 locations · 15 subsidiaries.

## Accuracy and verification

- Every fact is tagged **REPORTED** (backed by a source URL), **ESTIMATED** or **UNVERIFIED**.
- The roster comes only from the current official team page. Older Rocket Lab domains show outdated rosters and were ignored.
- All 105 AI-extracted career entries were checked against the biographies by exact phrase matching. Wrong AI output (incorrect job titles, a wrong role category, a wrong shareholder status) was found and corrected.
- **Shown honestly instead of filled in:** the official page lists no CTO; no public LinkedIn profile URLs were found, so the site links to a LinkedIn search for each person; map coordinates are city-level; the Melbourne office is flagged approximate; one shareholder link is marked historical (2024 proxy).

## AI tools and how I used them

| Tool | Used for |
|---|---|
| **ChatGPT** | Drafting scrapers, structuring biographies, network data |
| **Gemini** | Search-based research (locations, independent confirmations), summaries |
| **Claude** | Coordination, code review, merge pipeline, front-end build |

I ran this as a multi-model workflow. I split the project into separate jobs (scraping, SEC extraction, research, network, map, charts, front end), gave each AI tool one bounded job, and fixed a shared data schema and a source rule up front: no row without a source URL. Then I merged the outputs myself and verified them against the official biographies and the SEC filing. Anything unsupported was rejected and sent back for correction.

## Challenges and how I solved them

| Challenge | Solution |
|---|---|
| The team page has no profile links; biographies sit in hidden pop-ups in the same HTML | Inspected the saved page and parsed the pop-up content directly |
| The SEC request returned a 404 after a script revision | Found a hard-coded Host header pointing at the wrong server and removed it |
| The employee-count script took the 2022 figure from a sentence that also held the 2025 figure | Changed the extraction to use the figure tied to the latest date (over 2,600 as of 31 December 2025) |
| AI tools produced wrong job titles, invented details and weak sources | Compared every output to the official biographies and flagged lower-confidence sources |
| Copy-pasted JSON from chat windows contained stray characters such as `&#x20;` | Added a cleaning step before parsing |
| Outputs from several AI tools did not fit together | Fixed one shared schema first, then merged everything through a single pipeline |
| Map tiles were blocked when the site opened from local files | Switched the map to Esri tiles, which load both locally and online |
| The page scrolled with lag | Moved the fixed background glow to its own layer and lightened the shadows |
| The relationship map was crowded, with overlapping nodes and labels | Rebuilt the layout with spaced rings and showed labels only on hover or selection |

## Project structure

```
rocketlab-intel/
  scraper/      leadership.py, sec.py, merge_data.py, build_site_data.py
  data/raw/     collected source data
  data/final/   cleaned dataset (JSON and CSV) and quality report
  site/         index.html, style.css, app.js, section scripts, data.js
  screenshots/  dashboard screenshots
```
