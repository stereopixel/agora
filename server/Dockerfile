FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

FROM oven/bun:1-slim
WORKDIR /app
RUN groupadd -r -g 1001 app && useradd -r -u 1001 -g app -s /sbin/nologin app
COPY --from=build /app/node_modules ./node_modules
COPY --chown=app:app . .
USER app
EXPOSE 4300
# Ready means the database answers too (an unhealthy API shows in `docker compose ps`).
HEALTHCHECK --interval=30s --timeout=3s CMD bun -e "fetch('http://127.0.0.1:4300/readyz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["bun", "run", "src/api.ts"]
