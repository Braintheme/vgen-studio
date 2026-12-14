# Architecture

## Components

```
            ┌──────────── admin (Vue) ─────────────┐
            │ schema-driven forms, engine players,  │
            │ Vue Query + SSE                       │
            └──────────────┬───────────────────────┘
                           │ REST /api/v1, SSE
┌──────────────────────────▼──────────────────────────┐
│ api (NestJS)   catalog · media · music · presets ·   │──── Postgres (TypeORM)
│                renders · previews · auth stub        │──── media volume (StorageService)
└───────┬───────────────────────────────▲─────────────┘
        │ BullMQ: render-<engine>        │ Redis pub/sub: progress, status, cancel
┌───────▼───────────────────────────────┴─────────────┐
│ worker-<engine> = worker-core + the engine adapter   │──── Postgres, media volume
└──────────────────────────────────────────────────────┘
```

| Package                | Role                                                                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared`      | contracts (`TemplateDefinition`, `RenderEngine`, `PlayerAdapter`), base props schema, registries, DTO and event schemas, props scope/sanitize helpers |
| `packages/catalog`     | composition root of engines: the only list of installed engine manifests and player loaders                                                           |
| `packages/engines/*`   | one package per engine: `./manifest` (isomorphic), `./server` (worker), optional `./player` (browser)                                                 |
| `packages/worker-core` | engine-agnostic worker: queue consumer, render pipeline, asset preparation, delivery post-processing, progress, cancel, previews                      |
| `packages/db`          | entities and migrations shared by the API and workers                                                                                                 |
| `packages/storage`     | `StorageService` port (+ local implementation) and storage key layout                                                                                 |
| `packages/media`       | sharp / ffprobe / ffmpeg helpers                                                                                                                      |

Boundaries are enforced by ESLint (`eslint.config.js`, `apps/admin/eslint.layers.js`): the core
cannot import `remotion`, `react` or engine packages except through the catalog; manifests cannot
import renderer code (the catalog test bundles it for the browser to prove it).

## Templates and props

A template is declared with `defineTemplate()` (see [adding-a-template.md](adding-a-template.md)).
Its props schema is the **base schema** (format, duration, fps, seed, media, texts, style, music,
image processing) extended with the template's text fields and `params`. One zod schema drives:

- validation in the API (`POST /renders`) and in the worker (stored snapshot);
- the JSON Schema served by `GET /templates/:id` and the admin's generated form
  (field metadata via `.meta({ title, widget, optionLabels, unit, step, scope })`);
- presets: every field is `scope: 'content'` (media, per-video texts) or `'style'` (default).
  A preset stores the style part; applying it = template defaults ← preset style ← current content;
- draft and preset sanitizing: stored values that no longer fit the current schema fall back to
  defaults (`sanitizeTemplateSettings`).

Renders keep a full props snapshot plus the template version, so a duplicate re-renders the same
video (the admin warns when the template version changed since).

Formats: 9:16 (1080×1920), 16:9 (1920×1080), 1:1 (1080×1080), 4:5 (1080×1350), 3:4
(1080×1440) and 4:3 (1440×1080). A template offers `DEFAULT_TEMPLATE_FORMATS` (all but 4:3) unless
it lists its own `formats`; its format field (schema enum, admin select) holds only those, so a
format added later never shows up in existing templates.

A template's `output` is `video` (one MP4, the default) or `stills` (one image per frame, e.g.
carousel slides; see "Render flow").

## Render flow

1. `POST /renders` → props validated, media checked (existence, kind; template `checkMedia`
   warnings), music checked (`NO_MUSIC` warning), `RenderJob` row created, BullMQ job
   `render` with the same id added to `render-<engine>`.
2. The engine's worker (`worker-core` pipeline):
   - marks the job `rendering` (conditional update — cancels and retries cannot race);
   - downloads originals from storage into a temp dir, normalizes photos (EXIF orientation,
     sRGB, size relative to the output frame, sharpen) and runs the template's `prepareAssets`;
   - serves the files on a loopback HTTP server (Chromium blocks `file://`);
   - calls `engine.render()` with resolved assets (`{ src, width, height }`) and encoding settings;
   - `ensureDeliverySpec`: ffprobe; remux for faststart or re-encode only when needed; a silent
     AAC track when there is no music;
   - extracts the poster frame (`template.posterFrame`), stores output + thumbnail as media
     assets, marks the job `done`.
     Image outputs (`output: 'stills'`) take another branch after asset preparation (photos are
     prepared for the format's size times the job's `scale`, 1 or 2): `engine.renderStills` writes
     one lossless PNG per frame, each is encoded once into the delivery JPEG (sRGB with an sRGB
     profile, quality 90, mozjpeg, 4:4:4, no EXIF / XMP / GPS) and stored as an output of its own
     (`render_job.slide_asset_ids`, in order); the thumbnail is a smaller copy of the first. No
     music, no sound cues. `GET /renders/:id/archive` streams a ZIP of the slides (stored, built on
     the fly; nothing extra on disk).
3. Progress is throttled (500 ms) into the DB and Redis pub/sub; each API instance relays events
   to SSE clients (`/renders/events`, `/renders/:id/events`). The admin falls back to polling
   while the stream is down.
4. Cancel: a queued job is removed from BullMQ; a running one gets a Redis message → the worker
   aborts the BullMQ job's `AbortSignal` → the engine stops. Failures never crash a worker:
   permanent errors fail at once, transient ones retry (`RENDER_ATTEMPTS`).
5. Saving outputs: the admin's renders table is grouped by calendar day of the browser's time
   zone (`GET /renders/days?tz=` counts every page per day). Renders are selected per row, page,
   day or "not downloaded" (`GET /renders/ready?tz=&day=`: done renders of a scope, at most 500)
   and saved into a folder the owner picks once (File System Access API, Chrome on `localhost`;
   plain downloads one by one elsewhere; image renders as their ZIP; existing files are never
   overwritten). Every saved file (and a download from the row menu) sets
   `render_job.downloaded_at` (`POST /renders/downloaded`), shown in the row and filterable
   (`downloaded=yes|no`).

## Previews

The admin previews through the engine's **player adapter** when it has one (Remotion: a React
island with `@remotion/player`, lazily loaded; the same composition code as the render, fed with
the ~1600 px preview copies of the photos). Engines without a browser player
(`capabilities.browserPreview: false`) get **poster frames**: `POST /previews` validates props,
hashes everything that affects the frame and either returns the cached JPEG or enqueues a
high-priority `preview` job on the engine's queue and waits for it (60 s timeout → 503
`WORKER_UNAVAILABLE`). The worker reuses the same asset preparation and calls `engine.renderStill`.

**Safe zones**: a switch under every preview (kept in the browser) draws where social apps'
buttons and captions cover the frame, for every format (`safeZoneInsets` in `@vgen/shared`, the
same numbers `computeLayout` gives compositions).

## Remotion engine internals

Templates are compositions of shared, data-driven blocks in `packages/engines/remotion/src/core`:
registries of reveal effects and seam transitions (a template picks allowed ids and a default;
each reveal declares its natural `durationSec` and `revealedAt`), primitives (`PhotoPlane` with a
virtual camera, `PhotoCard`, `VideoPlane`, `ScreenshotPanel`, `InstantCard`, `PaletteWheel`,
`ParticleBurst`, `Ripple`, labels, overlays), a photo `palette/` (read in the composition, so the preview and
the render agree),
animated backgrounds (`backgrounds/` registry), typography, sound cues, before/after `pairs/`
helpers, text layers and scene lists (`text-layers/`, `scene-list/`: per-scene text placed in
frame percentages, `*accent*` runs, plates, outline, shadow; crossfaded scenes of photos and clips),
`SeamedSection` (sections whose seams are centered on their boundaries, so cut-style
transitions lose no content) and a `SceneRenderer` that turns effect descriptions (plain data)
into DOM. Everything that moves is
placed with transforms only (`placement.ts`): headless Chrome snaps layout positions and glyphs to
whole pixels, and `make check-jitter` fails when that comes back.

In development the Remotion worker rebuilds its bundle when composition sources change
(debounced; never during a render). Production images ship a bundle prebuilt at image build and a
baked-in Chrome Headless Shell.

## Video media

Uploads with a real video stream (MP4/MOV, any codec ffmpeg reads) become `video` assets. The
original is stored as is; at upload the API also writes a poster (the `preview` variant, so
media cards work unchanged), a light H.264 **proxy** (short side ≤ 720 px, dense keyframes) for
the browser and a **filmstrip** (one row of evenly spaced frames) for trimming
(`MediaAssetDto.video`). Through `POST /media` this runs inside the upload request
(`MAX_UPLOAD_MB`, default 1 GB); the admin sends videos in parts, so it runs in the background.

### Uploads in parts

For files a proxy would not take in one request (Cloudflare: 100 MB a request, ~100 s for an
answer; see development.md "Access over the internet"). `MediaUploadsService`
(`apps/api/src/media/media-uploads.service.ts`):

- `POST /media/uploads` starts an upload: the API answers its id, `partSize` (`UPLOAD_PART_BYTES`,
  8 MB) and the number of parts.
- `PUT /media/uploads/:id/parts/:index` stores one part (`application/octet-stream`, exactly
  `partSize` bytes, the last part the rest). A part sent again replaces the old one; parts may
  come in any order.
- `POST /media/uploads/:id/complete` checks that every part is in, then assembles the file (each
  part is removed once copied, so the disk holds ~1× the file) and runs the normal ingest in the
  background, one upload at a time. Calling it again is safe.
- `GET /media/uploads/:id`: `processing` until `done` (with `asset`) or `failed` (with `error`).

State lives on disk next to the parts (`$TMPDIR/vgen-upload-parts/<id>/meta.json`), so a status
survives a reload. An upload left `processing` by an API restart is marked `failed` on start.
Cleanup (on start and every hour): uploads with no new part for 24 h, finished ones after 1 h.

The admin (`apps/admin/src/api/media-upload.ts`, behind `mediaApi.upload`): photos and audio up to
64 MB (`MAX_UPLOAD_BATCH_BYTES`) go in `POST /media` batches limited by count and total size; videos
and larger files go in parts, one part at a time; a part that fails on the way (no answer, 5xx, 429) is sent again up to 4 times (1, 2, 4, 8 s apart), a refused part is not. The progress bar
counts bytes and stays full while the server processes the file. `POST /media` stays for scripts.

A video slot points at a `videoRangeField` of the template (`videoSlot(..., { range })`): the
worker cuts exactly that fragment from the original (frame-accurate, the output fps, sized to
cover the frame twice over, H.264 + AAC) and hands the engine a `ResolvedVideo` with
`startSec: 0`. The admin preview plays the proxy instead, starting at the range start. Templates
place videos with `VideoPlane` (`videoFramingField()`: rotate by quarter turns, zoom, pan; punch-ins
by transforms). Rotation is drawn in the composition, so the preview matches the render and the
worker's cut stays as is; rotation metadata in the file is already applied by ffmpeg.

Templates may derive their length from content (`resolveMetadata`, e.g. clip + screenshots +
card) and hide `durationSec`; the admin then sizes the music fragment by the derived length.

## Media library

The admin's **Media** page lists uploaded photos and videos (`GET /media`: type filter, sort,
pages, total size; each item with how many renders and projects use it, found in the renders'
props snapshots and the projects' media). Files can be deleted in bulk (`POST /media/bulk-delete`) or with "unused older than
N days" (`POST /media/cleanup`, counted first with `dryRun`). Drafts live in the browser, so the
admin sends the files its drafts hold as `keepIds`: they are never cleaned up, and neither are
files a project uses. Deleting a file a
render uses keeps that render's video; only re-rendering it fails. Media slots can also pick
already uploaded files (the media dialog: a click on a slot opens the library) instead of uploading them again. No automatic cleanup.

Every photo and video gets two images at upload: the **preview** (`?variant=preview`, ~1600 px
WebP, EXIF orientation applied; the live preview and slot cards use it) and, made from it, a
**thumbnail** (`?variant=thumb`, `thumbUrl`: 400 px on the short side, ~20 KB) for everything shown
many at a time: library grids, the media dialog, gallery slots, groups, project rows. Files uploaded
before thumbnails existed get them with `make media-thumbnails` (idempotent); until then the admin
falls back to the preview.

**Date taken**: photos and videos store when they were taken (`captured_at`, and `captured_on`,
the local day of the shoot, indexed), read at upload by `@vgen/media` (`capture.ts`, no extra
dependency: a small EXIF reader over sharp's `metadata().exif`, and ffprobe's container tags).
Photos: `DateTimeOriginal` (or `DateTimeDigitized`) with `OffsetTimeOriginal`; never `DateTime`
(the export time). Videos: `com.apple.quicktime.creationdate` (local time with its zone), else
`creation_time` (UTC, so the UTC day: an exported clip gets its export day; a clip without a zone
shot after midnight local time east of UTC lands on the day before). The `taken` sort orders by
the local day, then by `captured_at`. Files without a date (screenshots,
most stock files) keep `null`: a date range leaves them out, the `taken` sort puts them last.
Files uploaded earlier: `make media-capture-dates` (copies each original to a temp folder, reads
its metadata, marks it `meta.captureChecked`; idempotent). `GET /media/days` gives the days with
counts (per kind and group) for the admin's calendar.

**Media groups** (`media_group` + `media_group_item`, `/media-groups`): named sets of library files
the owner makes on the Media page (upload, select, "Create group"; an open group has "Upload to
group"; rename, add, remove, delete — deleting a group keeps its files, deleting a file drops it
from its groups). Files are listed in natural name order. The media dialog of every slot lists the
groups holding files of the slot's kind: a click opens a group (its files only, in the group's
order, all on one page: a group holds at most 100) to pick single files; a list slot (e.g.
`preset-reel`'s settings screenshots) also has "add all" next to each group. Files in a group count as used (kept by
"Clean up unused"); the library can be filtered by group (`GET /media?groupId=`).

**Stock media** (`/stock/:provider/search`, `/stock/:provider/videos/:id/preview`,
`/stock/:provider/import`; providers: `pixabay`): free stock photos and videos in the media dialog
(a tab per service) and on the Media page. Each service is a `StockSource` (`apps/api/src/stock/`:
search, the file of an import, a light video rendition) exported by its own module and listed in
`StockModule` (`STOCK_SOURCES`); `StockService` does the rest:

- search: files already in the library (imported whole) are marked (`assetId`);
- video previews: downloaded once into `os.tmpdir()/vgen-stock-previews` (requests share one
  download, kept a day) and served with `Range`, so the admin can seek (hover scrubbing, the
  fragment picker); stock CDNs do not answer range requests reliably;
- import: the whole file (once per item: a repeat returns the same file; Pixabay photos come at its
  largest size open to API keys, ~1280 px) or a part of a video (`fragment {startSec, endSec}`,
  at least 1 s): the rendition is downloaded whole, `trimVideo` (`@vgen/media`, H.264 CRF 18, AAC)
  keeps the part, and only the part is stored (a new file each time, named `…-0m03s-0m08s.mp4`;
  `meta.source.fragment` records it).

Search responses are cached in Redis for 24 h. The Pixabay key is set on the **Settings** page
(`/settings/pixabay`: checked with Pixabay before it is saved; only its last characters are ever
sent back). A new service (Unsplash) needs a `StockSource` module, its settings, an entry in
`STOCK_PROVIDERS` (`@vgen/shared`) and in the admin's `lib/stock.ts`.

## App settings

Global settings (today: the Pixabay key) are `app_setting` rows, one JSON value per group
(`SettingsStore`), read through Redis (every Pixabay request reads the key from Redis, not
Postgres) and validated with the group's zod schema on read. Writes go to Postgres and drop the
cached copy. Redis is required, like for the queues.

## Projects

A **project** is one future video kept on the server (`project` table): a template, its settings
(the editor's raw form values: everything but media), its media (slot key → asset id(s) or null),
quality, scale and the preset it started from. The quick flow (Templates → editor → Generate)
does not use projects: it keeps the template's browser draft. "Save as project" there creates a
project from what is on screen (`useSaveAsProject`) and opens it; the browser draft stays.

- **Editor.** `/projects/:id` is the same editor as `/compose/:templateId`
  (`features/compose/views/ComposeWorkspace.vue`); only its draft source differs
  (`useProjectDraft` instead of the browser's `useComposeDraft`, one `ComposeDraftState`
  interface). Changes are batched (`PROJECT_SAVE_DEBOUNCE_MS`) and saved with
  `PATCH /projects/:id`; leaving the page writes what is pending. A project opened after its
  template changed is sanitized like a draft and saved back. Generate writes pending changes
  first, queues a render with `projectId`, and stays on the page.
- **Status.** Each project carries its newest render (`render_job.project_id`, SET NULL when the
  project is deleted: renders stay). `updated_at` moves on content changes only (not on rename):
  "edited since render" = `updated_at` later than the last render's start.
- **Download.** A row whose last render is done has a "Download" button (`useProjectDownload`): the
  video, or the ZIP of an image render; it marks the render as downloaded, and says so when the
  project was edited after that render.
- **Bulk.** `POST /projects/render { ids }` builds every render exactly as the editor does
  (`props = { ...settings, media }`) and reports the projects that could not start
  (`Missing media: …`, invalid settings) without stopping the others. `GET /projects/days?tz=` and
  `GET /projects/selectable?tz=&day=` back the day headers and "select the day", like renders.

### API for scripts (Claude)

A script prepares projects; the owner reviews them in the editor and renders. All under
`/api/v1`; errors come as `{ error: { code, message, details: [{ path, message }] } }`.

1. **Template**: `GET /templates` (ids, names), `GET /templates/:id` → `mediaSlots` (key, kind,
   required, `multiple`), `propsSchema` (JSON Schema with titles and `scope`), `defaults`, `ui`.
   Text fields are objects: `{ "enabled": true, "value": "…" }`. A clip's fragment is a
   `videoRangeField`: `{ "startSec": 4.2, "endSec": 16.2 }` (e.g. `params.clip` of `preset-reel`;
   its length limits are in the schema). In a list of scenes (`params.scenes` of `marketing-reel`)
   each video scene has its own `clip`; its `durationSec` follows the fragment (set by the API).
2. **Look**: `GET /presets?templateId=` (style presets; `isDefault` marks the template's default).
3. **Music**: `GET /music` (the library); a template's music is `music: { trackId, startSec, … }`
   (`trackId: null` = the library's default track). **Media groups**: `GET /media-groups` (name +
   files in order), e.g. a preset's settings screenshots for a list slot.
   **Products**: `GET /products` (what the owner sells, with notes for the texts); the video keeps
   its product's id in `params.product` (`marketing-reel`, `marketing-slides`).
4. **Media**: `POST /media` (multipart, field `files`, up to 10 per request; JPEG / PNG / WebP photos,
   videos) → assets with `id`, `originalName`, `kind`. Uploads get previews, a proxy and a
   filmstrip in the background; files already uploaded are listed by `GET /media`.
5. **Project**: `POST /projects` with `templateId` (its default preset applies; `presetId: null` = none) or `presetId`,
   an optional `name`, `settings` (deep-merged over the template defaults and the preset's
   style: titles, music, clip range…) and `media` (`{ "clip": "<id>", "before": "<id>", … }`).
   Settings and media are checked strictly: unknown slots, missing files, a video in a photo
   slot or a too long text answer 400 with the field's path. Later changes: `PATCH /projects/:id`
   (settings are replaced whole: send the full object); a copy: `POST /projects/:id/duplicate`
   (`{ "name"? }`, content only, not rendered).

Example:

```json
POST /api/v1/projects
{
  "presetId": "<preset-reel preset>",
  "name": "Tatras — POV raws",
  "settings": {
    "texts": {
      "titleLead": { "value": "POV:" },
      "titleHero": { "value": "they asked" },
      "titleTail": { "value": "for the *RAWs*" }
    },
    "params": { "clip": { "startSec": 12.4, "endSec": 24.4 } },
    "music": { "trackId": "<track id>", "startSec": 30 }
  },
  "media": { "clip": "<video id>", "before": "<photo id>", "after": "<photo id>" }
}
```

`*word*` marks the accent of the three-line title; the free-text Instagram look is
`params.titleStyle: "instagram"` with `texts.titleText` (line breaks as `\n`). The owner then opens
Projects, adjusts what is off and renders (one, a day, or all not rendered). The whole routine
for a shoot folder is the `assemble-videos` skill (`.claude/skills/assemble-videos/SKILL.md`).

## Sound cues

`soundEffectField()` is a cue (`{ enabled, trackId, volume }`): `trackId: null` plays the engine's
built-in sound (synthesized, license-free: `pnpm --filter @vgen/devtools sfx`), otherwise a track
from the music library. A template lists the chosen tracks with `soundTracks(props)`; the worker
and the admin preview resolve them into `ResolvedAssets.sounds`.

## Music

Uploaded audio gets waveform peaks (ffmpeg, stored next to the file) so the admin draws the
waveform without decoding the file. `music.trackId = null` means "the library default track";
a deleted track is a 400 for new renders, and drafts/presets that reference it fall back to the
default with a notice. The fragment starts at `music.startSec`; tracks shorter than the video loop.

## Development tooling

- `make fake-on` / `make fake-off`: the fake stub engine (`worker-fake` + `test-card`) is hidden by
  default (`DISABLED_ENGINES=fake`); e2e covers it only when enabled.
- Reference videos (`references/<n>/`, git- and docker-ignored): `make reference` (frames, contact
  sheets, cuts, motion curve, onsets) and `make reference-compare` (side by side + timing) back the
  `/template-from-reference` Claude Code command.
- `make check` runs lint, unit tests, `check-jitter` and the e2e smoke; it is required before and
  after dependency upgrades.

## Configuration and operations

- Env is validated with zod at startup (`apps/api/src/config/env.schema.ts`,
  `packages/worker-core/src/config.ts`); `.env.example` documents every variable.
- Health checks: API `GET /api/v1/health` (DB, Redis), workers `GET :3100/health` (DB, Redis,
  queue). Logs go to stdout (JSON in production).
- 8 GB of Docker memory is enough with `WORKER_CONCURRENCY=1`, `REMOTION_CONCURRENCY<=4`,
  `shm_size: 2gb`.
- Slow machines: `RENDER_X264_PRESET` (`medium` / `fast`) lowers the x264 speed preset of the
  `social` quality (default `slow`). On a 4-core 2014 i7, two jobs at once
  (`WORKER_CONCURRENCY=2`, `REMOTION_CONCURRENCY=4`, `REMOTION_SHM_SIZE=4gb`) finished a batch
  ~20 % sooner than one; four at once were no faster (CPU-bound).

## Ready for later (not implemented)

- **Users and permissions**: every request runs in a request context (`nestjs-cls`) with the
  current user from a global `AuthGuard`, which currently returns the system user. Real
  authentication replaces the guard; entities can gain `ownerId` / `workspaceId` by migration.
- **Scaling**: the API is stateless (events go through Redis); workers scale by replicas and
  independently per engine.
- **Storage**: everything goes through `StorageService` + storage keys; an S3/MinIO
  implementation replaces `LocalStorageService`.
