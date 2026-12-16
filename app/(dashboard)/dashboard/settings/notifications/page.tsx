import type { Metadata } from "next";
import { NotificationPrefs } from "@/components/settings/NotificationPrefs";

export const metadata: Metadata = { title: "Notification settings" };

export default function NotificationSettingsPage() {
  return <NotificationPrefs />;
}
