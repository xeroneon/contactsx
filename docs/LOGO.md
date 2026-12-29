# ContactsX brand — Paper Signal mark (shared with MailX)

ContactsX uses the **Paper Signal** icon family shared with MailX: a warm
paper plate, an acid-lime diagonal wedge, a carbon-ink chamfered slab carrying
a cream contact card with an ink contact glyph and a lime plus-seal sticker.
It matches the Android Paper Signal UI (MailX theme) and the web favicon/PWA
icons. One geometry source (`docs/icon-concepts/generate.py`, 108-unit
adaptive space) produces every asset so the web mark, favicons, PWA icons,
launcher icon, monochrome icon, status-bar glyph and repo icon cannot drift.

## The mark

- **Plate:** full-bleed warm paper `#F2F0E8`; the 64px web tile is a rounded
  square `rx 18` clipping the wedge.
- **Acid-lime wedge:** `M108,0 V108 H0 Z` in `#C8FF14` — the shared Paper
  Signal diagonal wedge, clipped inside the tile/adaptive mask.
- **Carbon-ink slab:** chamfered octagon
  `M40,26 H68 L82,40 V68 L68,82 H40 L26,68 V40 Z` in `#0A0B09`; sits inside
  the 66dp safe circle (vertices r ≤ 31.3 from `(54,54)`).
- **Contact card:** `M38,36 H70 V61 L63,68 H38 Z` in sheet `#FBFAF4` — the
  ContactsX record card with clipped bottom-right corner.
- **Contact glyph:** ink `#0A0B09` strokes at width `2.8`, round caps/joins:
  head circle `(48,47)` r `4.0`; shoulders
  `M42,64 V61 Q42,55 48,55 Q54,55 54,61 V64`; text lines `(58,45)→(67,45)`
  and `(58,53)→(64,53)`.
- **Lime seal sticker:** circle `(70,70)` r `6.0` in `#C8FF14`, ink outline
  `1.5`, ink plus cross half-width `2.5` — the shared Paper Signal seal.
- **Monochrome layer:** white card outline + white glyph + white seal; launcher
  tints it.
- **Status-bar / notification icon:** `ic_stat_contactsx.xml`, 24dp white alpha
  mask: card outline `M4,5 H19 V17 L16,20 H4 Z`, head, shoulders, two lines.
- **No letter monogram, no dark teal Switchboard plate, no filled silhouette.**
  Don't hand-tune coordinates — edit `generate.py` and re-run.

## Assets produced (re-run `python3 docs/icon-concepts/generate.py`)

| Asset | Path |
|---|---|
| Geometry generator + master | `docs/icon-concepts/generate.py`, `contactsx-logo-master.svg` (+ `.png`) |
| Preview sheet | `docs/icon-concepts/preview-sheet.svg` / `.png` |
| Repo/README icon | `assets/icon.svg` |
| Favicons | `apps/web/public/favicon.svg`, `favicon-16x16.png`, `favicon-32x32.png` |
| PWA / iOS icons | `apps/web/public/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` |
| Android adaptive icon | `apps/android/app/src/main/res/drawable/ic_launcher_{background,foreground,monochrome}.xml` + `mipmap-anydpi-v26/ic_launcher{,_round}.xml` |
| Android status-bar icon | `apps/android/app/src/main/res/drawable/ic_stat_contactsx.xml` |
| Compose logo component | `apps/android/.../ui/components/Controls.kt` `LogoMark` |
| Design tokens | `packages/ui/src/tokens.css` (web Switchboard), `ui/theme/Tokens.kt` (Android Paper Signal) |

## Palette

Paper Signal (same as MailX): paper `#F2F0E8`, sheet `#FBFAF4`, dim
`#E6E3D7`, carbon ink `#0A0B09`, muted `#43463E`, subtle `#6E7168`, acid lime
`#C8FF14` (deep `#9AC400`), danger `#C92F1C`. Type: Archivo, Anton, IBM Plex
Mono. Web keeps the dark-switchboard styling but uses this mark; Android UI is
fixed light Paper Signal.
