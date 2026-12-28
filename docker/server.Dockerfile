FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/types/package.json packages/types/
COPY packages/validators/package.json packages/validators/
COPY packages/contracts/package.json packages/contracts/
COPY packages/shared-utils/package.json packages/shared-utils/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

RUN npm install

COPY packages ./packages
COPY apps/server ./apps/server

RUN npm run build:packages && npm run build -w @vacif/server

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/server/package.json ./apps/server/
COPY --from=builder /app/apps/server/dist ./apps/server/dist

RUN mkdir -p /app/storage/data /app/storage/backups /app/storage/locks

EXPOSE 4000
CMD ["node", "apps/server/dist/index.js"]
