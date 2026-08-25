"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
    } else {
      router.replace(user.role === "SUPER_ADMIN" ? "/tenants" : "/condominios");
    }
  }, [loading, user, router]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-zinc-50 px-6 text-center dark:bg-black">
      <h1 className="text-4xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        Núcleo
      </h1>
      <p className="max-w-md text-lg text-zinc-600 dark:text-zinc-400">
        Você fabrica o locker. A Núcleo faz ele funcionar.
      </p>
    </main>
  );
}
