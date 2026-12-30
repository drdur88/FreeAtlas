"""Small, serial, HTTPS-only reader for the FreeAtlas editorial jobs."""

import http.client
import ipaddress
import re
import socket
import time
from dataclasses import dataclass
from email.utils import parsedate_to_datetime
from fnmatch import fnmatchcase
from urllib.parse import unquote, urljoin, urlsplit
from urllib.robotparser import RobotFileParser

BOT = "FreeAtlasBot"
TIMEOUT = 8
MAX_BYTES = 512 * 1024


class Blocked(ValueError):
    """Only fixed messages, never remote HTML, headers or URLs."""


def target(url, hosts):
    if len(url) > 2048 or re.search(r"[\\\x00-\x20\x7f]", url) or not url.isascii():
        raise Blocked("url")
    try:
        parsed = urlsplit(url)
    except ValueError:
        raise Blocked("url") from None
    host = parsed.hostname
    if (parsed.scheme != "https" or host not in hosts or parsed.netloc.lower() != host
            or not re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z]{2,}", host)
            or host.endswith((".internal", ".local", ".localhost", ".localdomain", ".onion"))):
        raise Blocked("host")
    path = parsed.path or "/"
    if ".." in unquote(path).split("/") or "\\" in unquote(path):
        raise Blocked("path")
    return host, path + ("?" + parsed.query if parsed.query else "")


class PublicHTTPS(http.client.HTTPSConnection):
    def connect(self):
        # Validate all answers and connect to the chosen socket address directly.
        # Preserve the original Host, SNI and certificate name. No proxy or second lookup.
        addresses = socket.getaddrinfo(self.host, 443, type=socket.SOCK_STREAM)
        if not addresses:
            raise Blocked("dns")
        for *_, address in addresses:
            ip = ipaddress.ip_address(address[0])
            if not ip.is_global or ip.is_multicast or ip.is_reserved or ip.is_loopback:
                raise Blocked("non-public")
        family, kind, proto, _, addr = sorted(addresses, key=lambda a: a[0] != socket.AF_INET)[0]
        with socket.socket(family, kind, proto) as raw:
            raw.settimeout(self.timeout)
            raw.connect(addr)
            self.sock = self._context.wrap_socket(raw, server_hostname=self.host)


@dataclass
class Reply:
    status: int
    headers: dict
    data: bytes = b""


def request(host, path, limit):
    conn = PublicHTTPS(host, timeout=TIMEOUT)
    try:
        conn.request("GET", path, headers={"User-Agent": BOT + "/1.0 (FreeAtlas catalog checks)",
                                            "Accept-Encoding": "identity", "Connection": "close"})
        with conn.getresponse() as res:
            data = res.read(limit + 1) if res.status == 200 else b""
            return Reply(res.status, {k.lower(): v for k, v in res.getheaders()}, data)
    finally:
        conn.close()


def retry_until(value):
    try:
        if value.isdigit() and len(value) <= 10:
            return time.time() + int(value)
        return parsedate_to_datetime(value).timestamp()
    except (ValueError, OverflowError, TypeError, OSError):
        return time.time() + 86400


class Robots:
    def __init__(self, content):
        self.rules = RobotFileParser()
        self.rules.parse(content.splitlines())
        self.delay = max(2, self.rules.crawl_delay(BOT) or 0)
        rate = self.rules.request_rate(BOT)
        if rate:
            self.delay = max(self.delay, rate.seconds / max(1, rate.requests))
        # Older robotparser versions treat * and $ literally and may ignore
        # repeated groups. Apply matching disallows conservatively as well.
        self.denied = []
        applies = False
        new_group = True
        for line in content.splitlines():
            field, _, value = line.split("#", 1)[0].partition(":")
            field, value = field.strip().lower(), value.strip()
            if field == "user-agent":
                applies = (applies and not new_group) or value == "*" or value.lower() in BOT.lower()
                new_group = False
            elif field and applies:
                new_group = True
                if field == "disallow" and value:
                    self.denied.append(unquote(value))
                if field == "crawl-delay" and re.fullmatch(r"\d+(?:\.\d+)?", value):
                    self.delay = max(self.delay, float(value))
            elif field:
                new_group = True

    def allows(self, path):
        # A question mark is a query delimiter here, not a wildcard.
        for rule in self.denied:
            glob = rule.replace("[", "[[]").replace("?", "[?]")
            glob = glob[:-1] if glob.endswith("$") else glob + "*"
            if fnmatchcase(unquote(path), glob):
                return False
        return self.rules.can_fetch(BOT, path)


class Client:
    def __init__(self, hosts, deferred):
        self.hosts, self.deferred = hosts, deferred
        self.rules, self.next_request = {}, {}

    def _read(self, host, path, limit):
        if self.deferred.get(host, 0) > time.time():
            raise Blocked("retry-after")
        wait = self.next_request.get(host, 0) - time.monotonic()
        if wait > 12:
            raise Blocked("crawl-delay")
        if wait > 0:
            time.sleep(wait)
        try:
            reply = request(host, path, limit)
        except (OSError, http.client.HTTPException, ValueError) as exc:
            raise Blocked(str(exc) if isinstance(exc, Blocked) else "network-or-tls") from None
        finally:
            delay = self.rules[host].delay if self.rules.get(host) else 2
            self.next_request[host] = time.monotonic() + delay
        if "retry-after" in reply.headers or reply.status == 429:
            until = retry_until(reply.headers.get("retry-after", ""))
            self.deferred[host] = max(until, time.time() + 60)
        return reply

    def _robots(self, host):
        if host not in self.rules:
            self.rules[host] = None
            res = self._read(host, "/robots.txt", MAX_BYTES)
            if res.status in (404, 410):
                self.rules[host] = Robots("")
            elif (res.status == 200 and len(res.data) <= MAX_BYTES
                  and res.headers.get("content-encoding", "identity") == "identity"
                  and res.headers.get("content-type", "").lower().startswith("text/plain")):
                self.rules[host] = Robots(res.data.decode("utf-8-sig"))
                self.next_request[host] = time.monotonic() + self.rules[host].delay
        if self.rules[host] is None:
            raise Blocked("robots-unavailable")
        return self.rules[host]

    def get(self, url, limit=MAX_BYTES):
        observation = {"http": None}
        try:
            for hop in range(4):
                host, path = target(url, self.hosts)
                if not self._robots(host).allows(path):
                    raise Blocked("robots")
                reply = self._read(host, path, limit)
                observation["http"] = reply.status
                if reply.status in (301, 302, 303, 307, 308):
                    location = reply.headers.get("location")
                    if not location or hop == 3:
                        raise Blocked("redirect")
                    url = urljoin(url, location)
                    if urlsplit(url).hostname != host:
                        observation["domainChange"] = True
                        new_host, _ = target(url, self.hosts)
                        observation["domainChange"] = new_host
                    continue
                if reply.status != 200:
                    raise Blocked("blocked" if reply.status in (401, 403, 429) else "http")
                if reply.headers.get("content-encoding", "identity") != "identity":
                    raise Blocked("encoding")
                if limit == MAX_BYTES and len(reply.data) > limit:
                    raise Blocked("too-large")
                return observation, reply.data[:limit]
        except Blocked as exc:
            observation["reason"] = str(exc)
        except (ValueError, OverflowError):
            observation["reason"] = "invalid-response"
        return observation, b""
