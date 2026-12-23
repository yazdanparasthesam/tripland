import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/[...path].js';

function response() {
  return { headers: {}, statusCode: 200, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.statusCode = n; return this; }, json(v) { this.body = v; return this; }, send(v) { this.body = v; return this; } };
}

test('proxy uses the fixed backend and forwards same-origin cookies safely', async () => {
  const originalFetch = global.fetch, originalUrl = process.env.TRIPLAND_BACKEND_URL;
  try {
    process.env.TRIPLAND_BACKEND_URL = 'https://backend.example';
    let request;
    global.fetch = async (url, options) => {
      request = {url: String(url), ...options};
      return new Response('{"ok":true}', {status: 200, headers: {'content-type':'application/json', 'set-cookie':'tripland_session=opaque; HttpOnly; Secure; SameSite=Strict; Path=/'}});
    };
    const res = response();
    await handler({query:{path:['auth','login']}, method:'POST', headers:{'content-type':'application/json', origin:'https://site.example', cookie:'test=1', 'x-forwarded-for':'fake'}, body:{email:'x'}}, res);
    assert.equal(request.url, 'https://backend.example/api/auth/login');
    assert.equal(request.headers.origin, 'https://site.example');
    assert.equal(request.headers['x-forwarded-for'], undefined);
    assert.equal(res.statusCode, 200);
    assert.ok(res.headers['set-cookie'][0].includes('HttpOnly'));
    const missing = response();
    await handler({query:{path:['unknown']},method:'GET',headers:{}}, missing);
    assert.equal(missing.statusCode, 404);
    process.env.TRIPLAND_BACKEND_URL = 'http://localhost:8002';
    const invalid = response();
    await handler({query:{path:['health']},method:'GET',headers:{}}, invalid);
    assert.equal(invalid.statusCode, 503);
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.TRIPLAND_BACKEND_URL; else process.env.TRIPLAND_BACKEND_URL = originalUrl;
  }
});
