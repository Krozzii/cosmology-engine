# Cosmology Engine

**Explore. Create. Transcend.** · [Español](README.es.md) · [Release notes](CHANGELOG.md)

[GitHub](https://github.com/Krozzii/cosmology-engine) · [Live demo](https://krozzii.github.io/cosmology-engine/) · [v1.0.0](https://github.com/Krozzii/cosmology-engine/releases/tag/v1.0.0)

Create fictional worlds and explore them in 3D, from a single planet to custom cosmologies and symbolic metafictional views. Cosmology Engine runs locally in your browser, in English or Spanish. No account, paid API or application server is required.

![Public ArkFates Desire sample on the start screen](docs/start.png)

## Run locally

Use Node.js 22.12+ or a newer supported LTS with npm. In Windows PowerShell or a Linux terminal, from the project directory, run

```sh
npm ci
npm run dev
```

Open [localhost](http://127.0.0.1:5173/). If PowerShell blocks npm scripts, use `npm.cmd` in place of `npm`. Installation requires package access. The installed app generates terrain locally. Use a modern browser with WebGL 2, IndexedDB and OffscreenCanvas. Tested on Windows with Node 26.13.1 and Chromium. Linux commands have not been verified on Linux.

## First journey

1. In **Configuración**, select **English**. Choose **Explore ArkFates Desire** or **Create my cosmology**. Guided creation also works inside an existing project.
2. Start with a seed, edit continents and cities on the globe or map, and organize systems, galaxies, universes and abstract relationships. Click to inspect, double-click to enter, drag to rotate and scroll to change scale. The explorer and navigation buttons provide shortcuts. Escape reverses the final transition.
3. Use **Projects → Export project** for a portable `.cosmos.json` backup. Import opens a separate project. Saves are local to the browser profile and origin. Export before changing hosts, clearing storage or switching browsers. Sites on the same origin share browser storage, so use a trusted, dedicated origin for sensitive writing.

![Oria in the interactive atlas](docs/atlas.png)

The public sample starts at Forsnight. Its 48 planets in 24 systems, 16 galaxies, eight universes, four lower and two higher cosmologies and one Outerversal illustrate exploration. These counts, secondary names, generated maps and symbolic views are provisional and non-canonical. Unvisited planets travel as seed recipes. First entry generates the detailed map. Political borders are approximate. Saved maps retain their existing geography.

## Static hosting

```sh
npm run build
npm run preview -- --base /cosmology-engine/
```

Check [the subpath preview](http://127.0.0.1:4173/cosmology-engine/). Serve only the contents of `dist/` over HTTPS, including the worker, images and notices. Relative paths support the domain root or a project subdirectory such as GitHub Pages. Use a trailing slash. Opening files directly or exposing the development server is unsupported.

## Credits and rights

- **Krozzii** — original concept, literary authorship, creative direction, product design and validation.
- **ChatGPT** — conceptual assistance, planning and technical proposals.
- **OpenAI Codex** — AI-assisted technical implementation and tests.

Original engine code is [MIT licensed](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES) for Loremapper, React, Three.js, React Three Fiber, the globe libraries, Lucide and other contributors. ArkFates Desire literary rights remain with Krozzii. The engine license does not license the literary work.

[Contributing](CONTRIBUTING.md)
