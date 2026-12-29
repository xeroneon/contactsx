# ContactsX brand — Switchboard mark

The ContactsX mark is **Switchboard**: a cream index card with a clipped
bottom-right corner, punched holes down the left edge and a mint index tab,
carrying an ink contact-card glyph (head, shoulders, two text lines) over a
mint hard shadow on a deep teal field with an amber signal dot. It is the icon
expression of the Graphic Realism / Switchboard UI (`docs/DESIGN.md`). One
geometry source (`docs/icon-concepts/generate.py`, 108-unit adaptive space)
produces every asset so the web mark, favicons, PWA icons, launcher icon,
themed monochrome icon, status-bar glyph and repo icon cannot drift.

## The mark

- **Field:** full-bleed deep teal gradient `#0E3B35 → #05110F`; the 64px web
  tile is a rounded square `rx 18` with a 0.35-alpha mint inner hairline.
- **Mint hard shadow:** the card silhouette offset `+3,+3` in `#5CF2D6` — the
  Graphic Realism hard offset shadow, shifted behind the card.
- **Index tab:** `M38,30 H57 L61,34 V37 H38 Z` in mint `#5CF2D6` with an ink
  `1.6` outline; it peeks above the card and fits inside the safe circle.
- **Index card:** `M34,37 H74 V63 L62,75 H34 Z` in cream `#EDE6D2`, ink
  `1.8` outline; a `#F8F3E5` highlight rule at `y 41`; three punched holes at
  `x 38.2`, `y 45/54/63`, radius `1.15` in ink `#0B1614`.
- **Contact glyph:** ink `#0B1614` strokes at width `3.1`, round caps/joins:
  head circle centre `(47, 50.5)` radius `4.4`; shoulders open path
  `M41,67 V63 Q41,58 47,58 Q53,58 53,63 V67`; text lines `(59,48)→(71,48)`
  and `(59,57)→(67.5,57)`.
- **Amber signal dot:** `(36.8, 71.8)` radius `1.3` in `#FFB020`.
- **Safe circle:** every shape sits inside the 66dp safe circle (r ≤ 33 from
  `(54,54)`); the widest points are the shadow/card corners at r ≈ 28–29.
- **Monochrome layer:** white outline card + filled tab + white glyph strokes;
  the launcher tints it.
- **Status-bar / notification icon:** `ic_stat_contactsx.xml`, 24dp white alpha
  mask: card outline `M4,5 H19 V17 L16,20 H4 Z`, head, shoulders, two lines.
- **No letter monogram, no old teal gradient plate, no filled silhouette.**
  Don't hand-tune coordinates — edit `generate.py` and re-run.

## Assets produced (re-run `python3 docs/icon-concepts/generate.py`)

| Asset | Path |
|---|---|
| Geometry generator + master | `docs/icon-concepts/generate.py`, `contactsx-logo-master.svg` (+ `.png`) |
| Preview sheet | `docs/icon-concepts/preview-sheet.svg` / `.png` |
| Repo/README icon | `assets/icon.svg`, `assets/icon.png` |
| Favicons | `apps/web/public/favicon.svg`, `favicon-16x16.png`, `favicon-32x32.png` |
| PWA / iOS icons | `apps/web/public/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` |
| Android adaptive icon | `apps/android/app/src/main/res/drawable/ic_launcher_{background,foreground,monochrome}.xml` + `mipmap-anydpi-v26/ic_launcher{,_round}.xml` |
| Android status-bar icon | `apps/android/app/src/main/res/drawable/ic_stat_contactsx.xml` |
| App logo components | `apps/web` favicon/Logo component + `apps/android/.../ui/components/Controls.kt` `LogoMark` |
| Design tokens | `packages/ui/src/tokens.css` (`--ct-*`), `ui/theme/Tokens.kt` |

## Palette

Switchboard tokens: field `#05110F`, rail `#071A17`, panel `#0B211D`, border
`#21443D`, cream card `#EDE6D2` / hi `#F8F3E5` / dim `#C8BDA2`, card ink
`#0B1614`, mint signal `#5CF2D6` (deep `#0E7668`), amber `#FFB020`, coral
`#FF6A4A`. Type: Archivo (display + UI), Anton (big numerals), IBM Plex Mono
(technical metadata). Distinct from violet MailX Paper Signal, indigo
DriveX/CalendarX and blue Life Dash siblings.
