#!/usr/bin/env python3
"""Read-only checks of the built website; no packages, browser or network required."""
import argparse
import html
import json
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
import hashlib
import time
from urllib.request import Request, urlopen
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit, parse_qs, unquote


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.refs = []; self.ids = []; self.links = []; self.attrs = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs); self.attrs.append((tag, a))
        if a.get('id'): self.ids.append(a['id'])
        if tag == 'a': self.links.append(a.get('href', ''))
        for key in ['src', 'href', 'poster']:
            if a.get(key): self.refs.append(a[key])


def check(site):
    urls = [x.text for x in ET.parse(site/'sitemap.xml').findall('.//{*}loc')]
    errors = []; enhanced = 0; links = 0
    seen_titles = {}; seen_descriptions = {}
    for url in urls:
        file = site / urlsplit(url).path.lstrip('/')
        if url.endswith('/'): file = file/'index.html'
        text = file.read_text(); p = Page(text)
        duplicate = {x for x in p.ids if p.ids.count(x) > 1}
        if duplicate: errors.append(f'{url}: duplicate ids {duplicate}')
        if 'pc-growth-schema' in text:
            enhanced += 1
            raw = re.search(r'<script id="pc-growth-schema"[^>]*>(.*?)</script>', text, re.S)[1]
            data = json.loads(raw)
            page = next(x for x in data['@graph'] if x['@type'] == 'WebPage')
            if page['url'] != url: errors.append(f'{url}: schema canonical mismatch')
            if page['inLanguage'] != ('zh-Hans' if '/zh/' in url else 'en'): errors.append(f'{url}: schema language mismatch')
            title = html.unescape(re.search(r'<title>(.*?)</title>', text, re.S)[1])
            meta = {a.get('name', a.get('property')): a.get('content') for tag, a in p.attrs if tag == 'meta'}
            # Apply these to the public marketing family, not transactional pages.
            if not title or title in seen_titles:
                errors.append(f'{url}: empty or duplicate title ({seen_titles.get(title, "")})')
            seen_titles[title] = url
            description = meta.get('description', '')
            if not description or description in seen_descriptions:
                errors.append(f'{url}: empty or duplicate description ({seen_descriptions.get(description, "")})')
            seen_descriptions[description] = url
            if sum(tag == 'h1' for tag, _ in p.attrs) != 1:
                errors.append(f'{url}: expected one primary heading')
            canonical = [a.get('href') for tag, a in p.attrs if tag == 'link' and a.get('rel') == 'canonical']
            if canonical != [url]: errors.append(f'{url}: preferred URL differs from sitemap URL')
            if re.search(r'\b(noindex|nosnippet)\b', meta.get('robots', ''), re.I):
                errors.append(f'{url}: public page suppresses indexing or snippets')
            alternates = {a.get('hreflang'): a.get('href') for tag, a in p.attrs if tag == 'link' and a.get('rel') == 'alternate'}
            english = url.replace('https://pawconnectsocial.com/zh/', 'https://pawconnectsocial.com/', 1)
            chinese = english.replace('https://pawconnectsocial.com/', 'https://pawconnectsocial.com/zh/', 1)
            if alternates.get('en') != english or alternates.get('zh-Hans') != chinese:
                errors.append(f'{url}: language alternatives disagree')
            if page['name'] != title: errors.append(f'{url}: search titles disagree')
            search_pages = {'/', '/zh/', '/pawai/', '/zh/pawai/', '/guides/health-records/', '/zh/guides/health-records/'}
            if urlsplit(url).path in search_pages and meta.get('og:title') != title: errors.append(f'{url}: social and search titles disagree')
            if page['description'] != meta.get('description') or meta.get('og:description') != page['description']: errors.append(f'{url}: search descriptions disagree')
            for href in p.links:
                if 'apps.apple.com' in href:
                    q = parse_qs(urlsplit(href).query); links += 1
                    if q.get('pt') != ['128403909'] or not q.get('ct') or q.get('mt') != ['8']: errors.append(f'{url}: untracked store link')
            if 'data-analytics-settings' in text: errors.append(f'{url}: retired standalone analytics footer item returned')
            privacy_path = '/zh/privacy.html' if '/zh/' in url else '/privacy.html'
            if not any(urlsplit(urljoin(url, href)).netloc == 'pawconnectsocial.com' and urlsplit(urljoin(url, href)).path == privacy_path for href in p.links):
                errors.append(f'{url}: no Privacy route to analytics preferences')
            if text.count('src="/assets/growth/analytics.js?v=4"') != 1: errors.append(f'{url}: duplicate analytics owner')
            if 'static.cloudflareinsights.com/beacon.min.js' in text: errors.append(f'{url}: aggregate beacon bypasses the regional gate or opt-out')
            collector = [a for tag,a in p.attrs if tag == 'script' and '/assets/growth/analytics.js' in a.get('src','')]
            if len(collector) == 1 and (collector[0].get('data-measurement-id') != 'G-F15PR6R1BE' or collector[0].get('data-validation-measurement-id') != 'G-XVCPPQ4RJB'):
                errors.append(f'{url}: production/validation stream separation changed')
            if len(collector) == 1 and (collector[0].get('data-traffic-token') != 'e9456bd5f6234138a62f6e6f9f8e73b6' or collector[0].get('data-traffic-gate') != 'https://pawconnect-traffic-gate.chinjunman99.workers.dev/'):
                errors.append(f'{url}: aggregate destination or regional gate changed')
        for ref in p.refs:
            u = urlsplit(urljoin(url, ref))
            if u.netloc != 'pawconnectsocial.com': continue
            target = site / unquote(u.path).lstrip('/')
            if u.path.endswith('/'): target = target/'index.html'
            if not target.exists(): errors.append(f'{url}: missing {ref}')
            elif u.fragment and target.suffix == '.html' and u.fragment not in Page(target.read_text()).ids: errors.append(f'{url}: missing anchor {ref}')
    for relative in ['share.html','zh/share.html','recovery.html','zh/recovery.html','invite.html','business/index.html','business/join/index.html','.well-known/apple-app-site-association']:
        file = site/relative
        before = subprocess.check_output(['git','-C',str(site),'show','HEAD:'+relative])
        if file.read_bytes() != before: errors.append(relative+': protected product flow changed')
        if relative.endswith('.html') and '/assets/growth/' in file.read_text(): errors.append(relative+': private flow has marketing scripts')
    zh = (site/'zh/index.html').read_text()
    if not re.search(r'<h1[^>]*>和毛孩子',zh): errors.append('Chinese H1 requires JS')
    if 'id="answer-text"></p>' in zh: errors.append('Recorded answer absent without JS')
    if 'questionList.replaceChildren();\nfor (const [index] of answers.en.entries())' not in (site/'assets/home/home.js').read_text(): errors.append('SSR question hydration duplicates buttons')
    for relative in ['privacy.html','zh/privacy.html']:
        text = (site/relative).read_text()
        if text.count('id="website-analytics"') != 1: errors.append(relative+': missing or duplicate factual analytics disclosure')
        preferences = '/zh/?analytics=settings' if relative.startswith('zh/') else '/?analytics=settings'
        if f'href="{preferences}"' not in text: errors.append(relative+': missing analytics preference control')
        if 'src="/assets/growth/analytics.js' in text: errors.append(relative+': analytics on legal page')
    if enhanced != 46: errors.append(f'Expected 46 marketing pages, found {enhanced}; review sitemap coverage')
    print(json.dumps({'sitemap_urls':len(urls),'enhanced_marketing_pages':enhanced,'tracked_store_links':links,'errors':errors},indent=2))
    return not errors


def live(site):
    urls = [x.text for x in ET.parse(site/'sitemap.xml').findall('.//{*}loc')]
    extra = ['robots.txt','assets/growth/campaign.js','assets/growth/analytics.js','assets/growth/analytics.css','assets/home/home.js','assets/home/appstore-qr.svg']
    urls += ['https://pawconnectsocial.com/'+x for x in extra]
    def verify(url):
        path = urlsplit(url).path.lstrip('/')
        local = site/path
        if url.endswith('/'): local = local/'index.html'
        try:
            request = Request(url+'?growth_verify='+str(int(time.time())),headers={'User-Agent':'PawConnect-site-verification/1.0','Cache-Control':'no-cache'})
            with urlopen(request,timeout=15) as response:
                data = response.read()
                if response.status != 200: return [path, 'http_'+str(response.status)]
            if hashlib.sha256(data).digest() != hashlib.sha256(local.read_bytes()).digest(): return [path,'served_bytes_differ']
        except Exception as error: return [path,str(error)[:160]]
        return None
    with ThreadPoolExecutor(max_workers=6) as pool:
        failures = [x for x in pool.map(verify,urls) if x]
    print(json.dumps({'live_urls':len(urls),'verified_at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'mismatches':failures},indent=2))
    return not failures


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site',type=Path,required=True)
    parser.add_argument('--live',action='store_true',help='Also compare every served sitemap page and foundation asset against this checkout')
    args = parser.parse_args()
    ok = check(args.site.resolve())
    if ok and args.live: ok = live(args.site.resolve())
    raise SystemExit(0 if ok else 1)
