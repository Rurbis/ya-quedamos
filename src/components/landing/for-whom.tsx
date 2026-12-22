import { SegmentedControl } from "@/components/ui/segmented-control";
import { AppPicture, Phone } from "./phone";

const GROUPS = [
  {
    id: "viajes",
    label: "Viajes",
    title: "Paga quien puede en el momento",
    text: "Uno pone la casa, otro la gasolina y otro los tacos. Al volver ya saben cómo quedan, sin sacar la calculadora en la carretera.",
    picture: "viaje",
    alt: "El Plan Viaje a la playa, con cuatro amigos y tres pagos por hacer.",
  },
  {
    id: "roomies",
    label: "Roomies",
    title: "La renta se anota sola",
    text: "La renta, el internet y lo que se repite cada mes entran solos en su fecha. El súper se divide cuando toca.",
    picture: "depa",
    alt: "El Plan Depa, entre tres roomies: debes $3,273.67 de la renta, el internet y el súper.",
  },
  {
    id: "parejas",
    label: "Parejas",
    title: "No todo es mitad y mitad",
    text: "Sesenta y cuarenta, uno la cena y otro el concierto, o como ustedes acuerden. La cuenta sale igual de clara.",
    picture: "pareja",
    alt: "El Plan Ana y Diego: falta un pago de $944.00.",
  },
  {
    id: "fiestas",
    label: "Fiestas",
    title: "También cuentan los que no tienen la app",
    text: "Agrega al tío Juan solo con su nombre y ya entra en la división. Si un día crea su cuenta, se queda con sus gastos.",
    picture: "posada",
    alt: "El Plan Posada 2026, con dos amigos con cuenta y cuatro que solo están por su nombre.",
  },
] as const;

/** The same app for four kinds of group. The choice works without JavaScript (landing.css). */
export function ForWhom() {
  return (
    <section
      aria-labelledby="para-quien-titulo"
      className="yq-choice overflow-hidden bg-panel text-ink"
    >
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:py-36">
        <h2 id="para-quien-titulo" className="yq-rise text-headline">
          Para el viaje <br className="lg:hidden" />y para la renta
        </h2>
        <SegmentedControl
          legend="¿Con quién compartes gastos?"
          hideLegend
          name="grupo"
          defaultValue="viajes"
          options={GROUPS.map(({ id, label }) => ({ value: id, label }))}
          className="mt-8 max-w-lg lg:mt-10"
        />
        {GROUPS.map(({ id, title, text, picture, alt }) => (
          <div
            key={id}
            data-choice={id}
            className="yq-choice-panel mt-10 grid-cols-1 items-center gap-10 lg:-mt-36 lg:grid-cols-12 lg:gap-6"
          >
            <div className="lg:col-span-6 lg:pt-36">
              <h3 className="text-[clamp(1.5rem,1.2rem+1vw,2.125rem)] leading-[1.1] font-semibold tracking-[-0.025em] text-balance">
                {title}
              </h3>
              <p className="mt-3 max-w-[40ch] text-lead text-pretty">{text}</p>
            </div>
            <Phone className="mx-auto w-[18rem] max-w-full lg:col-span-4 lg:col-start-9 lg:w-[20rem]">
              <AppPicture name={picture} alt={alt} />
            </Phone>
          </div>
        ))}
      </div>
    </section>
  );
}
