import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { deleteAccount, loadProfile, photoUrls, savePhoto, saveProfile } from "./profile";

const ANA = "aaaaaaaa-0000-4000-8000-000000000001";

type Options = {
  row?: { display_name: string | null; avatar_path: string | null; theme: string } | null;
  photos?: string[];
  /** Any of these operations answers with an error. */
  broken?: ("select" | "update" | "upload" | "remove")[];
  oldSession?: boolean;
};

/** A small stand-in for Supabase that keeps one profile, its photos and whether the account exists. */
function fakeSupabase({ row = null, photos = [], broken = [], oldSession = false }: Options = {}) {
  const state = { row, photos: [...photos], deleted: false };
  const answer = (operation: NonNullable<Options["broken"]>[number], data: unknown) =>
    broken.includes(operation)
      ? { data: null, error: { message: `${operation} failed` } }
      : { data, error: null };

  const client = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => answer("select", state.row) }) }),
      update: (changes: object) => ({
        eq: async () => {
          const result = answer("update", null);
          if (!result.error && state.row) state.row = { ...state.row, ...changes };
          return result;
        },
      }),
    }),
    storage: {
      from: () => ({
        upload: async (path: string) => {
          const result = answer("upload", { path });
          if (!result.error) state.photos.push(path);
          return result;
        },
        list: async (folder: string) => ({
          data: state.photos
            .filter((path) => path.startsWith(`${folder}/`))
            .map((path) => ({ name: path.slice(folder.length + 1) })),
          error: null,
        }),
        createSignedUrls: async (paths: string[]) => ({
          data: paths.map((path) =>
            state.photos.includes(path)
              ? { path, signedUrl: `https://photos.example/${path}`, error: null }
              : { path: null, signedUrl: "", error: "Either the object does not exist" },
          ),
          error: null,
        }),
        remove: async (paths: string[]) => {
          const result = answer("remove", []);
          if (!result.error) state.photos = state.photos.filter((path) => !paths.includes(path));
          return result;
        },
      }),
    },
    // Mirrors supabase/migrations/…_delete_my_account.sql.
    rpc: async () => {
      if (oldSession) return { data: null, error: { message: "recent_sign_in_required" } };
      if (state.photos.length > 0) return { data: null, error: { message: "photo_not_deleted" } };
      state.deleted = true;
      return { data: null, error: null };
    },
  };
  return { client: client as unknown as SupabaseClient<Database>, state };
}

describe("loadProfile", () => {
  it("reads the profile", async () => {
    const { client } = fakeSupabase({
      row: { display_name: "Ana", avatar_path: `${ANA}/1.jpg`, theme: "dark" },
    });

    await expect(loadProfile(client, ANA)).resolves.toEqual({
      displayName: "Ana",
      photoPath: `${ANA}/1.jpg`,
      theme: "dark",
    });
  });

  it("is null when the account no longer exists", async () => {
    await expect(loadProfile(fakeSupabase().client, ANA)).resolves.toBeNull();
  });

  it("throws when it cannot know", async () => {
    const { client } = fakeSupabase({ broken: ["select"] });
    await expect(loadProfile(client, ANA)).rejects.toMatchObject({ message: "select failed" });
  });
});

describe("saveProfile", () => {
  it("changes only what it is given", async () => {
    const { client, state } = fakeSupabase({
      row: { display_name: "Ana", avatar_path: null, theme: "dark" },
    });
    await saveProfile(client, ANA, { displayName: "Ana García" });

    expect(state.row).toEqual({ display_name: "Ana García", avatar_path: null, theme: "dark" });
  });

  it("throws when it was not saved", async () => {
    const { client } = fakeSupabase({ broken: ["update"] });
    await expect(saveProfile(client, ANA, { theme: "dark" })).rejects.toMatchObject({
      message: "update failed",
    });
  });
});

describe("savePhoto", () => {
  const row = { display_name: "Ana", avatar_path: `${ANA}/old.jpg`, theme: "system" };

  it("puts the new photo in the person's folder and removes the old ones", async () => {
    const { client, state } = fakeSupabase({
      row,
      photos: [`${ANA}/old.jpg`, `${ANA}/forgotten.jpg`],
    });
    const path = await savePhoto(client, ANA, new Blob(["photo"]));

    expect(path).toMatch(new RegExp(`^${ANA}/[0-9a-f-]{36}\\.jpg$`));
    expect(state.row?.avatar_path).toBe(path);
    expect(state.photos).toEqual([path]);
  });

  it("removes the photo", async () => {
    const { client, state } = fakeSupabase({ row, photos: [`${ANA}/old.jpg`] });

    await expect(savePhoto(client, ANA, null)).resolves.toBeNull();
    expect(state.row?.avatar_path).toBeNull();
    expect(state.photos).toEqual([]);
  });

  it("keeps the old photo when the new one cannot be uploaded", async () => {
    const { client, state } = fakeSupabase({
      row,
      photos: [`${ANA}/old.jpg`],
      broken: ["upload"],
    });

    await expect(savePhoto(client, ANA, new Blob(["photo"]))).rejects.toBeDefined();
    expect(state.row?.avatar_path).toBe(`${ANA}/old.jpg`);
    expect(state.photos).toEqual([`${ANA}/old.jpg`]);
  });
});

describe("photoUrls", () => {
  it("gives an address for each photo that can be seen", async () => {
    const { client } = fakeSupabase({ photos: [`${ANA}/1.jpg`] });
    await expect(photoUrls(client, [`${ANA}/1.jpg`, `${ANA}/gone.jpg`])).resolves.toEqual({
      [`${ANA}/1.jpg`]: `https://photos.example/${ANA}/1.jpg`,
    });
  });

  it("asks for nothing when there are no photos", async () => {
    await expect(photoUrls({} as SupabaseClient<Database>, [])).resolves.toEqual({});
  });
});

describe("deleteAccount", () => {
  it("removes every photo and then the account", async () => {
    const { client, state } = fakeSupabase({ photos: [`${ANA}/1.jpg`, `${ANA}/2.jpg`] });

    await expect(deleteAccount(client, ANA)).resolves.toBe("deleted");
    expect(state).toMatchObject({ photos: [], deleted: true });
  });

  it("works without a photo", async () => {
    const { client, state } = fakeSupabase();

    await expect(deleteAccount(client, ANA)).resolves.toBe("deleted");
    expect(state.deleted).toBe(true);
  });

  it("touches nothing when the person has to sign in again", async () => {
    const { client, state } = fakeSupabase({ photos: [`${ANA}/1.jpg`], oldSession: true });

    await expect(deleteAccount(client, ANA)).resolves.toBe("sign-in-again");
    expect(state).toMatchObject({ photos: [`${ANA}/1.jpg`], deleted: false });
  });

  it("stops when a photo cannot be removed", async () => {
    const { client, state } = fakeSupabase({ photos: [`${ANA}/1.jpg`], broken: ["remove"] });

    await expect(deleteAccount(client, ANA)).rejects.toMatchObject({ message: "remove failed" });
    expect(state.deleted).toBe(false);
  });
});
