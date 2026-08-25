"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";

const OPERATION_TYPES = [
  "Condomínio residencial",
  "Fabricante de lockers",
  "Operador de portaria/logística",
  "Coworking / prédio comercial",
  "Outro",
];

export function LeadForm() {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [lockerCount, setLockerCount] = useState("");
  const [operationType, setOperationType] = useState(OPERATION_TYPES[0]);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.createLead({
        name,
        company,
        email,
        whatsapp,
        lockerCount: lockerCount ? Number(lockerCount) : undefined,
        operationType,
        message: message || undefined,
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível enviar. Tente de novo.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-950">
        <p className="text-2xl">✅</p>
        <p className="mt-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Recebemos seu contato.
        </p>
        <p className="mt-1 text-sm text-zinc-500">Nosso time responde em breve.</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-4 rounded-lg border border-zinc-200 bg-white p-6 sm:grid-cols-2 sm:p-8 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Nome</span>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Empresa</span>
        <input
          required
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          className="w-full rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-700 dark:text-zinc-300">E-mail</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-700 dark:text-zinc-300">WhatsApp</span>
        <input
          required
          placeholder="+5511999999999"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          className="w-full rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Quantos lockers (aprox.)</span>
        <input
          type="number"
          min={1}
          value={lockerCount}
          onChange={(e) => setLockerCount(e.target.value)}
          className="w-full rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Tipo de operação</span>
        <select
          value={operationType}
          onChange={(e) => setOperationType(e.target.value)}
          className="w-full rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        >
          {OPERATION_TYPES.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm sm:col-span-2">
        <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Mensagem (opcional)</span>
        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>

      {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="rounded bg-zinc-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:col-span-2 dark:bg-zinc-50 dark:text-zinc-900"
      >
        {submitting ? "Enviando..." : "Falar com a gente"}
      </button>
    </form>
  );
}
