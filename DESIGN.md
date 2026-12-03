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

A late-afternoon view of the GEM forecourt built with react-three-fiber. The obelisk is modelled in code with the real taper and wrapped in a photo of carved pink granite with a relief map; the facade is a skin of triangular panels with recessed joints; the pyramids show stone courses. The statues are photogrammetry scans of real Egyptian sculpture (Thutmose III, Ramesses II, Sekhmet, Khonsu, a royal head), given black granite, red granite or limestone finishes. Lighting is a CC0 sunset HDRI plus a low warm sun with soft shadows; on desktop, ambient occlusion, a light bloom and a vignette are added. Each piece loads on its own and the files are fetched in the background while the visitor reads the hero. The canvas only renders while on screen.

## Imagery

All photographs come from Wikimedia Commons under free licences; `client/public/images/CREDITS.md` lists author, licence and source for each file, and which ones are stand-ins for the exact object.
