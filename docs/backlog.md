# Backlog

Small improvements to pick up when there is time. One entry per item: what is wrong or missing,
where, and a suggested fix. Remove an entry when it is done (the commit says what changed).
Bigger agreed "later" items stay in `CLAUDE.md` ("Deferred").

## Plans

Bigger work with its own plan file:

- [Remote access to the admin](plans/remote-access.md): code done; the Cloudflare setup is left.
- [Production mode on the Intel laptop](plans/production-mode.md): built images on the current data,
  for a faster admin. Optional.

## Admin

### Moving the clip fragment seeks the video on every step

- **Where**: `apps/admin/src/features/compose/components/VideoRangeField.vue` (`onRange`), fed by
  `FilmstripRange.vue`.
- **Now**: every 0.1 s step of a drag (a handle or the whole fragment) writes the form value,
  pauses the `<video>` and seeks it. On a large proxy the preview can stutter.
- **Fix**: during a drag, seek at most once per animation frame (or only on release); keep the
  form write per step, or write on release. Check that the end handle still shows the end frame.
- **Found**: code review of `feature/media-picker-groups` (2026-12-08).

### Month filter ignores the open group in the media dialog

- **Where**: `apps/admin/src/features/compose/composables/useLibraryBrowser.ts` (`monthsQuery`),
  API `GET /media/months` (`MediaMonthsQuerySchema` in `packages/shared/src/api/media.ts`,
  `MediaRepository.libraryMonths`).
- **Now**: with a group open, the month list and its counts are for the whole library. A month
  without files of the group gives an empty grid.
- **Fix**: add an optional `groupId` to the months query (same `EXISTS` filter as the library
  list) and pass the open group; or hide the month filter while a group is open.
- **Found**: code review of `feature/media-picker-groups` (2026-12-08).

## API

### Stock video import can pass the proxy's time limit

- **Where**: `apps/api/src/stock/stock.service.ts` (`import`), admin stock tabs ("+", scissors).
- **Now**: the request downloads the video, cuts it and makes its proxy and filmstrip before it
  answers. Through Cloudflare (development.md "Access over the internet") a long clip on the i7
  can pass the ~100 s the proxy waits: the browser gets a 524, the file still lands in the library.
- **Fix**: run the import in the background like uploads in parts (start, read the status).
- **Found**: remote access work (2026-12-13).

## Templates

### preset-reel: a second clip at the end

- **Where**: `packages/engines/remotion/src/templates/preset-reel`.
- **Now**: one clip, at the start. `references/7/_config.mp4` ends on a second clip (a face to
  camera) with the CTA over it.
- **Fix**: an optional second clip slot (`requiredWhen` a switch) after the card section, with the
  `core/cta` block over it; agreed "later" with the owner (2026-12-09).

### Media usage: settings images are not counted

- **Where**: `apps/api/src/media/media.repository.ts` (`renderCounts` / `projectCounts`).
- **Now**: only `findUnused` counts images picked in settings (`imageAssetField`, e.g.
  `preset-reel`'s `titleImage` in a preset, a project or a render). The Media page's usage
  badges read only the media slots, so a logo used only by a preset shows as unused and can be
  deleted one by one with no warning; later renders lose it silently ("image not found").
- **Fix**: count settings references in the library usage too, or warn on delete.

### preset-reel: palette finale with "Photos from a list"

- **Where**: `templates/preset-reel/PresetReel.tsx` (`firstPair`).
- **Now**: with `finale = palette` and `photoSet = photos` the palette scene gets the first
  listed photo as both before and after: the BEFORE→AFTER swap shows no change.
- **Fix**: hide the "Photos from a list" option for the palette finale, or say what the before
  photo is.

### preset-reel: no media checks for the photo list

- **Where**: `templates/preset-reel/manifest.ts` (`checkMedia` = `checkBeforeAfterMedia`).
- **Now**: in the list modes (`pairs` / `photos`) the `photos` items get no low-resolution or
  proportion warnings in the editor (only the worker's `alignPairsInList` warns, at render).
- **Fix**: check the list items too (per pair for `pairs`).
