"use client";

import { useAccount } from "@/components/auth/account-provider";
import { useQuery } from "@/components/data/use-query";
import { Avatar } from "@/components/ui/avatar";
import { PHOTO_URL_FRESH_MS, photoUrls } from "@/lib/profile/profile";
import { createClient } from "@/lib/supabase/client";

/** Temporary addresses for private photos, by path. Initials show while they load or if they fail. */
export function usePhotoUrls(paths: readonly (string | null)[]): Record<string, string> {
  const wanted = [...new Set(paths)].filter((path) => path !== null).sort();
  const { data } = useQuery({
    key: `photos:${wanted.join()}`,
    load: () => photoUrls(createClient(), wanted),
    freshMs: PHOTO_URL_FRESH_MS,
  });
  return data ?? {};
}

export function usePhotoUrl(path: string | null): string | undefined {
  const urls = usePhotoUrls([path]);
  return path === null ? undefined : urls[path];
}

/** The person's own photo, or their initials. */
export function ProfilePhoto({ size = "lg" }: Readonly<{ size?: "md" | "lg" }>) {
  const { profile } = useAccount().account;
  const url = usePhotoUrl(profile.photoPath);
  return <Avatar size={size} name={profile.displayName ?? ""} colorIndex={0} photoUrl={url} />;
}
