# Media preview in the library: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** open a library file (media dialog, Media page) in a preview: full photo or a video
player, previous / next, select; in the media dialog a video's fragment goes into the slot's range
field when the file is added.

**Architecture:** pure helpers in `apps/admin/src/lib` (tested), one presentational
`MediaPreviewDialog`, a shared `useMediaPreview` composable (which file is open, stepping), and
the existing `StockVideoPlayer` moved to `components/common/VideoTrimPlayer.vue` with pluggable
clamp / initial range and a filmstrip. `useMediaPicker` keeps a fragment per selected video;
`useComposeVideoRanges` applies a pending fragment to a newly placed video instead of the default.

**Tech Stack:** Vue 3, shadcn-vue, vitest (lib only), TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-13-media-preview-design.md`

## Global Constraints

- UI copy, code and comments in English.
- Admin layers: presentational components, typed composables, thin views (`docs/frontend.md`).
- No new file from a fragment; the fragment goes into the slot's range field.
- Previous / next walks only the files loaded on screen.
- `make lint`, `make test`, `make admin-check` pass.

## Review Focus

- A photo slot's dialog with a video tile greyed out (`disabledReason`): the preview still opens,
  "Select" is disabled with the reason.
- A list slot that is full (`room` reached): "Select" on an unselected file is disabled.
- A pending fragment for a video that is then unselected: it is dropped, not applied later.
- A video shorter than the template's min length: the trimmer uses it whole (`clampVideoRange`).
- The draft restored with a stored range: the pending map is empty, the stored range is kept.

---

### Task 1: Pure helpers

**Files:**

- Create: `src/lib/media-preview.ts`, `src/lib/media-preview.test.ts`
- Modify: `src/lib/ui-types.ts` (add `MediaPreviewView`), `src/lib/video-range.ts` + test

**Produces:**

- `interface MediaPreviewView { id; kind: 'image' | 'video'; name; imageUrl: string | null
(previewUrl ?? url); originalUrl; videoUrl: string | null (video.proxyUrl ?? url);
posterUrl: string | null; durationSec: number; filmstrip: FilmstripDto | null; sizeLabel;
dimensionsLabel: string | null ("4000 × 3000"); dateLabel; durationLabel: string | null;
selected: boolean; disabledReason?: string }`
- `toMediaPreview(item: MediaLibraryItemDto | MediaAssetDto, selected: boolean, now?: Date): MediaPreviewView`
- `stepId(order: readonly string[], current: string, delta: -1 | 1): string | null`
- `startRange(input: { limits: VideoRangeLimits; preferredSec: number; current: VideoRangeValue | null; replaced: boolean; pending: VideoRangeValue | null }): VideoRangeValue`
  — pending wins (clamped), else replaced → initial, else clamp(current ?? initial).

- [ ] Tests: `toMediaPreview` for a photo (imageUrl = previewUrl, falls back to url) and a video
      (videoUrl = proxy, falls back to url; filmstrip, durationSec); `stepId` at both ends returns
      null and skips nothing; `startRange` cases: pending clamped to limits (e.g. pending 0–30 with
      max 10 → 0–10), replaced without pending → initial, current kept and clamped.
- [ ] Run `make test` → new tests fail; implement; run → pass.

### Task 2: VideoTrimPlayer

**Files:**

- Move: `src/components/common/stock/StockVideoPlayer.vue` → `src/components/common/VideoTrimPlayer.vue`
- Modify: `src/components/common/stock/StockPreviewDialog.vue` (import)

**Produces:** props `src, poster, durationSec, trimming, filmstrip?: FilmstripDto | null,
clamp?: (next, previous, durationSec) => FragmentRange` (default `clampFragment`),
`initial?: (durationSec) => FragmentRange` (default `initialFragment`); `v-model:range`.

- [ ] Move, add the props, keep the stock dialog's behaviour unchanged; `make lint`.

### Task 3: Preview dialog and the tile's Open button

**Files:**

- Create: `src/components/common/MediaPreviewDialog.vue`, `src/composables/useMediaPreview.ts`
- Modify: `src/components/common/MediaLibraryTile.vue`, `MediaLibraryGrid.vue` (emit `open: [id]`)

**Interfaces:**

- `MediaPreviewDialog` props: `item: MediaPreviewView | null`, `canPrevious`, `canNext`,
  `trim: { minSec: number; maxSec: number; preferredSec: number } | null` (null: no Part mode),
  `fragment: VideoRangeValue | null` (the stored one for this file), `single: boolean` (slot takes
  one file: the main button is "Add to slot"), `full: boolean` (no room left).
  Emits `close`, `step: [-1 | 1]`, `select: [id, fragment | null]`, `add: [id, fragment | null]`.
  Main button: single → "Add to slot"; else "Select" / "Selected" (a click on "Selected"
  unselects). Disabled with `disabledReason` or when `full` and not selected. Footer: Whole video /
  Part (video and `trim` only) with `fragmentLabel`. ← / → step (not inside a slider).
- `useMediaPreview(order: () => readonly string[])` → `{ openId: Ref<string | null>, open(id),
close(), step(delta), canPrevious, canNext }` (uses `stepId`).
- Tile: an "Open" icon button (`Maximize2`) top-right on hover, `@click.stop` → `open`.

- [ ] Build; `make lint`.

### Task 4: Fragments into the range fields

**Files:**

- Modify: `src/features/compose/composables/useComposeVideoRanges.ts`,
  `useMediaPicker.ts`, `useComposeScreen.ts`, `views/ComposeMediaPicker.vue`

**Interfaces:**

- `ComposeVideoRangesState` adds `prefill(fragments: ReadonlyMap<string, VideoRangeValue>): void`
  (assetId → fragment, consumed by the next `targets` change via `startRange`) and
  `trimOf(slotKey: string): { minSec; maxSec; preferredSec } | null`.
- `useMediaPicker(template, media, pick, trimOf)`; `pick(slotKey, ids, fragments)`.
  State adds `preview` (from `useMediaPreview` over the tiles on screen), `previewItem`,
  `fragmentOf(id)`, `selectFromPreview(id, fragment)`, `addFromPreview(id, fragment)`; unselecting
  drops the file's fragment; `confirm` passes the fragments of the selected files.
- `useComposeScreen`: create `videoRanges` before `picker`; `pick` calls `videoRanges.prefill`
  then `media.pick`.

- [ ] Build; open a video slot, pick a part, add; the clip field shows that part. `make lint`, `make test`.

### Task 5: Media page and docs

**Files:**

- Modify: `src/features/media/views/MediaView.vue` (+ `useMediaLibrary` exposes items for the
  preview), `docs/frontend.md`, `CLAUDE.md` (media dialog paragraph)

- [ ] Media page: Open → preview, "Select" toggles the page selection, no Part mode.
- [ ] `make lint`, `make test`, `make admin-check`.
