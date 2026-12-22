import type { Metadata } from "next";
import { NoticesScreen } from "@/components/notifications/notices-screen";

export const metadata: Metadata = { title: "Avisos · Ya Quedamos" };

export default function NotificationsPage() {
  return <NoticesScreen />;
}
