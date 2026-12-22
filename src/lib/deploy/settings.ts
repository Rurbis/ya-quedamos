/*
 * What has to be in place before a version is published (SPEC-launch §3). A value that is missing or
 * belongs to somewhere else would only show up later, as a sign-in that does not work or, worse, as
 * real people writing in the test database. scripts/deploy-settings.ts runs it in GitHub Actions.
 */

export type Target = "dev" | "production";

/** The Supabase project of development. Production has its own. */
export const DEV_PROJECT = "tlffihejfoksnrlyhfhf";

const DEV_SITE = "https://ya-quedamos-dev.rurbis.workers.dev";

/** The variables that the build and the Worker read. All of them are public. */
const NAMES = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
  "NEXT_PUBLIC_CONTACT_EMAIL",
  "NEXT_PUBLIC_LEGAL_ADDRESS",
  "ALERT_EMAIL_FROM",
  "SITE_URL",
] as const;
type Name = (typeof NAMES)[number];

/** Secret keys of the services the app uses, in case one is pasted where the public one goes. */
const SECRET = /sb_secret_|\bre_[A-Za-z0-9]{8}|\bAIza|\bsbp_|service_role|-----BEGIN/;

export type Settings = Readonly<{
  values: Readonly<Record<Name, string>>;
  /** The reference of the Supabase project, for its migrations. */
  project: string;
  /** Nothing is published while there is one. */
  problems: readonly string[];
  /** Published anyway: something will be off. */
  warnings: readonly string[];
}>;

function siteProblem(site: string): string | null {
  if (!URL.canParse(site)) return "SITE_URL is not an address";
  const { protocol, hostname, origin } = new URL(site);
  if (protocol !== "https:") return "SITE_URL has to start with https://";
  if (origin !== site) return `SITE_URL is only the address, without a path: ${origin}`;
  if (hostname.endsWith(".workers.dev")) return "SITE_URL has to be the domain of the app";
  return null;
}

export function readSettings(
  target: Target,
  variables: Readonly<Record<string, string | undefined>>,
  { hasDatabaseToken }: { hasDatabaseToken: boolean },
): Settings {
  const values = Object.fromEntries(
    NAMES.map((name) => [name, variables[name]?.trim() ?? ""]),
  ) as Record<Name, string>;
  if (target === "dev") values.SITE_URL ||= DEV_SITE;

  const problems: string[] = [];
  const warnings: string[] = [];
  const isProduction = target === "production";
  const need = (names: readonly Name[], report: string[], why = "") => {
    for (const name of names) if (!values[name]) report.push(`Missing variable ${name}${why}`);
  };

  need(
    [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
    ],
    problems,
  );
  for (const name of NAMES) {
    // Never print the value: that would be the leak.
    if (SECRET.test(values[name])) problems.push(`${name} looks like a secret key: revoke it`);
    if (/[\r\n]/.test(values[name])) problems.push(`${name} has more than one line`);
  }

  const project =
    /^https:\/\/([a-z0-9]{20})\.supabase\.co$/.exec(values.NEXT_PUBLIC_SUPABASE_URL)?.[1] ?? "";
  if (values.NEXT_PUBLIC_SUPABASE_URL && !project) {
    problems.push("NEXT_PUBLIC_SUPABASE_URL is not https://<project>.supabase.co");
  }

  if (isProduction) {
    need(["SITE_URL"], problems);
    need(
      ["NEXT_PUBLIC_CONTACT_EMAIL", "NEXT_PUBLIC_LEGAL_ADDRESS"],
      problems,
      ": the privacy notice has to say it",
    );
    const site = values.SITE_URL && siteProblem(values.SITE_URL);
    if (site) problems.push(site);
    if (project === DEV_PROJECT) problems.push("Production has the database of development");
    if (/^[123]x0{8}/.test(values.NEXT_PUBLIC_TURNSTILE_SITE_KEY)) {
      problems.push("NEXT_PUBLIC_TURNSTILE_SITE_KEY is a test key: it lets every bot in");
    }
    if (!hasDatabaseToken) problems.push("Missing secret SUPABASE_ACCESS_TOKEN");
    need(["NEXT_PUBLIC_VAPID_PUBLIC_KEY"], warnings, ": the app works without push notices");
    need(["ALERT_EMAIL_FROM"], warnings, ": alerts by email only reach the owner of Resend");
  } else if (!hasDatabaseToken) {
    warnings.push("Without SUPABASE_ACCESS_TOKEN the new migrations have to be applied by hand");
  }

  return { values, project, problems, warnings };
}
