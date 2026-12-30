"""Offline tests for editorial and release commands. Never change the working catalog."""
import contextlib
import hashlib
import io
import shutil
import tempfile
import unittest
from copy import deepcopy
from datetime import date, timedelta
from pathlib import Path

import catalog
import validate


class CatalogTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def test_roundtrip_and_public_checkout(self):
        for name in ("schema", "categories", "collections", "workflows", "resources", "extras", "audit"):
            shutil.copyfile(catalog.ROOT / f"{name}.json", self.root / f"{name}.json")
        categories = catalog.read("categories")
        stale = deepcopy(categories)
        stale["categories"][0]["subcategories"][0]["count"] = 0
        catalog.write_json(self.root / "categories.json", stale)
        catalog.write_json(self.root / "publication.json", {})
        with contextlib.redirect_stdout(io.StringIO()):
            catalog.regenerate(self.root)
            self.assertEqual(categories, catalog.read("categories", self.root))
            csv = self.root / "resources.csv"
            self.assertEqual(csv.read_text("utf-8"), (catalog.ROOT / "resources.csv").read_text("utf-8"))
            validate.run(root=self.root)
            with self.assertRaisesRegex(ValueError, "publication date"):
                validate.run(root=self.root, release=True)
            catalog.publish_date("2020-01-01", self.root)
            validate.run(root=self.root, release=True)
            self.assertEqual({"2020-01-01"}, set(catalog.read("publication", self.root).values()))
            csv.write_bytes(csv.read_bytes().replace(b"example1", b"wrong"))
            with self.assertRaisesRegex(ValueError, "CSV mismatch"):
                validate.run(root=self.root)

    def test_existing_dates_survive(self):
        catalog.write_json(self.root / "resources.json", [{"id": "a"}, {"id": "new"}])
        catalog.write_json(self.root / "publication.json", {"a": "2020-01-01", "old": "2020-01-01"})
        with contextlib.redirect_stdout(io.StringIO()):
            catalog.publish_date("2020-02-01", self.root)
            catalog.publish_date("2020-03-01", self.root)
        self.assertEqual(catalog.read("publication", self.root),
                         {"a": "2020-01-01", "old": "2020-01-01", "new": "2020-02-01"})

    def test_invalid_dates_and_duplicate_keys(self):
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        for value in (tomorrow, "2024-02-30", "20200101", None, 123):
            with self.subTest(value=value), self.assertRaises(ValueError):
                catalog.check_publication({"a": value}, {"a"})
        (self.root / "test.json").write_text('{"a": 42, "a": 24}', encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Duplicate JSON"):
            catalog.read("test", self.root)

    def test_csv_formulas(self):
        self.assertEqual(catalog.csv_cell('  =1+1'), "'  =1+1")
        self.assertEqual(catalog.csv_cell(None), "")
        self.assertEqual(catalog.csv_cell(False), "false")

    def test_invalid_urls(self):
        for url in ("http://example.org", "file:///etc", "https://@example.org",
                    "https://name:secret@example.org", "https://example.org/ a",
                    "https://example.org:invalid", "https://example.org\\@example.net"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                validate.url_key(url)

    def test_duplicates(self):
        first = "https://www.example.org/page?type=dataset"
        same = "https://example.org:443/page/?utm_source=abc&type=dataset#anchor"
        other = "https://example.org/page?type=tools"
        self.assertEqual(validate.url_key(first), validate.url_key(same))
        self.assertNotEqual(validate.url_key(first), validate.url_key(other))
        rows = [dict(id=i, directUrl=u, homepage=u, sources=[u]) for i, u in
                [("a", first), ("b", other)]]
        validate.check_urls(rows, {"a": same})
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            validate.check_urls(rows, {"b": same})
        self.assertEqual(validate.product("Free   Atlas"), validate.product(" free atlas "))

    def test_login_unknown_and_workflow_references(self):
        collection = {"id": "public", "title": "Uden login", "resourceIds": ["a"]}
        validate.check_collections([collection], {"a": {"login": False}})
        with self.assertRaisesRegex(ValueError, "login"):
            validate.check_collections([collection], {"a": {"login": None}})
        guide = {"id": "test", "title": "guide", "steps": [
            {"step": 1, "resourceId": "a"}, {"step": 2, "resourceId": "b"}]}
        with self.assertRaisesRegex(ValueError, "guide"):
            validate.check_workflows([guide], {"a"})
        guide["steps"][1]["step"] = 3
        with self.assertRaisesRegex(ValueError, "guide"):
            validate.check_workflows([guide], {"a", "b"})

    def test_dist_allowlist_and_integrity(self):
        dist = self.root / "dist"
        for folder in [dist / "assets", dist / "data", self.root / "src"]:
            folder.mkdir(parents=True)
        for name in ("index.html", "assets/site.js", "assets/site.css"):
            (dist / name).write_text("sample", encoding="utf-8")
        card = {"id": "a", "commercial": None, "directUrl": "https://example.org", "sources": ["https://example.org"]}
        data = {"categories": {"categories": []}, "workflows": [], "collections": [], "resources": [card]}
        for fname in ("extras", "audit"):
            catalog.write_json(self.root / f"{fname}.json", {})
        catalog.write_json(self.root / "professions.json", [])
        index = {"professions": [], "categories": [], "guides": [], "collections": [], "published": {}, "extras": {}, "audit": {},
                 "entries": [{**card, "source": card["sources"][0]}]}

        def emit(key, doc):
            file = dist / "data" / "tmp.json"
            catalog.write_json(file, doc)
            suffix = hashlib.sha256(file.read_bytes()).hexdigest()[:16]
            name = f"data/{key}-{suffix}.json"
            file.replace(dist / name)
            return name

        part = emit("details", [card])
        catalog.write_json(self.root / "src/manifest.json",
                           {"index": emit("index", index), "parts": [part]})
        with contextlib.redirect_stdout(io.StringIO()):
            validate.check_dist(data, {}, self.root)
        with self.assertRaisesRegex(ValueError, "Stale catalog"):
            validate.check_dist(data, {"a": "2020-02-01"}, self.root)
        leak = dist / "data/candidates.json"
        catalog.write_json(leak, [])
        with self.assertRaisesRegex(ValueError, "Unexpected dist file"):
            validate.check_dist(data, {}, self.root)
        leak.unlink()
        catalog.write_json(dist / part, [])
        with self.assertRaisesRegex(ValueError, "Invalid content hash"):
            validate.check_dist(data, {}, self.root)


if __name__ == "__main__":
    unittest.main()
