"use client";

import { useEffect, useState } from "react";
import { useAccount } from "@/components/auth/account-provider";
import { Avatar } from "@/components/ui/avatar";
import { photoUrl } from "@/lib/profile/profile";
import { createClient } from "@/lib/supabase/client";

/** A temporary address for a private photo, or undefined while there is none. */
export function usePhotoUrl(path: string | null): string | undefined {
  const [loaded, setLoaded] = useState<{ path: string; url: string } | null>(null);

  useEffect(() => {
    if (!path) return;
    let isCurrent = true;
    photoUrl(createClient(), path).then(
      (url) => {
        if (isCurrent) setLoaded({ path, url });
      },
      () => undefined, // The initials stay in its place.
    );
    return () => {
      isCurrent = false;
    };
  }, [path]);

  return loaded && loaded.path === path ? loaded.url : undefined;
}

/** The person's own photo, or their initials. */
export function ProfilePhoto() {
  const { profile } = useAccount().account;
  const url = usePhotoUrl(profile.photoPath);
  return <Avatar size="lg" name={profile.displayName ?? ""} colorIndex={0} photoUrl={url} />;
}
