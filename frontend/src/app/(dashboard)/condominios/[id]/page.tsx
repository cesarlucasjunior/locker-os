"use client";

import { use, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Condominium, Resident, Unit } from "@/lib/types";

export default function CondominiumDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [condominium, setCondominium] = useState<Condominium | null>(null);
  const [units, setUnits] = useState<Unit[] | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [expandedUnitId, setExpandedUnitId] = useState<string | null>(null);

  function reloadUnits() {
    api.listUnits(id).then(setUnits).catch(() => setUnits([]));
  }

  useEffect(() => {
    api.getCondominium(id).then(setCondominium).catch(() => setCondominium(null));
    reloadUnits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleCreateUnit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createUnit(id, identifier);
      setIdentifier("");
      reloadUnits();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao criar unidade.");
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 text-xl font-semibold text-zinc-950 dark:text-zinc-50">
        {condominium?.name ?? "Carregando..."}
      </h1>
      <p className="mb-6 text-sm text-zinc-500">{condominium?.address}</p>

      <h2 className="mb-3 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Unidades</h2>

      <form onSubmit={handleCreateUnit} className="mb-6 flex items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Identificador (ex: Apto 302)</span>
          <input
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <button
          type="submit"
          className="rounded bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Adicionar unidade
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>

      {units === null ? (
        <p className="text-sm text-zinc-500">Carregando...</p>
      ) : units.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhuma unidade cadastrada ainda.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {units.map((unit) => (
            <UnitRow
              key={unit.id}
              unit={unit}
              expanded={expandedUnitId === unit.id}
              onToggle={() => setExpandedUnitId(expandedUnitId === unit.id ? null : unit.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function UnitRow({ unit, expanded, onToggle }: { unit: Unit; expanded: boolean; onToggle: () => void }) {
  const [residents, setResidents] = useState<Resident[] | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reloadResidents() {
    api.listResidents(unit.id).then(setResidents).catch(() => setResidents([]));
  }

  useEffect(() => {
    if (expanded && residents === null) reloadResidents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

  async function handleCreateResident(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createResident({ unitId: unit.id, name, phone });
      setName("");
      setPhone("");
      reloadResidents();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao criar morador.");
    }
  }

  return (
    <li className="px-4 py-3">
      <button onClick={onToggle} className="flex w-full items-center justify-between text-left text-sm">
        <span className="font-medium text-zinc-900 dark:text-zinc-100">{unit.identifier}</span>
        <span className="text-zinc-400">{expanded ? "▾" : "▸"}</span>
      </button>

      {expanded && (
        <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-900">
          <form onSubmit={handleCreateResident} className="mb-3 flex flex-wrap items-end gap-2">
            <label className="text-xs">
              <span className="mb-1 block text-zinc-600 dark:text-zinc-400">Nome</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
              />
            </label>
            <label className="text-xs">
              <span className="mb-1 block text-zinc-600 dark:text-zinc-400">Telefone (E.164)</span>
              <input
                required
                placeholder="+5511999999999"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
              />
            </label>
            <button
              type="submit"
              className="rounded bg-zinc-800 px-3 py-1 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900"
            >
              Adicionar morador
            </button>
          </form>
          {error && <p className="mb-2 text-xs text-red-600">{error}</p>}

          {residents === null ? (
            <p className="text-xs text-zinc-500">Carregando...</p>
          ) : residents.length === 0 ? (
            <p className="text-xs text-zinc-500">Nenhum morador cadastrado.</p>
          ) : (
            <ul className="text-xs text-zinc-700 dark:text-zinc-300">
              {residents.map((r) => (
                <li key={r.id} className="py-0.5">
                  {r.name} — {r.phone}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
