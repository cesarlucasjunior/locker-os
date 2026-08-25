# Núcleo — Fase 0: Discovery & Decisões Estratégicas

Documento vivo. Repositório partiu vazio (greenfield, sem git ainda). Este documento
substitui o plano original de 13 fases "SaaS completo" por uma versão que prioriza
chegar a um piloto pagante/demonstrável rápido, sem hipotecar a arquitetura que
permite escalar depois (multi-tenant e segurança do fluxo de pickup são mantidos
desde o commit 1 — são baratos agora, catastróficos de retrofitar depois).

## 1. Decisões já tomadas nesta conversa

| Tema | Decisão | Razão |
|---|---|---|
| Escopo do MVP | Piloto guiado (não self-service completo) | Validar o loop crítico com um operador real antes de construir billing/landing/dashboard completos |
| Multi-tenancy | Mantida desde o início (schema, `TenantContext`, testes de isolamento) | Retrofit depois é caro e arriscado; o custo de fazer certo agora é baixo |
| Segurança do pickup | Mantida desde o início (token hasheado, janela curta de autorização, auditoria) | É a superfície crítica do produto — é o que precisa funcionar pra convencer o primeiro fabricante |
| Stack backend | NestJS + Prisma + PostgreSQL (era Kotlin/Spring/JPA) | Uma linguagem só (TS) ponta a ponta, Prisma reduz risco de bug de isolamento vs JPA, estrutura de módulos/DI do Nest é familiar a quem vem de Spring |
| Stack frontend | Next.js + Tailwind (mantido) | — |
| WhatsApp | Fake gateway em dev; provedor rápido de configurar no piloto; API oficial da Meta só quando volume justificar | Aprovação de template da Meta pode levar semanas — não é bloqueante pro piloto |
| Billing | Manual/plano único no piloto; self-service depois do 2º/3º tenant | Cobrança não é o gargalo agora — validação de produto é |

## 2. Fluxo de contratação e configuração (produto)

```text
1. LEAD → form da landing (POST /leads) ou contato direto
        ↓
2. QUALIFICAÇÃO COMERCIAL (fora do sistema) → fecha piloto
        ↓
3. PROVISIONAMENTO DO TENANT (manual, time Núcleo cria Tenant + TENANT_ADMIN)
        ↓
4. CONFIGURAÇÃO DA OPERAÇÃO (condomínio → unidades → moradores, opt-in WhatsApp)
        ↓
5. CADASTRO DO LOCKER FÍSICO (locker + compartimentos → gera API key do device)
        ↓
6. CONEXÃO DO HARDWARE (real ou Virtual Locker) → heartbeat → ONLINE
        ↓
7. TESTE GUIADO ("criar entrega de teste" no painel → valida o loop completo)
        ↓
8. GO-LIVE (entregas reais registradas manualmente pelo operador no painel)
        ↓
9. COBRANÇA (paralela, fora do caminho crítico — manual no piloto)
```

## 3. Plano de fases revisado

| Fase | Conteúdo | Status |
|---|---|---|
| 0 | Discovery (este documento) | ✅ |
| 1 | Foundation: NestJS + Prisma + Next.js + docker-compose + CI | ✅ |
| 2 | Auth + tenancy: JWT access/refresh, rotação, `TenantContext`, roles, testes de isolamento | ✅ |
| 3 | Condominium + resident + locker + compartment | ✅ |
| 4 | Delivery + allocation + pickup token (hash, token/autorização em duas camadas) | ✅ |
| 5 | Virtual Locker + hardware abstraction (`HardwareGateway`, idempotência de comando/evento) | ✅ |
| 6 | Pickup flow completo (`AuthorizePickup` end-to-end, máquina de estados) | ✅ |
| 7 | WhatsApp abstraction + Fake gateway | ✅ |
| — | Dashboard operacional (tenant) + Backoffice (SUPER_ADMIN) + simulação visual do armário | ✅ (adiantado, fora de ordem — viabilizava a Fase 8) |
| 8 | Onboarding real: lead → tenant → condomínio → locker → entrega → retirada | ✅ (validado ponta a ponta em produção) |
| 9 | Landing page + captura de leads | ✅ |
| 10 | Billing mínimo (planos STARTER/PRO/ENTERPRISE, limite de lockers) | ✅ |
| 11 | Gestão de usuários + auditoria (visível no dashboard) | ✅ |
| — | **Deploy em produção** (Vercel + Cloud Run + Neon) | ✅ |
| 12 | WhatsApp real via provedor (Twilio Sandbox) | 🔜 próximo |
| 14 | Hardware real via MQTT + protótipo físico (ver seção 5) | 🔜 planejado |
| 13 | Self-service signup + billing automatizado | não iniciado (só quando modelo comercial validado) |
| 15 | WhatsApp oficial (Meta Cloud API) | não iniciado (gargalo é aprovação da Meta, não código) |

## 4. Infraestrutura

**Princípio de custo (não-negociável):** nenhum custo fixo antes da primeira receita, e
nenhum upgrade de infra antes de a receita recorrente já cobrir esse custo com folga.
Por isso toda peça escolhida é pay-per-use/scale-to-zero — se não há uso, não há custo;
o gasto só cresce junto do tráfego real, nunca à frente dele.

Duas camadas, com gatilho explícito de migração entre elas — não construir a camada 2
antes de precisar dela.

### 4.1 Camada 1 — Piloto (custo alvo: R$0/mês) — ✅ no ar

**Vercel (frontend) + Google Cloud Run (backend, região `southamerica-east1`) + Neon
(Postgres serverless)**, deploy contínuo a partir do `main` via Cloud Build (repo
conectado) e integração git nativa do Vercel — nenhum GitHub Actions de deploy
próprio foi necessário. Secret Manager acabou não entrando ainda: os segredos
(`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) estão como variável de
ambiente comum no Cloud Run — revisitar quando justificar o esforço extra.

Trade-offs assumidos conscientemente nesta camada:
- Neon é acessado pela internet (TLS obrigatório + senha forte no Secret Manager),
  não há VPC privada isolando o banco. Padrão comum em pré-produto; revisitar quando
  um cliente enterprise exigir isolamento de rede no procurement.
- Sem região São Paulo no tier grátis do Neon — latência maior, imperceptível na
  prática com poucos usuários piloto.
- Neon "dorme" o compute quando ocioso — cold start de alguns segundos na primeira
  requisição após inatividade. Não afeta o fluxo principal, só o primeiro clique do dia.
- GCP exige cartão cadastrado pra ativar billing mesmo usando só a cota grátis (não é
  cobrado dentro da cota, mas o cartão fica registrado).

**Gatilho de migração pra Camada 2**: a receita recorrente já em caixa cobre o custo
estimado da Camada 2 (~R$150-250/mês) com folga — nunca antecipar o gasto na expectativa
de receita futura. Exceção: se um cliente concreto exigir isolamento de rede/dados como
condição pra fechar contrato, aí o custo é justificado pela própria receita que ele traz.

### 4.2 Camada 2 — Produção paga (quando o gatilho acima disparar)

Recomendação: **híbrido Vercel (Next.js) + GCP (backend, banco, secrets)**.

- **Cloud Run** — mesmo serviço da Camada 1, sem mudança de código.
- **Cloud SQL (PostgreSQL)** — substitui o Neon, instância pequena
  (`db-f1-micro`/shared-core), **sem IP público**, acesso só via VPC privado, região
  `southamerica-east1` (São Paulo).
- **VPC + Serverless VPC Connector** — conecta Cloud Run ao Cloud SQL de forma privada.
- **Cloud Storage** — bucket pro state do Terraform (versionado, criptografado).
- **Cloud Audit Logs** — logs administrativos da infra (complementa o `AuditEvent` de
  negócio já existente no domínio).

Custo estimado nesta camada: ~R$150-250/mês, crescendo só com o uso — sem Kubernetes,
sem microservices, sem infraestrutura ociosa.

### 4.3 Segurança de infraestrutura (checklist — vale para as duas camadas)

- Service account do Cloud Run com permissão mínima (só os secrets/recursos que usa —
  nunca `roles/owner`).
- HTTPS obrigatório (Cloud Run força TLS por padrão; Neon e Cloud SQL exigem TLS na
  conexão).
- Backups automáticos: Neon já mantém retenção curta no tier grátis; Cloud SQL na
  Camada 2 ganha backup diário + point-in-time recovery configurável.
- Projetos/ambientes separados pra staging e produção (isolamento real, não só
  variável de ambiente diferente).
- Deploy via GitHub Actions usando **Workload Identity Federation** — sem chave de
  service account de longa duração guardada em secret do GitHub (principal vetor de
  vazamento de credencial em CI hoje em dia).
- Rate limiting fica na aplicação (NestJS throttler) desde a Camada 1 — Cloud Armor
  (WAF) só entra na Camada 2 se o tráfego justificar o custo extra.
- Webhooks (WhatsApp, pagamento) sempre validam assinatura; payload bruto logado com
  PII redigida.

### 4.4 IaC (Terraform)

Na Camada 1 (piloto) não vale o investimento: é um único Cloud Run + um projeto Neon +
um projeto Vercel, configuráveis manualmente em minutos via console/CLI. Terraform
entra na Camada 2, quando houver staging + produção como projetos GCP separados e
recursos suficientes pra justificar reprodutibilidade.

Estrutura sugerida (Camada 2):

```text
infra/
  modules/
    network/       # VPC + serverless VPC connector
    database/      # Cloud SQL (PostgreSQL, IP privado)
    secrets/        # entradas do Secret Manager (valores injetados via CI, nunca commitados)
    backend-service/ # Cloud Run + service account com permissão mínima
    ci/             # Workload Identity Federation (GitHub Actions → GCP)
  environments/
    staging/        # reusa os módulos, variáveis próprias, state próprio
    production/      # idem, projeto GCP separado
```

- State remoto num bucket do Cloud Storage (versionado), nunca local nem no git.
- Cada ambiente (`staging`/`production`) é um projeto GCP separado — evita que um erro de configuração em staging afete produção.
- Vercel não entra no Terraform no piloto (deploy via integração git nativa é mais simples); pode entrar depois via provider oficial da Vercel se fizer sentido.

## 5. Hardware real via MQTT (Fase 14)

Decisão: quando sair do Virtual Locker pra hardware físico (a começar por um
protótipo próprio, depois fabricantes reais), o protocolo é **MQTT**, não HTTP
polling. Não é só "mais correto no papel" — é o padrão real do mercado de locker/IoT
(Last Will pra detectar offline sem heartbeat manual, push em vez de espera de
polling), e continua dentro do princípio de custo zero via broker gerenciado.

**Broker**: HiveMQ Cloud, plano grátis (até 100 conexões, 10GB/mês, retenção de 3
dias) — suficiente pro protótipo e pro piloto inicial. Sem servidor próprio pra
manter, mesma filosofia de infra pay-per-use das outras peças.

**O que muda no backend** (pouco, de propósito — é o motivo de `HardwareGateway` ser
uma interface desde a Fase 5):
- Nova classe `MqttHardwareGateway` implementando o mesmo `HardwareGateway` —
  publica `{comando, commandId}` em `lockers/{id}/commands`, assina
  `lockers/{id}/events`. Troca uma linha na injeção de dependência
  (`useExisting: VirtualLockerGateway` → `useExisting: MqttHardwareGateway`).
- Eventos recebidos do broker chamam o mesmo `HardwareEventService.ingest()` que o
  Virtual Locker já usa — mesma idempotência, mesma auditoria, zero mudança no
  domínio (delivery, pickup, dashboard nem ficam sabendo que o protocolo mudou).
- **Gap real a fechar**: autenticação de dispositivo. Hoje só existe JWT de usuário;
  um locker real precisa da própria credencial (API key por dispositivo —
  `HardwareDevice.apiKeyHash`, que já estava desenhado desde o Fase 0 original mas
  nunca foi construído por falta de hardware pra autenticar).

**Protótipo físico** (~R$80–140, tudo fácil de achar):

| Peça | Função |
|---|---|
| ESP32 (dev board com WiFi) | Roda o firmware, fala MQTT com o HiveMQ |
| Micro servo (SG90) | Simula a trava abrindo/fechando |
| Reed switch (sensor magnético) | Detecta porta aberta/fechada de verdade |
| Caixinha pequena | Simula o compartimento |

Isso dá uma demo segurável na mão: manda o link de pickup de verdade, aperta
retirar, a caixinha abre — muito mais forte que qualquer tela pra convencer um
primeiro fabricante.

## 6. Próximo passo

Fases 0–11 concluídas e validadas em produção (deploy real, fluxo ponta a ponta
testado). Em andamento: WhatsApp real (Twilio Sandbox) e hardware real via MQTT
(protótipo físico, seção 5).
