#!/usr/bin/env python3
"""Create or update the labels in .github/labels.json on GitHub. Run once by the owner."""
import json
import sys
from pathlib import Path

from work import repo_name, run

root = Path(__file__).resolve().parent.parent
repo = repo_name(root)
failed = False
for label in json.loads((root / ".github" / "labels.json").read_text(encoding="utf-8")):
    p = run(["gh", "label", "create", label["name"], "--color", label["color"],
             "--description", label["description"], "--force", "--repo", repo])
    print(f"{label['name']}: {'ok' if p.returncode == 0 else p.stderr.strip()}")
    failed = failed or p.returncode != 0
sys.exit(1 if failed else 0)
