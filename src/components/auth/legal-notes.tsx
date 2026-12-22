import type { ReactNode } from "react";
import { TextLink } from "@/components/ui/text-link";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/landing/legal-contact";
import { OWNER } from "@/lib/landing/site";

/** Opens next to the form, so what was already written in it is not lost. */
function LegalLink({ href, children }: Readonly<{ href: string; children: ReactNode }>) {
  return (
    <TextLink href={href} target="_blank" prefetch={false}>
      {children}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </TextLink>
  );
}

const Terms = () => <LegalLink href={TERMS_PATH}>Términos</LegalLink>;
const Privacy = () => <LegalLink href={PRIVACY_PATH}>Aviso de privacidad</LegalLink>;

/** The short privacy notice (LFPDPPP, art. 16), before anybody gives a piece of data. */
export function SignInNote() {
  return (
    <p className="text-center text-body-sm text-pretty text-ink-muted">
      {`${OWNER}, quien opera la app, usa tu correo para crear tu cuenta y mandarte tus códigos. `}
      Puedes corregir o borrar tus datos en Ajustes. Lee el <Privacy /> y los <Terms />.
    </p>
  );
}

/** What pressing "Listo" means. Nobody can use the app without going through here. */
export function ConsentNote() {
  return (
    <p className="text-body-sm text-pretty text-ink-muted">
      Al tocar «Listo» confirmas que tienes 18 años o más, aceptas los <Terms /> y das tu
      consentimiento para guardar tus gastos y pagos como dice el <Privacy />.
    </p>
  );
}
