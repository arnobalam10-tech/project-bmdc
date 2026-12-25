import type { Metadata } from "next";
import { requireStaff } from "@/lib/access";
import { ADMIN_NAV, AdminMobileMenu, MobileTopBar, Sidebar, STAFF_NAV } from "@/components/app/Nav";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · Project BMDC" } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin } = await requireStaff();
  const items = isAdmin ? ADMIN_NAV : STAFF_NAV;
  return (
    <div className="flex min-h-dvh">
      <Sidebar items={items} isAdmin admin />
      <div className="min-w-0 flex-1">
        <MobileTopBar items={items} />
        <main className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-5 sm:px-6 md:pt-10">
          <AdminMobileMenu items={items} />
          {children}
        </main>
      </div>
    </div>
  );
}
