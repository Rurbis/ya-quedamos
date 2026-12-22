import { TextLink } from "@/components/ui/text-link";
import { SOURCE_URL } from "@/lib/landing/site";

const PROMISES = [
  {
    name: "Nadie entra sin permiso.",
    text: "El link para invitar vence, se puede cancelar y no enseña ningún monto. Quien administra el Plan acepta a cada persona.",
  },
  {
    name: "Nadie te cambia la cuenta a escondidas.",
    text: "Un gasto lo edita quien lo anotó o quien administra el Plan. Cada cambio queda en el historial, y el historial no se puede borrar.",
  },
  {
    name: "Tu dinero no pasa por aquí.",
    text: "La app no cobra, no transfiere y no pide datos de tu banco. Ustedes se pagan como siempre y aquí lo anotan.",
  },
  {
    name: "Tus datos no se venden.",
    text: "No hay anuncios ni rastreadores. El aviso de privacidad dice qué se guarda, para qué y quién lo procesa.",
  },
  {
    name: "Te vas cuando quieras.",
    text: "Descarga las cuentas de tus Planes y borra la tuya desde Ajustes.",
  },
] as const;

/** What the app does and never does, as a letter on the same torn paper. */
export function Promises() {
  return (
    <section
      id="lo-que-cuidamos"
      aria-labelledby="lo-que-cuidamos-titulo"
      className="px-4 py-24 sm:px-6 lg:py-40"
    >
      <div className="yq-rise">
        <div className="yq-torn-both mx-auto max-w-2xl bg-surface px-5 pt-14 pb-16 sm:px-14 sm:pt-20 sm:pb-24">
          <h2 id="lo-que-cuidamos-titulo" className="text-headline">
            Es dinero <br />
            entre amigos
          </h2>
          <div className="mt-8 flex flex-col gap-5 text-lead text-pretty">
            {PROMISES.map(({ name, text }) => (
              <p key={name}>
                <strong className="font-semibold">{name}</strong> {text}
              </p>
            ))}
            <p>
              <strong className="font-semibold">Y no tienes que creernos.</strong> El código está a
              la vista, con sus reglas de seguridad y sus pruebas:{" "}
              <TextLink href={SOURCE_URL}>revísalo en GitHub</TextLink>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
