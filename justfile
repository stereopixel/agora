# Agora: peer-to-peer board games. See README.md and docs/plan.md.

set dotenv-load

wasm_bindgen := justfile_directory() / ".tools/bin/wasm-bindgen"

default:
    @just --list

# One-time: pinned wasm-bindgen CLI into ./.tools (must match the wasm-bindgen crate version),
# dependencies, and a .env with fresh development secrets if there is none.
setup:
    cargo install wasm-bindgen-cli --version 0.2.130 --locked --root .tools
    cd web && bun install
    cd server && bun install
    @test -f .env || (cd server && bun run src/dev-env.ts > ../.env && echo "wrote .env")

# Build the engine to wasm and generate JS bindings into the web app.
wasm profile="release":
    WASM_BINDGEN={{wasm_bindgen}} scripts/wasm.sh {{profile}}

# Render the sound packs (web/static/sfx) and music (web/static/music) from their recipes; needs
# ffmpeg. Commit the result. See docs/audio.md.
sfx:
    cd web && bun scripts/sfx/render.ts && bun scripts/sfx/music.ts

# Web dev server on localhost:5180 (rebuild wasm with `just wasm` after Rust changes). /api goes
# to `just api-dev`, which also hands out the relay credentials for `just turn`.
web-dev: wasm turn
    cd web && DEV_TURN=1 bun run dev

# Local TURN relay (coturn with short-lived credentials from /api/turn, UDP 3478) for
# development. Browsers hide their local addresses behind mDNS names that don't resolve without
# avahi, so two browsers on one machine can't connect directly; relaying through this fixes it.
# Unlike the deployed relay it may relay to loopback and LAN addresses. `just turn-stop` stops it.
turn:
    @docker rm -f agora-turn >/dev/null 2>&1 || true
    @docker run -d --rm --name agora-turn --network host \
        coturn/coturn:4.6.3 -n --listening-port=3478 --use-auth-secret \
        --static-auth-secret=${TURN_SECRET:-agora-dev-turn-secret} \
        --realm=agora.local --allow-loopback-peers --no-cli --no-tls --no-dtls \
        --min-port=49160 --max-port=49200 --log-file=stdout >/dev/null
    @echo "TURN relay on udp/3478"

turn-stop:
    docker stop agora-turn

# API dev server on localhost:4300 (needs postgres: `just db`).
api-dev:
    cd server && LOG_PRETTY=true bun --watch src/api.ts

# Postgres only, migrated, for local API development.
db:
    docker compose up -d postgres
    just migrate

# Applies server/sql migrations to the development database, and to `agora_test`.
migrate:
    docker compose build -q migration
    docker compose run --rm migration
    -docker compose exec -T postgres psql -qU agora -c 'create database agora_test' 2>/dev/null
    docker compose run --rm migration -database 'postgres://agora:agora@postgres:5432/agora_test?sslmode=disable' up

# Server integration tests (webhooks, purchases, tokens) against Postgres (`just db` first).
api-test:
    cd server && bun run test && bun run test:integration

# Everything (postgres, server, signaling, the art bucket on localhost:4390, web on
# localhost:4380), as production runs it: the painted art built here is published to the local
# bucket first, and the site loads it from there.
up: _art-local
    NODE_ENV=${NODE_ENV:-development} COMMIT_SHA=$(git rev-parse --short HEAD 2>/dev/null || echo dev) docker compose up --build -d

# Rehearse opening sales: the full stack with STORE=true on the Polar sandbox (needs the
# sandbox POLAR_ACCESS_TOKEN and POLAR_WEBHOOK_SECRET in .env). See docs/opening-sales.md.
up-sales: _art-local
    STORE=true POLAR_SERVER=sandbox NODE_ENV=${NODE_ENV:-development} COMMIT_SHA=$(git rev-parse --short HEAD 2>/dev/null || echo dev) docker compose up --build -d

# Show the shop with nothing behind it: the site and signaling only (no API, database or
# Polar), the shop played in each browser with demo coins (STORE=demo). Stop with `just down`.
up-demo: _art-local
    STORE=demo TURN=none COMMIT_SHA=$(git rev-parse --short HEAD 2>/dev/null || echo dev) docker compose up --build -d --no-deps web peer rustfs

down:
    docker compose down

# Start the local art bucket (localhost:4390) and publish every set built here to it, which pins
# them in web/src/lib/skins/art-sets.json for the web image.
_art-local:
    docker compose up -d --wait rustfs
    ART_S3_ENDPOINT=http://localhost:4390 ART_S3_KEY=${ART_S3_KEY:-agoradev} ART_S3_SECRET=${ART_S3_SECRET:-agoradevsecret} bun web/scripts/art-publish.ts publish

# A database backup now, into the `backups` volume (the backup service also takes one nightly).
backup:
    docker compose run --rm backup once

# Lists the backups in the `backups` volume.
backups:
    docker compose run --rm --entrypoint ls backup -lh /backups

# Puts a backup back (a file name from `just backups`), replacing what's in the database.
# Stop the server first (`docker compose stop server`) so nothing writes meanwhile.
restore file:
    docker compose run --rm --entrypoint pg_restore backup --clean --if-exists --no-owner -d agora /backups/{{file}}

logs *services:
    docker compose logs -f {{services}}

fmt:
    cargo fmt --all
    cd web && bun run format

# Everything CI runs.
check: wasm
    cargo fmt --all --check
    cargo clippy --workspace --all-targets -- -D warnings
    cargo test --workspace
    cd web && bun run check && bun run lint && bun run test && bun run build
    cd server && bun run typecheck && bun run test

# Build one skin of Marchwall's painted art from the kit (art/kit/README.md): clean the sheets, bake followers, compose every tile.
art-marchwall skin="storybook":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c sh -c 'python3 art/kit/guides.py && python3 art/kit/marchwall.py clean --skin {{skin}} && python3 art/kit/followers_marchwall.py --skin {{skin}} && python3 art/kit/compose_marchwall.py --web --skin {{skin}}'
    @echo 'now publish it: just art-publish marchwall/{{skin}}'

# Build Emberholm's painted parts for one skin: clean the sheets, then compose web/static/art/emberholm/<skin>/.
art-emberholm skin="storybook":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c sh -c 'python3 art/kit/guides_hex.py && python3 art/kit/emberholm.py clean --skin {{skin}} && python3 art/kit/compose_emberholm.py --skin {{skin}}'
    @echo 'now publish it: just art-publish emberholm/{{skin}}'

# Build Briarwood's painted parts for one skin: clean the sheets, then write web/static/art/briarwood/<skin>/ (and pilot.webp, the standard map drawn from them).
art-briarwood skin="storybook":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c sh -c 'python3 art/kit/guides_glade.py && python3 art/kit/briarwood.py clean --skin {{skin}} && python3 art/kit/compose_briarwood.py --skin {{skin}} --pilot'
    @echo 'now publish it: just art-publish briarwood/{{skin}}'

art-quayside skin="storybook":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c sh -c 'python3 art/kit/guides_quayside.py && python3 art/kit/quayside.py clean --skin {{skin}} && python3 art/kit/compose_quayside.py --skin {{skin}} --pilot'
    @echo 'now publish it: just art-publish quayside/{{skin}}'

art-taproom skin="storybook":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c sh -c 'python3 art/kit/taproom.py clean --skin {{skin}} && python3 art/kit/compose_taproom.py --skin {{skin}} --pilot'
    @echo 'now publish it: just art-publish taproom/{{skin}}'

art-driftwake skin="storybook":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c sh -c 'python3 art/kit/driftwake.py clean --skin {{skin}} && python3 art/kit/compose_driftwake.py --skin {{skin}} --pilot'
    @echo 'now publish it: just art-publish driftwake/{{skin}}'

# Mainline has no clean step: whole paintings, dyed as they are composed.
art-mainline skin="storybook":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c python3 art/kit/compose_mainline.py --skin {{skin}}
    @echo 'now publish it: just art-publish mainline/{{skin}}'

# Colossi: sheets not painted yet come from drawn stand-ins.
art-colossi skin="storybook":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow p.cairosvg])' -c sh -c 'python3 art/kit/standins_colossi.py && python3 art/kit/compose_colossi.py --skin {{skin}}'
    @echo 'now publish it: just art-publish colossi/{{skin}}'

# Hedgerow: 170 birds, twelve to a sheet. Sheets not painted yet are drawn as stand-ins.
art-hedgerow skin="storybook":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c python3 art/kit/hedgerow.py build --skin {{skin}}
    @echo 'now publish it: just art-publish hedgerow/{{skin}}'

# Measure a game's art sets against the free one: its own place, traced lines, seat colours (docs/art-sets.md).
art-judge game *sets:
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c python3 art/kit/judge.py {{game}} {{sets}}

# Publish painted art sets (`<game>/<set>`; none: every set built here) to the deployment's art
# bucket and pin them in web/src/lib/skins/art-sets.json; commit that file. Keys and endpoint
# from art/.env.publish (docs/deploy.md, "Painted art").
art-publish *sets:
    set -a; [ ! -f art/.env.publish ] || . ./art/.env.publish; set +a; bun web/scripts/art-publish.ts publish {{sets}}

# Every set the manifest pins is readable from the deployment's art origin (ART_ORIGIN in art/.env.publish).
art-check:
    set -a; [ ! -f art/.env.publish ] || . ./art/.env.publish; set +a; bun web/scripts/art-publish.ts check

# Download painted art sets (default: every one the manifest pins) into web/static/art, for a
# fresh clone's dev server, from ART_ORIGIN (art/.env.publish, or set it).
art-pull *sets:
    set -a; [ ! -f art/.env.publish ] || . ./art/.env.publish; set +a; bun web/scripts/art-publish.ts pull {{sets}}

# Cut a skin's interface props (art/kit/src/ui/<skin>/sheet-40-ui-props.*) into web/static/art/ui/<skin>/.
art-ui skin="steampunk":
    nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [p.numpy p.scipy p.pillow])' -c python3 art/kit/ui_props.py --skin {{skin}}

# Write the image-generator prompts for one game's skin (art/kit/brief/<game>-<skin>.md).
art-brief game="marchwall" skin="storybook":
    python3 art/kit/brief.py {{game}} {{skin}}
