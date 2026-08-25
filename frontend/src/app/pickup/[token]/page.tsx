"use client";

import { use, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";

type Preview = { condominiumName: string; compartmentCode: string | null; deliveryStatus: string };
type Phase = "loading" | "invalid" | "ready" | "authorizing" | "sent" | "failed";

export default function PickupPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [phase, setPhase] = useState<Phase>("loading");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  useEffect(() => {
    api
      .previewPickup(token)
      .then((p) => {
        setPreview(p);
        setPhase("ready");
      })
      .catch(() => setPhase("invalid"));
  }, [token]);

  async function handleAuthorize() {
    setPhase("authorizing");
    try {
      const result = await api.authorizePickup(token);
      if (result.status === "FAILED") {
        setFailureReason(result.reason ?? null);
        setPhase("failed");
      } else {
        setPhase("sent");
      }
    } catch (err) {
      setFailureReason(err instanceof ApiError ? err.message : null);
      setPhase("failed");
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-6 py-12 dark:bg-black">
      <div className="w-full max-w-sm text-center">
        {phase === "loading" && <p className="text-sm text-zinc-500">Carregando...</p>}

        {phase === "invalid" && (
          <>
            <p className="mb-2 text-3xl">🔒</p>
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Link inválido ou expirado.
            </h1>
          </>
        )}

        {(phase === "ready" || phase === "authorizing") && preview && (
          <>
            <p className="mb-2 text-3xl">📦</p>
            <h1 className="mb-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Sua encomenda chegou!
            </h1>
            <p className="mb-1 text-sm text-zinc-600 dark:text-zinc-400">{preview.condominiumName}</p>
            {preview.compartmentCode && (
              <p className="mb-6 text-sm text-zinc-500">Compartimento {preview.compartmentCode}</p>
            )}
            <button
              onClick={() => void handleAuthorize()}
              disabled={phase === "authorizing"}
              className="w-full rounded-lg bg-zinc-900 px-6 py-4 text-base font-semibold text-white active:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900"
            >
              {phase === "authorizing" ? "Abrindo..." : "🔓 RETIRAR ENCOMENDA"}
            </button>
          </>
        )}

        {phase === "sent" && (
          <>
            <p className="mb-2 text-3xl">🔓</p>
            <h1 className="mb-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Locker abrindo!
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Retire sua encomenda e feche a porta.
            </p>
          </>
        )}

        {phase === "failed" && (
          <>
            <p className="mb-2 text-3xl">⚠️</p>
            <h1 className="mb-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Não conseguimos abrir o locker neste momento.
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Nossa equipe foi acionada.
              {failureReason ? ` (${failureReason})` : ""}
            </p>
          </>
        )}
      </div>
    </main>
  );
}
