import type { Metadata } from "next";
import { GoogleReturnScreen } from "@/components/auth/google-return-screen";

export const metadata: Metadata = { title: "Entrando · Ya Quedamos" };

export default function GoogleReturnPage() {
  return <GoogleReturnScreen />;
}
