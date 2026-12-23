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

const ID = 'abcDEF_-1234';
const cases = {
  post: ['id=' + ID, 'pawconnect://post?id=' + ID], zoomie: ['id=' + ID, 'pawconnect://post?id=' + ID],
  pet: ['id=' + ID, 'pawconnect://pet?id=' + ID], profile: ['id=mochi.sg', 'pawconnect://profile?id=mochi.sg'],
  milestone: ['id=' + ID, 'pawconnect://milestone?id=' + ID], place: ['id=' + ID, 'pawconnect://place?id=' + ID],
  club: ['id=' + ID, 'pawconnect://club?id=' + ID], join: ['code=K7M4-QX2P', 'pawconnect://join?code=K7M4-QX2P'],
  group: ['code=aB3dE5gH7jK9', 'pawconnect://group?code=aB3dE5gH7jK9'],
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
    for (const query of ['?k=post&id=a%22b/../x', '?k=group&code=ab-cd-ef-gh', '?k=group&id=' + ID, '?k=club', '?k=walk&id=' + ID, '?k=badge', '?k=__proto__&id=' + ID, '']) {
      const { link, banner } = run(page, query);
      assert.equal(link.valid, false, query); assert.equal(link.app, '', query); assert.equal(banner, '', query);
    }
  });
}

test('iOS opens the app for exactly these kinds', () => {
  const components = JSON.parse(read('.well-known/apple-app-site-association')).applinks.details[0].components;
  const listed = components.filter(c => c['/'] === '/share.html').map(c => c['?'].k);
  assert.deepEqual(listed.sort(), Object.keys(cases).sort());
  assert.ok(!components.some(c => c['/'].includes('recovery')), 'tags keep their own page');
});

test('the English and Chinese share pages run the same scripts', () => {
  const scripts = page => [...read(page).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts('zh/share.html'), scripts('share.html'));
});
