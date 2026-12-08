"""Fetch public RSS metadata. Profiles and reactions never enter this module."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html import unescape
from http.client import HTTPException
import json
from pathlib import Path
from shutil import which
import subprocess
from threading import Lock
from time import monotonic
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
SOURCES = {
    "N + 1": ("https://nplus1.ru/rss", "nplus1.ru"),
    "Лента.ру": ("https://lenta.ru/rss/news", "lenta.ru"),
}
TOPICS = {
    "Наука и техника": "tech", "Спорт": "sport", "Культура": "culture",
    "Путешествия": "travel",
}
TTL = 600
RETRY = 60


def extract_articles(xml, source):
    articles = []
    seen = set()
    for item in ET.fromstring(xml).findall("./channel/item"):
        title = " ".join(unescape(item.findtext("title", "")).split())
        link = item.findtext("link", "").strip()
        address = urlsplit(link)
        topic = "science" if source == "N + 1" else TOPICS.get(item.findtext("category"))
        if not title or not topic or link in seen:
            continue
        if address.scheme != "https" or address.hostname != SOURCES[source][1]:
            continue
        try:
            published = parsedate_to_datetime(item.findtext("pubDate", ""))
            stamp = published.astimezone(timezone.utc).isoformat()
        except (ValueError, TypeError, OverflowError):
            continue
        seen.add(link)
        articles.append(dict(title=title, url=link, topic=topic, source=source, date=stamp))
    return sorted(articles, key=lambda a: a["date"], reverse=True)


def fetch_source(source):
    url = SOURCES[source][0]
    curl = which("curl")
    if curl:
        # A total transfer deadline also bounds slow or stalled RSS streams.
        result = subprocess.run(
            [curl, "-q", "--fail", "--silent", "--show-error", "--location",
             "--proto", "=https", "--proto-redir", "=https", "--max-time", "8",
             "--max-filesize", "2000000", url],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=10, check=True,
        )
        xml = result.stdout
    else:
        request = Request(url, headers={"User-Agent": "RitmDnya/1.0 RSS reader"})
        with urlopen(request, timeout=6) as response:
            xml = response.read(2_000_001)
    if len(xml) > 2_000_000:
        raise ValueError("Feed too large")
    return extract_articles(xml, source)


class NewsFeed:
    def __init__(self, *, offline=False, fetch=fetch_source, snapshot=None):
        self.offline = offline
        self.fetch = fetch
        self.snapshot = snapshot or json.loads((ROOT / "data/archive.json").read_text("utf-8"))
        self.latest = {}
        self.cached = None
        self.until = 0
        self.lock = Lock()

    def load(self):
        with self.lock:
            if self.cached and monotonic() < self.until:
                return self.cached
            stamp = datetime.now(timezone.utc).isoformat()
            articles, sources = [], []
            with ThreadPoolExecutor(max_workers=len(SOURCES)) as pool:
                tasks = {} if self.offline else {s: pool.submit(self.fetch, s) for s in SOURCES}
                for source in SOURCES:
                    try:
                        if self.offline:
                            raise ValueError("Archive mode")
                        records = tasks[source].result()
                        if not records:
                            raise ValueError("No matching RSS items")
                        status, as_of = "live", stamp
                        self.latest[source] = (records, stamp)
                    except (OSError, ValueError, ET.ParseError, EOFError, HTTPException, subprocess.SubprocessError):
                        if source in self.latest:
                            records, as_of = self.latest[source]
                            status = "cached"
                        else:
                            records = [a for a in self.snapshot["articles"] if a["source"] == source]
                            status, as_of = "archive", self.snapshot["asOf"]
                    sources.append(dict(name=source, status=status, asOf=as_of))
                    articles.extend(records)
            self.cached = dict(articles=articles, sources=sources, offline=self.offline)
            self.until = monotonic() + (TTL if all(s["status"] == "live" for s in sources) else RETRY)
            return self.cached
