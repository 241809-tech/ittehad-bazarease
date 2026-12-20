FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
COPY server/package*.json ./server/
RUN npm ci --no-audit && npm run server:install
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app /app
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 3100
CMD ["sh","-c","node dist/cli.js migrate && if [ \"$NODE_ENV\" != production ]; then node dist/cli.js seed || exit 1; fi && exec node dist/main.js"]
