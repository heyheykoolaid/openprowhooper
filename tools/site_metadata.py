"""Static metadata for the public simulator. Keep builds independent of network access."""

import json
from shutil import copyfile

HOME = "https://openprowhooper.com/"
NAME = "Open Pro Whooper"
TITLE = NAME + " – Free Tiny Whoop FPV Simulator"
DESCRIPTION = (
    "Fly a Tiny Whoop FPV drone for free in your browser. Practice freestyle tricks, "
    "build your own quad in the Garage and chase high scores on community leaderboards."
)
IMAGE = "opw-share.png"
ALT = "Open Pro Whooper, a free Tiny Whoop FPV simulator. Clappy overlooking Clappy Park."


def publish(root, out):
    """Return the hosted head fragment and write its companion public files."""
    copyfile(root / "assets" / IMAGE, out / IMAGE)
    (out / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nSitemap: {HOME}sitemap.xml\n", encoding="utf-8"
    )
    # Only the canonical game is a landing page. Exclude tools, aliases and offline copies.
    (out / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f'  <url><loc>{HOME}</loc></url>\n</urlset>\n', encoding="utf-8"
    )
    game = {
        "@context": "https://schema.org",
        "@type": "VideoGame",
        "name": NAME,
        "alternateName": "OPW",
        "description": DESCRIPTION,
        "url": HOME,
        "image": HOME + IMAGE,
        "inLanguage": "en",
        "gamePlatform": "Web browser",
        "applicationCategory": "GameApplication",
        "genre": "FPV drone simulator",
        "isAccessibleForFree": True,
    }
    return f"""<title>{TITLE}</title>
<meta name="description" content="{DESCRIPTION}">
<link rel="canonical" href="{HOME}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{NAME}">
<meta property="og:url" content="{HOME}">
<meta property="og:title" content="{TITLE}">
<meta property="og:description" content="{DESCRIPTION}">
<meta property="og:image" content="{HOME}{IMAGE}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{ALT}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{TITLE}">
<meta name="twitter:description" content="{DESCRIPTION}">
<meta name="twitter:image" content="{HOME}{IMAGE}">
<meta name="twitter:image:alt" content="{ALT}">
<script type="application/ld+json">{json.dumps(game)}</script>"""
