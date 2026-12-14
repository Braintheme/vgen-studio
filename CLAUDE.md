# vgen — notes for Claude

Local, single-user service that renders short social videos from motion templates (NestJS API,
BullMQ workers per render engine, Vue 3 + shadcn-vue admin, Remotion as the first engine).
Start with [README.md](README.md) (overview) and [docs/development.md](docs/development.md)
(commands, API, tests, version rules); details in [docs/](docs/).

## Working rules (agreed with the owner)

- **Language**: reply in Russian; code, comments, docs and UI copy in English.
- **Reply style**: like aircraft maintenance documentation (Simplified Technical English,
  ASD-STE100, applied to Russian replies): no filler, no preamble, no repetition. Short sentences,
  one fact or one instruction per sentence, active voice, imperative for actions. Same word for the
  same thing. Lists and tables over prose. Give results, numbers, file paths; state what failed and
  what was not done.
- **Git**: do not run git commands (not even read-only) unless the person you work for explicitly
  asks for a git action in the current conversation. A request for a code review of a change
  (`/code-review`), a commit or a push is such a request. No git-dependent scripts or tooling,
  except `scripts/auto-update.sh` (agreed: the render laptop pulls `main` by itself).
- **Review before every commit** (everyone: the owner, other developers, their Claude): follow
  [docs/development.md "Before a commit"](docs/development.md#before-a-commit) (deep review, fixes,
  one more review, `make check`, a PR that lists the findings). Never create commits directly on
  `main`: changes reach `main` only by merging a reviewed PR. Claude commits and pushes only
  after the person it works for has seen and tested the change, unless that person says to skip
  it; the owner tests every branch before merging it.
- **pnpm only**: never npm/npx in docs, scripts, Makefile or Dockerfiles; use `pnpm`,
  `pnpm exec`, `pnpm dlx`. Versions come from the `catalog:` in `pnpm-workspace.yaml`
  (`catalog-mode=strict`). **Remotion and zod are upgraded together.**
- **Run things in Docker** through `make` (dependencies live in containers). Docker must stay
  workable with 8 GB of memory.
- **Plan first** for new work; stop and ask only on decisions that are missing from, or
  contradict, the agreed plan, and list such questions in the report.
- **Before and after any dependency upgrade, and before every commit: `make check`** (lint, unit
  tests, check-jitter, e2e).
- **Templates from references**: every new reference video becomes a **new, separate template**
  (`/template-from-reference`). Existing templates are kept and improved, never cloned into
  variants. Shared building blocks go to `packages/engines/remotion/src/core`.
- **Do not change other templates' behaviour.** When core changes, prove old templates are
  untouched (see "Checking that a template did not change"). A new registry entry is opt-in for
  existing templates (pin their `allowed` lists).
- **Fonts**: only the installed ones (`packages/shared/src/fonts.ts`); a close match is fine.
- **Photos**: JPEG/PNG/WebP only (no HEIC). Content/style split: per-video texts and media are
  `content` (so is the video's product, `productField()`: it belongs to one video, not a look); everything else (incl. before/after labels, music and the reusable clip titles of
  `preset-reel` / `preset-flip`) is `style` and goes into presets.
- **Admin code**: strict layers, thin views, typed composables, presentational components;
  rules in [docs/frontend.md](docs/frontend.md) and `apps/admin/eslint.layers.js`.
- The owner uses the app locally for the long run; deployment is out of scope. Remotion's free
  license applies (personal project).

## Current state

| Template                       | Engine   | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `before-after` v1.2.0          | remotion | 13 s cinematic reveal; reveal effects pinned to the original four                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `before-after-card` v1.3.0     | remotion | from `references/1`: full bleed → 3D card → reveal inside (any shared reveal, default split-slider) → full bleed → soft before/after flash; optional first-photo push                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `preset-reel` v1.15.1          | remotion | from `references/2` (+ `references/7`): video clip fragment + title (its text is kept in presets; `reel` look by default, or `preset-flip`'s six incl. `instagram`; colours follow Style unless "own colours" is on; `titleSize` S/M/L stays, older presets hold it; optional PNG instead of the main line, or under the text in the `instagram` look with a set gap, `imageAssetField`, one width slider) → punch zoom → settings screenshots on an animated background or a heavily blurred photo (a switch drops the section, kept in presets; the slot stays, `requiredWhen`; screenshot size, optional "Follow for more" line) → punch zoom → before/after on an instant card (card size, border and corner radius in one compact row, border and radius down to none; the caption strip shrinks with the lines shown; Photos: one pair, pairs from a list with a reveal inside each pair and a cut between pairs, or single photos from a list (one or more) with a chosen transition; every change can be a cut, times go down to 0.1 s, transition speed, zoom on each photo 0–20 %; `photos` slot with `groupWhen`; optional CTA under the card: a "WANT THIS LOOK?" plate (one or more lines) + preset-flip's two-tone CTA, `core/cta`), or (finale option) palette-grade's process full screen; sounds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `palette-grade` v1.4.0         | remotion | from `references/3`: one shot; the after photo's palette as a pie → B&W → pie collapses into a dot → particle burst → grade tones → colour + BEFORE→AFTER swap; own default track (seed). Options: holds/speed/label timing, particles (count, size, spread, trail, shape, drift, variation), label (5 swap effects, style, position, size), colour spreading from the dots, ripples; defaults = the reference look                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `preset-flip` v1.8.0           | remotion | from `references/4`: clip + POV title (its text is kept in presets; 6 styles incl. `instagram`, Courgette accent; position, line gaps, last-line weight, shadow) → shutter + punch zoom into the photo → before → up to 10 preset looks with `PRESET #n` (Anton, Impact-like; shared reveals, default `crossfade`; camera push / handheld / drift; palette dots or burst) → League Gothic CTA, two stacked layers with a masked diagonal cut, on the last look; music only under the clip, crossfading into a library track over the photos (or a built-in tick per change); optional sound centred on each photo change; optional swoosh                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `before-after-carousel` v2.1.0 | remotion | **images** (`output: 'stills'`), not a video: one slide per before/after pair (one `photos` list grouped in pairs, sorted by file name on upload, ⇄ swaps a pair); the frame cut in two halves one above the other or side by side (icon switch; the palette then runs down the vertical seam), edited photo first (swap option), bold `YES` / `BUT` labels with a thin caption under each (`Edited with my preset` / `Raw photo`) at the top / centre / bottom of each half (typography of labels and captions in compact popover rows, a colour each, optional auto contrast: the photo under each label is measured on a canvas, `core/contrast.ts` + `useRegionLuminance`; font, weight, size, letter spacing, line height, offset, shadow), the edit's palette dots on the seam; an optional border around the slide (over the photos); fill with a crop held top-or-left / centre / bottom-or-right or the whole photo on a blurred background; shared photo adjustments for all befores / afters (`useAdjustedPhoto` with `maxSide: Infinity`: adjusted at the prepared size); photos are resized to their drawn size in `prepareAssets` and sharpened once; JPEG at 1× / 2×, ZIP download                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `photo-pair-cross` v1.0.0      | remotion | from `references/5` (stills): **images** from pairs of two different photos (`photos` grouped by 2, `First` / `Second`): the frame cut in halves (side by side or one above the other), each half shows one photo covering the whole frame, two centred cards on top show them the other way round (cards meet on the seam); or one photo full frame with the other as one card; swap switch, card size / proportions / gap; a frame (popover: off / first slide / all slides, colour, width, default white 10 px, off). Geometry from `core/slides/geometry.ts`; `prepareAssets` adds card-sized copies as `cards`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `photo-nest-zoomable` v2.5.0   | remotion | from `references/6` (+ `ref-b`, `ref-c`, `ref-d`): a chain of photos (`photos`, 2–20, length follows the count) nested inside each other (each one a small copy of the frame in a spot of the next), and one camera pulling back through them, or diving in (Direction: zooming in reverses the nest order and runs the path backwards) (Droste zoom around each spot's fixed point: nothing moves on its own; an overshooting curve shows the next photo out). Slow-motion ending (`ref-d`: the last or one-before-last zoom stretched, its curve drawn towards an even glide; `slowLink`). Focus pull (`focus.ts`): the arriving photo goes soft and comes into focus over the first 60 % of a zoom (a CSS blur on that photo's layer, divided by its scale). the camera's place in the chain is one number summed over the zooms, so zooms can overlap ("Keep moving": no stop on each photo, like flicking on a phone); stop-motion poses on one grid through the whole video (10 poses/s, optional blend) or smooth; "Uneven rhythm" (seeded: zoom lengths, pauses, step lengths 2–4 frames and step sizes vary, total length kept); hand feel (`handheld.ts`: seeded noise drift, a turn of up to 2.5°, speed waver, per-pose misplacement in stop-motion; fades to zero with zero speed wherever a photo fills the frame, so seams stay exact; a view past a photo's edge shows the photo around it); photos prepared at up to 6144 px (`MediaSlot.resolution`: 25 MP originals stay sharp at the ~7× start of each zoom; ~4× render time, ~3.3 GB peak); zoom / pause / first / last timings; speed curve (`core/easing` presets in a popover row); spots: calmest area (`core/regions`), the reference's pattern, or random (Variant); size, smaller each time, shadow. Every setting has a `hint`. The only template with the 4:3 format |
| `marketing-reel` v1.1.0        | remotion | ported from marketing-studio: 1–10 scenes (photos and clips in one list, slot `scenes` with `params.scenes`: per scene its text, duration for a photo, fragment for a clip) crossfading 0.35 s, a slow push on photos, text fading in at 0.12 s; text layers per scene (main text with `*accent*`, extra blocks, CTA on the last scene, brand tag on every scene; plates, outline, shadow, darkening; six ready-made looks); vignette, grain, music                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `marketing-slides` v1.1.0      | remotion | **images** (`output: 'stills'`): the same scenes and text as `marketing-reel`, one slide per item (a clip gives its fragment's first frame), 4:5 by default, ZIP download                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `test-card`                    | fake     | dev stub proving engines plug in; hidden by default (`make fake-on` / `make fake-off`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Shared Remotion building blocks (`packages/engines/remotion/src/core`):

- `reveals/` registry: `diagonal-wipe`, `circle-reveal`, `blinds`, `split-slider`, `slide-over`,
  `line-wipe`, `crossfade`, `cut` (none), `split-sweep` (the split slider in one pass). `SLIDING_REVEALS` (both split sliders, `slide-over`) follow `direction` (`slideDirectionField()`). Each effect declares `durationSec` (natural length) and `revealedAt` (when "after"
  dominates, used to sync labels);
- `transitions/` registry (seams between scenes, incl. `punch-zoom`) and `SeamedSection`
  (sections with seams centered on their boundaries; optional `origin` to zoom into a point);
- `backgrounds/` registry: `light-streaks`, `aurora`, `soft-gradient`, `bokeh`, `solid`;
- `primitives/`: `PhotoPlane` (+ camera), `PhotoCard` (full bleed ↔ 3D card), `VideoPlane`
  (framing + focus zoom), `ScreenshotPanel`, `InstantCard`, `Label`, `TagLabel`, `BlurredBackdrop` (`BakedBackdrop`: the same look, blurred once per photo; for backdrops held over many frames),
  `PaletteWheel`, `ParticleBurst` (shapes via `@remotion/shapes`, drift via `@remotion/noise`),
  `Ripple` (`@remotion/paths` `evolvePath`), overlays;
- `palette/`: photo palette (`usePhotoPalette`: canvas + `delayRender` in the composition, so the
  preview matches the render; pure `extractPalette`: distinct main colours, an accent found by hue
  among colourful pixels (a small vivid subject wins), an optional tint; `paletteWedges`;
  `paletteSwatches` for a row of distinct colours).
  Tune it on Chrome's canvas pixels, not sharp's: the downscales differ enough to flip the accent;
  `particles/burst.ts`;
- `typography/`: `WordReveal`, `TypeOn`, `WordSwap` (glitch,
  decode, flip board, typewriter, fade), `SlicedText` (a word over a copy of itself in another colour, cut on a slant by a mask);
  `typographyField()` (font, weight, size, spacing + template extras as one `popover` field);
  `@remotion/layout-utils` `measureText` to fit labels
  (`useFonts()` returns whether the fonts are in: measure only then);
- `audio/`: `MusicLayer` (optional `end`: stop early with a fade), `SoundCue` (optional `maxSec`,
  `fadeInFrames`) + built-in `sfx/`
  (shutter, swoosh, tick; `pnpm --filter @vgen/devtools sfx`);
- `pairs/`: before/after alignment and media checks; `alignSetTo` / `checkPhotoSetMedia` for one
  shot in several edits (a before photo + a list);
- `palette-grade/`: the palette grade process as a scene (`PaletteGradeScene`, `gradeTimeline`,
  `paletteGradeFields()` / `paletteGradeGroups()`, `GradeLabel`), used by `palette-grade` and
  `preset-reel`'s palette finale;
- `photo-adjust/`: before/after photo adjustments every before/after template shares
  (`photoAdjustmentsField()` as `params.adjust`, a "Photo adjustments" group shown as two columns;
  looks + exposure, contrast, highlights, shadows, clarity, temperature, tint, saturation,
  vibrance; `beforeAdjustmentsField()` when only the before photo is adjustable).
  `useAdjustedPhoto(src, value, { maxSide? })` processes the photo on a canvas in the composition
  (preview = render); neutral values return `src` untouched, so existing renders stay identical;
- `video-grade/`: colour grading of a template's clip (`videoGradeField()` as `params.clipGrade`, a
  "Clip color grading" group: look, basics like the photos minus clarity, Final Cut-like colour
  wheels for shadows / midtones / highlights, a sharpen slider: `useSharpenEffect`, a canvas effect on the clip's own frames; the group
  has a "Reset" button, `UiFieldGroup.resettable`). An SVG filter on `VideoPlane` (`grade` prop):
  preview = render, neutral = no filter; costs render time only when used;
- `styled-title/`: the three-line title over a clip (`StyledTitle`, `*accent*` runs; looks `classic`, `plate`, `sticker`, `stack`, `editorial`, and `reel` for `preset-reel`; `titleLayoutFields()`, `titleFonts()`), used by `preset-flip` and `preset-reel`. The `instagram` look is free text (`InstagramTitle`: `texts.titleText` textarea, `params.titleIg*` font / weight / alignment / colour / background off-solid-see-through / outline; the lines' backgrounds merge into one rounded shape, `plate.ts`); `titleGroups()` gives the form a separate group shown only for it. Placement / entrance / exit helpers: `title-block.ts`. Its settings are flat params grouped by `ui.groups[].popovers` (compact rows over existing fields: stored values stay where they are);
- `video-framing/`: how a template's clip sits in the frame (`videoFramingField()` as
  `params.framing`, a compact popover row: rotate by quarter turns for a clip filmed sideways,
  straighten ±45° (`tilt`: the clip grows just enough to keep the frame filled, the pan never
  uncovers a corner), scale (stored as `zoom`), pan). Drawn by `VideoPlane` (`framing` prop): preview = render, 0° = the old pixels. Media cards
  and the trimmer's filmstrip show the file as uploaded, not rotated;
- `slides/geometry.ts`: pure geometry of image templates (`slideCells`, `placePhoto`, `unitOf`), used by
  `before-after-carousel` and `photo-pair-cross`;
- `regions/`: how busy each part of a photo is (`detailGrid`, `regionDetail`, `coverCrop`; `useDetailGrids` measures photos on a canvas in the composition, like the palette), to put things in calm areas;
- `text-layers/`: text placed on the frame (`TextLayers`, `markup.ts`): layers in frame percentages with an anchor, `*accent*` runs (colour / marker / underline), plates (per line, box, pill), outline, shadow, scene darkening; the document, looks and pure editing operations live in `@vgen/shared` (`text-layers/`), shared with the admin's on-frame editor. Fonts: `ALL_FONTS` = the base fonts + `EXTRA_FONTS` (opt-in: only templates offering them use them; Poppins, DM Sans, Anton and Caveat have no Cyrillic, the inspector warns);
- `scene-list/`: a list of photos and clips with per-item text (`scenesSlot`, `scenesField` / `slidesField`, `sceneTimeline` with crossfades, `SceneFrame`, `sceneLayersOf`), used by `marketing-reel` and `marketing-slides`;
- `easing/presets.ts`: named cubic-bezier curves (sine, pinch: a phone pinch with momentum, glide, linger: still for a third of the time, then away, smooth, snap, speed up, wind-up, overshoot, linear); `easingField()` / `easingOf()`; the form draws each option's curve (`optionIcons` `curve:x1,y1,x2,y2`, admin `CurveIcon`);
- `cta/`: preset-flip's two-tone League Gothic CTA (`CtaTitle`, optional `top`, `ctaBlockHeight`; `ctaStyleFields()`), used by `preset-flip` and `preset-reel`;
- `edit-target/`: `EditTarget` marks a part of the frame with its settings group (`display: contents`, renders unchanged) for the admin's jump to settings;
- `placement.ts`: `placeAt()` for anything that moves (see gotchas);
- `scene/` data-driven `SceneRenderer`, `layout.ts` (formats + safe zones), `motion.ts`
  (easing, `cubicBezier`, keyframes, `steppedProgress` for stop-motion poses).

Formats: 9:16, 16:9, 1:1, 4:5 and 3:4 (1080×1440, added for carousels; every template offers it),
plus 4:3 (1440×1080) as an opt-in: `DEFAULT_TEMPLATE_FORMATS` is what a template gets without its own
`formats`, and each template's format field lists only its formats (`photo-nest-zoomable` adds 4:3).

Image outputs: a template with `output: 'stills'` renders one image per frame (`renderStills`,
PNG → one delivery JPEG each: sRGB, q90, no EXIF), stored as `render_job.slide_asset_ids`, zipped
on the fly by `GET /renders/:id/archive`; the job's `scale` (1 / 2) multiplies the frame. The
admin hides timing and music for them and pages slides in the preview.

Projects: one future video each, kept on the server (`project` table, `/projects` API), created
from a template (+ its default preset) or a preset, by the owner ("New project") or by a script
(Claude: see docs/architecture.md "API for scripts"). `/projects/:id` is the same editor as the
quick flow with the project as its draft source (autosave); the Projects page groups them by day
and renders / deletes in bulk; renders link back (`render_job.project_id`). The quick flow
(Templates → editor) keeps its browser draft; its "Save as project" button (next to "Save as
preset") turns the current edit into a project and opens it.

Assembling videos from a shoot folder ("смонтируй видео из папки"): the `assemble-videos` skill
(`.claude/skills/assemble-videos/`: scan, sheets, tilt, upload helpers and the owner's rules for
matching, fragments, horizon and titles). It creates projects; the owner reviews and renders.

Media dialog (compose / project editor): clicking a photo / video slot opens it, WordPress-like:
tabs "Media library" (default) and "Upload files" (uploads land in the library, selected);
stock tabs ("Pixabay"); filters by type (the slot's kind by default; "All types" shows the other kind greyed out), date taken (a calendar, `TakenDateFilter.vue`: days with files dotted, a click picks a day, a second one a range; files without a date are left out), orientation (display size) and name; Shift-click selects a range (also on the Media page, `lib/range-select.ts`); numbered pages, and "Load more",
after which the list grows on scroll ("Jump to latest" goes back to page 1; the Media page pages
the same way, `MediaPaging.vue`). Dropping files on a slot still uploads at once. A list slot's
item has a "Replace" button (hover, top centre): the dialog picks one file for that place
(`openForReplace`); the item keeps its position and its item settings (`reorderItemSettings`). The corner button of a library tile ("Open file", here and on the
Media page) opens the file large (`MediaPreviewDialog`, `useMediaPreview`): the photo or the video
(`VideoTrimPlayer`, shared with the stock preview), previous / next over the files on screen,
"Select" (a one-file slot: "Add to slot"). In a video slot with a range, "Part" picks the fragment
with the slot's limits; it goes into the slot's range field when the file is added (no new file:
`useComposeVideoRanges.prefill`, `startRange`).

Date taken: `media_asset.captured_at` / `captured_on` (the local day of the shoot), read on upload
(`packages/media/src/capture.ts`: photos EXIF `DateTimeOriginal` + `OffsetTimeOriginal`, videos
`com.apple.quicktime.creationdate`, else `creation_time`: an exported clip gets its export day);
older files: `make media-capture-dates` (once per machine). The Media page and the media dialog
filter by it (`takenFrom` / `takenTo`, `GET /media/days` for the calendar) and sort by it
(`taken`). The Media page keeps its view, sort, group, date range and page in the URL
(`lib/media-library-url.ts`, `useMediaLibraryUrl`).

Media groups: named sets of library files (Media page: upload, select, "Create group"; "Upload to
group" in an open group). The media dialog of every slot shows the groups with files of its kind:
a click opens a group to pick single files (e.g. one clip from a set of recurring videos); a list
slot also has "add all" per group (e.g. a preset's settings screenshots); the skill takes the
groups the owner names (`GET /media-groups`).

Access over the internet (Cloudflare Tunnel + Access login, service `tunnel`, on through `.env`
`COMPOSE_PROFILES=tunnel`; docs/development.md): the proxy takes 100 MB a request and ~100 s for an
answer, so the admin sends videos and files over 64 MB in 8 MB parts (`/media/uploads`, processed in
the background; `apps/admin/src/api/media-upload.ts`); `POST /media` stays for small files and scripts.

Renders page: grouped by day, bulk save into a folder picked once (File System Access API on
`localhost`, plain downloads elsewhere), a "downloaded" mark and filter, a "Render time" column
(start to finish in the worker, no queue wait; `lib/render-time.ts`), rows per page 20 / 50 / 100.

Jump to settings (templates that mark their parts with `EditTarget`, `preset-reel` for now): hover
the preview, a pencil names the part's settings group; a click unfolds that form section, scrolls
to it and highlights it. See docs/frontend.md.

On-frame text editor (templates whose `params.text` has the `text-style` widget): on the paused
preview the text layers can be picked, dragged (snaps to the centre and the safe zones; Alt: free),
widened, scaled by the corner, retyped by a double click; "+" adds a block; ⌘Z / ⇧⌘Z undo / redo;
an inspector in the settings (scene switcher, layer tabs, looks, accent colour, font, colours,
plate, outline, shadow, darkening, "change in every scene"). See docs/frontend.md.

Products (`product` table, `/products` API: name, price, link, notes): what the owner sells. A
template with `product: productField()` in its params (`marketing-reel`, `marketing-slides`) gets a
product bar under the presets (`useComposeProduct`): pick, add, edit, delete. The video keeps the
id in `params.product` (content, so presets leave it alone); nothing on the frame depends on it.

Platform additions for it: `MediaSlotItems.length` (the admin mirrors an item's fragment length
into a field), `TemplateDefinition.itemFrame` (the frame that shows an item), FieldWidget
`text-style` / `scene-overlay`; the Remotion player adapter keeps a seek asked before it is ready.

Stock media (Pixabay; one interface for every service, `/stock/:provider/...`, admin
`STOCK_SOURCES` in `lib/stock.ts`): search in the media dialog (a tab per service) and on the Media
page, with the library's paging (`ListPaging.vue` + `usePagingMode`). A tile click opens a preview
(photo, or video with prev / next and ← / →); "+" imports; a video tile scrubs on hover (bar along
the bottom, or sideways scrolling); the scissors import only a part of a video (`trimVideo`, a new
file each time; a whole file is imported once). Video previews are cached by the API on disk for a
day and served with `Range`. Responses cached in Redis 24 h. The API key is set on the
**Settings** page (`app_setting` rows read through Redis, `SettingsStore`). Unsplash later: a
`StockSource` module + a registry entry. Safe zones: a switch under every preview (all formats).

Video media: uploads get a poster, an H.264 proxy and a filmstrip; a video slot points at a
`videoRangeField` and the worker cuts that fragment (see docs/architecture.md "Video media"). The
fragment trimmer (`FilmstripRange`: template clip fields and the stock video preview) moves the ends
by their handles and the whole fragment, length kept, by dragging the part between them
(`shiftRange`).

Backlog of small fixes to pick up when there is time: [docs/backlog.md](docs/backlog.md).

Deferred (agreed "later"): presets shipped with a template (a template's own named presets, e.g. `photo-nest-zoomable`'s Ref 1–3 / Phone pinch, created by `make seed` on a fresh install the way "Default" is; today they live only in the database), cleanup of orphan files on disk and of the preview-frame cache
(`previews/`), music beat sync, reading camera settings (EXIF)
from before/after photos into `preset-reel`'s card in the editor (the `assemble-videos` skill already
fills it for the projects it makes: `scripts/exif.py`).
A template's own default track: `seed/templates/<templateId>/<track>` → `make seed` adds it to the
library and puts it into that template's "Default" preset (`palette-grade`'s comes from its
reference, so it is git-ignored and local only).
Open questions on `before-after-card`: end-flash softness, more card "float" in holds.

## Everyday commands

```bash
make up / make down / make logs s=api / make ps
make url                         # admin URLs, incl. LAN ones for a phone (IP and <name>.local)
make check                       # lint + unit tests + check-jitter + e2e (required for upgrades)
make admin-check                 # every admin page in headless Chrome, fails on runtime errors
make lint / make test / make test-e2e / make check-jitter
make seed                        # default preset per template, music from ./seed
make media-thumbnails            # grid thumbnails for older uploads (idempotent)
make media-capture-dates         # date taken of older uploads (idempotent)
make studio                      # Remotion Studio :3801
make demo args="--template=before-after-card --effects=split-slider --frames=0,100 --png"
make demo args="--template=preset-reel --clip=/app/<video>.mp4 --screens=/app/<dir>"
make demo args="--template=preset-reel --list=photos:/app/<dir> --set=params.photoSet=pairs [--image=title:/app/<logo>.png --set=params.titleImage=<uuid>]"
make demo args="--template=before-after-carousel --screens=/app/<dir of pairs> --formats=3:4 [--scale=2]"
make reference file=references/<n>/<video>.mp4
make reference-compare file=references/<n>/<video>.mp4 render=<render>.mp4
make fake-on / make fake-off
make auto-update-on / -off / -status / -run   # render laptop: pull main every 2 min, restart
```

Dev loop: API, admin and workers reload on save. The dev `worker-remotion` rebuilds the Remotion
bundle after composition changes (debounced, never mid-render), so a render right after a save
may wait a couple of seconds for the rebuild.

Render speed: `WORKER_CONCURRENCY`, `REMOTION_CONCURRENCY`, `REMOTION_SHM_SIZE` and
`RENDER_X264_PRESET` (x264 speed of the `social` quality, empty = `slow`) in `.env`; measurements
and moving the data to another machine: docs/development.md "Render speed".

## New template from a reference video

Run `/template-from-reference references/<n>/<video>.mp4 <notes>`
([.claude/commands/template-from-reference.md](.claude/commands/template-from-reference.md)).
`references/1/` is a worked example: `breakdown.md`, `compare.mp4`, `compare-sheet-*.jpg`,
`compare-timing.md`. Useful techniques from it:

- read the shot list from `meta.json → motion` (mean luma change per frame; ~0.3–0.8 is still
  frame noise) together with the contact sheets;
- render with the reference's own stills: copy two frames to `references/<n>/compare-photos/`
  (`before.jpg`, `after.jpg`) and use
  `make demo args="--template=<id> --photos=/app/references/<n>/compare-photos --out=/app/references/<n>/render"`
  (`make demo` runs inside the engine package: pass absolute container paths, `/app/...`);
- fit easing to the reference instead of guessing: compare the speed profile of candidate
  `cubic-bezier` curves (scale change per frame) with the normalized motion curve over the move
  (a small ad-hoc script; `before-after-card` used `cubic-bezier(0.35, 0.1, 0, 1)` for the shrink);
- timing tolerance is ±2 frames on move starts; move _ends_ are noisy (long eased tails, drift).

## Checking that a template did not change

Before touching shared code, render baseline stills of the existing templates, then compare
pixel by pixel after the change (`YMAX=0` means identical):

```bash
make demo args="--effects=diagonal-wipe,split-slider --frames=30,100,160,250,320,370 --png --out=/app/fixtures/renders/ba-baseline"
# ... change ...
make demo args="... same ... --out=/app/fixtures/renders/ba-after"
docker compose exec -T worker-remotion sh -c 'cd /app/fixtures/renders && for f in $(ls ba-baseline); do ffmpeg -v error -i ba-baseline/$f -i ba-after/$f -filter_complex "blend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-" -f null - | grep -o "YMAX=[0-9]*"; done | sort | uniq -c'
```

Also compare a template's option lists via `GET /api/v1/templates/<id>` when registries change.

## Gotchas (learned the hard way)

- **Motion in renders**: never animate layout properties (`left`, `top`, `width`,
  `letter-spacing`) — headless Chrome snaps them and glyphs to whole pixels (judder that the
  preview hides). Use `placeAt()`; `make check-jitter` guards it.
- **Video renders: `colorSpace: 'bt709'` + PNG frames** (`server/index.ts`). Remotion 4's default
  converts with BT.601 and tags an sRGB transfer with no matrix; QuickTime then shows skin tones
  shifted and the shadows lifted (their noise shows). Final Cut exports are BT.709 throughout.
- **No heavy filters on full-frame layers** (`feConvolveMatrix`, a wide `blur()`): without a GPU Chrome
  computes them again for every tile of every frame (sharpening alone took 5 s per frame on the i7).
  Process the picture once on a canvas instead (`useBlurredPhoto`, `useSharpenEffect`), and time a
  render with the new effect on.
- **No `will-change: transform` on layers that change scale** (it freezes the raster scale;
  frames rendered in different Chrome tabs then differ). `placeAt()` uses it for translations only.
- Remotion caches Chrome Headless Shell next to the nearest `package.json` of the cwd: always go
  through `ensureRemotionBrowser()` (one copy in the engine package).
- Measuring motion: use `tools/devtools/src/lib/motion.ts` (`motionCurve`); ffmpeg's `tblend`
  pairs frames unreliably on B-frame streams and reports phantom flicker.
- `pnpm add` rewrites `pnpm-workspace.yaml` and drops its comments (lint checks the zod note).
- The shadcn-vue CLI may try to change dependency versions; the strict catalog rejects it.
- ffmpeg `fps` → `tile` drops the last sample at end of stream (black last tile): pad the input
  with `tpad=stop_mode=clone` first (`makeFilmstrip`).
- A cut-style transition must not run through `TransitionSeries` (its overlap eats frames on both
  sides): use `SeamedSection`.
- The admin's Vite watcher (Docker on macOS) can miss files replaced by an atomic write: the
  browser then reports "does not provide an export named ..." for an export that exists.
  `make restart s=admin` and a hard reload fix it. A series of quick edits can also leave stale code without any error (a template reported as invalid; the dev worker renders with an old bundle and fails with `ZodError`): `make restart s=admin` / `make restart s=worker-remotion`.
- Admin: shadcn's `FormLabel` / `FormControl` only work inside a `FormField` (else "useFormField
  should be used within <FormField>" breaks the whole compose screen). A widget bound to several
  fields labels itself with a plain element. Lint and tests do not catch it: run `make
admin-check` (all pages; `args="--path=/media --click='Clean up unused'"` for one page / dialog)
  after admin changes.
- Field `hint` (`.meta({ hint })`): the admin shows an ⓘ next to the label (hover / tap). Use it for
  settings whose label cannot say what they do.
- Admin forms keep `keepValuesOnUnmount: true` (`useSchemaForm`): fields inside a closed popover
  or a hidden conditional group unmount, and vee-validate would otherwise drop their values (the
  setting snaps back to its default).
- In this shell (zsh) avoid `read a b < <(...)` and unquoted variables in `rm`; use small bash
  scripts in the scratchpad instead.
