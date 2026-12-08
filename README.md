<div align="center">

# vgen

**Before/after photos and phone clips in, ready-to-post Reels, TikToks and carousels out.**

A self-hosted studio for short social videos built from motion templates: pick a template, drop in
the media, tweak the look with a live preview, render an MP4 or a set of carousel slides.

![Vue](https://img.shields.io/badge/Vue_3.5-42b883?style=flat-square&logo=vuedotjs&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS_12-e0234e?style=flat-square&logo=nestjs&logoColor=white)
![Remotion](https://img.shields.io/badge/Remotion_4-0b84f3?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript_6-3178c6?style=flat-square&logo=typescript&logoColor=white)
![BullMQ](https://img.shields.io/badge/BullMQ_+_Redis_8-dc382d?style=flat-square&logo=redis&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_18-4169e1?style=flat-square&logo=postgresql&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-007808?style=flat-square&logo=ffmpeg&logoColor=white)
![Docker](https://img.shields.io/badge/Docker_Compose-2496ed?style=flat-square&logo=docker&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm_monorepo-f69220?style=flat-square&logo=pnpm&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-black?style=flat-square)

<picture>
  <source srcset="docs/assets/hero.avif" type="image/avif" />
  <img src="docs/assets/hero.jpg" alt="Five vgen templates playing side by side" width="100%" />
</picture>

<sub>Real renders, real photos. Left to right: Before / After, Card, Preset Reel, Palette Grade, Preset Flip.</sub>

</div>

## Why

I shoot photos and make Lightroom presets, and every preset needs the same promo content: a
before/after reveal, a reel with the settings, a carousel for the feed. Assembling each one by
hand in a mobile editor does not scale to a few hundred photos. vgen turns that into a pipeline:
the look of each video lives in a template and a saved preset, the photos and the clip are the
only per-video input, and the render is a button press (or a script).

It is in daily use: **550+ projects** and **260+ rendered videos and carousels** so far.

## Templates

Each template is a [Remotion](https://www.remotion.dev) composition with a typed props schema. Four
of the six were rebuilt from reference videos, with the timing and easing measured frame by frame.

<table>
  <tr>
    <td align="center" width="33%">
      <picture><source srcset="docs/assets/templates/before-after.avif" type="image/avif" /><img src="docs/assets/templates/before-after.jpg" alt="Before / After template" width="220" /></picture>
      <br /><b>Before / After</b>
      <br /><sub>13 s cinematic reveal with intro and outro cards. Reveal effect, finale and motion intensity are options.</sub>
    </td>
    <td align="center" width="33%">
      <picture><source srcset="docs/assets/templates/before-after-card.avif" type="image/avif" /><img src="docs/assets/templates/before-after-card.jpg" alt="Before / After Card template" width="220" /></picture>
      <br /><b>Card</b>
      <br /><sub>The photo shrinks into a floating 3D card, the edit is revealed inside it, the card opens back up.</sub>
    </td>
    <td align="center" width="33%">
      <picture><source srcset="docs/assets/templates/preset-reel.avif" type="image/avif" /><img src="docs/assets/templates/preset-reel.jpg" alt="Preset Reel template" width="220" /></picture>
      <br /><b>Preset Reel</b>
      <br /><sub>Clip with a title, punch zoom into the Lightroom settings, then the result on an instant-photo card with the camera settings.</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <picture><source srcset="docs/assets/templates/palette-grade.avif" type="image/avif" /><img src="docs/assets/templates/palette-grade.jpg" alt="Palette Grade template" width="220" /></picture>
      <br /><b>Palette Grade</b>
      <br /><sub>The edit's palette builds as a pie, the photo turns black and white, the pie bursts into particles that bring the colour back.</sub>
    </td>
    <td align="center">
      <picture><source srcset="docs/assets/templates/preset-flip.avif" type="image/avif" /><img src="docs/assets/templates/preset-flip.jpg" alt="Preset Flip template" width="220" /></picture>
      <br /><b>Preset Flip</b>
      <br /><sub>POV title over the clip, a shutter into the photo, then up to ten preset looks and a call to action.</sub>
    </td>
    <td align="center">
      <picture><source srcset="docs/assets/templates/before-after-carousel.avif" type="image/avif" /><img src="docs/assets/templates/before-after-carousel.jpg" alt="Before / After Carousel template" width="220" /></picture>
      <br /><b>Carousel</b>
      <br /><sub>Still images, not a video: one slide per pair with labels and palette dots, downloaded as a ZIP.</sub>
    </td>
  </tr>
</table>

Every template renders in five formats (9:16, 16:9, 1:1, 4:5, 3:4), some also in 4:3. The building blocks they share
live in one library: 7 reveal effects, scene transitions, animated backgrounds, palette
extraction, particle bursts, kinetic typography, photo adjustments and clip colour grading.

## The admin

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/editor-dark.webp" />
  <img src="docs/assets/screens/editor-light.webp" alt="Project editor: media slots and settings on the left, live preview on the right" />
</picture>

<p align="center"><sub>Project editor. The form is generated from the template's schema; the preview on the right runs the same composition the worker renders.</sub></p>

- **Forms from schemas.** A template declares its props once, in zod. The admin builds the form
  from it (sliders, colour pickers, font popovers, media slots, a clip trimmer), the API validates
  against it, and OpenAPI publishes it as JSON Schema.
- **Preview equals render.** Canvas work such as palette extraction and photo adjustments runs
  inside the composition, so what the browser shows is what the worker outputs.
- **Style presets.** Fields are tagged `content` (photos, clip, per-video text) or `style`
  (everything else). A preset stores the style, so a new video is only its content.
- **Projects.** One future video each, autosaved on the server, created in the UI or by a script.
  Step through a batch with Prev / Next, render a whole day in one click.
- **Media.** Uploaded clips get a poster, an H.264 proxy and a filmstrip for trimming; clips can be
  rotated, straightened and colour graded. Files can be grouped and added to a project at once.
- **Renders.** Live progress over Server-Sent Events, a "downloaded" mark, bulk save into a
  folder through the File System Access API.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/templates-dark.webp" />
        <img src="docs/assets/screens/templates-light.webp" alt="Template gallery" />
      </picture>
      <p align="center"><sub>Template gallery</sub></p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/carousel-dark.webp" />
        <img src="docs/assets/screens/carousel-light.webp" alt="Carousel editor with photo pairs and a slide preview" />
      </picture>
      <p align="center"><sub>Carousel editor: photo pairs and paged slide preview</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/projects-dark.webp" />
        <img src="docs/assets/screens/projects-light.webp" alt="Projects grouped by day" />
      </picture>
      <p align="center"><sub>Projects, grouped by day, rendered in bulk</sub></p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/renders-dark.webp" />
        <img src="docs/assets/screens/renders-light.webp" alt="Renders with live status" />
      </picture>
      <p align="center"><sub>Renders with live status and download tracking</sub></p>
    </td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
    admin["Admin<br/>Vue 3 · shadcn-vue<br/>Remotion Player"]
    api["API<br/>NestJS"]
    pg[("PostgreSQL")]
    redis[("Redis")]
    media[("Media storage")]
    wr["worker-remotion<br/>headless Chrome"]
    wf["worker-fake<br/>plain ffmpeg"]

    admin -- "REST · SSE" --> api
    api --> pg
    api -- "BullMQ job<br/>queue per engine" --> redis
    redis --> wr
    redis --> wf
    wr -- "progress pub/sub" --> redis
    redis -- "events" --> api
    wr --> media
    api --> media
```

`POST /renders` validates the props, stores a snapshot and puts a job on the queue of the
template's engine. The worker downloads the originals, normalizes the photos (EXIF orientation,
sRGB, size, sharpening), serves them to the renderer over a loopback HTTP server, renders, brings
the output to the delivery spec with ffmpeg (H.264, yuv420p, AAC 48 kHz, faststart) and extracts a
poster frame. Progress flows back through Redis to the API and on to the browser.

### Engineering notes

- **Render engines are plugins.** The core (API, worker pipeline, admin) knows two contracts:
  `TemplateDefinition` and `RenderEngine`. Lint rules keep Remotion, React and template code out
  of it. A second engine that renders with plain ffmpeg proves a new one plugs in without core
  changes; each engine gets its own queue, worker and Docker image.
- **No judder in renders.** Headless Chrome snaps layout properties and glyphs to whole pixels,
  which turns slow motion into visible stepping that the browser preview hides. Everything that
  moves goes through transforms (`placeAt()`), and `make check-jitter` renders lossless stills of a
  slow drift and fails when the motion snaps to the pixel grid.
- **Templates measured from references.** `make reference` breaks a reference video into frames,
  contact sheets, cuts, a per-frame motion curve and music onsets. Easing curves are fitted to the
  measured speed profile instead of guessed, and `make reference-compare` puts the render next to
  the original with a timing report.
- **Built for one person on one laptop.** The whole stack runs in Docker within 8 GB of memory.
  The dev worker rebuilds its Remotion bundle on save, debounced and never mid-render. The admin
  works from a phone on the same network.
- **Scriptable.** Projects can be created through the API. A [Claude Code](https://claude.com/claude-code)
  skill assembles a shoot folder into projects: it matches clips to photo pairs by capture time,
  levels the horizon, picks the fragment and fills the card from EXIF, then leaves the result for
  review.
- **Checked end to end.** `make check` runs lint (with a dependency catalog guard), unit tests,
  the jitter check and an e2e smoke test that renders a real video and verifies it with ffprobe.
  `make admin-check` opens every admin page in headless Chrome and fails on runtime errors.

## Tech stack

| Layer     | Tools                                                                                    |
| --------- | ---------------------------------------------------------------------------------------- |
| Admin     | Vue 3, Vite, TypeScript, shadcn-vue, Tailwind CSS 4, TanStack Query, Pinia, vee-validate |
| API       | NestJS 12, TypeORM, PostgreSQL 18, zod 4 (Standard Schema validation), OpenAPI           |
| Rendering | Remotion 4 (React 19, headless Chrome), BullMQ on Redis 8, ffmpeg, sharp                 |
| Tooling   | pnpm workspaces with a strict version catalog, Vitest, ESLint, Prettier, Docker Compose  |

## Quick start

Requirements: Docker (Docker Desktop or OrbStack) with 8 GB of memory and GNU Make. Node and pnpm
on the host are optional: dependencies are installed inside a container.

```bash
make up      # first run: creates .env, installs dependencies, migrates, starts everything
make seed    # a default style preset per template + music from ./seed
```

Open the admin at http://localhost:5173 (Swagger: http://localhost:3800/api/docs). All commands,
the API reference, tests, production images and dependency rules are in the
[development guide](docs/development.md).

### Render speed

Rendering is CPU-bound (headless Chrome draws the frames, x264 encodes them). Four settings in
`.env` tune it; restart the worker after a change (`make restart s=worker-remotion`).

| Setting                | Default | What it does                                                                     |
| ---------------------- | ------- | -------------------------------------------------------------------------------- |
| `WORKER_CONCURRENCY`   | `1`     | videos rendered at the same time                                                 |
| `REMOTION_CONCURRENCY` | `4`     | Chrome tabs drawing frames of one video                                          |
| `REMOTION_SHM_SIZE`    | `2gb`   | shared memory for Chrome; raise it with the number of parallel videos            |
| `RENDER_X264_PRESET`   | `slow`  | x264 speed for the `social` quality: `medium` / `fast` encode faster, files grow |

The defaults suit an 8 GB Docker on an Apple Silicon laptop. On a 4-core Intel machine used only
for rendering, `WORKER_CONCURRENCY=2`, `REMOTION_SHM_SIZE=4gb` and `RENDER_X264_PRESET=medium`
finish a batch about a third sooner; measurements and the data move to another machine are in the
[development guide](docs/development.md#render-speed).

## Repository layout

```
apps/api               NestJS REST API, queue producer, media serving, previews
apps/admin             Vue 3 + shadcn-vue admin
apps/worker-<engine>   thin per-engine render workers (remotion, fake)
packages/shared        engine-agnostic contracts, base props schema, registries
packages/worker-core   render pipeline: queue consumer, assets, post-processing
packages/engines/*     render engines with their templates
packages/{db,storage,media,catalog}   entities, storage port, ffmpeg/sharp helpers, engine list
tools/devtools         render without the API, e2e smoke, reference video analysis
```

## Documentation

| Document                                       | What is in it                                             |
| ---------------------------------------------- | --------------------------------------------------------- |
| [Development guide](docs/development.md)       | commands, API, tests, render speed, moving data, versions |
| [Architecture](docs/architecture.md)           | components, render flow, previews, media, projects        |
| [Adding a template](docs/adding-a-template.md) | the template contract, step by step                       |
| [Adding an engine](docs/adding-an-engine.md)   | plugging in a new renderer                                |
| [Admin conventions](docs/frontend.md)          | layers, composables, components                           |

## License

The code is [MIT](LICENSE). Remotion is not: it is free for individuals and companies of up to
three people, larger companies need a [company license](https://www.remotion.dev/docs/license).
