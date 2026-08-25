"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type {
  Compartment,
  CompartmentSize,
  Delivery,
  LockerWithCompartments,
  Resident,
  Unit,
} from "@/lib/types";

const POLL_MS = 1000;

const DOOR_STYLES: Record<string, string> = {
  AVAILABLE: "border-zinc-300 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-500",
  RESERVED: "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200",
  OCCUPIED: "border-blue-400 bg-blue-50 text-blue-800 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-200",
  OPEN: "border-green-400 bg-green-50 text-green-800 dark:border-green-700 dark:bg-green-950 dark:text-green-200",
  OUT_OF_SERVICE: "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
};

const STATUS_LABEL: Record<string, string> = {
  AVAILABLE: "vazio",
  RESERVED: "reservado",
  OCCUPIED: "com encomenda",
  OPEN: "aberto",
  OUT_OF_SERVICE: "fora de serviço",
};

const ACTIVE_STATUSES = ["ALLOCATED", "STORED", "PICKUP_PENDING"];

export default function LockerSimulatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [locker, setLocker] = useState<LockerWithCompartments | null>(null);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [busyCompartmentId, setBusyCompartmentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tokensByDelivery, setTokensByDelivery] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      const [lockerRes, deliveriesRes] = await Promise.all([
        api.getLocker(id).catch(() => null),
        api.listDeliveries().catch(() => []),
      ]);
      if (cancelled) return;
      if (lockerRes) setLocker(lockerRes);
      setDeliveries(deliveriesRes);
    }

    void poll();
    const interval = setInterval(() => void poll(), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [id]);

  function activeDeliveryFor(compartmentId: string): Delivery | undefined {
    return deliveries.find(
      (d) => d.compartmentId === compartmentId && ACTIVE_STATUSES.includes(d.status),
    );
  }

  async function handleOpenForStoring(compartmentId: string) {
    setBusyCompartmentId(compartmentId);
    setError(null);
    try {
      await api.openCompartment(compartmentId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao abrir compartimento.");
    } finally {
      setBusyCompartmentId(null);
    }
  }

  async function handleConfirmStored(deliveryId: string) {
    setBusyCompartmentId(deliveryId);
    setError(null);
    try {
      const result = await api.markStored(deliveryId);
      setTokensByDelivery((prev) => ({ ...prev, [deliveryId]: result.pickupToken.token }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao confirmar armazenamento.");
    } finally {
      setBusyCompartmentId(null);
    }
  }

  async function handleRegenerateLink(deliveryId: string) {
    setBusyCompartmentId(deliveryId);
    setError(null);
    try {
      const result = await api.regeneratePickupLink(deliveryId);
      setTokensByDelivery((prev) => ({ ...prev, [deliveryId]: result.pickupToken.token }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao gerar novo link.");
    } finally {
      setBusyCompartmentId(null);
    }
  }

  async function handleSimulatePickup(deliveryId: string) {
    const token = tokensByDelivery[deliveryId];
    if (!token) return;
    setBusyCompartmentId(deliveryId);
    setError(null);
    try {
      await api.authorizePickup(token);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao simular retirada.");
    } finally {
      setBusyCompartmentId(null);
    }
  }

  if (!locker) {
    return <p className="text-sm text-zinc-500">Carregando...</p>;
  }

  return (
    <div className="max-w-4xl">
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
        <Link href={`/lockers/${id}`} className="ml-auto text-xs text-zinc-500 underline">
          Ver como lista
        </Link>
      </div>
      <p className="mb-6 text-sm text-zinc-500">
        Simulação visual — reflete o estado real do backend (poll a cada {POLL_MS}ms), sem nenhum
        estado inventado na tela.
      </p>

      {locker.status === "OFFLINE" && (
        <p className="mb-4 rounded border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          Locker offline — nenhuma porta abre até ele reportar ONLINE.
        </p>
      )}

      <NewDeliveryForm condominiumId={locker.condominiumId} onCreated={() => setError(null)} />

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-3 gap-4 sm:grid-cols-4">
        {locker.compartments.map((c) => (
          <DoorCell
            key={c.id}
            compartment={c}
            delivery={activeDeliveryFor(c.id)}
            busy={busyCompartmentId === c.id || busyCompartmentId === activeDeliveryFor(c.id)?.id}
            lockerOnline={locker.status === "ONLINE"}
            hasToken={
              activeDeliveryFor(c.id) ? activeDeliveryFor(c.id)!.id in tokensByDelivery : false
            }
            onOpenForStoring={() => void handleOpenForStoring(c.id)}
            onConfirmStored={(deliveryId) => void handleConfirmStored(deliveryId)}
            onSimulatePickup={(deliveryId) => void handleSimulatePickup(deliveryId)}
            onRegenerateLink={(deliveryId) => void handleRegenerateLink(deliveryId)}
          />
        ))}
      </div>
    </div>
  );
}

function DoorCell({
  compartment,
  delivery,
  busy,
  lockerOnline,
  hasToken,
  onOpenForStoring,
  onConfirmStored,
  onSimulatePickup,
  onRegenerateLink,
}: {
  compartment: Compartment;
  delivery: Delivery | undefined;
  busy: boolean;
  lockerOnline: boolean;
  hasToken: boolean;
  onOpenForStoring: () => void;
  onConfirmStored: (deliveryId: string) => void;
  onSimulatePickup: (deliveryId: string) => void;
  onRegenerateLink: (deliveryId: string) => void;
}) {
  const isOpen = compartment.status === "OPEN";
  const hasPackage = compartment.status === "OCCUPIED" || (isOpen && delivery?.status !== "ALLOCATED");

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative aspect-square w-full" style={{ perspective: "700px" }}>
        <div className="absolute inset-1 flex items-center justify-center rounded bg-zinc-200 text-3xl dark:bg-zinc-800">
          {hasPackage ? "📦" : ""}
        </div>
        <div
          className={`absolute inset-0 flex origin-left flex-col items-center justify-center gap-1 rounded-lg border-2 text-center transition-transform duration-700 ease-in-out ${DOOR_STYLES[compartment.status]}`}
          style={{
            transform: isOpen ? "rotateY(-100deg)" : "rotateY(0deg)",
            backfaceVisibility: "hidden",
          }}
        >
          <span className="font-mono text-sm font-semibold">{compartment.code}</span>
          <span className="text-[10px] uppercase tracking-wide opacity-80">
            {STATUS_LABEL[compartment.status]}
          </span>
        </div>
      </div>

      {delivery?.resident && (
        <span className="max-w-full truncate text-[11px] text-zinc-500">{delivery.resident.name}</span>
      )}

      {lockerOnline && compartment.status === "RESERVED" && delivery && (
        <button
          onClick={onOpenForStoring}
          disabled={busy}
          className="w-full rounded border border-zinc-300 px-2 py-1 text-[11px] hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          {busy ? "Abrindo..." : "📭 Abrir p/ guardar"}
        </button>
      )}

      {compartment.status === "OPEN" && delivery?.status === "ALLOCATED" && (
        <button
          onClick={() => onConfirmStored(delivery.id)}
          disabled={busy}
          className="w-full rounded border border-zinc-300 px-2 py-1 text-[11px] hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          {busy ? "Confirmando..." : "📦 Confirmar guardado"}
        </button>
      )}

      {compartment.status === "OPEN" && delivery?.status === "PICKUP_PENDING" && (
        <span className="text-[11px] text-zinc-500">retirando...</span>
      )}

      {lockerOnline && compartment.status === "OCCUPIED" && delivery && hasToken && (
        <button
          onClick={() => onSimulatePickup(delivery.id)}
          disabled={busy}
          className="w-full rounded border border-zinc-300 px-2 py-1 text-[11px] hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          {busy ? "Abrindo..." : "🔓 Simular retirada"}
        </button>
      )}

      {lockerOnline && compartment.status === "OCCUPIED" && delivery && !hasToken && (
        <button
          onClick={() => onRegenerateLink(delivery.id)}
          disabled={busy}
          className="w-full rounded border border-zinc-300 px-2 py-1 text-[11px] hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
          title="Sem token nesta sessão (ex: página recarregada) — gera um novo link, revogando o antigo"
        >
          {busy ? "Gerando..." : "🔗 Gerar novo link"}
        </button>
      )}
    </div>
  );
}

function NewDeliveryForm({
  condominiumId,
  onCreated,
}: {
  condominiumId: string;
  onCreated: () => void;
}) {
  const [units, setUnits] = useState<Unit[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [unitId, setUnitId] = useState("");
  const [residentId, setResidentId] = useState("");
  const [size, setSize] = useState<CompartmentSize>("M");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api.listUnits(condominiumId).then(setUnits).catch(() => setUnits([]));
  }, [condominiumId]);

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
    setNotice(null);
    try {
      await api.createDelivery({ residentId, size });
      setNotice("Entrega registrada — o compartimento alocado aparece abaixo em instantes.");
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao criar entrega.");
    }
  }

  return (
    <form
      onSubmit={handleCreate}
      className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <label className="text-sm">
        <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Unidade</span>
        <select
          required
          value={unitId}
          onChange={(e) => void handleUnitChange(e.target.value)}
          className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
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
        Nova entrega
      </button>
      {notice && <p className="w-full text-xs text-zinc-500">{notice}</p>}
      {error && <p className="w-full text-xs text-red-600">{error}</p>}
    </form>
  );
}
