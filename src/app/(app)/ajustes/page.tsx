import type { Metadata } from "next";
import { SettingsScreen } from "@/components/profile/settings-screen";
import { AppTopBar } from "@/components/shell/app-top-bar";

export const metadata: Metadata = { title: "Ajustes · Ya Quedamos" };

export default function SettingsPage() {
  return (
    <>
      <AppTopBar title="Ajustes" />
      <SettingsScreen />
    </>
  );
}
