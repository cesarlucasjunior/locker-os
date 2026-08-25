"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { Subscription } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/condominios", label: "Condomínios" },
  { href: "/lockers", label: "Lockers" },
  { href: "/entregas", label: "Entregas" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [subscription, setSubscription] = useState<Subscription | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (user && user.role !== "SUPER_ADMIN") {
      api.getMySubscription().then(setSubscription).catch(() => setSubscription(null));
    }
  }, [user]);

  if (loading || !user) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
        Carregando...
      </div>
    );
  }

  // SUPER_ADMIN não tem tenant — só telas cross-tenant fazem sentido pra ele.
  // Usuários e Auditoria são só pra TENANT_ADMIN, não OPERATOR.
  const navItems =
    user.role === "SUPER_ADMIN"
      ? [
          { href: "/backoffice", label: "Backoffice" },
          { href: "/tenants", label: "Tenants" },
          { href: "/leads", label: "Leads" },
        ]
      : user.role === "TENANT_ADMIN"
        ? [...NAV_ITEMS, { href: "/usuarios", label: "Usuários" }, { href: "/auditoria", label: "Auditoria" }]
        : NAV_ITEMS;

  return (
    <div className="flex min-h-full flex-1">
      <aside className="flex w-56 flex-col border-r border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mb-8 px-2 text-lg font-semibold text-zinc-950 dark:text-zinc-50">Núcleo</div>
        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded px-3 py-2 text-sm ${
                pathname?.startsWith(item.href)
                  ? "bg-zinc-900 text-white dark:bg-zinc-50 dark:text-zinc-900"
                  : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-zinc-200 pt-4 text-xs text-zinc-500 dark:border-zinc-800">
          <div className="mb-2">{user.role}</div>
          {subscription && (
            <div className="mb-2">
              Plano {subscription.plan.name}
              {subscription.plan.maxLockers !== null && ` (até ${subscription.plan.maxLockers} lockers)`}
            </div>
          )}
          <button onClick={() => void logout()} className="underline hover:text-zinc-900 dark:hover:text-zinc-100">
            Sair
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto p-8">{children}</main>
    </div>
  );
}
