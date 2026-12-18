import type { Metadata } from "next";
import { PasswordScreen } from "@/components/auth/password-screen";

export const metadata: Metadata = { title: "Contraseña · Ya Quedamos" };

export default function PasswordPage() {
  return <PasswordScreen />;
}
