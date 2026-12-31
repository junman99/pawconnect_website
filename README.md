# PawConnect website

A dependency-free static site, published by GitHub Pages at https://pawconnectsocial.com (the `CNAME` file). This checkout is separate from the native app at `/Users/junman/PawConnect/PawConnect-Xcode`.

## Current marketing foundation (6 December 2026)

The current site is the December 3D redesign, with 58 URLs in the sitemap. Some older layout/build notes below describe the previous design. Do not run the old homepage generator alone against this checkout: the current source pipeline also uses the homepage preview, `unify_shell.py`, feature pages and the vet-story builder in the PawConnect repository.

After the existing builders, run `python3 marketing/scripts/prepare_growth_site.py --site <isolated-website-checkout>` from the PawConnect repository. This one postprocessor owns the public-page JSON-LD, initial Chinese homepage text, first recorded answer fallback, country-neutral Apple campaign links, tracked desktop QR, optional analytics component and its factual bilingual privacy disclosure. Its sources and rebuild notes are in `marketing/growth/`. It refuses the active `~/pawconnect_website` checkout; stage work in an isolated clone and preserve unrelated work.

Website analytics uses the dedicated Firebase web app **PawConnect marketing website**, GA4 property `523331047`, public measurement ID `G-F15PR6R1BE`. It loads Google only after an affirmative choice, respects browser privacy signals, strips page query strings and disables advertising features. The footer's **Analytics settings** control changes the choice. `?pc_qa=1` suppresses collection for website review and follows internal marketing navigation. A registered stream/served tag is not proof of received visitor events: verify a real browser session in Realtime before calling ingestion accepted.

Marketing scripts apply to 52 public marketing pages. Never load them on share, recovery, invitation, business, account or legal pages. Keep the protected addresses and association file intact. Existing `guides`, `press` and `vet-visit-note` Apple tokens are retained for ordinary visits; bounded source tags map to coarse channel/intent campaigns. Apple privacy thresholds can suppress small campaign results.

Search tune-up: after the generators and `prepare_growth_site.py`, run `python3 .github/scripts/seo_pass.py --site .` (titles and descriptions for keyword-weak pages, Organization/FAQ/Article structured data, links to the Singapore guides, sitemap `lastmod`). It is safe to run again; the generators overwrite what it changes.

Checks run without installing application dependencies:

```sh
node --test .github/scripts/campaign.test.cjs .github/scripts/analytics.test.cjs
python3 .github/scripts/check_growth_site.py --site .
node --test .github/scripts/app-links.test.cjs
# Needs Playwright (not in CI): every page the app opens, with made-up server answers; SHOTS=<folder> saves pictures
node --test .github/scripts/app-pages.browser.cjs
# After deployment, compare the actual public bytes as well:
python3 .github/scripts/check_growth_site.py --site . --live
```

`.github/workflows/marketing-foundation.yml` runs the consent/attribution tests and static site checks on pushes and pull requests. It does not change hosting or branch protection. The site remains GitHub Pages. There are no changes to native-app behavior, backend rules or private content in this foundation.

## Link previews on Cloudflare (W-04)

- Check it all on this computer, with no account and nothing uploaded (needs `wrangler` 4): `WRANGLER=<path to wrangler> node --test .github/cloudflare/local.check.mjs`. It compares every file and folder address with this repository and tries the previews against a made-up server.
- A test copy, only on the owner's go: `cd .github/cloudflare && npx wrangler deploy`, then `npx wrangler secret put LINK_PREVIEW_KEY` with the same value as the server's. Without it every page keeps its plain preview. The key never goes into this repository or a message. It answers on a `workers.dev` address that search engines are told to skip. It doesn't touch the domain or the live website.
- `html_handling` stays `auto-trailing-slash`, with `/*.html` going through the Worker first. So does `/*.mp4`: Cloudflare sends whole files only, and Safari asks for parts of a video. With `none`, the home page and every `/guides/`-style address are "not found"; without the Worker, every `.html` address redirects.
- **Before the domain moves: the Workers paid plan (5 dollars a month) and an alert on use.** Past the free plan's daily limit Cloudflare answers every `.html` and `.mp4` address with an error instead of the file, so a flood would take down the lost-pet page, shared links, Privacy and Terms. The limit may be shared with the photo server.
- The switch, on its own go: the domain and `www` (which must go on redirecting to the bare domain), and publishing on every merge to `main`. GitHub Pages stays ready as the way back.

## Preview

```sh
python3 /Users/junman/PawConnect/scripts/website/serve.py . 8765     # from this folder; like http.server, plus byte ranges so video seeking works
```

Open http://127.0.0.1:8765 (English) and http://127.0.0.1:8765/zh/ (Chinese). The only outbound requests are the links people tap and, on `recovery.html` and `zh/recovery.html`, one call to the PawConnect Cloud Function that holds the tag's page. Asset paths in the new pages are root-absolute (`/assets/...`), so serve this folder as the site root (GitHub Pages with the `CNAME` does).

## How the site is made (second design, batch C5b)

The pages are generated from the app repo (`/Users/junman/PawConnect/scripts/website/`) and committed here; there is no build step on the host.

| Script | Makes |
|---|---|
| `build_assets.py` | `assets/app/stills` (AVIF and WebP, 360/540/720 px, from `LAUNCH_AUDIT/screenshots`), `assets/app/clips` (muted screen recordings from `Assets_web/demo/recordings`), the intro video and its poster |
| `build_site.py` | `index.html`, `zh/index.html` (English and Chinese copy side by side), `site.css`, `site.js`, the caption tracks `pawconnect_intro.en.vtt` and `.zh-Hans.vtt` (from `src/cues.json`, re-timed from the audio) |
| `build_pages.py` | the Chinese twins of support, report-a-problem, share and recovery; Chinese summaries of privacy and terms (`zh/privacy.html`, `zh/terms.html`); the language link, hreflang and first-visit script on every page |
| `build_zh_font.py` | `assets/fonts/noto-sans-sc-display.woff2` (Chinese display weight, only the characters the headings use) |
| `make_og.py` | `assets/og-image.jpg` (1200x630, from a still of the owner's video) and `LAUNCH_AUDIT/OG_CANDIDATES.png` |

## Pages and what must not change

| Page | Notes |
|---|---|
| `index.html`, `zh/index.html` (+ `site.css`, `site.js`) | The home pages: a pinned phone whose screen follows the story (care, moments, Zoomies, chat, PawAI, nearby, PawShop, Pet ID), the creator's video on a coral field with a drawn caption overlay (no box), FAQ. Real app screens and recordings (batch C7), no stock photos, no emoji. Motion is an enhancement and is off for visitors who ask for less motion; a "Pause motion" button stops everything that moves. |
| `support.html`, `report-a-problem.html`, `privacy.html`, `terms.html` (+ `zh/` twins) | Linked from the app (`AppLinks`) and the App Store. Keep the addresses. Privacy and Terms stay English as the governing text; `zh/privacy.html` and `zh/terms.html` are plain-language Chinese summaries, **not a legal translation**. Wording is a draft for the owner, not legal advice. No town picture on the legal pages; the English ones show one Chinese line above the title only on a phone set to Chinese (`.zhline`). |
| `recovery.html`, `zh/recovery.html` | The page a pet's QR tag opens. Keep the address and the `?t=<token>` format forever (printed tags). Both languages live in one script (`STR`), chosen by `<html lang>`; the script is the same in both files. The look is in `assets/pc/app-pages.css`, the drawing in the app repository (`docs/design/website-finder/`). `fit()` gives the photo the room that the band and Call leave on the first screen, less 84 for Safari's app banner, before the photo is asked for: Call never moves. `&s=p` marks a poster or a shared link and goes on to our server, which then doesn't alert the owner (NT-02). "Open in PawConnect" and Safari's banner hand the mark to the app, for the same reason (W-13). The language link carries the whole address from the start, also when it is held and opened in a new tab. |
| `share.html`, `zh/share.html` | The page every shared link opens (`?k=post|zoomie|pet|profile|milestone|place|club|event|join|group|walk|badge`). Fixed copy only, never text from the address, except a username on a badge's page. A badge's link names the badge with `b` and `n` from a fixed list (`&b=walks&n=100&u=<username>`, AB-5); any other keeps the general card. A post shows all its photos (swiped, or arrows with a mouse) and the person's own words as plain text; a Zoomie plays, also without a still; a place shows its first own photo, never a visitor's (SR-4 in the app repository). Pictures and videos come only from our two media addresses, `ours()`. The words are never in the preview tags. One list in the head (`pcShareLink`) says what the app opens; Safari's banner and the button both read it. A post, Zoomie or place says "isn't here any more" only when the server is clear about it (for a post that is a 403, see `read()`); slow, busy or offline keeps the ordinary card. A group link never shows anything about the group. An event's link carries its club too (`&c=`), and the page asks `clubPublic` with `share=1`: name, day and time on the event's own clock, and the place and who is going only when anyone may join the club (SR-5). It says "isn't here any more" for a clear `gone`, our server's own 404, or no event in a club anyone may join. |
| `.well-known/apple-app-site-association` | Universal Links for `/share.html` (the kinds in `pcShareLink`, except `club`, `group` and `event`) and `/invite.html` (not `recovery.html`). A kind listed here opens the app on every version, also one that does not know it. 2.1 knows neither `club` nor `group` and would open and do nothing, so those two are held back until most people have 2.2 (W-02, "Order of release", in the app repository). 2.2 doesn't know `event` either: it waits for the version that opens events. Until then their links show the page, with "Nothing opened? Update PawConnect" under the button. `HELD` in `app-links.test.cjs` names them. `.nojekyll` makes GitHub Pages publish this folder. |
| `commission-factory-*.html`, `CNAME` | Leave exactly as they are. |
| `.github/cloudflare/`, `_headers`, `.assetsignore` | **Not in use until the website moves to Cloudflare** (W-04; the move needs the owner's go). `worker.mjs` writes the shared pet, post, place or event (asked for with its club, `c`) into the preview tags of `share.html` and `recovery.html`, from our server's `linkPreview`; anything but a clear answer within 1.2 seconds (5 for a message app reading the link) sends the page as it is. It must never call `getPetRecoveryPublic`, which alerts the owner. |

Dark mode: `assets/pc/app-pages.css` follows the phone on Help, Privacy, Terms, Report a problem and `recovery.html` (and their Chinese twins) only. The home, marketing, share and invitation pages stay light on purpose.

Language handling: every page has hreflang tags and a visible language link; the choice is remembered in the browser (`localStorage` key `pc-lang`, nothing is sent anywhere); a visitor whose browser prefers Chinese is taken from an English page to its Chinese twin on the first visit only (the query string survives), and an explicit visit to a `/zh/` address stays there.

## Assets

- `assets/video/`: the creator's intro video (1080x1512, 5:7, H.264, faststart, **tone-mapped to ordinary BT.709**: the first version kept the HDR curve, which made it look pale), its poster (JPEG and WebP) and the English and Chinese caption files (timed to the whole file; the player starts at 1.5 s and stops at 48.3 s to skip the silence). Source: `Videos/` in the app repo (git-ignored, never modified).
- `assets/app/`: stills and muted recordings of the app (fictional pets, people and records; the nearby screen is left out on purpose).
- `assets/badges/`: Apple's official "Download on the App Store" badges, unmodified. `assets/brand/`: three cartoon avatars used on the share card.
- `assets/og-image.jpg`: the share-preview image (1200x630). The owner chooses between three candidates (`LAUNCH_AUDIT/OG_CANDIDATES.png` in the app repo).
- `assets/fonts/`: Bricolage Grotesque, Nunito and a Chinese display subset of Noto Sans SC (all SIL Open Font License), served locally.

## Checks (run from the app repo; they read this folder)

`scripts/check_website_home.py` (both home pages: structure, hreflang, no emoji, muted clips, weight, language handling, captions, reduced motion, contrast, touch targets, overflow at 320 to 1440 px), `check_website_links.py` (all 15 pages: links, anchors, alt text, tag balance, hreflang pairs), `check_website_recovery.py` and `check_website_share.py` (English special pages), `check_website_zh_pages.py` (their Chinese twins), `check_universal_links.py`. Lighthouse (mobile, simulated throttling, local server) at the time of writing: home en 95 / zh 95, desktop 100; accessibility, best practices and SEO 100; support, report and legal pages 100/100/100/100 on desktop.

## Local-only folders

`review/` (old screenshots and a verification note) is git-ignored so it can never be published by accident.
