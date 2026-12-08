// End-to-end smoke test of the real production build, driven through a browser.
//
// Prerequisites (see README "End-to-end smoke test"):
//   1. A local database with migrations applied (E2E_DATABASE_URL).
//   2. The app built and started with:
//        NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=test
//        DATABASE_URL=$E2E_DATABASE_URL  (npm run build && npm start)
//   3. Chrome/Chromium: CHROME_PATH (defaults to /usr/bin/google-chrome).
//
//   E2E_DATABASE_URL=... node tests/e2e/smoke.mjs [--screenshots dir]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import postgres from 'postgres';
import { chromium } from 'playwright-core';
import { b64url, issueSession, startFakeAuth } from './fake-supabase-auth.mjs';

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const dbUrl = process.env.E2E_DATABASE_URL;
if (!dbUrl || !/@(localhost|127\.0\.0\.1)/.test(dbUrl))
  throw new Error('Set E2E_DATABASE_URL to a local database');
const shotsDir = process.argv.includes('--screenshots')
  ? process.argv[process.argv.indexOf('--screenshots') + 1]
  : null;
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

const sql = postgres(dbUrl, { max: 1, onnotice: () => {} });
const auth = await startFakeAuth();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
});
const step = (name) => console.log(`✓ ${name}`);
const axeSource = readFileSync(
  createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  'utf8',
);

async function axeSerious(page) {
  await page.addScriptTag({ content: axeSource });
  const result = await page.evaluate(() =>
    axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    }),
  );
  return result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.help} (${v.nodes[0]?.target.join(' ')})`);
}
const errors = [];

async function contextFor(user) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  if (user) {
    const session = issueSession(user);
    await ctx.addCookies([
      {
        name: 'sb-127-auth-token',
        value: `base64-${b64url(session)}`,
        url: BASE,
        httpOnly: false,
        sameSite: 'Lax',
      },
    ]);
  }
  return ctx;
}

async function open(ctx, path, name) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  page.on(
    'console',
    (m) =>
      m.type() === 'error' &&
      !/Failed to load resource/.test(m.text()) &&
      errors.push(`${path}: ${m.text()}`),
  );
  // 'networkidle' is unreliable with Next.js link prefetching; wait for load, then settle.
  const res = await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  if (shotsDir && name) await page.screenshot({ path: `${shotsDir}/${name}.png`, fullPage: true });
  return { page, status: res?.status() };
}

try {
  // --- users -----------------------------------------------------------------------
  await sql`delete from auth.users where email like '%@e2e.test'`;
  const [editor] =
    await sql`insert into auth.users (email) values ('editor@e2e.test') returning id, email`;
  const [reviewer] =
    await sql`insert into auth.users (email) values ('reviewer@e2e.test') returning id, email`;
  const [visitor] =
    await sql`insert into auth.users (email) values ('visitor@e2e.test') returning id, email`;
  await sql`insert into public.admin_roles (user_id, role) values (${editor.id}, 'editor'), (${reviewer.id}, 'reviewer')`;
  await sql`delete from public.apps where slug = 'e2e-notes'`;

  // --- access control ----------------------------------------------------------------
  const anon = await contextFor(null);
  let r = await open(anon, '/admin');
  assert.match(r.page.url(), /\/login\?next=%2Fadmin/);
  step('anonymous visitors are sent to sign in');
  const visitorCtx = await contextFor(visitor);
  r = await open(visitorCtx, '/admin');
  assert.match(r.page.url(), /\/forbidden$/);
  step('signed-in non-staff users are refused');
  const apiDenied = await visitorCtx.request.post(`${BASE}/api/v1/admin/apps`, {
    data: { name: 'x', slug: 'x' },
    headers: { origin: BASE },
  });
  assert.equal(apiDenied.status(), 403);
  step('admin API refuses non-staff (403)');
  const csrf = await (
    await contextFor(editor)
  ).request.post(`${BASE}/api/v1/admin/apps`, {
    data: { name: 'x', slug: 'x' },
    headers: { origin: 'https://evil.example' },
  });
  assert.equal(csrf.status(), 403);
  step('cross-site admin requests are refused');

  // --- editor creates a draft through the UI -----------------------------------------
  const ed = await contextFor(editor);
  r = await open(ed, '/admin', 'admin-dashboard');
  assert.equal(r.status, 200);
  await r.page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  step('editor sees the dashboard');

  const { page } = await open(ed, '/admin/apps/new');
  await page.getByLabel('App name').fill('E2E Notes');
  await page.getByLabel('Official website').fill('https://notes.example.com');
  await page.getByLabel('Tagline').fill('Keep your notes in one place');
  await page
    .getByLabel('Short description')
    .fill('A simple notes app used by the end-to-end test.');
  await page.getByLabel('What does this app do?').fill('Lets you write notes and find them later.');
  await page.getByLabel('What problem does it solve?').fill('Notes get scattered across devices.');
  await page
    .getByLabel('How does it make life easier?')
    .fill('Everything is in one searchable place.');
  await page.getByRole('checkbox', { name: 'Productivity' }).check();
  await page.getByRole('checkbox', { name: 'Web' }).check();
  await page.getByRole('button', { name: 'Add example' }).click();
  await page
    .getByRole('textbox', { name: 'Real-life examples 1', exact: true })
    .fill('A student keeps lecture notes in one place.');
  await page.getByRole('button', { name: 'Add feature' }).click();
  await page.getByLabel('Feature name').fill('Search');
  await page.getByLabel('Why it matters').fill('Find any note in seconds.');
  await page.getByRole('button', { name: 'Add use case' }).click();
  await page.getByLabel('Goal').fill('Keep notes in one place');
  await page.getByRole('button', { name: 'Add advantage' }).click();
  await page.getByRole('textbox', { name: 'Advantages 1', exact: true }).fill('Fast');
  await page.getByRole('button', { name: 'Add limitation' }).click();
  await page.getByRole('textbox', { name: 'Limitations 1', exact: true }).fill('Needs an account');
  await page.getByRole('button', { name: 'Add source' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Official site');
  await page.getByLabel('URL', { exact: true }).fill('https://notes.example.com');
  await page.getByRole('button', { name: 'Create draft' }).click();
  await page.waitForURL(/\/admin\/apps\/[0-9a-f-]{36}\?created=1/);
  const appId = page.url().match(/apps\/([0-9a-f-]{36})/)[1];
  await page.getByText('Draft created').waitFor();
  step('editor creates a draft in the app editor');

  // Readiness blocks review until sources are verified
  await page.getByText('Verify at least one source.').waitFor();
  await page.getByRole('checkbox', { name: /Verified: I checked/ }).check();
  await page.getByRole('button', { name: 'I verified it today' }).click();
  await page.getByLabel('Change summary').fill('Verified against the official site');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByText('All required items are in place.').waitFor();
  step('verifying sources makes the profile ready');
  if (shotsDir) await page.screenshot({ path: `${shotsDir}/admin-editor.png`, fullPage: true });

  await page.getByRole('button', { name: 'Submit for review' }).click();
  await page.getByText('In review', { exact: true }).first().waitFor();
  assert.equal(
    await page.getByRole('button', { name: 'Approve' }).count(),
    0,
    'editors cannot approve',
  );
  step('editor submits for review and cannot approve');

  // --- reviewer approves, editor publishes ------------------------------------------
  const rv = await contextFor(reviewer);
  const rp = (await open(rv, `/admin/apps/${appId}`)).page;
  await rp.getByRole('button', { name: 'Approve' }).click();
  await rp.getByRole('button', { name: 'Publish' }).waitFor();
  step('reviewer approves');
  await rp.getByRole('button', { name: 'Publish' }).click();
  await rp.getByText('View public page').waitFor();
  step('published');

  const pub = await open(anon, '/apps/e2e-notes', 'public-e2e-app');
  assert.equal(pub.status, 200);
  await pub.page.getByRole('heading', { name: 'E2E Notes', level: 1 }).waitFor();
  await pub.page.getByText(/Checked against official sources on/).waitFor();
  step('public profile is live with its verification date');

  const search = await (
    await anon.request.get(`${BASE}/api/v1/search?q=keep%20my%20notes%20in%20one%20place`)
  ).json();
  assert.equal(search.items[0]?.slug, 'e2e-notes');
  step('problem-based search finds it');

  // --- bookmarks for a signed-in visitor ---------------------------------------------
  const vp = (await open(visitorCtx, '/apps/e2e-notes')).page;
  await vp.getByRole('button', { name: /^Save app\s*:\s*E2E Notes/ }).click();
  await vp.waitForTimeout(500);
  const saved = await (await visitorCtx.request.get(`${BASE}/api/v1/saved-apps`)).json();
  assert.deepEqual(saved.appIds, [appId]);
  step('signed-in visitor bookmark syncs to the account');

  // --- revisions ---------------------------------------------------------------------
  const revs = await open(ed, `/admin/apps/${appId}/revisions`, 'admin-revisions');
  await revs.page.getByText('Verified against the official site').first().waitFor();
  step('revision history records the edits');

  for (const [path, name] of [
    ['/admin/apps', 'admin-apps'],
    ['/admin/review-queue', 'admin-review-queue'],
    ['/admin/categories', 'admin-categories'],
    ['/admin/collections', 'admin-collections'],
    ['/admin/feedback', 'admin-feedback'],
    [`/admin/apps/${appId}/preview`, 'admin-preview'],
  ]) {
    const res = await open(ed, path, name);
    assert.equal(res.status, 200, path);
    const issues = await axeSerious(res.page);
    assert.deepEqual(issues, [], `Accessibility issues on ${path}`);
  }
  const editorPage = (await open(ed, `/admin/apps/${appId}`)).page;
  assert.deepEqual(await axeSerious(editorPage), [], 'Accessibility issues in the app editor');
  step('all admin pages render with no serious accessibility issues');

  assert.deepEqual(errors, [], `Browser errors:\n${errors.join('\n')}`);
  step('no browser errors');
  console.log('\nEnd-to-end smoke test passed.');
} finally {
  await sql`delete from public.apps where slug = 'e2e-notes'`.catch(() => {});
  await sql`delete from auth.users where email like '%@e2e.test'`.catch(() => {});
  await browser.close();
  auth.close();
  await sql.end();
}
