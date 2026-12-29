// The website's server piece (W-04). Cloudflare serves the site's files by itself; this runs only for addresses ending in .html or .mp4
// (wrangler.json, run_worker_first) and does three things:
//  1. Serves privacy.html, share.html and the rest at the address they have always had. Cloudflare would redirect them to /privacy, /share.
//  2. Writes the shared post, pet, person, place or lost pet into the page's preview tags, because Messages and WhatsApp read a page without running
//     its scripts. Our server says what a signed-out person may see: a title and a picture, nothing else. It never counts as opening a tag (NT-02).
// The server answers only with the shared key: the Worker secret LINK_PREVIEW_KEY (wrangler secret put), never in this repository.
//  3. Answers when a browser asks for part of a recording. Cloudflare sends the whole file, and Safari doesn't play a video without part answers.
// Whatever goes wrong with a preview, the page goes out exactly as it is in the repository.
const PAGES = { '/share.html': '', '/zh/share.html': 'zh', '/recovery.html': '', '/zh/recovery.html': 'zh' };
const SHARED = ['post', 'zoomie', 'pet', 'profile', 'milestone', 'place', 'event'];   // join, group, club, walk and badge links are never asked about
const ID = /^[A-Za-z0-9_-]{6,200}$/;
// A person opening the link waits 1.2 seconds at most. A message app reading it for a card gets 5: after a quiet spell our server needs longer to wake
// up (seen on the test copy, 24 Dec 2026), and the app keeps the first card it reads, so a plain one would stay in the chat.
const WAIT = 1200, WAIT_FOR_CARD = 5000;
const CARD_READER = /facebookexternalhit|facebot|twitterbot|whatsapp|telegrambot|slackbot|discordbot|linkedinbot|skypeuripreview|line-poker|kakaotalk-scrap|viber|pinterestbot|pinterest\/0\.|redditbot|snap url preview/i;   // not "pinterest" alone: its own browser says [Pinterest/iOS], and that is a person

/** The question for our server, or null when this address has no preview of its own. */
export function question(url) {
  if (!Object.hasOwn(PAGES, url.pathname)) return null;
  const lost = url.pathname.endsWith('/recovery.html'), q = url.searchParams;
  const kind = lost ? 'lost' : q.get('k'), id = (lost ? q.get('t') || q.get('token') : q.get('id')) || '';
  if (!(lost || SHARED.includes(kind)) || !ID.test(id)) return null;
  const club = kind === 'event' ? q.get('c') || '' : null;   // an event is found through its club, so its link carries both
  if (club !== null && !ID.test(club)) return null;
  return new URLSearchParams({ k: kind, id, ...(club && { c: club }), ...(PAGES[url.pathname] && { l: PAGES[url.pathname] }) });
}

async function preview({ API, LINK_PREVIEW_KEY }, asked, wait) {
  if (!LINK_PREVIEW_KEY) return null;   // the server refuses without it
  try {
    // Cloudflare doesn't keep JSON unless told to; -1 is never.
    const answer = await fetch(`${API}/linkPreview?${asked}`, { headers: { 'x-preview-key': LINK_PREVIEW_KEY }, redirect: 'manual', signal: AbortSignal.timeout(wait),
      cf: { cacheEverything: true, cacheTtlByStatus: { '200': 300, '404': 60, '400-403': -1, '405-599': -1 } } });
    if (answer.status !== 200) return null;
    const { title, image } = await answer.json();
    if (typeof title !== 'string' || !title.trim()) return null;
    return { title: title.trim(), image: typeof image === 'string' && image.startsWith('https://') ? image : null };
  } catch { return null; }
}

/** Which bytes a Range header means in a file of this size: [first, last], 'none' when the file has no such bytes, or null to send the whole file. */
export function part(range, size) {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range || '') || [];
  if (from === undefined || (!from && !to) || (from && to && Number(from) > Number(to))) return null;
  const first = from ? Number(from) : Math.max(size - Number(to), 0), last = from && to ? Math.min(Number(to), size - 1) : size - 1;
  return first >= size || (!from && Number(to) === 0) ? 'none' : [first, last];
}

async function recording(request, env) {
  const whole = await env.ASSETS.fetch(request);
  if (whole.status !== 200) return whole;   // not there, not changed, or Cloudflare cut the part itself
  const headers = new Headers(whole.headers), range = request.headers.get('Range'), known = request.headers.get('If-Range');
  headers.set('Accept-Ranges', 'bytes');
  // "If-Range" holds the version the browser has: another version now means the whole new file.
  if (request.method !== 'GET' || !range || (known && known !== headers.get('ETag'))) return new Response(whole.body, { headers });
  const bytes = await whole.arrayBuffer(), wanted = part(range, bytes.byteLength);
  if (!wanted) return new Response(bytes, { headers });
  headers.delete('Content-Length');
  if (wanted === 'none') { headers.set('Content-Range', `bytes */${bytes.byteLength}`); return new Response(null, { status: 416, headers }); }
  headers.set('Content-Range', `bytes ${wanted[0]}-${wanted[1]}/${bytes.byteLength}`);
  return new Response(bytes.slice(wanted[0], wanted[1] + 1), { status: 206, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), file = new URL(url);
    if (url.pathname.endsWith('.mp4')) return recording(request, env);
    file.pathname = url.pathname.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
    const asked = request.method === 'GET' || request.method === 'HEAD' ? question(url) : null;
    if (!asked) return env.ASSETS.fetch(new Request(file, request));

    // Without the browser's "only if it changed": the file may be the same while the name, the photo or "Lost" is not.
    const plain = new Request(file, request);
    for (const name of ['If-None-Match', 'If-Modified-Since']) plain.headers.delete(name);
    const [page, found] = await Promise.all([env.ASSETS.fetch(plain), preview(env, asked, CARD_READER.test(request.headers.get('User-Agent')) ? WAIT_FOR_CARD : WAIT)]);
    if (!found || page.status !== 200) return page;

    // Set as attributes and text, never as HTML, so a name can't add anything to the page.
    // (Cloudflare escapes the quote marks of an attribute, but not "&".)
    const content = value => ({ element(tag) { tag.setAttribute('content', value.replaceAll('&', '&amp;')); } });
    const rewriter = new HTMLRewriter()
      .on('html', { element(tag) { tag.setAttribute('data-preview', ''); } })   // share.html shows the same name and picture on its card
      .on('head > title', { element(tag) { tag.setInnerContent(found.title); } })
      .on('meta[property="og:title"]', content(found.title));
    if (found.image) rewriter.on('meta[property="og:image"]', content(found.image)).on('meta[name="twitter:card"]', content('summary_large_image'));
    const filled = new Response(page.body, page);
    filled.headers.delete('ETag');
    filled.headers.set('Cache-Control', 'no-store');
    return rewriter.transform(filled);
  },
};
