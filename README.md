# Network Lab Simulator

Interactive 3D network lab: plug cables into a switch, router and PC, then configure the devices over a serial console (Terminal)
and test from the PC's Command Prompt (`ping`, `ipconfig`, `tracert`).
Static site, no backend. The lab is saved in the browser's `localStorage`.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm test` | CLI and physics tests (CLI output is checked against `reference/original.html`) |
| `npm run test:e2e` | Chromium, Firefox, WebKit and mobile browser tests (build first) |

Deploy `dist/` to any static host. Vercel and Cloudflare Pages: build command `npm run build`, output `dist`.

- `src/network`, `src/cli`: devices, topology, router/switch CLI. No DOM or Three.js.
- `src/physics`: cable simulation on typed arrays, with sleeping.
- `src/scene`: Three.js rendering and input. Draws only when something changes.
- `src/ui`, `src/store`: React interface, shared state, saving.

Add `?debug` to the URL to expose `window.lab` (`lab.stats()`).
# networking-simulator
