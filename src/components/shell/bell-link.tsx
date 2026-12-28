import { Bell } from "lucide-react";
import type { ComponentProps } from "react";
import { IconLink } from "@/components/ui/button";
import { CountBadge } from "@/components/ui/count-badge";

export const NOTICES_PATH = "/notificaciones";

type BellLinkProps = Omit<ComponentProps<typeof IconLink>, "href" | "label" | "icon"> & {
  /** How many notices wait in Avisos. */
  unread?: number;
};

/** The way to Avisos, at the top of every screen, with how many are new. */
export function BellLink({ unread = 0, ...props }: Readonly<BellLinkProps>) {
  const news = unread === 1 ? ", 1 nuevo" : unread > 1 ? `, ${unread} nuevos` : "";
  return (
    <IconLink
      href={NOTICES_PATH}
      label={`Avisos${news}`}
      icon={
        <span className="relative flex">
          <Bell aria-hidden />
          <CountBadge count={unread} />
        </span>
      }
      {...props}
    />
  );
}
