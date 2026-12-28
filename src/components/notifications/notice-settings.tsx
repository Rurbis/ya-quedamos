"use client";

import { RotateCw } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { Button } from "@/components/ui/button";
import { ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { Section } from "@/components/ui/section";
import { PushDeviceRow } from "@/components/notifications/push-device";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toaster";
import { queryCache, type Query } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import {
  loadNoticeSettings,
  NOTICE_GROUPS,
  saveNoticeSettings,
  settingOf,
  type NoticeChannel,
  type NoticeGroup,
  type NoticeSetting,
  type NoticeSettings,
} from "@/lib/notifications/settings";
import { createClient } from "@/lib/supabase/client";

export const noticeSettingsQuery: Query<NoticeSettings> = {
  key: "notice-settings",
  load: () => loadNoticeSettings(createClient()),
};

const GROUPS: Record<NoticeGroup, { title: string; description: string }> = {
  expenses: {
    title: "Gastos nuevos",
    description: "Cuando alguien agrega un gasto o se anota uno recurrente",
  },
  payments: {
    title: "Pagos",
    description: "Cuando te pagan, y cuando confirman o rechazan tu pago",
  },
  reminders: {
    title: "Recordatorios de pago",
    description: "Cuando alguien te recuerda lo que le debes",
  },
  requests: {
    title: "Solicitudes e invitaciones",
    description:
      "Cuando alguien te invita a un Plan, pide entrar a uno tuyo o te manda una solicitud de amistad",
  },
};

const CHANNELS: Record<NoticeChannel, { title: string; description: string }> = {
  bell: {
    title: "En la app",
    description: "En Avisos, con el número de los nuevos.",
  },
  push: {
    title: "Como notificación",
    description:
      "Te llegan aunque la app esté cerrada, en cada celular o computadora donde las actives.",
  },
};

/**
 * Each switch saves at once. The screen keeps what was chosen while it saves; the saves go one after the
 * other and each sends the latest choices, so a quick series of taps ends as the last one left it.
 */
function useNoticeSettings() {
  const { data, error } = useQuery(noticeSettingsQuery);
  const [chosen, setChosen] = useState<NoticeSettings | null>(null);
  const latest = useRef<NoticeSettings | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());

  function change(setting: NoticeSetting, on: boolean) {
    const current = latest.current ?? data;
    if (!current) return;
    const next = { ...current, [setting]: on };
    latest.current = next;
    setChosen(next);
    saving.current = saving.current.then(async () => {
      if (latest.current !== next) return; // A later tap will send everything.
      try {
        await saveNoticeSettings(createClient(), next);
        queryCache.seed(noticeSettingsQuery, next);
      } catch (failure) {
        toast.error(`No se guardó. ${describeError(failure)}`);
        latest.current = null;
        setChosen(null);
        await queryCache.load(noticeSettingsQuery, { restart: true });
      }
    });
  }

  return { settings: chosen ?? data, error, change };
}

function ChannelCard({
  channel,
  settings,
  onChange,
}: Readonly<{
  channel: NoticeChannel;
  settings: NoticeSettings;
  onChange: (setting: NoticeSetting, on: boolean) => void;
}>) {
  const titleId = useId();
  const { title, description } = CHANNELS[channel];
  return (
    // A group, so a screen reader says "En la app" before the four switches that share their names.
    <div
      role="group"
      aria-labelledby={titleId}
      className="rounded-lg bg-surface px-4 pt-3.5 pb-1.5"
    >
      <h3 id={titleId} className="text-heading text-ink">
        {title}
      </h3>
      <p className="text-body-sm text-ink-muted">{description}</p>
      {channel === "push" ? (
        <div className="mt-1.5 border-b border-line">
          <PushDeviceRow />
        </div>
      ) : null}
      <ul className="mt-1.5 divide-y divide-line">
        {NOTICE_GROUPS.map((group) => {
          const setting = settingOf(group, channel);
          return (
            <li key={group}>
              <Switch
                className="py-2.5"
                label={GROUPS[group].title}
                description={GROUPS[group].description}
                checked={settings[setting]}
                onCheckedChange={(on) => onChange(setting, on)}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** "Avisos" in Ajustes: what to hear about, in the app and as a notification. */
export function NoticeSettingsSection() {
  const { settings, error, change } = useNoticeSettings();

  return (
    <Section
      anchor="avisos"
      title="Avisos"
      description="Elige qué te avisamos. Todo viene encendido."
    >
      {settings ? (
        <>
          <ChannelCard channel="bell" settings={settings} onChange={change} />
          <ChannelCard channel="push" settings={settings} onChange={change} />
        </>
      ) : error === undefined ? (
        <ListSkeleton rows={4} label="Cargando qué te avisamos" />
      ) : (
        <ErrorState
          title="No pudimos cargar qué te avisamos"
          description={describeError(error)}
          action={
            <Button
              variant="secondary"
              icon={<RotateCw aria-hidden />}
              onClick={() => void queryCache.load(noticeSettingsQuery)}
            >
              Reintentar
            </Button>
          }
        />
      )}
    </Section>
  );
}
