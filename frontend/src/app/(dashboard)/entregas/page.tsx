"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { CompartmentSize, Condominium, Delivery, Resident, Unit } from "@/lib/types";

const STATUS_COLORS: Record<string, string> = {
  CREATED: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  ALLOCATED: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  STORED: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  PICKUP_PENDING: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  PICKED_UP: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  CANCELLED: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500",
  FAILED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const NEXT_PUBLIC_FRONTEND_URL = process.env.NEXT_PUBLIC_APP_URL ?? "";

export default function EntregasPage() {
  const [deliveries, setDeliveries] = useState<Delivery[] | null>(null);
  const [condominiums, setCondominiums] = useState<Condominium[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [condominiumId, setCondominiumId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [residentId, setResidentId] = useState("");
  const [size, setSize] = useState<CompartmentSize>("M");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pickupLink, setPickupLink] = useState<string | null>(null);

  function reload() {
    api.listDeliveries().then(setDeliveries).catch(() => setDeliveries([]));
  }

  useEffect(() => {
    reload();
    api.listCondominiums().then(setCondominiums).catch(() => setCondominiums([]));
  }, []);

  async function handleCondominiumChange(newCondominiumId: string) {
    setCondominiumId(newCondominiumId);
    setUnitId("");
    setResidentId("");
    setUnits([]);
    setResidents([]);
    if (!newCondominiumId) return;
    const fetched = await api.listUnits(newCondominiumId).catch(() => []);
    setUnits(fetched);
  }

  async function handleUnitChange(newUnitId: string) {
    setUnitId(newUnitId);
    setResidentId("");
    setResidents([]);
    if (!newUnitId) return;
    const fetched = await api.listResidents(newUnitId).catch(() => []);
    setResidents(fetched);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createDelivery({ residentId, size });
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao criar entrega.");
    }
  }

  function buildPickupLink(token: string): string {
    return NEXT_PUBLIC_FRONTEND_URL ? `${NEXT_PUBLIC_FRONTEND_URL}/pickup/${token}` : `pickup token: ${token}`;
  }

  async function handleMarkStored(id: string) {
    setBusyId(id);
    setPickupLink(null);
    try {
      const result = await api.markStored(id);
      setPickupLink(buildPickupLink(result.pickupToken.token));
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao marcar como armazenada.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRegenerateLink(id: string) {
    setBusyId(id);
    setPickupLink(null);
    try {
      const result = await api.regeneratePickupLink(id);
      setPickupLink(buildPickupLink(result.pickupToken.token));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao gerar novo link.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancel(id: string) {
    setBusyId(id);
    try {
      await api.cancelDelivery(id);
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao cancelar entrega.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-4xl">
      <h1 className="mb-6 text-xl font-semibold text-zinc-950 dark:text-zinc-50">Entregas</h1>

      <form onSubmit={handleCreate} className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Condomínio</span>
          <select
            required
            value={condominiumId}
            onChange={(e) => void handleCondominiumChange(e.target.value)}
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
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Unidade</span>
          <select
            required
            disabled={!condominiumId}
            value={unitId}
            onChange={(e) => void handleUnitChange(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="">Selecione</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.identifier}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Morador</span>
          <select
            required
            disabled={!unitId}
            value={residentId}
            onChange={(e) => setResidentId(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="">Selecione</option>
            {residents.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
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
          Registrar entrega
        </button>
      </form>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      {pickupLink && (
        <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm dark:border-blue-900 dark:bg-blue-950">
          <p className="mb-1 font-medium text-blue-900 dark:text-blue-200">
            Link de retirada (envie manualmente até o WhatsApp real entrar em produção):
          </p>
          <code className="break-all text-blue-800 dark:text-blue-300">{pickupLink}</code>
        </div>
      )}

      {deliveries === null ? (
        <p className="text-sm text-zinc-500">Carregando...</p>
      ) : deliveries.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhuma entrega registrada ainda.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {deliveries.map((d) => (
            <li key={d.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div className="flex items-center gap-3">
                <span className={`rounded px-2 py-0.5 text-xs ${STATUS_COLORS[d.status] ?? ""}`}>{d.status}</span>
                {d.resident && <span className="text-zinc-700 dark:text-zinc-300">{d.resident.name}</span>}
                <span className="text-zinc-500">{d.size}</span>
                <span className="text-zinc-400">{new Date(d.createdAt).toLocaleString("pt-BR")}</span>
              </div>
              <div className="flex gap-2">
                {d.status === "ALLOCATED" && (
                  <button
                    onClick={() => void handleMarkStored(d.id)}
                    disabled={busyId === d.id}
                    className="rounded border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
                  >
                    Marcar armazenada
                  </button>
                )}
                {["STORED", "PICKUP_PENDING"].includes(d.status) && (
                  <button
                    onClick={() => void handleRegenerateLink(d.id)}
                    disabled={busyId === d.id}
                    className="rounded border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
                  >
                    Gerar novo link
                  </button>
                )}
                {["CREATED", "ALLOCATED", "STORED"].includes(d.status) && (
                  <button
                    onClick={() => void handleCancel(d.id)}
                    disabled={busyId === d.id}
                    className="rounded border border-red-300 px-3 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
