"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Condominium, Locker } from "@/lib/types";

export default function LockersPage() {
  const [lockers, setLockers] = useState<Locker[] | null>(null);
  const [condominiums, setCondominiums] = useState<Condominium[]>([]);
  const [name, setName] = useState("");
  const [condominiumId, setCondominiumId] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reload() {
    api.listLockers().then(setLockers).catch(() => setLockers([]));
  }

  useEffect(() => {
    reload();
    api.listCondominiums().then(setCondominiums).catch(() => setCondominiums([]));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createLocker({ condominiumId, name });
      setName("");
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao criar locker.");
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-xl font-semibold text-zinc-950 dark:text-zinc-50">Lockers</h1>

      <form onSubmit={handleCreate} className="mb-8 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Condomínio</span>
          <select
            required
            value={condominiumId}
            onChange={(e) => setCondominiumId(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="">Selecione</option>
            {condominiums.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Nome do locker</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <button
          type="submit"
          className="rounded bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Criar
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>

      {lockers === null ? (
        <p className="text-sm text-zinc-500">Carregando...</p>
      ) : lockers.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum locker cadastrado ainda.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {lockers.map((l) => (
            <li key={l.id}>
              <Link
                href={`/lockers/${l.id}`}
                className="flex items-center justify-between px-4 py-3 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{l.name}</span>
                <span
                  className={`rounded px-2 py-0.5 text-xs ${
                    l.status === "ONLINE"
                      ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                      : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  {l.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
