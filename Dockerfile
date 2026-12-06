# Imagem de produção do Brio (build standalone). Um processo, SQLite em /data.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

# Standalone sem sharp/@img: o Brio não usa next/image, então o otimizador de imagens não roda.
RUN rm -rf .next/standalone/node_modules/sharp .next/standalone/node_modules/@img \
    && find .next/standalone/node_modules -type f \( -name '*.d.ts' -o -name '*.map' -o -name '*.md' \) -delete

# Runtime: Alpine com o Node 24 dos pacotes, bem menor que node:24-alpine (strip do binário
# numa camada nova duplicava o node na imagem). icu-data-full: valores e datas saem em pt-BR
# no servidor (SSR e PDF), que o ICU reduzido não cobre.
FROM alpine:3.24
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 BRIO_DB=/data/brio.db BRIO_OUTBOX=/data/outbox.log
RUN apk add --no-cache nodejs icu-data-full \
    && addgroup -g 1000 node && adduser -u 1000 -G node -s /bin/sh -D node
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
