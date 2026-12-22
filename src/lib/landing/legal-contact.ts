/*
 * How to reach whoever answers for the app. The law asks for an address in the privacy notice (LFPDPPP,
 * art. 15), and it is personal: both values are settings of the build, not text in a public repository.
 */

export type LegalContact = Readonly<{ email: string; address: string }>;

/** Both values, or null while any of them is missing. */
export function toLegalContact(email = "", address = ""): LegalContact | null {
  const contact = { email: email.trim(), address: address.trim() };
  return contact.email.includes("@") && contact.address !== "" ? contact : null;
}

/** Null until the author sets them: then the legal pages say that the app is not open yet. */
export const LEGAL_CONTACT = toLegalContact(
  process.env.NEXT_PUBLIC_CONTACT_EMAIL,
  process.env.NEXT_PUBLIC_LEGAL_ADDRESS,
);

export const PRIVACY_PATH = "/privacidad";
export const TERMS_PATH = "/terminos";
