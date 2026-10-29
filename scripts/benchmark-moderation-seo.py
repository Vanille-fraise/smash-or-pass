"""Run the shared production caption prompt in the existing local comparison report."""
import json
import runpy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BENCHMARK = ROOT / "local-work/moderation"
CATALOG = BENCHMARK / "glm-5.3-flash-moderation-prompts.json"
PROMPTS = ROOT / "src/lib/deckSeo/prompts.json"
BASELINE_NAME = "upba2-baseline-updated"

shared = json.loads(PROMPTS.read_text())
entries = json.loads(CATALOG.read_text())
names = {BASELINE_NAME, shared["version"]}
entries = [entry for entry in entries if entry["name"] not in names]
entries.extend([
    {"name": BASELINE_NAME, "prompt": shared["baseline"]},
    {"name": shared["version"], "prompt": shared["moderation"]},
])
CATALOG.write_text(json.dumps(entries, indent=2) + "\n")
sys.path.insert(0, str(BENCHMARK))
sys.argv = [str(BENCHMARK / "run_prompts.py"), "--prompts", ",".join([BASELINE_NAME, shared["version"]]), *sys.argv[1:]]
runpy.run_path(str(BENCHMARK / "run_prompts.py"), run_name="__main__")
