"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Filter,
  Layers,
  Lock,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Unlock,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LinkMore } from "@/components/ui/link-more";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserCell } from "@/components/ui/user-cell";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PersentaseTargetChart } from "@/components/dashboard/persentase-target-chart";
import { TrenPekananChart } from "@/components/dashboard/tren-pekanan-chart";
import { RekapTasmiChart } from "@/components/dashboard/rekap-tasmi-chart";
import { api, ApiError, errorMessage, type DashboardData, type DashboardFilterQuery, type DashboardPage } from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { HALQAH_OPTIONS } from "@/app/(dashboard)/data-santri/santri-dialogs";
import { capaianVariant, initialsOf, presensiVariant } from "@/lib/utils";
import { tanggalIndo } from "@/lib/user-utils";

type FilterMode = "all" | "today" | "date" | "week" | "month" | "year";
type TableKey = NonNullable<DashboardData["pagination"]> extends Record<infer K, DashboardPage> ? K : never;
type PageState = Partial<Record<`${TableKey}Page`, number>>;

function DashboardPagination({ data, onPage, busy }: {
  data?: DashboardPage; onPage: (page: number) => void; busy: boolean;
}) {
  if (!data || data.totalPages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted-foreground">
      <span>Halaman {data.page} dari {data.totalPages} · {data.total} catatan</span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={busy || data.page <= 1} onClick={() => onPage(data.page - 1)}>Sebelumnya</Button>
        <Button size="sm" variant="outline" disabled={busy || data.page >= data.totalPages} onClick={() => onPage(data.page + 1)}>Berikutnya</Button>
      </div>
    </div>
  );
}

const NAMA_BULAN_LIST = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];


function tanggalIndoFormat(date: Date): string {
  return date.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

type PresensiRow = DashboardData["presensiTerbaru"][number];

function PresensiRowsTable({
  rows,
  showDate,
  emptyMessage,
}: {
  rows: PresensiRow[];
  showDate: boolean;
  emptyMessage: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="py-10 text-center text-sm font-medium text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Ustadz / Halqah</TableHead>
          <TableHead>{showDate ? "Tanggal & Jam" : "Jam"}</TableHead>
          <TableHead>Sesi</TableHead>
          <TableHead>Validasi / Keterangan</TableHead>
          <TableHead className="text-right">Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, idx) => (
          <TableRow key={row.id ?? `${row.tanggal}-${row.jam}-${row.nama}-${idx}`}>
            <TableCell>
              <UserCell
                initials={initialsOf(row.nama)}
                name={row.nama}
                sub={row.halqah}
              />
            </TableCell>
            <TableCell className="tabular-nums text-[13px] font-medium text-ink">
              {showDate ? (
                <span>
                  {tanggalIndo(row.tanggal)} ·{" "}
                  <span className="text-muted-foreground">{row.jam} WIB</span>
                </span>
              ) : (
                <span>{row.jam} WIB</span>
              )}
            </TableCell>
            <TableCell>
              <Badge variant="outline">{row.sesi}</Badge>
            </TableCell>
            <TableCell className="text-[12.5px] text-muted-foreground">
              <div className="flex flex-wrap items-center gap-1.5">
                {row.isAdminOverride && (
                  <Badge variant="gold">Override Admin</Badge>
                )}
                {row.jarak && row.jarak !== "—" && (
                  <span className="tabular-nums font-medium text-ink">
                    {row.jarak}
                  </span>
                )}
                {row.lokasiValidasi === true && (
                  <Badge variant="success">GPS Valid</Badge>
                )}
                {row.lokasiValidasi === false && !row.isAdminOverride && (
                  <Badge variant="outline">Luar Radius</Badge>
                )}
                {row.keterangan && (
                  <span className="text-xs text-slate-600">{row.keterangan}</span>
                )}
                {!row.isAdminOverride &&
                  (!row.jarak || row.jarak === "—") &&
                  row.lokasiValidasi == null &&
                  !row.keterangan && <span>—</span>}
              </div>
            </TableCell>
            <TableCell className="text-right">
              <Badge variant={presensiVariant[row.status] ?? "neutral"}>
                {row.status}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function DashboardClient() {
  const { user, isAdmin, isKepsek } = useAuth();
  const isSupervisor = isAdmin || isKepsek;
  const todayFormatted = useMemo(() => tanggalIndoFormat(new Date()), []);
  const [selectedPresensiTab, setSelectedPresensiTab] = useState<string | null>(null);
  const [selectedInputTab, setSelectedInputTab] = useState<string | null>(null);

    // Filter States
    const now = useMemo(() => new Date(), []);
    const todayIso = useMemo(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now), [now]);
    const [defaultYear, defaultMonth] = todayIso.split("-").map(Number);

    const yearOptions = Array.from({ length: Math.max(1, defaultYear - 2020 + 2) }, (_, i) => defaultYear + 1 - i);
    const [mode, setMode] = useState<FilterMode>("week");
    const [filterDate, setFilterDate] = useState<string>(todayIso);
    const [filterMonth, setFilterMonth] = useState<number>(defaultMonth);
    const [filterYear, setFilterYear] = useState<number>(defaultYear);
    const [filterHalqah, setFilterHalqah] = useState<string>("Semua Halqah");

    const dashboardQuery = useMemo(() => {
      const q: DashboardFilterQuery = { mode };

      if (mode === "date" || mode === "week") {
        q.tanggal = filterDate || todayIso;
      } else if (mode === "month") {
        q.bulan = filterMonth;
        q.tahun = filterYear;
      } else if (mode === "year") {
        q.tahun = filterYear;
      }

      if (isSupervisor && filterHalqah && filterHalqah !== "Semua Halqah") {
        q.halqah = filterHalqah;
      }

      return q;
    }, [mode, filterDate, filterMonth, filterYear, isSupervisor, filterHalqah, todayIso]);

    const scopeKey = JSON.stringify([user?.id, user?.role, user?.halqah, dashboardQuery]);
    const [paginationState, setPaginationState] = useState<{ scope: string; pages: PageState }>({ scope: "", pages: {} });
    const pageParams = paginationState.scope === scopeKey ? paginationState.pages : {};
    const setTablePage = (key: TableKey, page: number) =>
      setPaginationState((previous) => ({
        scope: scopeKey,
        pages: { ...(previous.scope === scopeKey ? previous.pages : {}), [`${key}Page`]: page },
      }));
    const { data, isLoading, isError, error, isFetching, refetch } = useQuery({
      queryKey: ["dashboard", scopeKey, pageParams],
      queryFn: () => api.dashboard({ ...dashboardQuery, ...pageParams }),
      enabled: !!user,
      placeholderData: (previous, previousQuery) => previousQuery?.queryKey[1] === scopeKey ? previous : undefined,
    });

    const { data: livePresensi } = useQuery({
      queryKey: ["absensi", "status", user?.id],
      queryFn: () => api.absensi.status(),
      enabled: !!user,
      refetchInterval: 15_000,
    });
    const isCustomFilter =
      mode !== "week" || filterDate !== todayIso || (isSupervisor && filterHalqah !== "Semua Halqah");

    const resetFilter = () => {
      setMode("week");
      setFilterHalqah("Semua Halqah");
      setFilterDate(todayIso);
      setFilterMonth(defaultMonth);
      setFilterYear(defaultYear);
    };

    const accessDenied = error instanceof ApiError && error.status === 403;
    if (accessDenied || (isError && !data)) {
      return (
        <div role="alert" className="grid min-h-[50vh] place-content-center gap-3 text-center">
          <p>{accessDenied ? errorMessage(error) : "Dashboard gagal dimuat."}</p>
          {!accessDenied && <Button onClick={() => void refetch()}>Coba lagi</Button>}
        </div>
      );
    }

    if (isLoading || !data) {
      return (
        <div className="grid min-h-[50vh] place-items-center">
          <p className="animate-pulse text-sm font-semibold text-muted-foreground">
            Memuat data Dashboard Overview…
          </p>
        </div>
      );
}



const {
  stats,
  persentaseCapaian = [],
  rekapPredikat,
  presensiBanner,
  capaianHalqah = [],
  distribusiHalqah = [],
  santriPerluPerhatian,
  santriBelumEvaluasi = [],
  pagination,
  evaluasiTerbaru = [],
  tasmiTerbaru = [],
  rekapUstadz = [],
  presensiHariIni = [],
  presensiTerbaru = [],
  rekapPresensiBulanIni = [],
  bulanIniLabel = "Bulan Ini",
  sesi,
} = data;
const focusedDay = data.filterInfo?.attendanceDate;
const focusedDayLabel = focusedDay && focusedDay !== data.filterInfo?.today ? tanggalIndo(focusedDay) : "Hari Ini";
const renderPagination = (key: TableKey) =>
  <DashboardPagination data={pagination?.[key]} busy={isFetching} onPage={(page) => setTablePage(key, page)} />;
const isPresensiOpen = livePresensi?.sesiBerjalan.open ?? presensiBanner?.open ?? false;
const activeSlot = livePresensi ? livePresensi.sesiBerjalan.sesi : presensiBanner?.sesi;
const displayedSlots = livePresensi?.sesiHariIni;
const subuhToday = displayedSlots?.find((slot) => slot.sesi === "Subuh");
const maghribToday = displayedSlots?.find((slot) => slot.sesi === "Maghrib");
const canCheckIn = !isSupervisor && !!user?.halqah?.trim() && !["-", "—"].includes(user.halqah.trim()) && user.status !== "Nonaktif";
const hasBulanIniActivity = rekapPresensiBulanIni.some(
  (item) => item.totalHadir > 0 || item.izin > 0 || item.sakit > 0
);
const defaultPresensiTab =
  presensiHariIni.length > 0
    ? "hari-ini"
    : presensiTerbaru.length > 0
      ? "terbaru"
      : hasBulanIniActivity
        ? "rekap"
        : "hari-ini";
const activePresensiTab = selectedPresensiTab ?? defaultPresensiTab;

const defaultInputTab =
  evaluasiTerbaru.length > 0
    ? "evaluasi"
    : tasmiTerbaru.length > 0
      ? "tasmi"
      : rekapUstadz.length > 0
        ? "ustadz"
        : "evaluasi";
const activeInputTab = selectedInputTab ?? defaultInputTab;
const distMap = new Map(distribusiHalqah.map((d) => [d.name, d]));

return (
  <div className="space-y-5">
    {/* Top Header Row */}
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Dashboard Overview
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          {user?.nama ? `Assalamu'alaikum, ${user.nama}` : "Monitoring & Evaluasi Tahfidz"}
          {user?.halqah ? ` · ${user.halqah}` : ""}
        </p>
      </div>

        {/* Date & Period Indicator */}
        <div className="flex flex-wrap items-center gap-2">
          {isCustomFilter && (
            <Badge
              variant="outline"
              className="border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold px-2.5 py-1 text-xs"
            >
              Filter: {data.filterInfo?.label || mode}
            </Badge>
          )}
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-1.5 text-xs font-bold text-emerald-800 shadow-2xs">
            <Calendar className="size-3.5 text-emerald-600" />
            <span>{todayFormatted}</span>
          </div>
        </div>
      </div>

      {/* Presensi Status Alert Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-2xs transition-all ${isPresensiOpen
            ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
            : "border-rose-200 bg-rose-50/80 text-rose-900"
          }`}
      >
        <div className="flex items-center gap-2.5">
          {isPresensiOpen ? (
            <Unlock className="size-4.5 text-emerald-600 shrink-0" />
          ) : (
            <Lock className="size-4.5 text-rose-600 shrink-0" />
          )}
          <p className="text-[13px] font-semibold">
            {livePresensi?.pesanJadwal ?? presensiBanner?.message ?? "Presensi kehadiran sesi ustadz."}
          </p>
        </div>

        {isPresensiOpen ? (
          <Link href="/absensi" className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700">
            <Unlock className="size-3.5" />
            {canCheckIn ? "Presensi Sekarang" : "Lihat Presensi"}
          </Link>
        ) : (
          <span className="flex items-center gap-1.5 rounded-xl bg-rose-200/90 px-3.5 py-1.5 text-xs font-bold text-rose-800">
            <Lock className="size-3.5" /> Presensi Ditutup
          </span>
        )}
      </div>

      {/* Filter Bar: Tanggal, Bulan, Tahun, dan Halqah */}
      <Card className="border-line bg-card shadow-2xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-slate-50/70 px-4.5 py-3">
          <div className="flex items-center gap-2">
            <div className="grid size-7 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
              <Filter className="size-4" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-ink">
                Filter Periode &amp; Data Santri
              </p>
              <p className="text-[11px] text-muted-foreground">
                Sesuaikan tanggal, bulan, tahun, atau halqah untuk melihat capaian target
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isCustomFilter && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilter}
                className="h-8 gap-1.5 text-xs font-semibold text-slate-600 hover:text-ink"
              >
                <RotateCcw className="size-3.5" />
                <span>Reset ke Semua Waktu</span>
              </Button>
            )}
            <Badge
              variant={mode === "all" ? "neutral" : "success"}
              className="px-2.5 py-0.5 text-[11px] font-bold"
            >
              {data.filterInfo?.label ?? "Semua Waktu"}
            </Badge>
          </div>
        </div>

        <CardContent className="p-4 sm:p-4.5 space-y-3.5">
          {/* Mode Switcher Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11.5px] font-bold text-slate-500 mr-1 shrink-0">
              Periode:
            </span>
            <button
              type="button"
              aria-pressed={mode === "week"}
              onClick={() => { setFilterDate(todayIso); setMode("week"); }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${mode === "week"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"}`}
            >
              Pekan Ini
            </button>
            <button
              type="button"
              onClick={() => setMode("all")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${mode === "all"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                }`}
            >
              Semua Waktu
            </button>
            <button
              type="button"
              onClick={() => setMode("today")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${mode === "today"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => setMode("date")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${mode === "date"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                }`}
            >
              Per Tanggal
            </button>
            <button
              type="button"
              onClick={() => setMode("month")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${mode === "month"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                }`}
            >
              Per Bulan
            </button>
            <button
              type="button"
              onClick={() => setMode("year")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${mode === "year"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                }`}
            >
              Per Tahun
            </button>
          </div>

          {/* Conditional Input Controls Row */}
          {(mode === "date" || mode === "week" || mode === "month" || mode === "year" || isSupervisor) && (
            <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-line/60">
              {/* Date Input */}
              {(mode === "date" || mode === "week") && (
                <div className="flex items-center gap-2">
                  <label htmlFor="dashboard-period-date" className="text-xs font-bold text-slate-600 shrink-0">
                    {mode === "week" ? "Tanggal dalam pekan:" : "Pilih tanggal:"}
                  </label>
                  <Input
                    type="date"
                    id="dashboard-period-date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="h-9 w-auto bg-surface text-xs font-semibold"
                  />
                </div>
              )}

              {/* Month & Year Selects */}
              {mode === "month" && (
                <>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-600 shrink-0">
                      Bulan:
                    </label>
                    <Select
                      value={String(filterMonth)}
                      onValueChange={(val) => setFilterMonth(Number(val))}
                    >
                      <SelectTrigger className="h-9 w-36 text-xs font-semibold bg-surface">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {NAMA_BULAN_LIST.map((m) => (
                          <SelectItem key={m.value} value={String(m.value)}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-600 shrink-0">
                      Tahun:
                    </label>
                    <Select
                      value={String(filterYear)}
                      onValueChange={(val) => setFilterYear(Number(val))}
                    >
                      <SelectTrigger className="h-9 w-28 text-xs font-semibold bg-surface">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {yearOptions.map((y) => (
                          <SelectItem key={y} value={String(y)}>
                            {y}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {/* Year Select (Mode Year) */}
              {mode === "year" && (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-600 shrink-0">
                    Pilih Tahun:
                  </label>
                  <Select
                    value={String(filterYear)}
                    onValueChange={(val) => setFilterYear(Number(val))}
                  >
                    <SelectTrigger className="h-9 w-28 text-xs font-semibold bg-surface">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {yearOptions.map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Supervisor Halqah Select */}
              {isSupervisor && (
                <div className="flex items-center gap-2 ml-auto">
                  <label className="text-xs font-bold text-slate-600 shrink-0">
                    Halqah:
                  </label>
                  <Select
                    value={filterHalqah}
                    onValueChange={setFilterHalqah}
                  >
                    <SelectTrigger className="h-9 min-w-44 text-xs font-semibold bg-surface">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Semua Halqah">Semua Halqah</SelectItem>
                      {(data.halqahOptions ?? HALQAH_OPTIONS).map((hq) => (
                        <SelectItem key={hq} value={hq}>
                          {hq}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {/* Period Summary Footnote */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600 border border-slate-100">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-ink">
                Periode Aktif:
              </span>
              <span>{data.filterInfo?.label}</span>
              {isFetching && (
                <span className="text-[11px] font-bold text-emerald-600 animate-pulse">
                  (Memperbarui…)
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 font-medium tabular-nums text-[11.5px]">
              <span>
                <strong>{data.filterInfo?.totalEvaluasiPeriode ?? 0}</strong> evaluasi tercatat
              </span>
              <span>·</span>
              <span>
                <strong>{data.filterInfo?.totalTasmiPeriode ?? 0}</strong> ujian tasmi&apos;
              </span>
            </div>
          </div>

          {/* Helpful callout if selected period has 0 evaluations */}
          {mode !== "all" && (data.filterInfo?.totalEvaluasiPeriode ?? 0) === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-amber-600 shrink-0" />
                <p>
                  Belum ada evaluasi santri yang tercatat untuk <strong>{data.filterInfo?.label}</strong>.
                  Data presensi dan Tasmi&apos; tetap ditampilkan jika ada.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMode("all")}
                className="h-7 text-xs font-bold border-amber-300 text-amber-800 hover:bg-amber-100"
              >
                Tampilkan Semua Waktu (Akumulatif)
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 5 Metric Summary Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {/* Total Santri */}
        <Card className="border-line bg-card shadow-2xs transition-all hover:shadow-sm">
          <CardContent className="flex items-center justify-between p-4.5">
            <div className="space-y-1">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                Total Santri
              </p>
              <p className="font-display text-2xl font-black text-ink">
                {stats.totalSantri}
              </p>
              <p className="text-[11px] font-medium text-muted-foreground truncate">
                {data.filterInfo?.halqah ?? "Seluruh Halqah"}
              </p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-600">
              <Users className="size-5" />
            </div>
          </CardContent>
        </Card>

        {/* Tuntas Target */}
        <Card className="border-line bg-card shadow-2xs transition-all hover:shadow-sm">
          <CardContent className="flex items-center justify-between p-4.5">
            <div className="space-y-1">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-600">
                Tuntas Target
              </p>
              <p className="font-display text-2xl font-black text-emerald-600">
                {stats.tuntas}
              </p>
              <p className="text-[11px] font-medium text-emerald-700">
                {persentaseCapaian?.[0]?.percent == null ? "Tidak ada santri aktif" : `${persentaseCapaian[0].percent}% dari santri aktif`}
              </p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="size-5" />
            </div>
          </CardContent>
        </Card>

        {/* Sedang Proses */}
        <Card className="border-line bg-card shadow-2xs transition-all hover:shadow-sm">
          <CardContent className="flex items-center justify-between p-4.5">
            <div className="space-y-1">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-amber-600">
                Sedang Proses
              </p>
              <p className="font-display text-2xl font-black text-amber-600">
                {stats.sedang}
              </p>
              <p className="text-[11px] font-medium text-amber-700">
                {persentaseCapaian?.[1]?.percent == null ? "Tidak ada santri aktif" : `${persentaseCapaian[1].percent}% dari santri aktif`}
              </p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700">
              <Clock3 className="size-5" />
            </div>
          </CardContent>
        </Card>

        {/* Recovery */}
        <Card className="border-line bg-card shadow-2xs transition-all hover:shadow-sm">
          <CardContent className="flex items-center justify-between p-4.5">
            <div className="space-y-1">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-rose-600">
                Recovery
              </p>
              <p className="font-display text-2xl font-black text-rose-600">
                {stats.recovery}
              </p>
              <p className="text-[11px] font-medium text-rose-700">
                {persentaseCapaian?.[2]?.percent == null ? "Tidak ada santri aktif" : `${persentaseCapaian[2].percent}% dari santri aktif`}
              </p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-700">
              <AlertTriangle className="size-5" />
            </div>
          </CardContent>
        </Card>

        {/* Lulus Tasmi' */}
        <Card className="border-line bg-card shadow-2xs transition-all hover:shadow-sm">
          <CardContent className="flex items-center justify-between p-4.5">
            <div className="space-y-1">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-blue-600">
                Lulus Tasmi&apos;
              </p>
              <p className="font-display text-2xl font-black text-blue-600">
                {stats.lulusTasmiPercent == null ? "—" : `${stats.lulusTasmiPercent}%`}
              </p>
              <p className="text-[11px] font-medium text-blue-700 truncate">
                {(stats.tasmiWithValidResult ?? stats.testedTasmiCount ?? 0) > 0
                  ? `${stats.tasmiLulus ?? 0} dari ${stats.tasmiWithValidResult ?? stats.testedTasmiCount} hasil valid`
                  : (stats.testedTasmiCount ?? 0) > 0 ? "Hasil perlu verifikasi" : "Belum ada ujian"}
              </p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-blue-100 text-blue-700">
              <Award className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 px-4 py-3 text-sm">
          <p>Data terbaru gagal dimuat. Angka di bawah ini berasal dari pemuatan terakhir yang berhasil.</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>Coba lagi</Button>
        </div>
      )}
      {isSupervisor && ((data.filterInfo?.evaluasiTanpaSantri ?? 0) + (data.filterInfo?.tasmiTanpaSantri ?? 0) > 0) && (
        <p role="status" className="rounded-xl border border-amber-300 px-4 py-3 text-sm">
          Perlu cek data: {data.filterInfo?.evaluasiTanpaSantri ?? 0} evaluasi dan {data.filterInfo?.tasmiTanpaSantri ?? 0} Tasmi’ belum terhubung ke data santri, sehingga tidak masuk grafik.
        </p>
      )}
      <section aria-label="Ringkasan pembelajaran Tahfidz" className="grid items-stretch gap-5 lg:grid-cols-2">
        <PersentaseTargetChart data={persentaseCapaian} evaluated={stats.evaluatedCount ?? stats.totalSantri - (stats.belumEvaluasi ?? 0)} totalSantri={stats.totalSantri} />
        <RekapTasmiChart data={rekapPredikat} tested={stats.testedTasmiCount ?? 0} passed={stats.tasmiLulus ?? 0} results={stats.tasmiWithValidResult ?? stats.testedTasmiCount ?? 0} needsReview={stats.tasmiPerluVerifikasi ?? 0} />
      </section>

      <TrenPekananChart weeks={data.weeklyTrend} />

      {/* Presensi Ustadz Summary & Sesi Strip */}
      <div className="grid gap-3.5 md:grid-cols-3">
        <Card className="border-line bg-card shadow-2xs transition-all hover:shadow-sm">
          <CardContent className="flex items-center justify-between p-4.5">
            <div className="space-y-1">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-700">
                {isSupervisor ? "Pengawas Tercatat Hadir" : "Presensi Pribadi pada Periode Ini"}
              </p>
              <p className="font-display text-2xl font-black text-ink">
                {stats.presensiHadir}{" "}
                <span className="text-sm font-semibold text-muted-foreground">
                  / {stats.presensiTotal}
                </span>
              </p>
              <p className="text-[11.5px] font-medium text-muted-foreground">
                Sesi hadir: Subuh {stats.presensiSubuh} · Maghrib {stats.presensiMaghrib}
              </p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
              <UserCheck className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-line bg-card shadow-2xs transition-all hover:shadow-sm">
          <CardContent className="flex items-center justify-between gap-3 p-4.5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-amber-700">
                  {subuhToday?.duty === "murojaah" ? "Murojaah Subuh" : "Sesi Subuh"}
                </p>
                {isPresensiOpen && activeSlot === "Subuh" && (
                  <Badge variant="success">Sedang Buka</Badge>
                )}
              </div>
              <p className="font-display text-lg font-extrabold text-ink tabular-nums">
                {displayedSlots ? (subuhToday ? `${subuhToday.mulai}–${subuhToday.selesai} WIB` : "Tidak dijadwalkan") : "Memuat jadwal…"}
              </p>
              <p className="text-[11.5px] font-semibold text-muted-foreground">
                {sesi?.subuh?.hadir ?? stats.presensiSubuh} ustadz hadir hari ini
              </p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700">
              <Sun className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-line bg-card shadow-2xs transition-all hover:shadow-sm">
          <CardContent className="flex items-center justify-between gap-3 p-4.5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-700">
                  {maghribToday?.duty === "murojaah" ? "Murojaah Maghrib" : "Sesi Maghrib"}
                </p>
                {isPresensiOpen && activeSlot === "Maghrib" && (
                  <Badge variant="success">Sedang Buka</Badge>
                )}
              </div>
              <p className="font-display text-lg font-extrabold text-ink tabular-nums">
                {displayedSlots ? (maghribToday ? `${maghribToday.mulai}–${maghribToday.selesai} WIB` : "Tidak dijadwalkan") : "Memuat jadwal…"}
              </p>
              <p className="text-[11.5px] font-semibold text-muted-foreground">
                {sesi?.maghrib?.hadir ?? stats.presensiMaghrib} ustadz hadir hari ini
              </p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo-100 text-indigo-700">
              <Moon className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Data Presensi Ustadz */}
      <Card className="gap-0 overflow-hidden border-line bg-card pb-0 shadow-2xs">
        <CardHeader className="border-b border-line bg-slate-50/50 pb-4">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="size-4.5 shrink-0 text-emerald-700" />
            <div>
              <CardTitle>
                {isSupervisor
                  ? "Data Presensi Ustadz & Ustadzah"
                  : "Data Presensi Kehadiran Anda"}
              </CardTitle>
              <CardDescription>
                {isSupervisor
                  ? "Kehadiran harian dan rekap pengawas sesuai filter."
                  : "Kehadiran harian dan rekap presensi Anda sesuai filter."}
              </CardDescription>
            </div>
          </div>
          <CardAction>
            <LinkMore href="/absensi">Kelola Presensi</LinkMore>
          </CardAction>
        </CardHeader>

        <CardContent className="p-0">
          <Tabs
            value={activePresensiTab}
            onValueChange={setSelectedPresensiTab}
            className="gap-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4.5 py-2.5">
              <TabsList>
                <TabsTrigger value="hari-ini">
                  {focusedDayLabel} ({presensiHariIni.length})
                </TabsTrigger>
                <TabsTrigger value="terbaru">
                  Riwayat Periode ({pagination?.presensi.total ?? presensiTerbaru.length})
                </TabsTrigger>
                <TabsTrigger value="rekap">
                  Rekap {bulanIniLabel} ({rekapPresensiBulanIni.length})
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="hari-ini" className="mt-0">
              <PresensiRowsTable
                rows={presensiHariIni}
                showDate={false}
                emptyMessage={`Belum ada presensi untuk ${focusedDayLabel.toLowerCase()}.`}
              />
            </TabsContent>

            <TabsContent value="terbaru" className="mt-0">
              <PresensiRowsTable
                rows={presensiTerbaru}
                showDate={true}
                emptyMessage="Belum ada data presensi yang tercatat untuk periode ini."
              />
              {renderPagination("presensi")}
            </TabsContent>

            <TabsContent value="rekap" className="mt-0">
              {rekapPresensiBulanIni.length === 0 ? (
                <div className="py-10 text-center text-sm font-medium text-muted-foreground">
                  Belum ada data rekap presensi untuk {bulanIniLabel}.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ustadz / Halqah</TableHead>
                      <TableHead className="text-center">Subuh</TableHead>
                      <TableHead className="text-center">Maghrib</TableHead>
                      <TableHead className="text-center">Izin / Sakit</TableHead>
                      <TableHead className="text-center">Total Hadir</TableHead>
                      <TableHead>Absen Terakhir</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rekapPresensiBulanIni.map((item) => (
                      <TableRow key={item.username}>
                        <TableCell>
                          <UserCell
                            initials={initialsOf(item.nama)}
                            name={item.nama}
                            sub={item.halqah}
                          />
                        </TableCell>
                        <TableCell className="text-center tabular-nums font-semibold text-ink">
                          {item.subuhHadir}x
                        </TableCell>
                        <TableCell className="text-center tabular-nums font-semibold text-ink">
                          {item.maghribHadir}x
                        </TableCell>
                        <TableCell className="text-center tabular-nums text-muted-foreground">
                          {item.izin} / {item.sakit}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={item.totalHadir > 0 ? "success" : "neutral"}>
                            {item.totalHadir}x Hadir
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[12.5px] text-muted-foreground">
                          {item.terakhirAbsen ? (
                            <span className="font-medium text-ink">
                              {tanggalIndo(item.terakhirAbsen)}
                              {item.terakhirJam ? ` · ${item.terakhirJam}` : ""}
                              {item.terakhirSesi ? ` (${item.terakhirSesi})` : ""}
                            </span>
                          ) : (
                            <span>Belum ada</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Progres per Halqah */}
      {capaianHalqah.length > 0 && (
        <Card className="border-line bg-card shadow-2xs">
          <CardHeader className="border-b border-line pb-4">
            <div className="flex items-center gap-2">
              <Layers className="size-4.5 text-emerald-700 shrink-0" />
              <div>
                <CardTitle>Capaian &amp; Sebaran Santri per Halqah</CardTitle>
                <CardDescription>
                  Rekap status target santri dan jumlah anggota tiap halqah
                </CardDescription>
              </div>
            </div>
            <CardAction>
              <LinkMore href="/data-santri">Data Santri</LinkMore>
            </CardAction>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {capaianHalqah.map((item) => {
                const dist = distMap.get(item.name);
                const totalSantri = item.totalSantri ?? dist?.total ?? 0;
                const totalEvaluasi = item.totalEvaluasi ?? 0;
                const tuntas = item.tuntas ?? 0;
                const sedang = item.sedang ?? 0;
                const recovery = item.recovery ?? 0;
                return (
                  <div
                    key={item.name}
                    className="rounded-xl border border-line bg-slate-50/50 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-ink truncate">
                        {item.name}
                      </span>
                      <Badge variant={totalEvaluasi > 0 ? "success" : "neutral"}>
                        {item.value == null ? "Belum dievaluasi" : `${item.value}% tuntas dari santri aktif`}
                      </Badge>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, item.value ?? 0))}%` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11.5px] text-muted-foreground">
                      <span className="font-medium text-ink">
                        {totalSantri} santri{dist ? ` (${dist.percent}%)` : ""}
                      </span>
                      <span className="tabular-nums">
                        {totalEvaluasi > 0
                          ? `${tuntas} Tuntas · ${sedang} Sedang · ${recovery} Recovery${item.perluVerifikasi ? ` · ${item.perluVerifikasi} perlu verifikasi` : ""}`
                          : "Belum ada evaluasi"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Data Input Ustadz: Evaluasi, Tasmi', dan Aktivitas Halqah */}
      <Card className="border-line bg-card shadow-2xs">
        <CardHeader className="border-b border-line pb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4.5 text-emerald-700 shrink-0" />
            <div>
              <CardTitle>Data Input Ustadz (Evaluasi &amp; Ujian Tasmi&apos;)</CardTitle>
              <CardDescription>
                Terhubung langsung dengan evaluasi harian dan penilaian tasmi&apos; yang diinput ustadz
              </CardDescription>
            </div>
          </div>
          <CardAction>
            <div className="flex items-center gap-3">
              <LinkMore href="/evaluasi">Evaluasi</LinkMore>
              <LinkMore href="/tasmi">Tasmi&apos;</LinkMore>
            </div>
          </CardAction>
        </CardHeader>
        <CardContent className="p-0">
          <Tabs
            value={activeInputTab}
            onValueChange={setSelectedInputTab}
            className="gap-0"
          >
            <div className="border-b border-line px-6 py-3">
              <TabsList>
                <TabsTrigger value="evaluasi">
                  Evaluasi ({pagination?.evaluasi.total ?? evaluasiTerbaru.length})
                </TabsTrigger>
                <TabsTrigger value="tasmi">
                  Ujian Tasmi&apos; ({pagination?.tasmi.total ?? tasmiTerbaru.length})
                </TabsTrigger>
                <TabsTrigger value="ustadz">
                  {isSupervisor ? "Aktivitas Halqah & Ustadz" : "Ringkasan Halqah"} ({rekapUstadz.length})
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="evaluasi" className="mt-0">
              {evaluasiTerbaru.length === 0 ? (
                <div className="py-10 text-center text-sm font-medium text-muted-foreground">
                  Belum ada data evaluasi hafalan yang diinput ustadz.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Santri / Halqah</TableHead>
                      <TableHead>Tanggal &amp; Sesi</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Kendala &amp; Catatan</TableHead>
                      <TableHead>Diinput Oleh</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {evaluasiTerbaru.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>
                          <div className="font-bold text-ink">{row.namaSantri}</div>
                          <div className="text-[11.5px] text-muted-foreground">
                            {row.halqah} · Tingkat {row.tingkatan}
                          </div>
                        </TableCell>
                        <TableCell className="text-[12.5px] tabular-nums">
                          <span className="font-medium text-ink">
                            {tanggalIndo(row.tanggal)}
                          </span>{" "}
                          <Badge variant="outline" className="ml-1">
                            {row.sesi}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.statusCapaian === "Perlu Verifikasi" ? "neutral" : capaianVariant[row.statusCapaian] ?? "neutral"}>
                            {row.statusCapaian}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-xs text-[12.5px] text-slate-600">
                          {row.penyebab || row.catatan ? (
                            <div className="space-y-0.5">
                              {row.penyebab && (
                                <div className="font-medium text-ink">{row.penyebab}</div>
                              )}
                              {row.catatan && (
                                <div className="text-xs text-muted-foreground">{row.catatan}</div>
                              )}
                            </div>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className="text-[12.5px] font-medium text-slate-700">
                          {row.createdBy || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              {renderPagination("evaluasi")}
            </TabsContent>

            <TabsContent value="tasmi" className="mt-0">
              {tasmiTerbaru.length === 0 ? (
                <div className="py-10 text-center text-sm font-medium text-muted-foreground">
                  Belum ada data ujian tasmi&apos; yang diinput ustadz.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Santri / Halqah</TableHead>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Jenis Ujian</TableHead>
                      <TableHead className="text-center">Nilai</TableHead>
                      <TableHead>Predikat</TableHead>
                      <TableHead>Kelulusan</TableHead>
                      <TableHead>Penguji</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tasmiTerbaru.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>
                          <div className="font-bold text-ink">{row.namaSantri}</div>
                          <div className="text-[11.5px] text-muted-foreground">
                            {row.halqah} · Tingkat {row.tingkatan}
                          </div>
                        </TableCell>
                        <TableCell className="text-[12.5px] tabular-nums font-medium text-ink">
                          {tanggalIndo(row.tanggal)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{row.jenisTasmi}</Badge>
                        </TableCell>
                        <TableCell className="text-center tabular-nums font-bold text-ink">
                          {row.nilai}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              row.predikat === "Mumtaz"
                                ? "success"
                                : row.predikat === "Jayyid Jiddan"
                                  ? "info"
                                  : row.predikat === "Jayyid"
                                    ? "warning"
                                    : "danger"
                            }
                          >
                            {row.predikat}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.statusKelulusan === "Lulus" ? "success" : row.statusKelulusan === "Tidak Lulus" ? "danger" : "neutral"}>
                            {row.statusKelulusan}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[12.5px] font-medium text-slate-700">
                          {row.penguji || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              {renderPagination("tasmi")}
            </TabsContent>

            <TabsContent value="ustadz" className="mt-0">
              {rekapUstadz.length === 0 ? (
                <div className="py-10 text-center text-sm font-medium text-muted-foreground">
                  Belum ada data aktivitas ustadz / halqah.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ustadz / Halqah</TableHead>
                      <TableHead className="text-center">Santri</TableHead>
                      <TableHead className="text-center">Tuntas / Perhatian</TableHead>
                      <TableHead className="text-center">Evaluasi Halqah</TableHead>
                      <TableHead className="text-center">Tasmi&apos; Halqah</TableHead>
                      <TableHead className="text-center">Input Evaluasi Pribadi</TableHead>
                      <TableHead className="text-center">Tasmi&apos; sebagai Penguji</TableHead>
                      <TableHead className="text-center">Presensi</TableHead>
                      <TableHead>Aktivitas Pribadi Terakhir</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rekapUstadz.map((item) => (
                      <TableRow key={item.username}>
                        <TableCell>
                          <UserCell
                            initials={initialsOf(item.nama)}
                            name={item.nama}
                            sub={item.halqah}
                          />
                        </TableCell>
                        <TableCell className="text-center tabular-nums font-semibold text-ink">
                          {item.totalSantri}
                        </TableCell>
                        <TableCell className="text-center tabular-nums text-[12.5px]">
                          <span className="font-semibold text-emerald-700">
                            {item.tuntasCount}
                          </span>
                          {" / "}
                          <span className="font-semibold text-amber-700">
                            {item.perluPerhatianCount}
                          </span>
                        </TableCell>
                        <TableCell className="text-center tabular-nums font-semibold text-ink">
                          {item.halqahEvaluasiCount ?? "—"}
                        </TableCell>
                        <TableCell className="text-center tabular-nums font-semibold text-ink">
                          {item.halqahTasmiCount ?? "—"}
                        </TableCell>
                        <TableCell className="text-center tabular-nums font-semibold text-ink">
                          {item.personalAttributionAvailable ? item.evaluasiCount : "—"}
                        </TableCell>
                        <TableCell className="text-center tabular-nums font-semibold text-ink">
                          {item.personalAttributionAvailable ? item.tasmiCount : "—"}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={item.presensiBulanIni > 0 ? "success" : "neutral"}>
                            {item.presensiBulanIni}x Hadir
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[12.5px] text-muted-foreground">
                          {item.terakhirInput ? (
                            <span className="font-medium text-ink">
                              {tanggalIndo(item.terakhirInput)}
                            </span>
                          ) : (
                            <span>{item.personalAttributionAvailable ? "Belum ada" : "Tidak dapat diatribusikan"}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              <p className="border-t border-line px-4 py-3 text-xs text-muted-foreground">Total halqah bukan total pribadi. Catatan lama dengan nama yang tidak cocok atau tidak unik tidak diklaim sebagai input pribadi.</p>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Bottom Table: Santri Perlu Perhatian Khusus */}
      <Card className="overflow-hidden border-line bg-card shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-slate-50/50 p-4.5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4.5 text-rose-600 shrink-0" />
            <div>
              <h2 className="text-[14.5px] font-bold text-ink">
                Santri Perlu Perhatian Khusus (Sedang / Recovery)
              </h2>
              <p className="text-xs text-muted-foreground">
                Daftar santri yang belum tuntas target kurikulum ({pagination?.perhatian.total ?? santriPerluPerhatian.length} santri)
              </p>
            </div>
          </div>
          <LinkMore href="/evaluasi">Kelola Evaluasi</LinkMore>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <TableHead className="py-3">Nama Santri</TableHead>
              <TableHead className="py-3">Halqah</TableHead>
              <TableHead className="py-3">Status</TableHead>
              <TableHead className="py-3">Penyebab Kendala</TableHead>
              <TableHead className="py-3">Catatan Pembimbing</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {santriPerluPerhatian.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-12 text-center text-sm font-semibold text-slate-500">
                  <span className="flex items-center justify-center gap-2">
                    <Sparkles className="size-4 text-emerald-500" />
                    Tidak ada catatan Sedang atau Recovery pada periode ini.
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              santriPerluPerhatian.map((santri) => (
                <TableRow key={santri.nis} className="text-[13px] hover:bg-slate-50/60">
                  <TableCell className="font-bold text-ink">
                    {santri.nama}
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      NIS: {santri.nis} · Tingkat {santri.tingkat}
                    </span>
                  </TableCell>
                  <TableCell className="font-semibold text-slate-700">{santri.halqah}</TableCell>
                  <TableCell>
                    <Badge variant={santri.status === "Perlu Verifikasi" ? "neutral" : capaianVariant[santri.status] ?? "neutral"}>
                      {santri.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-slate-600 max-w-xs">{santri.kendala || "-"}</TableCell>
                  <TableCell className="text-slate-600 max-w-xs">{santri.catatan || "-"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {renderPagination("perhatian")}
      </Card>

      <Card className="overflow-hidden border-line bg-card shadow-2xs">
        <CardHeader className="border-b border-line">
          <CardTitle>Santri Belum Dievaluasi ({stats.belumEvaluasi ?? 0})</CardTitle>
          <CardDescription>Santri aktif tanpa catatan evaluasi pada periode yang dipilih.</CardDescription>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow><TableHead>Nama / NIS</TableHead><TableHead>Halqah</TableHead><TableHead>Tingkat</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {santriBelumEvaluasi.length ? santriBelumEvaluasi.map((student) => (
              <TableRow key={student.nis}>
                <TableCell>{student.nama} · {student.nis}</TableCell>
                <TableCell>{student.halqah || "—"}</TableCell>
                <TableCell>{student.tingkat}</TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">Tidak ada santri yang belum dievaluasi pada periode ini.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        {renderPagination("belumEvaluasi")}
      </Card>
    </div>
    );
}
