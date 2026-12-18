"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { visibleTheme } from "@/components/theme/theme-store";
import { BotCheckError, createBotCheck, type BotCheck as Check } from "@/lib/auth/bot-check";

export type BotCheckHandle = Pick<Check, "takeToken">;

function siteKey(): string {
  const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!key) {
    throw new Error("Missing NEXT_PUBLIC_TURNSTILE_SITE_KEY. Copy .env.example to .env.local.");
  }
  return key;
}

/** Where Turnstile lives. Takes no room unless Cloudflare asks the person to tick a box. */
export function BotCheck({ ref }: Readonly<{ ref: Ref<BotCheckHandle> }>) {
  const box = useRef<HTMLDivElement>(null);
  const check = useRef<Check | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const created = createBotCheck(box.current, { siteKey: siteKey(), theme: visibleTheme() });
    check.current = created;
    return () => {
      check.current = null;
      created.close();
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      takeToken: () => check.current?.takeToken() ?? Promise.reject(new BotCheckError()),
    }),
    [],
  );

  return <div ref={box} />;
}
