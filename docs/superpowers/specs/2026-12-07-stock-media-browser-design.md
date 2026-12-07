# Stock media browser (Pixabay now, Unsplash later) — design

## Goal

The stock search (media dialog tab, Media page dialog) works like the library picker and lets the
owner look before importing:

- the library picker's paging: numbered pages, "Load more", then loading on scroll, "Jump to latest";
- no import on a tile click; a separate "Add to library" button on the tile;
- a preview dialog (large photo, video player) with previous / next and "Add to library";
- a video tile scrubs on hover: a bar along the bottom (move the pointer left / right, or scroll
  sideways) seeks the clip;
- a video can be imported as a fragment only (marketing-studio's trimmer): the library keeps the
  fragment, not the whole file;
- one interface for every stock provider: a second provider (Unsplash) is a server module plus one
  registry entry in the admin.

## Server

**Contract** (`packages/shared/src/api/stock.ts`, replaces `pixabay.ts`):

- `STOCK_PROVIDERS = ['pixabay']`; `StockMediaType` `photo | video`; orientations `all | horizontal | vertical`.
- `StockSearchQuery {type, q, page, orientation}`.
- `StockHitDto {provider, id: string, type, thumbUrl, previewUrl, width, height, durationSec, author, pageUrl, tags, assetId}`.
  `assetId`: the whole file is in the library already (fragments do not count).
- `StockSearchResponse {hits, total, page, pageCount, hasMore}` (each provider has its own page size and limit).
- `StockFragment {startSec, endSec}`, at least `STOCK_MIN_FRAGMENT_SEC` (1 s).
- `StockImportRequest {type, id, fragment?}` (fragment: videos only).
- `MediaSourceDto {provider, id, author, pageUrl, fragment?}`; old rows (no fragment) stay valid.

**Routes** (`/stock/:provider/...`, the provider is checked against the registry):

| Route                                     | What                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `GET /stock/:provider/search`             | one page of results, imported files marked             |
| `GET /stock/:provider/videos/:id/preview` | the video's lightest rendition, with `Range` (seeking) |
| `POST /stock/:provider/import`            | the whole file, or a fragment of a video               |

`/settings/pixabay` stays (each provider has its own settings).

**Modules:**

- `stock/`: `StockProvider` interface (+ `STOCK_PROVIDER` multi-token), `StockService` (search +
  imported marks, preview cache, import: lock, download, optional trim, `importFromSource`),
  `StockController`, `StockPreviewCache`.
- `pixabay/`: `PixabayClient` (unchanged), `PixabaySettingsService` (key), `PixabayProvider`
  (`search`, `resolve(type, id)`: the file URL, name, author, page; `previewFile(id)`).

**Preview cache.** Pixabay's CDN does not answer range requests reliably, so the old stream-through
preview could not seek. The API downloads the preview rendition once into
`os.tmpdir()/vgen-stock-previews/<provider>-<id>.mp4` (concurrent requests share one download) and
serves it with `Range` (`parseRange`). Files older than 24 h are removed (checked at most once an hour).
The temp folder also empties when the container restarts.

**Fragment import.** The import rendition is downloaded whole (the CDN cannot serve a part), then
`trimVideo` (`@vgen/media`: frame-accurate start, H.264 CRF 18, AAC kept, `+faststart`) cuts
`[startSec, min(endSec, duration)]`; the trimmed file is ingested, the download deleted. A fragment
is never deduplicated (every import is a new file); a whole-file import still returns the file
imported before. Its name says which part: `pixabay-123-sea-0m03s-0m08s.mp4`.

## Admin

- `lib/stock.ts`: `STOCK_SOURCES` (id, label, credit line), fragment helpers (`clampFragment`,
  `fragmentLabel`). `StockTileView` in `lib/ui-types.ts` replaces `PixabayTileView`.
- `api/stock.ts`, `queries/stock.ts`: search page, infinite search from a start page, import.
- Paging shared with the library: `ListPaging` type in `lib/ui-types.ts`; `MediaPickerPaging.vue`
  moves to `components/common/ListPaging.vue`; `composables/usePagingMode.ts` holds the
  pages → scroll switch (`page`, `startPage`, "Load more" adds the next page once the list has its
  first) for `useLibraryBrowser` and the stock browser.
- `composables/useStockBrowser.ts` (generic; options: provider, types, enabled, selected):
  filters, paging, tiles, preview (open, previous / next), `add(tile, fragment?)`.
- Components (`components/common/stock/`): `StockBrowser` (toolbar, grid, paging, "Jump to
  latest"), `StockToolbar`, `StockTile` (hover: preview button, "Add to library" button, a video
  plays and scrubs: `StockVideoScrub`), `StockPreviewDialog` (photo / video, previous / next,
  arrow keys, "Add to library"; videos: "Whole video" / "Fragment" with `StockVideoPlayer`).
- Media dialog: the stock tabs come from `STOCK_SOURCES`; "Add to library" there adds and selects
  the file. Media page: one button per source opens the same browser.

## Out of scope

- Unsplash itself (the interface is ready; it needs an API key setting and a provider module).
- A filmstrip under the fragment picker (stock videos have none before import).
- Cleanup of fragments nobody uses (the library's "Clean up unused" covers it).
