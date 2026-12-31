// Browser checks of the pages people open from the app (W-02, W-03, W-07, W-09, W-10). Needs Playwright, so it is run by hand, not in CI:
//   node --test .github/scripts/app-pages.browser.cjs        SHOTS=<folder> also saves a picture of each state; SITE=<folder> checks another copy
// Every server answer is made up here: no real pet, post, club or person is opened, and nobody is alerted.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const site = path.resolve(process.env.SITE || path.join(__dirname, '../..'));
const shots = process.env.SHOTS;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  let file = path.join(site, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (file.endsWith('/')) file += 'index.html';
  // "filled": the page as Cloudflare sends it, with the shared pet's name and picture in its tags (.github/cloudflare/worker.mjs).
  const filled = new URL(q.url, 'http://x').searchParams.get('filled');
  fs.readFile(file, (e, data) => { if (filled) data = data.toString().replace('<html', '<html data-preview=""').replace(/(og:title" content=")[^"]*/, '$1' + filled).replace(/(og:image" content=")[^"]*/, (own, tag) => filled.includes('Sam') ? own : tag + MEDIA); r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); r.end(data); });
});
let browser, base;
test.before(async () => { await new Promise(ok => server.listen(0, '127.0.0.1', ok)); base = 'http://127.0.0.1:' + server.address().port; browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); });
test.after(async () => { await browser.close(); server.close(); });

const json = (body, status = 200) => ({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
const s = stringValue => ({ stringValue });
const denied = json({ error: { code: 403, status: 'PERMISSION_DENIED' } }, 403), missing = json({ error: { code: 404 } }, 404), broken = json({ error: 'x' }, 500);
const post = json({ fields: { isDeleted: { booleanValue: false }, petId: s('pet12345'), ownerId: s('owner123'), imageURLs: { arrayValue: { values: [s('https://pawconnect-upload.chinjunman99.workers.dev/x.webp')] } } } });
const place = json({ fields: { name: s('Happy Paws Grooming'), areaName: s('Bishan'), categories: { arrayValue: { values: [s('grooming')] } } } });
const club = (more = {}) => json({ success: true, club: { id: 'club123456', name: 'Shiba Club SG', memberCount: 1284, area: 'Bishan', photoURL: null, coverURL: null, ...more } });
const MEDIA = 'https://media.pawconnectsocial.com/clubs/c.webp';
const pet = (more = {}) => json({ petName: 'Biscuit', species: 'Dog', breed: 'Shiba Inu', photoURL: '/assets/brand/mascot-shiba.webp', ownerName: 'Alex', primaryPhone: '+65 8000 0000',
  backupContactName: 'Sam', backupPhone: '+65 8000 0001', recoveryMessage: 'Friendly but shy. Please call any time.', medicalAlert: 'Needs daily heart medicine', microchipId: '900000000000000',
  lostModeEnabled: true, lostSince: Date.now() - 5 * 3600e3, lastSeen: 'Bishan Park, near the pond', allowFinderLocation: true, ...more });
const invite = json({ success: true, invite: { code: 'K7Q4MZ', name: 'Happy Paws Grooming', category: 'grooming', area: 'Bishan', marketId: 'sg', photo: null, expiresAt: Date.now() + 9 * 864e5, state: 'open', taken: false } });

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15';
/** Opens a page on a small iPhone. `answer(url, count)` gives the made-up answer, or 'offline', or 'slow' (never answers). */
async function open(name, address, answer = () => missing, { zh = false, dark = false, width = 375, height = 667, wait = 350, noPhoto = false, photo = null, text = 1, english = false, first = null, style = null, agent = IPHONE, touch = true, day, zone } = {}, act) {
  const context = await browser.newContext({ viewport: { width, height }, userAgent: agent, isMobile: touch, hasTouch: touch, deviceScaleFactor: shots ? 2 : 1, locale: zh ? 'zh-CN' : 'en-SG', colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', ...(zone && { timezoneId: zone }) });
  try {
    const page = await context.newPage(), errors = [], calls = [];
    if (day) await page.addInitScript(ms => { Date.now = () => ms; }, day);
    page.on('pageerror', e => errors.push(e.message));
    await page.route(u => u.origin !== base, async route => {
      const url = route.request().url(); calls.push(url);
      if (photo && /\.webp/.test(url)) await photo;   // a slow photo: it comes when the test says so
      if (/\.webp/.test(url) && noPhoto) return route.abort();
      if (/\.webp/.test(url)) return route.fulfill({ path: path.join(site, 'assets/brand/mascot-shiba.webp'), contentType: 'image/webp' });
      const a = answer(url, calls.length);
      return a === 'offline' ? route.abort() : a === 'slow' ? undefined : route.fulfill(a);
    });
    if (style) await page.route(u => u.origin === base && /\.(css|html)$/.test(u.pathname), async route => {   // our own style files as `style` leaves them; null: the file never comes
      const file = new URL(route.request().url()).pathname, own = await (await route.fetch()).text(), css = file.endsWith('.css');
      const body = css ? style(own, file) : own.replace(/<style>[^]*?<\/style>/g, x => style(x, file)); return body === null ? route.abort() : route.fulfill({ body, contentType: css ? 'text/css' : 'text/html' });
    });
    if (first) await page.addInitScript(first);   // runs before the page's own scripts
    if (english) await page.addInitScript(() => localStorage.setItem('pc-lang', 'en'));   // someone with a Chinese phone who chose English
    if (text !== 1) await page.addInitScript(k => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html,body{-webkit-text-size-adjust:${k * 100}%!important;text-size-adjust:${k * 100}%!important}`; document.head.append(s); }), text);
    // The invitation page asks a local stub when it is previewed locally.
    await page.goto(base + address, photo ? { waitUntil: 'domcontentloaded' } : {}); await page.waitForTimeout(wait);
    if (act) await act(page);
    const seen = await page.evaluate(() => {
      const shown = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().height > 0;
      return { path: location.pathname, text: document.body.innerText.replace(/\s+/g, ' '), h1: [...document.querySelectorAll('h1')].filter(shown).map(e => e.innerText.replace(/\s+/g, ' ')).join('|'),
        links: [...document.querySelectorAll('main a[href], main button')].filter(shown).map(e => e.getAttribute('href') || e.innerText), title: document.title,
        images: [...document.querySelectorAll('main img')].filter(shown).length, banner: document.querySelector('meta[name=apple-itunes-app]')?.content || '',
        over: document.documentElement.scrollWidth,
        fonts: [...document.querySelectorAll('.pc-share h1')].filter(e => e.textContent && /[\u2e80-\u9fff]/.test(e.textContent) === /Bricolage|Noto/.test(getComputedStyle(e).fontFamily)).map(e => e.textContent) };
    });
    if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${name}${zh ? '-zh' : ''}${dark ? '-dark' : ''}.png`) }); }
    assert.deepEqual(errors, [], name); assert.deepEqual(seen.fonts, [], name + ': a headline with Chinese in it uses the phone\'s font, any other one ours');   // EV-1: on every shared page opened here
    const asked = page.viewportSize().width; assert.ok(seen.over <= asked, `${name} scrolls sideways: ${seen.over} of ${asked}`);   // the width asked for: Chrome's phone mode widens its own when a page is too wide
    return { ...seen, calls };
  } finally { await context.close(); }
}
const quiet = zh => zh ? '还没有应用？ 免费获取' : "Don't have the app? Get it free";
const inApp = seen => seen.links.some(l => l.startsWith('pawconnect:'));
const store = seen => seen.links.some(l => l.includes('apps.apple.com'));
const both = (name, run) => { for (const zh of [false, true]) test(name + (zh ? " (Chinese)" : ""), () => run(zh, zh ? '/zh' : '')); };
const POST = '/share.html?k=post&id=3F2504E0-4F89-41D3-9A0C-0305E82C3301', ZOOMIE = '/share.html?k=zoomie&id=3F2504E0-4F89-41D3-9A0C-0305E82C3301', PLACE = '/share.html?k=place&id=place12345', CLUB = '/share.html?k=club&id=club123456';
// What the live server says for a post that is gone: 403 for the post, 404 for the harmless second read (tried 23 Dec 2026).
const goneAsLive = url => url.includes('/posts/') ? denied : missing;

test.describe('pages opened from the app', { concurrency: 4 }, () => {
  both('W-03 gone: post, Zoomie and place say so', async (zh, at) => {
    const words = zh ? { post: '这条动态已不在这里', zoomie: '这个 Zoomie 已不在这里', place: '这个地点已不在这里' } : { post: "This post isn't here any more", zoomie: "This Zoomie isn't here any more", place: "This place isn't here any more" };
    for (const [kind, address] of Object.entries({ post: POST, zoomie: ZOOMIE, place: PLACE })) {
      const seen = await open('gone-' + kind, at + address, goneAsLive, { zh });
      assert.equal(seen.h1, words[kind]); assert.ok(!inApp(seen), 'no Open in PawConnect'); assert.ok(store(seen)); assert.equal(seen.images, 1, "only the logo");
      assert.equal(seen.banner, 'app-id=6760605721');
    }
  });
  both('W-03 slow, busy, offline or locked: the ordinary card stays', async (zh, at) => {
    const head = zh ? { [POST]: '朋友分享了一个瞬间', [ZOOMIE]: '朋友分享了一个 Zoomie', [PLACE]: '朋友分享了一个地点' } : { [POST]: 'A friend shared a moment', [ZOOMIE]: 'A friend shared a Zoomie', [PLACE]: 'A friend shared a place' };
    await Promise.all(Object.keys(head).flatMap(address => [['offline', () => 'offline'], ['500', () => broken], ['429', () => json({}, 429)], ['locked', () => denied], ['slow', () => 'slow']].map(async ([why, answer]) => {
      const seen = await open(`plain-${why}`, at + address, answer, { zh, wait: why === 'slow' ? 2900 : 350 });
      assert.equal(seen.h1, head[address], why); assert.ok(inApp(seen), why);
    })));
  });
  both('W-03 found: post, Zoomie and place show themselves', async (zh, at) => {
    const answer = url => url.includes('/posts/') ? post : url.includes('/pets/') ? json({ fields: { name: s('Biscuit') } }) : url.includes('/users/') ? json({ fields: { displayName: s('Alex') } }) : place;
    for (const address of [POST, ZOOMIE]) { const seen = await open('found-post', at + address, answer, { zh }); assert.match(seen.text, /Biscuit/); assert.match(seen.text, /Alex/); assert.ok(seen.images >= 1); assert.ok(inApp(seen)); }
    const seen = await open('found-place', at + PLACE, answer, { zh }); assert.equal(seen.h1, 'Happy Paws Grooming'); assert.ok(inApp(seen)); assert.match(seen.banner, /place\?id=place12345/);
  });
  // One second of a 9:16 video, and its first picture: made up, and small enough to keep here.
  const FILM = Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJiEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggJM7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiECPQAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYihJEMqOCmPZ5yBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAvrwgDgibCBJLqBQJqBAhJUw2f8c3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2MC4xNi4xMDBzc9ZjwItjxYihJEMqOCmPZ2fIoUWjh0VOQ09ERVJEh5RMYXZjNjAuMzEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDEuMDAwMDAwMDAwAB9DtnVAp+eBAKPCgQAAgJADAJ0BKiQAQAAARwiFhYiFhIgCAgJ1qgP4A/oCBzt54s8zHl4A/vvo///p99mDOOf/T8H/62A2QBTf9aAAo5aBAMgA0QEAARAQABgAGFgv9AAIlAAAo5aBAZAA0QEAARAQABgAGFgv9AAIlAAAo5aBAlgA0QEAARAQABgAGFgv9AAIlAAAo5aBAyAA0QEAARAQABgAGFgv9AAIlAAAHFO7a5G7j7OBALeK94EB8YIBn/CBAw==', 'base64');
  const STILL = { contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280"><rect width="720" height="1280" fill="#5b7f5a"/><circle cx="60" cy="1200" r="50" fill="#fff"/><circle cx="660" cy="80" r="50" fill="#fff"/></svg>' };
  const HOST = 'https://pawconnect-upload.chinjunman99.workers.dev/reels/owner123/';
  const zoomie = (more = {}) => json({ fields: { isDeleted: { booleanValue: false }, isZoomie: { booleanValue: true }, petId: s('pet12345'), ownerId: s('owner123'), thumbnailURL: s(HOST + 'still'), videoURL: s(HOST + 'film.mp4'), ...more } });
  const zoomieAnswer = (film, more) => url => url.endsWith('/still') ? STILL : url.endsWith('film.mp4') ? film : url.includes('/posts/') ? zoomie(more) : url.includes('/pets/') ? json({ fields: { name: s('Biscuit') } }) : json({ fields: { displayName: s('Alex') } });
  both('A shared Zoomie keeps its own shape and plays on the page, once tapped', async (zh, at) => {
    for (const width of [320, 375, 440]) {
      const seen = await open('zoomie-' + width, at + ZOOMIE, zoomieAnswer({ contentType: 'video/webm', body: FILM }), { zh, width }, async page => {
        const box = await page.locator('.photo').boundingBox(); assert.ok(Math.abs(box.width / box.height - 9 / 16) < 0.01, 'shape ' + box.width + 'x' + box.height); assert.ok(box.height <= 0.74 * 667 + 1 && box.height > 400, 'height ' + box.height);
        assert.equal(await page.locator('#momentPlay').evaluate(e => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)', 'no veil over the picture'); assert.ok((await page.locator('#headline').boundingBox()).y < 667 - 20, 'the headline shows there is more');
        if (shots) await page.screenshot({ path: path.join(shots, `zoomie-before-${width}${zh ? '-zh' : ''}.png`) });
        assert.equal(await page.locator('video').count(), 0, 'nothing of the video is fetched before the tap');
        await page.getByRole('button', { name: zh ? '播放视频' : 'Play the video' }).click(); await page.waitForFunction(() => { const v = document.querySelector('video'); return v && v.currentTime > 0 && !v.error; });
        assert.deepEqual(await page.evaluate(() => { const v = document.querySelector('video'); return [v.controls, v.playsInline, v.muted, v.getBoundingClientRect().height >= v.parentNode.getBoundingClientRect().height]; }), [true, true, false, true]);
        assert.equal(await page.isVisible('#momentPlay'), false);
        assert.equal(await page.locator('video').evaluate(e => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)', 'WL-20: the picture shows through until the film starts'); assert.ok(await page.isVisible('#momentPhoto'));
      });
      assert.equal(seen.calls.filter(u => u.endsWith('film.mp4')).length > 0, true); assert.ok(inApp(seen));
    }
  });
  both('A Zoomie that cannot play says so, and keeps its picture', async (zh, at) => {
    for (const film of [{ contentType: 'video/mp4', body: 'not a video' }, missing, 'offline']) await open('zoomie-fails', at + ZOOMIE, zoomieAnswer(film), { zh }, async page => {
      await page.click('#momentPlay'); await page.locator('#noFilm:not(.hidden)').waitFor(); assert.equal(await page.innerText('#noFilm'), zh ? '这个视频无法在这里播放。请在 PawConnect 中打开。' : "This video can't play here. Open it in PawConnect.");
      assert.equal(await page.locator('video').count(), 0); const said = await page.locator('#noFilm').boundingBox(), photo = await page.locator('.photo').boundingBox(); assert.ok(Math.abs(said.y + said.height - photo.y - photo.height) < 1 && said.y + said.height <= 667, 'said on the picture'); assert.ok(await page.isVisible('#momentPhoto')); assert.ok(await page.isVisible('#momentPlay'), 'can be tried again'); assert.equal(await page.evaluate(() => document.activeElement.id), 'momentPlay');
    });
  });
  both('A shared photo is shown whole, in the shape the app gives it', async (zh, at) => {
    const photo = ratio => json({ fields: { isDeleted: { booleanValue: false }, petId: s('pet12345'), ownerId: s('owner123'), imageURLs: { arrayValue: { values: [s(HOST + 'still')] } }, ...(ratio && { imageAspectRatios: { arrayValue: { values: [{ doubleValue: ratio }] } } }) } });
    for (const [ratio, shape] of [[0.6, 0.75], [0.75, 0.75], [0.8, 0.8], [1, 1], [1.5, 1.5], [3, 1.91], [null, 0.75]]) for (const width of [320, 440]) await open(`photo-${ratio}-${width}`, at + POST, url => url.endsWith('/still') ? STILL : url.includes('/posts/') ? photo(ratio) : missing, { zh, width }, async page => {
      const box = await page.locator('.photo').boundingBox(); assert.ok(Math.abs(box.width / box.height - shape) < 0.01, `${ratio}: ${box.width}x${box.height}`); assert.equal(await page.isVisible('#momentPlay'), false);
    });
  });
  both('No play button when there is no video of ours to play', async (zh, at) => {
    for (const more of [{ videoURL: s('https://example.com/film.mp4') }, { videoURL: undefined }]) await open('zoomie-no-film', at + ZOOMIE, zoomieAnswer(missing, more), { zh }, async page => {
      assert.ok(await page.isVisible('#momentPhoto')); assert.equal(await page.isVisible('#momentPlay'), false);
    });
  });
  // SR-4: what a shared page shows. The pictures are plain colours with the sizes real posts have.
  const colour = (w, h, fill) => ({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${fill}"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 3}" fill="#ffffff80"/></svg>` });
  const PHOTOS = { p1: colour(900, 1200, '#8a6d4b'), p2: colour(1910, 1000, '#4b6d8a'), p3: colour(800, 1000, '#5b7f5a'), p4: colour(1000, 1000, '#7f5a78') }, SHAPES = [0.75, 1.91, 0.8, 1];
  const WORDS = "Sunday roll call. Biscuit has the bed, Mocha has the sofa, Kopi won't give up the chair, and Cloud isn't sure about any of us.";
  const strings = a => ({ arrayValue: { values: a.map(s) } }), NAMES = { pet1: 'Biscuit', pet2: 'Mocha', pet3: 'Cloud', pet4: 'Kopi' };
  const shared = ({ photos = ['p1', 'p2', 'p3', 'p4'], shapes = SHAPES, words, pets = ['pet1', 'pet2', 'pet3', 'pet4'], place = 'Tiong Bahru', more } = {}) => json({ fields: { isDeleted: { booleanValue: false }, petId: s(pets[0]), taggedPetIds: strings(pets.slice(1)), ownerId: s('owner123'),
    imageURLs: strings(photos.map(p => HOST + p)), ...(shapes && { imageAspectRatios: { arrayValue: { values: shapes.map(doubleValue => ({ doubleValue })) } } }), ...(words && { caption: s(words) }), ...(place && { location: { mapValue: { fields: { name: s(place) } } } }), ...more } });
  const sharedAnswer = (post, bad = {}) => url => { const id = url.split('/').pop(); return bad[id] || PHOTOS[id] || (url.endsWith('/still') ? STILL : url.endsWith('film.mp4') ? { contentType: 'video/webm', body: FILM } : url.includes('/posts/') ? post : url.includes('/pets/') ? json({ fields: { name: s(NAMES[id.split('?')[0]] || 'Biscuit') } }) : url.includes('/users/') ? json({ fields: { displayName: s('Mei Tan') } }) : missing); };
  const asked = calls => calls.filter(u => /\/p\d$/.test(u)).map(u => u.slice(-2)), at1 = (page, n) => page.waitForFunction(x => document.querySelector('.count')?.textContent === x, n);
  const swipe = (page, i) => page.evaluate(n => { const e = document.querySelector('.strip'); e.scrollTo({ left: n * e.clientWidth }); }, i);
  both('SR-4 a photo swiped to is never pulled back when a busy phone tells the page late', async (zh, at) => {
    await open('photos-late', at + POST, sharedAnswer(shared()), { zh, width: 375 }, async page => {
      await at1(page, '1/4'); await swipe(page, 1); await at1(page, '2/4'); await page.waitForTimeout(400);
      const left = await page.evaluate(async () => {
        const e = document.querySelector('.strip'); let deaf = true;
        window.addEventListener('scroll', x => { if (deaf) x.stopImmediatePropagation(); }, true);   // the phone hasn't told the page yet
        e.dispatchEvent(new TouchEvent('touchstart')); e.dispatchEvent(new TouchEvent('touchend')); e.scrollTo({ left: 2 * e.clientWidth });
        await new Promise(r => setTimeout(r, 500)); deaf = false; return e.scrollLeft / e.clientWidth;
      });
      assert.equal(Math.round(left), 2, 'stays on the third photo'); await at1(page, '3/4');
    });
  });
  both('SR-4 all photos of a post, in order, and nothing under them moves', async (zh, at) => {
    for (const width of [320, 375, 440]) await open('photos-' + width, at + POST, sharedAnswer(shared({ words: WORDS })), { zh, width }, async page => {
      const box = await page.locator('.photo').boundingBox(), y = async () => (await page.locator('#open').boundingBox()).y, first = await y();
      assert.ok(Math.abs(box.width / box.height - 0.75) < 0.01); await at1(page, '1/4');
      for (const [i, shape] of [[1, 1.91], [2, 0.8], [3, 1], [0, 0.75]]) {
        await swipe(page, i); await at1(page, `${i + 1}/4`); await page.waitForFunction(n => document.querySelectorAll('.strip img')[n].naturalWidth > 0, i);
        const own = await page.locator('.strip img').nth(i).boundingBox(); assert.ok(Math.abs(own.width / own.height - shape) < 0.02, `photo ${i + 1}: ${own.width}x${own.height}`);
        assert.ok(own.width >= box.width - 1 && own.x >= box.x - 1 && own.x + own.width <= box.x + box.width + 1, 'as wide as the frame, and on it');
        assert.equal(await y(), first, 'the button stays'); if (shots) await page.screenshot({ path: path.join(shots, `photos-${width}-${i + 1}${zh ? '-zh' : ''}.png`), fullPage: true });
      }
      assert.equal(await page.locator('.step').first().isVisible(), false, 'no arrows for a finger');
      assert.equal(await page.locator('.strip img').nth(1).getAttribute('alt'), zh ? '第 2 张照片，共 4 张' : 'Photo 2 of 4');
    });
  });
  both('SR-4 a turned phone keeps the photo that was shown', async (zh, at) => {
    await open('photos-turned', at + POST, sharedAnswer(shared()), { zh }, async page => { await swipe(page, 2); await at1(page, '3/4');
      for (const [width, height] of [[667, 375], [375, 667], [320, 568]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(250); assert.equal(await page.innerText('.count'), '3/4'); assert.ok(await page.evaluate(() => { const e = document.querySelector('.strip'); return Math.abs(e.scrollLeft - 2 * e.clientWidth) < 2; })); } });
  });
  both('SR-4 only the next photo is asked for ahead', async (zh, at) => {
    const seen = await open('photos-ahead', at + POST, sharedAnswer(shared()), { zh }); assert.deepEqual(asked(seen.calls), ['p1', 'p2']);
    assert.deepEqual(asked((await open('photos-one', at + POST, sharedAnswer(shared({ photos: ['p1'], shapes: [0.75] })), { zh }, async page => { assert.equal(await page.locator('.count,.step,.strip').count(), 0); })).calls), ['p1']);
  });
  both('SR-4 a photo that fails is left out, and the count follows', async (zh, at) => {
    await open('photos-first-fails', at + POST, sharedAnswer(shared(), { p1: missing }), { zh }, async page => { await at1(page, '1/3'); assert.ok((await page.locator('.strip img').first().getAttribute('src')).endsWith('/p2')); });
    await open('photos-third-fails', at + POST, sharedAnswer(shared(), { p3: 'offline' }), { zh }, async page => { await swipe(page, 1); await at1(page, '2/3'); await swipe(page, 2); await at1(page, '3/3'); assert.ok((await page.locator('.strip img').nth(2).getAttribute('src')).endsWith('/p4')); });
    await open('photos-two-left-one', at + POST, sharedAnswer(shared({ photos: ['p1', 'p2'] }), { p2: missing }), { zh }, async page => { await page.waitForFunction(() => document.querySelectorAll('.strip img').length === 1); assert.equal(await page.isVisible('.count'), false); });
    const none = await open('photos-none', at + POST, sharedAnswer(shared({ words: WORDS }), { p1: missing, p2: missing, p3: missing, p4: missing }), { zh }); assert.ok(!none.text.includes('Sunday')); assert.equal(none.h1, zh ? '朋友分享了一个瞬间' : 'A friend shared a moment');
  });
  for (const finger of [true, false]) test('SR-4 a photo that fails while the strip slides never leaves two halves, ' + (finger ? 'on a phone' : 'with a mouse'), async () => {
    const context = await browser.newContext(finger ? { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    try {
      for (const after of [120, 180, 240, 320]) {
        const page = await context.newPage(), answer = sharedAnswer(shared({ photos: ['p1', 'p2', 'p3', 'p4'] })); let fail; const late = new Promise(ok => { fail = ok; });
        await page.route(u => u.origin !== base, async r => { if (r.request().url().endsWith('/p2')) { await late; return r.fulfill(missing); } return r.fulfill(answer(r.request().url())); });
        await page.goto(base + POST, { waitUntil: 'commit' }); await at1(page, '1/4'); setTimeout(fail, after);
        if (finger) await page.evaluate(() => { const e = document.querySelector('.strip'); e.scrollTo({ left: 2 * e.clientWidth, behavior: 'smooth' }); });
        else for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Next photo' }).click();
        await page.waitForFunction(() => document.querySelectorAll('.strip img').length === 3); await page.waitForTimeout(1200);
        const [rest, count] = await page.evaluate(() => { const e = document.querySelector('.strip'); return [e.scrollLeft / e.clientWidth, document.querySelector('.count').textContent]; });
        assert.ok(Math.abs(rest - Math.round(rest)) < 0.01, `${after} ms: rests at ${rest}`); assert.equal(count, Math.round(rest) + 1 + '/3'); await page.close();
      }
    } finally { await context.close(); }
  });
  both('SR-4 without saved shapes the first photo gives the frame, and a taller one is whole inside it', async (zh, at) => {
    await open('photos-old', at + POST, sharedAnswer(shared({ photos: ['p4', 'p1'], shapes: null })), { zh }, async page => {
      const box = await page.locator('.photo').boundingBox(); assert.ok(Math.abs(box.width / box.height - 1) < 0.01); await swipe(page, 1); await at1(page, '2/2');
      await page.waitForFunction(() => document.querySelectorAll('.strip img')[1].naturalWidth > 0); const own = await page.locator('.strip img').nth(1).boundingBox(); assert.ok(Math.abs(own.width / own.height - 0.75) < 0.01 && own.height <= box.height + 1);
    });
  });
  both('SR-4 the words are the person’s, as plain text', async (zh, at) => {
    const seen = await open('words', at + POST, sharedAnswer(shared({ words: WORDS })), { zh }, async page => { assert.ok(!(await page.evaluate(() => document.head.innerHTML)).includes('Sunday'), 'never in the preview tags'); assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), zh ? '来自 Mei Tan 的瞬间' : 'A moment from Mei Tan'); }); assert.ok(seen.text.includes(WORDS)); assert.equal(seen.h1, ''); assert.ok(!/Small adventures|小小冒险/.test(seen.text));
    assert.ok(seen.text.includes(zh ? 'Biscuit + Mocha + Cloud 还有 1 只' : 'Biscuit + Mocha + Cloud + 1 more'), seen.text);
    const code = '<img src=x onerror="window.ran=1"><script>window.ran=1</script>\nhttps://example.com @someone #tag\n\u202eabc';
    await open('words-code', at + POST, sharedAnswer(shared({ words: code })), { zh }, async page => { assert.equal(await page.locator('.words').evaluate(e => e.textContent), code.replace('\u202e', '')); assert.equal(await page.evaluate(() => window.ran), undefined); assert.equal(await page.locator('.words a, .words img').count(), 0); });
    await open('words-tab', at + POST, sharedAnswer(shared({ words: 'a\tb' })), { zh }, async page => { assert.equal(await page.innerText('.words'), 'a b'); });
    await open('words-on-its-side', at + POST, sharedAnswer(shared({ words: WORDS })), { zh }, async page => { await page.setViewportSize({ width: 667, height: 320 }); await page.waitForTimeout(200); assert.ok((await page.locator('.words').boundingBox()).width > 250); });
    for (const [name, words] of [['long', 'Biscuit went back to the bed. '.repeat(70) + 'The end.'], ['lines', 'One\n\nTwo\n\nThree\n\nFour'], ['one-word', 'w'.repeat(2000)], ['emoji', '🐶👨‍👩‍👧‍👦'.repeat(200)], ['tags', '#sundayrollcall '.repeat(60).trim()], ['arabic', 'كلب سعيد في الحديقة '.repeat(30).trim()], ['chinese', '周日点名。Biscuit 占了床，Mocha 占了沙发。'.repeat(20)]])
      for (const width of [320, 440]) await open(`words-${name}-${width}`, at + POST, sharedAnswer(shared({ words })), { zh, width }, async page => {
        const lines = () => page.locator('.words').evaluate(e => Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight))), more = page.getByRole('button', { name: zh ? '更多' : 'more', exact: true });
        assert.equal(await lines(), name === 'lines' ? 3 : 4, name); assert.ok(await more.isVisible()); assert.ok(!(await page.locator('.words').evaluate(e => e.textContent)).includes('\ufffd'));
        await page.locator('.words').click({ position: { x: 5, y: 5 } }); assert.ok(await lines() > 4); assert.equal(await page.locator('.words').evaluate(e => e.textContent), words.trim()); assert.equal(await more.count(), 0);
      });
  });
  both('SR-4 without words the pets lead, and nothing fills the gap', async (zh, at) => {
    const seen = await open('words-none', at + POST, sharedAnswer(shared()), { zh }); assert.equal(seen.h1, zh ? 'Biscuit + Mocha + Cloud 还有 1 只' : 'Biscuit + Mocha + Cloud + 1 more'); assert.ok(seen.text.includes('Tiong Bahru'));
    const bare = await open('words-nothing', at + POST, sharedAnswer(shared({ pets: [''], place: '' })), { zh }); assert.equal(bare.h1, ''); assert.ok(bare.text.includes('Mei Tan') && inApp(bare));
  });
  both('SR-4 words of a post made as a page never name the person', async (zh, at) => {
    const seen = await open('words-page', at + POST, sharedAnswer(shared({ words: WORDS, more: { asPage: { mapValue: { fields: { kind: s('business'), id: s('shop12345') } } } } })), { zh }); assert.ok(seen.text.includes(WORDS) && !seen.text.includes('Mei Tan')); assert.ok(!seen.calls.some(u => u.includes('/users/')));
  });
  both('SR-4 a Zoomie without a still plays from a quiet surface', async (zh, at) => {
    const bare = { isZoomie: { booleanValue: true }, videoURL: s(HOST + 'film.mp4') }, word = zh ? '播放视频' : 'Play the video', post = shared({ photos: [], shapes: null, words: 'Caught mid-yell.', pets: ['pet1'], place: '', more: bare });
    for (const [why, answer] of [['none', sharedAnswer(post)], ['fails', sharedAnswer(shared({ photos: [], shapes: null, words: 'Caught mid-yell.', more: { ...bare, thumbnailURL: s(HOST + 'still') } }), { still: missing })]]) {
      const seen = await open('zoomie-bare-' + why, at + ZOOMIE, answer, { zh }, async page => {
        const box = await page.locator('.photo').boundingBox(); assert.ok(Math.abs(box.width / box.height - 9 / 16) < 0.01); assert.ok(await page.locator('#playWord').isVisible()); assert.equal(await page.isVisible('#momentPhoto'), false); assert.equal(await page.locator('video').count(), 0);
        if (shots) await page.screenshot({ path: path.join(shots, `zoomie-bare-before${zh ? '-zh' : ''}.png`), fullPage: true });
        await page.getByRole('button', { name: word }).click(); await page.waitForFunction(() => { const v = document.querySelector('video'); return v && v.currentTime > 0; }); assert.equal(await page.isVisible('#playWord'), false);
      }); assert.ok(seen.text.includes('Caught mid-yell.'));
    }
    await open('zoomie-bare-broken', at + ZOOMIE, sharedAnswer(post, { 'film.mp4': missing }), { zh }, async page => { await page.click('#momentPlay'); await page.locator('#noFilm:not(.hidden)').waitFor(); assert.ok(await page.isVisible('#playWord')); });
    const nothing = await open('zoomie-nothing', at + ZOOMIE, sharedAnswer(shared({ photos: [], shapes: null, words: WORDS, more: { isZoomie: { booleanValue: true } } })), { zh }); assert.equal(nothing.h1, zh ? '朋友分享了一个 Zoomie' : 'A friend shared a Zoomie'); assert.ok(!nothing.text.includes('Sunday'));
  });
  both('SR-4 a place shows its own photo, never a visitor’s', async (zh, at) => {
    const page1 = more => json({ fields: { name: s('Lucky House Boarding'), areaName: s('Tiong Bahru'), categories: { arrayValue: { values: [s('boarding')] } }, ...more } }), answer = more => url => PHOTOS[url.split('/').pop()] || (url.includes('/explorePages/') ? page1(more) : missing);
    for (const photos of [strings(['https://example.com/x', 'https://media.pawconnectsocial.com/p2']), { arrayValue: { values: [{ mapValue: { fields: { url: s(HOST + 'p2') } } }] } }]) {
      const seen = await open('place-photo', at + PLACE, answer({ photos }), { zh }, async page => { const box = await page.locator('.photo').boundingBox(), name = await page.locator('#headline').boundingBox(); assert.ok(Math.abs(box.width / box.height - 16 / 9) < 0.02 && box.y < name.y); });
      assert.equal(asked(seen.calls).length, 1); assert.ok(seen.text.includes(zh ? 'PawConnect 上的地点' : 'A place on PawConnect'));
    }
    for (const [kind, en, cn] of [['petShops', 'Pet shop ·', '宠物店 ·'], ['emergency', 'Emergency vet ·', '急诊兽医 ·'], ['parks', 'Park ·', '公园 ·'], ['cafes', 'Food and drink ·', '餐饮 ·'], ['food', 'Food and drink ·', '餐饮 ·'], ['stays', 'Place to stay ·', '住宿 ·'], ['shops', 'Shop or mall ·', '商店或商场 ·']]) { const seen = await open('place-kind', at + PLACE, answer({ categories: strings([kind]) }), { zh }); assert.ok(seen.text.includes(zh ? cn : en), seen.text); }
    for (const more of [{}, { postPhoto: s(HOST + 'p1'), sitePhoto: s(HOST + 'p2') }]) { const seen = await open('place-no-photo', at + PLACE, answer(more), { zh }, async page => { assert.equal(await page.isVisible('.photo'), false); }); assert.equal(asked(seen.calls).length, 0); assert.equal(seen.h1, 'Lucky House Boarding'); }
    const failed = await open('place-photo-fails', at + PLACE, url => url.includes('/explorePages/') ? page1({ photos: strings([HOST + 'p1']) }) : missing, { zh }); assert.equal(failed.h1, 'Lucky House Boarding'); assert.ok(!failed.text.includes('A place on PawConnect'));
  });
  for (const motion of ['no-preference', 'reduce']) test('SR-4 on a computer: arrows and arrow keys, motion ' + motion, async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: motion, deviceScaleFactor: 1 });
    try {
      const page = await context.newPage(), answer = sharedAnswer(shared({ words: WORDS })); await page.route(u => u.origin !== base, r => r.fulfill(answer(r.request().url()))); await page.goto(base + POST); await at1(page, '1/4');
      const back = page.getByRole('button', { name: 'Previous photo' }), next = page.getByRole('button', { name: 'Next photo' });
      assert.equal(await back.isVisible(), false); await next.click(); await at1(page, '2/4'); assert.ok(await back.isVisible()); if (shots) await page.screenshot({ path: path.join(shots, 'computer.png') });
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await at1(page, '4/4'); assert.equal(await next.isVisible(), false); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowLeft'); await at1(page, '3/4');
      await next.focus(); await page.keyboard.press('Enter'); await at1(page, '4/4'); assert.equal(await page.evaluate(() => document.activeElement.className.includes('back')), true, 'focus stays on an arrow');
    } finally { await context.close(); }
  });
  both('W-03 a broken link says so for every kind the app opens', async (zh, at) => {
      await open('broken-320', at + '/share.html?k=post', undefined, { zh, width: 320 });
    for (const kind of ['post', 'zoomie', 'pet', 'profile', 'milestone', 'place', 'club', 'join', 'group']) {
      const seen = await open('broken', `${at}/share.html?k=${kind}&id=a%2Fb&code=!`, undefined, { zh });
      assert.equal(seen.h1, zh ? '此链接不完整' : "This link isn't complete", kind); assert.ok(seen.links.includes('pawconnect://')); assert.equal(seen.calls.length, 0);
    }
  });
  both('W-03 a cut-short post link: the server is asked first, then it is broken, not deleted', async (zh, at) => {
    for (const kind of ['post', 'zoomie']) for (const id of ['abcdef', '3F2504E0-4F89-41D3-9A0C']) {
      const address = `${at}/share.html?k=${kind}&id=${id}`, seen = await open('cut-short', address, goneAsLive, { zh });
      assert.equal(seen.h1, zh ? '此链接不完整' : "This link isn't complete", `${kind} ${id}`); assert.equal(seen.banner, 'app-id=6760605721'); assert.ok(seen.links.includes('pawconnect://'));
      const old = await open('old-id', address, url => url.includes('/posts/') ? post : missing, { zh }); assert.ok(old.links.includes('pawconnect://post?id=' + id), 'an older post with this id is shown'); assert.ok(old.images >= 1);
      const busy = await open('old-id-busy', address, () => broken, { zh }); assert.ok(busy.links.includes('pawconnect://post?id=' + id), 'unclear: the ordinary card');
    }
  });
  both('A shared post whose photo fails keeps the ordinary card', async (zh, at) => {
    const seen = await open('photo-fails', at + POST, url => url.includes('/posts/') ? post : missing, { zh, noPhoto: true });
    assert.equal(seen.h1, zh ? '朋友分享了一个瞬间' : 'A friend shared a moment'); assert.equal(seen.images, 1, 'only the logo'); assert.ok(inApp(seen));
  });
  const DOCS = ['support', 'report-a-problem', 'privacy', 'terms'];
  // ---------- W-12: the finder's page, Help and the legal pages (docs/design/website-finder in the app repository) ----------
  const PHOTO = 'https://media.pawconnectsocial.com/pets/made-up.webp', TAG = '/recovery.html?t=madeup', LONGEST = 'Epilepsy: tablets at 8 am and 8 pm. If she shakes or falls, keep her cool, put nothing in her mouth, go to the nearest vet. Allergic to chicken and penicillin.';
  const finderNumbers = page => page.evaluate(() => {
    const seen = q => [...document.querySelectorAll(q)].find(e => e.checkVisibility()), box = q => seen(q) && seen(q).getBoundingClientRect(), photo = box('#photoBox'), words = seen('#medicalText');
    const line = words && (() => { const r = document.createRange(); r.selectNodeContents(words); return r.getClientRects()[0].bottom; })();
    return { call: (box('#primaryCall') || box('.reach #backupCall') || {}).bottom, photo: photo && [photo.width, photo.height, photo.top], line, order: [...document.querySelectorAll('#lost,#petName,#photoBox,#kind,#primaryCall,#primaryText,#medical,#foundButton,#backupCall,#foundPanel,#message,#details')].filter(e => e.checkVisibility()).map(e => e.id).join(' ') };
  });
  // Safari's app banner takes 84 of the first screen from people without the app: Call and the health alert's first line must fit with it.
  both('W-12 Call and the health alert are on the first screen, and the photo is the whole square', async (zh, at) => {
    const plain = { photoURL: PHOTO, medicalAlert: '' };
    for (const [name, owner, width, height] of [['lost', plain, 375, 553], ['calm', { ...plain, lostModeEnabled: false }, 375, 553], ['alert', { photoURL: PHOTO }, 375, 553], ['alert-long', { photoURL: PHOTO, medicalAlert: LONGEST }, 375, 553], ['wide', plain, 393, 659], ['wide-alert', { photoURL: PHOTO }, 393, 659], ['large', { photoURL: PHOTO }, 430, 740], ['narrow', plain, 320, 454]])
      await open('finder-' + name, at + TAG, () => pet(owner), { zh, width, height }, async page => {
        const n = await finderNumbers(page), first = height - 84, note = `${name} ${JSON.stringify(n)} of ${first}`;
        assert.ok(n.call <= first + 0.5, note); if (n.line) assert.ok(n.line <= first + 0.5, note);
        assert.ok(Math.min(n.photo[0], n.photo[1]) / Math.max(n.photo[0], n.photo[1]) >= 0.9, 'cut ' + note); assert.ok(n.photo[0] >= (width === 320 ? 120 : 140), note);
      });
  });
  both('W-12 nothing moves when a slow photo comes, or never comes', async (zh, at) => {
    for (const fails of [false, true]) for (const owner of [{}, { medicalAlert: '', lostModeEnabled: false }, { primaryPhone: '', backupPhone: '' }]) for (const width of [375, 393]) {
      let come; const photo = new Promise(ok => { come = ok; });
      await open('finder-slow', at + TAG, () => pet({ photoURL: PHOTO, petName: 'Luna', ...owner }), { zh, width, height: 553, photo, noPhoto: fails }, async page => {
        const before = await finderNumbers(page), shape = await page.evaluate(() => document.documentElement.scrollHeight);
        assert.equal(await page.locator('#fallbackPhoto').innerText(), 'L', "the pet's own letter"); assert.equal(await page.isVisible('#grow'), false); assert.equal(await page.isDisabled('#photoBox'), true);
        come(); await page.waitForTimeout(300); if (!fails) await page.waitForSelector('#photo:not(.hidden)');
        assert.deepEqual(await finderNumbers(page), before); assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), shape);
        assert.equal(await page.isVisible('#grow'), !fails); assert.equal(await page.isDisabled('#photoBox'), fails);
      });
    }
  });
  both('W-12 an older browser, or a fault while sizing the photo, never costs the finder Call or the photo', async (zh, at) => {
    const old = () => { for (const p of [Element, Document, DocumentFragment]) delete p.prototype.replaceChildren; }, fault = () => Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { get() { throw new Error('made up'); } });
    for (const first of [old, fault]) for (const owner of [{}, { photoURL: '' }]) await open('finder-old', at + TAG, () => pet({ photoURL: PHOTO, ...owner }), { zh, height: 553, first }, async page => {
      assert.equal(await page.isVisible('#error'), false); const n = await finderNumbers(page); assert.ok(n.call <= 553, `Call ends at ${n.call}`); assert.ok(await page.isVisible('#medical'));
      if (first === old && !('photoURL' in owner)) assert.ok(n.call <= 469 && await page.innerText('#kind').then(x => /\n/.test(x)), 'as in a new browser');
      if (!('photoURL' in owner)) { await page.waitForSelector('#photo:not(.hidden)'); await page.click('#photoBox'); assert.equal(await page.getAttribute('#photoBox', 'aria-expanded'), 'true'); }
      assert.equal(await page.isVisible('#look'), !('photoURL' in owner));
    });
    for (const species of ['constructor', 'toString']) await open('finder-kind', at + TAG, () => pet({ species, breed: '' }), { zh }, async page => assert.equal(await page.innerText('#kind'), species));
  });
  // What Safari before 14.1 makes of our styles: no inset, no gap, no rule with :is(). Its own block in app-pages.css (@supports not) counts.
  const before141 = css => css.replace(/@supports not \(inset:0\)/g, '@supports (top:0)').replace(/\/\*[^]*?\*\//g, '').replace(/[^{}]*:is\([^{}]*\{[^{}]*\}/g, '').replace(/\b(inset|gap|row-gap|column-gap):[^;}]*;?/g, '');
  const whole = page => page.evaluate(() => { const [a, b] = ['#photoBox', '#photo'].map(q => document.querySelector(q).getBoundingClientRect()); return Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.width - b.width), Math.abs(a.height - b.height)); });
  both('W-12 an older browser shows the whole photo, and the number under the name on Call', async (zh, at) => {
    for (const owner of [{}, { species: '' }]) await open('finder-before141', at + TAG, () => pet({ photoURL: PHOTO, ...owner }), { zh, height: 553, style: before141 }, async page => {
      await page.waitForSelector('#photo:not(.hidden)'); assert.ok(await whole(page) <= 1, 'the photo fills its box');
      const n = await page.evaluate(() => { const box = e => e.getBoundingClientRect(), call = document.querySelector('#primaryCall'), r = document.createRange(); r.selectNode(call.firstChild); return { name: box(r).bottom, number: box(call.querySelector('small')).top, right: box(call).right, text: box(document.querySelector('#primaryText')).left, photo: box(document.querySelector('#photoBox')).right, kind: box(document.querySelector('#kind')).left }; });
      assert.ok(n.number >= n.name - 1, 'the number is under the name'); assert.ok(n.text - n.right >= 7, 'room between the buttons'); assert.ok(n.kind - n.photo >= 10, 'room beside the photo ' + JSON.stringify(n));
      const f = await finderNumbers(page); assert.ok(f.call <= 469 && f.line <= 469, JSON.stringify(f));
    });
  });
  both('W-12 a style file that never comes: the photo stays in its box and Call on the first screen', async (zh, at) => {
    for (const [lost, files] of [[/app-pages\.css$/, 'app-pages'], [/\/assets\/pc\/.*\.css$/, 'all four']]) await open('finder-nostyle-' + files.replace(' ', '-'), at + TAG, () => pet({ photoURL: PHOTO }), { zh, height: 553, style: (css, file) => lost.test(file) ? null : css }, async page => {
      await page.waitForSelector('#photo:not(.hidden)'); assert.ok(await whole(page) <= 8, files); const n = await finderNumbers(page); assert.ok(n.call <= 469, `${files}: Call ends at ${n.call}`);
      assert.deepEqual(await page.evaluate(() => [getComputedStyle(document.querySelector('#lostTitle')).color, document.querySelector('#kind').innerText.includes('\n')]), ['rgb(255, 255, 255)', true], 'the red band can be read, kind and breed stand apart');
    });
  });
  both('W-12 the finder\'s form: everything to tap is at least 44 high', async (zh, at) => {
    for (const width of [320, 375, 440]) await open('finder-form', at + TAG, () => pet(), { zh, width }, async page => {
      await page.click('#foundButton'); const low = await page.evaluate(() => [...document.querySelectorAll('main a, main button, main .check, main input[type=text], main input[type=tel], main textarea')].filter(e => e.checkVisibility() && e.getBoundingClientRect().height < 43.9).map(e => (e.id || e.className) + ' ' + e.getBoundingClientRect().height)); assert.deepEqual(low, []);
    });
  });
  both('W-12 nothing cuts the edges of the finder\'s buttons and fields, and the example text can be read', async (zh, at) => {
    for (const dark of [false, true]) for (const width of [320, 375]) await open('finder-edges-' + width, at + TAG, () => pet(), { zh, dark, width, height: 900 }, async page => {
      await page.click('#foundButton'); await page.focus('#foundMessage');
      const n = await page.evaluate(() => {
        const cut = [...document.querySelectorAll('#foundButton, #foundMessage')].flatMap(e => { const out = []; for (let p = e.parentElement; p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') out.push(p.id || p.className); return out; });
        const light = c => { const [r, g, b] = c.match(/[\d.]+/g).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const e = document.querySelector('#foundMessage'), words = getComputedStyle(e, '::placeholder'), own = document.createElement('span'); own.style.color = 'var(--quiet)'; e.parentElement.append(own);
        const quiet = getComputedStyle(own).color; own.remove(); const [a, b] = [light(words.color), light(getComputedStyle(e).backgroundColor)].sort((x, y) => y - x);
        return { cut, ours: words.color === quiet && words.opacity === '1', contrast: (a + 0.05) / (b + 0.05) };
      });
      assert.deepEqual(n.cut, []); assert.ok(n.ours, 'our own colour, not the browser\'s'); assert.ok(n.contrast >= 4.5, `contrast ${n.contrast}`);
    });
  });
  both('NT-02 a poster link says so to the server, also after a change of language; a tag says nothing', async (zh, at) => {
    const asked = seen => seen.calls.filter(u => u.includes('getPetRecoveryPublic')).map(u => u.split('getPetRecoveryPublic')[1]);
    for (const [more, sent] of [['&s=p', '&s=p'], ['', ''], ['&s=', ''], ['&s=x', ''], ['&s=p%26token=other', '']]) assert.deepEqual(asked(await open('finder-poster', at + TAG + more, () => pet(), { zh, wait: 150 })), ['?token=madeup' + sent], more);
    const both = asked(await open('finder-poster-language', at + TAG + '&s=p', () => pet(), { zh }, async page => { await page.click('#langlink'); await page.waitForURL(zh ? /[0-9]\/recovery\.html/ : /zh\/recovery\.html/); await page.waitForSelector('#primaryCall:not(.hidden)'); }));
    assert.deepEqual(both, ['?token=madeup&s=p', '?token=madeup&s=p']);
  });
  both("W-13 the button and Safari's banner hand a poster's mark to the app; a tag's addresses stay as they were", async (zh, at) => {
    const APP = 'pawconnect://recovery?t=madeup', addresses = seen => [seen.links.filter(l => l.startsWith('pawconnect:')), seen.banner];
    for (const [more, mark] of [['&s=p', '&s=p'], ['', ''], ['&s=', ''], ['&s=x', ''], ['&s=P', ''], ['&s=p%26t=other', '']]) assert.deepEqual(addresses(await open('finder-app', at + TAG + more, () => pet(), { zh, wait: 150 })), [[APP + mark], 'app-id=6760605721, app-argument=' + APP + mark], more);
    const after = await open('finder-app-language', at + TAG + '&s=p', () => pet(), { zh }, async page => { await page.click('#langlink'); await page.waitForURL(zh ? /[0-9]\/recovery\.html/ : /zh\/recovery\.html/); await page.waitForSelector('#openApp:not(.hidden)'); });
    assert.deepEqual(addresses(after), [[APP + '&s=p'], 'app-id=6760605721, app-argument=' + APP + '&s=p'], 'after a change of language');
    assert.equal((await open('finder-app-no-tag', at + '/recovery.html?s=p', () => pet(), { zh, wait: 150 })).banner, 'app-id=6760605721, app-argument=pawconnect://recovery', 'no tag in the address');
  });
  both('W-12 a tap shows the whole photo, a second one makes it small again', async (zh, at) => {
    await open('finder-whole', at + TAG, () => pet({ photoURL: PHOTO }), { zh, height: 553 }, async page => {
      const box = page.locator('#photoBox'), size = async () => { const b = await box.boundingBox(); return [b.width, b.height, b.y]; }, small = await size();
      assert.equal(await box.getAttribute('aria-label'), zh ? '查看完整照片' : 'Show the whole photo'); assert.equal(await box.getAttribute('aria-expanded'), 'false');
      await box.click(); assert.deepEqual((await size()).slice(0, 2), [331, 331]); assert.equal(await box.getAttribute('aria-label'), zh ? '收起照片' : 'Show less of the photo'); assert.equal(await box.getAttribute('aria-expanded'), 'true');
      await box.click(); assert.deepEqual(await size(), small);
    });
  });
  both('W-12 what the owner shares decides the order', async (zh, at) => {
    const none = { primaryPhone: '', backupPhone: '' }, order = async owner => { let n; const seen = await open('finder-order', at + TAG, () => pet({ photoURL: PHOTO, ...owner }), { zh }, async page => { n = await finderNumbers(page); }); return [n.order, seen]; };
    assert.equal((await order({}))[0], 'lost photoBox kind primaryCall primaryText medical foundButton backupCall message details');
    assert.equal((await order({ lostModeEnabled: false, medicalAlert: '', backupPhone: '' }))[0], 'petName photoBox kind primaryCall primaryText foundButton message details');
    assert.equal((await order({ photoURL: '' }))[0], 'lost kind message primaryCall primaryText medical foundButton backupCall details');
    assert.equal((await order({ primaryPhone: '' }))[0], 'lost photoBox kind backupCall medical foundButton message details');
    const [ids, seen] = await order({ ...none, recoveryMessage: 'He is shy.' }); assert.equal(ids, 'lost photoBox kind medical message foundPanel details'); assert.doesNotMatch(seen.text, /\bcall\b|致电|打电话/i);
    assert.equal((await order({ ...none, photoURL: '' }))[0], 'lost kind medical message foundPanel details');
    assert.equal((await order({ species: '', breed: '' }))[0], 'lost photoBox primaryCall primaryText medical foundButton backupCall message details');
    // Nothing of the owner shows that the server didn't send.
    const [, bare] = await order({ ...none, ownerName: '', backupContactName: '', recoveryMessage: '', microchipId: '', medicalAlert: '' }); assert.doesNotMatch(bare.text, /Alex|Sam|8000|900000/);
  });
  both('W-12 turned sideways, and at larger text, the photo keeps its shape and no word is cut', async (zh, at) => {
    await open('finder-turn', at + TAG, () => pet({ photoURL: PHOTO }), { zh, height: 553 }, async page => {
      const before = await finderNumbers(page); await page.setViewportSize({ width: 667, height: 325 }); await page.waitForTimeout(100); const side = await finderNumbers(page); assert.equal(side.photo[0], side.photo[1]); assert.ok(side.photo[0] >= 140);
      await page.setViewportSize({ width: 375, height: 553 }); await page.waitForTimeout(100); assert.deepEqual(await finderNumbers(page), before);
    });
    const names = { petName: 'Sir Barksalot the Second', breed: 'Nova Scotia Duck Tolling Retriever', ownerName: 'Alexandra Tan-Williams' }, chinese = { petName: '小小的大饼干和奶油泡芙小王子殿下', breed: '彭布罗克威尔士柯基犬', ownerName: '美琳' };
    for (const owner of [{}, names, chinese]) for (const [width, text] of [[320, 1], [375, 1.3], [375, 1.5], [375, 2], [320, 2]]) await open('finder-large', at + TAG, () => pet({ photoURL: PHOTO, ...owner }), { zh, width, height: 553, text }, async page => {
      const cut = await page.evaluate(() => [...document.querySelectorAll('h1,h2,.button,.kind,.value,.alert')].filter(e => e.checkVisibility() && e.scrollWidth > e.clientWidth + 2).map(e => e.textContent)); assert.deepEqual(cut, [], `${width} ${text}`);
      const lines = await page.evaluate(() => { const e = document.querySelector('.keep'); return e ? [e.textContent, e.getClientRects().length, getComputedStyle(e.parentElement).fontFamily.includes('Noto Sans SC PC')] : null; }); if (zh) assert.deepEqual(lines, ['走失了。', 1, false]);
      const n = await finderNumbers(page); assert.equal(n.photo[0], n.photo[1]);
    });
  });
  both('W-12 the title of a lost pet: one space where it belongs', async (zh, at) => {
    for (const [petName, words] of [['Biscuit', zh ? 'Biscuit 走失了。' : 'Biscuit is lost.'], ['饼干', zh ? '饼干走失了。' : '饼干 is lost.']]) { const seen = await open('finder-title', at + TAG, () => pet({ petName }), { zh }); assert.equal(seen.h1, words); assert.ok(seen.text.includes(zh ? '请帮忙送它回家。' : 'Please help get them home. Missing for')); }
  });
  both('W-12 Help and legal pages: a quiet "Get the app", plain rows, no town on legal pages', async (zh, at) => {
    for (const dark of [false, true]) for (const name of DOCS) await open('w12-' + name, `${at}/${name}.html`, undefined, { zh, dark }, async page => {
      const seen = await page.evaluate(() => { const town = getComputedStyle(document.querySelector('.gt-stage'), '::after'), get = getComputedStyle(document.querySelector('.pc-actions .pc-cta')), row = document.querySelector('.top-q a'), box = document.querySelector('.plain'); return { get: get.backgroundColor, town: town.display === 'none' ? '' : town.backgroundImage.replace(/.*\/|"\)/g, ''), rows: row && [getComputedStyle(row).borderRadius, row.getBoundingClientRect().height >= 44, getComputedStyle(row).color], box: box && getComputedStyle(box).backgroundColor, line: !!document.querySelector('.zhline')?.checkVisibility(), note: !!document.querySelector('.zh-note') }; });
      const legal = name === 'privacy' || name === 'terms';
      assert.equal(seen.get, 'rgba(0, 0, 0, 0)', name); assert.equal(seen.town, legal ? '' : dark ? 'town-band-dusk.webp' : 'town-band.webp', name); assert.equal(seen.line, false); assert.equal(seen.note, legal && zh, name);
      if (name === 'support') assert.deepEqual(seen.rows, ['0px', true, dark ? 'rgb(246, 236, 231)' : 'rgb(41, 38, 45)']); if (seen.box) assert.equal(seen.box, dark ? 'rgb(36, 28, 27)' : 'rgb(255, 255, 255)');
    });
  });
  test('W-12 the English legal pages point to the Chinese summary only on a phone in Chinese', async () => {
    for (const name of ['privacy', 'terms']) await open('w12-zhline', `/${name}.html`, undefined, { zh: true, english: true }, async page => {
      assert.equal(new URL(page.url()).pathname, `/${name}.html`); assert.equal((await page.innerText('.zhline')).replace(/\s/g, ''), '本页面以英文为准。查看中文摘要');
      await page.click('.zhline a'); await page.waitForURL(`**/zh/${name}.html`);
    });
  });
  both('W-07 PawAI\'s privacy link opens at the PawAI part', async (zh, at) => {
    for (const hash of zh ? ['pawai-assistant', 's6'] : ['pawai-assistant']) await open('pawai', `${at}/privacy.html#${hash}`, undefined, { zh }, async page => {
      const top = await page.locator('h2#pawai-assistant').evaluate(e => e.getBoundingClientRect().top); assert.ok(top > -30 && top < 334, `${hash}: ${top}`);
    });
  });
  both('The finder reads our own words, on the screen, when sending fails or works', async (zh, at) => {
    const call = zh ? '发送失败。请直接联系主人。' : "Couldn't send. Please call the owner instead.", retry = zh ? '发送失败。请检查网络后重试。' : "Couldn't send. Check your connection and try again.";
    const later = zh ? '暂时无法发送，请过几分钟再试。' : "Couldn't send right now. Try again in a few minutes.", sent = zh ? '已通知主人。' : 'The owner has been alerted.';
    const many = json({ error: 'Too many reports. The owner has already been notified.' }, 429), noPhone = { primaryPhone: '', backupPhone: '' }, onlyBackup = { primaryPhone: '' };
    const cases = [['offline', call], [many, call], [broken, call, onlyBackup], ['offline', retry, noPhone], [broken, retry, noPhone], [many, later, noPhone], [json({ ok: true }), sent], [json({ ok: true }), sent, noPhone]];
    for (const [answer, words, owner] of cases) await open('finder-send', at + '/recovery.html?t=madeup', url => url.includes('reportPetFound') ? answer : pet(owner), { zh }, async page => {
      if (await page.isVisible('#foundButton')) await page.click('#foundButton');   // without a number the form is already open
      await page.fill('#foundMessage', 'Safe with me');
      await page.locator('#sendFound').evaluate(e => scrollBy(0, e.getBoundingClientRect().bottom - innerHeight)); await page.locator('#sendFound').click(); await page.waitForTimeout(250);
      const status = page.getByRole('status'); assert.ok((await status.innerText()).startsWith(words), await status.innerText());
      const box = await status.boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= 667, 'on the screen: ' + (box.y + box.height)); assert.equal(await page.inputValue('#foundMessage'), 'Safe with me');
    });
  });
  // FL-1. The browser's own location is used: allowed, refused, none, or as exact as `accuracy` says.
  const HERE = { latitude: 1.3521, longitude: 103.8198 };
  const finder = (zh, at, { location, answer = () => json({ ok: true }), owner } = {}, act) => {
    const sent = [];
    return open('finder-location', at + '/recovery.html?t=madeup', url => url.includes('reportPetFound') ? answer(sent.length) : pet(owner), { zh }, async page => {
      page.on('request', r => { if (r.method() === 'POST' && r.url().includes('reportPetFound')) sent.push(r.postDataJSON()); });
      const place = async accuracy => page.context().setGeolocation(accuracy ? { ...HERE, accuracy } : null);
      if (location !== 'refused') { await page.context().grantPermissions(['geolocation'], { origin: base }); await place(location); }
      await page.click('#foundButton');
      const button = page.locator('#sendFound'), status = page.getByRole('status');
      const reads = async (words, label, enabled) => {
        await page.waitForFunction(w => document.querySelector('#foundStatus').textContent === w, words, { timeout: 15000 });
        assert.equal(await button.innerText(), label); assert.equal(await button.isEnabled(), enabled);
        const box = await status.boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= 667, 'on the screen');
      };
      await act({ page, sent, place, button, reads });
    });
  };
  const words = zh => zh
    ? { sent: '已通知主人。请照看好Biscuit，等待主人来电。', without: '已通知主人，但我们无法获取你的位置。请写下你在哪里，然后再发送一次。', none: '我们无法获取你的位置。请写下你在哪里。', need: '请填写留言、你的电话号码，或分享你的位置。', failed: '发送失败。请直接联系主人。', getting: '正在获取你的位置…', first: '发送给主人', again: '再次发送', done: '已发送' }
    : { sent: 'The owner has been alerted. Please keep Biscuit safe and wait for their call.', without: "The owner has been alerted, but we couldn't get your location. Write where you are and send it again.", none: "We couldn't get your location. Write where you are.", need: 'Add a message, your phone number, or share your location.', failed: "Couldn't send. Please call the owner instead.", getting: 'Getting your location…', first: 'Send to owner', again: 'Send again', done: 'Sent' };
  both('FL-1 a good location goes with the message, or alone', async (zh, at) => {
    const w = words(zh);
    for (const message of ['Safe with me', '']) await finder(zh, at, { location: 200 }, async ({ page, sent, button, reads }) => {
      await page.fill('#foundMessage', message); await page.check('#shareLocation'); await button.click(); await reads(w.sent, w.done, false);
      assert.equal(sent.length, 1); assert.equal(sent[0].latitude, HERE.latitude); assert.equal(sent[0].longitude, HERE.longitude); assert.equal(sent[0].message, message);
    });
  });
  both('FL-1 refused, none or rough: the message goes without it, and can be sent again', async (zh, at) => {
    const w = words(zh);
    for (const location of ['refused', null, 201]) await finder(zh, at, { location }, async ({ page, sent, button, reads }) => {
      await page.fill('#foundMessage', 'Safe with me'); await page.check('#shareLocation'); await button.click(); await reads(w.without, w.again, true);
      assert.equal(sent.length, 1, String(location)); assert.equal(sent[0].latitude, null); assert.equal(sent[0].longitude, null); assert.equal(await page.inputValue('#foundMessage'), 'Safe with me');
      await page.fill('#foundMessage', 'Safe with me, at the pond'); await button.click(); await reads(w.sent, w.done, false);   // they wrote where they are: finished
      assert.equal(sent.length, 2); assert.equal(sent[1].message, 'Safe with me, at the pond'); assert.equal(sent[1].latitude, null);
    });
  });
  both('FL-1 "Send again" sends the location once it is found, and keeps its name when sending fails', async (zh, at) => {
    const w = words(zh);
    await finder(zh, at, { location: null, answer: n => n === 2 ? broken : json({ ok: true }) }, async ({ page, sent, place, button, reads }) => {
      await page.fill('#foundMessage', 'Safe with me'); await page.check('#shareLocation'); await button.click(); await reads(w.without, w.again, true);
      await place(15); await button.click(); await reads(w.failed, w.again, true);
      await button.click(); await reads(w.sent, w.done, false); assert.equal(sent.length, 3); assert.equal(sent[2].latitude, HERE.latitude);
    });
  });
  both('FL-1 only a location and none found: nothing is sent, and the reason is right', async (zh, at) => {
    const w = words(zh);
    for (const location of ['refused', null, 900]) await finder(zh, at, { location }, async ({ page, sent, button, reads }) => {
      await page.check('#shareLocation'); await button.click(); await reads(w.none, w.first, true); assert.equal(sent.length, 0);
      await page.fill('#foundMessage', 'At the pond'); await page.uncheck('#shareLocation'); await button.click(); await reads(w.sent, w.done, false); assert.equal(sent.length, 1);
    });
  });
  both('FL-1 a rough answer first and a good one a moment later: the good one is sent', async (zh, at) => {
    const w = words(zh);
    await finder(zh, at, { location: 1500 }, async ({ page, sent, place, button, reads }) => {
      await page.fill('#foundMessage', 'Safe'); await page.check('#shareLocation'); await button.click(); await page.waitForTimeout(700);
      assert.equal(await button.innerText(), w.getting); assert.equal(await button.isEnabled(), false); assert.equal(sent.length, 0);
      await place(12); await reads(w.sent, w.done, false); assert.equal(sent.length, 1); assert.equal(sent[0].latitude, HERE.latitude);
    });
  });
  both('FL-1 switched off while it is being found: no location is sent', async (zh, at) => {
    const w = words(zh);
    for (const message of ['Safe', '']) await finder(zh, at, { location: 1500 }, async ({ page, sent, place, button, reads }) => {
      await page.fill('#foundMessage', message); await page.check('#shareLocation'); await button.click(); await page.waitForTimeout(300);
      await page.uncheck('#shareLocation'); await place(12);
      if (message) { await reads(w.sent, w.done, false); assert.equal(sent.length, 1); assert.equal(sent[0].latitude, null); }
      else { await reads(w.need, w.first, true); assert.equal(sent.length, 0); }
    });
  });
  both('FL-1 the browser\'s question is never answered: unticking the box sends the message', async (zh, at) => {
    const w = words(zh);
    await finder(zh, at, { location: null }, async ({ page, sent, button, reads }) => {
      await page.fill('#foundMessage', 'Safe'); await page.check('#shareLocation'); await button.click(); await reads(w.without, w.again, true);
      await page.evaluate(() => { navigator.geolocation.watchPosition = () => 1; });
      await button.click(); await page.waitForTimeout(300);
      assert.equal(await button.innerText(), w.getting); assert.equal(await page.isVisible('#foundStatus'), false, 'the last answer is gone'); assert.equal(sent.length, 1);
      await page.uncheck('#shareLocation'); await reads(w.sent, w.done, false); assert.equal(sent.length, 2); assert.equal(sent[1].latitude, null);
    });
  });
  both('FL-1 the browser\'s question is never answered: after 20 seconds the message goes without it, and the location can follow', async (zh, at) => {
    const w = words(zh);
    for (const message of ['Safe', '']) await finder(zh, at, { location: 15 }, async ({ page, sent, button, reads }) => {
      await page.evaluate(() => { const g = navigator.geolocation, real = g.watchPosition.bind(g); g.watchPosition = () => 1; window.answered = () => { g.watchPosition = real; }; });
      await page.fill('#foundMessage', message); await page.check('#shareLocation'); await button.click(); await page.waitForTimeout(17000);
      assert.equal(await button.innerText(), w.getting); assert.equal(sent.length, 0);
      await reads(message ? w.without : w.none, message ? w.again : w.first, true); assert.equal(sent.length, message ? 1 : 0); if (message) assert.equal(sent[0].latitude, null);
      await page.evaluate(() => answered()); await button.click(); await reads(w.sent, w.done, false); assert.equal(sent.at(-1).latitude, HERE.latitude); assert.equal(sent.length, message ? 2 : 1);
    });
  });
  both('FL-1 the look: amber when the location is missing, a coral box, room under the answer, single lines', async (zh, at) => {
    for (const dark of [false, true]) await open('finder-look', at + '/recovery.html?t=madeup', url => url.includes('reportPetFound') ? json({ ok: true }) : pet(), { zh, dark }, async page => {
      const look = () => page.evaluate(() => { const s = getComputedStyle(document.querySelector('#foundStatus')); return [s.backgroundColor, s.color]; });
      await page.click('#foundButton'); await page.fill('#foundMessage', 'Safe'); await page.check('#shareLocation'); await page.click('#sendFound'); await page.waitForFunction(() => document.querySelector('#foundStatus').textContent);
      assert.deepEqual(await look(), dark ? ['rgb(61, 48, 20)', 'rgb(255, 211, 122)'] : ['rgb(255, 243, 214)', 'rgb(138, 90, 0)']);
      const seen = await page.evaluate(() => {
        const box = q => document.querySelector(q).getBoundingClientRect(), rows = [...document.querySelectorAll('.row')];
        const base = e => { const mark = document.createElement('span'); mark.style.cssText = 'display:inline-block;width:0;height:0'; e.prepend(mark); const y = mark.getBoundingClientRect().bottom; mark.remove(); return y; };
        return { accent: getComputedStyle(document.querySelector('#shareLocation')).accentColor, room: box('#message').top - box('#foundStatus').bottom, tops: rows.map(r => getComputedStyle(r).borderTopWidth), bottoms: rows.map(r => getComputedStyle(r).borderBottomWidth), off: rows.map(r => Math.abs(base(r.children[0]) - base(r.children[1]))) };
      });
      assert.equal(seen.accent, dark ? 'rgb(255, 127, 110)' : 'rgb(190, 73, 58)'); assert.ok(seen.room >= 46, 'room ' + seen.room);
      assert.deepEqual(seen.tops, ['0px', '0px']); assert.deepEqual(seen.bottoms, ['1px', '1px']); assert.ok(Math.max(...seen.off) < 0.6, 'baseline ' + seen.off);
      await page.fill('#foundMessage', 'Safe, at the pond'); await page.click('#sendFound'); await page.waitForFunction(() => document.querySelector('#foundStatus').classList.contains('ok'));
    });
  });
  both('FL-1 the owner does not allow it: no box, and no location is sent', async (zh, at) => {
    const w = words(zh);
    await finder(zh, at, { location: 10, owner: { allowFinderLocation: false } }, async ({ page, sent, button, reads }) => {
      assert.equal(await page.isVisible('#shareLocation'), false); await page.fill('#foundMessage', 'Safe'); await button.click(); await reads(w.sent, w.done, false); assert.equal(sent[0].latitude, null);
    });
  });
  both('W-02 group invite: the card, and nothing about the group', async (zh, at) => {
    await open('group-320', at + '/share.html?k=group&code=aB3dE5gH7jK9', undefined, { zh, width: 320 });
    const seen = await open('group', at + '/share.html?k=group&code=aB3dE5gH7jK9', undefined, { zh });
    assert.equal(seen.h1, zh ? '你被邀请加入 PawConnect 上的一个群聊' : "You're invited to a group chat on PawConnect");
    assert.ok(seen.links.includes('pawconnect://group?code=aB3dE5gH7jK9')); assert.ok(store(seen)); assert.ok(seen.text.includes(quiet(zh)));
    assert.equal(seen.calls.length, 0, 'asks the server nothing');
  });
  both('A change of language keeps what was shared', async (zh, at) => {
    for (const address of [CLUB, PLACE, '/share.html?k=join&code=K7M4QX2P']) await open('language', at + address, () => broken, { zh }, async page => { await page.click('#langlink'); await page.waitForURL(u => u.pathname + u.search === (zh ? '' : '/zh') + address); });
  });
  both('The language link carries what was shared before it is tapped, so a held link opens it too', async (zh, at) => {
    for (const address of [CLUB, PLACE, TAG]) await open('language-held', at + address, url => url.includes('getPetRecovery') ? pet() : broken, { zh, wait: 100 }, async page => assert.ok((await page.evaluate(() => document.getElementById('langlink').href)).endsWith((zh ? '' : '/zh') + address)));
  });
  both('AB-5 a badge’s name stays in one piece where there is room', async (zh, at) => {
    for (const more of ['&b=walks&n=100', '&b=walks&n=100&u=mei', '&b=paws&n=25&u=mei_tan', '&b=posts&n=1']) for (const width of [320, 375]) await open('badge-piece-' + width, at + '/share.html?k=badge' + more, () => missing, { zh, width, wait: 60 }, async page => {
      const n = await page.evaluate(() => { const h = document.getElementById('headline'), k = h.querySelector('.keep'); if (!k) return null; const g = document.createRange(); g.selectNodeContents(k); return new Set([...g.getClientRects()].map(b => Math.round(b.top))).size; }); assert.equal(n, zh ? 1 : null, more);
    });
  });
  // AB-5, 8: the badge comes from a fixed list; a link shared before, or one with anything else in it, keeps today's page.
  both('AB-5 a badge’s link says what was earned', async (zh, at) => {
    const link = '/share.html?k=badge&utm_source=app_share&utm_medium=badge', today = zh ? '朋友获得了一枚徽章' : 'A friend earned a badge';
    for (const [more, en, cn] of [['&b=walks&n=100&u=mei_tan', 'mei_tan earned 100 walks', 'mei_tan 获得了“散步 100 次”徽章'], ['&b=walks&n=1000', 'A friend earned 1,000 walks', '朋友获得了“散步 1,000 次”徽章'], ['&b=care&n=1', 'A friend earned 1 care day', '朋友获得了“照顾 1 天”徽章'], ['&b=posts&n=7', 'A friend earned 7 days of posts', '朋友获得了“发帖 7 天”徽章'],
      ['&b=posts&n=1', 'A friend earned a badge for a first post', '朋友获得了“第一条帖子”徽章'], ['&b=paws&n=25', 'A friend earned paws from 25 people', '朋友获得了“25 人的爪印”徽章'], ['&b=weeks&n=4', 'A friend earned 4 weeks in a row', '朋友获得了“连续 4 周”徽章'], ['&b=ready&n=1', 'A friend earned the Ready badge', '朋友获得了“准备就绪”徽章'], ['&b=years&n=1&u=mochi', 'mochi earned 1 year together', 'mochi 获得了“相伴 1 年”徽章'],
      ['&b=walks&n=100&u=Call%20me%20now', 'A friend earned 100 walks', '朋友获得了“散步 100 次”徽章'], ...['paypal.com', 'Mei', 'me', 'mei-tan'].map(u => ['&b=walks&n=100&u=' + u, 'A friend earned 100 walks', '朋友获得了“散步 100 次”徽章']), ['&b=walks&n=100&u=' + 'a'.repeat(31), 'A friend earned 100 walks', '朋友获得了“散步 100 次”徽章'],
      ['', today, today], ['&u=Mei', today, today], ['&b=walks', today, today], ['&b=walks&n=101', today, today], ['&b=walks&n=100x', today, today], ['&b=years&n=41', today, today], ['&b=constructor&n=1', today, today], ['&b=%3Cb%3Efree%3C/b%3E&n=1', today, today]]) {
      const seen = await open('badge', at + link + more, () => assert.fail('nothing is asked'), { zh, wait: 60 }); assert.equal(seen.h1, zh ? cn : en, more); assert.ok(seen.title.startsWith(zh ? cn : en)); assert.ok(store(seen)); assert.equal(seen.banner, 'app-id=6760605721');
    }
    for (const width of [320, 375]) await open('badge-large', at + link + '&b=paws&n=100&u=' + 'a'.repeat(30), () => missing, { zh, width, text: 2 });
  });
  // SR-5: the page behind an event's link. The phone's day is fixed, so the year is left out where it should be. Times are Singapore's.
  const EVENT = '/share.html?k=event&id=3F2504E0-4F89-41D3-9A0C-0305E82C3301&c=club123456', sg = t => Date.parse(`2027-01-${t}:00+08:00`), DAY = sg('05T09:00');
  const happening = (event = {}, club = {}) => json({ success: true, club: { id: 'club123456', name: 'East Coast Paws', joinMode: 'open', petKind: 'dogs', photoURL: HOST + 'p4', coverURL: HOST + 'p2', memberCount: 12, ...club },
    event: event && { clubId: 'club123456', clubName: 'East Coast Paws', clubPhotoURL: HOST + 'p4', isVerified: false, title: 'Sunday walk by the sea', startsAt: sg('10T08:00'), endsAt: sg('10T10:00'), cancelled: false, gone: false,
      zone: 'Asia/Singapore', timeMoved: false, placeForMembers: false, place: 'East Coast Park', placeArea: 'Marine Parade', going: { people: 24, dogs: 19 }, ...event } });
  const forMembers = { placeForMembers: true, place: null, placeArea: null, going: undefined };
  const eventAnswer = (answer, bad = {}) => url => { const id = url.split('/').pop(); return bad[id] || PHOTOS[id] || (url.includes('clubPublic') ? answer : missing); };
  const facts = page => page.evaluate(() => { const on = e => e && e.checkVisibility() ? e.innerText : ''; return { state: on(document.querySelector('.state')), when: on(document.querySelector('.when')), rest: [...document.querySelectorAll('.facts p:not(.when)')].map(e => e.innerText), club: on(document.querySelector('.club')).trim(),
    struck: !!document.querySelector('.when s'), by: on(document.getElementById('momentBy')), faces: [...document.querySelectorAll('.club img, .club i')].map(e => e.tagName).join(), photo: document.querySelector('#moment').checkVisibility() ? document.getElementById('momentPhoto').src.slice(-2) : '' }; });
  const onDay = (day = DAY, zone = 'Asia/Singapore') => ({ day, zone });
  both('SR-5 an event anyone may join: name, time, place, who is going and the club', async (zh, at) => {
    const seen = await open('event-open', at + EVENT, eventAnswer(happening()), { zh, ...onDay() }, async page => {
      assert.deepEqual(await facts(page), { state: '', when: zh ? '1 月 10 日周日，上午 8:00 至 10:00' : 'Sun 10 Jan, 8:00 to 10:00 AM', rest: ['East Coast Park', zh ? '24 人 · 19 只狗狗参加' : '24 people · 19 dogs going'], club: 'East Coast Paws', struck: false, by: zh ? 'PawConnect 上的活动' : 'An event on PawConnect', faces: 'IMG', photo: 'p2' });
      assert.equal(await page.locator('.club').getAttribute('href'), '?k=club&id=club123456'); assert.ok((await page.locator('.club').boundingBox()).height >= 44);
      await page.click('.club'); await page.waitForURL(/k=club&id=club123456/); await page.waitForFunction(() => document.getElementById('headline').textContent === 'East Coast Paws');
    });
    assert.ok(seen.calls.some(u => u.includes('clubPublic?clubId=club123456&postId=3F2504E0-4F89-41D3-9A0C-0305E82C3301&share=1')));
  });
  both('SR-5 a club that approves its members: never the place or who is going, even if the server sent them', async (zh, at) => {
    const place = zh ? '加入俱乐部后可查看地点。' : 'Join the club to see the place.', approval = { joinMode: 'approval', area: 'Marine Parade' };
    // The last three: an answer that doesn't say it clearly counts as members only.
    for (const [event, day, rest, club = approval] of [[forMembers, DAY, [place]], [{ placeForMembers: true }, DAY, [place]], [{ ...forMembers, cancelled: true }, DAY, []], [forMembers, sg('10T10:00'), []],
      [{ placeForMembers: undefined }, DAY, [place]], [{ placeForMembers: false }, DAY, [place]], [{ placeForMembers: undefined }, DAY, [place], { ...approval, joinMode: undefined }]]) await open('event-members', at + EVENT, eventAnswer(happening(event, club)), { zh, ...onDay(day) }, async page => {
      assert.deepEqual((await facts(page)).rest, rest); assert.ok(!/East Coast Park|Marine Parade|24|19/.test(await page.evaluate(() => document.documentElement.outerHTML.replaceAll(location.origin, '').replace(/<(script|style)[\s\S]*?<\/\1>/g, '')).then(h => h.replace(/<svg[\s\S]*?<\/svg>|(width|height)="\d+"/g, ''))), 'nowhere on the page');
    });
  });
  both('SR-5 one line of state: new time, cancelled, over, and cancelled wins', async (zh, at) => {
    const w = zh ? { moved: '时间已更改', off: '已取消', over: '活动已结束。' } : { moved: 'New time', off: 'Cancelled', over: 'This event is over.' }, later = sg('10T10:00');
    for (const [event, day, state, numbers] of [[{ timeMoved: true }, DAY, w.moved, true], [{ cancelled: true, timeMoved: true }, DAY, w.off, false], [{ timeMoved: true }, later, w.over, false], [{ cancelled: true }, later, w.off, false],
      [{ endsAt: null }, sg('10T10:59'), '', true], [{ endsAt: null }, sg('10T11:00'), w.over, false]]) await open('event-state', at + EVENT, eventAnswer(happening(event)), { zh, ...onDay(day) }, async page => {
      const f = await facts(page); assert.equal(f.state, state); assert.equal(f.struck, state === w.off); assert.equal(f.rest.length, numbers ? 2 : 1); assert.equal(await page.locator('.state').count(), state ? 1 : 0); assert.ok(await page.isVisible('#open'), 'the button stays');
      if (state) assert.ok(await page.evaluate(() => document.querySelector('.state').nextElementSibling.id === 'headline'), 'heard before the name');
    });
  });
  both('SR-5 the time, on the event’s own clock', async (zh, at) => {
    const t = (a, b, en, cn, more = {}) => ({ event: { startsAt: a, endsAt: b, ...more.event }, when: zh ? cn : en, ...onDay(more.day, more.zone) });
    const cases = [t(sg('10T11:00'), sg('10T13:00'), 'Sun 10 Jan, 11:00 AM to 1:00 PM', '1 月 10 日周日，上午 11:00 至 下午 1:00'), t(sg('10T08:00'), null, 'Sun 10 Jan, 8:00 AM', '1 月 10 日周日，上午 8:00'), t(sg('10T08:00'), sg('10T07:00'), 'Sun 10 Jan, 8:00 AM', '1 月 10 日周日，上午 8:00'),
      t(sg('16T09:00'), sg('17T17:00'), 'Sat 16 Jan, 9:00 AM to Sun 17 Jan, 5:00 PM', '1 月 16 日周六上午 9:00 至 1 月 17 日周日下午 5:00'), t(sg('10T08:00'), sg('10T10:00'), 'Sun 10 Jan 2027, 8:00 to 10:00 AM', '2027 年 1 月 10 日周日，上午 8:00 至 10:00', { day: Date.parse('2026-12-29T00:00:00Z') }),
      t(sg('10T19:00'), sg('10T20:30'), 'Sun 10 Jan, 7:00 to 8:30 PM, Singapore time', '1 月 10 日周日，晚上 7:00 至 8:30（新加坡时间）', { zone: 'Europe/London' }), t(sg('10T19:00'), sg('10T20:30'), 'Sun 10 Jan, 7:00 to 8:30 PM', '1 月 10 日周日，晚上 7:00 至 8:30', { zone: 'Asia/Kuala_Lumpur' }),
      t(sg('10T19:00'), null, 'Sun 10 Jan, 7:00 PM', '1 月 10 日周日，晚上 7:00', { event: { zone: null } }), t(sg('10T19:00'), null, 'Sun 10 Jan, 7:00 PM', '1 月 10 日周日，晚上 7:00', { event: { zone: 'Not/A_Zone' } }), t(sg('10T00:30'), null, 'Sun 10 Jan, 12:30 AM', '1 月 10 日周日，凌晨 12:30'), t(sg('10T12:00'), null, 'Sun 10 Jan, 12:00 PM', '1 月 10 日周日，下午 12:00'),
      t(sg('11T03:00'), null, 'Sun 10 Jan, 2:00 PM, New York time', '1 月 10 日周日，下午 2:00（New York 时间）', { event: { zone: 'America/New_York' } })];
    for (const c of cases) await open('event-time', at + EVENT, eventAnswer(happening(c.event)), { zh, day: c.day, zone: c.zone, width: 375 }, async page => { assert.equal((await facts(page)).when.replace(/\s*\n\s*/g, zh ? '' : ' ').replace(/至\s*/g, '至 '), c.when); });
  });
  both('SR-5 who is going, in the club’s own words', async (zh, at) => {
    for (const [going, kind, en, cn] of [[{ people: 1, dogs: 1 }, 'dogs', '1 person · 1 dog going', '1 人 · 1 只狗狗参加'], [{ people: 3, dogs: 2 }, 'cats', '3 people · 2 cats going', '3 人 · 2 只猫猫参加'], [{ people: 3, dogs: 1 }, 'all', '3 people · 1 pet going', '3 人 · 1 只宠物参加'], [{ people: 5, dogs: 0 }, 'dogs', '5 people going', '5 人参加'], [{ people: 0, dogs: 0 }, 'dogs', undefined, undefined], [undefined, 'dogs', undefined, undefined]])
      await open('event-going', at + EVENT, eventAnswer(happening({ going }, { petKind: kind })), { zh, ...onDay() }, async page => assert.equal((await facts(page)).rest[1], zh ? cn : en));
  });
  both('SR-5 the picture: cover, else the club’s photo without the same face again, else the town', async (zh, at) => {
    for (const [club, bad, photo, faces, shape] of [[{}, {}, 'p2', 'IMG', 16 / 9], [{ coverURL: null }, {}, 'p4', '', 1], [{}, { p2: missing }, 'p4', '', 1], [{}, { p4: missing }, 'p2', 'I', 16 / 9], [{}, { p2: missing, p4: 'offline' }, '', 'I'], [{ coverURL: null, photoURL: null }, {}, '', 'I'], [{ coverURL: 'https://example.com/a.jpg', photoURL: 'https://example.com/b.jpg' }, {}, '', 'I']])
      await open('event-picture', at + EVENT, eventAnswer(happening('photoURL' in club ? { clubPhotoURL: club.photoURL } : {}, club), bad), { zh, ...onDay() }, async page => { const f = await facts(page); assert.equal(f.photo, photo); assert.equal(f.faces, faces); assert.equal(await page.isVisible('#chip'), !photo);
        if (shape) { const b = await page.locator('.photo').boundingBox(); assert.ok(Math.abs(b.height - Math.min(b.width / shape, .46 * 667)) < 1.5, 'as on the club’s own page, never more than 46% of the screen'); } });
  });
  both('SR-5 gone, or the club closed or hidden: no name, no club, no photo', async (zh, at) => {
    const closed = json({ error: 'This club no longer exists.' }, 404);
    for (const answer of [json({ success: true, club: { name: 'East Coast Paws', joinMode: 'approval', coverURL: HOST + 'p2' }, event: { postId: 'x', cancelled: false, gone: true } }), closed, happening(null)]) {
      const seen = await open('event-gone', at + EVENT, eventAnswer(answer), { zh, ...onDay() }); assert.equal(seen.h1, zh ? '这个活动已不在这里' : "This event isn't here any more"); assert.ok(seen.text.includes(zh ? '它已被删除，或所属俱乐部已关闭或隐藏。' : 'It was deleted, or its club is closed or hidden.'));
      assert.ok(!/East Coast|Sunday/.test(seen.text + seen.title)); assert.ok(!inApp(seen)); assert.ok(store(seen)); assert.equal(seen.images, 1); assert.equal(seen.banner, 'app-id=6760605721');
    }
  });
  both('SR-5 before our server knows "share", and when it is busy: nothing untrue', async (zh, at) => {
    // An open club's event without the new fields: shown, without "New time". A club that approves its members: "no event" says nothing, so the plain card.
    await open('event-old-server', at + EVENT, eventAnswer(happening({ zone: undefined, timeMoved: undefined, placeForMembers: undefined })), { zh, ...onDay() }, async page => { const f = await facts(page); assert.equal(f.state, ''); assert.equal(f.rest[0], 'East Coast Park'); assert.match(f.when, /8:00/); });
    for (const answer of [happening(null, { joinMode: 'approval' }), json({ success: true, club: { name: 'East Coast Paws' } }), broken, json({}, 429), missing, 'offline', json(null), happening({ title: '' }), happening({ startsAt: null }), 'slow']) {
      const seen = await open('event-plain', at + EVENT, eventAnswer(answer), { zh, ...onDay(), wait: answer === 'slow' ? 2900 : 350 });
      assert.equal(seen.h1, zh ? '朋友分享了一个活动' : 'A friend shared an event'); assert.ok(seen.text.includes(zh ? '在 PawConnect 中打开，看看活动时间。' : 'Open it in PawConnect to see when it is.')); assert.ok(inApp(seen)); assert.ok(!seen.text.includes('East Coast'));
    }
    const cut = await open('event-cut', at + '/share.html?k=event&id=3F2504E0-4F89-41D3-9A0C-0305E82C3301', () => assert.fail('nothing is asked'), { zh }); assert.equal(cut.h1, zh ? '此链接不完整' : "This link isn't complete");
  });
  both('SR-5 long names, small phones and twice the text: nothing cut, no time broken, nothing sideways', async (zh, at) => {
    const name = zh ? '新年小型犬与害羞救援犬早餐散步，还有一个长长的活动名称' : 'New Year breakfast walk for small dogs and shy rescues', span = { startsAt: sg('16T09:00'), endsAt: sg('17T17:00') };
    for (const width of [320, 375]) for (const text of [1, 2]) for (const more of [span, { ...span, cancelled: true }, { startsAt: sg('10T11:00'), endsAt: sg('10T13:00') }, {}]) for (const zone of ['Asia/Singapore', 'Europe/London'])
      await open('event-long', at + EVENT, eventAnswer(happening({ title: name, place: 'Bishan–Ang Mo Kio Park, Pond Gardens', ...more })), { zh, width, text, ...onDay(DAY, zone) }, async page => {
        assert.equal(await page.innerText('#headline').then(x => x.replace(/\s+/g, ' ')), name);
        assert.deepEqual(await page.evaluate(() => { const bad = [], x = document.createTreeWalker(document.querySelector('.when'), 4), rows = (n, from, to) => { const g = document.createRange(); g.setStart(n, from); g.setEnd(n, to); return new Set([...g.getClientRects()].map(q => Math.round(q.top))).size; };
          for (let n; (n = x.nextNode());) for (const m of n.data.matchAll(/(凌晨|上午|下午|晚上) \d+:\d+|\d+:\d+ (AM|PM)/g)) if (rows(n, m.index, m.index + m[0].length) > 1) bad.push(m[0]);
          for (const e of document.querySelectorAll('.when span, .facts p, .club, #headline, #open')) { const q = e.getBoundingClientRect(); if (q.left < 0 || q.right > innerWidth + .5) bad.push(e.textContent); } return bad; }), []);
        const going = page.locator('.going'); if (await going.count()) assert.ok(!/·\s*$/m.test(await going.innerText()) && !/^\s*·/m.test(await going.innerText()), 'no dot at the end of a line');
      });
  });
  both('SR-5 next year, and a far city, at larger text: a line may break before the end or after the year, never inside a time', async (zh, at) => {
    const far = Date.parse('2028-02-29T10:00:00+08:00'), day = Date.parse('2028-03-01T10:00:00+08:00'), kl = 'Asia/Kuala_Lumpur';
    for (const width of [320, 375]) for (const text of [1, 1.5, 2]) for (const club of [{}, { joinMode: 'approval' }]) for (const [event, zone] of [[{ startsAt: far, endsAt: far + 90 * 6e4 }], [{ startsAt: far, endsAt: day }], [{ startsAt: far, endsAt: null, cancelled: true }], [{ startsAt: sg('10T10:00'), endsAt: sg('10T11:30') }], [{ startsAt: far, endsAt: day, zone: 'America/Argentina/Buenos_Aires' }, kl]])
      await open('event-year-' + width + '-' + text, at + EVENT, eventAnswer(happening({ ...event, ...(club.joinMode && forMembers) }, club)), { zh, width, text, wait: 120, ...onDay(DAY, zone) }, async page => {
        const bad = await page.evaluate(w => { const bad = [], x = document.createTreeWalker(document.querySelector('.when'), 4);
          for (let n; (n = x.nextNode());) for (const m of n.data.matchAll(/(凌晨|上午|下午|晚上) \d+:\d+|\d+:\d+ (AM|PM)|\d+ 月 \d+ 日周./g)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const q = [...g.getClientRects()]; if (new Set(q.map(b => Math.round(b.top))).size > 1) bad.push(m[0]); }
          for (const e of document.querySelectorAll('.when, .when span')) { const q = e.getBoundingClientRect(); if (q.left < 21.5 || q.right > w - 21.5) bad.push(e.textContent + ' ' + q.right); } return bad; }, width);
        assert.deepEqual(bad, [], `${width} x${text} ${JSON.stringify(event)}`);
      });
  });
  both('EV-1 a name in Chinese is set whole in the phone’s font, on a page in either language', async (zh, at) => {
    const font = page => page.evaluate(() => { const c = getComputedStyle(document.getElementById('headline')); return [c.fontFamily.split(',')[0], c.fontWeight, c.letterSpacing, (parseFloat(c.lineHeight) / parseFloat(c.fontSize)).toFixed(2)]; }), phones = ['system-ui', '650', 'normal', '1.12'];
    const is = async (address, answer, h1, more = {}) => { let got; const seen = await open('font', at + address, answer, { zh, ...more }, async page => { got = await font(page); }); assert.equal(seen.h1, h1); return got; };
    for (const name of ['周日海边散步', 'East Coast 海边散步']) {
      assert.deepEqual(await is(EVENT, eventAnswer(happening({ title: name })), name, onDay()), phones);
      assert.deepEqual(await is(CLUB, () => club({ name }), name), phones);
      assert.deepEqual(await is(PLACE, () => json({ fields: { name: s(name) } }), name), phones);
    }
    assert.notDeepEqual(await is(EVENT, eventAnswer(happening()), 'Sunday walk by the sea', onDay()), phones);
  });
  both('EV-2, EV-4 a long club name starts beside its photo, and an event’s name has one size on a computer', async (zh, at) => {
    await open('event-club-long', at + EVENT, eventAnswer(happening({ clubName: 'The East Coast Morning Paws and Slow Walkers Club' }, { name: 'The East Coast Morning Paws and Slow Walkers Club' })), { zh, width: 320, ...onDay() }, async page => {
      const n = await page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector('.club span')); return { lines: [...g.getClientRects()].map(q => q.left), photo: document.querySelector('.club img').getBoundingClientRect().right }; });
      assert.ok(n.lines.length > 1); for (const left of n.lines) assert.ok(Math.abs(left - n.photo - 8) < 1, JSON.stringify(n));
    });
    for (const club of [{}, { coverURL: null, photoURL: null }]) await open('event-computer' + (club.photoURL === null ? '-plain' : ''), at + EVENT, eventAnswer(happening(club.photoURL === null ? { clubPhotoURL: null } : {}, club)), { zh, width: 1280, height: 800, touch: false, agent: MAC, ...onDay() }, async page => assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('headline')).fontSize), '40px'));
  });
  both('SR-5 a slow picture moves nothing', async (zh, at) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 553 }, userAgent: IPHONE, isMobile: true, hasTouch: true, timezoneId: 'Asia/Singapore' });
    try { const page = await context.newPage(); let send; const late = new Promise(ok => { send = ok; });
      await page.route(u => u.origin !== base, async r => { const url = r.request().url(); if (/\/p\d$/.test(url)) { await late; return r.fulfill(PHOTOS[url.slice(-2)]); } return r.fulfill(eventAnswer(happening())(url)); });
      await page.goto(base + at + EVENT, { waitUntil: 'commit' }); await page.locator('.facts').waitFor(); await page.waitForTimeout(2700); const y = async () => (await page.locator('#open').boundingBox()).y, before = await y(); assert.ok(await page.evaluate(() => !document.getElementById('card').classList.contains('pending')));
      send(); await page.waitForFunction(() => document.getElementById('momentPhoto').naturalWidth > 0); assert.equal(await y(), before);
    } finally { await context.close(); }
  });
  // SR-4, point 13. `away` and `back` are what Safari tells the page when the app, or another tab, comes in front.
  const GROUP = '/share.html?k=group&code=aB3dE5gH7jK9', WHO = '/share.html?k=profile&id=user123456', said = zh => zh
    ? { none: '没有打开？先获取应用，再回到这里，重新点击按钮。', older: '没有打开？先获取或更新应用，再回到这里，重新点击按钮。', back: '装好了？点击按钮，在应用中查看。', phone: 'PawConnect 是 iPhone 应用。请在 iPhone 上打开此链接。', see: '在 App Store 查看' }
    : { none: 'Nothing opened? Get the app, then come back and tap the button again.', older: 'Nothing opened? Get or update the app, then come back and tap the button again.', back: 'Installed it? Tap the button to see this in the app.', phone: 'PawConnect is an iPhone app. Open this link on your iPhone.', see: 'See it on the App Store' };
  const turn = (page, state) => page.evaluate(v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, state);
  const away = page => turn(page, 'hidden'), back = page => turn(page, 'visible');
  const end = page => page.evaluate(() => { const on = id => document.getElementById(id).checkVisibility() && document.getElementById(id).getBoundingClientRect().height > 0; return { open: on('open'), line: on('noapp'), badge: on('helpbadge'), help: document.getElementById('help').innerText, old: on('get') || on('getMoment') || on('momentNote') }; });
  const stay = page => page.evaluate(() => addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); }));   // the tap counts, but nothing opens
  const quietEnd = { open: true, line: true, badge: false, help: '', old: false };
  both('SR-4 13 every page a friend can look at ends in one button and one line', async (zh, at) => {
    for (const address of [POST, POST.replace('=post', '=zoomie'), '/share.html?k=pet&id=pet12345', WHO, '/share.html?k=milestone&id=pet12345', PLACE, CLUB, EVENT, GROUP]) for (const answer of ['slow', broken])
      await open('one-end', at + address, () => answer, { zh, width: 320 }, async page => {
        assert.deepEqual(await end(page), quietEnd, address);
        const line = page.locator('#noapp'); assert.equal((await line.innerText()).replace(/\s+/g, ' ').trim(), quiet(zh)); assert.match(await line.getAttribute('href'), zh ? /apps\.apple\.com.*pc_web_share_zh/ : /apps\.apple\.com.*pc_web_share&/);
        const [button, below] = [await page.locator('#open').boundingBox(), await line.boundingBox()]; assert.ok(Math.abs(below.y - button.y - button.height - 4) < 1 && below.height >= 44 && button.height >= 44, 'just under the button, easy to tap');
      });
    for (const address of ['/share.html?k=join&code=K7M4QX2P', '/share.html?k=walk&id=walk12345', '/share.html?k=club&id=!', '/share.html?k=group&code=!', '/share.html'])
      await open('other-end', at + address, () => broken, { zh }, async page => { const e = await end(page); assert.ok(!e.line && !e.badge && !e.help && await page.isVisible('#get'), address); });
  });
  both('SR-4 13 nothing opened: the help comes 1.5 seconds after the tap, the button stays, and it goes when the page is left', async (zh, at) => {
    await open('nothing-opened', at + POST, url => url.includes('/posts/') ? post : missing, { zh }, async page => {
      await stay(page); const before = await page.locator('#open').boundingBox(), y = () => page.evaluate(() => scrollY), top = await y(), from = page.url();
      await page.click('#open'); await page.waitForTimeout(1000); assert.deepEqual(await end(page), quietEnd, 'not yet');
      await page.waitForTimeout(900); assert.deepEqual(await end(page), { open: true, line: false, badge: true, help: said(zh).none, old: false });
      const after = await page.locator('#open').boundingBox(); assert.ok(Math.abs(after.y + await y() - before.y - top) < 1, 'the button moved'); assert.equal(await page.getAttribute('#help', 'role'), 'status');
      await page.waitForTimeout(2500); assert.equal(page.url(), from, 'never sent to the App Store');
      await away(page); await back(page); assert.deepEqual(await end(page), quietEnd, 'after leaving');
      await page.click('#open'); await page.waitForTimeout(300); await away(page); await page.waitForTimeout(1500); await back(page); assert.deepEqual(await end(page), quietEnd, 'the app opened: no help');
    });
  });
  both('SR-4 13 back from the App Store', async (zh, at) => {
    for (const address of [POST, CLUB]) await open('installed', at + address, () => broken, { zh }, async page => {
      await stay(page); await page.click('#noapp'); await away(page); await back(page); const e = await end(page); assert.equal(e.help, said(zh).back, address); assert.ok(e.open && !e.badge && !e.line);
      await page.goto('about:blank'); await page.goBack(); await page.waitForTimeout(300); assert.equal((await end(page)).help, said(zh).back, 'Safari let the page go meanwhile');
      await page.reload(); await page.waitForTimeout(300); assert.deepEqual(await end(page), quietEnd, 'reloaded by hand');
    });
  });
  both('SR-4 13 club and group: the help is there on every return after a tap', async (zh, at) => {
    for (const address of [CLUB, EVENT, GROUP]) await open('older-app', at + address, () => broken, { zh }, async page => {
      const help = { open: true, line: false, badge: true, help: said(zh).older, old: false };
      await stay(page); await away(page); await back(page); assert.deepEqual(await end(page), quietEnd, 'nobody tapped');
      await page.click('#open'); await page.waitForTimeout(200); await away(page); await back(page); assert.deepEqual(await end(page), help, address);
      await away(page); await back(page); assert.deepEqual(await end(page), help, 'it stays');
      await page.click('#helpbadge'); await away(page); await back(page); assert.deepEqual(await end(page), help, 'also after the App Store');
    });
  });
  both('SR-4 13 Safari drops the page while the person is away, and loads it again', async (zh, at) => {
    for (const [address, tap, help] of [[POST, '#noapp', said(zh).back], [CLUB, '#noapp', said(zh).back], [CLUB, '#open', said(zh).older], [EVENT, '#open', said(zh).older], [GROUP, '#open', said(zh).older], [POST, '#open', '']]) await open('dropped', at + address, () => broken, { zh }, async page => {
      await stay(page); await page.click(tap); await page.waitForTimeout(200); await away(page); await page.reload(); await page.waitForTimeout(300);
      assert.equal((await end(page)).help, help, address + tap);
      await page.reload(); await page.waitForTimeout(300); assert.deepEqual(await end(page), quietEnd, 'then reloaded by hand');
    });
  });
  both('SR-4 13 a computer and Android have no button; an iPad does, also when it says it is a Mac', async (zh, at) => {
    for (const [agent, touch] of [[MAC, false], [ANDROID, true]]) for (const address of [POST, CLUB]) await open(touch ? 'android' : 'computer', at + address, () => broken, { zh, agent, touch }, async page => {
      assert.deepEqual(await end(page), { open: false, line: true, badge: false, help: said(zh).phone, old: false }); assert.equal(await page.innerText('#noapp'), said(zh).see); assert.equal(await page.isVisible('.hint'), false);
      const [say, see] = [await page.locator('#help').boundingBox(), await page.locator('#noapp').boundingBox()]; assert.ok(see.y >= say.y + say.height, 'the sentence first');
    });
    await open('ipad', at + POST, () => broken, { zh, agent: MAC }, async page => {
      const points = await page.evaluate(() => navigator.maxTouchPoints); if (points > 1) return assert.deepEqual(await end(page), quietEnd);
      await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 })); await page.reload(); await page.waitForTimeout(300); assert.deepEqual(await end(page), quietEnd);
    });
  });
  both('SR-4 13 gone after a tap: no help, no button', async (zh, at) => {
    await open('gone-late', at + PLACE, () => missing, { zh }, async page => { const e = await end(page); assert.ok(!e.open && !e.line && !e.badge && !e.help && await page.isVisible('#getMoment')); });
  });
  both('W-02 join a pet: the code and the steps', async (zh, at) => {
    const seen = await open('join', at + '/share.html?k=join&code=K7M4QX2P', undefined, { zh });
    assert.ok(seen.links.includes('pawconnect://join?code=K7M4QX2P')); assert.match(seen.text, /K7M4QX2P/); assert.ok(store(seen));
  });
  both('P1-06 club: name, picture, size and area', async (zh, at) => {
    const seen = await open('club', at + CLUB, () => club({ coverURL: MEDIA }), { zh });
    assert.equal(seen.h1, 'Shiba Club SG'); assert.ok(seen.text.includes(zh ? '1284 名成员 · Bishan' : '1,284 members · Bishan')); assert.ok(seen.links.includes('pawconnect://club?id=club123456')); assert.ok(store(seen)); assert.ok(seen.images >= 1);
    const plain = await open('club-no-picture', at + CLUB, () => club({ photoURL: 'https://evil.example/x.webp', memberCount: 1 }), { zh });
    assert.ok(plain.text.includes(quiet(zh)));
    assert.equal(plain.h1, 'Shiba Club SG'); assert.ok(plain.text.includes(zh ? '1 名成员 ·' : '1 member ·')); assert.ok(!plain.calls.some(c => c.includes('evil')));
    // 404 is also the answer for a club that is unlisted or not active, so it never says the club is gone; 429 is the hourly limit.
    for (const answer of [() => missing, () => json({ error: 'Too many requests.' }, 429), () => broken, () => 'offline']) { const s1 = await open('club-unknown', at + CLUB, answer, { zh }); assert.equal(s1.h1, zh ? '朋友分享了一个俱乐部' : 'A friend shared a club'); assert.ok(inApp(s1)); }
  });
  for (const zh of [false, true]) test('W-10 owner invitation: a failing server still shows the code' + (zh ? ' (Chinese)' : ''), async () => {
    for (const [why, answer] of [['500', () => broken], ['429', () => json({}, 429)], ['html', () => ({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' })], ['offline', () => 'offline']]) {
      const seen = await open('invite-' + why, '/invite.html?c=K7Q4MZ', answer, { zh });
      assert.match(seen.text, /K7Q4 MZ/, why); assert.equal(seen.h1, zh ? '暂时无法查看邀请' : "We couldn't check your invitation", why); assert.ok(seen.text.indexOf(zh ? '请重试，或在 App 里输入邀请码。' : 'Try again, or type the code in the app.') < seen.text.indexOf('K7Q4 MZ'), 'the reason comes first'); assert.ok(seen.links.includes(zh ? '重试' : 'Try again'), why); assert.ok(seen.links.includes('pawconnect://invite?c=K7Q4MZ'), why); assert.ok(seen.text.includes(zh ? '从 App Store 下载' : 'Get PawConnect from the App Store'), why);
    }
    const silent = await open('invite-silent', '/invite.html?c=K7Q4MZ', () => 'slow', { zh, wait: 5400 });
    assert.match(silent.text, /K7Q4 MZ/); assert.ok(silent.links.includes(zh ? '重试' : 'Try again'));
    const again = await open('invite-again', '/invite.html?c=K7Q4MZ', (u, n) => n === 1 ? broken : invite, { zh }, async page => { await page.click('#retry'); await page.waitForTimeout(300); });
    assert.equal(again.h1, zh ? '你在 PawConnect 的页面已准备好' : 'Your page on PawConnect is ready'); assert.ok(!/Try again, or|请重试，或/.test(again.text));
    assert.match(again.text, /Happy Paws Grooming/); assert.match(again.text, /2027|2026/); assert.ok(!again.links.includes(zh ? '重试' : 'Try again'));
    const none = await open('invite-404', '/invite.html?c=K7Q4MZ', () => missing, { zh }); assert.ok(!/K7Q4 MZ/.test(none.text)); assert.ok(!none.links.includes(zh ? '重试' : 'Try again'));
  });

  // W-07 point 6. Every visible piece of text against the colour really behind it.
  const contrast = page => page.evaluate(() => {
    document.querySelectorAll('details').forEach(d => { d.open = true; });
    const parse = c => { const n = c.match(/[\d.]+/g).map(Number); return [n[0], n[1], n[2], n[3] === undefined ? 1 : n[3]]; };
    const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
    const lum = c => { const f = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
    const bad = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let count = 0;
    while (walker.nextNode()) {
      const node = walker.currentNode, e = node.parentElement;
      if (!node.data.trim() || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName) || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('.skip')) continue;
      const layers = []; for (let x = e; x; x = x.parentElement) { const b = parse(getComputedStyle(x).backgroundColor); if (b[3]) layers.push(b); if (b[3] === 1) break; }
      let back = [255, 255, 255, 1]; for (const l of layers.reverse()) back = over(l, back);
      const text = over(parse(getComputedStyle(e).color), back), a = lum(text), b = lum(back), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      count++; if (ratio < 4.5) bad.push(`${ratio.toFixed(2)} ${e.tagName}.${e.className} "${node.data.trim().slice(0, 30)}"`);
    }
    for (const e of document.querySelectorAll('input[placeholder],textarea[placeholder]')) {   // hints are not text nodes
      if (!e.checkVisibility()) continue;
      const a = lum(over(parse(getComputedStyle(e, '::placeholder').color), parse(getComputedStyle(e).backgroundColor))), b = lum(parse(getComputedStyle(e).backgroundColor)), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      count++; if (ratio < 4.5) bad.push(`${ratio.toFixed(2)} hint "${e.placeholder.slice(0, 30)}"`);
    }
    return { bad: [...new Set(bad)], count, back: getComputedStyle(document.body).backgroundColor };
  });
  both('A card with a picture: one button and its line, readable, on the first screen', async (zh, at) => {
    for (const [address, answer] of [[CLUB, () => club({ coverURL: MEDIA })], [POST, url => url.includes('/posts/') ? post : missing]]) await open('one-button', at + address, answer, { zh }, async page => {
      const look = id => page.locator(id).evaluate(e => { const c = getComputedStyle(e); return [c.backgroundColor, c.color].join(' '); });
      assert.equal(await look('#open'), 'rgb(190, 73, 58) rgb(255, 255, 255)');
      const line = await page.locator('#noapp').boundingBox(); assert.ok(line.y + line.height <= 667, `${address}: the line ends at ${line.y + line.height}`);
    });
  });
  both('Report a problem: "On this page" is the same closed list as on Privacy', async (zh, at) => {
    const seen = [];
    for (const page of ['report-a-problem', 'privacy']) await open('toc', `${at}/${page}.html`, undefined, { zh }, async p => seen.push(await p.locator('.toc summary').evaluate(e => {
      const c = getComputedStyle(e), nav = e.closest('.toc').getBoundingClientRect(); return [e.parentElement.open, c.paddingLeft, c.font, c.letterSpacing, c.color, nav.left, nav.height, e.textContent].join('|'); })));
    assert.equal(seen[0], seen[1]); assert.match(seen[0], /^false\|/);
  });
  both('The header stays on one line at the ordinary text size', async (zh, at) => {
    for (const width of [320, 360, 361, 375, 390, 430]) await open('header', at + '/support.html', undefined, { zh, width }, async page => {
      const box = await page.locator('.pc-header').boundingBox(); assert.ok(box.height < 70, `${width}: ${box.height}`);
    });
  });
  both('The language link is level with the logo, and never touches it at large text', async (zh, at) => {
    for (const address of ['/share.html?k=group&code=aB3dE5gH7jK9', '/recovery.html?t=madeup']) for (const [width, scale] of [[375, 1], [320, 1], [375, 1.5], [320, 1.5], [320, 2]]) await open(`top-${width}-${scale}`, at + address, () => address.startsWith('/rec') ? pet() : missing, { zh, width }, async page => {
      await page.evaluate(k => { for (const [e, size] of [...document.querySelectorAll('.top *')].map(e => [e, parseFloat(getComputedStyle(e).fontSize)])) e.style.setProperty('font-size', size * k + 'px', 'important'); }, scale);
      const [logo, link] = [await page.locator('.brand').boundingBox(), await page.locator('#langlink').boundingBox()], level = Math.abs(logo.y + logo.height / 2 - link.y - link.height / 2) < 1;
      assert.ok(level ? link.x - logo.x - logo.width >= 12 : scale > 1 && link.y >= logo.y + logo.height, `${address} ${width} ${scale}: ${JSON.stringify([logo, link])}`);
    });
  });
  both('The finder\'s "Try again" keeps clear of the words above it', async (zh, at) => {
    await open('finder-busy', at + '/recovery.html?t=madeup', () => broken, { zh }, async page => {
      const [words, button] = [await page.locator('#errorText').boundingBox(), await page.locator('#retryButton').boundingBox()]; assert.ok(button.y - words.y - words.height >= 16, String(button.y - words.y - words.height));
    });
  });
  both('Large text: Help, legal and group pages never scroll sideways', async (zh, at) => {
    for (const address of ['/support.html', '/report-a-problem.html', '/privacy.html', '/terms.html', '/share.html?k=group&code=aB3dE5gH7jK9', '/invite.html?c=K7Q4MZ']) for (const [width, scale] of [[320, 1.2], [375, 1.35], [320, 2]])
      await open('large-text', address.startsWith('/invite') ? address : at + address, address.startsWith('/invite') ? () => broken : undefined, { zh, width }, async page => { const cut = await page.evaluate(k => {   // open() fails the test if the page is wider than the screen
        const all = [...document.querySelectorAll('body *')].map(e => [e, parseFloat(getComputedStyle(e).fontSize), getComputedStyle(e).lineHeight]);
        for (const [e, size, line] of all) { e.style.setProperty('font-size', size * k + 'px', 'important'); if (line !== 'normal') e.style.setProperty('line-height', (parseFloat(line) / size).toFixed(3), 'important'); }
        const skip = document.querySelector('.skip'), title = [...document.querySelectorAll('h1')].find(e => e.checkVisibility()), words = document.createRange(); words.selectNodeContents(title);
        const box = words.getBoundingClientRect(); return [box.left < 0 || box.right > innerWidth ? 'heading cut off' : '', skip && skip.getBoundingClientRect().bottom > 0 ? '"Skip to content" shows' : ''].filter(Boolean);
      }, scale); assert.deepEqual(cut, [], `${address} ${width} ${scale}`); });
  });
  const states = [];
  for (const at of ['', '/zh']) {
    for (const d of DOCS) states.push([d, `${at}/${d}.html`, () => missing, at]);
    states.push(['finder-lost', at + '/recovery.html?t=madeup', url => url.includes('reportPetFound') ? json({ ok: true }) : pet(), at, async page => { await page.click('#foundButton'); await page.fill('#foundMessage', 'Safe with me'); await page.click('#sendFound'); await page.waitForTimeout(200); }]);
    states.push(['finder-backup-only', at + '/recovery.html?t=madeup', () => pet({ primaryPhone: '', lostModeEnabled: false, photoURL: '' }), at, async page => { await page.click('#foundButton'); await page.click('#sendFound'); }]);
    states.push(['finder-no-location', at + '/recovery.html?t=madeup', url => url.includes('reportPetFound') ? json({ ok: true }) : pet(), at, async page => { await page.click('#foundButton'); await page.fill('#foundMessage', 'Safe with me'); await page.check('#shareLocation'); await page.click('#sendFound'); await page.waitForFunction(() => document.querySelector('#foundStatus').textContent); }]);
    states.push(['finder-off', at + '/recovery.html?t=madeup', () => missing, at]);
    states.push(['finder-busy', at + '/recovery.html?t=madeup', () => broken, at]);
  }
  for (const [name, address, answer, at, act] of states) test(`W-07 ${name}${at ? ' (Chinese)' : ''}: Light and Dark`, async () => {
    for (const dark of [false, true]) for (const width of [320, 375]) {
      let found;
      await open(`${name}${width === 320 ? '-320' : ''}`, address, answer, { zh: !!at, dark, width }, async page => { if (shots && act) await page.screenshot({ path: path.join(shots, `${name}${width === 320 ? '-320' : ''}-first${at ? '-zh' : ''}${dark ? '-dark' : ''}.png`) }); if (act) await act(page); found = await contrast(page); });
      assert.equal(found.back, dark ? 'rgb(23, 18, 17)' : 'rgb(255, 248, 244)'); assert.ok(found.count > 3); assert.deepEqual(found.bad, [], `${dark ? 'dark' : 'light'} ${width}`);
    }
  });
  test('W-07 the home, marketing and share pages stay light on a dark phone', async () => {
    for (const address of ['/', '/zh/', '/pawai/', '/share.html?k=group&code=aB3dE5gH7jK9']) await open('light', address, () => 'offline', { dark: true, zh: address.startsWith('/zh') }, async page => {
      assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(255, 248, 244)', address);
      assert.equal(await page.evaluate(() => document.querySelectorAll('link[href*="app-pages.css"]').length), 0, address);
    });
  });
  test('For business: the photo buttons can always be seen on a phone, and appear on hover or focus with a mouse', async () => {
    for (const phone of [true, false]) {
      const context = await browser.newContext(phone ? { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } }), page = await context.newPage();
      try {
        // The Photos page sits behind the shop's sign-in, so its markup (business.js, photos()) is put on a page with the real stylesheet.
        await page.goto(base + '/404.html');
        await page.setContent(`<link rel="stylesheet" href="${base}/business/business.css"><button id="away">x</button><div class="photos"><div class="photo"><div class="tools"><button>Make cover</button><button>Remove</button></div></div></div>
          <div class="thumbs"><div class="photo"><div class="tools"><button>Remove</button></div></div></div>`, { waitUntil: 'load' });
        await page.addStyleTag({ content: '.tools { transition: none !important; }' });
        const seen = where => page.evaluate(w => getComputedStyle(document.querySelector(w + ' .tools')).opacity, where);
        assert.equal(await seen('.photos'), phone ? '1' : '0'); assert.equal(await seen('.thumbs'), '1');
        if (phone) continue;
        await page.hover('.photos .photo'); assert.equal(await seen('.photos'), '1', 'hover');
        await page.hover('#away'); assert.equal(await seen('.photos'), '0', 'pointer gone');
        await page.focus('.photos .tools button'); assert.equal(await seen('.photos'), '1', 'keyboard');
      } finally { await context.close(); }
    }
  });
  test('Home on an upright screen: the still park lies exactly where the live one rests', async () => {
    const context = await browser.newContext({ viewport: { width: 393, height: 659 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), page = await context.newPage();
    try {
      await page.route(u => u.origin !== base, route => route.abort());
      for (const address of ['/?debug=1', '/zh/?debug=1']) {
        await page.goto(base + address); await page.waitForFunction(() => window.__parkDebug, null, { timeout: 60000 });
        for (const [width, height] of [[375, 667], [393, 659], [430, 839], [320, 568], [768, 1024]]) {
          await page.setViewportSize({ width, height }); await page.waitForTimeout(600);
          const off = await page.evaluate(() => {
            const world = document.getElementById('world'), { left, right, top } = window.__parkDebug.camera, unit = (right - left) / world.clientWidth, style = getComputedStyle(world);
            const [w, h] = style.backgroundSize.split(' ').map(parseFloat), [x, y] = style.backgroundPosition.split(' ').map(parseFloat), middle = .4623;   // the park's middle, in the camera's units
            return [w - 23.2 / unit, h - 29.1 / unit, x - (-11.6 - left) / unit, y - (top - middle - 17) / unit].map(Math.round);
          });
          assert.ok(off.every(v => Math.abs(v) <= 2), `${address} ${width} x ${height}: ${off}`);
        }
        for (const height of [460, 480, 300]) {   // too short for that: the picture fills the screen
          await page.setViewportSize({ width: 320, height }); await page.waitForFunction(() => getComputedStyle(document.getElementById('world')).backgroundSize === 'cover', null, { timeout: 5000 }).catch(() => {});   // the check below says what is wrong
          assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('world')).backgroundSize), 'cover', `${address} 320 x ${height}`);
        }
      }
    } finally { await context.close(); }
  });
  test('For business: the message bar shows only while it has something to say', async () => {
    const context = await browser.newContext({ viewport: { width: 375, height: 667 } }), page = await context.newPage();
    try {
      await page.route(u => u.origin !== base, route => route.abort());
      await page.goto(base + '/business/');
      const seen = () => page.evaluate(() => getComputedStyle(document.getElementById('toast')).opacity);
      assert.equal(await seen(), '0');
      await page.evaluate(() => { const bar = document.getElementById('toast'); bar.textContent = 'Saved.'; bar.classList.add('on'); });
      await page.waitForFunction(() => getComputedStyle(document.getElementById('toast')).opacity === '1', null, { timeout: 5000 });
    } finally { await context.close(); }
  });
  both('a post made as a club or a business names that page, never the person who wrote it', async (zh, at) => {
    const made = (kind, id = 'page123456') => json({ fields: { isDeleted: { booleanValue: false }, petId: s(''), ownerId: s('owner123'), authorKind: s('person'), asPage: { mapValue: { fields: { kind: s(kind), id: s(id) } } },
      imageURLs: { arrayValue: { values: [s('https://pawconnect-upload.chinjunman99.workers.dev/x.webp')] } } } });
    const by = name => zh ? `来自 ${name} 的瞬间` : `A moment from ${name}`, plain = zh ? 'PawConnect 上的一个瞬间' : 'A moment on PawConnect';
    const person = json({ fields: { displayName: s('Staff Member'), username: s('staffmember') } });
    const cases = [['club', { club: club() }, by('Shiba Club SG')], ['business', { place }, by('Happy Paws Grooming')], ['club', { club: missing }, plain], ['club', { club: json({}) }, plain], ['club', { club: 'offline' }, plain], ['club', { club: 'slow' }, plain], ['business', { place: denied }, plain], ['business', { place: broken }, plain], ['charity', {}, plain]];
    for (const [kind, answers, words] of cases) {
      const seen = await open('made-as-' + kind, at + POST, url => url.includes('/posts/') ? made(kind) : url.includes('/users/') ? person : url.includes('clubPublic') ? answers.club || missing : url.includes('/explorePages/page123456') ? answers.place || missing : missing, { zh },
        page => page.waitForFunction(() => document.documentElement.dataset.moment === 'shown' && getComputedStyle(document.getElementById('card')).opacity === '1', null, { timeout: 10000 }));
      assert.ok(seen.text.includes(words), kind + ': ' + seen.text.slice(0, 120)); assert.doesNotMatch(seen.text, /staff/i); assert.ok(!seen.calls.some(u => u.includes('/users/')), 'the person is not looked up');
    }
    const own = await open('made-as-self', at + POST, url => url.includes('/posts/') ? post : url.includes('/users/') ? json({ fields: { displayName: s('Sam') } }) : missing, { zh },
      page => page.waitForFunction(() => document.documentElement.dataset.moment === 'shown' && getComputedStyle(document.getElementById('card')).opacity === '1', null, { timeout: 10000 }));
    assert.ok(own.text.includes(by('Sam')));
  });
  both('W-04 a pet, a person and a milestone show the name and picture of their preview', async (zh, at) => {
    const words = zh ? { pet: '朋友向你分享了一只宠物', milestone: '朋友分享了一个里程碑' } : { pet: 'A friend shared a pet with you', milestone: 'A friend shared a milestone' };
    // Waits for the card itself, not for a fixed time. "waiting" would mean that it only appeared because the page gave up on the picture.
    const settled = async page => { await page.waitForFunction(() => document.documentElement.dataset.moment && getComputedStyle(document.getElementById('card')).opacity === '1', null, { timeout: 10000 }); assert.equal(await page.evaluate(() => document.documentElement.dataset.moment), 'shown'); };
    for (const kind of ['pet', 'milestone']) {
      const address = `${at}/share.html?k=${kind}&id=pet-mochi`, seen = await open('preview-' + kind, address + '&filled=Mochi%20on%20PawConnect', undefined, { zh }, settled);
      assert.equal(seen.h1, 'Mochi on PawConnect'); assert.ok(seen.text.includes(words[kind])); assert.equal(seen.images, 2, 'the logo and the picture'); assert.ok(inApp(seen)); assert.ok(store(seen)); assert.equal(seen.calls.length, 1, 'only the picture is fetched');
      const failed = await open('preview-no-photo', address + '&filled=Mochi%20on%20PawConnect', undefined, { zh, noPhoto: true }, settled);
      assert.equal(failed.h1, 'Mochi on PawConnect'); assert.ok(inApp(failed));
      const today = await open('preview-none', address, undefined, { zh }); assert.equal(today.h1, words[kind]); assert.equal(today.calls.length, 0);
    }
    const sam = await open('preview-person', at + '/share.html?k=profile&id=aB3dE5gH7jK9mN1pQ3rS5tU7vW9x&filled=Sam%20on%20PawConnect', undefined, { zh }, settled);   // no photo of their own
    assert.equal(sam.h1, 'Sam on PawConnect'); assert.ok(!/ON PAWCONNECT|在 PAWCONNECT/.test(sam.text), 'not said twice'); assert.equal(sam.calls.length, 0); assert.ok(inApp(sam));
  });
  test('For business: "Make cover" and the change bar fit a phone', async () => {
    const context = await browser.newContext({ viewport: { width: 320, height: 667 }, isMobile: true, hasTouch: true }), page = await context.newPage();
    try {
      await page.goto(base + '/404.html');
      for (const [width, words] of [[320, ['Make cover', 'Remove', 'You have changes', 'Discard', 'Save']], [375, ['Make cover', 'Remove', 'You have changes', 'Discard', 'Save']], [375, ['设为封面', '移除', '你有未保存的修改', '放弃', '保存']]]) {
        await page.setViewportSize({ width, height: 667 });
        await page.setContent(`<meta name="viewport" content="width=device-width"><link rel="stylesheet" href="${base}/business/business.css"><div class="app" style="display:block"><div class="photos"><div class="photo"><div class="tools"><button>${words[0]}</button><button>${words[1]}</button></div></div><div class="photo"></div></div></div>
          <div class="savebar on"><span>${words[2]}</span><button class="link">${words[3]}</button><button class="btn">${words[4]}</button></div>`, { waitUntil: 'load' });
        await page.waitForTimeout(600);
        const bad = await page.evaluate(() => { const lines = e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map(b => Math.round(b.top))).size; };
          const bar = document.querySelector('.savebar').getBoundingClientRect(), photo = document.querySelector('.photo').getBoundingClientRect();
          return [...document.querySelectorAll('.tools button, .savebar > *')].filter(e => lines(e) > (e.tagName === 'SPAN' && innerWidth < 375 ? 2 : 1) ||   // the words may take two lines on the smallest phone
             e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map(e => e.textContent + ' breaks')
            .concat(bar.left < 0 || bar.right > innerWidth ? ['bar off screen'] : [], [...document.querySelectorAll('.tools button')].some(e => e.getBoundingClientRect().left < photo.left) ? ['photo buttons cut off'] : []); });
        if (shots) await page.screenshot({ path: path.join(shots, `business-bar-${width}-${words[4]}.png`) });
        assert.deepEqual(bad, [], String(width));
      }
    } finally { await context.close(); }
  });
  test('The guides\' 3D town keeps moving when its first frames are stamped before the page set its clock', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 700 } }), page = await context.newPage(), errors = [];
    try {
      page.on('pageerror', e => errors.push(e.message)); await page.route(u => u.origin !== base, route => route.abort());
      await page.addInitScript(() => { const real = requestAnimationFrame.bind(window); window.frames3d = 0; window.requestAnimationFrame = run => real(t => run(window.frames3d++ < 40 ? t - 5000 + window.frames3d : t)); });
      await page.goto(base + '/guides/'); await page.waitForFunction(() => window.frames3d > 60, null, { timeout: 60000 });
      await page.waitForTimeout(1500); assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
});
