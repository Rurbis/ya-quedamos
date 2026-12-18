import type { Metadata } from "next";
import { SettingsScreen } from "@/components/profile/settings-screen";
import { TopBar } from "@/components/shell/top-bar";

export const metadata: Metadata = { title: "Ajustes · Ya Quedamos" };

export default function SettingsPage() {
  return (
    <>
      <TopBar title="Ajustes" />
      <SettingsScreen />
    </>
  );
}
