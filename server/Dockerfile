# Vantage API. Build from the repository root:  docker build -f server/Dockerfile .
# Stage 1 builds the React client; stage 2 runs Express, which serves the built client too.

FROM node:22-bookworm-slim AS client
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
COPY shared/ /app/shared/
RUN npm run build

FROM node:22-bookworm-slim AS deps
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/server/node_modules server/node_modules
COPY server/package.json server/
COPY server/src server/src
COPY server/scripts server/scripts
COPY db/migrations db/migrations
COPY db/seeds db/seeds
COPY synthetic/question_bank/review/bank.json synthetic/question_bank/review/bank.json
COPY --from=client /app/client/dist client/dist
COPY server/docker-entrypoint.sh /usr/local/bin/vantage-entrypoint
RUN chmod +x /usr/local/bin/vantage-entrypoint && chown -R node:node /app
USER node
WORKDIR /app/server
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["vantage-entrypoint"]
CMD ["node", "src/index.js"]
