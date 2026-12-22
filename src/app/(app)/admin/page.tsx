import type { Metadata } from "next";
import { PlatformScreen } from "@/components/platform/platform-screen";

// The same name as any other page: whether this one exists is only said to the author.
export const metadata: Metadata = { title: "Ya Quedamos" };

export default function PlatformPage() {
  return <PlatformScreen />;
}
