import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  IdCard,
  Layers,
  LayoutGrid,
  Mail,
  MessageCircle,
  PieChart,
  Settings,
  SlidersHorizontal,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

// Sidebar navigation (docs/05 §0, docs/06 §0; icons per docs/08 §9).
export type NavItem = {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Extra path prefixes that mark this item active (detail routes). */
  match?: string[];
  badge?: "kyc" | "payments" | "tickets";
  /** Reachable before KYC approval (docs/01 §3). */
  allowUnverified?: boolean;
};

export const USER_NAV: NavItem[] = [
  { key: "dashboard", label: "Dashboard", href: "/dashboard", icon: LayoutGrid },
  { key: "plans", label: "Plans", href: "/dashboard/plans", icon: Layers },
  { key: "investments", label: "Investments", href: "/dashboard/investments", icon: PieChart },
  { key: "deposit", label: "Deposit", href: "/dashboard/deposit", icon: ArrowDownToLine, match: ["/dashboard/deposits"] },
  { key: "withdraw", label: "Withdraw", href: "/dashboard/withdraw", icon: ArrowUpFromLine, match: ["/dashboard/withdrawals"] },
  { key: "transactions", label: "Transactions", href: "/dashboard/transactions", icon: ArrowLeftRight },
  { key: "referrals", label: "Referrals", href: "/dashboard/referrals", icon: Users },
  { key: "support", label: "Support", href: "/dashboard/support", icon: MessageCircle, allowUnverified: true },
  { key: "settings", label: "Settings", href: "/dashboard/settings/profile", icon: Settings, match: ["/dashboard/settings"], allowUnverified: true },
];

export const VERIFICATION_ITEM: NavItem = {
  key: "verification",
  label: "Verification",
  href: "/dashboard/verification",
  icon: IdCard,
  allowUnverified: true,
};

export const ADMIN_NAV: Array<{ section: string; items: NavItem[] }> = [
  {
    section: "Operations",
    items: [
      { key: "overview", label: "Overview", href: "/admin", icon: LayoutGrid },
      { key: "kyc", label: "KYC reviews", href: "/admin/kyc", icon: IdCard, badge: "kyc" },
      { key: "payments", label: "Deposits & withdrawals", href: "/admin/payments", icon: ArrowLeftRight, badge: "payments", match: ["/admin/deposits", "/admin/withdrawals"] },
      { key: "support", label: "Support tickets", href: "/admin/support", icon: MessageCircle, badge: "tickets" },
    ],
  },
  {
    section: "Customers",
    items: [
      { key: "users", label: "Users", href: "/admin/users", icon: Users },
      { key: "investments", label: "Investments", href: "/admin/investments", icon: PieChart },
      { key: "transactions", label: "Transactions", href: "/admin/transactions", icon: ArrowDownToLine },
    ],
  },
  {
    section: "Configuration",
    items: [
      { key: "plans", label: "Plans", href: "/admin/plans", icon: Layers },
      { key: "wallets", label: "Wallets & fees", href: "/admin/wallets", icon: Wallet },
      { key: "emails", label: "Emails", href: "/admin/emails", icon: Mail },
      { key: "settings", label: "Settings", href: "/admin/settings", icon: SlidersHorizontal },
    ],
  },
];

export const ADMIN_ACCOUNT_ITEM: NavItem = { key: "account", label: "Account", href: "/admin/account", icon: UserRound };

export function isActive(item: NavItem, pathname: string): boolean {
  const roots = ["/dashboard", "/admin"];
  if (roots.includes(item.href)) return pathname === item.href;
  return [item.href, ...(item.match ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
