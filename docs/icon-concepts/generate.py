#!/usr/bin/env python3
"""Single geometry source for the ContactsX Paper Signal brand mark.

Paper Signal (shared with MailX): warm paper plate, acid-lime diagonal wedge,
carbon-ink chamfered slab carrying a cream contact card with an ink glyph and
a lime seal sticker. Authored on the 108x108 Android adaptive viewport; every
asset is generated from this file.

Run from repo root: python3 docs/icon-concepts/generate.py
"""
import os
import subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'docs', 'icon-concepts')

PAPER = '#F2F0E8'
PAPER_HI = '#FBFAF4'
INK = '#0A0B09'
LIME = '#C8FF14'

SLAB = 'M40,26 H68 L82,40 V68 L68,82 H40 L26,68 V40 Z'
WEDGE = 'M108,0 V108 H0 Z'
CARD = 'M38,36 H70 V61 L63,68 H38 Z'
HEAD_C = (48.0, 47.0)
HEAD_R = 4.0
SHOULDERS = 'M42,64 V61 Q42,55 48,55 Q54,55 54,61 V64'
LINE1 = 'M58,45 H67'
LINE2 = 'M58,53 H64'
SEAL_C = (70.0, 70.0)
SEAL_R = 6.0


def fmt(v):
    return f'{round(v, 2):g}'


def glyph_svg(color, stroke_w=2.8):
    cx, cy = HEAD_C
    r = HEAD_R
    return f"""
  <path d="{SHOULDERS}" fill="none" stroke="{color}" stroke-width="{stroke_w}" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{color}" stroke-width="{stroke_w}"/>
  <path d="{LINE1}" fill="none" stroke="{color}" stroke-width="{stroke_w}" stroke-linecap="round"/>
  <path d="{LINE2}" fill="none" stroke="{color}" stroke-width="{stroke_w}" stroke-linecap="round"/>
"""


def seal_svg(fill, stroke, plus):
    cx, cy = SEAL_C
    half = 2.5
    sw = 2.0
    return f"""
  <circle cx="{cx}" cy="{cy}" r="{SEAL_R}" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>
  <path d="M{cx - half},{cy} H{cx + half} M{cx},{cy - half} V{cy + half}" stroke="{plus}" stroke-width="{sw}" stroke-linecap="round"/>
"""


def mark_inner(mono=False):
    if mono:
        return f"""
    <path d="{CARD}" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round"/>
    {glyph_svg('#FFFFFF', 2.8)}
    <circle cx="{SEAL_C[0]}" cy="{SEAL_C[1]}" r="{SEAL_R}" fill="#FFFFFF"/>
"""
    return f"""
    <path d="{WEDGE}" fill="{LIME}"/>
    <path d="{SLAB}" fill="{INK}"/>
    <path d="{CARD}" fill="{PAPER_HI}"/>
    {glyph_svg(INK, 2.8)}
    {seal_svg(LIME, INK, INK)}
"""


def web_svg(px=64, rounded=True):
    rx = px * 18 / 64
    clip = ''
    if rounded:
        clip = f'<clipPath id="tile{px}"><rect x="0" y="0" width="{px}" height="{px}" rx="{fmt(rx)}"/></clipPath>'
    wrap_open = f'<g clip-path="url(#tile{px})">' if rounded else '<g>'
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{px}" height="{px}" viewBox="0 0 {px} {px}" fill="none">
  <defs>{clip}</defs>
  {wrap_open}
    <rect x="0" y="0" width="{px}" height="{px}" fill="{PAPER}"/>
    <g transform="scale({px/108:.6f})">{mark_inner()}
    </g>
  </g>
</svg>
"""


def android_vectors():
    cx, cy = HEAD_C
    r = HEAD_R
    st = 2.8
    bg = f"""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:pathData="M0,0h108v108h-108z" android:fillColor="#FF{PAPER[1:]}"/>
</vector>
"""
    fg = f"""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:pathData="{WEDGE}" android:fillColor="#FF{LIME[1:]}"/>
  <path android:pathData="{SLAB}" android:fillColor="#FF{INK[1:]}"/>
  <path android:pathData="{CARD}" android:fillColor="#FF{PAPER_HI[1:]}"/>
  <path android:pathData="{SHOULDERS}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="{st}" android:strokeLineCap="round" android:strokeLineJoin="round"/>
  <path android:pathData="M{cx - r},{cy} a{r},{r} 0 1 0 {2*r},0 a{r},{r} 0 1 0 {-2*r},0" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="{st}"/>
  <path android:pathData="{LINE1}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="{st}" android:strokeLineCap="round"/>
  <path android:pathData="{LINE2}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="{st}" android:strokeLineCap="round"/>
  <path android:pathData="M{SEAL_C[0] - SEAL_R},{SEAL_C[1]} a{SEAL_R},{SEAL_R} 0 1 0 {2*SEAL_R},0 a{SEAL_R},{SEAL_R} 0 1 0 {-2*SEAL_R},0" android:fillColor="#FF{LIME[1:]}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="1.5"/>
  <path android:pathData="M{SEAL_C[0] - 2.5},{SEAL_C[1]} H{SEAL_C[0] + 2.5} M{SEAL_C[0]},{SEAL_C[1] - 2.5} V{SEAL_C[1] + 2.5}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="2" android:strokeLineCap="round"/>
</vector>
"""
    mono = f"""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:pathData="{CARD}" android:strokeColor="#FFFFFFFF" android:strokeWidth="2.4" android:strokeLineJoin="round"/>
  <path android:pathData="{SHOULDERS}" android:strokeColor="#FFFFFFFF" android:strokeWidth="{st}" android:strokeLineCap="round" android:strokeLineJoin="round"/>
  <path android:pathData="M{cx - r},{cy} a{r},{r} 0 1 0 {2*r},0 a{r},{r} 0 1 0 {-2*r},0" android:strokeColor="#FFFFFFFF" android:strokeWidth="{st}"/>
  <path android:pathData="{LINE1}" android:strokeColor="#FFFFFFFF" android:strokeWidth="{st}" android:strokeLineCap="round"/>
  <path android:pathData="{LINE2}" android:strokeColor="#FFFFFFFF" android:strokeWidth="{st}" android:strokeLineCap="round"/>
  <path android:pathData="M{SEAL_C[0] - SEAL_R},{SEAL_C[1]} a{SEAL_R},{SEAL_R} 0 1 0 {2*SEAL_R},0 a{SEAL_R},{SEAL_R} 0 1 0 {-2*SEAL_R},0" android:fillColor="#FFFFFFFF"/>
</vector>
"""
    stat = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
  <path android:pathData="M4,5 H19 V17 L16,20 H4 Z" android:strokeColor="#FFFFFFFF" android:strokeWidth="1.8" android:strokeLineJoin="round"/>
  <path android:pathData="M8,14 V12.6 Q8,10.8 9.8,10.8 Q11.6,10.8 11.6,12.6 V14" android:strokeColor="#FFFFFFFF" android:strokeWidth="1.6" android:strokeLineCap="round" android:strokeLineJoin="round"/>
  <path android:pathData="M9.6,8.3 m-1.1,0 a1.1,1.1 0 1 0 2.2,0 a1.1,1.1 0 1 0 -2.2,0" android:strokeColor="#FFFFFFFF" android:strokeWidth="1.6"/>
  <path android:pathData="M13.5,9 H17 M13.5,12 H15.8" android:strokeColor="#FFFFFFFF" android:strokeWidth="1.6" android:strokeLineCap="round"/>
</vector>
"""
    return bg, fg, mono, stat


def preview_sheet():
    def tile(x, y, size, shape):
        inner = f'<g transform="scale({size/108:.6f})">{mark_inner()}</g>'
        if shape == 'circle':
            cid = f'c{int(x)}{int(y)}'
            clip = f'<clipPath id="{cid}"><circle cx="{x+size/2}" cy="{y+size/2}" r="{size/2}"/></clipPath>'
            return (f'{clip}<g clip-path="url(#{cid})"><rect x="{x}" y="{y}" width="{size}" height="{size}" fill="{PAPER}"/>'
                    f'<g transform="translate({x} {y})">{inner}</g></g>')
        return (f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="{size*0.2:.2f}" fill="{PAPER}" stroke="{INK}" stroke-width="1.5"/>'
                f'<g transform="translate({x} {y})">{inner}</g>')

    parts = [tile(x, 60, 160, shape) for x, shape in [(40, 'round'), (250, 'circle'), (460, 'round')]]
    ladder = [tile(40 + i * 120, 260, size, 'round') for i, size in enumerate([96, 72, 54, 40])]
    mono_inner = f'<g transform="scale({160/108:.6f})">{mark_inner(mono=True)}</g>'
    mono_tile = f'<rect x="690" y="60" width="160" height="160" rx="32" fill="{INK}"/><g transform="translate(690 60)">{mono_inner}</g>'
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="410" viewBox="0 0 1080 410">
  <rect width="1080" height="410" fill="{PAPER}"/>
  <text x="40" y="34" fill="{INK}" font-family="IBM Plex Mono, monospace" font-size="14" font-weight="bold" letter-spacing="2">CONTACTSX / PAPER SIGNAL MARK</text>
  <text x="1040" y="34" fill="#6E7168" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" letter-spacing="1.5">SHARED WITH MAILX / 108 GRID</text>
  {' '.join(parts + ladder)}
  {mono_tile}
  <text x="40" y="246" fill="#6E7168" font-family="IBM Plex Mono, monospace" font-size="12" letter-spacing="1.5">ADAPTIVE LADDER 96 / 72 / 54 / 40</text>
</svg>
"""


def main():
    os.makedirs(OUT, exist_ok=True)
    svg64 = web_svg(64)
    for path in [os.path.join(ROOT, 'assets', 'icon.svg'),
                 os.path.join(ROOT, 'apps', 'web', 'public', 'favicon.svg')]:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w') as f:
            f.write(svg64)
    master = os.path.join(OUT, 'contactsx-logo-master.svg')
    with open(master, 'w') as f:
        f.write(web_svg(512))
    sheet = os.path.join(OUT, 'preview-sheet.svg')
    with open(sheet, 'w') as f:
        f.write(preview_sheet())
    bg, fg, mono, stat = android_vectors()
    res = os.path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'res')
    if os.path.isdir(res):
        d = os.path.join(res, 'drawable')
        os.makedirs(d, exist_ok=True)
        for name, content in [('ic_launcher_background.xml', bg),
                              ('ic_launcher_foreground.xml', fg),
                              ('ic_launcher_monochrome.xml', mono),
                              ('ic_stat_contactsx.xml', stat)]:
            with open(os.path.join(d, name), 'w') as f:
                f.write(content)
    pub = os.path.join(ROOT, 'apps', 'web', 'public')
    try:
        for name, size in [('icon-192.png', 192), ('icon-512.png', 512), ('apple-touch-icon.png', 180),
                           ('favicon-32x32.png', 32), ('favicon-16x16.png', 16)]:
            src = master
            if name == 'apple-touch-icon.png':
                tmp = os.path.join(OUT, 'apple-touch-square.svg')
                with open(tmp, 'w') as f:
                    f.write(web_svg(180, rounded=False))
                src = tmp
            subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), src, '-o', os.path.join(pub, name)], check=True)
        subprocess.run(['rsvg-convert', sheet, '-o', os.path.join(OUT, 'preview-sheet.png')], check=True)
        subprocess.run(['rsvg-convert', '-w', '512', '-h', '512', master, '-o',
                        os.path.join(OUT, 'contactsx-logo-master.png')], check=True)
    except Exception as e:  # pragma: no cover
        print('rsvg-convert skipped:', e)
    print('generated Paper Signal logo assets for ContactsX')


if __name__ == '__main__':
    main()
