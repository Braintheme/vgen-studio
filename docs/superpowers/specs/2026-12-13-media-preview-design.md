# Media preview in the library (design)

## Intent

The owner picks photos and clips from the media library (a slot's media dialog and the Media
page) but cannot open a file: the tiles only select. Checking a clip means adding it, then
scrubbing in the template's clip trimmer. Pixabay results already open in a preview with a
player and a part picker. The library gets the same: open a file, see it whole, walk through the
files, select it, and for a video choose its fragment before adding it.

## Goals

- An "Open" button on every library tile (media dialog and Media page) opens a preview dialog.
- Photo: the full photo (not the grid thumbnail), name, size, date.
- Video: a player on the H.264 proxy with seeking; "Whole video" / "Part" modes; "Part" shows the
  fragment trimmer with the template's limits (min / max length) and the filmstrip.
- Previous / next (buttons and ← / →) over the files loaded on screen (the page, or the open group).
- Media dialog: "Select" / "Selected" toggles the file and keeps the preview open; the dialog's
  "Add" then adds every selected file, as today. A slot that takes one file: "Add to slot" adds it
  and closes both dialogs.
- A fragment chosen in the preview is kept with the selection and written into the slot's range
  field when the files are added (a slot's own range, or each item's range in a list slot with
  per-item ranges, e.g. `marketing-reel` scenes). Without a fragment the range starts as today
  (the default fragment).
- Media page: the same preview; "Select" toggles the page's selection (groups, delete). No "Part"
  mode there (no template).

## Non-goals

- No new file from a fragment (unlike Pixabay's "Part"): the library is not filled with copies.
- No loading of further pages from the preview.
- No editing, rotating or deleting from the preview.

## Constraints

- Admin layers (`docs/frontend.md`, `apps/admin/eslint.layers.js`): presentational components,
  typed composables, thin views.
- The clip trimmer and player already exist: reuse `StockVideoPlayer` / `FilmstripRange` and
  `lib/video-range.ts` rather than writing a second trimmer.
- `make lint`, `make test`, `make admin-check` pass.

## Approaches

1. **One shared library preview dialog** (picked): a new presentational dialog for library files,
   built on the parts of the Pixabay preview (player, trimmer, previous / next), used by the media
   dialog and the Media page.
2. Extend `StockPreviewDialog` to library files: rejected, it carries import, author and source
   links that library files do not have; the two would tangle.
3. A separate preview per screen: rejected, the same logic twice.

## Decided

- The fragment goes into the template's range field; no new file (owner).
- Previous / next walks only the files loaded on screen (Claude's call, owner approved the design).

## Left to the builder

- Where the pending fragments live (the picker's selection state) and how `pick()` hands them to
  the range fields so `useComposeVideoRanges` keeps them instead of resetting to the default.
- The exact look of the "Open" button on the tile (hover icon in a corner).
