import { PageBody } from "@/components/dashboard/primitives";
import { Topbar } from "@/components/dashboard/Topbar";
import { SettingsTabs } from "@/components/settings/SettingsTabs";

export default function SettingsLayout({ children }: LayoutProps<"/dashboard/settings">) {
  return (
    <>
      <Topbar title="Settings" subtitle="Manage your profile, security and notifications." />
      <PageBody className="max-w-[1000px]">
        <SettingsTabs />
        {children}
      </PageBody>
    </>
  );
}
