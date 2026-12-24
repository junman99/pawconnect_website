// W-04, by hand: runs the site with Cloudflare's own local tool and a stand-in for our server, and compares it with the files here.
//   WRANGLER=<path to wrangler> node --test .github/cloudflare/local.check.mjs
// Nothing is deployed, no Cloudflare account is used, and no real pet, post or tag is opened.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const site = path.resolve(import.meta.dirname, '../..'), PORT = 8811, SEEN = [];
const base = `http://127.0.0.1:${PORT}`, IMAGE = 'https://media.pawconnectsocial.com/pets/m.jpg';
const TRICK = `"><script>alert(1)</script></title><b>&amp;`;
const stand = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), id = u.searchParams.get('id'); SEEN.push(q.url);
  if (u.pathname !== '/linkPreview') { r.statusCode = 500; return r.end(); }
  if (q.headers['x-preview-key'] !== 'made-up') { r.statusCode = 403; return r.end('{"error":"No preview"}'); }
  if (id === 'too-many1') { r.statusCode = 429; return r.end('{"title":"no"}'); }
  if (id === 'waking-up') return setTimeout(() => r.end('{"title":"Awake"}'), 2500);
  if (id === 'slow-answer') return setTimeout(() => r.end('{"title":"late"}'), 6000);
  if (id === 'slow-ending') { r.write('{"title":'); return setTimeout(() => r.end('"late"}'), 6000); }
  if (id === 'private-one') { r.statusCode = 404; return r.end('{"error":"No preview"}'); }
  if (id === 'nonsense1') return r.end('<oops');
  r.setHeader('cache-control', 'no-store');
  r.end(JSON.stringify({ title: id === 'trick-name' ? TRICK : (u.searchParams.get('k') === 'lost' ? 'Lost: ' : '') + 'Mochi ' + (u.searchParams.get('l') || 'en'), image: id === 'no-picture' ? null : IMAGE }));
});
let dev;
test.before(async () => {
  await new Promise(ok => stand.listen(0, '127.0.0.1', ok));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(https?|all)_proxy$/i.test(k)));
  dev = spawn(process.env.WRANGLER || 'wrangler', ['dev', '--local', '--port', PORT, '--persist-to', fs.mkdtempSync('/tmp/wrangler-'), '--var', `API:http://127.0.0.1:${stand.address().port}`, '--var', 'LINK_PREVIEW_KEY:made-up'], { cwd: import.meta.dirname, env: { ...env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: 'ignore', detached: true });
  for (let i = 0; i < 80; i++) { try { await fetch(base + '/robots.txt'); return; } catch { await new Promise(ok => setTimeout(ok, 500)); } }
  throw new Error('wrangler did not start');
});
test.after(() => { process.kill(-dev.pid); stand.closeAllConnections(); stand.close(); });

const get = (address, headers = {}) => fetch(base + address, { redirect: 'manual', headers: { 'Sec-Fetch-Mode': 'navigate', ...headers } });
const file = name => fs.readFileSync(path.join(site, name));
const same = async (address, name) => { const r = await get(address); assert.equal(r.status, 200, address); assert.ok(Buffer.from(await r.arrayBuffer()).equals(file(name)), address + ' is not the file'); return r; };
const tag = (html, name) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1];

test('every file of the site is served byte for byte at its own address, and every folder at its short one', async () => {
  const skip = /^(\.github\/|\.gitignore$|\.nojekyll$|\.assetsignore$|_headers$|CNAME$|README\.md$)/;
  const names = execFileSync('git', ['-C', site, 'ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).trim().split('\n');
  const queue = names.filter(n => !skip.test(n)).flatMap(n => [['/' + n, n], ...(/(^|\/)index\.html$/.test(n) ? [['/' + n.replace(/index\.html$/, ''), n]] : [])]);
  assert.ok(queue.length > 450);
  await Promise.all(Array.from({ length: 12 }, async () => { for (let next; (next = queue.pop());) await same(next[0].split('/').map(encodeURIComponent).join('/'), next[1]); }));
  for (const n of [...names.filter(n => skip.test(n)), '.git/config', '.git/HEAD', '.git/index']) assert.equal((await get('/' + n)).status, 404, n + ' is not a page');
});

test('the app-link list is not redirected, and a wrong address gets our own 404 page', async () => {
  const list = await same('/.well-known/apple-app-site-association', '.well-known/apple-app-site-association');
  assert.equal(list.headers.get('content-type'), 'application/json');
  for (const address of ['/nope', '/nope.html', '/zh/nope/', '/zh/nope.html']) { const r = await get(address); assert.equal(r.status, 404, address); assert.ok(Buffer.from(await r.arrayBuffer()).equals(file('404.html')), address); }
  assert.match((await get('/guides')).headers.get('location'), /\/guides\/$/);
});

test('a shared link and a tag carry the title and the picture, in the right language', async () => {
  for (const [address, title] of [['/share.html?k=pet&id=pet-mochi', 'Mochi en'], ['/zh/share.html?k=post&id=post-one', 'Mochi zh'], ['/recovery.html?t=tok_1234567890abcdef', 'Lost: Mochi en'], ['/zh/recovery.html?t=tok_1234567890abcdef', 'Lost: Mochi zh']]) {
    const r = await get(address), html = await r.text();
    assert.equal(tag(html, 'og:title'), title); assert.equal(tag(html, 'og:image'), IMAGE); assert.equal(tag(html, 'twitter:card'), 'summary_large_image'); assert.equal(tag(html, 'og:site_name'), 'PawConnect');
    assert.equal(html.match(/<title>([^<]*)/)[1], title); assert.equal(r.headers.get('cache-control'), 'no-store'); assert.equal(r.headers.get('etag'), null);
    // Nothing but those tags moved: put the page's own values back and it is the file again.
    const own = file(new URL(address, base).pathname.slice(1)).toString();
    const back = ['og:title', 'og:image', 'twitter:card'].reduce((h, n) => h.replace(new RegExp(`(<meta (?:property|name)="${n}" content=")[^"]*`), (_, a) => a + tag(own, n)), html)
      .replace(/<title>[^<]*/, own.match(/<title>[^<]*/)[0]).replace(' data-preview=""', '');
    assert.equal(back, own, address);
  }
  const plain = await (await get('/share.html?k=pet&id=no-picture')).text();
  assert.equal(tag(plain, 'og:title'), 'Mochi en'); assert.match(tag(plain, 'og:image'), /app-icon\.png$/); assert.equal(tag(plain, 'twitter:card'), 'summary');
});

test('a name with code in it stays text', async () => {
  const html = await (await get('/share.html?k=pet&id=trick-name')).text();
  const own = file('share.html').toString(), count = (h, what) => h.replace(/content="[^"]*"/g, '').split(what).length;
  for (const what of ['<script', '</title>', '<b>']) assert.equal(count(html, what), count(own, what), what);
  assert.equal(tag(html, 'og:title').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), TRICK);
});

test('private, deleted, slow or broken: today\'s page, byte for byte, within two seconds', async () => {
  for (const id of ['private-one', 'nonsense1', 'too-many1', 'slow-answer', 'slow-ending']) {
    const start = Date.now(); await same('/share.html?k=pet&id=' + id, 'share.html'); assert.ok(Date.now() - start < 2000, id);
    await same('/recovery.html?t=' + id, 'recovery.html');
  }
});

test('our server needs 2.5 seconds to wake up: a message app still gets the card, a person gets the page', async () => {
  const start = Date.now(); await same('/share.html?k=pet&id=waking-up', 'share.html'); assert.ok(Date.now() - start < 2000);
  const html = await (await fetch(base + '/share.html?k=pet&id=waking-up', { headers: { 'user-agent': 'WhatsApp/2.24.8 i' } })).text();
  assert.equal(tag(html, 'og:title'), 'Awake');
});

test('our server is only ever asked for a preview, never for the page that alerts an owner, and never about invitations', async () => {
  const before = SEEN.length;
  for (const address of ['/share.html?k=join&code=K7M4-QX2P', '/share.html?k=group&code=aB3dE5gH7jK9', '/share.html?k=club&id=club123456', '/recovery.html']) await same(address, address.slice(1).split('?')[0]);
  assert.equal(SEEN.length, before); assert.ok(SEEN.length > 0); assert.ok(SEEN.every(u => u.startsWith('/linkPreview?')));
});

test('a browser can ask for part of a recording (Safari does before it plays one)', async () => {
  const name = 'assets/home/walk-live.mp4', whole = file(name), size = whole.length;
  const ask = async (headers, method = 'GET') => { const r = await fetch(base + '/' + name, { method, headers }); return [r, Buffer.from(await r.arrayBuffer())]; };
  for (const [range, first, last] of [['bytes=0-1', 0, 1], ['bytes=100-', 100, size - 1], ['bytes=-5', size - 5, size - 1], [`bytes=${size - 10}-${size + 10}`, size - 10, size - 1]]) {
    const [r, body] = await ask({ Range: range });
    assert.equal(r.status, 206, range); assert.equal(r.headers.get('content-range'), `bytes ${first}-${last}/${size}`); assert.equal(r.headers.get('accept-ranges'), 'bytes');
    assert.equal(r.headers.get('content-type'), 'video/mp4'); assert.ok(body.equals(whole.subarray(first, last + 1)), range);
  }
  const [gone, nothing] = await ask({ Range: `bytes=${size}-` }); assert.equal(gone.status, 416); assert.equal(gone.headers.get('content-range'), `bytes */${size}`); assert.equal(nothing.length, 0);
  const [full, all] = await ask({}); assert.equal(full.status, 200); assert.equal(full.headers.get('accept-ranges'), 'bytes'); assert.ok(all.equals(whole));
  const tag = full.headers.get('etag'); assert.ok(tag);
  assert.equal((await ask({ Range: 'bytes=0-1', 'If-Range': tag }))[0].status, 206); assert.equal((await ask({ Range: 'bytes=0-1', 'If-Range': '"older"' }))[0].status, 200);
  assert.equal((await ask({ 'If-None-Match': tag }))[0].status, 304); assert.equal((await ask({ Range: 'bytes=0-1' }, 'HEAD'))[0].status, 200);
  assert.equal((await get('/assets/home/nope.mp4')).status, 404);
});
