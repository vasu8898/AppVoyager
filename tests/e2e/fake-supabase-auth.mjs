// TEST-ONLY stand-in for Supabase Auth, used by the end-to-end smoke test.
// It answers GET /auth/v1/user for tokens it issued and nothing else. The application
// code under test is unmodified: it talks to this server exactly as it would to Supabase.
import http from 'node:http';

const users = new Map(); // token -> user

export function b64url(value) {
  return Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString(
    'base64url',
  );
}

/** HS256-style JWT: auth-js verifies HS* tokens by calling /auth/v1/user, which we answer. */
export function issueSession(user) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: user.id,
    email: user.email,
    role: 'authenticated',
    aud: 'authenticated',
    iat: now,
    exp: now + 3600,
  };
  const token = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}.${b64url('test-signature')}`;
  users.set(token, user);
  return {
    access_token: token,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: 'test-refresh-token',
    user: {
      id: user.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: user.email,
      app_metadata: {},
      user_metadata: {},
      created_at: new Date().toISOString(),
    },
  };
}

export function startFakeAuth(port = 54321) {
  const server = http.createServer((req, res) => {
    const token = (req.headers.authorization ?? '').replace(/^Bearer /i, '');
    if (req.method === 'GET' && req.url?.startsWith('/auth/v1/user')) {
      const user = users.get(token);
      res.writeHead(user ? 200 : 401, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify(
          user
            ? {
                id: user.id,
                aud: 'authenticated',
                role: 'authenticated',
                email: user.email,
                app_metadata: {},
                user_metadata: {},
              }
            : { code: 401, msg: 'invalid token' },
        ),
      );
      return;
    }
    if (req.url?.startsWith('/auth/v1/logout')) {
      users.delete(token);
      res.writeHead(204).end();
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' }).end('{"msg":"not found"}');
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}
