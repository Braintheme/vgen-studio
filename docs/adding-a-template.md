# Adding a template

A new look (for example, a new reference video) is a **new template**, not a variant of an
existing one: templates differ in structure and in how few settings they expose. What they share
lives in the engine's `core/` (effects, transitions, primitives), so a new template is mostly
composition.

A template belongs to one engine. Its engine-agnostic part (schema, media slots, metadata) is a
manifest the API and the admin read; the engine-specific part (for Remotion, React components)
stays inside the engine package. No core code changes and no new admin screens are needed.

## 1. The manifest (`packages/engines/remotion/src/templates/<id>/manifest.ts`)

```ts
import { defineTemplate, imageSlot, textField } from '@vgen/shared';
import { z } from 'zod';
import { revealEffectField } from '../../core/reveals/registry.js';

export const slideshowTemplate = defineTemplate({
  id: 'slideshow', // globally unique
  engine: 'remotion',
  version: '1.0.0', // bump on visible changes; renders store it, drafts/presets are re-validated
  name: 'Slideshow',
  description: 'A few photos with soft transitions.',
  mediaSlots: [
    imageSlot('cover', { label: 'Cover', required: true }),
    // A list slot: a plain MediaSlot with `multiple`.
    { key: 'photos', kind: 'image', label: 'Photos', required: true, multiple: { min: 2, max: 8 } },
  ],
  duration: { default: 10, min: 5, max: 30 },
  texts: {
    title: textField({ label: 'Title', default: 'Weekend', maxLength: 40 }), // content by default
    caption: textField({ label: 'Caption', default: '', enabled: false, scope: 'style' }),
  },
  params: {
    reveal: revealEffectField({ title: 'Transition', default: 'diagonal-wipe' }),
    pace: z.enum(['calm', 'fast']).default('calm').meta({ title: 'Pace', widget: 'segmented' }),
  },
  defaults: { style: { fonts: { heading: 'playfair-display', body: 'inter' } } },
  ui: { groups: [{ id: 'look', label: 'Look', fields: ['params.reveal', 'params.pace'] }] },
  posterFrame: (props) => Math.round(props.durationSec * props.fps * 0.6),
  // Optional:
  // formats: ['9:16', '1:1'],                 DEFAULT_TEMPLATE_FORMATS by default (9:16, 16:9, 1:1, 4:5, 3:4);
  //                                           4:3 is opt-in: [...DEFAULT_TEMPLATE_FORMATS, '4:3']
  // output: 'stills',                         images instead of a video (see "Image templates")
  // checkMedia: (media) => [...warnings],     non-blocking warnings shown in the admin and API
  // prepareAssets: async (ctx) => {...},      pixel work on prepared photos (never reframing)
  // resolveMetadata: (props) => ({...}),      a length derived from content (hide `durationSec`)
  // soundTracks: (props) => ({...}),          library tracks chosen for sound cues
});

export type SlideshowProps = z.output<typeof slideshowTemplate.schema>;
```

Rules that keep everything else automatic:

- `ui.groups` may carry `visibleWhen: { field, equals }`: the group shows only while that field
  holds one of the values (e.g. the options of the chosen finale in `preset-reel`).
- `fieldsWhen: { 'params.a': { field, equals } }` on a group hides single fields of its `fields` the
  same way (e.g. `preset-reel`'s card shows the reveal settings only for before/after pairs).
- `sideSettings: [{ field, label, fields, visibleWhen }]` on a group puts a settings button beside a
  select, on the same line (e.g. the direction of the chosen slider in `preset-reel`).
- Compact groups: an object with `.meta({ widget: 'popover' })` shows as one row (label, a summary
  of its values, colour swatches) that opens its fields in a popover. `typographyField(title,
defaults, extra)` from `core/typography/typography-field.ts` builds one for typography (font,
  weight, size, letter spacing, line height + the template's colours / gaps).
- Compact rows over flat fields: `popovers: [{ id, label, fields: ['params.a', 'params.b'] }]` in a
  group shows those fields as one row after the group's `fields`, with the same popover. Use it
  when the fields already hold stored values: moving them into an object would lose them in
  presets and drafts.
- `resettable: true` on a group adds a "Reset" button to its header: the group's fields (and its
  popovers' fields) go back to the template defaults (e.g. "Clip color grading").
- Enum options can carry icons: `optionIcons: { rows: 'layout-rows', columns: 'layout-columns' }`
  turns a segmented control into icon tiles (generic ids such as `layout-rows`, `layout-columns`, `align-top` / `align-middle` /
  `align-bottom`, mapped in
  `apps/admin/src/components/schema-form/option-icons.ts`; add new ids there).
- Easing choices: `easingField(title, defaultId, hint?)` from `core/easing/presets.ts`, read
  with `easingOf(id)`. Options show as tiles with their
  curve: an `optionIcons` id `curve:x1,y1,x2,y2` is drawn by the admin (`CurveIcon`); more than
  four tiles go into a grid that fits its width (a form or a popover).
- Zooming far into photos: `resolution: { oversample, maxSide }` on an image slot prepares its
  photos larger than the frame needs (default 1.25× the cover size, 4096 px); costs memory and
  render time (see `photo-nest-zoomable`).
- `hint` in a field's `.meta()` adds an ⓘ next to its label: a sentence on what the setting does
  (hover or tap). Use it for anything a label cannot say.
- Field metadata drives the admin form: `title`, `widget` (`select`, `segmented`, `slider`,
  `switch`, `color`, `font`, `text`, `textarea`, or a custom id), `optionLabels`, `unit`, `step`.
- `scope: 'content'` marks per-video data (it is never saved in presets). Everything else is style.
  `textField` is content unless given `scope: 'style'`: do that for texts reused across videos
  (labels, a series' title, a footer), so a preset carries them.
- Effects and transitions come from the engine registries (`revealEffectField`,
  `seamTransitionField`): their options are generated, not hardcoded. Without `allowed`, a
  template offers every registered entry, including ones added later; existing templates pin
  their list so a new effect never changes them. Each reveal effect declares `durationSec`
  (natural length) and `revealedAt` (progress from which "after" dominates) for templates that
  let the effect set the pace (see `before-after-card`).
- Video colour grading: `clipGrade: videoGradeField()` in `params`, a `{ id: 'clip-grade', label:
'Clip color grading', fields: ['params.clipGrade'] }` group and `grade={params.clipGrade}` on
  `VideoPlane`.
- Video: `videoSlot('clip', { label, required, range: 'params.clip' })` plus
  `clip: videoRangeField({ label, minSec, maxSec, defaultSec })` in `params`. The admin shows a
  trimmer next to the video; the worker cuts that fragment. Draw it with `VideoPlane`. Add
  `framing: videoFramingField()` to `params` (a compact row: rotate by quarter turns, zoom, pan)
  and pass `framing={params.framing}` to `VideoPlane`.
- A slot a setting turns on and off: `required: false` plus `requiredWhen: { field, equals }`. It
  must be filled only while the field holds one of the values (form, API, worker snapshot);
  otherwise it may stay empty, its files are kept, the admin marks it as off and the template
  ignores it. See `settings` and `params.showSettings` in `templates/preset-reel`.
- List slots (`multiple: { min, max }`) get a sortable gallery in the admin; read them with
  `imageAssets(assets.media, key)`. A list read in groups (before/after pairs) adds
  `group: { size: 2, labels: ['Before', 'After'] }`: the list must hold whole groups (`min` and
  `max` are multiples of the size), the admin labels items `3 · After`, keeps pairs on one row,
  sorts each upload by file name (`IMG_1.jpg` before `IMG_1-2.jpg`), offers "Sort by name" and a
  ⇄ button that swaps the items of a group. `groupWhen: { field, equals }` makes the grouping
  depend on a setting (the same list read as pairs or as single photos: `photos` and
  `params.photoSet` in `templates/preset-reel`); `slotGroupOf(slot, values)` gives the group in
  effect. `alignPairsInList(context, key, enabled)` (`core/pairs`) fits each after photo to its
  before photo in `prepareAssets`.
- A video made for one of the owner's products: `product: productField()` in `params` and
  `PRODUCT_PATH` in `ui.hiddenFields` (the editor shows it as a bar under the presets).
- A library image picked in the settings and kept in presets (a title PNG):
  `imageAssetField({ label })` in `params` (a media id, `style` scope, widget `image-asset`: the
  admin opens the media dialog for it) plus `imageAssets: (props) => ({ key: id })` on the
  template. The worker and the admin preview pass the original file (alpha kept) as
  `assets.images[key]`. Media cleanup keeps files that presets, projects or renders point at.
- Jump to settings from the preview: wrap each part of the frame in
  `<EditTarget section="<ui group id>" field?="<settings path>">` (`core/edit-target`). The
  innermost mark under the pointer wins, so a section-wide mark around a scene plus finer marks
  inside it work together. Marks do not change the render (prove it with the pixel compare).
  See `templates/preset-reel` (`PaletteGradeScene` takes `editPrefix` for its groups).
- Per-item settings of a list slot (each scene's text, duration or clip): `items: { field, range?,
length? }` on the slot points at an array param with one entry per item (`itemFields` with
  `forKind: 'image' | 'video'` show a field for one kind of item only). `range` names the item's
  `videoRangeField` (the worker cuts each video item by its own range); `length` names a number
  field the admin keeps equal to that range's length, so the template can time a video item
  without reading the range (the API sets it too, `withItemLengths`, when a project is created
  and when a render is queued: props from a script time video items the same way). `itemFrame(props, slotKey, index)` returns the frame that shows item
  `index` (the admin seeks there when the item is picked in the settings). See
  `core/scene-list` and `templates/marketing-reel`.
- Text placed on the frame (layers, `*accent*`, plates, outline, shadow, the admin's on-frame
  editor): use `core/scene-list` (`sceneListTexts()`, `textStyleParam()`, `scenesField()`,
  `sceneLayersOf()`, `SceneFrame`). The editor turns on for templates whose `params.text` has the
  `text-style` widget and keeps to the paths in `TEXT_LAYER_PATHS` (`@vgen/shared`).
- Sounds: `soundEffectField({ label })` per cue and `soundTracks: (props) =>
soundEffectTracks({ cue: props.params.cue })`; play them with `SoundCue` (built-in sound when
  no track is chosen). See `templates/preset-reel`.
- `version`: bump it on visible changes (defaults, timing, options). Drafts and presets made with
  another version are re-validated and the owner gets a notice.
- Manifests are isomorphic: no React, `remotion`, `sharp` or `node:*` imports (lint-enforced).
- Deterministic: no `Math.random` / `Date.now` (lint-enforced); use the seeded random of the engine.

### Image templates (`output: 'stills'`)

A template can produce images instead of a video (`before-after-carousel`): every frame of
its metadata is one image (`resolveMetadata` returns `durationInFrames` = the number of
slides, `posterFrame` the one for the thumbnail). The rest stays the same contract:

- the admin hides timing (`durationSec`, `fps`) and music, previews with a slide pager instead
  of a timeline, and offers 1× / 2× size instead of the video quality;
- the worker prepares photos for the frame times the scale (`context.frame`), calls the
  engine's `renderStills` (lossless PNG per frame), encodes each image once into the delivery
  JPEG (sRGB, quality 90, no EXIF / XMP / GPS, 4:4:4) and stores the slides; the API zips them
  on download (`GET /renders/:id/archive`);
- the generic normalization does **not** sharpen photos of image templates: resize them in
  `prepareAssets` to the exact pixel size they are drawn at (times the scale) with
  `images.resize(image, size, { fit: 'cover', sharpen: props.imageProcessing.sharpen })`, so the
  renderer draws them 1:1 and the sharpening happens once, after the last resize. Compute the
  geometry with the same pure functions in the hook and the composition (see
  `templates/before-after-carousel/layout.ts`);
- the engine must declare `capabilities.stills` (Remotion does).

## 2. The composition (`templates/<id>/Slideshow.tsx`)

A React component receiving `{ props, assets }` (validated props + resolved media URLs), built
from `core/`:

- scenes and effects: `SceneRenderer`, the reveal and transition registries;
- primitives: `PhotoPlane` (with a camera for Ken Burns moves), `PhotoCard` (full bleed ↔ 3D
  card), `VideoPlane`, `ScreenshotPanel`, `InstantCard`, `BlurredBackdrop`, `Label`, `TagLabel`,
  `PaletteWheel`, `ParticleBurst` (+ seeded `particles/burst.ts`), `Ripple`, `Vignette` / `Grain`;
- `palette/`: `usePhotoPalette(src)` (a photo's colours, computed in the composition under
  `delayRender`; `paletteWedges`, `darkestColor`);
- the backgrounds registry (`BackgroundLayer`, `backgroundField`) and `SeamedSection` for
  sections joined by registered transitions;
- typography: `WordReveal`, `TypeOn` (typewriter), `styled-title/StyledTitle` (a three-line title over a clip, several looks; settings in `fields.ts`),
  `WordSwap` (one word turning into another: glitch, decode, flip board, typewriter, fade),
  `SlicedText` (a word over a copy of itself in another colour, cut on a slant by a mask);
- `pairs/` for before/after alignment (`prepareAssets`) and media checks; `alignSetTo(anchor,
list)` and `checkPhotoSetMedia(anchor, list)` for a before photo plus a list of edits (see
  `templates/preset-flip`);
- `photo-adjust/` for before/after templates: `adjust: photoAdjustmentsField()` in `params`, a
  `{ id: 'photos', label: 'Photo adjustments', fields: ['params.adjust'] }` group, and
  `useAdjustedPhoto(src, props.params.adjust.before)` / `.after` where the photos are read
  (`beforeAdjustmentsField()` when the "after" photos are finished edits);
- `MusicLayer`, `useLayout()` (the formats and safe zones), `useFonts()`, `motion.ts`
  (easing, `cubicBezier`, keyframes);
- `placement.ts` for anything that moves.

Use relative geometry and `cover` framing, so the preview (smaller photos) matches the render.
Keep timing in a pure `timeline.ts` with tests (see `templates/before-after-card/timeline.ts`).

Anything that moves across frames moves by **transforms only**: place it with `placeAt(x, y)`
from `core/placement.ts` and never animate `left` / `top` / `width` / `letter-spacing`. The
headless renderer snaps layout positions and glyphs to whole pixels, so layout-driven slow
motion judders in the MP4 even though the browser preview looks smooth. Do not put
`will-change: transform` on layers whose scale changes (frozen raster scale; frames rendered in
different Chrome tabs then differ). `make check-jitter` guards the placement rule.

## 3. Register it

- `packages/engines/remotion/src/manifest/index.ts`: add the template to `templates`.
- `packages/engines/remotion/src/templates/index.ts`: add `entry(slideshowTemplate, Slideshow)`
  to `REMOTION_TEMPLATES` (Studio, bundle and the browser player use this list).

Gallery card: `thumbnailUrl: '/template-previews/<id>.jpg'` in the manifest, a 1280×720 JPEG in
`apps/admin/public/template-previews/` (three key frames of a fixture render, `make demo
--frames=a,b,c`, side by side as rounded phones over a blur of the middle one).

That's it: the API lists it, the admin shows it in the gallery and builds its screen, the worker
renders it (the dev worker rebuilds its bundle on save). Then:

- `make seed` creates the template's "Default" style preset;
- `make studio`, and `make demo args="--template=<id> [--effects=a,b] [--frames=0,100 --png]"`
  (stills or full videos with the fixture photos, or `--photos=/app/<dir>`; paths are absolute
  container paths);
- a render from the admin, and `make check`.

## 4. From a reference video

`/template-from-reference <video> [notes]` (Claude Code command) and the tools behind it:
`make reference` (frames, contact sheets, cuts, motion curve, music onsets), `make demo
args="--template=<id> --photos=<dir>"` (render with the reference's own stills) and `make
reference-compare` (side-by-side video, sheets on the same timecodes, move/cut timing within ±2
frames). Easing can be fitted to the reference's motion curve instead of guessed.

## 5. Tests

Put pure logic (timelines, media checks) next to the template with `*.test.ts`; the catalog test
already checks that every template resolves its defaults and that manifests stay isomorphic.
