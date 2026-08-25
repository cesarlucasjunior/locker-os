"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { AuditEvent } from "@/lib/types";

export default function AuditoriaPage() {
  const [events, setEvents] = useState<AuditEvent[] | null>(null);

  useEffect(() => {
    api.listAuditEvents().then(setEvents).catch(() => setEvents([]));
  }, []);

  return (
    <div className="max-w-4xl">
      <h1 className="mb-1 text-xl font-semibold text-zinc-950 dark:text-zinc-50">Auditoria</h1>
      <p className="mb-6 text-sm text-zinc-500">
        Últimos 200 eventos registrados nesta operação — quem, quando, o quê.
      </p>

      {events === null ? (
        <p className="text-sm text-zinc-500">Carregando...</p>
      ) : events.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum evento registrado ainda.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {events.map((e) => (
            <li key={e.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-zinc-500">{e.actorType}</span>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{e.eventType}</span>
                <span className="text-xs text-zinc-500">
                  {e.entityType} #{e.entityId.slice(0, 8)}
                </span>
              </div>
              <span className="text-xs text-zinc-400">{new Date(e.createdAt).toLocaleString("pt-BR")}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
