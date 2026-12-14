# Development guide

Everything needed to run, test, extend and ship vgen. The overview is in the
[README](../README.md); internals are in [architecture.md](architecture.md).

Guides: [adding a template](adding-a-template.md) · [adding an engine](adding-an-engine.md) ·
[admin conventions](frontend.md). Working rules and project state for Claude Code sessions:
[CLAUDE.md](../CLAUDE.md).

## Quick start

Requirements: Docker (Docker Desktop or OrbStack) with at least 8 GB of memory, GNU Make.
Node and pnpm on the host are optional (dependencies are installed inside a container).

```bash
make up      # first run: creates .env, installs dependencies, migrates, starts everything
make seed    # default style preset per template + music from ./seed (see seed/README.md)
make media-thumbnails  # once, after upgrading: grid thumbnails for files uploaded before them
make media-capture-dates  # once, after upgrading: date taken (EXIF, video tags) of older files
make help    # all commands
```

| Service  | URL                                   |
| -------- | ------------------------------------- |
| Admin    | http://localhost:5173                 |
| API      | http://localhost:3800/api/v1          |
| Swagger  | http://localhost:3800/api/docs        |
| Studio   | http://localhost:3801 (`make studio`) |
| Postgres | 127.0.0.1:5433                        |

From a phone or another computer on the same network open the admin by the laptop's address:
`make up` and `make url` print it (`http://<ip>:5173`, or the stable `http://<name>.local:5173`).
There is no login, so anyone on that network can use it.

The host ports are set in `.env` (`ADMIN_HOST_PORT`, `API_HOST_PORT`, `STUDIO_HOST_PORT`,
`POSTGRES_HOST_PORT`). 5173 is every Vite project's default: when another local project uses it,
set `ADMIN_HOST_PORT` to a free port (e.g. 5280) and run `docker compose up -d admin`; `make url`
prints the new addresses.

Host ports are configurable in `.env` (`*_HOST_PORT`). No login: the API has an auth stub that
treats every request as the system user (see [docs/architecture.md](architecture.md)).

Until a track is added (Music screen, or `./seed` + `make seed`) videos render with a silent
audio track and the admin shows a warning.

## Render speed

Rendering is CPU-bound: headless Chrome draws every frame (in Docker without a GPU) and x264
encodes them. The settings (in `.env`, then `make restart s=worker-remotion`):

- `WORKER_CONCURRENCY` (default 1): videos at the same time. A second video uses the CPU time one
  video leaves idle (waits between frames, the encoder's serial parts).
- `REMOTION_CONCURRENCY` (default 4): Chrome tabs per video. More tabs than physical cores do not
  help.
- `REMOTION_SHM_SIZE` (default `2gb`): `/dev/shm` for Chrome; about 2 GB per parallel video.
- `RENDER_X264_PRESET` (empty = `slow`): x264 speed preset of the `social` quality; `high` keeps
  `slower`. CRF (15) and the 40 Mbit/s cap stay, so the picture quality target is the same: a
  faster preset reaches it with a less efficient encode, i.e. a slightly larger file (or, where the
  bitrate cap is hit, a little more compression noise in fine detail and grain). The worker logs
  the preset it uses at start.

Measured on a MacBook Pro 2015 (i7-4870HQ, 4 cores / 8 threads, OrbStack with 12 GB), against an
M1 Pro (Docker with 10 cores, 8 GB), the same projects:

| Run                                                  | i7 2015           | M1 Pro |
| ---------------------------------------------------- | ----------------- | ------ |
| `preset-reel` (20 s), one at a time, `slow`          | 126 s             | 60 s   |
| `photo-nest-zoomable` (7 photos), one at a time      | 37–54 s           | 25 s   |
| `palette-grade` (7 s), one at a time                 | 23 s              | 10 s   |
| 6 videos, one at a time (sum)                        | ~408 s            |        |
| 6 videos, 2 at a time × 4 tabs                       | 328 s             |        |
| 6 videos, 4 at a time × 2 tabs                       | 326 s             |        |
| 6 videos, 4 at a time × 4 tabs                       | 363 s             |        |
| reel + zoom, 2 at a time, `slow` / `medium` / `fast` | 174 / 147 / 143 s |        |

Takeaways: `REMOTION_CONCURRENCY` 6 or 8 was no faster than 4 for one video; two videos at once
were ~20 % faster per batch, four were not (CPU-bound, more memory); `medium` cut another 16 %
(the zoom gallery 33 %) for files ~3 % larger, `fast` added little. The first render after a
worker restart is slower (cold caches).

`preset-reel` 1.15.0 (14.8 s: sharpened clip, blurred photo behind the screenshots, seven photos, call to
action) on the i7, `medium`, after sharpening and blurred backdrops moved from CSS / SVG filters to
canvases (2026-12-10; before: 670 s):

| Run                     | 3 tabs | 4 tabs | 6 tabs | 8 tabs |
| ----------------------- | ------ | ------ | ------ | ------ |
| one video               | 66 s   | 68 s   | 79 s   | 88 s   |
| two at once (each took) | 108 s  | 122 s  |        |        |

So `REMOTION_CONCURRENCY=3` with `WORKER_CONCURRENCY=2` suits the 4-core i7.

### Moving the data to another machine

Everything the owner made lives in Docker volumes (`vgen_postgres-data`: presets, projects,
renders, groups; `vgen_media`: uploads, music, outputs) and in git-ignored files (`.env`,
`references/`, `seed/templates/palette-grade/`). Redis holds only queues. With the stack running on
the old machine and nothing rendering:

```bash
mkdir -p ~/vgen-backup
docker compose exec -T postgres pg_dump -U vgen -d vgen -Fc > ~/vgen-backup/vgen.dump
docker run --rm -v vgen_media:/data -v ~/vgen-backup:/backup alpine tar cf /backup/media.tar -C /data .
tar cf ~/vgen-backup/local-files.tar references seed/templates/palette-grade
```

On the new machine (repository cloned, `make up` done once, its own `.env` kept: the database
password is already in its volume):

```bash
tar xf ~/vgen-backup/local-files.tar
docker compose stop api worker-remotion worker-fake admin studio
docker compose exec -T postgres dropdb -U vgen --force vgen
docker compose exec -T postgres createdb -U vgen vgen
docker compose exec -T postgres pg_restore -U vgen -d vgen --no-owner < ~/vgen-backup/vgen.dump
docker run --rm -v vgen_media:/data -v ~/vgen-backup:/backup alpine \
  sh -c 'rm -rf /data/* && tar xf /backup/media.tar -C /data'
make up
```

Over SSH the same steps can stream without files (`pg_dump … | ssh host 'docker compose exec -T
postgres pg_restore …'`, `tar cf - … | ssh host 'docker run -i … tar xf -'`). Not moved: the quick
flow's browser drafts and the folder picked for bulk downloads.

### Access over the internet

The admin can be opened from anywhere through a **Cloudflare Tunnel** (service `tunnel`,
`cloudflared`): the tunnel connects out from the laptop, so no port is opened on the router.
The app has no login of its own: a **Cloudflare Access** login must guard the host name before
the tunnel goes up. Off by default.

Setup (once, on the machine that serves the admin):

1. Cloudflare dashboard, Zero Trust: Access controls > Applications > add a self-hosted
   application for the host name (e.g. `vgen.example.com`), policy "Allow" for the owner's e-mail
   only, login method One-time PIN (Integrations > Identity providers, if it is not listed).
2. Networking > Tunnels: create a tunnel (Docker); the token is in the install command. Once the
   tunnel is connected (step 3), add a route: Published application, the same host name, service
   URL `http://admin:5173`.
3. `.env`: `CLOUDFLARE_TUNNEL_TOKEN=<token>`, `ADMIN_PUBLIC_HOST=vgen.example.com`,
   `COMPOSE_PROFILES=tunnel`. Then `make up` (also `make restart s=admin`, so Vite accepts the
   host name). `make url` prints the address.
4. Check in a private browser window: the address asks for the login first.

Step by step, with what the dashboard looks like and the checks: [plans/remote-access.md](plans/remote-access.md)
"Step 5 runbook".

Off: comment out `COMPOSE_PROFILES` and run `docker compose stop tunnel` (or `make down` /
`make up`). `make logs s=tunnel` shows the connection. With `COMPOSE_PROFILES=tunnel` the tunnel
comes back with every `make up`, also after automatic updates.

Limits of the proxy the app is built for: at most 100 MB per request, and about 100 s for an
answer. The admin therefore sends videos and files over 64 MB in parts of 8 MB (see
[architecture.md](architecture.md) "Uploads in parts"); a part that fails on the way is sent
again. Live render progress (SSE) sends a ping every 15 s, so it stays open. The admin runs the
dev server (many separate modules): the first load over a slow network takes a while
([plans/production-mode.md](plans/production-mode.md) would help).

### Automatic updates on the render laptop

The render laptop follows `main` by itself: a launchd agent (`scripts/launchd/`) runs
`scripts/auto-update.sh` every 2 minutes. Nothing new: it exits quietly. New commits on
`origin/main` and no render `queued` or `rendering`: `git merge --ff-only`, then `make down` and
`make up` (`make build` and `make install` first when `package.json`, `pnpm-lock.yaml`,
`pnpm-workspace.yaml`, a Dockerfile, `docker/` or a compose file changed; the install keeps the
lockfile as committed). A render queued or running holds the update until the queue is empty; the
queue is checked again right before `make down`, and an API that does not answer clearly counts as
busy. A restart that failed (Docker not up yet) is tried again every 2 minutes until it passes.
Local changes, another branch or local commits: no update, one line in the log per new commit.
State (lock, pending restart): `~/Library/Caches/vgen-auto-update/`.

```bash
make auto-update-on      # install and start the agent (once, on the render laptop)
make auto-update-status  # on or off, the end of the log
make auto-update-run     # check once, now
make auto-update-off     # stop and remove the agent
```

Log: `~/Library/Logs/vgen-auto-update.log`. An update writes `update: <old> -> <new>`, one
`run: make ...` line per step and `done: now at <commit>`; a failed step writes `error: ...`, and
`make auto-update-status` then shows a non-zero `last exit code`. The agent runs in the logged-in
user's session (it needs Docker / OrbStack running). Not for the development laptop.

### Render laptop after a reboot

Everything above runs in the logged-in user's session, so after a reboot the render laptop must
log in and start its apps by itself. Set up once (2026-12-13; a reboot brings everything back in
about 2 minutes):

| Step                       | How                                                                                                                                                                                                |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No sleep on power          | `pmset -g custom`: `sleep 0` under AC Power                                                                                                                                                        |
| Automatic login            | System Settings > Users & Groups > Automatically log in as (needs FileVault off; `sysadminctl -autologin set` over SSH fails with `SACSetAutoLoginPassword error:22`: set it on the laptop itself) |
| OrbStack, then the stack   | launch agent `~/Library/LaunchAgents/com.vgen.orbstack-start.plist` (`RunAtLoad`, runs `open -g -a OrbStack`); every service is `restart: unless-stopped`, so the stack and the tunnel come back   |
| Claude (assembly by phone) | launch agent `com.vgen.claude-start.plist` (`open -a Claude`); Remote Control on for new sessions in the app's Code settings: the session is reachable from the phone after the reboot             |
| No surprise reboots        | `sudo defaults write /Library/Preferences/com.apple.SoftwareUpdate AutomaticallyInstallMacOSUpdates -bool false`                                                                                   |

Claude on the render laptop only assembles videos (projects through the API): a change to a
tracked file of the checkout stops the automatic updates ("skip: local changes" in the log).
Code changes go through a PR from the development laptop.

## Commands

| Command                                                                                     | What it does                                                                                 |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `make up` / `make down` / `make restart [s=api]`                                            | start (background) / stop / restart services                                                 |
| `make build` / `make rebuild`                                                               | build dev images / rebuild without cache and start                                           |
| `make logs [s=api]` / `make ps` / `make shell s=api`                                        | logs, status, shell in a container                                                           |
| `make clear`                                                                                | delete containers, volumes (database, media) and build outputs (asks first)                  |
| `make migrate` / `make migration-generate name=AddFoo` / `make migration-revert`            | database migrations                                                                          |
| `make seed`                                                                                 | default presets + music from `./seed` (idempotent)                                           |
| `make check`                                                                                | **all checks** (lint, test, check-jitter, test-e2e); before every commit and around upgrades |
| `make test` / `make test-e2e`                                                               | unit tests / end-to-end smoke on the running stack                                           |
| `make check-jitter`                                                                         | render check: slowly moving overlays must not judder (after Remotion/Chromium upgrades)      |
| `make lint` / `make format`                                                                 | catalog check, ESLint, Prettier, type checks / auto-fix                                      |
| `make studio` / `make fixtures` / `make demo`                                               | template development (below)                                                                 |
| `make fake-on` / `make fake-off`                                                            | show / hide the fake dev-stub engine (hidden by default)                                     |
| `make render args="..."`                                                                    | render through the real queue and worker, without the API                                    |
| `make prod-build` / `make prod-up` / `make prod-seed` / `make prod-logs` / `make prod-down` | production images (below)                                                                    |

## Template development

```bash
make fixtures                       # prepare the before/after photo pair in fixtures/.studio
make studio                         # Remotion Studio with live reload: http://localhost:3801
make demo                           # render all reveal effects (9:16) into fixtures/renders
make demo args="--formats=9:16,16:9 --effects=blinds"
make demo args="--template=before-after-carousel --screens=/app/<dir of pairs> --formats=3:4 [--scale=2]"
make demo args="--frames=60,200"    # quick stills instead of full videos
make demo args="--set=params.finale=rereveal --set=style.grain=0.2"
make demo args="--frames=40-80 --png"          # lossless stills of a frame range
make demo args="--range=45-130 --crf=1"        # near-lossless video of a frame range
make check-jitter                   # fails if moving overlays snap to the pixel grid in renders
make reference file=references/<file>.mp4   # break down a reference video (frames, sheets, cuts, beats)
make reference-compare file=references/<slug>/<video>.mp4 render=<render>.mp4   # side by side + timing
make demo args="--template=before-after-card --photos=references/<slug>/compare-photos"
make demo args="--template=preset-reel --clip=/app/<video>.mp4 --screens=/app/<dir of screenshots>"
```

New templates can start from a reference video: `make reference` writes frames, contact sheets,
cuts, a motion curve, music onsets and a timeline to `references/<slug>/` (git- and
docker-ignored: third-party footage is for analysis only). The Claude Code command
`/template-from-reference <video> [notes]` (`.claude/commands/`) walks through breakdown,
contract, implementation and a side-by-side comparison.

The dev `worker-remotion` rebuilds its Remotion bundle when composition sources (the engine
package or `@vgen/shared`) change: debounced, only while it is not rendering (a running render
keeps its bundle; jobs that arrive during a rebuild wait for it). A failed build keeps the
previous bundle and logs the error. Production images use the bundle prebuilt at image build.

Drop your own photos into `fixtures/` as `before.<jpg|png|webp>` and `after.<jpg|png|webp>`;
otherwise `make fixtures` synthesizes a landscape pair.

## API

REST under `/api/v1`, OpenAPI at `/api/docs` (JSON: `/api/docs-json`). Every error has the shape
`{ "error": { "code": "VALIDATION_FAILED", "message": "...", "details": [{ "path": "props.fps", "message": "..." }] } }`.

| Endpoint                                                                                                                                                                                      | Purpose                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /engines`, `GET /templates[?engine=]`, `GET /templates/:id`                                                                                                                              | catalog; template detail includes the props JSON Schema, defaults, UI hints                                                                                                                            |
| `POST /media` (multipart `files`), `DELETE /media/:id`                                                                                                                                        | upload photos (JPEG/PNG/WebP) and audio (MP3/WAV/M4A/AAC); type is detected from content                                                                                                               |
| `POST /media/uploads` `{ fileName, size, mime }`, `PUT /media/uploads/:id/parts/:index` (raw body), `POST /media/uploads/:id/complete`, `GET /media/uploads/:id`, `DELETE /media/uploads/:id` | upload in parts (large files, videos, access through a proxy): status `receiving` → `processing` → `done` (with `asset`) or `failed` (with `error`)                                                    |
| `GET /media[?kind&sort&search&takenFrom&takenTo&orientation&groupId&page&pageSize]`, `GET /media/days[?kind&groupId]`                                                                         | the library (name search, date taken `YYYY-MM-DD` range: files without one left out, sort `taken`, `horizontal` / `vertical` / `square` by display size) and the days files were taken on, with counts |
| `GET /media/:id`, `GET /media/:id/file[?variant=preview\|thumb\|peaks&download=1]`                                                                                                            | metadata / file with HTTP Range (preview image, grid thumbnail, waveform peaks)                                                                                                                        |
| `GET/POST /music`, `PATCH/DELETE /music/:id`, `POST /music/:id/default`                                                                                                                       | music library (a track = an uploaded audio file)                                                                                                                                                       |
| `GET/POST /presets[?templateId=]`, `PATCH/DELETE /presets/:id`, `POST /presets/:id/default`                                                                                                   | style presets (style-scoped props only)                                                                                                                                                                |
| `GET/POST /products`, `GET/PATCH/DELETE /products/:id`                                                                                                                                        | what the owner sells (name, price, link, notes), picked in templates with a `productField`                                                                                                             |
| `POST /renders` `{ templateId, props, quality?, presetId? }`                                                                                                                                  | validate, store a props snapshot, enqueue; returns media/music warnings                                                                                                                                |
| `GET /renders[?status=&templateId=&engine=&page=&pageSize=]`, `GET /renders/:id`                                                                                                              | jobs with output/thumbnail links                                                                                                                                                                       |
| `POST /renders/:id/cancel`, `POST /renders/:id/duplicate`, `DELETE /renders/:id`                                                                                                              | cancel / re-render with the same props / delete (409 while active)                                                                                                                                     |
| `GET /renders/:id/events`, `GET /renders/events`                                                                                                                                              | Server-Sent Events: status + progress (snapshot first for a single render)                                                                                                                             |
| `POST /previews` `{ templateId, props, frame? }`, `GET /previews/:key`                                                                                                                        | a still frame rendered by the engine's worker (engines without a browser player)                                                                                                                       |

```bash
curl -F files=@fixtures/before.jpg -F files=@fixtures/after.jpg localhost:3800/api/v1/media
curl -H 'content-type: application/json' localhost:3800/api/v1/renders \
  -d '{"templateId":"before-after","props":{"media":{"before":"<id>","after":"<id>"}}}'
curl -N localhost:3800/api/v1/renders/<renderId>/events
```

## Tests

**`make check` runs everything**: lint (catalog check, ESLint, Prettier, type checks), unit
tests, `check-jitter` and the end-to-end smoke (it starts the stack if needed and waits until it is
healthy), and stops at the first failure. It is **required before and after upgrading any
dependency** and before every commit (see [Before a commit](#before-a-commit) and [Version pinning](#version-pinning-read-before-upgrading-dependencies)).

- `make test`: unit tests (Vitest): props schemas and sanitizing, timelines, registries, catalog
  isomorphism, queue consumer decisions, services of the API, schema-driven form builder, ffmpeg
  arguments of the fake engine, and a type test that a template breaking the contract does not compile.
- `make test-e2e`: on the running stack: generates a photo pair, uploads it, renders
  before/after with defaults and checks the MP4 with ffprobe (h264, yuv420p, 1080×1920, 13 s,
  AAC 48 kHz, faststart); with the fake engine enabled (`make fake-on`), also its template and a
  preview frame.
  Everything it creates is deleted. Against another stack: `E2E_API_URL=http://host:port`.
- `make check-jitter`: renders the slow drift of an overlay label as lossless stills and fails
  when its motion snaps to the pixel grid (limits and calibration in
  `packages/engines/remotion/src/testing/motion-metrics.ts`).

## Before a commit

Every change gets a deep review before it is committed, whoever makes it (the owner, another
developer, Claude), so that nothing has to be redone after the merge. Severities:

- **important**: a bug the change adds or makes worse, or a broken rule from `CLAUDE.md` /
  [frontend.md](frontend.md);
- **pre_existing**: a bug that was there before the change;
- **nit**: a minor issue (naming, a small gap, style).

1. **Review** the whole change: in Claude Code `/code-review high`; without it, read the full diff
   by hand for bugs, broken rules and missing tests, and sort what you find by the severities above.
2. **Fix**: every `important` finding is fixed (if one cannot be, ask the owner first and put the
   reason in the PR). A `nit` in the changed lines is fixed. Other nits and `pre_existing` findings
   go to [backlog.md](backlog.md) and get one line in the PR. A fix must not change other
   templates' behaviour (prove it as in `CLAUDE.md` "Checking that a template did not change").
3. **Review again, once**, the whole change with the fixes. If it finds a new `important`
   finding, fix it, note it in the PR and stop there (no third full review).
4. **Checks**: `make check` (lint, unit tests, check-jitter, e2e; it starts the stack itself) and,
   for admin changes, `make admin-check`. If a check makes you change logic, look over that
   change (formatting alone needs no review).
5. **Commit** on a `feature/<topic>` branch, never directly on `main` (the render laptop pulls
   `main` every 2 minutes). Push the branch (to your fork without write access) and open a PR
   against `main` that lists what the review found and how it was fixed.
6. **Test and merge**: the owner tests the branch before merging it. When Claude makes the change,
   it commits and pushes only after the person it works for has seen and tested it, unless that
   person says to skip that.

## Rendering without the UI

```bash
make render args="--media=before:fixtures/before.jpg --media=after:fixtures/after.jpg"
make render args="--media=before:fixtures/before.jpg --media=after:fixtures/after.jpg --quality=high \
  --music=fixtures/generated/test-track.mp3 --props='{\"format\":\"16:9\",\"music\":{\"startSec\":5}}'"
make render args="... --cancel-after=4"   # exercise cancellation
```

Output lands in the `media` volume under `renders/<jobId>/`. Quality presets (`social`, `high`)
live in `packages/worker-core/src/quality.ts`.

## Production images

`docker/prod.Dockerfile` builds every workspace package with `tsc`, bundles the Remotion
compositions once, and `pnpm deploy`s self-contained apps:

| Image                       | Contents                                                                    |
| --------------------------- | --------------------------------------------------------------------------- |
| `vgen/api:prod`             | compiled API, production dependencies, ffmpeg                               |
| `vgen/worker-remotion:prod` | compiled worker, prebuilt Remotion bundle, Chrome Headless Shell (baked in) |
| `vgen/admin:prod`           | static admin on nginx, which also proxies `/api` (SSE unbuffered)           |

```bash
make prod-build && make prod-up    # http://localhost:8080 (PROD_HOST_PORT), separate volumes
make prod-seed
```

The prod stack hides the `fake` engine (`DISABLED_ENGINES=fake`), logs JSON and runs as the
unprivileged `node` user. Deployment itself (registry, secrets, TLS) is out of scope.

Chrome Headless Shell is downloaded once, into the Remotion engine package: Remotion caches it
next to the nearest `package.json` of the working directory, so the engine pins that location
(`ensureRemotionBrowser`) for the worker, the demo script and Studio alike.

## Monorepo layout

```
apps/api               NestJS REST API, queue producer, media serving, previews
apps/admin             Vue 3 + shadcn-vue admin
apps/worker-<engine>   thin per-engine render worker (remotion, fake)
packages/shared        engine-agnostic contracts, base props schema, registries, DTO schemas
packages/db            TypeORM entities + migrations (shared by api and workers)
packages/storage       StorageService port + local implementation (S3 later)
packages/media         sharp / ffprobe / ffmpeg helpers (photos, delivery checks, waveform peaks)
packages/worker-core   engine-agnostic render pipeline: queue consumer, assets, post-processing
packages/catalog       the only place that lists the installed render engines
packages/engines/*     render engine adapters with their templates (remotion, fake)
tools/devtools         dev-only CLI (render without the API, e2e smoke)
docker/                dev and production Dockerfiles, nginx config
```

Workspace packages are consumed from their TypeScript sources in development through the
`@vgen/source` export condition (Node via `@swc-node/register`, Vite, Remotion's webpack, the IDE).
Production builds compile them with `tsc`.

## Package manager

pnpm only (`packageManager` is pinned; other package managers are refused by a `preinstall`
check). Use `pnpm`, `pnpm exec` and `pnpm dlx`.

## Version pinning (read before upgrading dependencies)

> **Required for every dependency upgrade:** run `make check` on the current versions first (so
> you know the baseline is green), upgrade, then run `make check` again. Do not merge an upgrade
> with a failing check.

All versions live in the `catalog:` section of `pnpm-workspace.yaml`, and every package uses
`"catalog:"` (or `workspace:*`). Two guards keep it that way, so tools that edit `package.json`
(e.g. the shadcn-vue CLI) cannot silently pin other versions:

- `.npmrc` sets `catalog-mode=strict`: `pnpm add <pkg>@<version>` fails when it differs from the catalog;
- `make lint` runs `scripts/check-catalog.mjs`: non-catalog specifiers, and more than one resolved
  version of zod / remotion / `@remotion/*` / react in `pnpm-lock.yaml`, fail the build. It also
  fails if pnpm rewrote `pnpm-workspace.yaml` and dropped the Remotion/zod note.

- **Remotion and zod must be upgraded together.** Every `remotion` / `@remotion/*` package must
  share one exact version, and each Remotion release requires one **exact** zod version
  (Remotion 4.0.535 → zod 4.5.4). Remotion Studio warns about any mismatch, and schema-driven
  features can break. After bumping Remotion, check the required zod version with
  `pnpm --filter @vgen/engine-remotion exec remotion versions` and update `zod` in the same change.
  Then run `make check`: besides everything else it includes `check-jitter`, because smooth
  overlay motion in renders relies on Chromium details (`core/placement.ts`).
- **TypeScript stays on 6.x** for now: `typescript-eslint` and `@nestjs/swagger` do not support
  TypeScript 7 yet.
- **Validation uses Nest 12 native Standard Schema support** (`@Body({ schema })` +
  `StandardSchemaValidationPipe`), so `nestjs-zod` is not used.
- **vee-validate 4.15 (stable) does not support Standard Schema**, only its own `TypedSchema`
  (Standard Schema arrives in v5, still in beta). The admin uses a small zod-4 → `TypedSchema`
  adapter; drop it once vee-validate 5 is stable.

## Remotion license

Remotion is not MIT-licensed. Its [license](https://www.remotion.dev/docs/license) (checked
October 2026, Remotion 4.x) allows free use for **individuals**, **for-profit organizations with
up to 3 employees**, non-profits, and evaluation before commercial use. Free-license users may
create videos commercially and modify Remotion, but may not sell or sublicense their derivative of
Remotion's code. Larger companies need a paid Company License. This project is a personal,
single-person project, so the free license applies. Remotion has announced license changes for
v5.0: re-check the terms before upgrading to it or before others use this service in a company.
