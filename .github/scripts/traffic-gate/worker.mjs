// Public, stateless eligibility check for cookieless website measurement.
// No bindings, request logging, identifiers, storage or downstream requests.
const origins = new Set(['https://pawconnectsocial.com', 'https://www.pawconnectsocial.com']);
const excluded = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH GB'.split(' '));

export default {
  fetch(request) {
    const origin = request.headers.get('Origin');
    const url = new URL(request.url);
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Vary': 'Origin',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    };
    if (!origins.has(origin)) return new Response('{"collect":false}', {status:403, headers});
    headers['Access-Control-Allow-Origin'] = origin;
    if (url.pathname !== '/' || url.search) return new Response('{"collect":false}', {status:404, headers});
    if (request.method !== 'GET') return new Response('{"collect":false}', {status:405, headers});
    // Cloudflare supplies cf.country at the edge. Never trust a client header or
    // query parameter for location. Unknown/Tor locations also stay off.
    const country = request.cf?.country;
    const collect = /^[A-Z]{2}$/.test(country || '') && country !== 'XX' && !excluded.has(country)
      && request.headers.get('Sec-GPC') !== '1' && request.headers.get('DNT') !== '1';
    return new Response(JSON.stringify({collect}), {headers});
  },
};
