# Imagem de produção do Edrin (build standalone). Um processo, SQLite em /data.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM node:24-alpine
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 BRIO_DB=/data/brio.db BRIO_OUTBOX=/data/outbox.log
WORKDIR /app
COPY --from=build /app/.next/standalone ./
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "--max-old-space-size=128", "server.js"]
