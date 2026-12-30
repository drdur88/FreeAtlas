"""Rebuild derived files or record the first publication date of new resources."""
import argparse
import csv
import io
import json
import re
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXTRA = ["checkedAt", "linkStatus", "linkHTTP", "evidence", "primarySource",
         "example1", "example2", "example3"]


def _unique_keys(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError(f"Duplicate JSON key: {key}")
        obj[key] = value
    return obj


def read(name, root=ROOT):
    return json.loads((root / f"{name}.json").read_text(encoding="utf-8"),
                      object_pairs_hook=_unique_keys)


def _update(path, data):
    if path.exists() and path.read_bytes() == data:
        return
    path.write_bytes(data)


def write_json(path, value):
    _update(path, (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode())


def csv_cell(value):
    if value is None:
        return ""
    if isinstance(value, (dict, list, bool)):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + value
    return str(value)


def csv_bytes(resources, fields):
    buf = io.StringIO(newline="")
    writer = csv.writer(buf, delimiter=";", quoting=csv.QUOTE_ALL)
    writer.writerow([*fields, *EXTRA])
    for card in resources:
        check = card["verification"]
        link = check["link"]
        row = [card[k] for k in fields] + [
            check["checkedAt"], link["status"], link["http"], check["evidence"],
            card["sources"][0], *card["useCases"],
        ]
        writer.writerow(map(csv_cell, row))
    return buf.getvalue().encode("utf-8-sig")


def regenerate(root=ROOT):
    resources = read("resources", root)
    groups = read("categories", root)
    counts = Counter((r["category"], r["subcategory"]) for r in resources)
    for group in groups["categories"]:
        for sub in group["subcategories"]:
            key = (group["id"], sub["id"])
            if not counts[key]:
                raise ValueError(f"Empty or repeated subcategory: {key}")
            sub["count"] = counts.pop(key)
        group["count"] = sum(s["count"] for s in group["subcategories"])
    if counts:
        raise ValueError(f"Unknown category or subcategory: {list(counts)}")
    fields = read("schema", root)["$defs"]["resource"]["required"]
    table = csv_bytes(resources, fields)
    write_json(root / "categories.json", groups)
    _update(root / "resources.csv", table)
    print(f"Generated categories.json and resources.csv from {len(resources)} resources.")


def check_date(value):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
        raise ValueError("Expected YYYY-MM-DD")
    if date.fromisoformat(value) > date.today():
        raise ValueError("The first publication date cannot be in the future.")


def check_publication(registry, ids, release=False):
    if not isinstance(registry, dict):
        raise ValueError("publication.json must map stable IDs to dates")
    for key, value in registry.items():
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", key):
            raise ValueError(f"Invalid publication ID: {key}")
        check_date(value)
    missing = ids - registry.keys()
    if release and missing:
        raise ValueError(f"{len(missing)} resources need a first publication date. "
                         "On launch day run python tools/catalog.py publish-date YYYY-MM-DD")
    return missing


def publish_date(value, root=ROOT):
    """Only add undated IDs. Retain dates even if a resource is temporarily removed."""
    check_date(value)
    registry = read("publication", root)
    missing = check_publication(registry, {r["id"] for r in read("resources", root)})
    registry.update(dict.fromkeys(sorted(missing), value))
    write_json(root / "publication.json", registry)
    print(f"Recorded {len(missing)} first publication dates. No upload performed.")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="command", required=True)
    commands.add_parser("regenerate", help="Update category counts and CSV")
    commands.add_parser("publish-date", help="Date all undated IDs locally").add_argument(
        "date", metavar="YYYY-MM-DD")
    args = cli.parse_args()
    if args.command == "regenerate":
        regenerate()
    else:
        publish_date(args.date)
