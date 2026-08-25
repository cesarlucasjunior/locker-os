"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { AdminSummary } from "@/lib/types";

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-zinc-900 dark:text-zinc-100">{value}</p>
    </div>
  );
}

export default function BackofficePage() {
  const [summary, setSummary] = useState<AdminSummary | null>(null);

  useEffect(() => {
    api.getAdminSummary().then(setSummary).catch(() => setSummary(null));
  }, []);

  if (!summary) {
    return <p className="text-sm text-zinc-500">Carregando...</p>;
  }

  return (
    <div className="max-w-4xl">
      <h1 className="mb-1 text-xl font-semibold text-zinc-950 dark:text-zinc-50">Backoffice</h1>
      <p className="mb-6 text-sm text-zinc-500">Visão geral de todos os tenants da Núcleo.</p>

      <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Tenants</h2>
      <div className="mb-6 grid grid-cols-3 gap-4">
        <StatCard label="Total" value={summary.tenants.total} />
        <StatCard label="Ativos" value={summary.tenants.active} />
        <StatCard label="Suspensos" value={summary.tenants.suspended} />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Lockers (todos os tenants)</h2>
      <div className="mb-6 grid grid-cols-2 gap-4">
        <StatCard label="Total" value={summary.lockers.total} />
        <StatCard label="Online" value={summary.lockers.online} />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Tenants por plano</h2>
      <div className="mb-6 grid grid-cols-3 gap-4">
        {(["STARTER", "PRO", "ENTERPRISE"] as const).map((plan) => (
          <StatCard key={plan} label={plan} value={summary.tenantsByPlan[plan] ?? 0} />
        ))}
      </div>

      <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
        Leads ({summary.leads.total} no total)
      </h2>
      {summary.leads.recent.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum lead ainda.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {summary.leads.recent.map((lead) => (
            <li key={lead.id} className="px-4 py-2.5 text-sm">
              <span className="font-medium text-zinc-900 dark:text-zinc-100">{lead.name}</span>
              <span className="ml-2 text-zinc-500">{lead.company}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
