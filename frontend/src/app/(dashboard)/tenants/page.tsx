"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import type { PlanCode, Tenant } from "@/lib/types";

const PLAN_CODES: PlanCode[] = ["STARTER", "PRO", "ENTERPRISE"];

export default function TenantsPage() {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [planCode, setPlanCode] = useState<PlanCode>("STARTER");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Tenant | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [tenants, setTenants] = useState<Tenant[] | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  function reload() {
    api.listTenants().then(setTenants).catch(() => setTenants([]));
  }

  useEffect(reload, []);

  if (user?.role !== "SUPER_ADMIN") {
    return <p className="text-sm text-zinc-500">Acesso restrito a SUPER_ADMIN.</p>;
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreated(null);
    setSubmitting(true);
    try {
      const tenant = await api.createTenant({ name, slug, adminEmail, adminPassword, planCode });
      setCreated(tenant);
      setName("");
      setSlug("");
      setAdminEmail("");
      setAdminPassword("");
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao criar tenant.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleChangePlan(tenantId: string, newPlan: PlanCode) {
    setPlanError(null);
    try {
      await api.changeTenantPlan(tenantId, newPlan);
      reload();
    } catch (err) {
      setPlanError(err instanceof ApiError ? err.message : "Erro ao trocar plano.");
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-1 text-xl font-semibold text-zinc-950 dark:text-zinc-50">Novo tenant</h1>
      <p className="mb-6 text-sm text-zinc-500">
        Provisionamento manual — passo 3 do fluxo de onboarding (lead já qualificado comercialmente).
      </p>

      <form onSubmit={handleCreate} className="space-y-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Nome do operador/fabricante</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Slug (usado no login)</span>
          <input
            required
            pattern="[a-z0-9-]+"
            title="Apenas letras minúsculas, números e hífen"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="w-full rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">E-mail do TENANT_ADMIN</span>
          <input
            type="email"
            required
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            className="w-full rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Senha temporária</span>
          <input
            type="text"
            required
            minLength={8}
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
            className="w-full rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Plano</span>
          <select
            value={planCode}
            onChange={(e) => setPlanCode(e.target.value as PlanCode)}
            className="w-full rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            {PLAN_CODES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Criar tenant
        </button>
      </form>

      {created && (
        <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm dark:border-green-900 dark:bg-green-950">
          <p className="font-medium text-green-900 dark:text-green-200">
            Tenant &quot;{created.name}&quot; criado (slug: {created.slug}).
          </p>
          <p className="mt-1 text-green-800 dark:text-green-300">
            Repasse o e-mail/senha combinados ao operador para o primeiro login.
          </p>
        </div>
      )}

      <h2 className="mb-3 mt-10 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Tenants existentes</h2>
      {planError && <p className="mb-2 text-sm text-red-600">{planError}</p>}
      {tenants === null ? (
        <p className="text-sm text-zinc-500">Carregando...</p>
      ) : tenants.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum tenant ainda.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {tenants.map((t) => (
            <li key={t.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{t.name}</span>
                <span className="ml-2 text-zinc-500">{t.slug}</span>
              </div>
              <select
                value={t.subscription?.plan.code ?? "STARTER"}
                onChange={(e) => void handleChangePlan(t.id, e.target.value as PlanCode)}
                className="rounded border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
              >
                {PLAN_CODES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
