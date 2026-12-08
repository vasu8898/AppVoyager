// Accessibility audit (axe-core, WCAG 2.2 A/AA rules) of the main pages of a running build.
//   E2E_BASE_URL=http://localhost:3000 node tests/e2e/a11y.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const PAGES = (
  process.env.A11Y_PAGES ??
  '/,/discover?q=split+expenses,/categories,/collections,/about,/saved,/login'
).split(',');
const WIDTHS = [1280, 390];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
});
let failures = 0;
try {
  // Add the first app and collection found on the homepage so detail pages are covered too.
  const probe = await browser.newPage();
  await probe.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const extra = await probe.$$eval(
    'a[href^="/apps/"], a[href^="/collections/"], a[href^="/categories/"]',
    (as) =>
      [...new Set(as.map((a) => a.getAttribute('href')))].filter(
        (h) => h && h.split('/').length === 3,
      ),
  );
  await probe.close();
  const pages = [
    ...PAGES,
    ...['/apps/', '/collections/', '/categories/']
      .map((p) => extra.find((h) => h.startsWith(p)))
      .filter(Boolean),
  ];

  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    for (const path of pages) {
      const page = await ctx.newPage();
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
      await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(async () =>
        axe.run(document, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          },
        }),
      );
      const serious = result.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      const label = `${path} @${width}px`;
      if (serious.length) {
        failures += serious.length;
        console.log(`✗ ${label}`);
        for (const v of serious)
          console.log(
            `   ${v.impact}: ${v.id} (${v.nodes.length}) ${v.help}\n     e.g. ${v.nodes[0]?.target.join(' ')}`,
          );
      } else {
        console.log(
          `✓ ${label}${result.violations.length ? ` (${result.violations.length} minor)` : ''}`,
        );
      }
      await page.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
if (failures) {
  console.log(`\n${failures} serious accessibility issue(s).`);
  process.exit(1);
}
console.log('\nNo serious or critical accessibility issues.');
