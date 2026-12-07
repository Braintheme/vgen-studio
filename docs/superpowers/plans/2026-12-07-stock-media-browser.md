# Stock media browser Implementation Plan

**Goal:** Stock search with the library's paging, preview before import, hover scrubbing, fragment
import of videos, one interface for every stock provider.

**Spec:** docs/superpowers/specs/2026-12-07-stock-media-browser-design.md

## Global Constraints

- pnpm only; run through `make`; `make lint`, `make test`, `make admin-check` pass.
- Code, comments and UI copy in English. Admin layers per `apps/admin/eslint.layers.js`; files ≤ 200 lines.
- No git commands, no commits.
- The library picker behaves as before (paging refactor only).

## Review Focus

- Whole-file dedup must ignore fragment imports; fragment imports never return an older file.
- Preview cache: two requests for one video share one download; a failed download leaves no file.
- Range requests on the preview (seeking in the tile and in the dialog).
- Paging: filters reset to page 1; "Load more" keeps the current page on top.

---

### Task 1: Shared contract

`packages/shared/src/api/stock.ts` (replaces `pixabay.ts`), `api/index.ts`, `api/media.ts`.
Tests: fragment schema (order, minimum length), import request (fragment only for videos).

### Task 2: `trimVideo` in `@vgen/media`

`packages/media/src/video.ts` (+ test of the ffmpeg arguments).

### Task 3: API

- `stock/stock-provider.ts`, `stock/stock.service.ts`, `stock/stock-preview-cache.ts`,
  `stock/stock.controller.ts`, `stock/stock.module.ts`.
- `pixabay/pixabay.provider.ts`, `pixabay/pixabay-settings.service.ts`, controller keeps settings only.
- `media.repository.findBySource`: whole files only (`meta.source.fragment` absent).
- Tests: provider mapping, service import (dedup, fragment trim + no dedup, lock), preview cache.

### Task 4: Admin data layer

`lib/stock.ts` (+ test), `lib/ui-types.ts`, `api/stock.ts`, `queries/stock.ts`, `queries/keys.ts`,
`composables/usePagingMode.ts`, `useLibraryBrowser.ts` on it, `composables/useStockBrowser.ts`.

### Task 5: Admin components and screens

`components/common/ListPaging.vue` (moved), `components/common/stock/*`, `MediaPickerDialog.vue`
(stock tabs), `ComposeWorkspace.vue`, `useMediaPicker.ts`, Media page (`MediaStockDialog.vue`,
`useMediaStock.ts`, `MediaView.vue`).

### Task 6: Docs, checks

`docs/architecture.md`, `docs/frontend.md`, `CLAUDE.md`; `make lint`, `make test`,
`make admin-check`; a browser check of the dialog (paging, preview, scrub, fragment import).
