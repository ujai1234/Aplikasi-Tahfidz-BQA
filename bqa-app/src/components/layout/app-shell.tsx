"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import Link from "next/link";
import { Menu } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { navigationFor } from "@/lib/nav";
import { Sidebar } from "./sidebar";
import { SidebarNav } from "./sidebar-nav";
import { Topbar } from "./topbar";
import { SIDEBAR_GRADIENT } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { user } = useAuth();
  const quick = navigationFor(user?.role).flatMap(group => group.items)
    .filter(item => ["/", "/absensi", user?.role === "Kepsek" ? "/laporan" : "/evaluasi"].includes(item.href));

  return (
    <div className="tahfidz-shell min-h-screen bg-canvas">
      <a className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-3" href="#content">Langsung ke konten</a>
      <Sidebar />

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-[268px] p-5 text-[#eef6f1]"
          style={{ backgroundImage: SIDEBAR_GRADIENT }}
        >
          <SheetTitle className="sr-only">Menu Navigasi</SheetTitle>
          <SidebarNav onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-dvh flex-col lg:pl-[268px]">
        <Topbar onMenu={() => setOpen(true)} />
        <main
          id="content" tabIndex={-1} key={pathname}
          className="mx-auto w-full max-w-[1440px] flex-1 animate-fade-up space-y-6 p-4 md:p-6 lg:px-8"
        >
          {children}
        </main>
        <footer className="mt-2 border-t border-line px-4 py-5 text-center text-[12.5px] font-medium text-muted-foreground md:px-6 lg:px-8">
          <span lang="ar" dir="rtl" className="font-arabic text-sm text-primary/70">
            طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ
          </span>
          <span className="mx-2 hidden text-line sm:inline">•</span>
          <span>© {new Date().getFullYear()} Baitul Qur&apos;an Al-Ikhwan</span>
        </footer>
        <nav className="quick-nav lg:hidden print:hidden" aria-label="Akses cepat">
          {quick.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
              <Icon aria-hidden="true" size={21} />
              {href === "/evaluasi" ? "Evaluasi" : href === "/laporan" ? "Laporan" : label}
            </Link>
          ))}
          <button type="button" onClick={() => setOpen(true)} aria-expanded={open}>
            <Menu size={21} aria-hidden="true" />Menu
          </button>
        </nav>
      </div>
    </div>
  );
}
