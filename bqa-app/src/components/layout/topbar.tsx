"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { navigationFor } from "@/lib/nav";
import Link from "next/link";
import { Bell, KeyRound, LogOut, Menu, Settings, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/components/providers/auth-provider";
import { initialsOf } from "@/lib/utils";
import { roleVariantLabel } from "@/lib/user-utils";
import { api, errorMessage } from "@/lib/api";

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, logout } = useAuth();
  const path = usePathname();
  const page = navigationFor(user?.role).flatMap(group => group.items).find(item => item.href === path);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const changePasswordDialog = (open: boolean) => {
    setPasswordOpen(open);
    if (!open) setNewPassword("");
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.warning("Password minimal 6 karakter");
      return;
    }
    setIsSubmitting(true);
    try {
      await api.auth.updatePassword(newPassword);
      toast.success("Password berhasil diperbarui! Silakan gunakan password baru pada sesi berikutnya.");
      changePasswordDialog(false);
    } catch (err: unknown) {
      toast.error(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex items-center gap-4 border-b border-line bg-canvas/85 px-4 py-3 backdrop-blur md:px-6 lg:px-8">
      <Button
        variant="outline"
        size="icon"
        onClick={onMenu}
        aria-label="Buka menu navigasi"
        className="lg:hidden"
      >
        <Menu className="size-5" />
      </Button>

      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{user?.role}</p>
        <p className="font-display truncate text-sm font-semibold">{page?.label}</p>
      </div>
      <div className="ml-auto flex items-center gap-1 sm:gap-3">


        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label="Notifikasi"
              className="text-muted-foreground"
            >
              <Bell className="size-[18px]" strokeWidth={1.9} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>Notifikasi</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => toast.info("Belum ada notifikasi baru")}>
              Belum ada notifikasi baru
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Menu akun"
              className="flex items-center gap-2.5 rounded-full border border-line bg-card py-1 pr-3.5 pl-1 transition-colors hover:border-primary/40"
            >
              <Avatar className="size-[34px]">
                <AvatarFallback className="bg-gradient-to-br from-primary to-[#1ba377] text-[12.5px] font-extrabold text-white">
                  {initialsOf(user?.nama ?? "?")}
                </AvatarFallback>
              </Avatar>
              <span className="hidden leading-tight sm:block">
                <span className="block max-w-44 truncate text-[13px] font-bold">{user?.nama}</span>
                <span className="block text-[11px] text-muted-foreground">
                  {roleVariantLabel(user)}
                </span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>Akun Saya</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() =>
                toast.message(
                  `${user?.nama} — ${user?.role}${
                    user?.halqah ? ` · Halqah ${user.halqah}` : ""
                  }`
                )
              }
            >
              <UserRound /> Profil Saya
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setPasswordOpen(true)}>
              <KeyRound /> Ubah Password
            </DropdownMenuItem>
            {user?.role === "Admin" && (
              <DropdownMenuItem asChild>
                <Link href="/pengaturan">
                  <Settings /> Pengaturan Sistem
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={logout}>
              <LogOut /> Log Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={passwordOpen} onOpenChange={changePasswordDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah Password</DialogTitle>
            <DialogDescription>
              Ubah password akun <strong>{user?.username}</strong>. Password minimal 6 karakter.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdatePassword}>
            <div className="py-4">
              <Input
                type="password"
                autoComplete="new-password"
                aria-label="Password baru"
                placeholder="Masukkan password baru..."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoFocus
                required
                minLength={6}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => changePasswordDialog(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting || newPassword.length < 6}>
                {isSubmitting ? "Menyimpan..." : "Simpan Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </header>
  );
}
