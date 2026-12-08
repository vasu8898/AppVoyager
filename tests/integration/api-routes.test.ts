import { beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { describeDb, fixtureApp, staff, testDb, useCleanDatabase } from '../helpers/db';

// Route handlers use the shared pool and the request session; point both at test doubles.
const session = vi.hoisted(() => ({
  user: null as null | { id: string; email: string },
  role: null as null | string,
}));
vi.mock('@/server/db/client', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/server/db/client')>();
  const { testDb: db } = await import('../helpers/db');
  return { ...mod, getDb: () => db() };
});
vi.mock('@/server/auth/session', async () => {
  const { forbidden, unauthorized } = await import('@/server/http/errors');
  const { hasPermission } = await import('@/lib/workflow');
  return {
    getCurrentUser: async () => session.user,
    getStaffContext: async () =>
      session.user && session.role ? { user: session.user, role: session.role } : null,
    requireUser: async () => {
      if (!session.user) throw unauthorized();
      return session.user;
    },
    requireStaff: async (permission?: string) => {
      if (!session.user) throw unauthorized();
      if (!session.role) throw forbidden();
      if (permission && !hasPermission(session.role as never, permission as never))
        throw forbidden();
      return { user: session.user, role: session.role };
    },
  };
});
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

const req = (
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
) =>
  new NextRequest(`http://localhost:3000${path}`, {
    method: init.method ?? 'GET',
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    headers: { 'content-type': 'application/json', 'x-real-ip': '203.0.113.7', ...init.headers },
  });
const ctx = <P extends Record<string, string>>(params: P = {} as P) => ({
  params: Promise.resolve(params),
});

describeDb('API routes', () => {
  useCleanDatabase();
  beforeEach(() => {
    session.user = null;
    session.role = null;
  });

  it('feedback: validates, stores, and silently drops honeypot submissions', async () => {
    const { POST } = await import('@/app/api/v1/feedback/route');
    const bad = await POST(
      req('/api/v1/feedback', { method: 'POST', body: { kind: 'general', message: 'x' } }),
      ctx(),
    );
    expect(bad.status).toBe(422);
    expect((await bad.json()).error.fields.message).toBeTruthy();

    const bot = await POST(
      req('/api/v1/feedback', {
        method: 'POST',
        body: { kind: 'general', message: 'buy now', website: 'spam' },
      }),
      ctx(),
    );
    expect(bot.status).toBe(202);
    const ok = await POST(
      req('/api/v1/feedback', {
        method: 'POST',
        body: { kind: 'suggest_app', message: 'Please add an app for X', pageUrl: '/discover' },
      }),
      ctx(),
    );
    expect(ok.status).toBe(202);
    const rows = await testDb()`select kind, message from public.feedback`;
    expect(rows).toEqual([{ kind: 'suggest_app', message: 'Please add an app for X' }]);
  });

  it('feedback: refuses cross-site posts', async () => {
    const { POST } = await import('@/app/api/v1/feedback/route');
    const res = await POST(
      req('/api/v1/feedback', {
        method: 'POST',
        body: { kind: 'general', message: 'hello there' },
        headers: { origin: 'https://evil.example' },
      }),
      ctx(),
    );
    expect(res.status).toBe(403);
  });

  it('events: accepts only whitelisted events and rate-limits', async () => {
    const { POST } = await import('@/app/api/v1/events/route');
    const unknown = await POST(
      req('/api/v1/events', { method: 'POST', body: { event: 'drop_tables' } }),
      ctx(),
    );
    expect(unknown.status).toBe(422);
    const ok = await POST(
      req('/api/v1/events', {
        method: 'POST',
        body: {
          event: 'search_performed',
          anonymousId: 'abcdefgh12',
          properties: { query: 'split bills', resultsCount: 0 },
        },
      }),
      ctx(),
    );
    expect(ok.status).toBe(204);
    const [row] = await testDb()<
      { eventName: string; properties: Record<string, unknown> }[]
    >`select event_name, properties from public.analytics_events`;
    expect(row).toMatchObject({
      eventName: 'search_performed',
      properties: { query: 'split bills', resultsCount: 0 },
    });

    let limited = 0;
    for (let i = 0; i < 125; i++) {
      const r = await POST(
        req('/api/v1/events', {
          method: 'POST',
          body: { event: 'homepage_viewed' },
          headers: { 'x-real-ip': '198.51.100.9' },
        }),
        ctx(),
      );
      if (r.status === 429) limited++;
    }
    expect(limited).toBeGreaterThan(0);
  });

  it('saved apps require sign-in', async () => {
    const { GET } = await import('@/app/api/v1/saved-apps/route');
    const res = await GET(req('/api/v1/saved-apps'), ctx());
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe('unauthorized');
  });

  it('admin routes enforce roles on the server', async () => {
    const { POST } = await import('@/app/api/v1/admin/apps/route');
    const anon = await POST(
      req('/api/v1/admin/apps', { method: 'POST', body: fixtureApp() }),
      ctx(),
    );
    expect(anon.status).toBe(401);

    const reviewer = await staff('reviewer');
    session.user = { id: reviewer.user.id, email: 'r@test.local' };
    session.role = 'reviewer';
    const { POST: createCategory } = await import('@/app/api/v1/admin/categories/route');
    const denied = await createCategory(
      req('/api/v1/admin/categories', { method: 'POST', body: { name: 'New', slug: 'new' } }),
      ctx(),
    );
    expect(denied.status).toBe(403);

    const editor = await staff('editor');
    session.user = { id: editor.user.id, email: 'e@test.local' };
    session.role = 'editor';
    const created = await POST(
      req('/api/v1/admin/apps', { method: 'POST', body: fixtureApp() }),
      ctx(),
    );
    expect(created.status).toBe(201);
    const { id } = await created.json();

    const { POST: approve } = await import('@/app/api/v1/admin/apps/[id]/approve/route');
    const notAllowed = await approve(
      req(`/api/v1/admin/apps/${id}/approve`, { method: 'POST' }),
      ctx({ id }),
    );
    expect(notAllowed.status).toBe(403);

    const { GET: getApp } = await import('@/app/api/v1/admin/apps/[id]/route');
    const missing = await getApp(req('/api/v1/admin/apps/not-a-uuid'), ctx({ id: 'not-a-uuid' }));
    expect(missing.status).toBe(404);
  });

  it('public search API returns structured results and never leaks drafts', async () => {
    const admin = await staff('super_admin');
    session.user = { id: admin.user.id, email: 'a@test.local' };
    session.role = 'super_admin';
    const { POST } = await import('@/app/api/v1/admin/apps/route');
    await POST(req('/api/v1/admin/apps', { method: 'POST', body: fixtureApp() }), ctx());
    session.user = null;
    const { GET } = await import('@/app/api/v1/search/route');
    const res = await GET(req('/api/v1/search?q=split%20expenses'), ctx());
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage');
    const body = await res.json();
    expect(body).toMatchObject({ items: [], total: 0, page: 1 });
  });
});
