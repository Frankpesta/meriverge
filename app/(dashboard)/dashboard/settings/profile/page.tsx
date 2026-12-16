import type { Metadata } from "next";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { countryOptions } from "@/lib/countries";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return <ProfileForm countries={countryOptions()} />;
}
