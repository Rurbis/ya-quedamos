"use client";

import { useEffect, useRef, useState, type ChangeEvent, type SubmitEvent } from "react";
import { useAccount } from "@/components/auth/account-provider";
import { FormError } from "@/components/auth/auth-parts";
import { useTask, type Leaving } from "@/components/auth/use-task";
import { currentTheme } from "@/components/theme/theme-store";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import {
  MAX_NAME_LENGTH,
  cleanDisplayName,
  findNameProblem,
  type NameProblem,
} from "@/lib/profile/display-name";
import { PhotoError, preparePhoto } from "@/lib/profile/photo";
import { savePhoto, saveProfile, type Profile } from "@/lib/profile/profile";
import { createClient } from "@/lib/supabase/client";
import { usePhotoUrl } from "./profile-photo";

const NAME_PROBLEMS: Record<NameProblem, string> = {
  empty: "Escribe tu nombre o tu apodo",
  long: `Es muy largo: usa hasta ${MAX_NAME_LENGTH} caracteres`,
};

const PHOTO_PROBLEMS: Record<PhotoError["reason"], string> = {
  unreadable: "No pudimos abrir ese archivo. Elige una foto JPG, PNG o WebP.",
  "too-big": "Esa foto pesa demasiado. Elige una de menos de 25 MB.",
};

/** A photo chosen but not saved yet, or "removed". Null means that nothing changed. */
type PhotoChange = { blob: Blob; url: string } | "removed" | null;

type ProfileFormProps = {
  submitLabel: string;
  /** The first time, the theme of this device becomes the theme of the account. */
  withTheme?: boolean;
  onSaved: () => Leaving | void;
};

/** Name and photo. The same form welcomes new people and edits the profile in Ajustes. */
export function ProfileForm({ submitLabel, withTheme = false, onSaved }: ProfileFormProps) {
  const { account, updateProfile } = useAccount();
  const { profile } = account;
  const nameInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(profile.displayName ?? account.suggestedName);
  const [nameProblem, setNameProblem] = useState<NameProblem | null>(null);
  const [photo, setPhoto] = useState<PhotoChange>(null);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const form = useTask();

  const savedUrl = usePhotoUrl(profile.photoPath);
  const shownUrl = photo === "removed" ? undefined : (photo?.url ?? savedUrl);
  const hasPhoto = photo === null ? profile.photoPath !== null : photo !== "removed";

  const previewUrl = photo && photo !== "removed" ? photo.url : null;
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // So choosing the same file again also counts as a change.
    if (!file) return;
    setPhotoProblem(null);
    setPreparing(true);
    try {
      const blob = await preparePhoto(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch (error) {
      setPhotoProblem(PHOTO_PROBLEMS[error instanceof PhotoError ? error.reason : "unreadable"]);
    } finally {
      setPreparing(false);
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.busy || preparing) return;
    const displayName = cleanDisplayName(name);
    const problem = findNameProblem(displayName);
    setNameProblem(problem);
    if (problem) {
      nameInput.current?.focus();
      return;
    }
    void form.run(async () => {
      const client = createClient();
      const changes: Partial<Profile> = { displayName };
      if (photo) {
        changes.photoPath = await savePhoto(
          client,
          account.id,
          photo === "removed" ? null : photo.blob,
        );
      }
      if (withTheme) changes.theme = currentTheme();
      await saveProfile(client, account.id, changes);
      updateProfile(changes);
      return onSaved();
    });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3">
        <Avatar size="xl" name={name} colorIndex={0} photoUrl={shownUrl} />
        <input
          ref={fileInput}
          type="file"
          name="photo"
          // Without HEIC in the list, an iPhone turns its photos into JPEG by itself.
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => void choosePhoto(event)}
          hidden
        />
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={preparing}
            onClick={() => fileInput.current?.click()}
          >
            {hasPhoto ? "Cambiar foto" : "Agregar foto"}
          </Button>
          {hasPhoto ? (
            <Button
              variant="quiet"
              size="sm"
              onClick={() => {
                setPhotoProblem(null);
                setPhoto(profile.photoPath ? "removed" : null);
              }}
            >
              Quitar foto
            </Button>
          ) : null}
        </div>
        <FormError>{photoProblem}</FormError>
      </div>
      <TextField
        ref={nameInput}
        label="Tu nombre o apodo"
        name="name"
        autoComplete="nickname"
        enterKeyHint="done"
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setNameProblem(null);
        }}
        error={nameProblem ? NAME_PROBLEMS[nameProblem] : undefined}
      />
      <FormError>{form.error}</FormError>
      <Button type="submit" block loading={form.busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
