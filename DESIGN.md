# MuseQuest design system

The site borrows the Grand Egyptian Museum's own web voice (gem.eg): white gallery walls, warm brown ink, one orange signal colour, square corners, full-bleed photography and artifacts shown on black. MuseQuest adds its own two moves on top: the riddle that covers an object until it is found, and the orange trail line that joins the steps of a trail.

## Colour

| Token | Value | Use |
|---|---|---|
| `--wall` | `#ffffff` | Page ground |
| `--sand` | `#fcf5f3` | Footer, panels, filter bars (gem.eg footer tone) |
| `--sand-2` / `--sand-3` | `#f4e9df` / `#eadccd` | Meters, skeletons, quiet fills |
| `--night` | `#14110f` | Artifact tiles, leaderboard band, curator band, the "found" panel |
| `--ink-strong` | `#2e251c` | Headings, text on orange |
| `--ink` | `#4d4033` | Body text (gem.eg's brown, 10:1 on white) |
| `--ink-soft` | `#6e5e4f` | Secondary text (6.2:1 on white) |
| `--sun` | `#ea7200` | The signal: buttons, active states, the trail line, chart series |
| `--sun-deep` | `#b25500` | Orange text and links on light grounds (5.0:1) |
| `--ok` / `--bad` | `#1e7a4a` / `#b3261e` | Correct and wrong states, always with an icon and words |

Rules: orange buttons carry dark brown text (`#2e251c` on `#ea7200` is 4.9:1); white on that orange fails AA, so it is never used for text. Orange as text on white uses `--sun-deep`. State never relies on colour alone.

## Type

- Display: Bricolage Grotesque (variable, optical sizes), weights 650 to 800, tight tracking (−0.025em, never below −0.04em). Section titles are uppercase, preceded by a 4px orange post, the way gem.eg sets "COLLECTION".
- Body: Atkinson Hyperlegible Next 400/700, chosen for reading on a phone in a dim gallery.
- Arabic answers fall back to Segoe UI / Noto Kufi Arabic and are set with `dir="auto"`.
- Scale: fluid steps `--step--1` to `--step-5`; body measure kept under 65ch.

## Shape and depth

- Radius 0 everywhere. Borders are 1px `--line` (`#e8dcd0`); stronger borders `--line-strong`.
- Two shadows only: `--shadow-lift` (cards on hover, dropdowns) and `--shadow-pop` (dialogs, toasts, the hero riddle card). Both have offset and blur.
- Focus ring: 2px `--sun-deep` outside a 3px white gap, on every interactive element.

## Components

- Buttons: primary is orange fill; on hover a dark fill slides up from the base (gem.eg's wipe, 260ms). Ghost is an orange outline, like gem.eg's "Buy tickets". Quiet, night and danger variants share the same shape.
- Artifact and museum tiles: photo on black, white title, an orange "Discover" bar.
- Leaderboard: numbered rows (rank in orange), proportional orange bar, rows animate to their new place on live updates.
- Trail line: a dashed vertical line through square step nodes; the solved part is solid orange and grows with progress. Open step pulses softly; locked steps are hatched.
- Riddle card (home): sand "cloth" with the riddle text covers the photo; it lifts with a clip-path wipe when the answer is shown and drops back before the next slide.
- Charts (Recharts): ink and orange series on a light grid, square tooltips, each with a Table view.

## Motion

- One focal moment per surface: the hero's riddle reveal, the scroll-driven 3D walk, the "found" photo uncovering after a correct answer.
- Easing `cubic-bezier(0.16, 1, 0.3, 1)` for arrivals, 140–300ms for feedback, 500–900ms for authored reveals. Section titles rise out of a mask once.
- `prefers-reduced-motion`: the 3D scene is replaced by a still four-step sequence, reveals become fades, the hero stops zooming.

## 3D scene

"How a visit works" is a papyrus on a plain sand ground (a CSS gradient; the canvas is transparent). It starts rolled up on two wooden rods; the first stretch of scrolling unrolls it, showing cross-laid reed fibres, a border of signs and the trail's stops written in ink. Then a red ink line walks the trail with the scroll, a glowing tip at its end, and the camera moves in to follow it. When the line reaches a stop, its object folds up off the sheet like a pop-up book: a folded map of Giza and Cairo with a pin on the Grand Egyptian Museum, the first riddle on a small sheet, the hanging obelisk it describes (modelled in code, wrapped in a photo of carved pink granite), a photogrammetry scan of Thutmose III, and the gold badge seal. The papyrus texture and the riddle are drawn on a canvas, so the scene needs no downloads beyond the statue scan and one granite photo. Lighting is two lights plus reflections generated once from a few light panels; there are no shadow maps or post-processing. Behind it is a flat Pharaonic scene in pale sand tones: a sun with slowly turning rays that rises as the visitor scrolls, the Giza pyramids on a far horizon, dunes and a swaying palm that drift at different speeds (parallax), a carved band of signs sliding along the top, a few birds and floating sand. It is plain HTML and SVG moved only by transforms, so the browser never repaints it, and its loops pause off screen. The scene runs at a steady 60 fps on the production build and only renders while the section is on screen.

## Imagery

All photographs come from Wikimedia Commons under free licences; `client/public/images/CREDITS.md` lists author, licence and source for each file, and which ones are stand-ins for the exact object.
