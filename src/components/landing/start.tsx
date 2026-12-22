import { Ticket } from "@/components/brand/ticket";
import { InstallButton } from "./install-button";
import { StartForm } from "./start-form";

/** The page ends with the app's first form already open. */
export function Start() {
  return (
    <section
      id="empieza"
      aria-labelledby="empieza-titulo"
      className="yq-on-violet yq-torn-top bg-brand pt-3 text-on-brand"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 pt-20 pb-24 sm:px-6 lg:min-h-[44rem] lg:grid-cols-12 lg:gap-6 lg:py-28">
        <div className="yq-rise lg:col-span-6 lg:self-end">
          <h2 id="empieza-titulo" className="text-headline">
            Empieza por <br />
            el nombre
          </h2>
          <p className="mt-5 max-w-[36ch] text-lead text-pretty">
            Escríbelo y sigue: entras con Google o con tu correo, y mandas el link al grupo.
          </p>
        </div>
        <div className="yq-rise lg:col-span-5 lg:col-start-8 lg:self-center">
          <Ticket mood="settled" className="mx-auto -mb-5 h-44 max-w-full lg:h-56" />
          <StartForm />
          <InstallButton />
        </div>
      </div>
    </section>
  );
}
