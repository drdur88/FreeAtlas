"""Read-only checks on editorial inputs. Only --live allows HTTP requests."""

import argparse
import hashlib
import json
import re
import time
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urldefrag, urlsplit

from maintenance_http import Blocked, Client, target

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "tools/maintenance/sources.json"
REPORTS = ROOT / "reports"
EXPIRES = {"links": 10, "terms": 40, "discover": 40, "review": 105}
OPTIONAL = ["login", "creditCard", "commercial", "api", "offline", "download", "license"]


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def status(state):
    result = {}
    for job, days in EXPIRES.items():
        last = state.get("lastSuccess", {}).get(job)
        stale = not last or datetime.fromisoformat(now()) - datetime.fromisoformat(last) > timedelta(days=days)
        result[job] = {"lastSuccess": last, "stale": stale}
    return result


def link_plan(resources, hosts):
    links, skipped = defaultdict(list), []
    for r in resources:
        for n, url in enumerate([r["directUrl"], *r["sources"]]):
            ref = {"id": r["id"], "field": f"sources[{n-1}]" if n else "directUrl"}
            try:
                target(url, hosts)
            except Blocked:
                skipped.append(ref)
            else:
                links[urldefrag(url).url].append(ref)
    return links, skipped


def check_links(resources, client, state, limit):
    links, skipped = link_plan(resources, client.hosts)
    history = state.setdefault("links", {})
    # Oldest attempt first. Hash the address so a changed URL starts fresh.
    ordered = sorted(links, key=lambda u: history.get(digest(u), {}).get("at", ""))
    rows = []
    for url in ordered[:limit]:
        previous = history.get(digest(url), {})
        obs, body = client.get(url, 32 * 1024)
        if not obs.get("reason") and (not body or re.search(
                rb"(enable javascript|javascript (?:is )?required|turn on javascript)", body, re.I)):
            obs["reason"] = "browser-check"
        failures = previous.get("failures", 0) + 1 if obs.get("reason") else 0
        history[digest(url)] = {"refs": links[url], "at": now(), **obs, "failures": failures,
                                "review": failures >= 2 or bool(obs.get("domainChange"))}
        rows.append(history[digest(url)])
    current = {digest(url) for url in links}
    state["links"] = {key: value for key, value in history.items() if key in current}
    return {"eligible": len(links), "skippedRefs": skipped, "checks": rows}


class Visible(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "svg", "template"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style", "svg", "template"):
            self.skip = max(0, self.skip - 1)

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


TERMS = re.compile(r"\b(free|gratis|cost|plan|pris|price|pricing|licen[cs]e?|subscription|"
                   r"quota|limit\w*|commercial|attribution|sign.up|login|credit card|"
                   r"open source|public domain|paid|noncommercial|copyright|trial)\b")
METRICS = re.compile(r"[$€£]\s*\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)?\s*"
                     r"(?:gb|mb|hours?|requests?|credits?|users?|usd|eur|dkk|kr)\b")


def snapshot(body):
    parser = Visible()
    parser.feed(body.decode("utf-8", errors="replace"))
    parser.close()
    words = " ".join(parser.parts).lower().split()
    samples = [" ".join(words[max(0, i - 6):i + 15])
               for i, word in enumerate(words) if TERMS.search(word) or METRICS.search(word)]
    if not samples:
        return None
    text = " ".join(samples)
    # Keep fingerprints and a few indicators, never the source page.
    return {"fingerprint": digest(text), "figures": sorted(set(METRICS.findall(text)))[:30],
            "keywords": sorted(set(TERMS.findall(text)))[:30]}


def check_terms(urls, client, state):
    history = state.setdefault("terms", {})
    checks = []
    for resource, url in urls.items():
        key = digest(url)
        previous = history.get(key)
        obs, body = client.get(url)
        row = {"id": resource, **obs}
        if "reason" not in obs:
            try:
                current = snapshot(body)
            except (ValueError, AssertionError, RecursionError):
                current = None
            if not current:
                row["reason"] = "browser-check"
            else:
                row["result"] = "baseline" if not previous else (
                    "changed" if current["fingerprint"] != previous["fingerprint"] else "unchanged")
                if row["result"] == "changed":
                    for field in ("figures", "keywords"):
                        old, new = set(previous[field]), set(current[field])
                        row[field] = {"added": sorted(new - old), "removed": sorted(old - new)}
                    row["comparedWith"] = previous["at"]
                history[key] = {"at": now(), **current}
        checks.append(row)
    return {"checks": checks}


def feed_items(kind, body):
    if kind == "pypi":
        xml = body.decode("utf-8-sig")
        if re.search(r"<!\s*(doctype|entity)", xml, re.I) or "\0" in xml:
            raise ValueError("unsafe XML")
        channel = ET.fromstring(xml).find("channel")
        if channel is None:
            raise ValueError("RSS")
        for item in channel.findall("item")[:20]:
            yield item.findtext("title"), item.findtext("link")
    elif kind == "github":
        for repo in json.loads(body)["items"][:20]:
            yield repo["name"], repo["html_url"]
    elif kind == "ckan":
        for entry in json.loads(body)["result"]["results"][:20]:
            if re.fullmatch(r"[a-z0-9_-]+", entry["name"]):
                yield entry["title"], "https://www.data.gov.uk/dataset/" + entry["name"]
    else:
        raise ValueError("unknown source")


def canonical(url):
    p = urlsplit(url)
    return (p.hostname.removeprefix("www."), p.path.rstrip("/").lower(), p.query)


def discover(feeds, known, client):
    names = {r["name"].strip().casefold() for r in known}
    urls = {canonical(u) for r in known for u in [r["directUrl"], *r.get("sources", [])]}
    expected = {"pypi": "pypi.org", "github": "github.com", "ckan": "www.data.gov.uk"}
    checks, suggestions = [], []
    for kind, source in feeds.items():
        obs, body = client.get(source)
        row = {"source": source, **obs, "duplicates": 0, "invalid": 0}
        checks.append(row)
        if "reason" in row:
            continue
        try:
            entries = list(feed_items(kind, body))
        except (ValueError, KeyError, TypeError, ET.ParseError, RecursionError):
            row["reason"] = "invalid-feed"
            continue
        for name, url in entries:
            try:
                if not isinstance(name, str) or not name.strip() or not isinstance(url, str):
                    raise ValueError("missing field")
                target(url, {expected[kind]})
            except ValueError:
                row["invalid"] += 1
                continue
            normalized = " ".join(name.split())[:180]
            if normalized.casefold() in names or canonical(url) in urls:
                row["duplicates"] += 1
                continue
            names.add(normalized.casefold())
            urls.add(canonical(url))
            suggestions.append({"name": normalized, "directUrl": url, "sourceUrl": source,
                                "foundAt": now(), "review": "required"})
    return {"checks": checks, "suggestions": suggestions}


def review(resources, state):
    alerts = {ref["id"] for row in state.get("links", {}).values() if row["review"]
              for ref in row["refs"]}
    rows = [{"id": r["id"], "checkedAt": r["verification"]["checkedAt"],
             "missing": [field for field in OPTIONAL if r[field] is None],
             "alert": r["id"] in alerts or r["verification"]["link"]["status"] in
             ("unconfirmed", "app_shell")} for r in resources]
    return {"queue": sorted(rows, key=lambda row: (not row["alert"], row["checkedAt"],
                                                    -len(row["missing"]), row["id"]))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("job", choices=[*EXPIRES, "status"])
    parser.add_argument("--live", action="store_true", help="Run network checks on approved hosts")
    parser.add_argument("--limit", type=int, default=64, help="Link batch size from 1 to 100")
    args = parser.parse_args()
    if not 1 <= args.limit <= 100:
        parser.error("--limit must be 1..100")
    state_file = REPORTS / "state.json"
    state = load(state_file) if state_file.exists() else {}
    if args.job == "status":
        print(json.dumps(status(state), indent=2))
        return
    resources, config = load(ROOT / "resources.json"), load(SOURCES)
    by_id = {r["id"]: r for r in resources}
    hosts = set(config["hosts"])
    urls = {rid: by_id[rid]["sources"][0] for rid in config["terms"]}
    for url in [*urls.values(), *config["feeds"].values()]:
        target(url, hosts)
    if not args.live and args.job != "review":
        links, skipped = link_plan(resources, hosts)
        print(f"Offline. {len(links)} approved URLs, {len(skipped)} excluded references, "
              f"{len(urls)} terms pages, {len(config['feeds'])} feeds. Use --live to run {args.job}.")
        return
    client = Client(hosts, state.setdefault("deferred", {}))
    if args.job == "links":
        report = check_links(resources, client, state, args.limit)
    elif args.job == "terms":
        report = check_terms(urls, client, state)
    elif args.job == "discover":
        path = ROOT / "candidates.json"
        report = discover(config["feeds"], resources + (load(path) if path.exists() else []), client)
    else:
        report = review(resources, state)
    checks = report.get("checks", [])
    failures = sum("reason" in row for row in checks)
    stamp = now()
    if args.job == "review" or len(checks) > failures:
        state.setdefault("lastSuccess", {})[args.job] = stamp
    state["deferred"] = {k: v for k, v in state["deferred"].items() if v > time.time()}
    save(REPORTS / (args.job + ".json"), {"at": stamp, **report})
    save(state_file, state)
    save(REPORTS / "status.json", status(state))
    print(f"{args.job}: {len(checks)} checks, {failures} inconclusive, "
          f"{sum(row.get('result') == 'changed' for row in checks)} changed, "
          f"{len(report.get('queue', []))} to review, {len(report.get('suggestions', []))} suggestions.")
    if checks and len(checks) == failures:
        print("::warning::No successful observations. Inspect the maintenance report.")


if __name__ == "__main__":
    main()
