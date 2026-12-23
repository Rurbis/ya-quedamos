import type { Metadata } from "next";
import { SignInScreen } from "@/components/auth/sign-in-screen";

export const metadata: Metadata = { title: "Crear cuenta · Ya Quedamos" };

/** The same screen as /entrar with the other option chosen, so it can be linked to. */
export default function SignUpPage() {
  return <SignInScreen />;
}
