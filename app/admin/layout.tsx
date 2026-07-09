import { requireAdmin } from "@/lib/auth";
import { Logo } from "@/components/layout/logo";
import { AdminNav } from "@/components/layout/admin-nav";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireAdmin();

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="border-b bg-sidebar text-sidebar-foreground lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="hidden p-4 lg:block">
          <Logo href="/admin" className="text-sidebar-foreground" />
        </div>
        <AdminNav />
      </aside>
      <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
    </div>
  );
}
