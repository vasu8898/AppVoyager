#!/usr/bin/env node
// Grants (or changes) an editorial role for an existing Supabase Auth user.
//   DATABASE_URL=... npm run admin:grant -- you@example.com super_admin
//   DATABASE_URL=... npm run admin:grant -- someone@example.com --revoke
import postgres from 'postgres';

const [email, roleOrFlag] = process.argv.slice(2);
const ROLES = ['super_admin', 'editor', 'reviewer'];
if (!email || !roleOrFlag || (roleOrFlag !== '--revoke' && !ROLES.includes(roleOrFlag))) {
  console.error(`Usage: npm run admin:grant -- <email> <${ROLES.join('|')}|--revoke>`);
  process.exit(1);
}
const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error('Set DATABASE_URL first.');
  process.exit(1);
}

const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
try {
  const [user] = await sql`select id from auth.users where lower(email) = lower(${email})`;
  if (!user) {
    console.error(`No account for ${email}. Sign up on the site first, then run this again.`);
    process.exitCode = 1;
  } else if (roleOrFlag === '--revoke') {
    await sql`delete from public.admin_roles where user_id = ${user.id}`;
    console.log(`Removed the editorial role from ${email}.`);
  } else {
    await sql`
      insert into public.admin_roles (user_id, role) values (${user.id}, ${roleOrFlag})
      on conflict (user_id) do update set role = excluded.role
    `;
    console.log(`${email} is now ${roleOrFlag}.`);
  }
} finally {
  await sql.end();
}
