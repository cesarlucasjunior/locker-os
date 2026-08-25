import Link from "next/link";
import { LeadForm } from "@/components/lead-form";

const PILLARS = [
  {
    icon: "🔌",
    title: "Funciona com qualquer locker",
    text: "Não importa o fabricante do seu equipamento — a Núcleo se conecta e assume o controle inteligente.",
  },
  {
    icon: "💬",
    title: "Tudo pelo WhatsApp",
    text: "Seu morador recebe uma mensagem, aperta um botão e retira a encomenda. Sem baixar aplicativo, sem aprender nada novo.",
  },
  {
    icon: "🔗",
    title: "Fácil de conectar",
    text: "Sua equipe e seus sistemas se conectam à Núcleo sem dor de cabeça técnica nem projeto meses a fio.",
  },
];

const FLOW_STEPS = [
  { icon: "📦", label: "Entrega chega" },
  { icon: "🧠", label: "Núcleo escolhe o compartimento certo" },
  { icon: "💬", label: "Morador recebe aviso no WhatsApp" },
  { icon: "👆", label: "Um toque autoriza a retirada" },
  { icon: "🔓", label: "Locker abre sozinho" },
];

const SECURITY_POINTS = [
  "Cada empresa enxerga só os dados da própria operação — total separação entre clientes.",
  "O link de retirada não pode ser reutilizado nem forjado por outra pessoa.",
  "O WhatsApp nunca fala direto com o locker: quem decide abrir é sempre a Núcleo.",
  "Um comando de abertura nunca é executado duas vezes por engano ou falha de rede.",
  "Toda abertura fica registrada — sempre dá pra saber quem, quando e o quê.",
];

const PLANS = [
  { name: "Starter", limit: "até 3 lockers", note: "Para começar e validar a operação" },
  { name: "Pro", limit: "até 20 lockers", note: "Para operações em crescimento" },
  { name: "Enterprise", limit: "sob medida", note: "Para grandes operadores e fabricantes" },
];

const FAQ = [
  {
    q: "O morador precisa instalar um aplicativo?",
    a: "Não. Ele recebe uma mensagem no WhatsApp, aperta um botão e pronto. Existe também uma opção simples pela internet para quem não estiver com o WhatsApp à mão.",
  },
  {
    q: "Funciona com o locker que eu já tenho?",
    a: "Sim. A Núcleo não fabrica hardware — ela se conecta ao equipamento que você já usa e assume a parte inteligente da operação.",
  },
  {
    q: "Preciso trocar de fabricante para usar a Núcleo?",
    a: "Não, e essa é a ideia: no futuro, se você trocar de fabricante, sua operação continua funcionando do mesmo jeito.",
  },
  {
    q: "É seguro? Alguém pode abrir o locker errado?",
    a: "Não. Cada abertura passa por uma verificação no nosso sistema antes de acontecer — o WhatsApp é só o mensageiro, quem decide é a Núcleo.",
  },
];

export default function LandingPage() {
  return (
    <main className="flex-1 bg-zinc-950 text-zinc-50">
      <header className="sticky top-0 z-10 border-b border-white/10 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-lg font-semibold">Núcleo</span>
          <nav className="hidden gap-6 text-sm text-zinc-400 sm:flex">
            <a href="#como-funciona" className="hover:text-white">Como funciona</a>
            <a href="#seguranca" className="hover:text-white">Segurança</a>
            <a href="#planos" className="hover:text-white">Planos</a>
            <a href="#faq" className="hover:text-white">Dúvidas</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-zinc-400 hover:text-white">
              Entrar
            </Link>
            <a
              href="#contato"
              className="rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 px-4 py-2 text-sm font-medium text-zinc-950 hover:opacity-90"
            >
              Falar com a gente
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-6 py-28 text-center">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-40"
          style={{
            background:
              "radial-gradient(600px circle at 50% 0%, rgba(59,130,246,0.25), transparent 70%)",
          }}
        />
        <h1 className="mx-auto max-w-3xl text-5xl font-semibold tracking-tight sm:text-7xl">
          Seu locker.{" "}
          <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
            Nosso cérebro.
          </span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-zinc-400">
          A inteligência que transforma qualquer locker em um sistema automático de entregas —
          sem aplicativo, sem complicação, sem trocar de equipamento.
        </p>
        <div className="mt-10 flex justify-center gap-3">
          <a
            href="#contato"
            className="rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 px-7 py-3 text-sm font-semibold text-zinc-950 hover:opacity-90"
          >
            Conhecer a plataforma
          </a>
          <a
            href="#como-funciona"
            className="rounded-full border border-white/20 px-7 py-3 text-sm font-medium text-zinc-200 hover:bg-white/5"
          >
            Ver como funciona
          </a>
        </div>
      </section>

      {/* Fluxo */}
      <section id="como-funciona" className="border-y border-white/10 bg-zinc-900/40 py-20">
        <div className="mx-auto max-w-5xl px-6">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Do pacote na porta ao aviso no bolso</h2>
          <p className="mx-auto mt-3 max-w-md text-center text-sm text-zinc-400">
            Cinco passos, nenhum deles manual pra você.
          </p>
          <div className="relative mt-16 flex flex-wrap items-start justify-center gap-x-4 gap-y-10">
            <div className="absolute left-[10%] right-[10%] top-8 hidden h-px bg-gradient-to-r from-blue-500/0 via-blue-400/60 to-cyan-300/0 sm:block" />
            {FLOW_STEPS.map((step) => (
              <div key={step.label} className="flex w-32 flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-blue-400/30 bg-zinc-950 text-2xl shadow-[0_0_20px_rgba(59,130,246,0.35)]">
                  {step.icon}
                </div>
                <p className="mt-3 text-xs text-zinc-300">{step.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pilares */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid gap-6 sm:grid-cols-3">
          {PILLARS.map((p) => (
            <div
              key={p.title}
              className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/5 to-transparent p-6"
            >
              <span className="text-2xl">{p.icon}</span>
              <h3 className="mt-3 font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm text-zinc-400">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Segurança */}
      <section id="seguranca" className="border-t border-white/10 bg-zinc-900/40 py-20">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Feito pra ser confiável</h2>
          <p className="mx-auto mt-3 max-w-md text-center text-sm text-zinc-400">
            O WhatsApp é só o mensageiro. Quem decide abrir um locker é sempre a Núcleo.
          </p>
          <ul className="mx-auto mt-10 max-w-xl space-y-3">
            {SECURITY_POINTS.map((point) => (
              <li key={point} className="flex gap-3 text-sm text-zinc-300">
                <span className="text-cyan-300">✓</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Planos */}
      <section id="planos" className="mx-auto max-w-5xl px-6 py-20">
        <h2 className="text-center text-2xl font-semibold sm:text-3xl">Planos</h2>
        <p className="mx-auto mt-3 max-w-md text-center text-sm text-zinc-400">
          Preço sob conversa — cada operação tem um tamanho diferente.
        </p>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/5 to-transparent p-6 text-center"
            >
              <h3 className="font-semibold tracking-wide text-cyan-300">{plan.name}</h3>
              <p className="mt-2 text-2xl font-semibold">{plan.limit}</p>
              <p className="mt-2 text-sm text-zinc-400">{plan.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-white/10 bg-zinc-900/40 py-20">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Dúvidas comuns</h2>
          <div className="mt-10 space-y-6">
            {FAQ.map((item) => (
              <div key={item.q}>
                <h3 className="font-medium text-zinc-100">{item.q}</h3>
                <p className="mt-1 text-sm text-zinc-400">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contato */}
      <section id="contato" className="mx-auto max-w-2xl px-6 py-20">
        <h2 className="text-center text-2xl font-semibold sm:text-3xl">Fale com a gente</h2>
        <p className="mx-auto mt-3 max-w-md text-center text-sm text-zinc-400">
          Conta um pouco sobre sua operação — respondemos em breve.
        </p>
        <div className="mt-10">
          <LeadForm />
        </div>
      </section>

      <footer className="border-t border-white/10 py-8">
        <div className="mx-auto max-w-6xl px-6 text-center text-xs text-zinc-500">
          Núcleo — a inteligência por trás do seu locker.
        </div>
      </footer>
    </main>
  );
}
