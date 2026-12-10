# Plan: remote access to the admin

Status: not started.

## Goal

Open the admin from a phone or another computer over the internet, upload media and render.
Rendering and data stay on the home machine.

## Approach

A Cloudflare Tunnel to the admin, with a login in front of it (Cloudflare Access). The app has no
login of its own, so it must never be reachable without one.

Two limits of the proxy shape the work:

- one request body is at most 100 MB;
- a request with no response for about 100 s is cut off, and videos are processed inside the
  upload request today.

## Steps

1. **API**: chunked upload (start, send parts, finish, read the status). A part can be sent again.
   Assembly and media processing run in the background. Abandoned uploads are cleaned up.
   `POST /media` stays for scripts.
2. **Admin**: large files go in parts, with retry of a failed part and a "processing" state. Small
   files go in batches limited by total size, not only by count.
3. **Docker**: an optional tunnel service, off by default. Its token and the public host name come
   from `.env`; the dev server accepts that host name.
4. **Tests and docs**: parts, retry, assembly, cleanup; `architecture.md` and `development.md`.
5. **Setup**: turn on the login first, then publish the address.

## Done when

- A video over 100 MB uploads from a phone over a mobile network and renders.
- A dropped connection costs one part, not the whole file.
- The address shows nothing without a login.
- Uploads on the local network and the scripts work as before.

## To decide

- Dev or production images on the home machine (the dev server may load slowly over the internet).
