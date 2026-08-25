import Link from "next/link";
import { LeadForm } from "@/components/lead-form";

const PILLARS = [
  {
    icon: "🔌",
    title: "Hardware agnostic",
    text: "Qualquer fabricante integra seu locker à Núcleo. O domínio nunca conhece protocolo, marca ou fabricante — só uma interface.",
  },
  {
    icon: "💬",
    title: "WhatsApp-first",
    text: "O morador não instala aplicativo, não cria conta, não digita código. Recebe uma mensagem e clica em um botão.",
  },
  {
    icon: "🔗",
    title: "API-first",
    text: "Fabricantes, operadores e sistemas externos se integram através de APIs bem definidas, não de integrações sob medida.",
  },
];

const FLOW_STEPS = [
  "Entrega chega",
  "Núcleo aloca o compartimento",
  "Encomenda armazenada",
  "WhatsApp: \"📦 Chegou\"",
  "Morador clica em retirar",
  "Núcleo autoriza",
  "Hardware abre",
  "Compartimento livre de novo",
];

const SECURITY_POINTS = [
  "Isolamento multi-tenant real — todo dado é filtrado pelo tenant do contexto autenticado, nunca por um campo enviado pelo cliente.",
  "Token de retirada com hash — o valor bruto nunca fica salvo em texto puro, só existe até a notificação ser enviada.",
  "Autorização em duas camadas — o link do WhatsApp valida o token, mas quem decide abrir o locker é sempre o backend, nunca o link em si.",
  "Comandos e eventos de hardware idempotentes — reenvio ou duplicidade nunca abre o locker duas vezes.",
  "Toda ação crítica é auditada — quem, quando, o quê, sem guardar dado sensível em texto puro.",
];

const PLANS = [
  { name: "STARTER", limit: "até 3 lockers", note: "Para validar a operação" },
  { name: "PRO", limit: "até 20 lockers", note: "Para operação em escala" },
  { name: "ENTERPRISE", limit: "sob medida", note: "Para grandes operadores e fabricantes" },
];

const FAQ = [
  {
    q: "O morador precisa instalar um aplicativo?",
    a: "Não. O fluxo principal é inteiramente pelo WhatsApp — recebe a mensagem, clica no link, retira. Existe um fallback web para quando o WhatsApp não é uma opção.",
  },
  {
    q: "Funciona com o locker que eu já tenho?",
    a: "A Núcleo não fabrica hardware. A camada de integração é uma interface — qualquer fabricante consegue se conectar sem que o resto do sistema mude.",
  },
  {
    q: "Preciso trocar de fabricante para usar a Núcleo?",
    a: "Não. O objetivo é justamente o contrário: você pode trocar de fabricante no futuro sem reescrever a operação.",
  },
  {
    q: "Como funciona a segurança da retirada?",
    a: "O WhatsApp nunca fala direto com o hardware. Todo pedido de abertura passa por validação no backend — token, tenant, status da entrega e status do locker — antes de qualquer comando ser emitido.",
  },
];

export default function LandingPage() {
  return (
    <main className="flex-1 bg-white text-zinc-900 dark:bg-black dark:text-zinc-50">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-black/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-lg font-semibold">Núcleo</span>
          <nav className="hidden gap-6 text-sm text-zinc-600 sm:flex dark:text-zinc-400">
            <a href="#como-funciona" className="hover:text-zinc-900 dark:hover:text-zinc-100">
              Como funciona
            </a>
            <a href="#seguranca" className="hover:text-zinc-900 dark:hover:text-zinc-100">
              Segurança
            </a>
            <a href="#planos" className="hover:text-zinc-900 dark:hover:text-zinc-100">
              Planos
            </a>
            <a href="#faq" className="hover:text-zinc-900 dark:hover:text-zinc-100">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100">
              Entrar
            </Link>
            <a
              href="#contato"
              className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900"
            >
              Falar com a gente
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-4xl px-6 py-24 text-center">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
          Seu locker. <span className="text-zinc-400 dark:text-zinc-600">Nosso cérebro.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
          Uma plataforma independente de hardware para operar smart lockers, conectar dispositivos
          e automatizar entregas e retiradas — sem aplicativo, sem login do morador.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <a
            href="#contato"
            className="rounded bg-zinc-900 px-6 py-3 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900"
          >
            Conhecer a plataforma
          </a>
          <a
            href="#como-funciona"
            className="rounded border border-zinc-300 px-6 py-3 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Ver como funciona
          </a>
        </div>
      </section>

      {/* Fluxo */}
      <section className="border-y border-zinc-200 bg-zinc-50 py-16 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto max-w-5xl px-6">
          <div className="flex flex-wrap items-center justify-center gap-3 text-sm font-medium">
            {["FABRICANTE", "LOCKER", "NÚCLEO", "WHATSAPP", "MORADOR"].map((step, i, arr) => (
              <div key={step} className="flex items-center gap-3">
                <span className="rounded-lg border border-zinc-300 bg-white px-4 py-2 dark:border-zinc-700 dark:bg-zinc-900">
                  {step}
                </span>
                {i < arr.length - 1 && <span className="text-zinc-400">→</span>}
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-zinc-500">
            Você fabrica o hardware. Nós fornecemos o software que conecta tudo isso.
          </p>
        </div>
      </section>

      {/* Pilares */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid gap-8 sm:grid-cols-3">
          {PILLARS.map((p) => (
            <div key={p.title} className="rounded-lg border border-zinc-200 p-6 dark:border-zinc-800">
              <span className="text-2xl">{p.icon}</span>
              <h3 className="mt-3 font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="border-t border-zinc-200 bg-zinc-50 py-20 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto max-w-4xl px-6">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Como funciona</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-sm text-zinc-600 dark:text-zinc-400">
            O fluxo principal do produto, do momento em que a entrega chega até o compartimento
            ficar livre de novo.
          </p>
          <ol className="mx-auto mt-10 max-w-md space-y-4">
            {FLOW_STEPS.map((step, i) => (
              <li key={step} className="flex items-center gap-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-medium text-white dark:bg-zinc-50 dark:text-zinc-900">
                  {i + 1}
                </span>
                <span className="text-sm text-zinc-700 dark:text-zinc-300">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Segurança */}
      <section id="seguranca" className="mx-auto max-w-4xl px-6 py-20">
        <h2 className="text-center text-2xl font-semibold sm:text-3xl">Segurança não é opcional</h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm text-zinc-600 dark:text-zinc-400">
          O WhatsApp é só o canal. A autoridade que decide abrir um locker é sempre a Núcleo.
        </p>
        <ul className="mx-auto mt-10 max-w-2xl space-y-3">
          {SECURITY_POINTS.map((point) => (
            <li key={point} className="flex gap-3 text-sm text-zinc-700 dark:text-zinc-300">
              <span className="text-zinc-400">✓</span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Planos */}
      <section id="planos" className="border-t border-zinc-200 bg-zinc-50 py-20 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto max-w-5xl px-6">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Planos</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-sm text-zinc-600 dark:text-zinc-400">
            Preço sob conversa — cada operação tem um volume e um contexto diferente.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className="rounded-lg border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-950"
              >
                <h3 className="font-semibold tracking-wide">{plan.name}</h3>
                <p className="mt-2 text-2xl font-semibold">{plan.limit}</p>
                <p className="mt-2 text-sm text-zinc-500">{plan.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-6 py-20">
        <h2 className="text-center text-2xl font-semibold sm:text-3xl">Perguntas frequentes</h2>
        <div className="mt-10 space-y-6">
          {FAQ.map((item) => (
            <div key={item.q}>
              <h3 className="font-medium">{item.q}</h3>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contato */}
      <section id="contato" className="border-t border-zinc-200 bg-zinc-50 py-20 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto max-w-2xl px-6">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Fale com a gente</h2>
          <p className="mx-auto mt-3 max-w-md text-center text-sm text-zinc-600 dark:text-zinc-400">
            Conta um pouco sobre sua operação — respondemos em breve.
          </p>
          <div className="mt-10">
            <LeadForm />
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200 py-8 dark:border-zinc-800">
        <div className="mx-auto max-w-6xl px-6 text-center text-xs text-zinc-500">
          Núcleo — infraestrutura de software para smart lockers.
        </div>
      </footer>
    </main>
  );
}
