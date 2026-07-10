"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Bell,
  FileText,
  Handshake,
  LayoutDashboard,
  Package,
  ScrollText,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/app", key: "dashboard", icon: LayoutDashboard, exact: true },
  { href: "/app/listings", key: "listings", icon: Package, exact: false },
  { href: "/app/rfqs", key: "rfqs", icon: ScrollText, exact: false },
  { href: "/app/quotes", key: "quotes", icon: FileText, exact: false },
  { href: "/app/deals", key: "deals", icon: Handshake, exact: false },
  { href: "/app/notifications", key: "notifications", icon: Bell, exact: false },
] as const;

function isActive(pathname: string, href: string, exact: boolean) {
  return exact ? pathname === href : pathname.startsWith(href);
}

function UnreadDot({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span
      className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-brand"
      aria-hidden
    />
  );
}

/** Bottom tab bar on mobile, top inline nav on ≥sm. Mobile-first (§10). */
export function AppNav({ unreadCount = 0 }: { unreadCount?: number }) {
  const pathname = usePathname();
  const t = useTranslations("nav");

  return (
    <>
      {/* Desktop / tablet inline nav */}
      <nav className="hidden items-center gap-1 sm:flex">
        {NAV_ITEMS.map(({ href, key, icon: Icon, exact }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              isActive(pathname, href, exact)
                ? "bg-secondary text-secondary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span className="relative">
              <Icon className="size-4" aria-hidden />
              {key === "notifications" && <UnreadDot show={unreadCount > 0} />}
            </span>
            {t(key)}
          </Link>
        ))}
      </nav>

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t bg-card py-1 sm:hidden">
        {NAV_ITEMS.map(({ href, key, icon: Icon, exact }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-col items-center gap-0.5 py-1 text-[10px] font-medium",
              isActive(pathname, href, exact)
                ? "text-brand"
                : "text-muted-foreground"
            )}
          >
            <span className="relative">
              <Icon className="size-5" aria-hidden />
              {key === "notifications" && <UnreadDot show={unreadCount > 0} />}
            </span>
            {t(key)}
          </Link>
        ))}
      </nav>
    </>
  );
}
