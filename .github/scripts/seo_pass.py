#!/usr/bin/env python3
"""Search tune-up for pawconnectsocial.com. Safe to run more than once.

Run it from the website folder after the page generators (build_site.py,
prepare_growth_site.py and the guide builder), because those rewrite the
same <head> lines:

    python3 .github/scripts/seo_pass.py --site .
    python3 .github/scripts/check_growth_site.py --site .

What it does:
  1. Search titles and descriptions for pages whose titles did not say what
     the page is about (keeps <title>, og:*, and the page schema in step).
  2. Organization + FAQ structured data on the two home pages; the app is
     published by the Organization.
  3. Article structured data on every guide (headline, dates from git).
  4. Links from the app how-to guides to the Singapore guides, and footer
     links to the Singapore guides on every public page.
  5. <lastmod> for every sitemap URL, from the page's last git commit.
"""
import argparse
import html
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit

HOST = 'https://pawconnectsocial.com'
ORG_ID = HOST + '/#org'
APP_STORE = 'https://apps.apple.com/sg/app/id6760605721'
INSTAGRAM = 'https://www.instagram.com/pawconnectsocial/'

# path -> (title, description). Titles get " | PawConnect" unless they start with it.
META = {
    '/': ('PawConnect: Pet health records and vaccine reminders app',
          'Free iPhone app from Singapore for your dog or cat’s vet records, vaccination dates and weight. Get booster reminders and ask PawAI about saved vet reports.'),
    '/zh/': ('PawConnect：宠物健康记录与疫苗提醒应用',
             '新加坡出品的免费 iPhone 应用。保存猫狗的看诊记录、疫苗日期和体重，加强针到期前提醒你，还能问 PawAI 已保存的兽医报告。'),
    '/pet-id/': ('Pet QR ID tag for lost dogs and cats',
                 'A QR tag for your pet’s collar. A finder scans it with any phone camera and sees only what you chose to share. You get an alert. They don’t need the app.'),
    '/zh/pet-id/': ('宠物二维码身份牌：猫狗走失时帮它回家',
                    '挂在项圈上的二维码标签。捡到的人用任何手机相机扫码，只会看到你选择公开的资料，你也会收到通知。对方不需要安装应用。'),
    '/explore/': ('Find vets, groomers and pet-friendly places nearby',
                  'Find vets, groomers, parks and pet-friendly places near you, see prices by pet size, and send a first message that already says what you need.'),
    '/zh/explore/': ('附近的兽医、宠物美容店和宠物友好场所',
                     '找附近的兽医、宠物美容店、公园和宠物友好场所，按宠物体型看价格，第一条消息就把需求说清楚。'),
    '/community/': ('Pet community for dog and cat owners',
                    'Follow other pets, post photos and short Zoomies videos, share walks, and chat privately with the owners you follow.'),
    '/zh/community/': ('猫狗主人的宠物社区',
                       '关注其他宠物，发布照片和 Zoomies 短视频，分享散步，还能和你关注的主人私聊。'),
    '/guides/': ('Pet care guides for Singapore and app how-tos',
                 'Guides for dog and cat owners in Singapore, such as vaccinations and what to do if a pet goes missing, plus step-by-step help with each part of PawConnect.'),
    '/zh/guides/': ('新加坡养宠指南与 PawConnect 使用教程',
                    '写给新加坡猫狗主人的指南，例如疫苗接种和宠物走失时该怎么做，以及 PawConnect 各项功能的分步教程。'),
    '/guides/pet-id/': ('How to set up a QR ID tag for your pet',
                        'Set up your pet’s QR ID in PawConnect, check what a finder will see, then share the code or print it for the collar.'),
    '/zh/guides/pet-id/': ('如何设置宠物二维码身份牌',
                           '在 PawConnect 设置宠物二维码身份卡，先确认捡到的人能看到哪些资料，再分享或打印出来挂在项圈上。'),
    '/guides/nearby/': ('Find a vet or groomer near you',
                        'Use Explore in PawConnect to shortlist a nearby vet or groomer, then check opening hours and how to contact them before you go.'),
    '/zh/guides/nearby/': ('寻找附近的兽医或宠物美容店',
                           '用 PawConnect 的探索页面挑选附近的兽医或美容店，出发前先确认营业时间和联系方式。'),
    '/guides/pawshop/': ('Browse and save pet supplies in PawShop',
                         'Browse pet supplies in PawShop, save the ones you want to compare, then check the current price, stock and shipping with the seller.'),
    '/zh/guides/pawshop/': ('在 PawShop 浏览和收藏宠物用品',
                            '在 PawShop 浏览宠物用品，先收藏想比较的，再到商家页面确认最新价格、库存和运费。'),
    '/guides/walks/': ('Dog walk tracker: record a walk with your pet',
                       'Start the walk tracker when you head out to get the route and distance, or log the walk after you get back.'),
    '/zh/guides/walks/': ('遛狗记录：记录和宠物一起散步',
                          '出门时开始追踪，记录路线和距离；忘了的话，回家后也可以手动补记。'),
    '/guides/community/': ('Share pet photos and short videos in Community',
                           'Find pets to follow, or post photos, a story or a short Zoomie video in the PawConnect community.'),
    '/zh/guides/community/': ('在社区分享宠物照片和短视频',
                              '在 PawConnect 社区发现想关注的宠物，或分享照片、限时动态和短视频。'),
    '/guides/pet-profile/': ('Create a profile for each dog or cat',
                             'Give each pet its own profile in PawConnect so vet records, weight and reminders stay separate when you have more than one.'),
    '/zh/guides/pet-profile/': ('为每只猫狗建立独立的宠物档案',
                                '在 PawConnect 为每只宠物建立独立档案，家里有几只宠物时，看诊记录、体重和提醒也不会混在一起。'),
    '/guides/nutrition/': ('Track your pet’s food and allergies',
                           'Record what your dog or cat eats and any known allergies, so whoever feeds them can check the current food in one place.'),
    '/zh/guides/nutrition/': ('记录宠物的食物和过敏原',
                              '记下猫狗目前吃的食物和已知的过敏，帮忙喂食的人也能在同一个地方查到。'),
    '/guides/milestones/': ('Log pet milestones and training progress',
                            'Save milestones and training notes, like a first calm car ride or a new trick, with the pet they belong to.'),
    '/zh/guides/milestones/': ('记录宠物的成长里程碑和训练进度',
                               '把第一次乖乖坐车、学会新技能这类里程碑和训练笔记，保存在对应的宠物名下。'),
    '/guides/emergency/': ('Keep your pet’s emergency contacts ready',
                           'Save the contacts you’d need if your pet goes missing or needs urgent help, separately from what a stranger sees on the QR tag.'),
    '/zh/guides/emergency/': ('提前准备好宠物的紧急联系人',
                              '把宠物走失或需要紧急帮助时要用的联系方式先存好，和陌生人扫码看到的资料分开。'),
    '/guides/messages/': ('Message other pet owners privately',
                          'Move a conversation from Community to a private chat in Messages, and check who is in it before you share details.'),
    '/zh/guides/messages/': ('私聊其他宠物主人',
                             '把社区里的对话转到私聊继续，分享细节前先确认对话里有谁。'),
}

# Guide -> Singapore guide it should link to in "Related guides".
SG_VACCINES = ('dog-cat-vaccinations-singapore', 'Dog and cat vaccinations in Singapore', '新加坡猫狗疫苗')
SG_LOST = ('lost-pet-singapore', 'If your pet goes missing in Singapore', '在新加坡，宠物走失时')
RELATED = {
    'reminders': SG_VACCINES, 'vaccination-papers': SG_VACCINES, 'health-records': SG_VACCINES,
    'pet-id': SG_LOST, 'emergency': SG_LOST,
}
FOOTER = {
    'en': ('<a href="/guides/">Guides</a>',
           '<a href="/guides/dog-cat-vaccinations-singapore/">Vaccinations in Singapore</a><a href="/guides/lost-pet-singapore/">Lost pet in Singapore</a>'),
    'zh': ('<a href="/zh/guides/">使用指南</a>',
           '<a href="/zh/guides/dog-cat-vaccinations-singapore/">新加坡猫狗疫苗</a><a href="/zh/guides/lost-pet-singapore/">新加坡宠物走失</a>'),
}
# Guide-folder pages that are tools, not articles.
NOT_ARTICLES = {'vaccine-schedule-calculator'}
# Product flows the growth check protects byte-for-byte.
PROTECTED = {'share.html', 'zh/share.html', 'recovery.html', 'zh/recovery.html', 'invite.html',
             'business/index.html', 'business/join/index.html', 'pass.html'}


def attr(text):
    return html.escape(text, quote=True).replace('&#x27;', '’')


def page_file(site, path):
    rel = path.lstrip('/')
    return site / (rel + 'index.html' if rel == '' or rel.endswith('/') else rel)


def git_dates(site, rel):
    out = subprocess.run(['git', '-C', str(site), 'log', '--format=%cs', '--', rel],
                         capture_output=True, text=True).stdout.split()
    return (out[-1], out[0]) if out else (None, None)


def schema(text):
    m = re.search(r'(<script id="pc-growth-schema" type="application/ld\+json">)(.*?)(</script>)', text, re.S)
    return (m, json.loads(m[2])) if m else (None, None)


def put_schema(text, m, data):
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return text[:m.start(2)] + raw + text[m.end(2):]


def set_meta(text, title, desc):
    full = title if title.startswith('PawConnect') else title + ' | PawConnect'
    text = re.sub(r'<title>.*?</title>', lambda _: '<title>' + html.escape(full, quote=False) + '</title>', text, count=1, flags=re.S)
    for pat, val in [(r'(<meta name="description" content=")[^"]*(")', desc),
                     (r'(<meta property="og:title" content=")[^"]*(")', full),
                     (r'(<meta property="og:description" content=")[^"]*(")', desc),
                     (r'(<meta name="twitter:title" content=")[^"]*(")', full),
                     (r'(<meta name="twitter:description" content=")[^"]*(")', desc)]:
        text = re.sub(pat, lambda m: m[1] + attr(val) + m[2], text, count=1)
    m, data = schema(text)
    if data:
        for node in data['@graph']:
            if node.get('@type') == 'WebPage':
                node['name'], node['description'] = full, desc
        text = put_schema(text, m, data)
    return text


def org(lang):
    return {
        '@type': 'Organization', '@id': ORG_ID, 'name': 'PawConnect', 'url': HOST + '/',
        'logo': {'@type': 'ImageObject', 'url': HOST + '/assets/app-icon.png', 'width': 256, 'height': 256},
        'email': 'support@pawconnectsocial.com',
        'sameAs': [INSTAGRAM, APP_STORE],
        'founder': {'@type': 'Person', 'name': 'Jun Man Chin', 'url': HOST + '/press/'},
        'areaServed': {'@type': 'Country', 'name': 'Singapore'},
    }


def home(text, url, lang):
    m, data = schema(text)
    graph = [n for n in data['@graph'] if n.get('@type') not in ('Organization', 'FAQPage')]
    for n in graph:
        if n.get('@type') in ('WebSite', 'SoftwareApplication'):
            n['publisher'] = {'@id': ORG_ID}
    graph.append(org(lang))
    faq = []
    for q, a in re.findall(r'<details><summary[^>]*>(.*?)</summary><p[^>]*>(.*?)</p></details>', text, re.S):
        a_text = html.unescape(re.sub('<[^>]+>', '', a)).strip()
        if '<a ' in a or not a_text:
            continue
        faq.append({'@type': 'Question', 'name': html.unescape(re.sub('<[^>]+>', '', q)).strip(),
                    'acceptedAnswer': {'@type': 'Answer', 'text': a_text}})
    if faq:
        graph.append({'@type': 'FAQPage', '@id': url + '#faq', 'inLanguage': 'zh-Hans' if lang == 'zh' else 'en',
                      'mainEntity': faq})
    data['@graph'] = graph
    return put_schema(text, m, data)


def article(site, rel, text, url, lang, remove=False):
    m, data = schema(text)
    if not data:
        return text
    graph = [n for n in data['@graph'] if n.get('@type') != 'Article']
    if remove:
        data['@graph'] = graph
        return put_schema(text, m, data)
    page = next(n for n in graph if n.get('@type') == 'WebPage')
    h1 = html.unescape(re.sub('<[^>]+>', '', re.search(r'<h1[^>]*>(.*?)</h1>', text, re.S)[1])).strip()
    image = re.search(r'<meta property="og:image" content="([^"]+)"', text)
    first, last = git_dates(site, rel)
    node = {'@type': 'Article', '@id': url + '#article', 'headline': h1[:110],
            'description': page.get('description', ''), 'inLanguage': page.get('inLanguage'),
            'mainEntityOfPage': {'@id': page['@id']},
            'author': {'@type': 'Organization', '@id': ORG_ID, 'name': 'PawConnect', 'url': HOST + '/'},
            'publisher': {'@type': 'Organization', '@id': ORG_ID, 'name': 'PawConnect',
                          'logo': {'@type': 'ImageObject', 'url': HOST + '/assets/app-icon.png'}}}
    if image:
        node['image'] = html.unescape(image[1])
    if first:
        node['datePublished'], node['dateModified'] = first, last
    graph.append(node)
    data['@graph'] = graph
    return put_schema(text, m, data)


def related(text, slug, lang):
    target = RELATED.get(slug)
    if not target:
        return text
    prefix = '/zh' if lang == 'zh' else ''
    href = f'{prefix}/guides/{target[0]}/'
    if f'href="{href}"' in text:
        return text
    label = target[2] if lang == 'zh' else target[1]
    return re.sub(r'(<ul class="related">)', lambda m: m[1] + f'<li><a href="{href}">{label}</a></li>', text, count=1)


def footer(text, lang):
    anchor, extra = FOOTER[lang]
    m = re.search(r'<footer\b.*?</footer>', text, re.S)
    if not m or extra in m[0] or anchor not in m[0]:
        return text
    return text[:m.start()] + m[0].replace(anchor, anchor + extra, 1) + text[m.end():]


def sitemap(site):
    path = site / 'sitemap.xml'
    raw = path.read_text()

    def fix(m):
        block, loc = m[0], m[1]
        f = page_file(site, urlsplit(loc).path)
        _, last = git_dates(site, str(f.relative_to(site)))
        if not last:
            return block
        if '<lastmod>' in block:
            return re.sub(r'<lastmod>[^<]*</lastmod>', f'<lastmod>{last}</lastmod>', block)
        return block.replace('</loc>', f'</loc><lastmod>{last}</lastmod>', 1)
    path.write_text(re.sub(r'<url>\s*<loc>([^<]+)</loc>.*?</url>', fix, raw, flags=re.S))


def run(site):
    changed = []
    for f in sorted(site.rglob('*.html')):
        rel = str(f.relative_to(site))
        if rel in PROTECTED or rel.startswith(('.', 'assets/', 'node_modules/')) or 'commission-factory' in rel:
            continue
        before = text = f.read_text()
        path = '/' + (rel[:-len('index.html')] if rel.endswith('index.html') else rel)
        url = HOST + path
        lang = 'zh' if rel.startswith('zh/') else 'en'
        if path in META:
            text = set_meta(text, *META[path])
        if path in ('/', '/zh/'):
            text = home(text, url, lang)
        g = re.fullmatch(r'(?:zh/)?guides/([a-z-]+)/index\.html', rel)
        if g:
            text = article(site, rel, text, url, lang, remove=g[1] in NOT_ARTICLES)
            text = related(text, g[1], lang)
        text = footer(text, lang)
        if text != before:
            f.write_text(text)
            changed.append(rel)
    sitemap(site)
    print(json.dumps({'pages_changed': len(changed)}, indent=2))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--site', type=Path, required=True)
    run(p.parse_args().site.resolve())
