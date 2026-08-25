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

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-400/50 focus:outline-none";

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
      <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
        <p className="text-2xl">✅</p>
        <p className="mt-2 text-lg font-semibold text-zinc-100">Recebemos seu contato.</p>
        <p className="mt-1 text-sm text-zinc-400">Nosso time responde em breve.</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-white/5 p-6 sm:grid-cols-2 sm:p-8"
    >
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-300">Nome</span>
        <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-300">Empresa</span>
        <input required value={company} onChange={(e) => setCompany(e.target.value)} className={inputClass} />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-300">E-mail</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-300">WhatsApp</span>
        <input
          required
          placeholder="+5511999999999"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-300">Quantos lockers (aprox.)</span>
        <input
          type="number"
          min={1}
          value={lockerCount}
          onChange={(e) => setLockerCount(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="text-sm sm:col-span-1">
        <span className="mb-1 block text-zinc-300">Tipo de operação</span>
        <select value={operationType} onChange={(e) => setOperationType(e.target.value)} className={inputClass}>
          {OPERATION_TYPES.map((o) => (
            <option key={o} value={o} className="bg-zinc-900">
              {o}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm sm:col-span-2">
        <span className="mb-1 block text-zinc-300">Mensagem (opcional)</span>
        <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} />
      </label>

      {error && <p className="text-sm text-red-400 sm:col-span-2">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 px-6 py-2.5 text-sm font-semibold text-zinc-950 hover:opacity-90 disabled:opacity-50 sm:col-span-2"
      >
        {submitting ? "Enviando..." : "Falar com a gente"}
      </button>
    </form>
  );
}
