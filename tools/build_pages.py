#!/usr/bin/env python3
"""Stamp the parts every page shares into each page: icon, header, menu, footer and the list of modules.

The pages are ordinary HTML files, edited by hand. Only the text between a pair of markers such as
<!-- header --> and <!-- /header --> is written here, from data/modules.json and the settings below. To rename the
site or a module, change it here or there and run, from the repository root:
    python3 tools/build_pages.py            # write
    python3 tools/build_pages.py --check    # only report pages that are out of date
"""
import glob, html, json, os, re, sys

SITE = 'AnaFay'
REPOSITORY = 'https://github.com/TRG-UCLA/AnaFay'
MENU = [('Home', 'index.html'), ('Map', 'map.html'), ('Modules', 'modules.html'), ('Data', 'data.html'),
        ('Methods', 'methods.html'), ('Code', 'code.html'), ('About', 'about.html')]
MARK = ('<path d="M37 5H59L24 94H2Z" fill="{b}"/>'       # the letter A: its left leg is a fault, its right side has slipped down along it
        '<path d="M60.7 21H69.7L98 94H75L69.2 80H37.5L44.2 63H62.1L58.4 45.6 53.8 38.5Z" fill="{a}"/>')
LANGUAGES = ('<div class="lang" role="group" aria-label="Language, dil" data-live hidden><button type="button" data-lang="en" lang="en">English</button>'
             '<button type="button" data-lang="tr" lang="tr">Türkçe</button></div>')      # assets/lang/lang.js shows it and makes it work
e = html.escape


def modules():
    return json.load(open('data/modules.json', encoding='utf-8'))


def head(up):
    icon = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='-24 -24 148 148'><rect x='-24' y='-24' width='148' height='148' rx='30' fill='#0B3A43'/>"
            + MARK.format(a='#EAF6F5', b='#FF6A3D').replace('"', "'") + '</svg>').replace('#', '%23').replace('<', '%3C').replace('>', '%3E')
    return (f'<link rel="icon" href="data:image/svg+xml,{icon}">\n<link rel="stylesheet" href="{up}assets/style.css">\n'
            f'<script src="{up}assets/lang/lang.js"></script>\n<script src="{up}assets/lang/tr.js"></script>')


def header(up, page):
    cur = lambda p: ' aria-current="page"' if p == page else ''
    menu = ''.join(f'<a href="{up}{p}"{cur(p)}>{t}</a>' for t, p in MENU)
    mods = ''.join(f'<a href="{up}{m["page"]}"{cur(m["page"] + "index.html")}><b>{e(m["name"])}</b> <span>{e(m["english"])}</span></a>'
                   for m in modules()['modules'] if m['page'])
    return (f'<a class="skip" href="#main">Skip to content</a>\n<header class="site-head">\n'
            f'<div class="row"><a class="brand" href="{up}index.html"><svg viewBox="0 0 100 100" aria-hidden="true">{MARK.format(a="#EAF6F5", b="#FF6A3D")}</svg>{SITE}</a>'
            f'<nav aria-label="Pages">{menu}</nav>{LANGUAGES}</div>\n'
            f'<div class="row mods"><span class="label">Modules</span><nav aria-label="Modules">{mods}</nav></div>\n</header>')


def footer(up, page):
    return (f'<footer class="site"><div>{SITE}: open tools and data for seismic hazard in Türkiye. For research and education, not for design or '
            f'emergency decisions. <a href="{up}feedback.html">Report a problem or suggest an improvement</a>.</div></footer>')


def module_list(up, page):
    d = modules()
    row = lambda m: (f'<li id="{m["id"]}"><div class="name">' + (f'<a href="{up}{m["page"]}">{e(m["name"])}</a>' if m['page'] else e(m['name']))
                     + f'<small>{e(m["english"])}</small></div><div><p>{e(m["text"])}</p>' + (f'<p class="from">{e(m["from"])}</p>' if m['from'] else '')
                     + f'</div><div class="status {m["status"]}">{e(d["status"][m["status"]])}</div></li>')
    return '<ul class="modules">\n' + '\n'.join(map(row, d['modules'])) + '\n</ul>'


def main():
    stale = []
    for path in sorted(glob.glob('*.html') + glob.glob('*/index.html')):
        up = '../' * path.count('/')
        old = text = open(path, encoding='utf-8').read()
        for name, make in [('head', lambda u, p: head(u)), ('header', header), ('footer', footer), ('modules', module_list)]:
            text = re.sub(rf'(<!-- {name} -->).*?(<!-- /{name} -->)', lambda m: m[1] + '\n' + make(up, path.replace(os.sep, '/')) + '\n' + m[2], text, flags=re.S)
        if text != old:
            stale.append(path)
            if '--check' not in sys.argv:
                open(path, 'w', encoding='utf-8').write(text)
    print(('Out of date: ' if '--check' in sys.argv else 'Written: ') + (', '.join(stale) or 'none'))
    if '--check' in sys.argv and stale:
        sys.exit(1)


if __name__ == '__main__':
    main()
