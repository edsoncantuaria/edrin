# Imagem de produção do Brio (build standalone). Um processo, SQLite em /data.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

# Runtime enxuto: node sem simbolos de depuracao e sem npm/corepack/yarn (nada deles roda aqui dentro)
FROM node:24-alpine
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 BRIO_DB=/data/brio.db BRIO_OUTBOX=/data/outbox.log
RUN apk add --no-cache binutils \
    && strip --strip-all /usr/local/bin/node \
    && apk del binutils \
    && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
              /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn* /usr/local/bin/docker-entrypoint.sh
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --chmod=755 docker/demo-entrypoint.sh docker/demo-entrypoint.sh
COPY scripts/seed.mjs scripts/seed.mjs
COPY docker/demo-wipe.mjs docker/demo-wipe.mjs
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
ENTRYPOINT ["docker/demo-entrypoint.sh"]
CMD ["node", "--max-old-space-size=128", "server.js"]
