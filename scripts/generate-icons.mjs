// Renders public/favicon.svg, the only source of the logo, into every PNG the
// app needs, plus the README banner. Uses an installed Edge or Chrome.
// Run: npm run icons

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');
const outDir = new URL('../public/icons/', import.meta.url);
mkdirSync(outDir, { recursive: true });

// iOS and Android cut their own corners, so those icons fill the whole square.
const square = svg.replace('rx="116"', '').replace(/<rect id="rim"[^>]*>/, '');
const maskable = square.replace(
  '<g id="glyph">',
  '<g id="glyph" transform="translate(256 256) scale(.84) translate(-256 -256)">',
);

// Installed apps only notice a new icon when its address changes: raise the
// version here and in vite.config.ts and index.html when the logo changes.
const VERSION = 'v3';
const targets = [
  [`icon-${VERSION}-32.png`, 32, svg],
  [`icon-${VERSION}-48.png`, 48, svg],
  [`icon-${VERSION}-96.png`, 96, svg],
  [`icon-${VERSION}-192.png`, 192, svg],
  [`icon-${VERSION}-256.png`, 256, svg],
  [`icon-${VERSION}-512.png`, 512, svg],
  [`icon-${VERSION}-maskable.png`, 512, maskable],
  [`icon-${VERSION}-apple.png`, 180, square],
];

async function launch() {
  for (const channel of ['msedge', 'chrome', undefined]) {
    try {
      return await chromium.launch({ channel });
    } catch {
      /* try the next one */
    }
  }
  throw new Error('No browser found. Run: npm run test:e2e:install');
}

const browser = await launch();
const page = await browser.newPage();
for (const [name, size, source] of targets) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${source}`,
  );
  writeFileSync(new URL(name, outDir), await page.screenshot({ omitBackground: true }));
  console.log(`generated ${name}`);
}
await browser.close();

const inner = svg.replace(/<svg[^>]*>|<\/svg>/g, '').trim();
writeFileSync(
  new URL('../docs/hero.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 280" role="img" aria-label="BackLogd">
  <rect width="960" height="280" rx="28" fill="#000"/>
  <g transform="translate(212 80) scale(.234375)">
  ${inner}
  </g>
  <text x="362" y="142" fill="#fff" font-family="-apple-system, Inter, Segoe UI, sans-serif" font-size="64" font-weight="700" letter-spacing="-2">BackLogd</text>
  <text x="365" y="182" fill="#a1a1a6" font-family="-apple-system, Inter, Segoe UI, sans-serif" font-size="21">Your shows and movies, on your device.</text>
</svg>
`,
);
console.log('generated docs/hero.svg');
