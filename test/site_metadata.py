"""Run after build.py. Check the public files without executing client JavaScript."""
import json
import struct
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree

dist = Path(__file__).resolve().parents[1] / "dist"
home = "https://openprowhooper.com/"


class Head(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.tags = {}
        self.source = (dist / page).read_text(encoding="utf-8").split("</head>", 1)[0]
        self.feed(self.source)

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag == "meta" and "content" in attr:
            key = attr.get("property") or attr.get("name")
            assert key not in self.tags, key
            self.tags[key] = attr["content"]
        if tag == "link" and attr.get("rel") == "canonical":
            assert "canonical" not in self.tags
            self.tags["canonical"] = attr["href"]


page = Head("index.html")
tags = page.tags
assert "noindex" not in tags.get("robots", "")
assert page.source.count("<title>") == 1
title = page.source.split("<title>")[1].split("</title>")[0]
game = json.loads(page.source.split('<script type="application/ld+json">')[1].split("</script>")[0])
assert "racegow" not in json.dumps([tags, title, game]).lower()
assert game["@type"] == "VideoGame" and game["isAccessibleForFree"]
assert home == game["url"] == tags["canonical"] == tags["og:url"]
assert "Tiny Whoop FPV Simulator" in title
assert title == tags["og:title"] == tags["twitter:title"]
assert game["description"] == tags["description"] == tags["og:description"] == tags["twitter:description"]
assert tags["twitter:card"] == "summary_large_image"
assert home + "opw-share.png" == game["image"] == tags["og:image"] == tags["twitter:image"]
assert tags["og:image:alt"] == tags["twitter:image:alt"]
png = (dist / "opw-share.png").read_bytes()
assert png.startswith(bytes.fromhex("89504e470d0a1a0a"))
assert struct.unpack(">II", png[16:24]) == (1200, 630)
assert Head("standalone.html").tags["robots"] == "noindex"
assert "Sitemap: " + home + "sitemap.xml" in (dist / "robots.txt").read_text()
xml = ElementTree.parse(dist / "sitemap.xml")
assert [n.text for n in xml.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")] == [home]
print("Hosted metadata, sharing, offline copy and crawl files passed.")
