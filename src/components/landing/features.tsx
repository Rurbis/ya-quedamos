import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/lib/cx";
import { PartyVideo } from "./party-video";
import { AppPicture, Phone } from "./phone";

type Feature = { name: string; text: ReactNode; field: string; picture: ReactNode };

const FEATURES: readonly Feature[] = [
  {
    name: "Tómale foto al ticket",
    text: "La inteligencia artificial lee los artículos, los precios y la propina, y llena el gasto por ti. Como se puede equivocar, tú lo revisas antes de guardar.",
    field: "bg-lilac text-ticket-ink",
    picture: (
      <AppPicture
        name="ticket"
        alt="Un ticket recién leído: Tacos Don Beto, $220, con el aviso de revisarlo antes de guardar."
      />
    ),
  },
  {
    name: "Cada quien paga lo que pidió",
    text: "Divide en partes iguales, por artículo, por montos exactos, por porcentaje o por porciones. La propina se reparte sola, según lo que pidió cada quien.",
    field: "bg-panel text-ink",
    picture: (
      <AppPicture
        name="dividir"
        alt="Un ticket dividido por artículo entre cuatro amigos, con lo que le toca a cada uno."
      />
    ),
  },
  {
    name: "Pocas transferencias",
    text: "En vez de pagarse todos contra todos, la app junta las deudas. Entre cuatro amigos bastan tres pagos, aunque haya veinte gastos.",
    field: "bg-brand text-on-brand",
    picture: (
      <AppPicture
        name="saldos"
        alt="La lista para quedar a mano: Diego te paga $1,500.00 y Sofía te paga $1,300.00."
      />
    ),
  },
  {
    name: "El pago lo confirma quien lo recibe",
    text: "Nadie se da por pagado solo. Quien recibe el dinero dice si le llegó, y hasta entonces cambia la cuenta. Con el último pago, hay fiesta.",
    field: "bg-deep text-on-brand",
    picture: <PartyVideo />,
  },
  {
    name: "Todo queda anotado",
    text: "Quién agregó, cambió o borró cada gasto, y cuándo. La renta se anota sola cada mes, las gráficas dicen en qué se fue el dinero y las cuentas se descargan en Excel o PDF.",
    field: "bg-surface text-ink",
    picture: (
      <AppPicture
        name="actividad"
        alt="El historial de un Plan: pagos confirmados y gastos agregados, con su hora."
      />
    ),
  },
];

/** The capabilities, each on a sheet of its own color that slides over the one before. */
export function Features() {
  return (
    <section id="funciones" aria-labelledby="funciones-titulo">
      <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:pb-14">
        <h2 id="funciones-titulo" className="yq-rise text-headline">
          El chat no hace cuentas
        </h2>
        <p className="yq-rise mt-4 max-w-[42ch] text-lead text-pretty">
          Entre los «¿cuánto te debo?» y las fotos de tickets se pierde algo. Aquí no.
        </p>
      </div>
      <div className="yq-sheets">
        {FEATURES.map(({ name, text, field, picture }, place) => (
          <article
            key={name}
            style={{ "--place": place } as CSSProperties}
            className={cx(
              "overflow-hidden rounded-t-xl max-lg:relative max-lg:not-first:-mt-8",
              field,
            )}
          >
            <div className="mx-auto grid h-full max-w-7xl grid-cols-1 px-4 max-lg:pt-9 sm:px-6 lg:grid-cols-12 lg:grid-rows-[5rem_1fr] lg:gap-x-6">
              <h3 className="text-[min(clamp(1.75rem,1.4rem+1.3vw,2.5rem),9vw)] leading-[1.08] font-bold tracking-[-0.03em] lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:self-center">
                {name}
              </h3>
              <p className="mt-3 max-w-[38ch] text-lead text-pretty lg:col-span-5 lg:col-start-1 lg:row-start-2 lg:mt-0 lg:self-end lg:pb-16">
                {text}
              </p>
              <div className="mt-9 h-[27rem] lg:col-span-6 lg:col-start-7 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:h-full lg:pt-12">
                <Phone className="yq-phone-rise mx-auto w-[17.5rem] max-w-full lg:w-[21rem]">
                  {picture}
                </Phone>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
