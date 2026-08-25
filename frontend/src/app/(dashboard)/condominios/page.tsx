"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Condominium } from "@/lib/types";

export default function CondominiosPage() {
  const [condominiums, setCondominiums] = useState<Condominium[] | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function reload() {
    api.listCondominiums().then(setCondominiums).catch(() => setCondominiums([]));
  }

  useEffect(reload, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.createCondominium({ name, address: address || undefined });
      setName("");
      setAddress("");
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao criar condomínio.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-xl font-semibold text-zinc-950 dark:text-zinc-50">Condomínios</h1>

      <form onSubmit={handleCreate} className="mb-8 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Nome</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Endereço</span>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Criar
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>

      {condominiums === null ? (
        <p className="text-sm text-zinc-500">Carregando...</p>
      ) : condominiums.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum condomínio cadastrado ainda.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {condominiums.map((c) => (
            <li key={c.id}>
              <Link
                href={`/condominios/${c.id}`}
                className="flex items-center justify-between px-4 py-3 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{c.name}</span>
                <span className="text-zinc-500">{c.address ?? "—"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
