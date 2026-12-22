/**
 * Where the site lives, set when it is built (SITE_URL in .github/workflows/deploy.yml). Search engines
 * and the apps that preview a link need whole addresses.
 */
export const SITE_URL = new URL(process.env.SITE_URL || "http://localhost:3000");

/** The address that Cloudflare gives is for trying things out: it does not compete with the domain. */
export const canBeIndexed = ({ hostname }: URL): boolean => !hostname.endsWith(".workers.dev");
