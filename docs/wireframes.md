# MuseQuest: Low-fidelity Wireframes

These wireframes describe the layout and content of every screen as built in `client/src/pages/`. They are deliberately low fidelity: boxes, labels and real copy, no colour or imagery. Desktop frames represent a 1440 px viewport (content is centred in a container of at most 62 rem, or 80 rem for staff screens); mobile frames represent 375 px.

Notation:

| Mark | Meaning |
|---|---|
| `[ Label ]` | Button or link styled as a button |
| `[____]` | Text, email, password, date or search input |
| `[ Choice v ]` | Select (drop-down) |
| `( )` / `(o)` | Radio button, unselected / selected |
| `[x]` / `[ ]` | Checkbox, checked / unchecked |
| `<Label>` | Plain text link |
| `o` / `.` | Landing section dot: current or passed / still ahead |
| `{ ... }` | A note on behaviour, not visible text |

Related documents: [`SRS.md`](./SRS.md) (requirement ids quoted under each screen), [`openapi.yaml`](./openapi.yaml) (the endpoint each screen calls).

## Contents

1. [Shared application shell](#1-shared-application-shell)
2. [Landing journey (6 sections)](#2-landing-journey)
3. [Sign in and register](#3-sign-in-and-register)
4. [Museum directory](#4-museum-directory)
5. [Museum page](#5-museum-page)
6. [Visitor home](#6-visitor-home)
7. [Scan](#7-scan)
8. [Quest trail](#8-quest-trail)
9. [Challenge](#9-challenge)
10. [Curator overview dashboard](#10-curator-overview-dashboard)
11. [Activity table](#11-activity-table)
12. [Artifacts manager](#12-artifacts-manager)
13. [Quest builder](#13-quest-builder)
14. [Reports](#14-reports)
15. [Admin platform](#15-admin-platform)
16. [Admin users](#16-admin-users)
17. [Admin museums](#17-admin-museums)
18. [Mobile variants (375 px)](#18-mobile-variants-375-px)

---

## 1. Shared application shell

Every screen except the landing journey sits inside `AppShell`: a skip link, a top bar and the page content. The navigation depends on the role.

```text
+------------------------------------------------------------------------------------------------------+
| <Skip to content>  {first focusable element, visible on focus only}                                  |
| [MuseQuest]   Overview  Activity  Artifacts  Quests  Reports       [Bell 2]  Curator name  [Sign out]|
|               ^^^^^^^^ {current page underlined}                              Curator                |
+------------------------------------------------------------------------------------------------------+
|                                                                                                      |
|   (page content, see each screen)                                                                    |
|                                                                                                      |
+------------------------------------------------------------------------------------------------------+
```

| Signed in as | Navigation links |
|---|---|
| Anonymous | Museums, then `[ Sign in ]` `[ Create account ]` on the right |
| Visitor | My quests, Scan, Museums |
| Curator | Overview, Activity, Artifacts, Quests, Reports |
| Super admin | Platform, Museums, Users, Museum dashboard, Activity, Artifacts, Quests, Reports |

The bell opens a notifications panel (closes on Escape or outside click):

```text
+------------------------------------------------------------------------------------------------------+
|                                                        +----------------------------------------+    |
|                                                        | Notifications          [Mark all read] |    |
|                                                        |----------------------------------------|    |
|                                                        | * Your engagement report is ready      |    |
|                                                        |   12 scans and 5 solved challenges ... |    |
|                                                        |   2 hours ago                          |    |
|                                                        | * Visitor finished "The Pharaoh's      |    |
|                                                        |   Secret"                              |    |
|                                                        |   yesterday                            |    |
|                                                        +----------------------------------------+    |
+------------------------------------------------------------------------------------------------------+
```

Below 900 px the links, bell, name and Sign out move into a panel opened by a `[ Menu ]` button (see section 18).

---

## 2. Landing journey

Route `/`. A full-screen 3D scene (starfield, floating islands, a character on a rock, a glowing portal) sits behind six scroll sections; the camera travels as the visitor scrolls. Section dots on the right edge show progress and jump to a section. FR-7, FR-10.

### 2.0 Loader (first visit)

```text
+------------------------------------------------------------------------------------------------------+
|                                                                                                      |
|                                                                                                      |
|                                          (scarab mark)                                               |
|                                   [=============-----------]                                         |
|                       {progress: page code, fonts, 3D scene; gone after 4 s at most}                 |
|                                                                                                      |
|                                                                                                      |
+------------------------------------------------------------------------------------------------------+
```

### 2.1 Begin (hero)

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]                                                         Museums   [ Sign in ]            |
|                                                                                         o Begin      |
|   (3D: starfield, floating islands, character on a rock)                                .            |
|                                                                                         .            |
|   Every artifact holds a secret.                                                        .            |
|                                                                                         .            |
|   MuseQuest turns a museum visit into a trail of riddles. Scan the                      .            |
|   code beside an artifact, solve what it asks, and the next one opens.                               |
|                                                                                                      |
|   [ Start your quest -> ]   <Browse museums>                                                         |
|                                                                                                      |
|                                      Scroll to begin                                                 |
|                                            v                                                         |
+------------------------------------------------------------------------------------------------------+
```

`Start your quest` goes to `/register`, or to the user's home if signed in; the header button becomes `[ Open MuseQuest ]`.

### 2.2 How it works

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]                                                         Museums   [ Sign in ]            |
|                                                                                         o            |
|   Scan. Solve. Discover.                                                                o How        |
|                                                                                         .            |
|   +--------------------------+  +--------------------------+  +--------------------------+           |
|   | Scan the code            |  | Solve its riddle         |  | Unlock the next          |           |
|   | Every artifact on the    |  | The riddle is about the  |  | A correct answer reveals |           |
|   | trail has a small code   |  | object in front of you.  |  | where to go next. Finish |           |
|   | beside it. Point your    |  | A hint costs you a bonus.|  | the trail to earn its    |           |
|   | phone at it, or type it. |  |                          |  | badge and certificate.   |           |
|   +--------------------------+  +--------------------------+  +--------------------------+           |
|                                                                                                      |
|   "Ramesses II belonged to which dynasty?"                                                           |
|   18th  .  19th  .  20th  .  26th                                                                    |
|   From the Nile Valley Museum trail                                                                  |
+------------------------------------------------------------------------------------------------------+
```

### 2.3 Live leaderboard

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]                                                         Museums   [ Sign in ]            |
|                                                                                         o            |
|   The leaderboard is live.               +------------------------------------------+   o            |
|                                          | [Today][This week][All time]   (*) Live  |   o Live       |
|   Scores change the moment anyone, in    |------------------------------------------|   .            |
|   any museum on MuseQuest, solves a      |  1  Explorer name         7 solved   925 |   .            |
|   riddle. No refresh needed.             |  2  Explorer name         6 solved   810 |   .            |
|                                          |  3  Explorer name         5 solved   640 |                |
|                                          |  ...  (7 rows)                           |                |
|                                          +------------------------------------------+                |
|                                          {gold flash when a "score" broadcast arrives;               |
|                                           the pill reads "Offline" if scores fail to load}           |
+------------------------------------------------------------------------------------------------------+
```

### 2.4 Museums

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]                                                         Museums   [ Sign in ]            |
|                                                                                                      |
|   One platform, many museums.                                                           o            |
|   Each museum writes its own trails. These three are demo museums with real history     o            |
|   in their riddles.                                                                     o            |
|                                                                                         o Museums    |
|   +--------------------------+  +--------------------------+  +--------------------------+           |
|   | Nile Valley Museum       |  | Nubian Heritage House    |  | Pharos Maritime Museum   |           |
|   | (pin) Giza . 2 quests    |  | (pin) Aswan . 1 quest    |  | (pin) Alexandria . 1 qu. |           |
|   +--------------------------+  +--------------------------+  +--------------------------+           |
|   {each card links to /museums/:slug; first 3 museums by name}                                       |
+------------------------------------------------------------------------------------------------------+
```

### 2.5 For museums (curators)

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]                                                         Museums   [ Sign in ]            |
|                                                                                                      |
|                                     Built for the people who run the galleries.         o            |
|                                                                                         o            |
|                                     - Write trails from your own artifacts, with        o            |
|                                       riddles, hints and the order they unlock in.      o            |
|                                     - Print a QR code for every object straight from    o For museums|
|                                       the dashboard.                                    .            |
|                                     - See which artifacts draw people and which                      |
|                                       riddles stop them, live as visitors play.                      |
|                                     - Get an engagement report every morning, or                     |
|                                       generate one for any dates.                                    |
|                                                                                                      |
|                                     [ Sign in as museum staff ]                                      |
+------------------------------------------------------------------------------------------------------+
```

### 2.6 Start (portal)

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]                                                         Museums   [ Sign in ]            |
|                                                                                         o            |
|                            (3D: glowing portal)                                         o            |
|                                                                                         o            |
|                   Your quest starts at the first artifact.                              o            |
|                                                                                         o            |
|                          [ Start your quest -> ]                                        o Start      |
|                                                                                                      |
|  ------------------------------------------------------------------------------------------          |
|   MuseQuest is a Web Engineering capstone by Marwan, Sherif, Haneen and Salma. Museums,              |
|   visitors and scores shown here are demo data.                                                      |
+------------------------------------------------------------------------------------------------------+
```

---

## 3. Sign in and register

Routes `/login` and `/register`. A single centred card inside the shell. Signed-in users are redirected to their home. FR-1, FR-2.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   Museums                                            [ Sign in ] [ Create account ]      |
+------------------------------------------------------------------------------------------------------+
|                                                                                                      |
|                         +--------------------------------------------+                               |
|                         | Sign in                                    |                               |
|                         | Visitors, curators and administrators all  |                               |
|                         | sign in here.                              |                               |
|                         |                                            |                               |
|                         | Email                                      |                               |
|                         | [________________________________________] |                               |
|                         | Password                                   |                               |
|                         | [________________________________________] |                               |
|                         | ! That email and password do not match.    |                               |
|                         |   {server error, role=alert}               |                               |
|                         | [               Sign in                  ] |                               |
|                         |                                            |                               |
|                         | New here? <Create a visitor account>       |                               |
|                         +--------------------------------------------+                               |
+------------------------------------------------------------------------------------------------------+
```

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   Museums                                            [ Sign in ] [ Create account ]      |
+------------------------------------------------------------------------------------------------------+
|                         +--------------------------------------------+                               |
|                         | Start your quest                           |                               |
|                         | Create a free visitor account to save your |                               |
|                         | progress, badges and place on the          |                               |
|                         | leaderboard.                               |                               |
|                         |                                            |                               |
|                         | Display name                               |                               |
|                         | [________________________________________] |                               |
|                         | Shown on the leaderboard.                  |                               |
|                         | Email                                      |                               |
|                         | [name@example________________________]     |                               |
|                         | ! Enter a valid email address, like        |                               |
|                         |   name@example.com.  {live, while typing}  |                               |
|                         | Password                                   |                               |
|                         | [********________________________________] |                               |
|                         | v Good password                            |                               |
|                         | [####][####][####][    ]  {strength meter} |                               |
|                         | [           Create account               ] |                               |
|                         |                                            |                               |
|                         | Already have an account? <Sign in>         |                               |
|                         +--------------------------------------------+                               |
+------------------------------------------------------------------------------------------------------+
```

---

## 4. Museum directory

Route `/museums`. Public. Server-side search, city filter and pagination, 9 per page. FR-8.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   Museums                                            [ Sign in ] [ Create account ]      |
+------------------------------------------------------------------------------------------------------+
|   Museums                                                                                            |
|   Pick a museum to see its quests. These are demo museums with real history in their riddles.        |
|                                                                                                      |
|   Search                                                         City                                |
|   [ (search) Museum or city_________________________________ ]   [ All cities v ]                    |
|                                                                    {Giza, Alexandria, Aswan}         |
|   +----------------------------+ +----------------------------+ +----------------------------+       |
|   | Nile Valley Museum         | | Nubian Heritage House      | | Pharos Maritime Museum     |       |
|   | (pin) Giza, Egypt          | | (pin) Aswan, Egypt         | | (pin) Alexandria, Egypt    |       |
|   | Description, two or three  | | Description ...            | | Description ...            |       |
|   | lines ...                  | |                            | |                            |       |
|   | 2 quests . 8 artifacts     | | 1 quest . 2 artifacts      | | 1 quest . 3 artifacts      |       |
|   +----------------------------+ +----------------------------+ +----------------------------+       |
|                                                                                                      |
|   1-3 of 3 museums                                [ < Previous ]  Page 1 of 1  [ Next > ]            |
+------------------------------------------------------------------------------------------------------+
```

States: "Loading museums..." inline loader; "No museums match. Try a different name or clear the city filter."; error state with `[ Try again ]`.

---

## 5. Museum page

Route `/museums/:slug`. Public. Two columns (quests, top explorers). FR-9, FR-10.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   My quests  Scan  Museums                       [Bell]  Visitor name  [Sign out]        |
+------------------------------------------------------------------------------------------------------+
|   (pin) Giza, Egypt                                                                                  |
|   Nile Valley Museum                                                                                 |
|   Museum description, one paragraph at reading width ...                                             |
|                                                                                                      |
|   Quests                                                   Top explorers here                        |
|   +-----------------------------------------------------+  +---------------------------------+       |
|   | The Pharaoh's Secret               [ Open quest -> ]|  | [Today][This week][All]  (*)Live|       |
|   | Follow five clues across the museum and open the    |  |---------------------------------|       |
|   | secret chamber.                                     |  | 1  Explorer name           420  |       |
|   | 5 steps . Medium                                    |  | 2  Explorer name           385  |       |
|   |-----------------------------------------------------|  | 3  Explorer name           210  |       |
|   | Scribes and Stones                 [ Open quest -> ]|  | 4  ...                          |       |
|   | Three riddles about how Egyptians wrote ...         |  | 5  ...                          |       |
|   | 3 steps . Hard                                      |  |                                 |       |
|   +-----------------------------------------------------+  +---------------------------------+       |
|   {anonymous: button reads "Sign up to play" and goes to /register}                                  |
+------------------------------------------------------------------------------------------------------+
```

Unknown or hidden slug: error state titled "Museum not found".

---

## 6. Visitor home

Route `/play`. Any signed-in role. FR-21.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   My quests  Scan  Museums                       [Bell]  Visitor name  [Sign out]        |
+------------------------------------------------------------------------------------------------------+
|   Welcome back, Amira.                                            [ (QR) Scan an artifact ]          |
|   1,240 points . rank #3 . 9 riddles solved                                                          |
|                                                                                                      |
|   Your quests                                                                                        |
|   +------------------------------------------------------------------------------------------+       |
|   | The Pharaoh's Secret      Nile Valley Museum        [#][#][#][ ][ ]                  3/5 |       |
|   |------------------------------------------------------------------------------------------|       |
|   | Light over the Harbour    Pharos Maritime Museum    [#][#][#]                        3/3 |       |
|   +------------------------------------------------------------------------------------------+       |
|   {no quests yet: "You have not started a quest yet..." + [ Choose a museum -> ]}                    |
|                                                                                                      |
|   Badges                                                                                             |
|   +--------------------+ +--------------------+ +--------------------+ +--------------------+        |
|   | (icon) First       | | (icon) Sharp eye   | | (icon, dim)        | | (icon) Trail       |        |
|   | discovery          | | Solve a challenge  | | Unaided            | | complete           |        |
|   | Solve your first   | | by scanning its QR | | Not earned yet     | | Finish every ...   |        |
|   | challenge.         | | code ...           | |                    | |                    |        |
|   +--------------------+ +--------------------+ +--------------------+ +--------------------+        |
+------------------------------------------------------------------------------------------------------+
```

---

## 7. Scan

Route `/play/scan` (also opened by a printed QR as `/play/scan?code=NVM-001`, which counts as a QR scan). Two panels side by side; result below. FR-11, FR-12.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   My quests  Scan  Museums                       [Bell]  Visitor name  [Sign out]        |
+------------------------------------------------------------------------------------------------------+
|   Scan an artifact                                                                                   |
|   Find the MuseQuest code beside the object. Scanning it with the camera earns a bonus;              |
|   typing it works too.                                                                               |
|                                                                                                      |
|   +------------------------------------------------+ +-------------------------------------+         |
|   | Camera                                         | | Type the code                       |         |
|   | +--------------------------------------------+ | |                                     |         |
|   | |                                            | | | Artifact code                       |         |
|   | |         (live camera preview with          | | | [ NVM-001________________________ ] |         |
|   | |          a 230 x 230 scan box)             | | | Printed under the QR square.        |         |
|   | |                                            | | |                                     |         |
|   | +--------------------------------------------+ | | [ Open ]                            |         |
|   | [ (camera) Start camera ] / [ Stop camera ]    | |                                     |         |
|   +------------------------------------------------+ +-------------------------------------+         |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | Nile Valley Museum . Grand Hall                                                          |       |
|   | Colossal statue of Ramesses II                                                           |       |
|   | (photo, if uploaded)                                                                     |       |
|   | Ramesses II ruled for 66 years and is often called Ramesses the Great.                   |       |
|   |  ->  The Pharaoh's Secret . Ready to solve                                     [ Solve ] |       |
|   |  ok  Quest B . Solved                                                     [ View trail ] |       |
|   |  lk  Quest C . Locked: finish the earlier steps first                     [ View trail ] |       |
|   +------------------------------------------------------------------------------------------+       |
|   {one row per published quest that uses this artifact; if there is exactly one and it is            |
|    open, the app goes straight to the challenge page instead}                                        |
+------------------------------------------------------------------------------------------------------+
```

Errors: "That code is not part of any MuseQuest trail. Check the label beside the artifact." (unknown code); "The camera is blocked or unavailable. Allow camera access in your browser, or type the code instead."; live format error under the field: "Use 3-20 letters, numbers or dashes, e.g. NVM-012."

---

## 8. Quest trail

Route `/play/quests/:id`. FR-19, FR-20.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   My quests  Scan  Museums                       [Bell]  Visitor name  [Sign out]        |
+------------------------------------------------------------------------------------------------------+
|   <Nile Valley Museum>                                                                               |
|   The Pharaoh's Secret                                                                               |
|   Follow five clues across the museum and open the secret chamber.                                   |
|   2 of 5 solved . 295 points                                                                         |
|                                                                                                      |
|   (ok)  Dynasty of the giant                                                                         |
|    |    (pin) Colossal statue of Ramesses II, Grand Hall                                             |
|    |                                                                                                 |
|   (ok)  The boy king                                                                                 |
|    |    (pin) Golden funerary mask (replica), Boy King Gallery                                       |
|    |                                                                                                 |
|   ( 3)  The key of life                                                                              |
|    |    (pin) Limestone stela with the ankh, Writing Room                                            |
|    |    [ (QR) Find it and scan ]                                                                    |
|    |                                                                                                 |
|   (lk)  Step 4                                                                                       |
|    |    Hidden until you solve the step before it.                                                   |
|   (lk)  Step 5                                                                                       |
|         Hidden until you solve the step before it.                                                   |
|                                                                                                      |
|   {when every step is done:}                                                                         |
|   +------------------------------------------------------------------------------------------+       |
|   | You finished the trail.                                                                  |       |
|   | Download your certificate as a keepsake of the visit.                                    |       |
|   | +----------------------------------------------------+                                   |       |
|   | |  MuseQuest  /  This certifies that  /  NAME  /     |                                   |       |
|   | |  completed the trail  /  QUEST  /  museum . points |   {canvas 800 x 440}              |       |
|   | +----------------------------------------------------+                                   |       |
|   | [ (download) Download certificate ]                                                      |       |
|   +------------------------------------------------------------------------------------------+       |
+------------------------------------------------------------------------------------------------------+
```

---

## 9. Challenge

Route `/play/challenges/:id`. Opens only if the step is unlocked and the artifact was scanned (otherwise an error titled "Not open yet" with `<Go to the scanner>`). FR-13 to FR-18, FR-22.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   My quests  Scan  Museums                       [Bell]  Visitor name  [Sign out]        |
+------------------------------------------------------------------------------------------------------+
|   <The Pharaoh's Secret> . Colossal statue of Ramesses II                                            |
|   Dynasty of the giant                                                                               |
|   100 points . 1 attempt so far                                                                      |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | Ramesses II belonged to which dynasty?                                                   |       |
|   |                                                                                          |       |
|   | +--------------------------------------------------------------------------------------+ |       |
|   | | ( ) 18th Dynasty                                                                     | |       |
|   | +--------------------------------------------------------------------------------------+ |       |
|   | | (o) 19th Dynasty                                                                     | |       |
|   | +--------------------------------------------------------------------------------------+ |       |
|   | | ( ) 20th Dynasty                                                                     | |       |
|   | +--------------------------------------------------------------------------------------+ |       |
|   | | ( ) 26th Dynasty                                                                     | |       |
|   | +--------------------------------------------------------------------------------------+ |       |
|   |                                                                                          |       |
|   | ! Not this time. Look at the artifact again and try once more.                           |       |
|   |                                                                                          |       |
|   | [ Submit answer ]   [ (bulb) Use a hint (-25 bonus) ]                                    |       |
|   +------------------------------------------------------------------------------------------+       |
+------------------------------------------------------------------------------------------------------+
```

Answer types inside the card:

```text
+------------------------------------------------------------------------------------------------------+
| text:   Your answer                                                                                  |
|         [______________________________________________]                                             |
|                                                                                                      |
| order:  Tap the items in order, earliest first. Tap again to remove one.                             |
|         1. Old Kingdom   2. Middle Kingdom   {picked so far}                                         |
|         [1  Old Kingdom   ] [   New Kingdom   ] [2  Middle Kingdom] [   Late Period   ]              |
|         [ (undo) Start over ]                                                                        |
|                                                                                                      |
| hint:   (bulb) Look at the cartouche on the base.   {shown after the hint is used}                   |
+------------------------------------------------------------------------------------------------------+
```

After a correct answer the form is disabled and a result panel appears (`aria-live`):

```text
+------------------------------------------------------------------------------------------------------+
|   +------------------------------------------------------------------------------------------+       |
|   | Correct.                       {or "Trail complete!" on the last step}                   |       |
|   | +150 points (100 for the riddle, 25 no-hint bonus, 25 QR bonus)                          |       |
|   | New badges: First discovery, Sharp eye                                                   |       |
|   | Next, find Golden funerary mask (replica) in Boy King Gallery.                           |       |
|   | [ Scan the next artifact -> ]       {or [ See the trail -> ] when nothing is next}       |       |
|   +------------------------------------------------------------------------------------------+       |
+------------------------------------------------------------------------------------------------------+
```

---

## 10. Curator overview dashboard

Route `/dashboard`. Curator or super admin. Three-column grid. FR-23, FR-31, FR-32.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   Overview  Activity  Artifacts  Quests  Reports       [Bell 2]  Curator name  [Sign out]|
+------------------------------------------------------------------------------------------------------+
|   Overview                                                                                           |
|   Museum [ Nile Valley Museum v ]   {selector only when the user has 2+ museums}                     |
|                                                                                                      |
|   From             To               Quest (funnel)                                                   |
|   [2026-11-20]     [2026-12-03]     [ All quests v ]                                                 |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   |  Scans            Visitors          Riddles solved      Used a hint                      |       |
|   |  148              37                96                  22%                              |       |
|   +------------------------------------------------------------------------------------------+       |
|   +-----------------------------------------------------------+ +----------------------------+       |
|   | Scans and solves per day                                  | | (*) Live now               |       |
|   |   ^         __/\                                          | | A visitor scanned an       |       |
|   |   |   _/\__/    \__/\_    {area chart: scans,             | |   artifact        just now |       |
|   |   |__/                    line: riddles solved}           | | A visitor solved a riddle  |       |
|   |   +------------------------------------------> day        | |                   2 min ago|       |
|   +-----------------------------------------------------------+ +----------------------------+       |
|   +----------------------------+ +-----------------------------------------------------------+       |
|   | Most scanned artifacts     | | Where visitors get stuck                                  |       |
|   | Colossal statue  ######### | | Visitors who opened each step compared with those who     |       |
|   | Rosetta Stone    ######    | | solved it. A long gap marks a riddle that may be too hard.|       |
|   | Golden mask      ####      | | 1. Dynasty of the giant  opened ########## solved ########|       |
|   | ... (top 8)                | | 2. The boy king          opened ######## solved #####     |       |
|   +----------------------------+ | 3. The key of life       opened ###### solved ##          |       |
|                                  +-----------------------------------------------------------+       |
+------------------------------------------------------------------------------------------------------+
```

`To` before `From` shows "The end date must be on or after the start date." and no request is sent. The funnel also renders a visually hidden data table for screen readers.

---

## 11. Activity table

Route `/dashboard/activity`. Server-side filters, sorting and pagination, 15 rows per page. FR-33.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   Overview  Activity  Artifacts  Quests  Reports       [Bell 2]  Curator name  [Sign out]|
+------------------------------------------------------------------------------------------------------+
|   Visitor activity                                                                                   |
|   Nile Valley Museum                                                                                 |
|                                                                                                      |
|   Visitor                          Quest              Status          Opened by                      |
|   [ (search) Search by name__ ]    [ All quests v ]   [ Any v ]       [ Any v ]                      |
|   From            To               Sort by                                                           |
|   [__________]    [__________]     [ Most recent v ]     [ x Clear 2 filters ]                       |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | Visitor  | Quest . step           | Status      | Att. | Hints | Opened by | Pts | Last  |       |
|   |----------+------------------------+-------------+------+-------+-----------+-----+-------|       |
|   | Amira    | The Pharaoh's Secret . | [Solved]    |    1 |     0 | QR scan   | 150 | 3 Dec |       |
|   |          | 1. Dynasty of the giant|             |      |       |           |     | 10:14 |       |
|   | Omar     | The Pharaoh's Secret . | [In progr.] |    4 |     1 | Typed code|   0 | 3 Dec |       |
|   |          | 3. The key of life     |             |      |       |           |     | 10:02 |       |
|   | ...      |                        |             |      |       |           |     |       |       |
|   +------------------------------------------------------------------------------------------+       |
|                                                                                                      |
|   1-15 of 64 rows                                 [ < Previous ]  Page 1 of 5  [ Next > ]            |
+------------------------------------------------------------------------------------------------------+
```

Filter options: Status = Any, Solved, In progress; Opened by = Any, QR scan, Typed code; Sort by = Most recent, Most attempts, Most points. Changing any filter returns to page 1. Empty result: "No activity matches. Loosen a filter or widen the dates."

---

## 12. Artifacts manager

Route `/dashboard/artifacts`. FR-24 to FR-27.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   Overview  Activity  Artifacts  Quests  Reports       [Bell 2]  Curator name  [Sign out]|
+------------------------------------------------------------------------------------------------------+
|   Artifacts                                                                                          |
|   Nile Valley Museum                                                                                 |
|                                                                                                      |
|   [ + Add artifact ]  [ (printer) Print QR sheet ]                                                   |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | New artifact                      {shown after "Add artifact" or "Edit"}                 |       |
|   | Code                  Name                     Era                  Gallery              |       |
|   | [NVM-009______]       [__________________]     [______________]     [______________]     |       |
|   | Printed under the QR code.                                                               |       |
|   | Description                                                                              |       |
|   | [______________________________________________________________________________________] |       |
|   | 0/1500                                                                                   |       |
|   | [ Save artifact ]  [ Cancel ]                                                            |       |
|   +------------------------------------------------------------------------------------------+       |
|                                                                                                      |
|   Search                              Gallery              Era              Sort by                  |
|   [ (search) Name or code_______ ]    [ All galleries v ]  [ All eras v ]   [ Code v ]               |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | +------+  NVM-001                                                                        |       |
|   | |photo |  Colossal statue of Ramesses II                                                 |       |
|   | |or QR |  New Kingdom . Grand Hall . 42 scans                                            |       |
|   | +------+     [ (QR) QR ] [ (up) Replace photo ] [ (pen) Edit ] [ (bin) Delete ]          |       |
|   |   {QR toggle: 180 px QR + "Opens https://musequest.vercel.app/play/scan?code=NVM-001"}   |       |
|   +------------------------------------------------------------------------------------------+       |
|   | +------+  NVM-002 ...                                                                    |       |
|   +------------------------------------------------------------------------------------------+       |
|                                                                                                      |
|   1-8 of 8 artifacts                              [ < Previous ]  Page 1 of 1  [ Next > ]            |
+------------------------------------------------------------------------------------------------------+
```

Upload accepts JPEG, PNG or WebP up to 4 MB ("Images must be 4 MB or smaller." is checked before upload). Delete asks: "Delete <name>? Its riddles and scan history go with it. This cannot be undone." Printing shows only a sheet of labelled QR codes, three per row.

---

## 13. Quest builder

Route `/dashboard/quests`. Quests are an accordion; an open quest lists its steps and the step editor. FR-28 to FR-30.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   Overview  Activity  Artifacts  Quests  Reports       [Bell 2]  Curator name  [Sign out]|
+------------------------------------------------------------------------------------------------------+
|   Quests                                                                                             |
|   Nile Valley Museum                                                                                 |
|                                                                                                      |
|   [ + New quest ]                                                                                    |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | > The Pharaoh's Secret . 5 steps . medium          [Published]  [ Unpublish ]  [ (bin) ] |       |
|   |------------------------------------------------------------------------------------------|       |
|   | v Scribes and Stones . 3 steps . hard              [Published]  [ Unpublish ]  [ (bin) ] |       |
|   |------------------------------------------------------------------------------------------|       |
|   |  1  Two lands, one crown . NVM-006 . choice . 150 pts                 [ Edit ] [ Delete ]|       |
|   |  2  Three scripts . NVM-008 . order . 200 pts . after step 1          [ Edit ] [ Delete ]|       |
|   |  3  Guardians of the organs . NVM-007 . text . 150 pts . after step 2 [ Edit ] [ Delete ]|       |
|   |                                                                                          |       |
|   |  +------------------------------------------------------------------------------------+  |       |
|   |  | Edit step 2                                                                        |  |       |
|   |  | Artifact                    Position     Title                   Points            |  |       |
|   |  | [ NVM-008 . Rosetta... v ]  [ 2 ]        [Three scripts______]   [ 200 ]           |  |       |
|   |  | Riddle                                                                             |  |       |
|   |  | [The Rosetta Stone repeats one decree in three scripts. Order them from top to ...]|  |       |
|   |  | Answer type                 Hint                                                   |  |       |
|   |  | [ Put in order v ]          [The sacred script sits at the top and the ...]        |  |       |
|   |  |                             Using it costs the visitor the no-hint bonus.          |  |       |
|   |  | Items, in the correct order                                                        |  |       |
|   |  |  1 [Hieroglyphic______________________]  [ X ]                                     |  |       |
|   |  |  2 [Demotic___________________________]  [ X ]                                     |  |       |
|   |  |  3 [Ancient Greek_____________________]  [ X ]                                     |  |       |
|   |  |  [ + Add answer ]                                                                  |  |       |
|   |  | Opens only after                                                                   |  |       |
|   |  |  [x] Step 1: Two lands, one crown     [ ] Step 3: Guardians of the organs          |  |       |
|   |  | [ Save step ]  [ Cancel ]                                                          |  |       |
|   |  +------------------------------------------------------------------------------------+  |       |
|   |------------------------------------------------------------------------------------------|       |
|   | > New quest (draft) . 0 steps . medium       [Draft]  [ Publish ] {disabled}  [ (bin) ]  |       |
|   +------------------------------------------------------------------------------------------+       |
+------------------------------------------------------------------------------------------------------+
```

Answer list labels by type: "Options (mark the correct one)" with a radio per row for multiple choice; "Accepted answers (not case-sensitive)" for typed answers; "Items, in the correct order" for ordering. Up to 8 answers. "New quest" opens a small form (Title, Difficulty, Summary) and notes "New quests start as drafts. Add steps, then publish."

---

## 14. Reports

Route `/dashboard/reports`. FR-34 to FR-36.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest]   Overview  Activity  Artifacts  Quests  Reports       [Bell 2]  Curator name  [Sign out]|
+------------------------------------------------------------------------------------------------------+
|   Reports                                                                                            |
|   Nile Valley Museum                                                                                 |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | Generate a report                                                                        |       |
|   | A report for yesterday is also generated automatically every morning.                    |       |
|   | From                          To                                                         |       |
|   | [2026-11-26]                  [2026-12-03]                                               |       |
|   | [ (chart) Generate report ]   Report queued. It is generated in the background and       |       |
|   |                               appears below when ready.                                  |       |
|   +------------------------------------------------------------------------------------------+       |
|                                                                                                      |
|   (...) 1 report generating...                                                                       |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | 26 Nov 2026 - 3 Dec 2026                                    Generated 3 Dec 2026, 10:20  |       |
|   |   Scans 148      Visitors 37      Solved 96      Hints used 21                           |       |
|   |   Most scanned                              Hardest riddles                              |       |
|   |   1. Colossal statue of Ramesses II (42)    1. Ages of Egypt (31 attempts, 6 solved)     |       |
|   |   2. Rosetta Stone (cast) (30)              2. ...                                       |       |
|   +------------------------------------------------------------------------------------------+       |
|   | 2 Dec 2026                                                  Generated 3 Dec 2026, 05:00  |       |
|   |   ...                                                                                    |       |
|   +------------------------------------------------------------------------------------------+       |
|                                                                                                      |
|   1-5 of 12 reports                               [ < Previous ]  Page 1 of 3  [ Next > ]            |
+------------------------------------------------------------------------------------------------------+
```

No reports: "No reports yet. Generate one above, or wait for tomorrow morning's."

---

## 15. Admin platform

Route `/admin`. Super admin. FR-38.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest] Platform Museums Users Museum dashboard Activity Artifacts Quests Reports [Bell] Admin   |
+------------------------------------------------------------------------------------------------------+
|   Platform                                                                                           |
|   Everything across every museum on MuseQuest, last 30 days.                                         |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   |  Active museums    Visitors    Curators    Scans    Riddles solved                       |       |
|   |  3                 48          4           412      260                                  |       |
|   +------------------------------------------------------------------------------------------+       |
|   +-----------------------------------------------------------+ +----------------------------+       |
|   | New accounts per day                                      | | Scans by museum            |       |
|   |   |  #     #  #        #     ##                           | | Nile Valley     ########## |       |
|   |   | ## #  ## ##  #  # ##  # ###   {bar chart, 30 days}    | | Pharos Maritime ####       |       |
|   |   +------------------------------------------> day        | | Nubian Heritage ###        |       |
|   +-----------------------------------------------------------+ +----------------------------+       |
|   +------------------------------------------------------------------------------------------+       |
|   | Background jobs                                                                          |       |
|   | Job                   | Status    | Attempts | Queued          | Finished        | Error |       |
|   |-----------------------+-----------+----------+-----------------+-----------------+-------|       |
|   | Museum report #31     | [done]    |        1 | 3 Dec, 10:20    | 3 Dec, 10:20    | -     |       |
|   | Daily report run #28  | [done]    |        1 | 3 Dec, 05:00    | 3 Dec, 05:00    | -     |       |
|   | Museum report #27     | [failed]  |        3 | 2 Dec, 05:00    | 2 Dec, 05:02    | ...   |       |
|   +------------------------------------------------------------------------------------------+       |
+------------------------------------------------------------------------------------------------------+
```

No jobs yet: "No jobs have run yet. The daily report run starts at 05:00 UTC."

---

## 16. Admin users

Route `/admin/users`. Super admin. 12 rows per page. FR-41 to FR-43.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest] Platform Museums Users Museum dashboard Activity Artifacts Quests Reports [Bell] Admin   |
+------------------------------------------------------------------------------------------------------+
|   Users                                                            [ + New staff account ]           |
|   Change roles, deactivate accounts and create staff logins.                                         |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | New staff account                                                                        |       |
|   | Display name           Email                  Temporary password       Role              |       |
|   | [______________]       [______________]       [______________]         [ Curator v ]     |       |
|   |                                               Share it privately; they                   |       |
|   |                                               can sign in right away.                    |       |
|   | Museums they curate   [x] Nile Valley Museum  [ ] Nubian Heritage House  [ ] Pharos ...  |       |
|   | [ Create account ]  [ Cancel ]                                                           |       |
|   +------------------------------------------------------------------------------------------+       |
|                                                                                                      |
|   Search                                Role             Status        Sort by                       |
|   [ (search) Name or email_______ ]     [ All roles v ]  [ Any v ]     [ Newest v ]                  |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | Name         | Email                  | Role           | Museums       | Joined | Status |       |
|   |--------------+------------------------+----------------+---------------+--------+--------|       |
|   | Amira        | amira@example.com      | [ Visitor v ]  | -             | 1 Dec  |[Deact.]|       |
|   | Curator name | curator@example.com    | [ Curator v ]  | Nile Valley   | 20 Nov |[Deact.]|       |
|   | You (admin)  | admin@example.com      | [Super ad. v]  | -             | 1 Nov  |[Deact.]|       |
|   |              |                        |  {disabled}    |               |        |{disab.}|       |
|   +------------------------------------------------------------------------------------------+       |
|                                                                                                      |
|   1-12 of 52 users                                [ < Previous ]  Page 1 of 5  [ Next > ]            |
+------------------------------------------------------------------------------------------------------+
```

Changing a role asks "Change <name> to <role>? They will be signed out everywhere." Deactivated users show `[ Reactivate ]`. Status filter: Any, Active, Deactivated. Sort: Newest, Name, Last sign-in.

---

## 17. Admin museums

Route `/admin/museums`. Super admin. FR-39, FR-40.

```text
+------------------------------------------------------------------------------------------------------+
| [MuseQuest] Platform Museums Users Museum dashboard Activity Artifacts Quests Reports [Bell] Admin   |
+------------------------------------------------------------------------------------------------------+
|   Museums                                                                [ + New museum ]            |
|   Add museums to the platform and choose who curates each one.                                       |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | New museum / Edit Nile Valley Museum                                                     |       |
|   | Name                    Web address              City               Country              |       |
|   | [________________]      [nile-valley_____]       [__________]       [Egypt_____]         |       |
|   |                         musequest.../museums/nile-valley                                 |       |
|   | Description                                                                              |       |
|   | [______________________________________________________________________________________] |       |
|   | [x] Visible to visitors                                                                  |       |
|   | [ Save museum ]  [ Cancel ]                                                              |       |
|   +------------------------------------------------------------------------------------------+       |
|                                                                                                      |
|   +------------------------------------------------------------------------------------------+       |
|   | Nile Valley Museum                                     [Visible]  [ Edit ]  [ Delete ]   |       |
|   | Giza, Egypt . /nile-valley . 2 published quests . 8 artifacts                            |       |
|   |                                                                                          |       |
|   | Staff                                                                                    |       |
|   |   Curator name  curator@example.com                                     [ Remove ]       |       |
|   |   [ Add a curator... v ]  [ Add ]                                                        |       |
|   +------------------------------------------------------------------------------------------+       |
|   | Pharos Maritime Museum                                 [Hidden]   [ Edit ]  [ Delete ]   |       |
|   | ...                                                                                      |       |
|   +------------------------------------------------------------------------------------------+       |
+------------------------------------------------------------------------------------------------------+
```

Delete asks: "Delete <name> with all its artifacts, quests and history? This cannot be undone."

---

## 18. Mobile variants (375 px)

At 375 px the shell's links collapse behind `[ Menu ]`, every grid becomes one column, filter fields take the full width, and buttons in the hero stretch to full width.

### 18.1 Landing hero

```text
+----------------------------------------+
| [MuseQuest]               [ Sign in ]  |
|                                     o  |
|  (3D: islands, character, stars)    .  |
|                                     .  |
|  Every artifact holds a             .  |
|  secret.                            .  |
|                                     .  |
|  MuseQuest turns a museum visit        |
|  into a trail of riddles. Scan the     |
|  code beside an artifact, solve        |
|  what it asks, and the next one        |
|  opens.                                |
|                                        |
|  [     Start your quest ->       ]     |
|           <Browse museums>             |
|                                        |
|           Scroll to begin              |
|                  v                     |
+----------------------------------------+
```

The "Museums" header link is hidden; section-dot labels are hidden and the dots shrink to 22 px targets.

### 18.2 Scan

```text
+----------------------------------------+
| [MuseQuest]                 [ Menu ]   |
+----------------------------------------+
| Scan an artifact                       |
| Find the MuseQuest code beside the     |
| object. Scanning it with the camera    |
| earns a bonus; typing it works too.    |
|                                        |
| +------------------------------------+ |
| | Camera                             | |
| | +--------------------------------+ | |
| | |      (camera preview,          | | |
| | |       scan box)                | | |
| | +--------------------------------+ | |
| | [ (camera) Start camera ]          | |
| +------------------------------------+ |
| +------------------------------------+ |
| | Type the code                      | |
| | Artifact code                      | |
| | [ NVM-001______________________ ]  | |
| | Printed under the QR square.       | |
| | [ Open ]                           | |
| +------------------------------------+ |
|                                        |
| +------------------------------------+ |
| | Nile Valley Museum . Grand Hall    | |
| | Colossal statue of Ramesses II     | |
| | Description ...                    | |
| | -> The Pharaoh's Secret            | |
| |    Ready to solve                  | |
| |    [ Solve ]                       | |
| +------------------------------------+ |
+----------------------------------------+
```

Menu open (any screen):

```text
+----------------------------------------+
| [MuseQuest]                    [ X ]   |
+----------------------------------------+
| My quests                              |
| Scan                                   |
| Museums                                |
| ------------------------------------   |
| [Bell]  Visitor name     [Sign out]    |
+----------------------------------------+
```

### 18.3 Challenge

```text
+----------------------------------------+
| [MuseQuest]                 [ Menu ]   |
+----------------------------------------+
| <The Pharaoh's Secret> . Colossal      |
| statue of Ramesses II                  |
| Dynasty of the giant                   |
| 100 points                             |
|                                        |
| +------------------------------------+ |
| | Ramesses II belonged to which      | |
| | dynasty?                           | |
| | +--------------------------------+ | |
| | | ( ) 18th Dynasty               | | |
| | +--------------------------------+ | |
| | | (o) 19th Dynasty               | | |
| | +--------------------------------+ | |
| | | ( ) 20th Dynasty               | | |
| | +--------------------------------+ | |
| | | ( ) 26th Dynasty               | | |
| | +--------------------------------+ | |
| |                                    | |
| | [ Submit answer ]                  | |
| | [ (bulb) Use a hint (-25 bonus) ]  | |
| +------------------------------------+ |
|                                        |
| {after a correct answer:}              |
| +------------------------------------+ |
| | Correct.                           | |
| | +150 points (100 for the riddle,   | |
| | 25 no-hint bonus, 25 QR bonus)     | |
| | Next, find Golden funerary mask    | |
| | (replica) in Boy King Gallery.     | |
| | [ Scan the next artifact -> ]      | |
| +------------------------------------+ |
+----------------------------------------+
```

Answer options keep a 52 px minimum height so they are easy to tap one-handed in a gallery.
