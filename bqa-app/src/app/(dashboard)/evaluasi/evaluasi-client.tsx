"use client";

import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { LiveDot } from "@/components/ui/live-dot";
import { Banner } from "@/components/ui/banner";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Ornament } from "@/components/ui/ornament";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LinkMore } from "@/components/ui/link-more";
import { EvaluasiForm } from "./evaluasi-form";
import { api, type Sesi } from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { capaianVariant } from "@/lib/utils";
import { tanggalIndo } from "@/lib/user-utils";

const TARGET_KURIKULUM = [
  { tingkat: 1, nama: "Tahsin & Gharib", detail: "Tajwid Praktis", target: "0 Juz" },
  { tingkat: 2, nama: "Tahfidz Transisi", detail: "Juz 30 & 29", target: "2 Juz" },
  { tingkat: 3, nama: "Tahfidz Akselerasi", detail: "Juz 28, 1, & 2", target: "5 Juz" },
  { tingkat: 4, nama: "Tahfidz Intensif", detail: "Juz 3, 4, 5, & 6", target: "9 Juz" },
  { tingkat: 5, nama: "Tahfidz Intensif", detail: "Juz 7, 8, 9, & 10", target: "13 Juz" },
  { tingkat: 6, nama: "Tahfidz Final", detail: "Juz 11 & 12", target: "15 Juz" },
];

export function EvaluasiClient() {
  const { user, isAdmin, isKepsek } = useAuth();
  const limit = 5;

  const { data: schedule, isError: scheduleError } = useQuery({
    queryKey: ["evaluasi", "status"],
    queryFn: () => api.evaluasi.status(),
    refetchInterval: 15_000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["evaluasi", { limit }],
    queryFn: () => api.evaluasi.list({ limit }),
  });

  const rows = data?.data ?? [];
  const slots: Sesi[] = ["Subuh", "Maghrib"];

  return (
    <>
      <PageHeader
        title="Evaluasi Harian"
        subtitle={isKepsek ? "Pantau hasil hafalan santri" : "Catat hafalan dan murojaah santri"}
      />

      <Banner tone="info" icon={Clock}>
        <details className="session-guide">
          <summary>Jadwal evaluasi</summary>
          <p>Senin–Rabu setelah Subuh dan Maghrib. Kamis hanya Subuh. Jumat khusus setoran. Sabtu dan Ahad khusus murojaah.</p>
        </details>
        <div className="flex flex-wrap gap-2">
        {scheduleError ? "Status sesi gagal dimuat." : !schedule ? "Memuat status sesi…" : slots.map((slot) => {
          const window = schedule.sessions[slot];
          return (
            <Badge key={slot} variant={window.open ? "success" : "neutral"}>
              {window.open && <LiveDot />}
              {slot}: {window.scheduled
                ? `${window.open ? "Dibuka" : "Ditutup"} · ${window.mulai}–${window.selesai} WIB`
                : "Tanpa jadwal"}
            </Badge>
          );
        })}
        {isAdmin && <Badge variant="gold">Admin dapat mengoreksi di luar jadwal</Badge>}
        </div>
      </Banner>

      {!isKepsek ? (
        <div className="grid items-stretch gap-5 lg:grid-cols-[1.5fr_1fr]">
          <EvaluasiForm schedule={scheduleError ? undefined : schedule} />

          <Card className="h-full">
            <CardHeader className="border-b border-line pb-4">
              <CardTitle>Target Kurikulum</CardTitle>
              <CardDescription>Target hafalan per tingkatan</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5 text-[13px]">
                {TARGET_KURIKULUM.map((item) => (
                  <li key={item.tingkat} className="flex items-center gap-3">
                    <span className="grid size-[30px] shrink-0 place-items-center rounded-lg bg-primary-soft font-display text-[12.5px] font-extrabold text-primary-dark">
                      {item.tingkat}
                    </span>
                    <span>
                      {item.nama}
                      <span className="block text-[11.5px] text-muted-foreground">{item.detail}</span>
                    </span>
                    <b className="ml-auto font-extrabold whitespace-nowrap">{item.target}</b>
                  </li>
                ))}
              </ul>
              <Ornament className="my-5" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Target ditampilkan otomatis oleh sistem berdasarkan tingkatan santri yang
                dipilih pada form evaluasi.
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <Card className="gap-4 pb-0">
        <CardHeader className="border-b border-line pb-4">
          <CardTitle>Evaluasi Terbaru{user?.halqah ? ` — Halqah ${user.halqah}` : ""}</CardTitle>
          <CardDescription>Catatan evaluasi terakhir yang diinput</CardDescription>
          <CardAction>
            <LinkMore href="/data-santri">Lihat semua</LinkMore>
          </CardAction>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tanggal</TableHead>
              <TableHead>Santri</TableHead>
              <TableHead>Sesi</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Catatan</TableHead>
              <TableHead>Input Oleh</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  Memuat…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  Belum ada catatan evaluasi
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{tanggalIndo(row.tanggal)}</TableCell>
                  <TableCell>{row.namaSantri}</TableCell>
                  <TableCell>{row.sesi}</TableCell>
                  <TableCell>
                    <Badge variant={capaianVariant[row.statusCapaian]}>
                      {row.statusCapaian}
                    </Badge>
                  </TableCell>
                  <TableCell>{row.catatan ?? "—"}</TableCell>
                  <TableCell>{row.createdBy}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
