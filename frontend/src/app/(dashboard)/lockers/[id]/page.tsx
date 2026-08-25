"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { CompartmentSize, LockerWithCompartments } from "@/lib/types";

const STATUS_COLORS: Record<string, string> = {
  AVAILABLE: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  RESERVED: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  OCCUPIED: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  OPEN: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  OUT_OF_SERVICE: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export default function LockerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [locker, setLocker] = useState<LockerWithCompartments | null>(null);
  const [code, setCode] = useState("");
  const [size, setSize] = useState<CompartmentSize>("M");
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [openResult, setOpenResult] = useState<string | null>(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  function reload() {
    api.getLocker(id).then(setLocker).catch(() => setLocker(null));
  }

  useEffect(reload, [id]);

  async function handleCreateCompartment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createCompartment(id, { code, size });
      setCode("");
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao criar compartimento.");
    }
  }

  async function handleOpen(compartmentId: string) {
    setOpeningId(compartmentId);
    setOpenResult(null);
    try {
      const result = await api.openCompartment(compartmentId);
      setOpenResult(
        result.accepted
          ? "Comando enviado — abrindo e fechando em instantes."
          : `Falhou: ${result.reason ?? "motivo desconhecido"}`,
      );
      setTimeout(reload, 1200);
    } catch (err) {
      setOpenResult(err instanceof ApiError ? err.message : "Erro ao abrir compartimento.");
    } finally {
      setOpeningId(null);
    }
  }

  async function handleToggleStatus() {
    if (!locker) return;
    setTogglingStatus(true);
    try {
      const next = locker.status === "ONLINE" ? "OFFLINE" : "ONLINE";
      await api.setLockerStatus(locker.id, next);
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao mudar status do locker.");
    } finally {
      setTogglingStatus(false);
    }
  }

  if (!locker) {
    return <p className="text-sm text-zinc-500">Carregando...</p>;
  }

  return (
    <div className="max-w-3xl">
      <div className="mb-1 flex items-center gap-3">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">{locker.name}</h1>
        <span
          className={`rounded px-2 py-0.5 text-xs ${
            locker.status === "ONLINE"
              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
              : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
          }`}
        >
          {locker.status}
        </span>
        <button
          onClick={() => void handleToggleStatus()}
          disabled={togglingStatus}
          className="rounded border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          {locker.status === "ONLINE" ? "Marcar OFFLINE" : "Marcar ONLINE"}
        </button>
        <Link
          href={`/lockers/${id}/simulador`}
          className="ml-auto rounded border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          🚪 Simulação visual
        </Link>
      </div>
      {locker.status === "OFFLINE" && (
        <p className="mb-4 text-xs text-zinc-500">
          Locker offline — comandos de abertura serão rejeitados até ele reportar status ONLINE.
        </p>
      )}

      <h2 className="mb-3 mt-6 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Compartimentos</h2>

      <form onSubmit={handleCreateCompartment} className="mb-6 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Código</span>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-20 rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Tamanho</span>
          <select
            value={size}
            onChange={(e) => setSize(e.target.value as CompartmentSize)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="S">S</option>
            <option value="M">M</option>
            <option value="L">L</option>
          </select>
        </label>
        <button
          type="submit"
          className="rounded bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Adicionar
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>

      {openResult && <p className="mb-4 text-sm text-zinc-700 dark:text-zinc-300">{openResult}</p>}

      {locker.compartments.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum compartimento cadastrado ainda.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {locker.compartments.map((c) => (
            <li key={c.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div className="flex items-center gap-3">
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{c.code}</span>
                <span className="text-zinc-500">{c.size}</span>
                <span className={`rounded px-2 py-0.5 text-xs ${STATUS_COLORS[c.status]}`}>{c.status}</span>
              </div>
              <button
                onClick={() => void handleOpen(c.id)}
                disabled={openingId === c.id}
                className="rounded border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                {openingId === c.id ? "Abrindo..." : "🔓 Abrir"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
