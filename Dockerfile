FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY backend ./backend
COPY economia ./economia
COPY index.html ./index.html

ENV NODE_ENV=production
EXPOSE 3001

CMD ["node", "backend/server.js"]
