"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { IconButton } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";

type PasswordFieldProps = Omit<ComponentProps<typeof TextField>, "type" | "action"> & {
  /** Tells password managers whether to fill in the saved one or to suggest another. */
  autoComplete: "current-password" | "new-password";
};

/** A password that can be shown, to check what was typed instead of writing it twice. */
export function PasswordField(props: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <TextField
      spellCheck={false}
      autoCapitalize="none"
      {...props}
      type={shown ? "text" : "password"}
      action={
        <IconButton
          label={shown ? "Ocultar contraseña" : "Mostrar contraseña"}
          icon={shown ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          onClick={() => setShown(!shown)}
        />
      }
    />
  );
}
