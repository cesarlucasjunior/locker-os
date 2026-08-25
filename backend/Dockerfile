# Build: instala todas as deps (inclui dev, precisa do Nest CLI/TS pra compilar).
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

# Produção: só deps de produção + o output compilado. Roda como usuário não-root.
FROM node:22-alpine AS production
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY prisma ./prisma

RUN addgroup -S nucleo && adduser -S nucleo -G nucleo
USER nucleo

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main"]
