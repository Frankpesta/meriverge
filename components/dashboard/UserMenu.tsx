"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { LogOut, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/convex/_generated/api";

export function UserMenu({ mode }: { mode: "user" | "admin" }) {
  const me = useQuery(api.users.me);
  const { signOut } = useAuthActions();
  const router = useRouter();
  const initials = me ? ((me.firstName[0] ?? "") + (me.lastName[0] ?? "") || me.email[0] || "?").toUpperCase() : "";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#D7263D,#7A1020)] font-display text-sm font-semibold text-white"
        >
          {initials}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-xl border-white/10 bg-[#161A25]">
        <DropdownMenuLabel className="truncate text-xs font-normal text-mv-muted">{me?.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {mode === "user" ? (
          <>
            <DropdownMenuItem asChild>
              <Link href="/dashboard/settings/profile">
                <UserRound aria-hidden="true" /> Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/dashboard/settings/security">
                <ShieldCheck aria-hidden="true" /> Security
              </Link>
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem asChild>
            <Link href="/admin/account">
              <ShieldCheck aria-hidden="true" /> Account &amp; 2FA
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut().then(() => router.replace("/sign-in"))}>
          <LogOut aria-hidden="true" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
