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
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  let file = path.join(site, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (file.endsWith('/')) file += 'index.html';
  fs.readFile(file, (e, data) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); r.end(data); });
});
let browser, base;
test.before(async () => { await new Promise(ok => server.listen(0, '127.0.0.1', ok)); base = 'http://127.0.0.1:' + server.address().port; browser = await chromium.launch(); });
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

/** Opens a page on a small iPhone. `answer(url, count)` gives the made-up answer, or 'offline', or 'slow' (never answers). */
async function open(name, address, answer = () => missing, { zh = false, dark = false, width = 375, wait = 350 } = {}, act) {
  const context = await browser.newContext({ viewport: { width, height: 667 }, isMobile: true, hasTouch: true, deviceScaleFactor: shots ? 2 : 1, locale: zh ? 'zh-CN' : 'en-SG', colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage(), errors = [], calls = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route(u => u.origin !== base, route => {
      const url = route.request().url(); calls.push(url);
      if (/\.webp/.test(url)) return route.fulfill({ path: path.join(site, 'assets/brand/mascot-shiba.webp'), contentType: 'image/webp' });
      const a = answer(url, calls.length);
      return a === 'offline' ? route.abort() : a === 'slow' ? undefined : route.fulfill(a);
    });
    // The invitation page asks a local stub when it is previewed locally.
    await page.goto(base + address); await page.waitForTimeout(wait);
    if (act) await act(page);
    const seen = await page.evaluate(() => {
      const shown = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().height > 0;
      return { path: location.pathname, text: document.body.innerText.replace(/\s+/g, ' '), h1: [...document.querySelectorAll('h1')].filter(shown).map(e => e.innerText.replace(/\s+/g, ' ')).join('|'),
        links: [...document.querySelectorAll('main a[href], main button')].filter(shown).map(e => e.getAttribute('href') || e.innerText), title: document.title,
        images: [...document.querySelectorAll('main img')].filter(shown).length, banner: document.querySelector('meta[name=apple-itunes-app]')?.content || '',
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${name}${zh ? '-zh' : ''}${dark ? '-dark' : ''}.png`) }); }
    assert.deepEqual(errors, [], name); assert.ok(seen.over <= 0, name + ' scrolls sideways');
    return { ...seen, calls };
  } finally { await context.close(); }
}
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
  both('W-03 a broken link says so for every kind the app opens', async (zh, at) => {
      await open('broken-320', at + '/share.html?k=post', undefined, { zh, width: 320 });
    for (const kind of ['post', 'zoomie', 'pet', 'profile', 'milestone', 'place', 'club', 'join', 'group']) {
      const seen = await open('broken', `${at}/share.html?k=${kind}&id=a%2Fb&code=!`, undefined, { zh });
      assert.equal(seen.h1, zh ? '此链接不完整' : "This link isn't complete", kind); assert.ok(seen.links.includes('pawconnect://')); assert.equal(seen.calls.length, 0);
    }
  });
  both('W-03 a post or Zoomie link that was cut short is broken, not deleted', async (zh, at) => {
    for (const kind of ['post', 'zoomie']) for (const id of ['abcdef', '3F2504E0-4F89-41D3-9A0C']) {
      const seen = await open('cut-short', `${at}/share.html?k=${kind}&id=${id}`, goneAsLive, { zh });
      assert.equal(seen.h1, zh ? '此链接不完整' : "This link isn't complete", `${kind} ${id}`); assert.equal(seen.banner, 'app-id=6760605721'); assert.equal(seen.calls.length, 0, 'asks the server nothing');
    }
  });
  both('W-02 group invite: the card, and nothing about the group', async (zh, at) => {
    await open('group-320', at + '/share.html?k=group&code=aB3dE5gH7jK9', undefined, { zh, width: 320 });
    const seen = await open('group', at + '/share.html?k=group&code=aB3dE5gH7jK9', undefined, { zh });
    assert.equal(seen.h1, zh ? '你被邀请加入 PawConnect 上的一个群聊' : "You're invited to a group chat on PawConnect");
    assert.ok(seen.links.includes('pawconnect://group?code=aB3dE5gH7jK9')); assert.ok(store(seen)); assert.ok(seen.text.includes(zh ? '安装后，请再次点击此链接。' : 'After installing, tap this link again.'));
    assert.equal(seen.calls.length, 0, 'asks the server nothing');
  });
  both('W-02 "Nothing opened?" is on the club and group cards only', async (zh, at) => {
    const words = zh ? '没有打开？更新 PawConnect' : 'Nothing opened? Update PawConnect', group = '/share.html?k=group&code=aB3dE5gH7jK9';
    for (const [address, there] of [[CLUB, true], [group, true], [POST, false], [PLACE, false], ['/share.html?k=join&code=K7M4QX2P', false], ['/share.html?k=club&id=!', false], ['/share.html?k=group&code=!', false], ['/share.html', false]])
      await open('update-line', at + address, () => broken, { zh, width: 320 }, async page => {
        const line = page.locator('#update'); assert.equal(await line.isVisible(), there, address); if (!there) return;
        assert.equal(await line.innerText(), words); assert.match(await line.getAttribute('href'), /apps\.apple\.com/);
        const [button, below] = [await page.locator('#open').boundingBox(), await line.boundingBox()]; assert.ok(below.y >= button.y + button.height && below.height >= 44, 'under the button, easy to tap');
      });
  });
  both('W-02 join a pet: the code and the steps', async (zh, at) => {
    const seen = await open('join', at + '/share.html?k=join&code=K7M4QX2P', undefined, { zh });
    assert.ok(seen.links.includes('pawconnect://join?code=K7M4QX2P')); assert.match(seen.text, /K7M4QX2P/); assert.ok(store(seen));
  });
  both('P1-06 club: name, picture, size and area', async (zh, at) => {
    const seen = await open('club', at + CLUB, () => club({ coverURL: MEDIA }), { zh });
    assert.equal(seen.h1, 'Shiba Club SG'); assert.ok(seen.text.includes(zh ? '1284 名成员 · Bishan' : '1,284 members · Bishan')); assert.ok(seen.links.includes('pawconnect://club?id=club123456')); assert.ok(store(seen)); assert.ok(seen.images >= 1);
    const plain = await open('club-no-picture', at + CLUB, () => club({ photoURL: 'https://evil.example/x.webp', memberCount: 1 }), { zh });
    assert.equal(plain.h1, 'Shiba Club SG'); assert.ok(plain.text.includes(zh ? '1 名成员 ·' : '1 member ·')); assert.ok(!plain.calls.some(c => c.includes('evil')));
    // 404 is also the answer for a club that is unlisted or not active, so it never says the club is gone; 429 is the hourly limit.
    for (const answer of [() => missing, () => json({ error: 'Too many requests.' }, 429), () => broken, () => 'offline']) { const s1 = await open('club-unknown', at + CLUB, answer, { zh }); assert.equal(s1.h1, zh ? '朋友分享了一个俱乐部' : 'A friend shared a club'); assert.ok(inApp(s1)); }
  });
  for (const zh of [false, true]) test('W-10 owner invitation: a failing server still shows the code' + (zh ? ' (Chinese)' : ''), async () => {
    for (const [why, answer] of [['500', () => broken], ['429', () => json({}, 429)], ['html', () => ({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' })], ['offline', () => 'offline']]) {
      const seen = await open('invite-' + why, '/invite.html?c=K7Q4MZ', answer, { zh });
      assert.match(seen.text, /K7Q4 MZ/, why); assert.ok(seen.links.includes(zh ? '重试' : 'Try again'), why); assert.ok(seen.links.includes('pawconnect://invite?c=K7Q4MZ'), why); assert.ok(seen.text.includes(zh ? '从 App Store 下载' : 'Get PawConnect from the App Store'), why);
    }
    const again = await open('invite-again', '/invite.html?c=K7Q4MZ', (u, n) => n === 1 ? broken : invite, { zh }, async page => { await page.click('#retry'); await page.waitForTimeout(300); });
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
  both('A card with a picture: one solid button, readable, on the first screen', async (zh, at) => {
    for (const [address, answer] of [[CLUB, () => club({ coverURL: MEDIA })], [POST, url => url.includes('/posts/') ? post : missing]]) await open('one-button', at + address, answer, { zh }, async page => {
      const look = id => page.locator(id).evaluate(e => { const c = getComputedStyle(e); return [c.backgroundColor, c.color].join(' '); });
      assert.equal(await look('#open'), 'rgb(190, 73, 58) rgb(255, 255, 255)'); assert.match(await look('#getMoment'), /^rgb\(255, 255, 255\) rgb\(41, 38, 45\)$/);
      const get = await page.locator('#getMoment').boundingBox(); assert.ok(get.y + get.height <= 667, `${address}: "Get PawConnect" ends at ${get.y + get.height}`);
    });
  });
  both('Report a problem: "On this page" is the same closed list as on Privacy', async (zh, at) => {
    const seen = [];
    for (const page of ['report-a-problem', 'privacy']) await open('toc', `${at}/${page}.html`, undefined, { zh }, async p => seen.push(await p.locator('.toc summary').evaluate(e => {
      const c = getComputedStyle(e), nav = e.closest('.toc').getBoundingClientRect(); return [e.parentElement.open, c.paddingLeft, c.font, c.letterSpacing, c.color, nav.left, nav.height, e.textContent].join('|'); })));
    assert.equal(seen[0], seen[1]); assert.match(seen[0], /^false\|/);
  });
  const DOCS = ['support', 'report-a-problem', 'privacy', 'terms'], states = [];
  for (const at of ['', '/zh']) {
    for (const d of DOCS) states.push([d, `${at}/${d}.html`, () => missing, at]);
    states.push(['finder-lost', at + '/recovery.html?t=madeup', url => url.includes('reportPetFound') ? json({ ok: true }) : pet(), at, async page => { await page.click('#foundButton'); await page.fill('#foundMessage', 'Safe with me'); await page.click('#sendFound'); await page.waitForTimeout(200); }]);
    states.push(['finder-backup-only', at + '/recovery.html?t=madeup', () => pet({ primaryPhone: '', lostModeEnabled: false, photoURL: '' }), at, async page => { await page.click('#foundButton'); await page.click('#sendFound'); }]);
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
});
