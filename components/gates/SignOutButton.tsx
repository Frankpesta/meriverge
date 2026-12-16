"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

export function SignOutButton({ className }: { className?: string }) {
  const { signOut } = useAuthActions();
  const router = useRouter();
  return (
    <button
      type="button"
      className={className ?? "inline-flex items-center gap-2 rounded-xl border border-white/12 px-4 py-2.5 text-sm text-mv-text-2 hover:bg-white/5"}
      onClick={() => void signOut().then(() => router.replace("/sign-in"))}
    >
      <LogOut className="size-4" aria-hidden="true" />
      Sign out
    </button>
  );
}
