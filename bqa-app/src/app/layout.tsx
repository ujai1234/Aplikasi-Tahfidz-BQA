import type { Metadata } from "next";
// These match the original Google fonts without a build-time CDN download.
import "@fontsource-variable/nunito-sans";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/amiri/400.css";
import "@fontsource/amiri/700.css";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/components/providers/auth-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Aplikasi Tahfidz · Pondok Pesantren Baitul Qur'an Al-Ikhwan",
    template: "%s · BQA Al-Ikhwan",
  },
  description:
    "Aplikasi Tahfidz Pondok Pesantren Baitul Qur'an Al-Ikhwan: manajemen hafalan santri dan absensi ustadz berbasis GPS.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className="antialiased"
    >
      <body className="min-h-screen" suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            <AuthProvider>
              <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
              <Toaster position="top-right" />
            </AuthProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
