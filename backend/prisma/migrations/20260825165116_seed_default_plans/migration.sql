-- Dado obrigatório pra a aplicação funcionar (criar tenant depende de um
-- Plan existir), não é dado de dev/demo — por isso vira migration, não
-- fica só no seed.ts. Garante que STARTER/PRO/ENTERPRISE existem em
-- qualquer ambiente onde `prisma migrate deploy` roda (CI, produção).
INSERT INTO "plans" ("id", "code", "name", "max_lockers")
VALUES
  (gen_random_uuid(), 'STARTER', 'Starter', 3),
  (gen_random_uuid(), 'PRO', 'Pro', 20),
  (gen_random_uuid(), 'ENTERPRISE', 'Enterprise', NULL)
ON CONFLICT ("code") DO NOTHING;
