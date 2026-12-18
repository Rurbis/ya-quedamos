"use client";

/**
 * Renders an inline script that runs during HTML parsing. React warns in development when rendering
 * produces <script> tags, so the client copy is inert (type="text/plain"); suppressHydrationWarning
 * covers the type mismatch.
 * Source: Next.js guide "Preventing flash before hydration" → Extracting a reusable component
 * (node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md).
 */
export function InlineScript({ html }: Readonly<{ html: string }>) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
