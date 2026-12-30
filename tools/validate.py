"""Check the FreeAtlas catalog offline with Python 3.10+."""
import argparse
import hashlib
import re
import unicodedata
from collections import Counter
from datetime import date
from urllib.parse import parse_qsl, urlsplit

from catalog import ROOT, check_publication, csv_bytes, read

WEIGHTS = dict(usefulness=20, freeScope=20, quality=15, usability=10,
               evidence=10, accessibility=10, distinctiveness=10, resilience=5)


def require(condition, label):
    if not condition:
        raise ValueError(label)


def unique(seq, label):
    seen = set()
    for value in seq:
        require(value not in seen, f"Duplicate {label}: {value}")
        seen.add(value)
    return seen


def product(name):
    return " ".join(unicodedata.normalize("NFKC", name).casefold().split())


def url_key(url):
    """Keep content parameters. Ignore fragment, www, default port and tracking."""
    parsed = urlsplit(url)
    require(parsed.scheme == "https" and parsed.hostname and "." in parsed.hostname
            and parsed.username is None and parsed.password is None
            and not re.search(r"[\s\\\x00-\x1f\x7f]", url), f"Invalid HTTPS URL: {url}")
    domain = parsed.hostname.rstrip(".").removeprefix("www.").encode("idna").decode()
    require(re.fullmatch(r"[a-z0-9.-]+", domain) and ".." not in domain
            and not domain.startswith("."), f"Invalid domain: {domain}")
    params = parse_qsl(parsed.query, keep_blank_values=True)
    params = tuple(sorted((k, v) for k, v in params if not k.lower().startswith("utm_")))
    return domain, parsed.port or 443, parsed.path.rstrip("/").lower(), params


def check_urls(resources, redirects):
    require(isinstance(redirects, dict) and redirects.keys() <= {r["id"] for r in resources},
            "Expected redirect destinations by current resource ID")
    owners = {}
    for r in resources:
        for u in [r["homepage"], *r["sources"]]:
            url_key(u)
        i = r["id"]
        for u in [r["directUrl"], *([redirects[i]] if i in redirects else [])]:
            previous = owners.setdefault(url_key(u), i)
            require(previous == i, f"Duplicate direct URL or redirect for {previous} and {i}")
    return owners


def check_collections(collections, by_id):
    unique((c["id"] for c in collections), "collection ID")
    for c in collections:
        ids = unique(c["resourceIds"], c["id"])
        require(ids <= by_id.keys(), c["id"] + " references")
        if c["id"] == "top-100-gratis-ressourcer":
            require(len(ids) == 100, "Top 100 length")
            counts = Counter(by_id[i]["category"] for i in ids)
            require(max(counts.values()) <= 8, "Top 100 category quota")
            require(all(by_id[i]["verification"]["link"]["status"] != "unconfirmed"
                        for i in ids), "Top 100 links")
        if c["id"] == "50-skjulte-perler":
            require(len(ids) == 50, "50 picks length")
        if c["id"] == "de-bedste-vaerktoejer-uden-login" or "uden login" in c["title"].lower():
            require(all(by_id[i]["login"] is False for i in ids), "login filter")


def check_workflows(workflows, ids):
    unique((w["id"] for w in workflows), "workflow ID")
    for w in workflows:
        require(len(w["steps"]) >= 2 and
                all(x["resourceId"] in ids and x["step"] == j
                    for j, x in enumerate(w["steps"], 1)), w["title"])


def check_professions(kits, guides, ids):
    unique((k["id"] for k in kits), "profession ID")
    unique((product(k["title"]) for k in kits), "profession")
    by_id = {g["id"]: g for g in guides}
    for kit in kits:
        key = kit["id"]
        require(re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", key), key)
        tools = unique(kit["resourceIds"], key + " resource")
        tasks = unique(kit["guideIds"], key + " guide")
        require(len(tools) >= 3 and tools <= ids, key + " resources")
        require(len(tasks) >= 3 and tasks <= by_id.keys(), key + " guides")
        for task in tasks:
            require({s["resourceId"] for s in by_id[task]["steps"]} <= tools, key + " / " + task)
    print(f"Professions OK: {len(kits)}")


def check_extras(root, ids):
    extra, audit = read("extras", root), read("audit", root)
    require(set(extra) == {"rights", "tips", "municipalities", "tags", "profiles"}, "Unexpected supplement data")
    require(audit.keys() <= ids and extra["tags"].keys() <= ids, "Unknown audit or tag ID")
    for i, record in audit.items():
        require(record["evidence"] in {"publisher", "registry", "pending", "reference"}, i + " proof")
        require(record["direct"] in {"readable", "web_read", "response", "unconfirmed"}, i + " technical status")
        date.fromisoformat(record["checkedAt"])
        if record.get("source"):
            url_key(record["source"])
    require(len(extra["profiles"]) == 11, "Profiles")
    for p, members in extra["profiles"].items():
        require(members and unique(members, p) <= ids, p + " members")
    places = extra["municipalities"]
    require(len(unique([m["code"] for m in places], "municipality")) == 98, "Municipalities")
    for m in places:
        require(isinstance(m["code"], str) and re.fullmatch(r"[0-9]{3}", m["code"]), "Invalid municipality code")
        require(url_key(m["url"])[0] == "dst.dk" and m["url"].endswith("kom=" + m["code"]), m["name"])
    for group in ["rights", "tips"]:
        unique((r["id"] for r in extra[group]), group)
        for row in extra[group]:
            require(isinstance(row["id"], str) and re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", row["id"]),
                    "Invalid " + group + " ID")
            require(row["resourceId"] in ids, row["id"] + " resource")
            date.fromisoformat(row["verifiedAt"])
            for u in [row["source"], *row.get("extraSources", [])]:
                url_key(u)
            fields = ["what", "who", "conditions", "deadline", "complaint", "steps", "letter"] if group == "rights" else ["text"]
            require(all(row.get(field) for field in [*fields, "title"]), row["id"] + " missing guidance")
    print("Supplements OK:", len(extra["rights"]), "rights,", len(extra["tips"]), "tips,", dict(Counter(x["evidence"] for x in audit.values())))


def check_dist(data, publication, root=ROOT):
    """Audit the exact files uploaded by the Pages job, including the hashed chunks."""
    dist = root / "dist"
    manifest = read("src/manifest", root)
    expected = {manifest["index"], *manifest["parts"]}
    allowed = re.compile(r"index\.html|assets/[\w.-]+\.(?:js|css|svg|woff2?)|"
                         r"licenses/[\w.-]+\.txt|data/(?:index|details)-[a-f0-9]{16}\.json")
    files = set()
    require(not dist.is_symlink() and (dist / "index.html").is_file(), "Missing dist/index.html")
    for path in dist.rglob("*"):
        name = path.relative_to(dist).as_posix()
        require(not path.is_symlink(), f"Symlink in dist: {name}")
        if path.is_dir():
            continue
        require(allowed.fullmatch(name) and path.stat().st_nlink == 1, f"Unexpected dist file: {name}")
        files.add(name)
        if name.startswith("data/"):
            digest = hashlib.sha256(path.read_bytes()).hexdigest()[:16]
            require(name.endswith("-" + digest + ".json"), f"Invalid content hash: {name}")
    require(expected == {f for f in files if f.startswith("data/")}, "Manifest/data mismatch")
    require(any(f.endswith(".js") for f in files) and any(f.endswith(".css") for f in files),
            "Missing application assets")
    catalog = read(manifest["index"][:-5], dist)
    require(set(catalog) == {"entries", "published", "professions", "categories", "collections", "guides", "extras", "audit"},
            "Unexpected index content")
    require(catalog["extras"] == read("extras", root) and catalog["audit"] == read("audit", root),
            "Stale supplement")
    require(catalog["professions"] == read("professions", root) and catalog["published"] == publication and catalog["guides"] == data["workflows"]
            and catalog["collections"] == data["collections"]
            and catalog["categories"] == data["categories"]["categories"], "Stale catalog data")
    cards = {r["id"]: r for r in data["resources"]}
    entries = catalog["entries"]
    require(unique((e["id"] for e in entries), "index ID") == cards.keys(), "Index IDs")
    for e in entries:
        source = cards[e["id"]]
        require(e["commercial"] == source["commercial"] and e["directUrl"] == source["directUrl"] and e["source"] == source["sources"][0],
                e["id"] + " index URLs")
    details = [r for part in manifest["parts"] for r in read(part[:-5], dist)]
    require(len(details) == len(cards) and {r["id"]: r for r in details} == cards, "Detail data")
    print(f"dist OK: {len(files)} files, {len(entries)} entries, {len(details)} details.")


def run(schema=False, release=False, root=ROOT, dist=False):
    data = {n: read(n, root) for n in ("resources", "categories", "collections", "workflows")}
    if (root / "professions.json").exists() or root == ROOT:
        data["professions"] = read("professions", root)
    # The private review queue is intentionally absent from a public checkout.
    if (root / "candidates.json").exists():
        data["candidates"] = read("candidates", root)
    spec = read("schema", root)
    if schema:
        from jsonschema import Draft202012Validator, FormatChecker
        Draft202012Validator.check_schema(spec)
        for key, x in data.items():
            ref = spec if key == "resources" else spec["$defs"][key]
            Draft202012Validator(ref, format_checker=FormatChecker()).validate(x)
        print("JSON Schema 2020-12 OK")

    resources = data["resources"]
    fields = spec["$defs"]["resource"]["required"]
    names = unique((product(r["name"]) for r in resources), "name")
    ids = unique((r["id"] for r in resources), "resource ID")
    redirects = read("reviewed-redirects", root) if (root / "reviewed-redirects.json").exists() else {}
    urls = check_urls(resources, redirects)
    cats = data["categories"]["categories"]
    unique((c["id"] for c in cats), "category")
    unique((s["id"] for c in cats for s in c["subcategories"]), "subcategory")
    actual = Counter((r["category"], r["subcategory"]) for r in resources)
    declared = {(c["id"], s["id"]): s["count"] for c in cats for s in c["subcategories"]}
    require(dict(actual) == declared, "subcategory totals")
    require(all(sum(s["count"] for s in c["subcategories"]) == c["count"] for c in cats),
            "category totals")
    for r in resources:
        i = r["id"]
        require(set(r) == set(fields), i + " fields")
        note = r["usage"]
        require((note["basis"] == "unresolved") == (r["commercial"] is None), i + " commercial evidence")
        require(len(note["scope"].strip()) >= 12, i + " missing usage scope")
        url_key(note["source"])
        date.fromisoformat(note["checkedAt"])
        require(r["access"] and set(r["access"]) <= set("ABCDEF"), i + " access")
        require(("B" in r["access"]) == (r["login"] is True), i + " account")
        require("E" not in r["access"] or r["commercial"] is False, i + " scope")
        require(len(r["useCases"]) == len(set(r["useCases"])) == 3, i + " examples")
        require(r["verification"]["evidence"] and r["sources"], i + " evidence")
        require((r["package"] is not None) == (r["verification"]["method"] == "registry"),
                i + " registry")
        require(unique(r["related"], i + " related") <= ids and i not in r["related"],
                i + " related")
        date.fromisoformat(r["verification"]["checkedAt"])
        date.fromisoformat(r["verification"]["link"]["checkedAt"])
        if r["score"] is None:
            require(r["scoreBreakdown"] is None and r["editorialRating"] is None, i + " unrated")
        else:
            require(r["score"] == sum(r["scoreBreakdown"][k] * v for k, v in WEIGHTS.items()) / 5,
                    i + " score")

    check_collections(data["collections"], {r["id"]: r for r in resources})
    check_workflows(data["workflows"], ids)
    if "professions" in data:
        check_professions(data["professions"], data["workflows"], ids)
    if (root / "extras.json").exists() or root == ROOT:
        check_extras(root, ids)
    for candidate in data.get("candidates", []):
        url_key(candidate["sourceUrl"])
        require(product(candidate["name"]) not in names and url_key(candidate["directUrl"]) not in urls,
                "candidate published")

    # Allow Git's newline conversion. All fields including derived columns must agree.
    file = (root / "resources.csv").read_bytes()
    require(file.replace(b"\r\n", b"\n") == csv_bytes(resources, fields).replace(b"\r\n", b"\n"),
            "CSV mismatch. Run python tools/catalog.py regenerate")
    publication = read("publication", root)
    missing = check_publication(publication, ids, release)
    if dist:
        check_dist(data, publication, root)

    print(f"OK: {len(resources)} resources, {len(cats)} categories, {len(actual)} subcategories, "
          f"{len(data['collections'])} collections, {len(data['workflows'])} workflows.")
    if "candidates" in data:
        print(f"Private candidate checks: {len(data['candidates'])}")
    else:
        print("Private candidate list absent. Run again locally to check it.")
    print(f"First publication dates: {len(ids) - len(missing)}/{len(ids)}")
    print("Direct links:", dict(Counter(r["verification"]["link"]["status"] for r in resources)))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--schema", action="store_true", help="Also validate using jsonschema")
    cli.add_argument("--release", action="store_true", help="Require all first publication dates")
    cli.add_argument("--dist", action="store_true", help="Audit the output of npm run build")
    args = cli.parse_args()
    try:
        run(schema=args.schema, release=args.release, dist=args.dist)
    except ValueError as exc:
        cli.error(str(exc))
