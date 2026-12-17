"use client";

import { useSignOut } from "@/hooks/useSession";
import { LogOut } from "lucide-react";

export function SignOutButton({ className }: { className?: string }) {
  const signOutAndLeave = useSignOut();
  return (
    <button
      type="button"
      className={className ?? "inline-flex items-center gap-2 rounded-xl border border-white/12 px-4 py-2.5 text-sm text-mv-text-2 hover:bg-white/5"}
      onClick={() => void signOutAndLeave()}
    >
      <LogOut className="size-4" aria-hidden="true" />
      Sign out
    </button>
  );
}
