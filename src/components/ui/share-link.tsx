"use client";

import { Copy, MessageCircle, Share2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { toast } from "@/components/ui/toaster";
import { whatsAppUrl } from "@/lib/invitations/invite-link";

type ShareLinkProps = {
  label: string;
  help?: ReactNode;
  url: string;
  /** What goes to the chat, with the link in it. */
  message: string;
};

/** A link ready to send: by WhatsApp, copied, or with the menu of the phone. */
export function ShareLink({ label, help, url, message }: Readonly<ShareLinkProps>) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copiado");
    } catch {
      toast("No se pudo copiar. Mantén presionado el link para copiarlo.");
    }
  }

  async function share() {
    try {
      await navigator.share({ text: message });
    } catch (error) {
      // Closing the menu without choosing is not a failure.
      if (error instanceof Error && error.name === "AbortError") return;
      toast("No se pudo abrir el menú para compartir. Copia el link.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <TextField
        label={label}
        help={help}
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
      />
      <ButtonLink
        block
        href={whatsAppUrl(message)}
        target="_blank"
        rel="noopener noreferrer"
        icon={<MessageCircle aria-hidden />}
      >
        Mandar por WhatsApp
      </ButtonLink>
      <div className="grid gap-2.5 xs:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]">
        <Button variant="secondary" icon={<Copy aria-hidden />} onClick={() => void copy()}>
          Copiar
        </Button>
        {"share" in navigator ? (
          <Button variant="secondary" icon={<Share2 aria-hidden />} onClick={() => void share()}>
            Compartir
          </Button>
        ) : null}
      </div>
    </div>
  );
}
