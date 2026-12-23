/** Same-origin Vercel gateway to the explicitly configured HTTPS backend. */
const ALLOWED = new Set(['health', 'chat', 'route', 'trip-places', 'auth/signup', 'auth/login', 'auth/logout', 'auth/me', 'auth/settings']);
const ALLOWED_METHODS = new Map([
  ['health', ['GET']], ['chat', ['POST']], ['route', ['POST']], ['trip-places', ['POST']],
  ['auth/signup', ['POST']], ['auth/login', ['POST']], ['auth/logout', ['POST']],
  ['auth/me', ['GET']], ['auth/settings', ['PATCH']],
]);

export default async function handler(req, res) {
  // Vercel Functions do not consistently populate a catch-all query parameter.
  // The URL path is authoritative; never use a user-supplied query string as a route.
  let path;
  try {
    const pathname = new URL(req.url, 'https://gateway.invalid').pathname;
    path = pathname.startsWith('/api/') ? pathname.slice(5) : '';
  } catch {
    return res.status(404).json({ detail: 'Not found' });
  }
  if (!ALLOWED.has(path)) return res.status(404).json({ detail: 'Not found' });
  if (!ALLOWED_METHODS.get(path).includes(req.method)) return res.status(405).json({ detail: 'Method not allowed' });
  let backend;
  try {
    backend = new URL(process.env.TRIPLAND_BACKEND_URL || '');
    if (backend.protocol !== 'https:' || backend.username || backend.password || backend.search || backend.hash || backend.pathname !== '/') throw new Error('invalid backend');
  } catch {
    return res.status(503).json({ detail: 'Backend is not configured' });
  }
  let body;
  if (req.method !== 'GET') {
    body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    if (Buffer.byteLength(body) > 16384) return res.status(413).json({ detail: 'Request too large' });
  }
  const headers = {};
  for (const name of ['content-type', 'cookie', 'origin', 'sec-fetch-site']) {
    if (typeof req.headers[name] === 'string') headers[name] = req.headers[name];
  }
  try {
    const upstream = await fetch(new URL(`/api/${path}`, backend), { method: req.method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(40000) });
    for (const name of ['content-type', 'retry-after']) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    const cookies = upstream.headers.getSetCookie();
    if (cookies.length) res.setHeader('set-cookie', cookies);
    res.setHeader('cache-control', 'no-store');
    res.status(upstream.status).send(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res.status(502).json({ detail: 'Backend unavailable' });
  }
}
