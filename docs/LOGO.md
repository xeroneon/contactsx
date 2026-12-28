# ContactsX brand — contact card mark

The ContactsX mark is a white line-art contact card (rounded card outline with a
person head + shoulders and two text lines) on a teal accent-gradient rounded
plate. It follows the same family convention as MailX / DriveX / CalendarX:
rounded gradient plate + white line glyph authored on the 108×108 Android
adaptive viewport. One geometry source (`docs/icon-concepts/generate.py`)
produces every asset so the web logo, favicon, launcher icon, themed icon and
status-bar glyph cannot drift.

## The mark

- **Plate:** rounded square, `rx 18` on the 64 web tile; full-bleed on the
  Android adaptive background. Gradient from the ContactsX tokens:
  `#5EEAD4 → #14B8A6 → #0D9488` (teal accent ramp, 135°) with a soft white inner
  hairline.
- **Glyph:** on the 108 grid — card outline rounded rect `x 30..78, y 38..70, r 7`;
  person head circle centre `(41.5, 49.5)` radius `4.5`; shoulders open rounded-top
  box `x 34..49, y 56.5..64` with top radius `5.5`; two text lines
  `(54,47.5)→(72,47.5)` and `(54,56.5)→(66,56.5)`. White strokes, width `4`,
  round caps/joins. Always stroke the shapes — never fill — so the teal plate
  reads through the card.
- **Safe circle:** card outer corner (26,34 path… ink at 30−2, 38−2) sits at
  radius ≈ 31.6 from centre (54,54), inside the 66dp safe circle (r 33).
- **Monochrome layer:** identical geometry as white strokes; the launcher tints it.
- **Status-bar / notification icon:** `ic_stat_contactsx.xml`, 24dp white alpha
  mask (glyph scaled 0.40 about centre 12,12).
- **No letter monogram, no filled person silhouette, no other colours.**
  Don't hand-tune coordinates — edit `generate.py` and re-run.

## Assets produced (re-run `python3 docs/icon-concepts/generate.py`)

| Asset | Path |
|---|---|
| Geometry generator + master | `docs/icon-concepts/generate.py`, `contactsx-logo-master.svg` (+ `.png`) |
| Preview sheet | `docs/icon-concepts/preview-sheet.svg` / `.png` |
| Repo/README icon | `assets/icon.svg`, `assets/icon.png` |
| Favicon | `apps/web/public/favicon.svg` |
| PWA icons | `apps/web/public/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` |
| Android adaptive icon | `apps/android/app/src/main/res/drawable/ic_launcher_{background,foreground,monochrome}.xml` + `mipmap-anydpi-v26/ic_launcher{,_round}.xml` |
| Android status-bar icon | `apps/android/app/src/main/res/drawable/ic_stat_contactsx.xml` |
| Web/Android logo component | `apps/web/src/components` inline + `apps/android/.../ui/components/Controls.kt` `LogoMark` |
| Design tokens | `packages/ui/src/tokens.css` (`--ct-*`), `ui/theme/Tokens.kt` |

## Palette

Teal accent ramp `--ct-accent-50..900` (`#f0fdfa` → `#134e4a`) with the plate
stopping at `#5EEAD4 → #14B8A6 → #0D9488`. Dark surfaces are near-black green
(`#080C0C` background, `#0F1515` / `#141C1C` / `#1A2424`), distinct from the
violet (MailX), indigo (DriveX/CalendarX) and blue (Life Dash) siblings.
