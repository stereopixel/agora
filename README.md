# Agora

Board games with friends, played peer to peer in the browser.

- Games run in every player's browser over WebRTC.
- Hidden information, such as hands and tickets, stays hidden from everyone, the host included, through mental-poker cryptography.
- A small server handles signaling, and later accounts and cosmetic purchases. It never takes part in a game.

The full design and roadmap are in [docs/plan.md](docs/plan.md).

## Layout

| Path | What |
|---|---|
| `crates/agora_core` | Engine core: `Game` trait, zones/cards, knowledge, rule helpers |
| `crates/agora_crypto` | ElGamal/ristretto255 mental poker, proofs, beacon, signatures |
| `crates/agora_protocol` | Wire protocol, signed log, `PROTOCOL_VERSION` |
| `crates/agora_wasm` | wasm-bindgen table classes (one per game) loaded by the web app |
| `crates/agora_sim` | In-process multi-peer simulator for tests |
| `crates/games/*` | One crate per game |
| `web/` | SvelteKit static SPA (Svelte 5, Tailwind 4) |
| `server/` | Bun + Hono + Kysely API (health endpoints only for now) |
| `deploy/web/` | Web image: wasm build → static build → nginx (with `/peerjs` and `/api` proxies) |

## Getting started

You need Rust (the toolchain is pinned in `rust-toolchain.toml`), Bun, `just` and Docker.

```sh
just setup      # pinned wasm-bindgen CLI into ./.tools, bun installs
just web-dev    # builds the engine wasm, then http://localhost:5180
just check      # everything CI runs
just up         # whole stack in Docker: http://localhost:4380
```

Locally, the web app uses PeerJS's public broker (`web/static/config.js`). The Docker image rewrites `/config.js` at startup from two variables:
- `SIGNALING`: `self` or `cloud`;
- `ICE_SERVERS`.

| Port | Service |
|---|---|
| 5180 | web dev server |
| 4300 | API |
| 4380 | web container (nginx) |
| 5434 | Postgres |

To play locally with friends on other machines, the public PeerJS broker is enough. For a fully local setup (or `bun run e2e`), run a PeerJS server (`cd web && bunx peerjs --port 9000`) and set `signaling: 'self'` in `web/static/config.js`; the dev server proxies `/peerjs` to `PEER_PORT` (default 9000). A host can fill seats with bots from the lobby.

## Deploying

`compose.yml` deploys as-is on Dokploy: point a domain at service `web`, port 80. The full runbook (server, firewall, TURN, settings, backups, checks, updates) is [`docs/deploy.md`](docs/deploy.md); opening sales later is [`docs/opening-sales.md`](docs/opening-sales.md).
