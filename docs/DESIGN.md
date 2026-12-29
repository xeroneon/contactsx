# ContactsX — Graphic Realism design exploration

Same process as the MailX Graphic Realism/Paper Signal work: decode the material cues, build three distinct HTML mockups in real app context, screenshot at 1440×900, vision-review and refine until ≥9, then implement the chosen direction across web, Android and icon.

## Concept round

| Mockup | Direction | Palette | Score (Gemini 3 Flash → Claude Sonnet 4.5) | Decision |
|---|---|---|---|---|
| `01-switchboard` | **Switchboard** — dark teal control-room enamel, cream index cards with punched holes and hard offset shadows, mint/amber signal lamps, mono technical marks, barcode file box | field `#05110f`, rail `#071a17`, card `#ede6d2`, mint `#5cf2d6`, amber `#ffb020`, coral `#ff6a4a` | v1 6.5 → v2 8.2 / 7.5 → v3 8.8 / 8.7 → final 9.3 / 9.2 | **Chosen / implemented** |
| `02-index-card` | Light card catalog: card-stock paper, deep teal rail, orange die-cut stamp | paper `#e9e3d4`, teal `#0b3b36`, orange `#ff6b35` | 7.2 | kept as alternate |
| `03-blueprint-grid` | Teal-on-grid drafting sheet with millimetre grid and ledger rows | canvas `#deddd2`, ink `#0a1917`, teal `#00a88f` | 7.2 | kept as alternate |

Each folder holds a standalone interactive `index.html` (search `/`, filters, contact selection, star toggle, New contact modal, save state) with local Archivo / Anton / IBM Plex Mono woff2 files. Screenshots are in `shots/` (`01-switchboard-v1/v2/v3/final.png`, `02-index-card.png`, `03-blueprint-grid.png`).

## Why Switchboard

Contacts are about people and the wires between them: phone numbers, addresses, family, ICE. A dark switchboard/enamel desk with a physical cream index card sitting on top is tactile and unmistakably ContactsX, and it is the dark sibling to MailX's warm-paper Paper Signal rather than a second paper app. It keeps the Graphic Realism family devices (Archivo 900 display, Anton numerals, Plex Mono technical metadata, grain overlay, chamfered clip paths, hard offset shadows, frosted modal glass, barcodes/registration marks) while giving ContactsX its own palette and material story.

## Contact detail v2 (Android v1.6.0)

The Android contact view is now the index card itself rather than a stack of
nested cards: card-header serial + star/edit/delete, left-aligned hero
(86dp avatar, display name, role, label chips), a mint **Email / Call / Share**
quick-action row, and flat ruled sections with square mint markers (Email,
Phone with MAIL/CALL chips, two-column Work and Details grids, Address,
Websites OPEN, Relations, Notes block, Activity timeline from
`GET /contacts/:id/events`). Screenshots:
`docs/screenshots/switchboard/contact-detail-mid.png` and
`contact-detail-bottom.png`.

## Shipped system — ContactsX Switchboard

- **Base shell:** field `#05110f`, rail `#071a17`, panel `#081a17`, border `#21443d`, row `#0b211d`.
- **Record cards:** cream `#ede6d2` / hi `#f8f3e5`, ink `#0b1614`, dim `#c8bda2`, punched-hole strip on the left, clipped bottom-right corner, hard shadow `8px 8px 0 #0b312b`, offset `4px 4px 0` on avatar/buttons.
- **Signal:** mint `#5cf2d6` (active/primary), amber `#ffb020` (stars), coral `#ff6a4a` (destructive).
- **Type:** Archivo 100–900 for UI + display, Anton for big numerals/counter, IBM Plex Mono 400/500/600 for serials, field labels, metadata and buttons.
- **Material:** SVG fractal-noise grain overlay, 8px scanline rail texture, chamfered pressed buttons, glass modal backdrop (`blur(10px)`), barcode file-box meter, punched card edge, dotted audit timeline.
- **Accessibility:** functional microtype raised to ≥9px in shipped CSS/Compose; contrast checked; focus rings mint; reduced-motion respected.

Mockup sources: `/home/hermes/.t3/scratch/contactsx-graphic-realism/`.
