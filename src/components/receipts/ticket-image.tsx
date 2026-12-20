"use client";

import Image from "next/image";
import { useCallback, useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { cx } from "@/lib/cx";
import type { NewTicket } from "@/lib/expenses/draft";
import { TICKET_URL_FRESH_MS, ticketUrl } from "@/lib/receipts/tickets";
import { createClient } from "@/lib/supabase/client";

type ImageProps = Readonly<{ alt: string; className?: string }>;

/** An empty frame until there is an address. */
function Photo({ url, failed, alt, className }: ImageProps & { url?: string; failed?: boolean }) {
  if (url) {
    return (
      <Image
        src={url}
        alt={alt}
        // The photo keeps its own shape: this is only the one it has until it loads.
        width={600}
        height={800}
        unoptimized
        loading="eager"
        className={className}
      />
    );
  }
  return (
    <span className={cx("block bg-panel", className)}>
      <span className="sr-only">
        {failed ? "No pudimos mostrar la foto del ticket" : "Cargando la foto del ticket…"}
      </span>
    </span>
  );
}

function SavedPhoto({ path, ...props }: ImageProps & { path: string }) {
  const { data, error } = useQuery({
    key: `ticket:${path}`,
    load: () => ticketUrl(createClient(), path),
    freshMs: TICKET_URL_FRESH_MS,
  });
  return <Photo {...props} url={data} failed={Boolean(error)} />;
}

function LocalPhoto({ photo, ...props }: ImageProps & { photo: Blob }) {
  const [url, setUrl] = useState<string>();
  // The address lives exactly as long as what shows it.
  const hold = useCallback(
    (holder: HTMLSpanElement | null) => {
      if (!holder) return;
      const address = URL.createObjectURL(photo);
      setUrl(address);
      return () => URL.revokeObjectURL(address);
    },
    [photo],
  );
  return (
    <span ref={hold} className="contents">
      <Photo {...props} url={url} />
    </span>
  );
}

/** The photo of a ticket, whether it is already saved or still only on this device. */
export function TicketImage({ ticket, ...props }: ImageProps & { ticket: NewTicket | string }) {
  return typeof ticket === "string" ? (
    <SavedPhoto path={ticket} {...props} />
  ) : (
    <LocalPhoto photo={ticket.photo} {...props} />
  );
}
