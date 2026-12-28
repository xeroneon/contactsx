#!/usr/bin/env python3
"""Single geometry source for the ContactsX brand mark.

The ContactsX mark is a white line-art contact card (person + two text lines)
on a teal gradient rounded plate, following the family convention shared with
MailX / DriveX / CalendarX (rounded gradient plate + white line glyph, built on
the 108x108 Android adaptive viewport).

Run from repo root:  python3 docs/icon-concepts/generate.py
"""
import os
import subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'docs', 'icon-concepts')

# Accent ramp (teal) — mirrors packages/ui/src/tokens.css
C1, C2, C3 = '#5EEAD4', '#14B8A6', '#0D9488'


def fmt(v):
    return f'{round(v, 2):g}'


def contact_card_shapes(scale=1.0, cx=54.0, cy=54.0, stroke=4.0):
    """Shapes on the 108 grid.

    Card outline: rounded rect x=30..78 (48 wide), y=38..70 (32 tall), r=7.
    Person: head circle centre (41.5,49.5) r=4.5; shoulders rounded-top box
            x=34..49, y=56.5..64, top radius 5.5.
    Text lines: (54,47.5)-(72,47.5) and (54,56.5)-(66,56.5).
    """
    def pt(x, y):
        return cx + (x - 54) * scale, cy + (y - 54) * scale

    w = 48 * scale
    h = 32 * scale
    x0, y0 = pt(30, 38)
    r = 7 * scale
    sw = stroke * scale
    card = (f'M {fmt(x0 + r)},{fmt(y0)} H {fmt(x0 + w - r)} '
            f'A {fmt(r)},{fmt(r)} 0 0 1 {fmt(x0 + w)},{fmt(y0 + r)} '
            f'V {fmt(y0 + h - r)} A {fmt(r)},{fmt(r)} 0 0 1 {fmt(x0 + w - r)},{fmt(y0 + h)} '
            f'H {fmt(x0 + r)} A {fmt(r)},{fmt(r)} 0 0 1 {fmt(x0)},{fmt(y0 + h - r)} '
            f'V {fmt(y0 + r)} A {fmt(r)},{fmt(r)} 0 0 1 {fmt(x0 + r)},{fmt(y0)} Z')
    hx, hy = pt(41.5, 49.5)
    hr = 4.5 * scale
    head = (f'M {fmt(hx - hr)},{fmt(hy)} A {fmt(hr)},{fmt(hr)} 0 1 0 {fmt(hx + hr)},{fmt(hy)} '
            f'A {fmt(hr)},{fmt(hr)} 0 1 0 {fmt(hx - hr)},{fmt(hy)} Z')
    sx, sy = pt(34, 56.5)
    swid, sh = 15 * scale, 7.5 * scale
    sr = 5.5 * scale
    shoulders = (f'M {fmt(sx)},{fmt(sy + sh)} '
                 f'V {fmt(sy + sr)} A {fmt(sr)},{fmt(sr)} 0 0 1 {fmt(sx + sr)},{fmt(sy)} '
                 f'H {fmt(sx + swid - sr)} A {fmt(sr)},{fmt(sr)} 0 0 1 {fmt(sx + swid)},{fmt(sy + sr)} '
                 f'V {fmt(sy + sh)}')
    l1a, l1b = pt(54, 47.5), pt(72, 47.5)
    l2a, l2b = pt(54, 56.5), pt(66, 56.5)
    lines = [(f'M {fmt(l1a[0])},{fmt(l1a[1])} L {fmt(l1b[0])},{fmt(l1b[1])}'),
             (f'M {fmt(l2a[0])},{fmt(l2a[1])} L {fmt(l2b[0])},{fmt(l2b[1])}')]
    return {
        'stroke': sw,
        'paths': [
            {'d': card, 'stroke': True},
            {'d': head, 'stroke': True},
            {'d': shoulders, 'stroke': True},
            {'d': lines[0], 'stroke': True},
            {'d': lines[1], 'stroke': True},
        ],
    }


def web_svg(px=64):
    """Rounded tile at any size, glyph mapped from the 108 viewport."""
    glyph = contact_card_shapes(scale=px / 108.0, cx=px / 2, cy=px / 2, stroke=4.0)
    paths = ''.join(
        f'<path d="{p["d"]}" stroke="#FFFFFF" stroke-width="{fmt(glyph["stroke"])}" '
        f'fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
        for p in glyph['paths']
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{px}" height="{px}" viewBox="0 0 {px} {px}" fill="none">
  <defs>
    <linearGradient id="plate" x1="{fmt(px*0.09)}" y1="{fmt(px*0.06)}" x2="{fmt(px*0.91)}" y2="{fmt(px*0.97)}" gradientUnits="userSpaceOnUse">
      <stop stop-color="{C1}"/>
      <stop offset=".55" stop-color="{C2}"/>
      <stop offset="1" stop-color="{C3}"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="{px}" height="{px}" rx="{fmt(px*18/64)}" fill="url(#plate)"/>
  <rect x="{fmt(px*1.2/64)}" y="{fmt(px*1.2/64)}" width="{fmt(px*61.6/64)}" height="{fmt(px*61.6/64)}" rx="{fmt(px*16.8/64)}" stroke="rgba(255,255,255,0.28)" stroke-width="{fmt(px*2.4/64)}"/>
  {paths}
</svg>
'''


def android_vectors():
    g = contact_card_shapes(scale=1.0, cx=54, cy=54, stroke=4.0)
    sw = fmt(g['stroke'])
    paths = '\n'.join(
        f'    <path android:pathData="{p["d"]}" android:strokeColor="#FFFFFFFF" android:strokeWidth="{sw}" android:strokeLineCap="round" android:strokeLineJoin="round"/>'
        for p in g['paths']
    )
    fg = f'''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
{paths}
</vector>
'''
    bg = f'''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:pathData="M0,0h108v108h-108z">
    <aapt:attr name="android:fillColor">
      <gradient android:type="linear" android:startX="12" android:startY="8" android:endX="96" android:endY="102">
        <item android:offset="0" android:color="#FF{C1[1:]}"/>
        <item android:offset="0.55" android:color="#FF{C2[1:]}"/>
        <item android:offset="1" android:color="#FF{C3[1:]}"/>
      </gradient>
    </aapt:attr>
  </path>
</vector>
'''
    gs = contact_card_shapes(scale=0.40, cx=12.0, cy=12.0, stroke=4.0)
    st_paths = '\n'.join(
        f'    <path android:pathData="{p["d"]}" android:fillColor="#FFFFFFFF" android:strokeColor="#FFFFFFFF" android:strokeWidth="{fmt(gs["stroke"])}" android:strokeLineCap="round" android:strokeLineJoin="round"/>'
        for p in gs['paths']
    )
    stat = f'''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
{st_paths}
</vector>
'''
    return bg, fg, fg, stat


def preview_sheet():
    g = contact_card_shapes(scale=1.0, cx=54, cy=54, stroke=4.0)
    glyph = '\n'.join(
        f'<path d="{p["d"]}" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
        for p in g['paths']
    )

    def tile(x, y, size, shape):
        if shape == 'circle':
            cid = f'c{int(x)}{int(y)}'
            return (f'<clipPath id="{cid}"><circle cx="{x+size/2}" cy="{y+size/2}" r="{size/2}"/></clipPath>'
                    f'<g clip-path="url(#{cid})"><rect x="{x}" y="{y}" width="{size}" height="{size}" fill="url(#pg)"/>'
                    f'<g transform="translate({x} {y}) scale({size/108})">{glyph}</g></g>')
        return (f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="{size*0.225}" fill="url(#pg)"/>'
                f'<g transform="translate({x} {y}) scale({size/108})">{glyph}</g>')

    parts = [tile(x, 40, 180, shape) for x, shape in [(40, 'round'), (280, 'circle'), (520, 'round')]]
    ladder = [tile(40 + i * 130, 270, size, 'round') for i, size in enumerate([96, 72, 54, 40])]
    body = '\n'.join(parts + ladder)
    mono = f'<g transform="translate(800 40) scale(1.6)">{glyph.replace("stroke=\"#FFFFFF\"", "stroke=\"#0D9488\"")}</g>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="400" viewBox="0 0 1080 400">
  <defs>
    <linearGradient id="pg" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="{C1}"/><stop offset=".55" stop-color="{C2}"/><stop offset="1" stop-color="{C3}"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="400" fill="#0b0f14"/>
  <text x="40" y="28" fill="#94a3b8" font-family="Inter,sans-serif" font-size="15">ContactsX launcher mark — rounded / circle / rounded</text>
  <text x="40" y="256" fill="#94a3b8" font-family="Inter,sans-serif" font-size="15">Size ladder 96 · 72 · 54 · 40</text>
  {body}
  {mono}
</svg>
'''


def main():
    os.makedirs(OUT, exist_ok=True)
    svg64 = web_svg(64)
    for path in [os.path.join(ROOT, 'assets', 'icon.svg'),
                 os.path.join(ROOT, 'apps', 'web', 'public', 'favicon.svg')]:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w') as f:
            f.write(svg64)
    with open(os.path.join(OUT, 'contactsx-logo-master.svg'), 'w') as f:
        f.write(web_svg(512))
    with open(os.path.join(OUT, 'preview-sheet.svg'), 'w') as f:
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
    try:
        subprocess.run(['rsvg-convert', os.path.join(OUT, 'preview-sheet.svg'), '-o',
                        os.path.join(OUT, 'preview-sheet.png')], check=True)
        subprocess.run(['rsvg-convert', '-w', '512', '-h', '512',
                        os.path.join(OUT, 'contactsx-logo-master.svg'), '-o',
                        os.path.join(OUT, 'contactsx-logo-master.png')], check=True)
    except Exception as e:  # pragma: no cover
        print('rsvg-convert skipped:', e)
    print('generated logo assets for ContactsX')


if __name__ == '__main__':
    main()
