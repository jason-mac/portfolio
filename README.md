# jasonvanmac.com

Personal site, built with Astro. `/` is **Silicon City**, a resume you fly through: a low-poly AI chip rendered as a city at night (three.js). `/classic` is the old site.

| Command                        | What it does                   |
| ------------------------------ | ------------------------------ |
| `npm install`                  | install dependencies           |
| `npm run dev`                  | dev server at `localhost:4321` |
| `npm run build`                | production build into `dist/`  |
| `npx tsc --noEmit`             | type-check                     |
| `npx prettier --write <files>` | format                         |

Vercel deploys every push to `main`; other branches get preview URLs.

[DESIGN.md](DESIGN.md) explains the visual language, how the code is laid out, and what is easy to break.
