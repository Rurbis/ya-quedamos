"use client";

import { usePathname } from "next/navigation";
import { useQuery } from "@/components/data/use-query";
import { BellLink, NOTICES_PATH } from "@/components/shell/bell-link";
import { rememberPlace } from "@/lib/notifications/way-back";
import { unreadQuery } from "./notice-queries";

/** The bell with how many notices wait. It keeps where the person was, to go back there. */
export function NoticeBell() {
  const { data: unread } = useQuery(unreadQuery);
  const isOpen = usePathname() === NOTICES_PATH;
  return (
    <BellLink
      unread={unread}
      aria-current={isOpen ? "page" : undefined}
      onClick={() => {
        if (!isOpen) rememberPlace(`${window.location.pathname}${window.location.search}`);
      }}
    />
  );
}
