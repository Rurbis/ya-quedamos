"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { useAccount } from "@/components/auth/account-provider";
import { useQuery } from "@/components/data/use-query";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { ListSkeleton, Skeleton } from "@/components/ui/screen-states";
import { ShareLink } from "@/components/ui/share-link";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { friendMessage, friendPath } from "@/lib/friends/friend-link";
import { renewFriendCode, setTakesRequests } from "@/lib/friends/friends";
import { createClient } from "@/lib/supabase/client";
import { friendSettingsQuery, friendSuggestionsQuery, qrQuery } from "./friend-queries";
import { FriendSuggestions } from "./friend-suggestions";

/** Dark on light in both themes: many cameras do not read them the other way around. */
function QrCode({ url }: Readonly<{ url: string }>) {
  const { displayName } = useAccount().account.profile;
  const { data: qr, error } = useQuery(qrQuery(url));
  // The link is right below: without the drawing there is still a way.
  if (error !== undefined && !qr) return null;
  return (
    <figure className="flex flex-col items-center gap-2">
      <div className="w-full max-w-60 overflow-hidden rounded-lg bg-cream">
        {qr ? (
          <svg
            role="img"
            aria-label="Código QR de tu link"
            viewBox={`0 0 ${qr.size} ${qr.size}`}
            shapeRendering="crispEdges"
            className="block w-full text-ticket-ink"
          >
            <path fill="currentColor" d={qr.path} />
          </svg>
        ) : (
          <Skeleton className="aspect-square w-full" />
        )}
      </div>
      <figcaption className="text-center text-body-sm text-pretty text-ink-muted">
        <b className="wrap-anywhere text-ink">{displayName}</b>
        <br />
        Que lo lean con la cámara de su celular
      </figcaption>
    </figure>
  );
}

function RenewLink() {
  const task = useTask();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button
        variant="quiet"
        icon={<RefreshCw aria-hidden />}
        onClick={() => {
          task.clearError();
          setAsking(true);
        }}
      >
        Cambiar mi link
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="¿Cambiar tu link?"
        description="El que ya mandaste y su código QR dejan de servir. Tus amigos siguen siendo tus amigos."
        confirmLabel="Cambiar"
        cancelLabel="Mejor no"
        loading={task.busy}
        error={task.error}
        onConfirm={() =>
          void task.run(async () => {
            await renewFriendCode(createClient());
            await queryCache.refresh();
            setAsking(false);
            toast("Listo, este es tu link nuevo");
          })
        }
      />
    </>
  );
}

function OwnLink() {
  const { data: settings, error } = useQuery(friendSettingsQuery);
  const task = useTask();
  if (!settings) {
    return error === undefined ? (
      <ListSkeleton rows={2} label="Cargando tu link" />
    ) : (
      <FormError>{describeError(error)}</FormError>
    );
  }
  if (!settings.takesRequests) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-body text-ink">
          No estás recibiendo solicitudes de amistad, así que tu link no funciona.
        </p>
        <FormError>{task.error}</FormError>
        <Button
          block
          loading={task.busy}
          onClick={() =>
            void task.run(async () => {
              await setTakesRequests(createClient(), true);
              await queryCache.refresh();
            })
          }
        >
          Recibir solicitudes
        </Button>
      </div>
    );
  }
  const url = `${window.location.origin}${friendPath(settings.code)}`;
  return (
    <div className="flex flex-col gap-5">
      <QrCode url={url} />
      <ShareLink label="Tu link" url={url} message={friendMessage(url)} />
      <div className="flex flex-col items-center gap-1 border-t border-line pt-3">
        <RenewLink />
      </div>
    </div>
  );
}

/** Who to add: people of one's Plans, or anybody with one's own link and QR code. */
export function FriendLinkSheet({ open, onOpenChange }: Readonly<LayerState>) {
  // Asked for with the screen, so that they are there when the sheet opens.
  const { data: suggestions = [] } = useQuery(friendSuggestionsQuery);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Agregar amigos"
      description={
        suggestions.length > 0
          ? "Agrega a quien ya conoces de tus Planes, o comparte tu link."
          : "Quien abra tu link te puede mandar una solicitud. Tú decides si la aceptas."
      }
    >
      <div className="flex flex-col gap-5">
        <FriendSuggestions people={suggestions} />
        <OwnLink />
      </div>
    </Sheet>
  );
}
