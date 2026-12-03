#!/usr/bin/env python3
# Запуск: python3 evals/run_evals.py
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

FILES = ("technologist.json", "system-helper.json", "programmer.json", "workflow.json")
EXPECTED_FIELDS = ("expected_route", "expected_tools")
REQUIRED_RECIPE_SECTIONS = ("id", "write_policy", "tools", "inputs", "result_schema")
FORBIDDEN_JS = ("import ", "require(", "setTimeout")
FORBIDDEN_READ_ONLY_JS = ("ips_commit_", "ips_prepare_", "ips_api_commit", "ips_api_prepare")


def _section_present(markdown: str, section: str) -> bool:
    return bool(re.search(rf"(?im)^#+\s+{re.escape(section)}\b", markdown))


def _is_read_only(markdown: str) -> bool:
    match = re.search(r"(?ims)^#+\s+write_policy\b(.*?)(?:^#+\s+|\Z)", markdown)
    if not match:
        return False
    return "read_only" in match.group(1).lower()


def validate_recipes(repo_root: Path, failures: list[str]) -> tuple[int, bool]:
    recipes_dir = repo_root / "recipes"
    if not recipes_dir.is_dir():
        return 0, False

    recipe_dirs = sorted(p for p in recipes_dir.iterdir() if p.is_dir())
    node_bin = shutil.which("node")

    for recipe_dir in recipe_dirs:
        rel = f"recipes/{recipe_dir.name}"
        md_path = recipe_dir / "recipe.md"
        js_path = recipe_dir / "execute.js"

        read_only = False
        if not md_path.is_file():
            failures.append(f"{rel}: missing recipe.md")
        else:
            md_text = md_path.read_text(encoding="utf-8")
            for section in REQUIRED_RECIPE_SECTIONS:
                if not _section_present(md_text, section):
                    failures.append(f"{rel}/recipe.md: missing section '{section}'")
            read_only = _is_read_only(md_text)

        if not js_path.is_file():
            failures.append(f"{rel}: missing execute.js")
            continue

        js_text = js_path.read_text(encoding="utf-8")
        if not js_text.strip():
            failures.append(f"{rel}/execute.js: file is empty")
            continue

        forbidden = FORBIDDEN_JS + (FORBIDDEN_READ_ONLY_JS if read_only else ())
        for token in forbidden:
            if token in js_text:
                failures.append(f"{rel}/execute.js: forbidden construct '{token}'")

        if node_bin:
            proc = subprocess.run(
                [node_bin, "--check", str(js_path)],
                capture_output=True,
                text=True,
            )
            if proc.returncode != 0:
                err = (proc.stderr or proc.stdout).strip().splitlines()[0] if (proc.stderr or proc.stdout).strip() else f"exit {proc.returncode}"
                failures.append(f"{rel}/execute.js: node --check failed ({err})")

    return len(recipe_dirs), bool(node_bin)


def main():
    root = Path(__file__).parent
    repo_root = root.parent
    total = 0
    failures = []
    for filename in FILES:
        try:
            cases = json.loads((root / filename).read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            failures.append(f"{filename}: {error}")
            continue
        if not isinstance(cases, list):
            failures.append(f"{filename}: root is not an array")
            continue
        for index, case in enumerate(cases):
            total += 1
            if not isinstance(case, dict):
                failures.append(f"{filename}[{index}]: case is not an object")
                continue
            if not isinstance(case.get("prompt"), str) or not case["prompt"].strip():
                failures.append(f"{filename}[{index}]: prompt is empty")
            for field in EXPECTED_FIELDS:
                if field not in case:
                    failures.append(f"{filename}[{index}]: missing {field}")

    recipe_count, node_checked = validate_recipes(repo_root, failures)

    print(f"cases: {total}")
    print(f"files: {len(FILES)}")
    print(f"recipes: {recipe_count}")
    print(f"node_check: {'enabled' if node_checked else 'skipped'}")
    if failures:
        for failure in failures:
            print(f"FAIL {failure}")
        return 1
    print("status: OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
