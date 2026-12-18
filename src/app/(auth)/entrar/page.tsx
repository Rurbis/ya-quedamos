import type { Metadata } from "next";
import { SignInScreen } from "@/components/auth/sign-in-screen";

export const metadata: Metadata = { title: "Entrar · Ya Quedamos" };

export default function SignInPage() {
  return <SignInScreen />;
}
