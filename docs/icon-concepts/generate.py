#!/usr/bin/env python3
"""Single geometry source for the ContactsX Switchboard brand mark.

Graphic Realism / Switchboard: deep teal field, a cream index card with a
clipped corner, punched holes on the left edge and a mint top tab, carrying an
ink contact-card glyph (head, shoulders, two text lines) with a mint hard
shadow. Authored on the 108x108 Android adaptive viewport; every asset is
generated from this file.

Run from repo root: python3 docs/icon-concepts/generate.py
"""
import os
import subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'docs', 'icon-concepts')

FIELD_1, FIELD_2 = '#0E3B35', '#05110F'
CREAM, CREAM_HI = '#EDE6D2', '#F8F3E5'
INK = '#0B1614'
MINT = '#5CF2D6'
AMBER = '#FFB020'


def fmt(v):
    return f'{round(v, 2):g}'


def shapes():
    """Geometry in 108-space. All ink sits inside r <= 33 from (54,54)."""
    card = 'M34,37 H74 V63 L62,75 H34 Z'
    shadow = 'M37,40 H77 V66 L65,78 H37 Z'
    tab = 'M38,30 H57 L61,34 V37 H38 Z'
    holes = [(38.2, 45), (38.2, 54), (38.2, 63)]
    head_c = (47.0, 50.5)
    head_r = 4.4
    shoulders = 'M41,67 V63 Q41,58 47,58 Q53,58 53,63 V67'
    line1 = 'M59,48 H71'
    line2 = 'M59,57 H67.5'
    return dict(card=card, shadow=shadow, tab=tab, holes=holes, head_c=head_c,
                head_r=head_r, shoulders=shoulders, line1=line1, line2=line2)


def glyph_svg(color, stroke_w=3.1):
    g = shapes()
    cx, cy = g['head_c']
    r = g['head_r']
    return f"""
  <path d="{g['shoulders']}" fill="none" stroke="{color}" stroke-width="{stroke_w}" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{color}" stroke-width="{stroke_w}"/>
  <path d="{g['line1']}" fill="none" stroke="{color}" stroke-width="{stroke_w}" stroke-linecap="round"/>
  <path d="{g['line2']}" fill="none" stroke="{color}" stroke-width="{stroke_w}" stroke-linecap="round"/>
"""


def web_svg(px=64):
    g = shapes()
    holes = ''.join(
        f'<circle cx="{x}" cy="{y}" r="1.15" fill="{INK}"/>' for x, y in g['holes']
    )
    rx = px * 18 / 64
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{px}" height="{px}" viewBox="0 0 {px} {px}" fill="none">
  <defs>
    <linearGradient id="field" x1="{fmt(px*0.08)}" y1="0" x2="{fmt(px*0.92)}" y2="{px}" gradientUnits="userSpaceOnUse">
      <stop stop-color="{FIELD_1}"/>
      <stop offset="1" stop-color="{FIELD_2}"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="{px}" height="{px}" rx="{fmt(rx)}" fill="url(#field)"/>
  <rect x="{fmt(px*1.5/64)}" y="{fmt(px*1.5/64)}" width="{fmt(px*61/64)}" height="{fmt(px*61/64)}" rx="{fmt(rx-1.5)}" stroke="{MINT}" stroke-opacity=".35" stroke-width="{fmt(px*1.5/64)}"/>
  <g transform="scale({px/108:.6f})">
    <path d="{g['shadow']}" fill="{MINT}"/>
    <path d="{g['tab']}" fill="{MINT}" stroke="{INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="{g['card']}" fill="{CREAM}" stroke="{INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M34,41 H74" stroke="{CREAM_HI}" stroke-width="1.2"/>
    {holes}
    {glyph_svg(INK, 3.1)}
    <circle cx="36.8" cy="71.8" r="1.3" fill="{AMBER}"/>
  </g>
</svg>
"""


def android_vectors():
    g = shapes()
    st = 3.1
    cx, cy = g['head_c']
    r = g['head_r']
    bg = f"""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:pathData="M0,0h108v108h-108z">
    <aapt:attr name="android:fillColor">
      <gradient android:type="linear" android:startX="6" android:startY="4" android:endX="102" android:endY="104">
        <item android:offset="0" android:color="#FF{FIELD_1[1:]}"/>
        <item android:offset="1" android:color="#FF{FIELD_2[1:]}"/>
      </gradient>
    </aapt:attr>
  </path>
</vector>
"""
    holes_xml = ''.join(
        f'<path android:pathData="M{x},{y} m-1.15,0 a1.15,1.15 0 1 0 2.3,0 a1.15,1.15 0 1 0 -2.3,0" android:fillColor="#FF{INK[1:]}"/>'
        for x, y in g['holes']
    )
    fg = f"""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:pathData="{g['shadow']}" android:fillColor="#FF{MINT[1:]}"/>
  <path android:pathData="{g['tab']}" android:fillColor="#FF{MINT[1:]}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="1.6" android:strokeLineJoin="round"/>
  <path android:pathData="{g['card']}" android:fillColor="#FF{CREAM[1:]}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="1.8" android:strokeLineJoin="round"/>
  <path android:pathData="M34,41 H74" android:strokeColor="#FF{CREAM_HI[1:]}" android:strokeWidth="1.2"/>
  {holes_xml}
  <path android:pathData="{g['shoulders']}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="{st}" android:strokeLineCap="round" android:strokeLineJoin="round"/>
  <path android:pathData="M{cx - r},{cy} a{r},{r} 0 1 0 {2*r},0 a{r},{r} 0 1 0 {-2*r},0" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="{st}"/>
  <path android:pathData="{g['line1']}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="{st}" android:strokeLineCap="round"/>
  <path android:pathData="{g['line2']}" android:strokeColor="#FF{INK[1:]}" android:strokeWidth="{st}" android:strokeLineCap="round"/>
  <path android:pathData="M36.8,71.8 m-1.3,0 a1.3,1.3 0 1 0 2.6,0 a1.3,1.3 0 1 0 -2.6,0" android:fillColor="#FF{AMBER[1:]}"/>
</vector>
"""
    mono = f"""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:pathData="{g['tab']}" android:fillColor="#FFFFFFFF"/>
  <path android:pathData="{g['card']}" android:strokeColor="#FFFFFFFF" android:strokeWidth="2.4" android:strokeLineJoin="round"/>
  <path android:pathData="{g['shoulders']}" android:strokeColor="#FFFFFFFF" android:strokeWidth="{st}" android:strokeLineCap="round" android:strokeLineJoin="round"/>
  <path android:pathData="M{cx - r},{cy} a{r},{r} 0 1 0 {2*r},0 a{r},{r} 0 1 0 {-2*r},0" android:strokeColor="#FFFFFFFF" android:strokeWidth="{st}"/>
  <path android:pathData="{g['line1']}" android:strokeColor="#FFFFFFFF" android:strokeWidth="{st}" android:strokeLineCap="round"/>
  <path android:pathData="{g['line2']}" android:strokeColor="#FFFFFFFF" android:strokeWidth="{st}" android:strokeLineCap="round"/>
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
    g = shapes()
    holes = ''.join(f'<circle cx="{x}" cy="{y}" r="1.15" fill="{INK}"/>' for x, y in g['holes'])
    glyph = f"""<path d="{g['shadow']}" fill="{MINT}"/>
<path d="{g['tab']}" fill="{MINT}" stroke="{INK}" stroke-width="1.6" stroke-linejoin="round"/>
<path d="{g['card']}" fill="{CREAM}" stroke="{INK}" stroke-width="1.8" stroke-linejoin="round"/>
<path d="M34,41 H74" stroke="{CREAM_HI}" stroke-width="1.2"/>
{holes}{glyph_svg(INK, 3.1)}
<circle cx="36.8" cy="71.8" r="1.3" fill="{AMBER}"/>"""

    def tile(x, y, size, shape):
        if shape == 'circle':
            cid = f'c{int(x)}{int(y)}'
            return (f'<clipPath id="{cid}"><circle cx="{x+size/2}" cy="{y+size/2}" r="{size/2}"/></clipPath>'
                    f'<g clip-path="url(#{cid})"><rect x="{x}" y="{y}" width="{size}" height="{size}" fill="url(#field)"/>'
                    f'<g transform="translate({x} {y}) scale({size/108:.6f})">{glyph}</g></g>')
        return (f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="{size*0.225:.2f}" fill="url(#field)"/>'
                f'<g transform="translate({x} {y}) scale({size/108:.6f})">{glyph}</g>')

    parts = [tile(x, 60, 160, shape) for x, shape in [(40, 'round'), (250, 'circle'), (460, 'round')]]
    ladder = [tile(40 + i * 120, 260, size, 'round') for i, size in enumerate([96, 72, 54, 40])]
    mono_glyph = glyph.replace(INK, '#FFFFFF').replace(CREAM, '#FFFFFF').replace(MINT, '#FFFFFF').replace(AMBER, '#FFFFFF').replace(CREAM_HI, '#FFFFFF')
    body = '\n'.join(parts + ladder)
    dark = f'<rect x="690" y="60" width="160" height="160" rx="36" fill="#071a17"/><g transform="translate(690 60) scale(1.4815)">{mono_glyph}</g>'
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="410" viewBox="0 0 1080 410">
  <defs>
    <linearGradient id="field" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="{FIELD_1}"/><stop offset="1" stop-color="{FIELD_2}"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="410" fill="#081a17"/>
  <text x="40" y="34" fill="{MINT}" font-family="IBM Plex Mono, monospace" font-size="14" letter-spacing="2">CONTACTSX / SWITCHBOARD MARK</text>
  <text x="1040" y="34" fill="#9db7b0" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" letter-spacing="1.5">GRAPHIC REALISM / 108 GRID</text>
  {body}
  {dark}
  <text x="40" y="246" fill="#9db7b0" font-family="IBM Plex Mono, monospace" font-size="12" letter-spacing="1.5">ADAPTIVE LADDER 96 / 72 / 54 / 40</text>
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
                    f.write(web_svg(180).replace(f'rx="{fmt(180*18/64)}"', 'rx="0"', 1))
                src = tmp
            subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), src, '-o', os.path.join(pub, name)], check=True)
        subprocess.run(['rsvg-convert', sheet, '-o', os.path.join(OUT, 'preview-sheet.png')], check=True)
        subprocess.run(['rsvg-convert', '-w', '512', '-h', '512', master, '-o',
                        os.path.join(OUT, 'contactsx-logo-master.png')], check=True)
    except Exception as e:  # pragma: no cover
        print('rsvg-convert skipped:', e)
    print('generated Switchboard logo assets for ContactsX')


if __name__ == '__main__':
    main()
