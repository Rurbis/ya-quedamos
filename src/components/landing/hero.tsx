import { ButtonLink } from "@/components/ui/button";
import { AppPicture, Phone, PreloadPicture } from "./phone";

/** The ticket of the app, as tall as the page: it peeks over the phone that it is holding. */
function TicketWithPhone() {
  const eyes = [150, 258];
  return (
    <div className="yq-hero-ticket relative mx-auto flow-root w-full max-w-96 lg:max-w-none">
      <svg aria-hidden viewBox="0 0 400 1000" className="absolute inset-x-0 top-0 w-full">
        <path d="M20 66Q20 18 68 18H330V1000H20Z" fill="var(--yq-ticket-mid)" />
        <path d="M44 62Q44 10 96 10H312Q364 10 364 62V1000H44Z" fill="var(--yq-lilac)" />
        {eyes.map((x) => (
          <g key={x} className="yq-ticket-eye">
            <ellipse cx={x} cy={94} rx={34} ry={40} fill="white" />
            <circle cx={x} cy={106} r={19} fill="var(--yq-ticket-ink)" />
            <circle cx={x + 7} cy={98} r={6} fill="white" />
          </g>
        ))}
        <path
          d="M172 152Q204 184 236 152"
          fill="none"
          stroke="var(--yq-ticket-ink)"
          strokeWidth={13}
          strokeLinecap="round"
        />
      </svg>
      <Phone className="relative mx-auto mt-[51%] w-[66%]">
        <AppPicture
          first
          name="viaje"
          alt="Un Plan en la app: Viaje a la playa. Te deben $3,500.00, faltan 3 pagos y hay cuatro amigos."
        />
      </Phone>
      <svg
        aria-hidden
        viewBox="0 0 400 1000"
        fill="none"
        stroke="var(--yq-ticket-mid)"
        strokeWidth={30}
        strokeLinecap="round"
        className="pointer-events-none absolute inset-x-0 top-0 w-full"
      >
        <path d="M32 300Q-2 352 34 386Q54 402 88 390" />
        <path d="M364 300Q402 352 366 386Q346 402 312 390" />
      </svg>
    </div>
  );
}

export function Hero() {
  return (
    <section
      aria-labelledby="titulo"
      className="yq-torn overflow-hidden bg-deep pb-3 text-on-brand"
    >
      <PreloadPicture name="viaje" />
      <div className="mx-auto grid max-w-7xl grid-cols-1 px-4 sm:px-6 lg:h-[min(calc(100svh-6rem),50rem)] lg:grid-cols-12 lg:gap-6">
        <div className="pt-6 lg:col-span-7 lg:self-center lg:pt-0 lg:pb-20">
          <h1 id="titulo" className="text-poster">
            Cuentas claras, <br />
            amistades largas
          </h1>
          <p className="mt-5 max-w-[34ch] text-lead text-pretty lg:mt-8">
            Anota lo que gastan entre amigos y Ya Quedamos te dice quién le paga a quién, y cuánto.
            Es gratis.
          </p>
          <ButtonLink
            href="#empieza"
            variant="onBrand"
            className="mt-6 max-sm:w-full lg:mt-9 lg:min-h-15 lg:px-7"
          >
            Crear mi primer Plan
          </ButtonLink>
        </div>
        <div className="mt-9 h-[27rem] lg:col-span-5 lg:mt-0 lg:h-full lg:pt-2">
          <TicketWithPhone />
        </div>
      </div>
    </section>
  );
}
