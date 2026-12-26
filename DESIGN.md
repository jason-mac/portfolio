# Silicon City: design doc

A short reference for anyone (human or agent) changing this site. Read it before adding a page, a section or a landmark.

## What the site is

- `/` is **Silicon City**: a low-poly AI accelerator die rendered as a sleeping city at 2am (three.js). Cores are buildings, the network-on-chip is the streets, and each district is a section of the site. Clicking a district flies the camera there and opens its panel. Light trails are packets: click one to ride it, steer it with the arrow keys, and deliver it to the lit router (a small minigame). Space pauses the ride.
- **Text mode** (`?view=text`, or the "Text mode" button) shows every section as a plain page. It is also the fallback when WebGL is missing.
- `/classic` is the old site (Astro components plus Tailwind). Leave it alone unless asked.
- Deep links: `?view=home|work|projects|education|about|contact|compilers|follow|text`. `?hover=<district>` pins a district highlight. `?debug` shows script errors in a red box.

## Visual language

Night-time chip, retro pixels, warm windows. The 3D view renders at low resolution behind a dither and scanline pass. Never anti-alias the canvas.

### Colour tokens (CSS variables, defined in the homepage stylesheet)

| Token       | Value                       | Use                                    |
| ----------- | --------------------------- | -------------------------------------- |
| `--ink`     | `#06070e`                   | page background                        |
| `--panel`   | `rgba(8, 11, 24, 0.9)`      | panels and the home card               |
| `--panel-2` | `rgba(14, 19, 38, 0.92)`    | cards inside panels                    |
| `--line`    | `rgba(255, 184, 103, 0.22)` | amber hairline borders                 |
| `--line-2`  | `rgba(111, 224, 214, 0.28)` | teal hairline borders                  |
| `--amber`   | `#ffb867`                   | headings, primary accent               |
| `--amber-2` | `#ffd9a3`                   | hover text, dates                      |
| `--teal`    | `#6fe0d6`                   | links, kickers, data, secondary accent |
| `--text`    | `#d9dbe7`                   | body text                              |
| `--muted`   | `#8d92ab`                   | secondary text                         |

Amber means "you are here" and headings; teal means "interactive or live data". Panels have an amber corner accent at the top left and a teal one at the bottom right.

### Type

- `--pix`: **Silkscreen** (pixel font) for headings, labels, buttons, the HUD and kickers. Usually uppercase with 0.4 to 0.8px letter spacing, 9.5 to 11.5px for UI, 26px for section titles (22px on phones), 28px for the home card title.
- `--mono`: **IBM Plex Mono** for body text: 13px with line-height 1.6 in panels, 12.5px in the home card.
- Both come from Google Fonts in the page head (Silkscreen 400/700, Plex Mono 400/500/600 and italic 400). Canvas signs in the city redraw once the fonts load.

### Components (homepage)

- **Top bar**: brand at left, section nav (`0 Home` to `6 Compilers`; the digit is the keyboard shortcut), a teal "Resume · PDF" button, and the text-mode toggle.
- **Panel**: fixed on the right (420px; a 54vh bottom sheet on phones), with a header showing the district coordinates and prev/next at the bottom. Each section has a kicker (`District 0N · Name`), an amber `h2`, then cards.
- **Card**: a dark `--panel-2` box with a faint border. Inside: `.row` (an `h3` title with a `.when` date at the right), `.role` (muted subtitle), a bullet list (amber square bullets), `.tags` (small teal chips), `.glyph` (tiny muted label such as "◆ the radio tower"). Use `.soon` (dashed amber border) for upcoming things.
- **Legend**: a teal left border and a faint teal background, explaining what the district's 3D scene shows.
- **Stat grid**: three small boxes, each with an amber pixel number and a muted caption.
- **Links list**: full-width rows of pixel label, value and arrow (`→` for mail and internal links, `↗` for external ones).
- **In-world labels**: district labels (pixel, amber-2 on dark glass, a teal district number) and smaller sublabels for landmarks (teal left border; amber when they are links; they can point at a panel card, which flashes).
- **HUD** (bottom right, hidden on phones): a fake clock, packet and token rates, and a clickable minimap of the die.
- **Follow bar**: appears while riding a packet; shows the route or game state, the steering pad, pause and stop.

### Voice

Short and plain, a bit playful about the chip metaphor. Lowercase for small labels, `·` as the separator, no em dashes anywhere (use a hyphen, a `·`, or a new sentence).

### Motion

Sections rise in (0.55s, `cubic-bezier(.2,.8,.2,1)`), the panel slides (0.6s), labels fade (0.35s). Camera flights take about 2 seconds. Respect `prefers-reduced-motion`: no section animation, near-instant flights, a slower city spin.

### Breakpoint

`760px`. Below it the nav takes its own row, the panel becomes a bottom sheet, the HUD hides, labels drop their subtitles, and the follow bar moves to the bottom with bigger touch targets.

## Code layout

```
src/
  pages/index.astro          page shell: head, fonts, the components below, the city script
  pages/classic.astro        the old site (Tailwind)
  components/city/*.tsx      homepage markup as React components (TopBar, HomeCard, Panel, Hud,
                             FollowBar, Intro). Astro renders them to static HTML at build time
                             (no client: directive, so no React ships to the browser)
  components/city/sections/  one component per panel section, plus shared parts (Section, Row,
                             Tags, ProjectCard)
  content/*.ts               site content as data: name and contact links, work, projects,
                             education, skills
  styles/city.css            homepage CSS: a small reset, the tokens above, every component
  city/                      the 3D app, TypeScript
    main.ts                  entry: text-mode toggle, WebGL check, starts the app
    config.ts                grid constants, section ORDER, DISTRICTS (tiles, labels, pick boxes)
    rng.ts, math.ts          seeded random generator; clamp, easing, angles
    gfx/                     uniforms and shared GLSL, materials, geometry builders, canvas
                             textures, the retro post pass
    world/                   buildCity(): build context, environment, one file per district, skyline
    sim/                     packets (traffic and steering), arc flows (KV and chat), light cycles
    app/                     app.ts (setup and the frame loop), camera rig, viewport, labels, nav,
                             riding, the minigame, input, hover, HUD, intro
```

### Things that are easy to break

- **The seeded random stream.** The whole city comes from one stream (`rng(20261216)`), consumed in build order. Reordering builders, or adding or removing a `R()` call, reshuffles every building built after that point. New landmarks should go at the end of the build order, or use their own `rng(seed)`.
- **Colour management is off** (`THREE.ColorManagement.enabled = false` in `main.ts`): hex colours are used as written. The fog colour is the one exception and is converted explicitly in `gfx/uniforms.ts`.
- **Element ids** in the markup are used by the app (`#panel`, `#pscroll`, `#follow`, `#mini`, `section[data-sec]`, `[data-go]`, `[data-steer]` and others). Keep them when editing components.
- **Render order.** Materials and objects are sorted partly by creation order, so build things in a stable order.
- **Tailwind is only for `/classic`.** Its base styles are not injected into other pages (`applyBaseStyles: false`), so new pages bring their own reset and styles.

### Adding things

- **A panel card or section text**: edit the data in `src/content/` or the section component in `src/components/city/sections/`. Keep the ids that sublabels point at (for example `card-chat`). Write text that mixes words and values as one template string, because React puts an HTML comment between two text pieces that sit side by side.
- **A landmark in an existing district**: add it to that district's builder in `src/city/world/districts/`, register a sublabel in `ctx.sublabels[key]`, and keep its random calls at the end of that builder if you can.
- **A new district**: add an entry to `DISTRICTS` and `ORDER` in `config.ts`, a camera framing in `app/camera.ts`, a builder in `world/districts/` (called at the end of `buildCity`), a nav button, and a panel section component. Claim its tiles with `ctx.mark(...)` so filler blocks skip them.
- **A standalone page** (such as `/library`): a new `.astro` page with its own stylesheet that reuses the tokens and fonts above, and a link back to `/`.

## Workflow

- `npm run build` must pass. Type-check with `npx tsc --noEmit`. Format with Prettier (`.prettierrc`).
- Vercel deploys every push to `main` to www.jasonvanmac.com. Push other branches to get a preview URL first.
- The site owner's commit message convention is exactly `update`, with no attribution lines.
- `public/resume.pdf` is copied in from the resume repo; do not edit it here.
