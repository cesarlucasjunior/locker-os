"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { StaffUser } from "@/lib/types";

export default function UsuariosPage() {
  const [users, setUsers] = useState<StaffUser[] | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"TENANT_ADMIN" | "OPERATOR">("OPERATOR");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function reload() {
    api.listUsers().then(setUsers).catch(() => setUsers([]));
  }

  useEffect(reload, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createUser({ email, password, role });
      setEmail("");
      setPassword("");
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao criar usuário.");
    }
  }

  async function handleToggleActive(user: StaffUser) {
    setBusyId(user.id);
    setError(null);
    try {
      await api.setUserActive(user.id, !user.isActive);
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao atualizar usuário.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-1 text-xl font-semibold text-zinc-950 dark:text-zinc-50">Usuários</h1>
      <p className="mb-6 text-sm text-zinc-500">Quem tem acesso ao painel desta operação.</p>

      <form onSubmit={handleCreate} className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">E-mail</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Senha temporária</span>
          <input
            type="text"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-zinc-700 dark:text-zinc-300">Função</span>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "TENANT_ADMIN" | "OPERATOR")}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="OPERATOR">OPERATOR</option>
            <option value="TENANT_ADMIN">TENANT_ADMIN</option>
          </select>
        </label>
        <button
          type="submit"
          className="rounded bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Adicionar usuário
        </button>
        {error && <p className="w-full text-sm text-red-600">{error}</p>}
      </form>

      {users === null ? (
        <p className="text-sm text-zinc-500">Carregando...</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {users.map((u) => (
            <li key={u.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div className="flex items-center gap-3">
                <span className={u.isActive ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-400 line-through"}>
                  {u.email}
                </span>
                <span className="text-xs text-zinc-500">{u.role}</span>
                {!u.isActive && (
                  <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-500 dark:bg-zinc-800">
                    inativo
                  </span>
                )}
              </div>
              <button
                onClick={() => void handleToggleActive(u)}
                disabled={busyId === u.id}
                className="rounded border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                {u.isActive ? "Desativar" : "Reativar"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
