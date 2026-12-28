"use client";

import {
  Bell,
  BellRing,
  CircleX,
  HandCoins,
  Receipt,
  Repeat,
  RotateCw,
  UserPlus,
  Users,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@/components/data/use-query";
import { AppTopBar } from "@/components/shell/app-top-bar";
import { Button } from "@/components/ui/button";
import { ListCard, ListRow, ListSection, RowIcon } from "@/components/ui/list";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { TextLink } from "@/components/ui/text-link";
import { queryCache } from "@/lib/data/query-cache";
import { groupByDay, nameDay, nameTime, toDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import {
  describeNotice,
  markNoticesRead,
  type Notice,
  type NoticeTopic,
} from "@/lib/notifications/notifications";
import { wayBack } from "@/lib/notifications/way-back";
import { createClient } from "@/lib/supabase/client";
import { noticesQuery, unreadQuery } from "./notice-queries";

const ICONS: Readonly<Record<NoticeTopic, ReactNode>> = {
  expense: <Receipt />,
  recurring: <Repeat />,
  request: <UserPlus />,
  friend: <Users />,
  payment: <HandCoins />,
  rejected: <CircleX />,
  reminder: <BellRing />,
};

/**
 * Opening Avisos reads them all. Those that were new when they arrived on the screen keep their mark
 * while it stays open, so the person sees which ones they had not seen.
 */
function useMarkRead(notices: Notice[] | undefined): ReadonlySet<number> {
  const [seenNew, setSeenNew] = useState<ReadonlySet<number>>(() => new Set());
  useEffect(() => {
    const unread = notices?.filter(({ readAt }) => readAt === null).map(({ id }) => id) ?? [];
    if (unread.length === 0) return;
    void markNoticesRead(createClient()).then((done) => {
      if (!done) return; // They stay new, and the next visit tries again.
      setSeenNew((seen) => new Set([...seen, ...unread]));
      void queryCache.load(unreadQuery, { restart: true });
    });
  }, [notices]);
  return seenNew;
}

function NoticeRow({ notice, isNew }: Readonly<{ notice: Notice; isNew: boolean }>) {
  const { topic, title, detail, href } = describeNotice(notice);
  return (
    <ListRow
      href={href}
      prefetch={false}
      wrap
      leading={
        <span className="relative flex">
          <RowIcon tone={topic === "rejected" ? "danger" : "brand"}>{ICONS[topic]}</RowIcon>
          {isNew ? (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-danger ring-2 ring-surface"
            />
          ) : null}
        </span>
      }
      title={
        <>
          {isNew ? <span className="sr-only">Nuevo: </span> : null}
          {title}
        </>
      }
      description={detail}
      trailing={
        <time
          dateTime={notice.createdAt}
          className={`text-caption tabular-nums ${isNew ? "font-bold text-ink" : "text-ink-muted"}`}
        >
          {nameTime(new Date(notice.createdAt))}
        </time>
      }
    />
  );
}

function Notices() {
  const { data: notices, error } = useQuery(noticesQuery);
  const seenNew = useMarkRead(notices);

  if (!notices) {
    if (error === undefined) return <ListSkeleton label="Cargando tus avisos" />;
    return (
      <ErrorState
        title="No pudimos cargar tus avisos"
        description={describeError(error)}
        action={
          <Button
            variant="secondary"
            icon={<RotateCw aria-hidden />}
            onClick={() => void queryCache.load(noticesQuery)}
          >
            Reintentar
          </Button>
        }
      />
    );
  }

  if (notices.length === 0) {
    return (
      <EmptyState
        icon={<Bell />}
        title="No tienes avisos"
        description="Aquí verás cuando alguien agregue un gasto, te pague o te recuerde un pago, y quién te invita o quiere unirse a tus Planes."
        action={<TextLink href="/ajustes#avisos">Elegir qué avisos recibo</TextLink>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      <ListCard>
        {groupByDay(notices, ({ createdAt }) => toDay(new Date(createdAt))).map(
          ({ day, items }) => (
            <ListSection key={day} title={nameDay(day)}>
              {items.map((notice) => (
                <NoticeRow
                  key={notice.id}
                  notice={notice}
                  isNew={notice.readAt === null || seenNew.has(notice.id)}
                />
              ))}
            </ListSection>
          ),
        )}
      </ListCard>
      <p className="px-1 text-caption text-ink-muted">
        Se guardan 60 días. <TextLink href="/ajustes#avisos">Elegir qué avisos recibo</TextLink>
      </p>
    </div>
  );
}

export function NoticesScreen() {
  const [back] = useState(wayBack);
  return (
    <>
      <AppTopBar back={back} title="Avisos" />
      <div className="px-4 pt-4">
        <Notices />
      </div>
    </>
  );
}
