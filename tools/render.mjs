// Render Design-canvas artboards (.dc.html) to PNG images for Buffer.
// Usage: node tools/render.mjs <artboard-dir> <out-dir> [blob-map.json]
// blob-map.json maps "/_blob/<id>" to a local image path (e.g. assets/is-icon.png).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [srcDir, outDir, mapFile] = process.argv.slice(2);
if (!srcDir || !outDir) {
  console.error('Usage: node tools/render.mjs <artboard-dir> <out-dir> [blob-map.json]');
  process.exit(1);
}
const blobMap = mapFile ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : {};
fs.mkdirSync(outDir, { recursive: true });

const font = (family, file, weight, style = 'normal') =>
  `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url('${pathToFileURL(path.join(here, 'fonts', file)).href}') format('woff2');}`;
const fontCss = [
  font('Outfit', 'outfit-latin-500-normal.woff2', 500),
  font('Outfit', 'outfit-latin-600-normal.woff2', 600),
  font('Outfit', 'outfit-latin-700-normal.woff2', 700),
  font('Outfit', 'outfit-latin-800-normal.woff2', 800),
  font('Public Sans', 'public-sans-latin-400-normal.woff2', 400),
  font('Public Sans', 'public-sans-latin-400-italic.woff2', 400, 'italic'),
  font('Public Sans', 'public-sans-latin-600-normal.woff2', 600),
  font('Public Sans', 'public-sans-latin-700-normal.woff2', 700),
].join('\n');

function toStandalone(src) {
  const m = src.match(/<x-dc>([\s\S]*?)<\/x-dc>/);
  if (!m) throw new Error('no <x-dc> block');
  let body = m[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  for (const [blob, file] of Object.entries(blobMap)) {
    body = body.split(blob).join(pathToFileURL(path.resolve(file)).href);
  }
  const props = src.match(/data-props='([^']*)'/);
  let w = 1080, h = 1350;
  if (props) {
    try { const p = JSON.parse(props[1]); w = p.$preview?.width ?? w; h = p.$preview?.height ?? h; } catch {}
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${fontCss}\nbody{margin:0}</style></head><body>${body}</body></html>`;
  return { html, w, h };
}

const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.dc.html')).sort();
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const f of files) {
  const { html, w, h } = toStandalone(fs.readFileSync(path.join(srcDir, f), 'utf8'));
  const tmp = path.join(outDir, `.${f}.html`);
  fs.writeFileSync(tmp, html);
  await page.setViewportSize({ width: w, height: h });
  await page.goto(pathToFileURL(path.resolve(tmp)).href);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const out = path.join(outDir, f.replace(/\.dc\.html$/, '.png'));
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: w, height: h } });
  // Flag content taller than the frame (clipped text).
  const overflow = await page.evaluate(() => {
    const root = document.body.firstElementChild;
    return root ? root.scrollHeight - root.clientHeight : 0;
  });
  fs.unlinkSync(tmp);
  console.log(`${out}${overflow > 1 ? `  WARNING: content overflows by ${overflow}px` : ''}`);
}
await browser.close();
