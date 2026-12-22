import { TextLink } from "@/components/ui/text-link";
import { LEGAL_CONTACT } from "@/lib/landing/legal-contact";

/** Goes after "escribe": where to write to, or what to say while there is no email. */
export function ContactEmail() {
  if (!LEGAL_CONTACT) return <>al correo de contacto</>;
  return (
    <>
      a <TextLink href={`mailto:${LEGAL_CONTACT.email}`}>{LEGAL_CONTACT.email}</TextLink>
    </>
  );
}

export function ContactAddress() {
  return <>{LEGAL_CONTACT ? LEGAL_CONTACT.address : "el que se publicará aquí"}</>;
}
