import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { parseThemePreference, type ThemePreference } from "@/lib/theme/theme";

/*
 * The person's own profile. The database decides who can do each thing (supabase/migrations): these
 * functions only ask. All of them throw the library's error; describeError() puts it into words.
 */

type Client = SupabaseClient<Database>;

export type Profile = {
  /** Null until the person says what friends call them. */
  displayName: string | null;
  photoPath: string | null;
  theme: ThemePreference;
};

const PHOTOS = "avatars";

/** Null when the account was deleted, perhaps from another device. */
export async function loadProfile(client: Client, userId: string): Promise<Profile | null> {
  const { data, error } = await client
    .from("profiles")
    .select("display_name, avatar_path, theme")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    displayName: data.display_name,
    photoPath: data.avatar_path,
    theme: parseThemePreference(data.theme),
  };
}

export async function saveProfile(
  client: Client,
  userId: string,
  { displayName, photoPath, theme }: Partial<Profile>,
): Promise<void> {
  const changes = {
    ...(displayName !== undefined && { display_name: displayName }),
    ...(photoPath !== undefined && { avatar_path: photoPath }),
    ...(theme !== undefined && { theme }),
  };
  const { error } = await client.from("profiles").update(changes).eq("id", userId);
  if (error) throw error;
}

/** Deletes the photos of the person, except the one in use. */
async function removePhotos(client: Client, userId: string, inUse: string | null): Promise<void> {
  const photos = client.storage.from(PHOTOS);
  const { data, error } = await photos.list(userId);
  if (error) throw error;
  const unused = data.map(({ name }) => `${userId}/${name}`).filter((path) => path !== inUse);
  if (unused.length === 0) return;
  const { error: removeError } = await photos.remove(unused);
  if (removeError) throw removeError;
}

/**
 * Stores a photo that preparePhoto() already made small, or removes the current one with null. Returns
 * the new path. Each photo has its own name, so no copy saved along the way shows the old one.
 */
export async function savePhoto(
  client: Client,
  userId: string,
  photo: Blob | null,
): Promise<string | null> {
  const path = photo && `${userId}/${crypto.randomUUID()}.jpg`;
  if (path) {
    const { error } = await client.storage
      .from(PHOTOS)
      .upload(path, photo, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (error) throw error;
  }
  await saveProfile(client, userId, { photoPath: path });
  await removePhotos(client, userId, path);
  return path;
}

const PHOTO_URL_SECONDS = 3600;
/** When to ask for new addresses, with time to spare. */
export const PHOTO_URL_FRESH_MS = (PHOTO_URL_SECONDS - 600) * 1000;

/** Addresses that show private photos for one hour, by path. Those that cannot be seen are left out. */
export async function photoUrls(
  client: Client,
  paths: readonly string[],
): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await client.storage
    .from(PHOTOS)
    .createSignedUrls([...paths], PHOTO_URL_SECONDS);
  if (error) throw error;
  return Object.fromEntries(
    data.flatMap(({ path, signedUrl }) => (path && signedUrl ? [[path, signedUrl]] : [])),
  );
}

/**
 * Deletes the account for good. The database asks for a recent sign-in before anything else, so
 * nothing is lost when it is not; then it asks to remove the photo, which only Storage can do.
 */
export async function deleteAccount(
  client: Client,
  userId: string,
): Promise<"deleted" | "sign-in-again"> {
  let { error } = await client.rpc("delete_my_account");
  if (error?.message === "photo_not_deleted") {
    await removePhotos(client, userId, null);
    ({ error } = await client.rpc("delete_my_account"));
  }
  if (error?.message === "recent_sign_in_required") return "sign-in-again";
  if (error) throw error;
  return "deleted";
}
