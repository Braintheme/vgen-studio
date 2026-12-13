# Plan: remote access to the admin

Status: done (2026-12-13). Steps 1–4 in code; step 5 set up on the render laptop with the
"Step 5 runbook" below (written for Claude Code with a browser, the owner at hand; dashboard
paths as of December 2026). Checked: login gate, a video over 100 MB from a phone, a render.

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

## Step 5 runbook: Cloudflare setup

For Claude Code driving a browser, with the owner at hand. Do the steps in order. **The login
(Access) goes up before the tunnel**: the app has no login of its own, so the address must never
answer without one, not even for a minute.

### Rules for this work

- The owner logs in to Cloudflare himself (password, 2FA, e-mail codes). Do not type passwords.
- Stop and ask the owner when Cloudflare asks for a payment method, a plan choice, or anything
  not described here. Zero Trust Free (up to 50 users) is enough; nothing here is paid.
- The tunnel token is a secret: do not show it in the chat, in logs or in commands that print it.
  It goes into `.env` only (git-ignored).
- Do not change DNS records, SSL modes or other settings of the domain beyond what is listed.
- The tunnel runs on the **render laptop** (the machine that keeps the data and renders), not on
  the development laptop. Its SSH address and repo folder: ask the owner, or see Claude's memory.

### A. Before the browser

1. Ask the owner: the domain in Cloudflare to use, and the host name for the admin (e.g.
   `vgen.<domain>`); the e-mail address(es) allowed to log in. If the domain is not on Cloudflare
   yet, stop: moving a domain's DNS is the owner's decision.
2. Check that the render laptop has this code: its checkout of `main` contains
   `apps/api/src/media/media-uploads.service.ts` and the `tunnel` service in
   `docker-compose.yml`. If not, the changes must be merged to `main` first (automatic updates
   then pull them within ~2 minutes); ask the owner.

### B. Access: the login (first)

1. Open https://one.dash.cloudflare.com (Zero Trust) → Get started. On first use Cloudflare asks
   for a plan: **Zero Trust Free**. Its checkout page shows the card on file and two boxes (terms,
   charges over the free limits): the owner ticks them and activates, not Claude. Cloudflare then
   gives the team a random name (`raspy-base-87ba`); rename it if the owner chose one: Settings →
   Team domain → Edit (the login page becomes `<team>.cloudflareaccess.com`).
2. Integrations → Identity providers: **One-time PIN** must be listed (a code by e-mail, no
   password to keep). On a new account only "Cloudflare" was: Add an identity provider →
   One-time PIN (no form, it is added at once).
3. Access controls → Applications → Create new application → Self-hosted and private →
   **Public DNS** → Continue:
   - Destinations, Public hostnames: subdomain + domain from A.1 (the whole host, path empty: the
     API under `/api` must be covered too).
   - Access policies → Create new policy (step 4).
   - Authentication: turn off "Accept all available identity providers", choose **One-time PIN**
     ("Apply instant authentication" turns on by itself: no provider choice screen). The list may
     not show a provider added in step 2 until the page is reloaded: then create the application
     first and set this in the application afterwards.
   - Details: name `vgen`, Session Duration `1 month` (the phone stays logged in).
4. Policy: name `owner`, action **Allow**, include **Emails** = the addresses from A.1. No other
   rules, no "Bypass", no "Everyone".
5. Create. The application must be listed with the host name. `curl -sI https://<host name>` now
   gives a `302` to `<team>.cloudflareaccess.com` even before the tunnel (when the domain already
   answers for that name, e.g. a wildcard record).

### C. Tunnel

1. Tunnels moved out of Zero Trust: account dashboard → **Networking → Tunnels** → Create Tunnel.
   Name: `vgen`.
2. Operating System: **Docker**. The page shows a truncated `docker run … --token <long string>`
   command with a copy button. Do not read or zoom into it. Click copy, then on this machine pipe
   the clipboard into a small script that takes the value after `--token` and appends it to the
   render laptop's `.env` over SSH (step D.1), printing only `grep -c`; clear the clipboard after.
   Do not run the command shown (the stack runs `cloudflared` itself).
3. "Continue" stays disabled until the tunnel connects: do step D now, then Continue.
4. The tunnel → Routes → Add route → **Published application**:
   - Subdomain + Domain: the same host name as in B.3 (the domain list starts on the account's
     first domain: pick the right one).
   - Service URL: **`http://admin:5173`** (the admin's service name inside the docker network).
   - Path and additional settings: none.
5. Add route. The list may stay empty until reloaded. Cloudflare adds the DNS record itself; it
   wins over a wildcard record of the domain. The tunnel's log shows
   `Updated to new configuration … "hostname":"<host name>", "service":"http://admin:5173"`.

### D. The render laptop

Over SSH, in the repo folder of the render laptop (`docker` and `make` need OrbStack's path:
`export PATH="$HOME/.orbstack/bin:$PATH"`; use `ssh -4`: the `.local` name also resolves to an
IPv6 link-local address that answers "No route to host"):

1. Edit `.env` (copy the block from `.env.example` if it is missing):
   ```
   CLOUDFLARE_TUNNEL_TOKEN=<token from C.2>
   ADMIN_PUBLIC_HOST=<host name>
   COMPOSE_PROFILES=tunnel
   ```
   Write the token without echoing it (e.g. an editor, or a script reading it from the
   clipboard); check with `grep -c '^CLOUDFLARE_TUNNEL_TOKEN=.\+' .env` (prints 1), not by printing it.
2. No render running (`GET /api/v1/renders?status=rendering` and `?status=queued` are empty), then
   `make up` and `make restart s=admin` (Vite reads `ADMIN_PUBLIC_HOST` at start).
3. `make logs s=tunnel`: "Registered tunnel connection" lines (usually 4). In the dashboard the
   tunnel shows **Healthy**.

### E. Domain settings that touch the app

In the domain's dashboard (not Zero Trust), for this host name only, through a Configuration Rule
(Rules → Overview → Create rule → Configuration Rule; field `Hostname`, operator `equals`, value
the host name; expression `(http.host eq "<host name>")`). Under "Then the settings are…" press
"+ Add" next to each; the switch appears off, which is what is wanted. Then Deploy.

- Rocket Loader: **off** (it rewrites scripts; the admin's modules break).
- Email Obfuscation: **off**.

WebSockets (Network) are on by default; leave them on (the dev server's reload uses one).

### F. Checks

1. `curl -sI https://<host name>` from any machine: a `302` to `…cloudflareaccess.com`, never `200`.
   Also `curl -sI https://<host name>/api/v1/health`: the same `302`.
2. A private browser window: the address shows the Cloudflare login; a wrong e-mail gets no code.
3. After the login: the admin loads, pages open, the Renders page shows live progress.
4. Upload from a phone over the mobile network (Wi-Fi off): a video over 100 MB. The bar fills,
   stays full while the server processes it, the file appears in the library with a filmstrip.
5. Render a project with that video; download the result.
6. On the local network the admin (`http://<name>.local:5173`) and the API scripts work as before.

### F2. The render laptop after a reboot

The tunnel is only as available as the laptop. Done on the render laptop (2026-12-13), tested by
two reboots (everything back in about 2 minutes, no hands): see development.md "Render laptop
after a reboot".

### G. Turning it off

- For a while: comment out `COMPOSE_PROFILES` in `.env`, then `docker compose stop tunnel`.
- For good: also delete the tunnel and the Access application in Zero Trust and the CNAME record.

## Done when

- A video over 100 MB uploads from a phone over a mobile network and renders.
- A dropped connection costs one part, not the whole file.
- The address shows nothing without a login.
- Uploads on the local network and the scripts work as before.

## Decided

- Dev images on the home machine for now; [production mode](production-mode.md) when the first
  load over the internet is too slow.
- The tunnel is on through `.env` (`COMPOSE_PROFILES=tunnel`), not a make command: automatic
  updates run `make down` + `make up` and keep it.
- Videos always go in parts (their processing can take longer than the proxy waits); photos and
  audio up to 64 MB in batches.
- The "processing" state: the progress bar stays full while the server processes the file (as
  before on the local network); no separate label.

## Open

- A stock video import (`POST /stock/:provider/import`) downloads and processes the video inside
  the request: a long clip can pass the proxy's ~100 s (see backlog).
