import type { Metadata } from "next";
import { FriendsScreen } from "@/components/friends/friends-screen";

export const metadata: Metadata = { title: "Amigos · Ya Quedamos" };

export default function FriendsPage() {
  return <FriendsScreen />;
}
