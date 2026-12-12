# Plan: production mode on the Intel laptop

Status: not started. Optional: dev mode is good enough for the work today. Pick it up when the
admin feels slow, or together with [remote access](remote-access.md) (over the internet the dev
server may load slowly).

## Goal

The laptop that only assembles and renders videos runs the built images instead of the dev
servers: the admin loads a few compressed files instead of many separate modules. Render speed is
not expected to change. The development laptop stays in dev mode.

## Why `make prod-up` is not enough today

- It is a separate stack (`vgen-prod`) with its own empty volumes: no projects, media or presets.
- It uses port 8080 and does not publish the API. Browser drafts belong to the address
  (`:5173`), and the `assemble-videos` scripts call the API on `:3800`.
- The images run as the `node` user, but the dev stack wrote the media volume as root: uploads
  and renders would fail.
- nginx takes at most 400 MB per request; the API allows 1 GB per file (`MAX_UPLOAD_MB`).

## Steps

1. **Compose**: run the production images on the dev stack's volumes, on ports 5173 and 3800. Only
   one of the two modes runs at a time.
2. **File rights**: the media volume is writable in both modes, also after switching back.
3. **nginx**: the body limit fits `MAX_UPLOAD_MB`; large uploads do not time out.
4. **Makefile**: one command to update (build, then restart; the old version works during the
   build) and one to return to dev mode.
5. **Test** on the development laptop with a copy of the data.
6. **Switch the Intel laptop**: no active renders, a database dump first, then check the pages, an
   upload, a render and the live progress.
7. **Docs**: `development.md`; the update steps for the Intel laptop.

## Done when

- The same projects, media, presets and browser drafts are there at the same address.
- A file close to 1 GB uploads, and a render finishes with the same picture as in dev mode.
- The scripts work with the API on `:3800` as before.
- Returning to dev mode is one command and loses nothing.

## Cost

Code no longer reloads after `git pull`: every update needs a build (some minutes on the i7).
