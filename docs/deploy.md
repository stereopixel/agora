# Deploying

From a blank server to a live site with the TURN relay, backups and health checks, on [Dokploy](https://dokploy.com). Sales stay off: opening them later is [`opening-sales.md`](opening-sales.md).

The stack is `compose.yml`, unchanged:

| Service | Does |
|---|---|
| `web` | nginx serving the site, `/config.js`, and proxying `/api` and `/peerjs`. The only one with a domain. |
| `server` | the API: relay credentials, and accounts and payments once sales open. |
| `peer` | PeerJS signaling: introduces browsers to each other. |
| `coturn` | the TURN relay, for players who can't connect directly or who hide their address. |
| `postgres`, `migration`, `backup` | the database, its schema on every start, and nightly dumps. |

Games never touch the server: they run between the players' browsers.

## 1. Server

- **Size:** 2 vCPU, 2 GB RAM and 20 GB disk is plenty to start. The relay is the part that grows, with players who need it.
- **Network:** a public IPv4 address (coturn hands it to browsers).
- **Dokploy:** install it (`curl -sSL https://dokploy.com/install.sh | sh`), open its panel on port 3000, and create the admin account.

## 2. DNS

Point an A record for the site at the server, e.g. `play.example.com`. TURN uses the same name.

## 3. Firewall

Open only these:

| Port | For |
|---|---|
| 80, 443 TCP | the site (Traefik, from Dokploy) |
| 3478 UDP and TCP | TURN |
| 49160–49400 UDP | TURN relay traffic (`--min-port`/`--max-port` in `compose.yml`) |
| 22 TCP | SSH |
| 3000 TCP | the Dokploy panel (or close it and use an SSH tunnel) |

Everything else in the stack binds to `127.0.0.1` or stays on Docker's network.

## 4. Create the app

In Dokploy: **Create project → Compose**, source **Git**, this repository, branch `main`, compose path `compose.yml`.

## 5. Settings

Under the app's **Environment**, set the variables below. Generate the secrets on any machine:

```sh
openssl rand -hex 24                 # POSTGRES_PASSWORD
openssl rand -hex 32                 # BETTER_AUTH_SECRET
openssl rand -hex 32                 # TURN_SECRET
cd server && bun run keygen          # ENTITLEMENT_KID, ENTITLEMENT_KEY, ENTITLEMENT_KEYS
```

**Required:**

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` (the default in `compose.yml`) |
| `PUBLIC_URL` | `https://play.example.com` |
| `POSTGRES_PASSWORD` | the generated one. Production refuses fewer than 16 characters. |
| `BETTER_AUTH_SECRET` | the generated one |
| `TURN_SECRET` | the generated one (at least 32 characters) |
| `TURN_URLS` | `turn:play.example.com:3478?transport=udp,turn:play.example.com:3478?transport=tcp` |
| `COMPOSE_PROFILES` | `turn` (runs coturn) |
| `ENTITLEMENT_KID`, `ENTITLEMENT_KEY`, `ENTITLEMENT_KEYS` | from `bun run keygen` |
| `OPERATOR_NAME`, `OPERATOR_EMAIL`, `OPERATOR_ADDRESS` | who runs the site, shown on `/imprint` and `/privacy`. Address lines are separated by `;`. |

**Optional, with their defaults:**

| Variable | Default | |
|---|---|---|
| `STORE` | `false` | sales; see [`opening-sales.md`](opening-sales.md). `demo`: the shop runs in each browser with free demo coins and nothing charged, no API or database needed (`just up-demo` locally; `compose.prod.yml` accepts it too) |
| `SKINS_OPEN` | `true` | `true`: every skin is free to use for everyone, owned or not (before launch, and in the demo shop). `false`: paid skins need their item; set it when sales open |
| `RELAY_ONLY` | `false` | `true` routes every player through the relay, so nobody ever sees another's address (slower, more relay traffic). Otherwise each player chooses in Settings. |
| `SIGNALING` | `self` | `cloud` uses the PeerJS public broker instead of `peer` |
| `TURN` | `api` | `none` turns the relay off (players behind strict networks then can't connect, and nobody can hide their address) |
| `TURN_TTL` | `3600` | seconds a relay password lasts |
| `PROXY_HOPS` | `1` | leave it: nginx works out the player's address, also behind Traefik |
| `BACKUP_KEEP_DAYS`, `BACKUP_EVERY_HOURS` | `14`, `24` | |
| `LOG_LEVEL` | `info` | |

The API refuses to start in production with dev-grade settings and says which ones, so check the `server` log after the first deploy.

## 6. Domain and TLS

Under **Domains**: host `play.example.com`, service **`web`**, port **80**, HTTPS on with Let's Encrypt. Traefik terminates TLS, and nginx inside `web` sends HSTS.

## 7. First deploy and checks

Press **Deploy**. The first build compiles the game engines to WebAssembly and takes a few minutes. Then:

```sh
curl -s https://play.example.com/healthz            # ok
curl -s https://play.example.com/api/readyz         # {"ok":true,"db":true}
curl -sI https://play.example.com/ | grep -iE 'strict-transport|x-frame|content-security'
curl -s https://play.example.com/config.js          # your operator details, store: false
curl -s -o /dev/null -w '%{http_code}\n' https://play.example.com/store    # 404 while sales are off
```

In a browser:

1. Open `/network`: it should find a **relayed** route. If not, check the firewall and `TURN_URLS`.
2. Host a table on one device and join from a phone **on mobile data** (a different network), then play a hand. Turn on "Hide my IP address" in Settings on one of them and play again.
3. Read `/privacy` and `/imprint`: your details, no placeholders.

**Uptime monitoring:** point any monitor (Dokploy's, Uptime Kuma, a hosted one) at `https://play.example.com/api/readyz`. It answers 503 when the database is down.

## 8. Backups

The `backup` service dumps the database every night into the `backups` volume and keeps 14 days. That only covers mistakes, not losing the server, so **copy the volume off the machine**: in Dokploy, **Volume Backups** on `backups` to an S3-compatible bucket (or a nightly `rsync` of `/var/lib/docker/volumes/<project>_backups`).

The database only holds accounts and purchases, so it's empty until sales open. Back it up from day one anyway.

**Restore drill** (do it once, before you need it). From the app's directory on the server:

```sh
just backups                          # lists the dumps
docker compose stop server
just restore agora-20261129-030000.dump
docker compose start server
```

Without `just`, the commands are in the `justfile`'s `backup`, `backups` and `restore` recipes.

## 9. Updates and rollback

- **Update:** push to `main`, then **Deploy** (or turn on auto-deploy). `migration` runs pending migrations before the API starts.
- **Protocol changes:** everyone at a table must run the same protocol version and engine build. After any deploy that changes the engines or bumps `PROTOCOL_VERSION`, a player who reloads mid-game gets the new version and can't rejoin a table still running the old one. Deploy at a quiet hour.
- **Roll back:** redeploy the previous commit from Dokploy's deployment list. A migration only rolls back by hand: `docker compose run --rm migration -database "postgres://agora:$POSTGRES_PASSWORD@postgres:5432/agora?sslmode=disable" down 1`.
- **Rotating secrets:**
  - `TURN_SECRET`: change it and redeploy. Passwords already handed out stop working, and tables reconnect with fresh ones.
  - The entitlement key: `bun run keygen` with a new `kid`, keep the old public key in `ENTITLEMENT_KEYS` for 7 days.

## 10. Opening sales

When it's time: [`opening-sales.md`](opening-sales.md).

## Optional: TURN over TLS

Some networks only allow HTTPS. A relay on `turns:` port 5349 (TLS over TCP) reaches them too:

1. Get a certificate for the TURN name. Traefik's Let's Encrypt certificate lives in Dokploy's `acme.json`; a separate `certbot certonly --standalone` is simpler.
2. In `compose.yml`'s `coturn` command, replace `--no-tls` with `--tls-listening-port=5349 --cert=/certs/fullchain.pem --pkey=/certs/privkey.pem`, and mount the certificate directory at `/certs`.
3. Open 5349 TCP, and add `turns:play.example.com:5349?transport=tcp` to `TURN_URLS`.

Renew the certificate and restart coturn before it expires.

## Test deployment (no database)

For testing with people you know: `compose.prod.yml` runs only `web`, `peer` (signaling), `coturn` (relay) and `rustfs` (the art bucket, see "Painted art" below). There is no API or database, so no accounts or sales, and nothing is saved. Sections 4–7 above don't apply to it.

1. **Image:** [`images.yml`](../.github/workflows/images.yml) builds `ghcr.io/stereopixel/agora-web` on every push to `main` that changes it. Wait for that run before deploying, or the server pulls the previous image. While the package is private, add `ghcr.io` under Dokploy's **Registry** with a GitHub token that has `read:packages`.
2. **Server, DNS, firewall:** sections 1–3, but the relay listens on `TURN_PORT` (3480), not 3478: open 3480 UDP and TCP instead.
3. **App:** **Create project → Compose**, this repository, branch `main`, compose path `compose.prod.yml`. Domain: service **`web`**, port **80**, HTTPS on.
4. **Environment:**

   | Variable | Value |
   |---|---|
   | `TURN_HOST` | the server's public IPv4, or a DNS-only name for it (required). A name proxied by Cloudflare doesn't work: the proxy doesn't forward TURN |
   | `TURN_PASSWORD` | `openssl rand -hex 24` (required; no quotes or colons) |
   | `TURN_USER` | optional, `agora` |
   | `TURN_PORT` | optional, `3480`; the firewall must allow it, UDP and TCP |
   | `RELAY_ONLY` | optional, `false` |
   | `OPERATOR_NAME`, `OPERATOR_EMAIL`, `OPERATOR_ADDRESS` | optional here; `/imprint` and `/privacy` show placeholders without them |
   | `ART_S3_KEY`, `ART_S3_SECRET` | the bucket's keys: `openssl rand -hex 16` and `openssl rand -hex 32` (required) |
   | `WEB_TAG` | optional, `latest`; `sha-<full commit>` rolls back to that build |

5. **Art:** publish the sets the build pins before the first deploy, and whenever they change ("Painted art" below).
6. **Check:** `/healthz` answers `ok`, `/network` finds a **relayed** route, and `just art-check` passes.

The relay password is in `/config.js`, so anyone who can open the site can use your relay's bandwidth. Change `TURN_PASSWORD` and redeploy to cut them off. Before opening the site to strangers, deploy `compose.yml` instead, whose relay passwords are short-lived.

## Painted art

The painted art sets (`web/static/art/<game>/<set>/`, 25–50 MB each, built by `just art-<game> <set>`) are in neither git nor the web image. They live in an S3 bucket, `agora-art`, which the `rustfs` service runs ([RustFS](https://rustfs.com), S3-compatible). Browsers load them from the site itself: `web`'s nginx passes `/art-sets/…` on from the bucket, so the art needs no domain of its own.

- **Bucket:** the image's entrypoint creates the bucket at every start, with ACLs blocked and a policy that lets anyone read a file but not list, upload or delete (`deploy/rustfs/bootstrap/`). Its S3 port, 4390, is bound to the server's loopback only.
- **Layout:** each set goes to `<game>/<set>/<hash>/…`, the hash taken over its content. A published folder never changes, so browsers keep its files for a year (`Cache-Control: immutable`, set on upload), and pages still open on an older build keep loading theirs.
- **The proxy** (`deploy/web/nginx.conf`) passes on GET and HEAD for a file in a pinned folder, `/art-sets/<game>/<set>/<hash>/<file>`, and nothing else: listings, the bucket root and `..` get the site's 404, and other methods a 403. `ART_UPSTREAM` (default `rustfs:9000`) names the bucket's server.
- **The pin:** `web/src/lib/skins/art-sets.json` names the hash of every set. The build uses it, and a test fails if a skin names a set that isn't pinned. Unit tests never compare the art built here with the pin: a set rebuilt but not yet published is normal while you work on it. `just art-check` reports one before a deploy.
- **The site:** `ART_ORIGIN` (default `/art-sets`, written into `/config.js`) is where pictures load from.

**Publishing** from your machine, over an SSH tunnel to the bucket's loopback port (`ssh -N -L 4390:127.0.0.1:4390 <server>`, left open meanwhile). Put this in `art/.env.publish` (gitignored):

```sh
ART_S3_ENDPOINT=http://localhost:4390
ART_S3_KEY=…            # the deployment's ART_S3_KEY
ART_S3_SECRET=…         # and ART_S3_SECRET
ART_ORIGIN=https://<domain>/art-sets
```

1. `just art-<game> <set>` builds the set.
2. `just art-publish <game>/<set>` uploads it (with no sets named, every set built here) and pins its hash.
3. Commit `art-sets.json` with the code, push, then deploy.

`just art-check` reads every pinned file from `ART_ORIGIN`, the way a browser does, and fails on a set built here that differs from its pin. On a fresh clone, `just art-pull` downloads the pinned sets into `web/static/art/` for the dev server.

**Locally**, `just up` runs the same: a `rustfs` with its S3 port on `localhost:4390` (dev keys `agoradev`/`agoradevsecret`), every set built here published to it first, and the site on `localhost:4380` loading art from `/art-sets`. The dev server (`just web-dev`) needs no bucket: it serves the sets from `web/static/art/`.

**Moving to R2 and a CDN** changes settings only. Create the bucket with a custom domain (`art.<domain>`) and public reads, point `art/.env.publish` at it (`ART_S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com`, `ART_S3_REGION=auto`, an R2 token's keys, `ART_ORIGIN=https://art.<domain>`), run `just art-publish`, then set the web service's `ART_ORIGIN=https://art.<domain>` and drop the `rustfs` service. The container adds that host to the pages' CSP `img-src` at start.

**Old versions** stay in the bucket after a set is rebuilt. Delete a `<game>/<set>/<hash>/` folder once no deployed build pins it.

## What lives where

- **Browser caching:** `/_app/immutable/` and the art bucket's files are kept for a year; other `/art/` files for a day, then served from the cache while nginx is re-checked; pages and `/config.js` are always re-checked.
- **Logs:** every service's logs rotate at 3 × 10 MB (`x-logging` in `compose.yml`). nginx's request log records no addresses.
- **Data:**
  - the `pgdata` volume holds the database;
  - the `backups` volume holds the dumps;
  - the `artdata` volume holds the art bucket; it can always be published again from the art kit;
  - nothing else is stateful: tables live in players' browsers.
