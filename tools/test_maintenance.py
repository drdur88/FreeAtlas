"""Network-free tests, including the actual editorial configuration."""

import io
import json
import socket
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import maintenance as jobs
import maintenance_http as net


HOST = "pypi.org"
URL = "https://pypi.org/project/test/"
NO_ROBOTS = net.Reply(404, {})
OK = net.Reply(200, {}, b"example body")


@patch("maintenance_http.time.sleep")
@patch("maintenance_http.request")
class HttpTests(unittest.TestCase):
    def setUp(self):
        self.client = net.Client({HOST, "github.com"}, {})

    def test_denied_before_any_connection(self, request, sleep):
        for url in ["file:///tmp/x", "http://pypi.org", "https://user:pass@pypi.org",
                    "https://localhost", "https://127.0.0.1", "https://pypi.org:443",
                    "https://pypi.org.example.org", "https://pypi.org/%2E%2E/private",
                    "https://pypi.org\\@github.com", "https://pypi.org/\n"]:
            self.assertIn("reason", self.client.get(url)[0], url)
        request.assert_not_called()

    def test_mixed_dns_is_refused(self, request, sleep):
        def addr(ip):
            return (socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, 443))
        for ip in ["127.0.0.1", "10.1.1.1", "169.254.169.254", "::1", "fc00::1", "ff00::1"]:
            with patch("socket.getaddrinfo", return_value=[addr("1.1.1.1"), addr(ip)]), \
                    patch("socket.socket") as connection:
                with self.assertRaises(net.Blocked):
                    net.PublicHTTPS(HOST).connect()
                connection.assert_not_called()

    def test_tls_uses_original_name_and_single_checked_ip(self, request, sleep):
        destination = ("1.1.1.1", 443)
        resolved = [(socket.AF_INET, socket.SOCK_STREAM, 6, "", destination)]
        conn = net.PublicHTTPS(HOST)
        with patch("socket.getaddrinfo", return_value=resolved) as lookup, \
                patch("socket.socket") as connection, patch.object(conn._context, "wrap_socket") as tls:
            conn.connect()
            raw = connection.return_value.__enter__.return_value
            raw.connect.assert_called_once_with(destination)
            tls.assert_called_once_with(raw, server_hostname=HOST)
            lookup.assert_called_once()

    def test_redirect_denied_before_second_request(self, request, sleep):
        request.side_effect = [NO_ROBOTS, net.Reply(301, {"location": "https://unknown.example/"})]
        result, _ = self.client.get(URL)
        self.assertEqual(result, {"http": 301, "domainChange": True, "reason": "host"})
        self.assertEqual(request.call_count, 2)

    def test_redirect_checks_new_robots(self, request, sleep):
        request.side_effect = [NO_ROBOTS, net.Reply(302, {"location": "https://github.com/x"}),
                               net.Reply(503, {})]
        result, _ = self.client.get(URL)
        self.assertEqual(result["reason"], "robots-unavailable")
        self.assertEqual(result["domainChange"], "github.com")
        self.assertEqual(request.call_args.args[:2], ("github.com", "/robots.txt"))

    def test_robot_pattern_and_spacing(self, request, sleep):
        rules = b"User-agent: *\nDisallow: /project/*/download$\nCrawl-delay: 5\n"
        request.side_effect = [net.Reply(200, {"content-type": "text/plain"}, rules), OK]
        self.assertEqual(self.client.get(URL + "download")[0]["reason"], "robots")
        self.assertEqual(self.client.get(URL)[1], OK.data)
        self.assertGreater(sleep.call_args.args[0], 4)
        self.assertEqual(request.call_count, 2)

    def test_retry_after_survives_run(self, request, sleep):
        request.side_effect = [NO_ROBOTS, net.Reply(429, {"retry-after": "120"})]
        self.assertEqual(self.client.get(URL)[0]["http"], 429)
        self.assertGreater(self.client.deferred[HOST], time.time() + 115)
        other = net.Client({HOST}, self.client.deferred)
        self.assertEqual(other.get(URL)[0]["reason"], "retry-after")
        self.assertEqual(request.call_count, 2)

    def test_size_timeout(self, request, sleep):
        request.side_effect = [NO_ROBOTS, net.Reply(200, {}, b"x" * (net.MAX_BYTES + 1)), TimeoutError]
        self.assertEqual(self.client.get(URL)[0]["reason"], "too-large")
        self.assertEqual(self.client.get(URL)[0]["reason"], "network-or-tls")


class ReportTests(unittest.TestCase):
    def test_batch_deduplication_rotation_and_alert(self):
        client = Mock(hosts={HOST})
        client.get.return_value = ({"http": 404, "reason": "http"}, b"")
        data = [{"id": "test", "directUrl": URL, "sources": [URL, URL + "docs", "https://unlisted.org"]}]
        state = {}
        first = jobs.check_links(data, client, state, 1)
        self.assertEqual(first["eligible"], 2)
        self.assertEqual(len(first["checks"][0]["refs"]), 2)
        self.assertEqual(len(first["skippedRefs"]), 1)
        second = jobs.check_links(data, client, state, 1)
        self.assertEqual(second["checks"][0]["refs"][0]["field"], "sources[1]")
        self.assertFalse(second["checks"][0]["review"])
        third = jobs.check_links(data, client, state, 1)
        self.assertTrue(third["checks"][0]["review"])
        self.assertNotIn(URL, json.dumps(state))

    def test_diff_ignores_scripts_and_keeps_good_snapshot_on_error(self):
        client = Mock()
        state = {}

        def check(body):
            client.get.return_value = ({"http": 200}, body)
            return jobs.check_terms({"sample": URL}, client, state)["checks"][0]

        self.assertEqual(check(b"<p>FREE 5 GB</p>")["result"], "baseline")
        self.assertEqual(check(b" Free  5 GB <script>free 1 GB</script>")["result"], "unchanged")
        self.assertEqual(check(b"<div>Loading</div>")["reason"], "browser-check")
        self.assertEqual(check(b"Free 1 GB")["figures"], {"added": ["1 gb"], "removed": ["5 gb"]})

    def test_feeds_block_duplicates_and_untrusted_hosts(self):
        client = Mock()
        rss = (b"<rss><channel><item><title>X</title><link>https://pypi.org/project/test</link></item>"
               b"<item><title>Y</title><link>https://other.example/</link></item></channel></rss>")
        client.get.side_effect = [
            ({}, rss),
            ({}, b'{"items":[{"name":"Sample", "html_url":"https://github.com/x/y"}]}'),
            ({}, b'{"result":{"results":[{"name":"foo","title":"Open data"}]}}'),
        ]
        known = [{"name": "Existing", "directUrl": URL}]
        feeds = jobs.load(jobs.SOURCES)["feeds"]
        report = jobs.discover(feeds, known, client)
        self.assertEqual(sum(r["duplicates"] for r in report["checks"]), 1)
        self.assertEqual(sum(r["invalid"] for r in report["checks"]), 1)
        self.assertEqual({r["name"] for r in report["suggestions"]}, {"Sample", "Open data"})
        self.assertEqual(client.get.call_count, 3)
        with self.assertRaises(ValueError):
            list(jobs.feed_items("pypi", b'<!DOCTYPE x [<!ENTITY a "b">]><rss/>'))

    def test_review_and_expiry(self):
        data = jobs.load(jobs.ROOT / "resources.json")
        queue = jobs.review(data, {})["queue"]
        self.assertEqual(len(queue), len(data))
        self.assertTrue(queue[0]["alert"])
        state = {"lastSuccess": {"links": "2020-01-01T00:00:00+00:00", "review": jobs.now()}}
        flags = jobs.status(state)
        self.assertTrue(flags["links"]["stale"])
        self.assertFalse(flags["review"]["stale"])
        self.assertTrue(flags["terms"]["stale"])

    @patch("maintenance_http.request")
    def test_cli_and_configuration_without_network(self, request):
        with tempfile.TemporaryDirectory() as tmp, patch.object(jobs, "REPORTS", Path(tmp)), \
                patch("sys.stdout", new=io.StringIO()):
            for job in ("links", "terms", "discover", "review", "status"):
                with patch.object(sys, "argv", ["maintenance.py", job]):
                    jobs.main()
            status = jobs.load(Path(tmp) / "status.json")
            self.assertFalse(status["review"]["stale"])
            self.assertTrue(status["links"]["stale"])
            self.assertFalse((Path(tmp) / "links.json").exists())
        request.assert_not_called()

    @patch("maintenance_http.request")
    def test_mocked_jobs_keep_history(self, request):
        def fake_get(_, url, *args):
            feeds = jobs.load(jobs.SOURCES)["feeds"]
            payload = {feeds["pypi"]: b"<rss><channel/></rss>", feeds["github"]: b'{"items":[]}',
                       feeds["ckan"]: b'{"result":{"results":[]}}'}
            return {"http": 200}, payload.get(url, b"<p>Free up to 2 GB</p>")

        with tempfile.TemporaryDirectory() as tmp, patch.object(jobs, "REPORTS", Path(tmp)), \
                patch.object(net.Client, "get", fake_get), patch("sys.stdout", new=io.StringIO()):
            for job in ("links", "terms", "discover", "terms", "review"):
                with patch.object(sys, "argv", ["maintenance.py", job, "--live", "--limit", "3"]):
                    jobs.main()
            self.assertEqual(len(jobs.load(Path(tmp) / "links.json")["checks"]), 3)
            self.assertTrue(all(r["result"] == "unchanged" for r in jobs.load(Path(tmp) / "terms.json")["checks"]))
            self.assertTrue(all(not r["stale"] for r in jobs.load(Path(tmp) / "status.json").values()))
        request.assert_not_called()


if __name__ == "__main__":
    unittest.main()
