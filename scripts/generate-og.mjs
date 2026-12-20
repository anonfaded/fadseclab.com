/**
 * Build-time OG image generator.
 *
 * For every blog post that does NOT specify a custom `ogImage` in its
 * frontmatter, this script renders a 1200×630 placeholder card (matching
 * the `BlogCardPlaceholder` React component used on the listing page) and
 * saves it as `dist/og/{slug}.png`.
 *
 * These generated images are then referenced by `og:image` and `twitter:image`
 * meta tags so every post has a unique, informative preview when shared.
 */

import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'fs';
import { resolve, dirname, extname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

// ── Read blog posts ──────────────────────────────────────────────────────────

const blogDir = resolve(rootDir, 'src/content/blog');
const posts = [];

if (existsSync(blogDir)) {
  // Dynamic import of gray-matter (ESM-compatible)
  const { default: matter } = await import('gray-matter');
  const files = readdirSync(blogDir).filter((f) => extname(f) === '.md');

  for (const file of files) {
    const raw = readFileSync(resolve(blogDir, file), 'utf-8');
    const { data } = matter(raw);
    // Only generate for published posts that lack a custom ogImage
    if (data.slug && !data.ogImage && !data.draft) {
      posts.push(data);
    }
  }
}

if (posts.length === 0) {
  console.log('  ℹ  No posts need OG images (all have custom ogImage or none found).');
  process.exit(0);
}

// ── Prepare output directory ─────────────────────────────────────────────────

const distDir = resolve(rootDir, 'dist');
const ogDir = resolve(distDir, 'og');
mkdirSync(ogDir, { recursive: true });

// ── Inline the flag image (avoids file‑path issues in headless rendering) ────

const flagPath = resolve(rootDir, 'src/assets/images/fadseclab_flag.png');
const flagBase64 = readFileSync(flagPath).toString('base64');
const flagDataUri = `data:image/png;base64,${flagBase64}`;

// ── Generate OG images ───────────────────────────────────────────────────────

console.log(`\n  Generating OG images for ${posts.length} post(s):\n`);

let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  console.log(`  → using system Google Chrome`);
} catch {
  browser = await chromium.launch({ headless: true });
  console.log(`  → using Playwright bundled Chromium`);
}

const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });

for (const post of posts) {
  const label =
    post.badgeTitle ||
    (post.title.split(/[:—–-]/)[0]?.trim() || post.title);
  const labelShort = label.length > 40 ? label.slice(0, 40) + '…' : label;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    width: 1200px; height: 630px; overflow: hidden;
    background: #0d0d14; position: relative;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  }
  .stripes {
    position: absolute; inset: 0; opacity: 0.07;
    background-image: repeating-linear-gradient(
      -45deg, transparent, transparent 4px,
      hsl(0 0% 60%) 4px, hsl(0 0% 60%) 6px
    );
  }
  .gradient {
    position: absolute; inset: 0;
    background: linear-gradient(
      to top,
      rgba(23, 23, 23, 0.30),
      rgba(23, 23, 23, 0.10),
      transparent
    );
  }
  .flag {
    position: absolute; bottom: 0; right: 0;
    height: 80%; width: auto;
    object-fit: contain;
    user-select: none; pointer-events: none;
  }
  .label-wrap {
    position: absolute; bottom: 28px; left: 28px; right: 28px; z-index: 10;
  }
  .label {
    display: inline-block;
    font-size: 18px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase;
    padding: 10px 20px; border-radius: 4px;
    color: #b2b2c4;
    background: rgba(13, 13, 20, 0.8);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
    max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
</style>
</head>
<body>
  <div class="stripes"></div>
  <div class="gradient"></div>
  <img class="flag" src="${flagDataUri}" alt="" />
  <div class="label-wrap"><span class="label">${labelShort}</span></div>
</body>
</html>`;

  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.screenshot({
    path: resolve(ogDir, `${post.slug}.png`),
    clip: { x: 0, y: 0, width: 1200, height: 630 },
  });

  console.log(`  ✓  /og/${post.slug}.png  (${labelShort})`);
}

await browser.close();
console.log(`\n  ✓  OG images generated in dist/og/\n`);
