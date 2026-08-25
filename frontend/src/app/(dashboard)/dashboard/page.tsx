"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { TenantSummary } from "@/lib/types";

function StatCard({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-zinc-900 dark:text-zinc-100">{value}</p>
      {sub && <p className="mt-1 text-xs text-zinc-400">{sub}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<TenantSummary | null>(null);

  useEffect(() => {
    api.getDashboardSummary().then(setSummary).catch(() => setSummary(null));
  }, []);

  if (!summary) {
    return <p className="text-sm text-zinc-500">Carregando...</p>;
  }

  const pendentes = (summary.deliveries.STORED ?? 0) + (summary.deliveries.PICKUP_PENDING ?? 0);

  return (
    <div className="max-w-4xl">
      <h1 className="mb-1 text-xl font-semibold text-zinc-950 dark:text-zinc-50">Dashboard</h1>
      <p className="mb-6 text-sm text-zinc-500">Visão geral da sua operação agora.</p>

      <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Lockers</h2>
      <div className="mb-6 grid grid-cols-3 gap-4">
        <StatCard label="Total" value={summary.lockers.total} />
        <StatCard label="Online" value={summary.lockers.online} />
        <StatCard label="Offline" value={summary.lockers.offline} />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Compartimentos</h2>
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
        <StatCard label="Disponíveis" value={summary.compartments.AVAILABLE ?? 0} />
        <StatCard label="Reservados" value={summary.compartments.RESERVED ?? 0} />
        <StatCard label="Ocupados" value={summary.compartments.OCCUPIED ?? 0} />
        <StatCard label="Abertos" value={summary.compartments.OPEN ?? 0} />
        <StatCard label="Fora de serviço" value={summary.compartments.OUT_OF_SERVICE ?? 0} />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Entregas</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Alocadas" value={summary.deliveries.ALLOCATED ?? 0} />
        <StatCard label="Aguardando retirada" value={pendentes} sub="STORED + PICKUP_PENDING" />
        <StatCard label="Retiradas" value={summary.deliveries.PICKED_UP ?? 0} />
        <StatCard
          label="Canceladas/falhas"
          value={(summary.deliveries.CANCELLED ?? 0) + (summary.deliveries.FAILED ?? 0)}
        />
      </div>
    </div>
  );
}
