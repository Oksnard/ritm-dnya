import unittest
from unittest.mock import Mock
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from news import NewsFeed, extract_articles, SOURCES


class NewsTests(unittest.TestCase):
    def test_parser(self):
        item = ("<item><title><![CDATA[Наука &amp; опыт]]></title><link>{}</link>"
                "<category>Наука и техника</category><pubDate>Tue, 08 Dec 2026 12:00:00 +0300</pubDate></item>")
        links = ["https://lenta.ru/news/one/", "https://lenta.ru/news/one/", "https://other.invalid/", "http://lenta.ru/n/"]
        xml = ("<rss><channel>" + "".join(item.format(link) for link in links) + "</channel></rss>").encode()
        parsed = extract_articles(xml, "Лента.ру")
        self.assertEqual(len(parsed), 1)
        self.assertEqual(parsed[0]["title"], "Наука & опыт")
        self.assertEqual(parsed[0]["date"], "2026-12-08T09:00:00+00:00")

    def test_snapshot_without_network(self):
        fetch = Mock(side_effect=AssertionError)
        feed = NewsFeed(offline=True, fetch=fetch)
        result = feed.load()
        self.assertEqual(len(result["articles"]), 20)
        self.assertEqual(len(set(a["topic"] for a in result["articles"])), 5)
        self.assertTrue(all(s["status"] == "archive" for s in result["sources"]))
        fetch.assert_not_called()

    def test_partial_outage_and_last_good_cache(self):
        feed = NewsFeed()
        def fake(source):
            return [a for a in feed.snapshot["articles"] if a["source"] == source]
        feed.fetch = Mock(side_effect=fake)
        first = feed.load()
        self.assertTrue(all(s["status"] == "live" for s in first["sources"]))
        self.assertIs(feed.load(), first)
        self.assertEqual(feed.fetch.call_count, len(SOURCES))
        feed.until = 0
        def partial(source):
            if source == "N + 1":
                raise TimeoutError()
            return fake(source)
        feed.fetch = partial
        self.assertEqual([s["status"] for s in feed.load()["sources"]], ["cached", "live"])
        del feed.latest["N + 1"]
        feed.until = 0
        self.assertEqual([s["status"] for s in feed.load()["sources"]], ["archive", "live"])

    def test_empty_feed_uses_labeled_archive(self):
        result = NewsFeed(fetch=lambda source: []).load()
        self.assertTrue(all(s["status"] == "archive" for s in result["sources"]))
        self.assertTrue(result["articles"])


if __name__ == "__main__":
    unittest.main()
