#!/usr/bin/env node
// Bulk-creates DRAFT app records from a CSV your editors prepare, so the AI assistant and
// reviewers can work through them (PRD §18 phase 6: populate the first 100 apps).
// Drafts are never public. Columns: name,website_url,category_slug[,app_store_url,play_store_url]
//
//   DATABASE_URL=... node scripts/import-drafts.mjs apps.csv [--dry-run]
import { readFileSync } from 'node:fs';
import postgres from 'postgres';

const [file, flag] = process.argv.slice(2);
if (!file) {
  console.error('Usage: node scripts/import-drafts.mjs <file.csv> [--dry-run]');
  process.exit(1);
}
const dryRun = flag === '--dry-run';
const slugify = (s) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
const isUrl = (s) => /^https?:\/\/[^\s]+$/i.test(s ?? '');

function parseCsv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const cells = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"' && quoted) {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = !quoted;
      else if (ch === ',' && !quoted) {
        cells.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    cells.push(cur.trim());
    rows.push(cells);
  }
  return rows;
}

const rows = parseCsv(readFileSync(file, 'utf8'));
if (rows[0]?.[0]?.toLowerCase() === 'name') rows.shift();

const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
let created = 0;
try {
  const categories = new Map(
    (await sql`select id, slug from public.categories`).map((c) => [c.slug, c.id]),
  );
  for (const [i, [name, website, category, appStore, playStore]] of rows.entries()) {
    const line = i + 2;
    if (!name || !isUrl(website)) {
      console.warn(`line ${line}: needs a name and an http(s) website — skipped`);
      continue;
    }
    const categoryId = categories.get(category);
    if (category && !categoryId) {
      console.warn(`line ${line}: unknown category "${category}" — skipped`);
      continue;
    }
    const slug = slugify(name);
    const [exists] =
      await sql`select 1 from public.apps where slug = ${slug} or lower(website_url) = lower(${website})`;
    if (exists) {
      console.log(`line ${line}: ${name} already exists — skipped`);
      continue;
    }
    if (dryRun) {
      console.log(`would create: ${name} (${slug})`);
      created++;
      continue;
    }
    await sql.begin(async (tx) => {
      const [app] = await tx`
        insert into public.apps (name, slug, website_url, app_store_url, play_store_url, status)
        values (${name}, ${slug}, ${website}, ${isUrl(appStore) ? appStore : null}, ${isUrl(playStore) ? playStore : null}, 'draft')
        returning id`;
      if (categoryId)
        await tx`insert into public.app_categories (app_id, category_id, is_primary) values (${app.id}, ${categoryId}, true)`;
    });
    created++;
  }
  console.log(`${dryRun ? 'Would create' : 'Created'} ${created} draft(s).`);
} finally {
  await sql.end();
}
