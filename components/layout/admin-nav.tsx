"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  Building2,
  ChartBar,
  Handshake,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Link2,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "Ops dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/kyc", label: "KYC queue", icon: BadgeCheck, exact: false },
  { href: "/admin/match", label: "Manual match", icon: Link2, exact: false },
  { href: "/admin/deals", label: "Deals", icon: Handshake, exact: false },
  { href: "/admin/prices", label: "Price index", icon: IndianRupee, exact: false },
  { href: "/admin/taxonomy", label: "Taxonomy", icon: Layers, exact: false },
  { href: "/admin/businesses", label: "Businesses", icon: Building2, exact: false },
  { href: "/admin/metrics", label: "Metrics", icon: ChartBar, exact: false },
] as const;

/** Admin ops navigation. Admin UI is English-only (internal tool). */
export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto p-2 lg:flex-col lg:p-0">
      {ADMIN_NAV.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
