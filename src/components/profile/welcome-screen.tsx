"use client";

import { useRouter } from "next/navigation";
import { useAccount } from "@/components/auth/account-provider";
import { StepHeader } from "@/components/auth/auth-parts";
import { ConsentNote } from "@/components/auth/legal-notes";
import { useReturnPath } from "@/components/auth/use-return-path";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { describeError } from "@/lib/errors/describe-error";
import { ProfileForm } from "./profile-form";

/** The first time only: what friends call the person, and a photo if they want. */
export function WelcomeScreen() {
  const router = useRouter();
  const returnPath = useReturnPath();
  const { account, signOut } = useAccount();

  return (
    <div className="flex flex-col gap-6">
      <StepHeader title="¿Cómo te dicen tus amigos?">
        Así te verán en los Planes. La foto es opcional y puedes cambiar todo después.
      </StepHeader>
      <ProfileForm
        withTheme
        submitLabel="Listo"
        note={<ConsentNote />}
        onSaved={() => {
          router.replace(returnPath);
          return "leaving";
        }}
      />
      <div className="flex flex-col items-center text-center">
        <p className="text-body-sm wrap-anywhere text-ink-muted">Entraste con {account.email}</p>
        <Button
          variant="quiet"
          size="sm"
          onClick={() => {
            signOut("local").catch((error: unknown) => toast.error(describeError(error)));
          }}
        >
          Usar otra cuenta
        </Button>
      </div>
    </div>
  );
}
