import type { Metadata } from "next";
import { SuspendedCard } from "@/components/dashboard/SuspendedCard";

export const metadata: Metadata = { title: "Account suspended" };

export default function SuspendedPage() {
  return <SuspendedCard />;
}
