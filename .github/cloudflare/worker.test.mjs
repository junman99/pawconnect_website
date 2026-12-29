// W-04, in CI: which addresses are asked about, and that any trouble sends the page as it is. The filled page itself needs Cloudflare's own
// HTML writer, so it is checked by hand in local.check.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { part, question } from './worker.mjs';

const at = path => new URL('https://pawconnectsocial.com' + path);
const TOKEN = 'tok_1234567890abcdef';

test('each kind is asked about by its own id, and the Chinese pages ask in Chinese', () => {
  for (const k of ['post', 'zoomie', 'pet', 'profile', 'milestone', 'place']) {
    assert.equal(String(question(at(`/share.html?k=${k}&id=abcdef12&u=mochi`))), `k=${k}&id=abcdef12`);
    assert.equal(String(question(at(`/zh/share.html?k=${k}&id=abcdef12`))), `k=${k}&id=abcdef12&l=zh`);
  }
  assert.equal(String(question(at('/recovery.html?t=' + TOKEN))), 'k=lost&id=' + TOKEN);
  assert.equal(String(question(at('/zh/recovery.html?token=' + TOKEN))), `k=lost&id=${TOKEN}&l=zh`);
});

test('an event is asked about together with its club, and no other kind sends a club', () => {
  assert.equal(String(question(at('/share.html?k=event&id=abcdef12&c=club1234&utm_source=app_share'))), 'k=event&id=abcdef12&c=club1234');
  assert.equal(String(question(at('/zh/share.html?k=event&id=abcdef12&c=club1234'))), 'k=event&id=abcdef12&c=club1234&l=zh');
  for (const c of ['', '&c=', '&c=abc', '&c=../clubs/x', '&c=a%26k%3Dpet%26id']) assert.equal(question(at('/share.html?k=event&id=abcdef12' + c)), null, c);
  assert.equal(question(at('/share.html?k=event&c=club1234')), null);
  assert.equal(String(question(at('/share.html?k=pet&id=abcdef12&c=club1234'))), 'k=pet&id=abcdef12');
});

test('invitations, clubs, other pages and broken links are never asked about', () => {
  for (const k of ['join', 'group', 'club', 'walk', 'badge', 'lost', 'constructor', '']) assert.equal(question(at(`/share.html?k=${k}&id=abcdef12&code=abcdef12`)), null, k);
  for (const path of ['/share.html', '/share.html?k=pet', '/share.html?k=pet&id=../users', '/share.html?k=pet&id=abc', '/recovery.html', '/recovery.html?t=a%20b%20c%20d', '/privacy.html?k=pet&id=abcdef12', '/invite.html?c=K7Q4MZ', '/?k=pet&id=abcdef12'])
    assert.equal(question(at(path)), null, path);
});

test('any answer but a clear one, or none in time, sends the page as it is', async t => {
  const page = new Response('the page', { headers: { etag: '"1"' } }), files = [];
  const env = { API: 'https://api.example', LINK_PREVIEW_KEY: 'made-up', ASSETS: { fetch: async r => { files.push(new URL(r.url).pathname); return page; } } };
  const link = 'https://pawconnectsocial.com/share.html?k=pet&id=abcdef12', json = (b, status = 200) => new Response(JSON.stringify(b), { status });
  const answers = { gone: () => json({ error: 'x' }, 404), refused: () => json({ error: 'x' }, 403), busy: () => json({ error: 'x' }, 429), fault: () => json({ title: 'x' }, 500), redirect: () => new Response(null, { status: 302, headers: { location: 'https://x.example' } }),
    nonsense: () => new Response('<oops'), empty: () => json({ title: ' ' }), list: () => json({ title: ['x'] }), nothing: () => json(null), offline: () => { throw new TypeError('offline'); } };
  for (const [name, answer] of Object.entries(answers)) {
    t.mock.method(globalThis, 'fetch', async () => answer());
    assert.equal(await worker.fetch(new Request(link), env), page, name);
  }
  t.mock.method(globalThis, 'fetch', (_, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason))));
  const awake = setTimeout(() => {}, 5000);   // the wait alone does not keep Node running
  const start = Date.now(); assert.equal(await worker.fetch(new Request(link), env), page); clearTimeout(awake); assert.ok(Date.now() - start < 2000, 'waits 1.2 seconds, not more');
  // The wait asked for: longer for a message app that reads the link for a card. Messages names itself like Facebook and Twitter.
  const waits = [], timeout = AbortSignal.timeout; t.mock.method(AbortSignal, 'timeout', ms => { waits.push(ms); return timeout.call(AbortSignal, 1); });
  const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
  for (const agent of [safari, null, safari + ' facebookexternalhit/1.1 Facebot Twitterbot/1.0', 'WhatsApp/2.24.8 i', 'Pinterest/0.2 (+https://www.pinterest.com/bot.html)', safari + ' [Pinterest/iOS]']) {
    const on = setTimeout(() => {}, 5000); assert.equal(await worker.fetch(new Request(link, agent ? { headers: { 'user-agent': agent } } : {}), env), page); clearTimeout(on);
  }
  assert.deepEqual(waits, [1200, 1200, 5000, 5000, 5000, 1200]);
  assert.deepEqual([...new Set(files)], ['/share'], 'the file is read without a redirect');
  t.mock.method(globalThis, 'fetch', async () => assert.fail('our server is not asked'));
  assert.equal(await worker.fetch(new Request(link, { method: 'POST' }), env), page);
  assert.equal(await worker.fetch(new Request(link), { ...env, LINK_PREVIEW_KEY: undefined }), page, 'no key, no question');
  await worker.fetch(new Request('https://pawconnectsocial.com/share.html?k=join&code=K7M4-QX2P'), env);
});

test('the question carries the key in a header, only k, id, the club of an event and l in the address, and asks Cloudflare to keep clear answers', async t => {
  const env = { API: 'https://api.example', LINK_PREVIEW_KEY: 'made-up', ASSETS: { fetch: async () => new Response('the page') } }, asks = [];
  t.mock.method(globalThis, 'fetch', async (...ask) => { asks.push(ask); return new Response('{}', { status: 404 }); });
  await worker.fetch(new Request('https://pawconnectsocial.com/zh/share.html?k=pet&id=abcdef12&u=mochi&utm_source=app_share'), env);
  const [[address, init]] = asks;
  assert.equal(address, 'https://api.example/linkPreview?k=pet&id=abcdef12&l=zh');
  assert.equal(init.headers['x-preview-key'], 'made-up');
  assert.deepEqual(init.cf, { cacheEverything: true, cacheTtlByStatus: { '200': 300, '404': 60, '400-403': -1, '405-599': -1 } });
});

test('part of a recording: the same answers as the website gives today', () => {
  for (const [range, want] of Object.entries({ 'bytes=0-1': [0, 1], 'bytes=100-': [100, 999], 'bytes=-5': [995, 999], 'bytes=-5000': [0, 999], 'bytes=990-5000': [990, 999], 'bytes=999-999': [999, 999],
    'bytes=1000-': 'none', 'bytes=-0': 'none', 'bytes=0-1,5-6': null, 'bytes=5-2': null, 'bytes=-': null, 'items=0-1': null, junk: null, '': null }))
    assert.deepEqual(part(range, 1000), want, range);
});
