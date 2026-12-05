"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/ui/page-header";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  FilterBar,
  FilterDate,
} from "@/components/ui/filter-bar";
import { FilterSelect } from "@/components/ui/filter-select";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { OverrideForm, PresensiCard } from "./absensi-actions";
import { useAuth } from "@/components/providers/auth-provider";
import { api, errorMessage, type AttendanceFilters, type PresensiStatus, type Sesi } from "@/lib/api";
import { attendanceExcelRow, downloadExcel } from "@/lib/export-excel";
import { toast } from "sonner";
import { presensiVariant } from "@/lib/utils";
import { tanggalIndo } from "@/lib/user-utils";

export function AbsensiClient() {
  const { user, isAdmin, isKepsek } = useAuth();
  const supervisor = isAdmin || isKepsek;
  const [tanggal, setTanggal] = useState("");
  const [sesi, setSesi] = useState("Semua Sesi");
  const [status, setStatus] = useState("Semua Status");
  const [halqah, setHalqah] = useState("Semua Halqah");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const limit = 25;
  const filters: AttendanceFilters = {
    tanggal: tanggal || undefined,
    sesi: sesi === "Semua Sesi" ? undefined : sesi as Sesi,
    status: status === "Semua Status" ? undefined : status as PresensiStatus,
    halqah: supervisor && halqah !== "Semua Halqah" ? halqah : undefined,
  };

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["absensi", "list", user?.id, user?.role, filters, page],
    enabled: !!user,
    queryFn: () => api.absensi.list({ ...filters, page, limit }),
  });
  const rows = data?.data ?? [];
  const total = data?.total ?? 0;
  const current = data?.page ?? page;
  const pages = data?.pages ?? 1;
  const halqahOptions = ["Semua Halqah", ...(data?.halqahOptions ?? [])];
  if (!halqahOptions.includes(halqah)) halqahOptions.push(halqah);
  function change(set: (value: string) => void, value: string) {
    set(value);
    setPage(1);
  }
  function reset() {
    setTanggal(""); setSesi("Semua Sesi"); setStatus("Semua Status");
    setHalqah("Semua Halqah"); setPage(1);
  }

  async function downloadAttendance() {
    if (exporting || !total || isError || isFetching) return;
    setExporting(true);
    try {
      const { data: all } = await api.absensi.export(filters);
      if (!all.length) { toast.info("Tidak ada catatan untuk diekspor."); return; }
      await downloadExcel("Riwayat Presensi", `riwayat-presensi-${tanggal || "semua-tanggal"}`, all.map(attendanceExcelRow));
      toast.success(`${all.length} catatan diekspor ke Excel.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Absensi Ustadz"
        subtitle={`Assalamu'alaikum, ${user?.nama ?? ""} · Presensi kehadiran berbasis GPS & jadwal sesi`}
      />

      <div className="grid items-stretch gap-5 lg:grid-cols-[1.5fr_1fr]">
        <PresensiCard />

        {isAdmin ? (
          <Card className="h-full">
            <CardHeader className="border-b border-line pb-4">
              <CardTitle>Admin Override</CardTitle>
              <CardDescription>Presensi manual untuk ustadz/ustadzah</CardDescription>
              <CardAction>
                <Badge variant="gold">Admin</Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              <OverrideForm />
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b border-line pb-4">
          <CardTitle>Riwayat Presensi</CardTitle>
          <CardDescription>
            {isAdmin || isKepsek
              ? "Seluruh catatan kehadiran ustadz & ustadzah"
              : "Riwayat presensi pribadi Anda"}
          </CardDescription>
          <CardAction>
            <Button type="button" variant="outline" onClick={() => void downloadAttendance()} disabled={!total || isError || isFetching || exporting}>
              <Download className="size-4" />
              {exporting ? "Menyiapkan Excel…" : "Ekspor Excel"}
            </Button>
          </CardAction>
        </CardHeader>
        <FilterBar>
          <FilterDate
            label="Filter tanggal"
            value={tanggal}
            onValueChange={value => change(setTanggal, value)}
          />
          <FilterSelect
            label="Filter sesi"
            options={["Semua Sesi", "Subuh", "Maghrib"]}
            value={sesi}
            onValueChange={value => change(setSesi, value)}
          />
          <FilterSelect
            label="Filter status"
            options={["Semua Status", "Hadir", "Izin", "Sakit"]}
            value={status}
            onValueChange={value => change(setStatus, value)}
          />
          {supervisor && <FilterSelect label="Filter halqah" options={halqahOptions}
            value={halqah} onValueChange={value => change(setHalqah, value)} />}
          <Button type="button" variant="ghost" onClick={reset} disabled={!Object.values(filters).some(Boolean)}>
            Reset filter
          </Button>
        </FilterBar>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tanggal</TableHead>
              <TableHead>Jam</TableHead>
              <TableHead>Nama</TableHead>
              <TableHead>Sesi</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Jarak</TableHead>
              <TableHead>Validasi</TableHead>
              <TableHead>Keterangan</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  Memuat…
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center">
                  <p role="alert">Riwayat presensi gagal dimuat.</p>
                  <Button variant="outline" onClick={() => void refetch()}>Coba lagi</Button>
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  Tidak ada catatan presensi
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{tanggalIndo(row.tanggal)}</TableCell>
                  <TableCell>{row.jam}</TableCell>
                  <TableCell>
                    <span className="leading-tight">
                      {row.nama}
                      <span className="block text-[11.5px] font-medium text-muted-foreground">
                        {row.halqah ?? "—"}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>{row.sesi}</TableCell>
                  <TableCell>
                    <Badge variant={presensiVariant[row.status]}>{row.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {row.jarakMeter != null ? `${row.jarakMeter} m` : "—"}
                  </TableCell>
                  <TableCell>
                    {row.lokasiValidasi ? (
                      <Badge variant="success">Valid</Badge>
                    ) : (
                      <span>—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row.isAdminOverride && (
                        <Badge variant="gold">Override Admin</Badge>
                      )}
                      {row.keterangan ? (
                        <span>{row.keterangan}</span>
                      ) : !row.isAdminOverride ? (
                        <span>—</span>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-sm">
          <span aria-live="polite" className="text-muted-foreground">
            {isLoading ? "Memuat riwayat…" : isError ? "Riwayat tidak tersedia" : total
              ? `Menampilkan ${(current - 1) * limit + 1}–${(current - 1) * limit + rows.length} dari ${total} catatan`
              : "0 catatan presensi"}
          </span>
          {pages > 1 && <nav aria-label="Halaman riwayat presensi" className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" disabled={current <= 1 || isFetching}
              onClick={() => setPage(current - 1)}>Sebelumnya</Button>
            <span>{current} / {pages}</span>
            <Button type="button" size="sm" variant="outline" disabled={current >= pages || isFetching}
              onClick={() => setPage(current + 1)}>Berikutnya</Button>
          </nav>}
        </div>
      </Card>
    </>
  );
}
