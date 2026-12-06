"""build_site_data.py - turns data/final/dashboard_data.json into site/data.js.
Run from the rocketlab-intel folder:  python scraper\\build_site_data.py
Re-run it any time merge_data.py is run again."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = ROOT / "data" / "final" / "dashboard_data.json"
out = ROOT / "site" / "data.js"
data = json.loads(src.read_text(encoding="utf-8"))
out.write_text("window.DATA = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
print(f"Wrote {out} ({out.stat().st_size // 1024} KB): {len(data['people'])} people, "
      f"{len(data['network']['nodes'])} nodes, {len(data['locations'])} locations")
