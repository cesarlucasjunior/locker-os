"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Lead } from "@/lib/types";

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[] | null>(null);

  useEffect(() => {
    api.listLeads().then(setLeads).catch(() => setLeads([]));
  }, []);

  return (
    <div className="max-w-4xl">
      <h1 className="mb-1 text-xl font-semibold text-zinc-950 dark:text-zinc-50">Leads</h1>
      <p className="mb-6 text-sm text-zinc-500">Contatos recebidos pelo formulário da landing page.</p>

      {leads === null ? (
        <p className="text-sm text-zinc-500">Carregando...</p>
      ) : leads.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum lead recebido ainda.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {leads.map((lead) => (
            <li key={lead.id} className="px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {lead.name} — {lead.company}
                </span>
                <span className="text-xs text-zinc-400">
                  {new Date(lead.createdAt).toLocaleString("pt-BR")}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-3 text-xs text-zinc-500">
                <span>{lead.email}</span>
                <span>{lead.whatsapp}</span>
                <span>{lead.operationType}</span>
                {lead.lockerCount && <span>{lead.lockerCount} lockers</span>}
              </div>
              {lead.message && (
                <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">{lead.message}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
