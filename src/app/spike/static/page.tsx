import type { Metadata } from "next";

// Spike page 1 of 3 (SPEC-foundation §5): a static page shaped like the future landing.
export const dynamic = "force-static";

export const metadata: Metadata = { title: "Spike · página estática", robots: { index: false } };

const FEATURES = [
  ["Planes compartidos", "Un Plan por viaje, casa o salida, con su propia moneda."],
  ["Divide como quieras", "Partes iguales, porcentajes, montos exactos o por artículo."],
  ["Escanea el ticket", "La IA llena los artículos; tú confirmas antes de guardar."],
  ["Quién le debe a quién", "Deudas simplificadas, con el detalle siempre a la mano."],
  ["Invitaciones seguras", "Entra solo quien tiene el link y aprueba el admin."],
  ["Gratis", "Sin anuncios. Un plan de pago solo para grupos grandes."],
] as const;

const STEPS = [
  "Crea un Plan e invita a tus amigos por WhatsApp.",
  "Registra los gastos al momento o escanea el ticket.",
  "Al final, Ya Quedamos te dice cómo quedan las cuentas.",
] as const;

export default function SpikeStaticPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <p className="text-sm font-medium text-neutral-500">Prueba de despliegue · datos ficticios</p>
      <h1 className="mt-2 text-5xl font-bold tracking-tight">Las cuentas claras, sin pleitos.</h1>
      <p className="mt-4 max-w-2xl text-lg text-neutral-600 dark:text-neutral-400">
        Ya Quedamos divide los gastos de tus planes con amigos y te dice quién le debe a quién.
      </p>

      <section className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(([title, body]) => (
          <article
            key={title}
            className="rounded-2xl border border-neutral-200 p-6 dark:border-neutral-800"
          >
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-2 text-neutral-600 dark:text-neutral-400">{body}</p>
          </article>
        ))}
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-bold">Cómo funciona</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-6">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
    </main>
  );
}
