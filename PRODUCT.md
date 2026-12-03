# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React (Vite) single-page app with React Router, three.js through react-three-fiber for the 3D landing journey, and Recharts for dashboards. Node.js/Express REST API under `/api/v1`. PostgreSQL on Supabase (managed), Supabase Realtime for WebSocket updates, Vercel Blob for image uploads, Vercel for hosting, Vercel Cron for scheduled jobs. Chosen to satisfy the course specification (component framework, REST API, managed database, cloud deployment).

## Users

- **Visitors**: people walking through a museum with a phone in hand. They scan the QR code beside an artifact, solve a short riddle about it, and follow a trail of clues to the next one. Often families, students and tourists; many are first-time users on mobile data.
- **Curators (staff)**: museum employees who write the quests, manage the artifacts and their photos, print QR codes, and read the analytics to see which exhibits draw attention and where visitors get stuck.
- **Super admins**: the platform operator who adds museums, creates curator accounts and assigns them to museums, and watches platform-wide health.

## Product Purpose

MuseQuest turns a museum visit into a guided, story-driven quest. Success for a visitor is finishing a trail and leaving having actually looked at the objects. Success for a museum is knowing, from real data, which artifacts engage people and which riddles are too hard.

## Positioning

The trail is physical: a riddle only opens when the visitor is standing at the artifact and scans its code, and each step unlocks the next. The same platform hosts many museums, each with its own staff, artifacts and quests.

## Operating Context

Visitors play on phones inside galleries, often in dim light, one-handed, with patchy connectivity. Curators work at desks on laptops, building quests and reading dashboards. Demo content is three fictional museums (Nile Valley Museum, Pharos Maritime Museum, Nubian Heritage House) with real, well-established Egyptian history in the riddles.

## Capabilities and Constraints

- Three roles: super_admin, curator, visitor; enforced on the server.
- Riddle answers never leave the server; scoring happens on the backend.
- QR scan by camera or typed artifact code; a real QR scan earns a bonus.
- Live leaderboard and live curator activity feed over WebSockets.
- Background report generation (on request and daily on a schedule).
- Artifact photos uploaded to cloud storage.
- Must work at 1440px, 768px and 375px wide and meet WCAG 2.1 AA.

## Brand Commitments

- Name: MuseQuest. Tagline: "Scan. Solve. Discover."
- Visual direction pinned by the team: the immersive, scroll-driven 3D space journey of a reference site the team admired (floating islands, a character on a rock, starfield, glowing portal, section dots), rebuilt in MuseQuest's own subject and colours. In the team's words: "same vibe, same animations, same 3D things, but on our project, our way, our colours, our things."
- Colours carried over from the team's first prototype: gold, lapis blue, faience turquoise, warm black, sand.

## Evidence on Hand

- No real museum partners, testimonials, visitor numbers or press. All museums and visitor activity in the demo are synthetic and must be labelled as demo content.
- Artifact facts in the seed riddles are real history (Ramesses II, Tutankhamun, Rosetta Stone, Abu Simbel and so on).

## Product Principles

1. The object comes first: every screen should send the visitor back to looking at the artifact.
2. Earned, not given: progress unlocks in order and the server is the only judge of an answer.
3. Curators need answers, not charts: every dashboard view should point to a decision.
4. One platform, many museums: nothing in the experience assumes a single venue.

## Accessibility & Inclusion

WCAG 2.1 AA contrast and full keyboard navigation are required by the course specification. Respect prefers-reduced-motion everywhere the 3D journey animates. The game must stay playable without a camera (typed codes).
