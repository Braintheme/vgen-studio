# Marketing Reel, Pixabay and app settings — design

## Intent

The owner has a separate small app, **marketing-studio** (Next.js, Playwright + ffmpeg, SQLite), for
promo reels: 1–10 scenes, each a stock clip or photo with a text overlay the owner edits right on
the frame (drag, resize, double-click to type, a style inspector), a call to action on the last
scene, a brand tag, music, crossfades between scenes, Pixabay search for footage. It should live in
vgen as **one more template**, reusing what vgen already has (formats, presets, music library,
media library, projects, renders), so marketing-studio can be retired.

Three platform pieces come with it and are useful to every template:

1. **Pixabay** photo / video search, available wherever media is picked, with the API key edited in
   the admin (a new **Settings** page in the sidebar), stored server-side, with Redis.
2. **Safe zones** in the preview: an overlay showing where social app UI covers the frame, for
   every template.
3. **The text overlay system** of marketing-studio (layers, `*accent*` runs, plates, stroke,
   shadow, on-frame editing), kept as close to the original as possible: the owner keeps working
   with text the same way.

## Non-goals

- A general timeline editor. Scenes stay a simple list, as in marketing-studio.
- Changing any existing template's output or options (proved with the baseline-stills check).
- Deployment concerns.

## What marketing-studio does (inventory)

| Area        | marketing-studio                                                                                                  |
| ----------- | ----------------------------------------------------------------------------------------------------------------- |
| Scenes      | 1–10; each: photo or video, text, duration 1.5–30 s, clip start (trimmer); add / remove                           |
| Video       | 30 fps; clip cover-cropped; photos get a slow zoom (1.00 → 1.12); 0.35 s crossfade between scenes; text fades in  |
| Text layers | main text (per scene), CTA (last scene only), brand tag (every scene), up to 8 extra blocks per scene             |
| Layer look  | 24 fonts, weight, size, colour, align, italic, uppercase, line height, letter spacing                             |
|             | plate: none / per line / box / pill, colour, opacity, radius, padding; stroke width + colour; shadow              |
|             | `*accent*` runs: colour / marker / underline, own colour                                                          |
| Frame       | scrim (dark gradient) 0–100 %                                                                                     |
| Editing     | drag on the frame, side handles (width), corner handle (size), double-click to type, arrows nudge, Delete, Esc    |
|             | snapping to centre and safe-zone edges (Alt disables), guides; "text leaves the frame" warning; undo / redo       |
|             | "change style in every scene" switch; "same position in every scene" button                                       |
| Looks       | 6 one-click looks (bold plate, soft card, clean, TikTok, black plate, handwritten) + accent colour swap           |
| Formats     | Reel 9:16 (video); Story 9:16, Post 4:5, Square 1:1 (one PNG per scene)                                           |
| Media       | Pixabay search (video / photo, infinite scroll, preview, trimmer before download), uploads, 24 h response cache   |
| Other       | campaigns from JSON files (texts + search query + caption), music upload + pick, gallery, black-bar crop of clips |

## Mapping to vgen

| marketing-studio                     | vgen                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Reel / Story / Post / Square         | the template's `format` field (9:16, 4:5, 1:1, …). Still images: see question Q4                        |
| music upload + select                | music library + the standard Music section (fragment, volume, fades). Not ported                        |
| gallery, render queue                | Renders page. Not ported                                                                                |
| own render pipeline                  | Remotion composition (preview = render). Not ported                                                     |
| SQLite assets, uploads               | media library, media dialog. Not ported                                                                 |
| 6 looks + accent colour + brand name | **style presets** seeded by `make seed` ("Bold plate", "Soft card", …); brand / CTA texts are style     |
| campaigns (JSON files)               | dropped: presets carry the look, projects (and the projects API for scripts) carry prepared texts       |
| post caption                         | dropped: it is not part of the video                                                                    |
| trimmer before download              | Pixabay tab previews the clip; the fragment is picked with the slot's usual trimmer after it is added   |
| black-bar crop (cropdetect)          | later; `videoFramingField()` zoom covers it by hand                                                     |
| safe zones (Instagram, 9:16 only)    | platform safe zones (`computeLayout`) shown for every format; numbers differ slightly, see "Safe zones" |

## Design

### 1. Template `marketing-reel` (Remotion)

- Scenes: a list of up to 10, each photo **or** video with its own fragment and duration (how this
  maps onto media slots is **Q1**). Length = sum of scene lengths minus crossfades
  (`resolveMetadata`), so `durationSec` is hidden, like `preset-reel`.
- Composition: per scene `PhotoPlane` (camera push 1.00 → 1.12, as the ffmpeg zoompan) or
  `VideoPlane` (+ `videoFramingField()`, optional `videoGradeField()`); scrim; text layers; scenes
  joined with a crossfade through `SeamedSection` / the transitions registry; `MusicLayer`.
  Pure `timeline.ts` with tests.
- Text: rendered by the shared text-layer core (section 2), the same markup in the player and the
  render. Every moving part goes through `placeAt()`; text itself does not move (fade only), so
  `check-jitter` stays green.
- Fields (content vs style, per CLAUDE.md):
  - content: scene texts, per-scene positions, per-scene extra blocks, per-scene style overrides
    (when "change style in every scene" is off), scene media and fragments;
  - style: the looks of main text / CTA / brand, scrim, CTA text ("Link in bio") and brand text
    (reused across videos, like before/after labels), crossfade, photo push, music.

### 2. Text layers core (`core/text-layers/`, shared, isomorphic parts in manifests)

A port of marketing-studio's `overlay.ts`, split the vgen way:

- `schema.ts` (isomorphic): `textLayerLookSchema` (font, weight, size, colour, align, italic,
  uppercase, line height, letter spacing, plate mode / colour / opacity / radius / padding, stroke,
  shadow, accent colour / mode), `textLayerPositionSchema` (x, y, w in % of the frame, anchor),
  `textLayersField()` — one field with a custom widget `custom:text-layers`.
- `markup.ts` (pure): look → CSS, `*accent*` runs (reuses `parseAccentText`), plates per line with
  `box-decoration-break: clone`, scrim gradient. Unit-tested.
- `TextLayer.tsx`: draws one layer; the outer box carries `data-text-layer="<id>"` so the admin
  editor can find it in the player's DOM.
- Sizes are design pixels at 1080 on the short side (`layout.unit`), as everywhere in vgen.

### 3. On-frame text editor (admin)

The marketing-studio editor, rebuilt in Vue on top of the Remotion player, generic for any template
that declares a `custom:text-layers` field:

- `lib/text-stage.ts`: framework-free controller (drag / resize maths, snapping to centre and
  safe-zone edges, guides, keyboard nudges, overflow check), unit-tested; it measures layers via
  `[data-text-layer]` boxes inside the player container (the player is DOM, not an iframe).
- `components/common/TextStageOverlay.vue`: handles, selection, guides, inline `<textarea>` for
  double-click typing, drawn over `PlayerHost`.
- `features/compose/components/TextInspector*.vue`: the inspector (layer tabs: Text 1…n, CTA,
  Brand, "+"; font list grouped like marketing-studio; weight; size; align; italic / caps; line
  height; letters; colours with swatches; accent mode; plate; stroke & shadow; scrim; "every scene"
  switch, "same position everywhere").
- `features/compose/composables/useTextLayersEditor.ts`: selection, writes through
  `setFieldValue`, undo / redo (Cmd+Z / Shift+Cmd+Z) of text edits, scene switching (the player
  seeks to the scene).
- Scenes list (text, duration, media, trimmer) as a custom widget `custom:scenes`.

### 4. Safe zones in every preview

- Move the safe-zone fractions from `core/layout.ts` to `@vgen/shared` (`safeZones(format)`),
  same numbers; `computeLayout` imports them, so existing templates are pixel-identical.
- `PreviewPanel`: a "Safe zones" toggle (remembered in the `ui` store) draws the covered areas over
  the player for any template and format; the text editor also shows them while dragging and snaps
  to their edges.
- Numbers: vgen 9:16 = top 211, right 86, bottom 384, left 65 px; marketing-studio used
  top 270, right 140, bottom 430, left 72 (Instagram Reels buttons). Keep vgen's (other templates
  are laid out by them); a stricter "Reels" variant could be a second overlay later.

### 5. App settings + Pixabay (API + admin)

- API module `settings`: entity `app_setting` (`key` primary, `value` jsonb, `updated_at`),
  migration; `GET /settings` (secrets masked: `••••1a2b`, never sent back whole),
  `PATCH /settings/pixabay` `{ apiKey }` (validated with one test call to Pixabay),
  `DELETE /settings/pixabay/api-key`. Storage is **Q3**.
- Redis: settings read-through cache (invalidated on write); Pixabay responses cached 24 h
  (`pixabay:<type>:<hash of params>`), as marketing-studio did in SQLite; a request counter for
  Pixabay's 100 requests / 60 s limit, answering 429 with a clear message before Pixabay does.
- API module `pixabay`: `GET /pixabay/search?type=photo|video&q=&page=` (40 per page, 500 max,
  `lang=ru` for Cyrillic queries, safesearch), `GET /pixabay/videos/:id/preview` (streams the
  smallest rendition; Pixabay's CDN ignores ranges), `POST /pixabay/import { type, id }` →
  downloads (https, `*.pixabay.com` only, 300 MB cap) and ingests through `MediaIngestService`
  (previews, proxy, filmstrip, thumbnails as for uploads); author, page URL, Pixabay id go to
  `media_asset.meta` (no migration); a second import of the same id returns the existing asset.
- Admin: sidebar item **Settings** (`/settings`) with a Pixabay card (key, show / replace /
  remove, status); a **Pixabay** tab in the media dialog (every template, filtered by the slot's
  kind; grid, infinite scroll, preview with the clip, "Add" → imported into the library and
  selected) and on the Media page ("Import from Pixabay"). The tab explains how to add a key when
  none is set.

### 6. Fonts

marketing-studio offers 24 families, vgen 11. Missing: Poppins, DM Sans, League Spartan, Outfit,
Rubik, Archivo Black, Righteous, DM Serif Display, Fraunces, Abril Fatface, Lora, Caveat,
Dancing Script, Pacifico, Lobster, Permanent Marker. How to handle it is **Q2**.

## Checks

- `make lint`, `make test`, `make admin-check` (compose screen with the new template, Settings,
  media dialog with the Pixabay tab), `make check-jitter`.
- Baseline stills of every existing template before / after (safe-zone move, fonts) → `YMAX=0`.
- Option lists of existing templates via `GET /api/v1/templates/<id>` unchanged.
- A render of a 3-scene reel (photo, video, video) with music, compared with the same project
  rendered by marketing-studio.

## Decisions (owner, 2026-12-07)

- Q1: (a) platform extension, opt-in: slots accepting both kinds, list items paired with per-item
  settings.
- Q2: (a) add the missing font families, opt-in (existing templates keep their font lists).
- Q3: (a) Postgres entity `app_setting` + Redis cache, Pixabay response cache and rate counter.
- Q4: still images are needed (one image per scene, ZIP export as `before-after-carousel`). A
  template's output is fixed per template in vgen (a props-dependent output would touch the API,
  worker and editor of every template), so it is a second template, `marketing-slides`
  (`output: 'stills'`), sharing everything with `marketing-reel`: text core, scenes, editor, looks.

## Questions as asked

- **Q1. Scenes and media slots.** vgen slots hold one kind (image or video) and a video slot has
  one fragment. Scenes need "photo or video, each with its own fragment".
  (a) Platform extension, opt-in: a slot may accept both kinds, and a list slot may pair each item
  with an entry of an array field (`params.scenes[i]`: text, duration, fragment…), moved / removed
  together with its item in the admin; the worker cuts each video item with its own range.
  (b) Ten fixed scene slots plus a scene count, no platform change; clumsy schema and API.
- **Q2. Fonts.** (a) Add the missing families to the platform, opt-in for existing templates (their
  font lists stay as they are). (b) Close matches from the installed 11.
- **Q3. Where settings live.** (a) Postgres entity, Redis as cache (and for Pixabay caching /
  limits). (b) Redis only (it runs with AOF persistence).
- **Q4. Still images** (Story / Post / Square as one image per scene). (a) A second template,
  `marketing-slides` (`output: 'stills'`), on the same text core, in this branch. (b) Later.
  (c) Not needed.
