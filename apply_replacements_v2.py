import os
import re
import json
import shutil
from datetime import datetime

PROJECT_DIR = "."
REPLACEMENTS_FILE = "replacements_v2.json"
BACKUP_DIR = f"backup_copy_v2_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
SKIP_DIRS = {".git", "node_modules", "__pycache__", ".venv", "venv", BACKUP_DIR}


def build_ws_regex(text: str):
    parts = [re.escape(p) for p in re.split(r"\s+", text.strip()) if p]
    if not parts:
        return None
    return re.compile(r"\s+".join(parts))


def main():
    with open(REPLACEMENTS_FILE, "r", encoding="utf-8") as f:
        replacements = json.load(f)

    sorted_items = sorted(replacements.items(), key=lambda x: len(x[0]), reverse=True)
    os.makedirs(BACKUP_DIR, exist_ok=True)

    changed_files = 0
    total_hits = 0
    unmatched_candidates = []

    for root, dirs, files in os.walk(PROJECT_DIR):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for filename in files:
            if not filename.endswith((".html", ".js")):
                continue
            path = os.path.join(root, filename)
            with open(path, "r", encoding="utf-8") as f:
                content = f.read()

            updated = content
            file_hits = 0

            for old_text, new_text in sorted_items:
                if old_text in updated:
                    count = updated.count(old_text)
                    updated = updated.replace(old_text, new_text)
                    file_hits += count
                else:
                    rx = build_ws_regex(old_text)
                    if rx:
                        matches = rx.findall(updated)
                        if matches:
                            updated, count = rx.subn(new_text, updated)
                            file_hits += count

            if file_hits > 0:
                rel_path = os.path.relpath(path, PROJECT_DIR)
                backup_path = os.path.join(BACKUP_DIR, rel_path)
                os.makedirs(os.path.dirname(backup_path), exist_ok=True)
                shutil.copy2(path, backup_path)

                with open(path, "w", encoding="utf-8") as f:
                    f.write(updated)

                print(f"[UPDATED] {path} ({file_hits} replacements)")
                changed_files += 1
                total_hits += file_hits

            if "مبادرة" in updated:
                unmatched_candidates.append(path)

    print(f"\nDone! Updated {changed_files} file(s) with {total_hits} replacement(s).")
    if unmatched_candidates:
        print("Still contains 'مبادرة' in:", unmatched_candidates)


if __name__ == "__main__":
    main()
