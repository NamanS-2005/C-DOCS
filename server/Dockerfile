# Build stage
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx tsc

# Production stage
FROM node:20-alpine
WORKDIR /app

# wget for Docker healthcheck
RUN apk add --no-cache wget

COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist

EXPOSE 1234
CMD ["node", "dist/index.js"]
