# informedsurgery-social

Public image host for Informed Surgery social posts. Buffer pulls post images from here by URL.

- `weeks/<Monday date>/` - rendered 1080x1350 PNGs, one per artboard (carousel slides are numbered, e.g. `Hip-1.png` ... `Hip-5.png`).
- `assets/` - logo files from the media kit.
- `tools/render.mjs` - renders Design canvas artboards (`.dc.html`) to PNG with Playwright.
  `node tools/render.mjs <artboard-dir> <out-dir> tools/blob-map.json`
  Add each new canvas's logo `/_blob/<id>` URLs to `tools/blob-map.json`.

Image URL pattern:
`https://raw.githubusercontent.com/briangmelin-jpg/informedsurgery-social/main/weeks/<date>/<file>.png`
