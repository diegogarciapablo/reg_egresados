FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends poppler-utils webp \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --chown=node:node backend ./backend
COPY --chown=node:node frontend ./frontend
COPY --chown=node:node docs/asistente ./docs/asistente
RUN mkdir -p /usr/src/app/backend/multimedia && chown -R node:node /usr/src/app/backend/multimedia

USER node

EXPOSE 3000

CMD ["node", "backend/src/server.js"]
