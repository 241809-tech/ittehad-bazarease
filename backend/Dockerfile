FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY server/package*.json ./server/
RUN npm ci && npm run server:install
COPY . .
RUN npm run build && mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 3100
CMD ["sh","-c","node dist/cli.js migrate && node dist/cli.js seed && node dist/main.js"]
