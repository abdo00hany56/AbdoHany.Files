import os
import json
import shutil
from datetime import datetime

PROJECT_DIR = "."
REPLACEMENTS_FILE = "replacements.json"
BACKUP_DIR = f"backup_before_copy_update_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
SKIP_DIRS = {".git", "node_modules", "__pycache__", ".venv", "venv", BACKUP_DIR}


def main():
    if not os.path.exists(REPLACEMENTS_FILE):
        print(f"Error: {REPLACEMENTS_FILE} not found.")
        return

    with open(REPLACEMENTS_FILE, "r", encoding="utf-8") as f:
        replacements = json.load(f)

    # Sort longest first so shorter phrases don't partially break longer ones
    sorted_items = sorted(replacements.items(), key=lambda x: len(x[0]), reverse=True)

    os.makedirs(BACKUP_DIR, exist_ok=True)
    changed_files = 0
    total_hits = 0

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

    print(f"\nDone! Updated {changed_files} file(s) with {total_hits} total replacement(s).")
    if changed_files > 0:
        print(f"Backups saved in: {BACKUP_DIR}")


if __name__ == "__main__":
    main()
    