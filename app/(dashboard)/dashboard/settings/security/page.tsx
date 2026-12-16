import type { Metadata } from "next";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { SessionsCard } from "@/components/settings/SessionsCard";
import { TwoFactorCard } from "@/components/settings/TwoFactorCard";

export const metadata: Metadata = { title: "Security" };

export default function SecurityPage() {
  return (
    <div className="flex flex-col gap-4">
      <TwoFactorCard />
      <ChangePasswordCard />
      <SessionsCard />
    </div>
  );
}
