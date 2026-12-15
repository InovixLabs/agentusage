# Agent Usage dashboard + API. Build: docker build -t agentusage .   Run: docker run -p 5199:5199 --env-file .env.production agentusage
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=5199 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
USER node
EXPOSE 5199
CMD ["node", "server.js"]
