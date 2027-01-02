import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { BrandLogo } from "@/components/ui/brand-logo";

export const metadata: Metadata = { title: "Masuk · Aplikasi Tahfidz BQA" };

export default function LoginPage() {
  return (
    <main className="login-screen relative flex min-h-screen flex-col items-center justify-center bg-canvas p-4 sm:p-6 transition-colors duration-300 overflow-hidden">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6 z-20">
        <ThemeToggle />
      </div>

      <div className="login-layout animate-fade-up">
        <section className="login-brand">
          <BrandLogo size="lg" className="login-crest" />
          <p dir="rtl" lang="ar" className="font-arabic mt-4 text-2xl text-amber-200">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
          <h1 className="font-display mt-2 text-2xl font-semibold md:text-4xl">Tahfidz &amp; Presensi</h1>
          <p className="mt-2 text-amber-200">Baitul Qur&apos;an Al-Ikhwan</p>
        </section>
        <section className="login-panel bg-card">
          <h2 className="font-display text-2xl font-semibold">Masuk ke Tahfidz</h2>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">Gunakan akun BQA Anda</p>
          <LoginForm />
        </section>
      </div>
      <footer className="mt-5 text-center text-sm text-muted-foreground">© {new Date().getFullYear()} Pondok Pesantren Baitul Qur&apos;an Al-Ikhwan</footer>
    </main>
  );
}
