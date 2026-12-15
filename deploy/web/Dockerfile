# Built from the repo root: docker build -f deploy/web/Dockerfile .

# ---- engine: Rust → wasm + JS bindings ----
FROM rust:1.98-slim AS engine
WORKDIR /src
RUN rustup target add wasm32-unknown-unknown && \
    cargo install wasm-bindgen-cli --version 0.2.130 --locked
COPY Cargo.toml Cargo.lock rust-toolchain.toml ./
COPY crates ./crates
COPY scripts/wasm.sh ./scripts/wasm.sh
RUN scripts/wasm.sh release /out wasm-bindgen

# ---- web: static SvelteKit build (prerender runs on Node, which bun picks up) ----
FROM oven/bun:1 AS web
COPY --from=node:22-slim /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY web/package.json web/bun.lock ./
RUN bun install --frozen-lockfile
COPY web ./
# the demo shop (STORE=demo) prices from the server's list, imported as ../server/…
COPY server/store-prices.json /server/store-prices.json
COPY --from=engine /out ./src/lib/engine/pkg
ARG COMMIT_SHA=""
ENV COMMIT_SHA=$COMMIT_SHA
RUN bun run build

# ---- serve: nginx (static files, /api and /peerjs proxies, runtime /config.js) ----
FROM nginx:1.27-alpine
COPY deploy/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/web/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY deploy/web/40-agora-config.sh /docker-entrypoint.d/40-agora-config.sh
RUN chmod +x /docker-entrypoint.d/40-agora-config.sh
COPY --from=web /app/build /usr/share/nginx/html
ENV SIGNALING=self \
    PEER_UPSTREAM=peer:9000 \
    API_UPSTREAM=server:4300 \
    ICE_SERVERS="" \
    TURN=api \
    ENTITLEMENT_KEYS="[]" \
    STORE=false \
    RELAY_ONLY=false
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/healthz || exit 1
