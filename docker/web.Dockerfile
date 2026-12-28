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
COPY apps/web ./apps/web

RUN npm run build:packages && npm run build -w @vacif/web

FROM nginx:1.27-alpine AS runner
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
