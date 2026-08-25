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

### Seed (dados de desenvolvimento)

Cria um usuário `SUPER_ADMIN` (`admin@nucleo.dev` / senha em `SEED_SUPER_ADMIN_PASSWORD`,
padrão `dev-password-123`):

```bash
docker compose exec backend npm run prisma:seed
# ou, sem Docker: cd backend && npm run prisma:seed
```

### Depois de adicionar uma dependência nova (`npm install`)

O `node_modules` de cada serviço vive num volume Docker nomeado (evita conflito de
binários entre host e container). Esse volume **não** se atualiza sozinho quando você
adiciona uma dependência nova — é preciso recriá-lo:

```bash
docker compose stop backend   # ou frontend
docker compose rm -f backend
docker volume rm locker-os_backend_node_modules
docker compose up -d --build backend
```
