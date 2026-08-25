# Núcleo

Você fabrica o locker. A Núcleo faz ele funcionar.

Plataforma SaaS B2B que opera smart lockers: hardware agnostic, WhatsApp-first,
API-first. Ver [docs/00-discovery.md](docs/00-discovery.md) para as decisões de
produto, arquitetura, stack e infraestrutura.

## Stack

- **Backend**: NestJS + Prisma + PostgreSQL (TypeScript)
- **Frontend**: Next.js + Tailwind (TypeScript)
- **Infra (piloto)**: Vercel + Cloud Run + Neon, custo-zero até o primeiro tenant pagante

## Estrutura

```text
backend/    API (modular monolith: auth, tenant, delivery, pickup, hardware, ...)
frontend/   Painel admin + landing + fallback de pickup
docs/       Decisões de produto e arquitetura
```

## Rodando localmente

Pré-requisitos: Docker Desktop.

```bash
docker compose up
```

- Backend: http://localhost:3001/api/v1 (health check em http://localhost:3001/health)
- Frontend: http://localhost:3000
- Postgres: localhost:5433 (usuário/senha/banco: `nucleo`)

Alternativa sem Docker (precisa de Postgres rodando localmente e das variáveis em
`backend/.env.example` / `frontend/.env.example`):

```bash
cd backend && npm install && npx prisma migrate dev && npm run start:dev
cd frontend && npm install && npm run dev
```
