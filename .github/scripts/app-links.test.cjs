// The list of shared links the app opens must say the same thing everywhere (P1-06, W-02, W-09): the head script that feeds Safari's banner
// and the button, its Chinese twin, and the association file iOS reads. No browser needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const site = path.resolve(process.env.SITE || path.join(__dirname, '../..'));
const read = file => fs.readFileSync(path.join(site, file), 'utf8');
const pages = ['share.html', 'zh/share.html'];

function run(page, search) {
  const script = read(page).match(/<script>\s*(\/\/ The one list[\s\S]*?)<\/script>/)[1];
  const banner = { content: '', setAttribute(name, value) { this[name] = value; } };
  const window = { location: { search } };
  vm.runInNewContext(script, { window, URLSearchParams, document: { querySelector: () => banner } });
  return { link: window.pcShareLink, banner: banner.content };
}

const ID = 'abcDEF_-1234', POST = '3F2504E0-4F89-41D3-9A0C-0305E82C3301', OLD_POST = 'aB3dE5gH7jK9mN1pQ3rS';
// Kinds the page opens but iOS must not yet: App Store 2.1 would open and do nothing. 2.2 knows clubs and groups, but not an event (SR-5). The day they join the
// association file is in W-02, "Order of release": docs/specs/website-links/README.md in the app repository. Until then this fails if one comes back.
const HELD = ['club', 'group', 'event'];
const cases = {
  post: ['id=' + POST, 'pawconnect://post?id=' + POST], zoomie: ['id=' + POST, 'pawconnect://post?id=' + POST],
  pet: ['id=' + ID, 'pawconnect://pet?id=' + ID], profile: ['id=mochi.sg', 'pawconnect://profile?id=mochi.sg'],
  milestone: ['id=' + ID, 'pawconnect://milestone?id=' + ID], place: ['id=' + ID, 'pawconnect://place?id=' + ID],
  club: ['id=' + ID, 'pawconnect://club?id=' + ID], join: ['code=K7M4-QX2P', 'pawconnect://join?code=K7M4-QX2P'],
  group: ['code=aB3dE5gH7jK9', 'pawconnect://group?code=aB3dE5gH7jK9'], event: [`id=${POST}&c=${ID}`, `pawconnect://event?id=${POST}&c=${ID}`],
};

for (const page of pages) {
  test(page + ': every kind reaches the banner and the button', () => {
    assert.deepEqual([...run(page, '').link.kinds].sort(), Object.keys(cases).sort());
    for (const [kind, [query, app]] of Object.entries(cases)) {
      const { link, banner } = run(page, `?k=${kind}&${query}`);
      assert.equal(link.app, app, kind);
      assert.equal(banner, 'app-id=6760605721, app-argument=' + app, kind);
    }
  });
  test(page + ': nothing unchecked from the address gets through', () => {
    for (const query of ['?k=post&id=a%22b/../x', '?k=group&code=ab-cd-ef-gh', '?k=group&id=' + ID, '?k=club', '?k=walk&id=' + ID, '?k=badge', '?k=event&id=' + POST, '?k=event&c=' + ID, `?k=event&id=${POST}&c=ab`, `?k=event&id=${POST}&c=a%26id=../x`, '?k=__proto__&id=' + ID, '']) {
      const { link, banner } = run(page, query);
      assert.equal(link.valid, false, query); assert.equal(link.app, '', query); assert.equal(banner, '', query);
    }
  });
  test(page + ': a post or Zoomie id that may have been cut short is marked, not refused', () => {
    for (const kind of ['post', 'zoomie']) {
      for (const id of [POST, POST.toLowerCase(), OLD_POST]) { const { link } = run(page, `?k=${kind}&id=${id}`); assert.equal(link.valid, true, id); assert.equal(link.odd, false, id); }
      for (const whole of [POST, OLD_POST]) for (let n = 0; n < whole.length; n++) {
        const { link } = run(page, `?k=${kind}&id=${whole.slice(0, n)}`);
        assert.equal(link.valid, n >= 6, `${kind} cut to ${n}`); assert.equal(link.odd, n >= 6, `${kind} cut to ${n}`);
      }
    }
    for (const kind of ['pet', 'place', 'club']) assert.equal(run(page, `?k=${kind}&id=${ID}`).link.odd, false, kind);
  });
}

test('iOS opens the app for exactly these kinds', () => {
  const components = JSON.parse(read('.well-known/apple-app-site-association')).applinks.details[0].components;
  const listed = components.filter(c => c['/'] === '/share.html').map(c => c['?'].k);
  assert.deepEqual(listed.sort(), Object.keys(cases).filter(kind => !HELD.includes(kind)).sort());
  assert.ok(!components.some(c => c['/'].includes('recovery')), 'tags keep their own page');
});

test('the English and Chinese share pages run the same scripts', () => {
  const scripts = page => [...read(page).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts('zh/share.html'), scripts('share.html'));
});
