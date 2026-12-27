import {
  Award,
  BookOpen,
  ChartPie,
  ClipboardList,
  Clock,
  LayoutGrid,
  Save,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/api";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
  adminOnly?: boolean;
  hideFor?: Role[];
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Menu Utama",
    items: [
      { href: "/", label: "Beranda", icon: LayoutGrid },
      { href: "/absensi", label: "Presensi", icon: Clock },
      { href: "/data-santri", label: "Data Santri", icon: BookOpen },
      { href: "/evaluasi", label: "Input Evaluasi", icon: ClipboardList },
      { href: "/tasmi", label: "Input Tasmi'", icon: Award },
      { href: "/laporan", label: "Laporan & Cetak", icon: ChartPie },
    ],
  },
  {
    title: "Manajemen & Sistem",
    items: [
      { href: "/users", label: "Manajemen pengguna", icon: Users, adminOnly: true },
      {
        href: "/pengaturan",
        label: "Pengaturan",
        icon: SlidersHorizontal,
        adminOnly: true,
      },
      {
        href: "/backup",
        label: "Backup & Reset",
        icon: Save,
        adminOnly: true,
      },
    ],
  },
];

export function navigationFor(role?: Role) {
  return NAV_GROUPS.map(group => ({
    ...group,
    items: group.items.filter(item =>
      (!item.adminOnly || role === "Admin") &&
      !(role === "Kepsek" && item.href === "/evaluasi") &&
      !(role && item.hideFor?.includes(role))
    ),
  })).filter(group => group.items.length);
}
