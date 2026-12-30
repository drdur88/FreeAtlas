"""Offline check of the 254 manual link reviews. Add --dist after npm run build."""
import argparse
import hashlib
import json
from collections import Counter
from datetime import date

from catalog import ROOT, read
from validate import check_dist, require, unique, url_key


# Fingerprint of the original {resource ID: URL} map, also available in public
# checkouts where the private reports/manual/scope.json file is omitted.
ORIGINALS_SHA256 = "0c1fee806e1400a5c0393e6b0517148658230a83c6c297f37a67381a492ac8a3"
STATUSES = {
    "readable": ("web_read", "web_read"),
    "restricted": ("response", "app_shell"),
    "uncertain": ("unconfirmed", "unconfirmed"),
}
FIELDS = {"original", "destination", "checkedAt", "mode", "outcome", "note", "source"}


def check_reviews(resources, audit, root=ROOT):
    unique((r["id"] for r in resources), "resource ID")
    cards = {r["id"]: r for r in resources}
    reviews = {k: a["manual"] for k, a in audit.items() if "manual" in a}
    require(len(reviews) == 254, f"Expected 254 manual reviews, found {len(reviews)}")
    for key, review in reviews.items():
        require(key in cards, f"{key}: no corresponding resource")
        require(isinstance(review, dict) and FIELDS <= review.keys()
                and all(isinstance(review[f], str) and review[f].strip() for f in FIELDS),
                f"{key}: incomplete manual review")
        require(review["mode"] in {"browser", "web"}, f"{key}: invalid review mode")
        require(review["outcome"] in STATUSES, f"{key}: invalid review outcome")
        try:
            for field in ("original", "destination", "source"):
                url_key(review[field])
            checked = date.fromisoformat(review["checkedAt"])
            require(checked.isoformat() == review["checkedAt"], "Expected YYYY-MM-DD")
        except ValueError as exc:
            raise ValueError(f"{key}: {exc}") from exc
        direct, status = STATUSES[review["outcome"]]
        require(cards[key]["directUrl"] == review["destination"], f"{key}: wrong destination")
        require(audit[key]["direct"] == direct, f"{key}: incorrect audit status")
        require(cards[key]["verification"]["link"]["status"] == status,
                f"{key}: incorrect resource status")

    originals = {k: r["original"] for k, r in reviews.items()}
    if (root / "reports/manual/scope.json").is_file():
        scope = read("reports/manual/scope", root)
        unique((r["id"] for r in scope), "original review ID")
        require(Counter(r["before"]["direct"] for r in scope) == {"unconfirmed": 201, "response": 53},
                "Original review groups changed")
        require(originals == {r["id"]: r["original"] for r in scope}, "Review scope mismatch")
    digest = hashlib.sha256(json.dumps(originals, sort_keys=True).encode()).hexdigest()
    require(digest == ORIGINALS_SHA256, "The original IDs or URLs of the 254 reviews have changed")
    return reviews


def check_build(resources, reviews, root=ROOT):
    # Validate hashes, the complete audit, index URLs and all detail records
    # with the same checks as the Pages job, then check projected card statuses.
    data = {name: read(name, root) for name in ("workflows", "categories", "collections")}
    check_dist({**data, "resources": resources}, read("publication", root), root)
    manifest = read("src/manifest", root)
    index = read(manifest["index"].removesuffix(".json"), root / "dist")
    for entry in index["entries"] + manifest["start"]:
        key = entry["id"]
        if key in reviews:
            review = reviews[key]
            require(entry["directUrl"] == review["destination"], f"{key}: stale built link")
            require(entry["status"] == STATUSES[review["outcome"]][1], f"{key}: stale built status")
    print(f"Built links OK: {len(reviews)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", action="store_true", help="Also validate the built Pages files")
    args = parser.parse_args()
    resources = read("resources")
    reviews = check_reviews(resources, read("audit"))
    print("Manual reviews OK:", len(reviews), dict(Counter(r["outcome"] for r in reviews.values())))
    if args.dist:
        check_build(resources, reviews)
