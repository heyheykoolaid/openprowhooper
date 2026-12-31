# Updating What's New

Add a record to the top of `updates.json` for each announcement or release note.
Use the publication date, a unique permanent ID, and either `News` or `Changelog`.
Put entries for the same date in the order you want pilots to see them.
The game displays one line as a paragraph and multiple lines as bullets.

```json
{
  "id": "example-map-update",
  "date": "2026-12-31",
  "type": "Changelog",
  "category": "Maps",
  "title": "Example map update",
  "lines": ["Describe what changed and where pilots can try it."]
}
```

For a temporary announcement, put plain text in `news.txt`. It stays pinned
above the dated posts until the file is cleared. Archive lasting news in
`updates.json` before clearing the notice.

Build with `python build.py`. Both builds include the feed, including any
future-dated entries. Add posts only when they are ready for that build.
The site updates on deployment. Standalone pilots need the new build.

Opening What's New marks the included posts read in this browser. Keep an
ID when correcting a typo. Give a new post a new ID to light the indicator.
