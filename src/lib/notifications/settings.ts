import type { SupabaseClient } from "@supabase/supabase-js";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";

/*
 * What each person wants to hear about, and where (SPEC-notifications §3): four groups, each in the bell
 * and as a push. The database reads them when it writes a notice, so a group turned off is not written.
 */

type Client = SupabaseClient<Database>;

export const NOTICE_GROUPS = ["expenses", "payments", "reminders", "requests"] as const;
export type NoticeGroup = (typeof NOTICE_GROUPS)[number];
export type NoticeChannel = "bell" | "push";
export type NoticeSetting = `${NoticeGroup}_${NoticeChannel}`;
export type NoticeSettings = Record<NoticeSetting, boolean>;

export const settingOf = (group: NoticeGroup, channel: NoticeChannel): NoticeSetting =>
  `${group}_${channel}`;

/** Until someone changes them, everything is on. */
export const ALL_ON: NoticeSettings = {
  expenses_bell: true,
  expenses_push: true,
  payments_bell: true,
  payments_push: true,
  reminders_bell: true,
  reminders_push: true,
  requests_bell: true,
  requests_push: true,
};

/** The person's choices. The database only gives them their own; with none saved yet, all on. */
export async function loadNoticeSettings(client: Client): Promise<NoticeSettings> {
  const saved = await answer(
    client
      .from("notification_settings")
      .select(
        "expenses_bell, expenses_push, payments_bell, payments_push, reminders_bell, reminders_push, requests_bell, requests_push",
      )
      .maybeSingle(),
  );
  return saved ?? ALL_ON;
}

/** Saves all eight at once, so the last one sent is what stays. */
export async function saveNoticeSettings(client: Client, settings: NoticeSettings): Promise<void> {
  await answer(client.rpc("save_notification_settings", settings));
}
