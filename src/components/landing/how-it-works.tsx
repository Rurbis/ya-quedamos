import { TripSlip } from "./trip-slip";

const STEPS = [
  {
    name: "Arma el Plan",
    text: "Ponle nombre y manda el link al grupo. Tú decides quién entra.",
  },
  {
    name: "Anoten lo que gastan",
    text: "Quién pagó, cuánto y entre quiénes. O tómenle foto al ticket.",
  },
  {
    name: "Páguense y listo",
    text: "La app junta todas las deudas en unos cuantos pagos. Quien recibe el dinero lo confirma.",
  },
] as const;

export function HowItWorks() {
  return (
    <section
      id="como-funciona"
      aria-labelledby="como-funciona-titulo"
      className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-4 py-24 sm:px-6 lg:grid-cols-12 lg:gap-6 lg:py-40"
    >
      <div className="lg:col-span-6">
        <h2 id="como-funciona-titulo" className="yq-rise text-headline">
          Del primer gasto <br />
          al último pago
        </h2>
        <ol className="mt-10 flex max-w-[32rem] flex-col gap-8 lg:mt-14 lg:gap-10">
          {STEPS.map(({ name, text }) => (
            <li key={name} className="yq-rise">
              <h3 className="text-title">{name}</h3>
              <p className="mt-1.5 max-w-[38ch] text-lead text-pretty">{text}</p>
            </li>
          ))}
        </ol>
        <p className="yq-needs-script yq-rise mt-10 max-w-[34ch] text-body-sm text-ink-muted lg:mt-14">
          El ticket de este viaje funciona de verdad: toca «Ya pagó» y mira cómo se pone.
        </p>
      </div>
      <div className="yq-rise lg:col-span-5 lg:col-start-8">
        <TripSlip />
      </div>
    </section>
  );
}
