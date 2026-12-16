import type { Metadata } from "next";
import { NotificationsList } from "@/components/dashboard/NotificationsList";
import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <>
      <Topbar title="Notifications" subtitle="Everything that happened on your account." />
      <PageBody>
        <NotificationsList />
      </PageBody>
    </>
  );
}
