"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/providers/auth-provider";
import { HALQAH_OPTIONS } from "@/lib/halqah-options";
import {
  api,
  errorMessage,
  type AttendanceFilters,
  type Evaluasi,
  type Santri,
  type Tasmi,
} from "@/lib/api";

import { attendanceExcelRow, downloadExcel, type ExcelValue } from "@/lib/export-excel";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";

type Kind = "santri" | "tasmi" | "evaluasi" | "presensi";
type Filters = {
  santri: NonNullable<Parameters<typeof api.santri.list>[0]>;
  tasmi: NonNullable<Parameters<typeof api.tasmi.list>[0]>;
  evaluasi: NonNullable<Parameters<typeof api.evaluasi.list>[0]>;
  presensi: AttendanceFilters;
};
const RECENT_LIMIT = 200;

function ReportFilter({
  label, options, value, onChange,
}: {
  label: string;
  options: string[];
  value?: string | number;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <FilterSelect label={label} options={options} className="w-full"
      value={value == null ? options[0] : String(value)}
      onValueChange={(selected) => onChange(selected === options[0] ? undefined : selected)} />
  );
}

function showPrintTable(win: Window, title: string, rows: Array<Record<string, ExcelValue>>) {
  const { document } = win;
  document.title = title;
  document.documentElement.lang = "id";

  const style = document.createElement("style");
  style.textContent = [
    "body{font-family:system-ui,sans-serif;padding:24px}",
    "h1{font-size:18px;margin-bottom:4px}",
    "p{color:#666;font-size:12px;margin-top:0}",
    "table{border-collapse:collapse;width:100%;font-size:11px}",
    "th,td{border:1px solid #ccc;padding:5px 8px;text-align:left}",
    "th{background:#f0f4f2}",
  ].join("");
  document.head.append(style);
  const heading = document.createElement("h1");
  heading.textContent = title;
  const note = document.createElement("p");
  note.textContent = "Pesantren Baitul Qur'an Al-Ikhwan · Dicetak " + new Date().toLocaleString("id-ID");
  const table = document.createElement("table");
  const headings = table.createTHead().insertRow();
  const headers = Object.keys(rows[0]!);
  for (const header of headers) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = header;
    headings.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const header of headers) tr.insertCell().textContent = String(row[header] ?? "");
  }
  document.body.replaceChildren(heading, note, table);
  win.print();
}

async function fetchData(
  kind: Kind, filters: Filters
): Promise<Array<Record<string, ExcelValue>>> {
  switch (kind) {
    case "santri": {
      const res = await api.santri.list(filters.santri);
      return res.data.map((s: Santri) => ({
        NIS: s.nis,
        Nama: s.nama,
        Halqah: s.halqah,
        Tingkatan: s.tingkatan,
        Jalur: s.jalur,
        "Jenis Kelamin": s.jenisKelamin,
        Status: s.statusAktif ? "Aktif" : "Tidak Aktif",
      }));
    }
    case "tasmi": {
      const res = await api.tasmi.list({ ...filters.tasmi, limit: RECENT_LIMIT });
      return res.data.map((t: Tasmi) => ({
        Tanggal: t.tanggal,
        Santri: t.namaSantri,
        Halqah: t.halqah,
        Tingkatan: t.tingkatan,
        Jenis: t.jenisTasmi,
        Nilai: t.nilai,
        Predikat: t.predikat,
        Kelulusan: t.statusKelulusan,
        Penguji: t.penguji ?? "",
      }));
    }
    case "evaluasi": {
      const res = await api.evaluasi.list({ ...filters.evaluasi, limit: RECENT_LIMIT });
      return res.data.map((e: Evaluasi) => ({
        Tanggal: e.tanggal,
        Sesi: e.sesi,
        Santri: e.namaSantri,
        Tingkatan: e.tingkatan,
        Halqah: e.halqah,
        Status: e.statusCapaian,
        Penyebab: e.penyebab ?? "",
        Target: e.targetJuz ?? "",
        "Input Oleh": e.createdBy,
      }));
    }
    case "presensi": {
      const res = await api.absensi.export(filters.presensi);
      return res.data.map(attendanceExcelRow);
    }
  }
}

export function ReportActions({ title, kind }: { title: string; kind: Kind }) {
  const { isAdmin, isKepsek } = useAuth();
  const [filters, setFilters] = useState<Filters>({ santri: {}, tasmi: {}, evaluasi: {}, presensi: {} });
  const [busy, setBusy] = useState<"excel" | "print" | null>(null);
  const { dari, sampai, sesi, status } = filters.presensi;
  const invalid = kind === "presensi" && !!dari && !!sampai && dari > sampai;

  function update<K extends Kind, F extends keyof Filters[K]>(report: K, field: F, value: Filters[K][F]) {
    setFilters((current) => ({ ...current, [report]: { ...current[report], [field]: value } }));
  }

  const exportData = async () => {
    if (busy || invalid) return;
    setBusy("excel");
    try {
      const rows = await fetchData(kind, filters);
      if (rows.length === 0) {
        toast.warning("Tidak ada data untuk diekspor");
        return;
      }
      const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(new Date());
      await downloadExcel(title, `laporan-${kind}-${day}`, rows);
      toast.success(`Laporan "${title}" berhasil diekspor (${rows.length} baris)`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const cetakPdf = () => {
    if (busy || invalid) return;
    // Safari iOS requires window.open to be synchronous with the user interaction.
    // So we open it BEFORE the async fetchData.
    let win: Window | null = null;
    try {
      win = window.open("", "_blank");
      if (!win) {
        toast.error("Popup diblokir — izinkan popup pada browser Anda untuk mencetak");
        return;
      }
      // We retain the one-way handle needed for Safari's synchronous popup,
      // but the print preview must not have access back to the dashboard.
      win.opener = null;
      setBusy("print");
      const pending = win.document.createElement("p");
      pending.textContent = "Menyiapkan data cetak...";
      win.document.body.replaceChildren(pending);

      // Do the async fetch inside an IIFE so the outer function remains sync
      (async () => {
        try {
          toast.info(`Membuka pratinjau cetak "${title}"…`);
          const rows = await fetchData(kind, filters);
          
          if (rows.length === 0) {
            toast.warning("Tidak ada data untuk dicetak");
            if (win) win.close();
            return;
          }
          if (win && !win.closed) showPrintTable(win, title, rows);
        } catch (err) {
          if (win) win.close();
          toast.error(errorMessage(err));
        } finally {
          setBusy(null);
        }
      })();
    } catch (err) {
      if (win) win.close();
      setBusy(null);
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <div className="grid gap-3">
        {kind !== "presensi" && (isAdmin || isKepsek) && (
          <ReportFilter label="Halqah laporan" options={["Semua Halqah", ...HALQAH_OPTIONS.slice(1)]}
            value={filters[kind].halqah} onChange={(value) => update(kind, "halqah", value)} />
        )}
        {kind === "santri" && <>
          <ReportFilter label="Tingkatan laporan santri" options={["Semua Tingkatan", "1", "2", "3", "4", "5", "6"]}
            value={filters.santri.tingkatan} onChange={(value) => update("santri", "tingkatan", value ? Number(value) : undefined)} />
          <ReportFilter label="Status laporan santri" options={["Semua Status", "Aktif", "Tidak Aktif"]}
            value={filters.santri.status} onChange={(value) => update("santri", "status", value as Filters["santri"]["status"])} />
        </>}
        {kind === "tasmi" && <>
          <ReportFilter label="Jenis laporan tasmi" options={["Semua Jenis", "Pekanan", "Per 3 Bulan", "Per 6 Bulan"]}
            value={filters.tasmi.jenis} onChange={(value) => update("tasmi", "jenis", value as Filters["tasmi"]["jenis"])} />
          <ReportFilter label="Kelulusan laporan tasmi" options={["Semua Kelulusan", "Lulus", "Tidak Lulus"]}
            value={filters.tasmi.kelulusan} onChange={(value) => update("tasmi", "kelulusan", value as Filters["tasmi"]["kelulusan"])} />
        </>}
        {kind === "evaluasi" && <>
          <label className="text-sm">Tanggal evaluasi (WIB) <Input type="date" value={filters.evaluasi.tanggal ?? ""}
            onChange={(event) => update("evaluasi", "tanggal", event.target.value || undefined)} /></label>
          <ReportFilter label="Status laporan evaluasi" options={["Semua Status", "Tuntas", "Sedang", "Recovery"]}
            value={filters.evaluasi.status} onChange={(value) => update("evaluasi", "status", value)} />
        </>}
        {(kind === "tasmi" || kind === "evaluasi") && (
          <p className="text-xs text-muted-foreground">Ekspor dan cetak memuat hingga {RECENT_LIMIT} catatan terbaru sesuai filter.</p>
        )}
        {kind === "presensi" && <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Tanggal awal <Input type="date" value={dari ?? ""}
              onChange={(event) => update("presensi", "dari", event.target.value || undefined)} /></label>
            <label className="text-sm">Tanggal akhir <Input type="date" value={sampai ?? ""}
              onChange={(event) => update("presensi", "sampai", event.target.value || undefined)} /></label>
          </div>
          <ReportFilter label="Sesi laporan presensi" options={["Semua Sesi", "Subuh", "Maghrib"]}
            value={sesi} onChange={(value) => update("presensi", "sesi", value as Filters["presensi"]["sesi"])} />
          <ReportFilter label="Status laporan presensi" options={["Semua Status", "Hadir", "Izin", "Sakit"]}
            value={status} onChange={(value) => update("presensi", "status", value as Filters["presensi"]["status"])} />
          {invalid && <p role="alert" className="text-sm text-destructive">Tanggal awal tidak boleh setelah tanggal akhir.</p>}
        </>}
      </div>
      <div className="mt-4 flex gap-2.5">
        <Button type="button" variant="outline" className="flex-1" onClick={() => void exportData()} disabled={busy !== null || invalid}>
          {busy === "excel" ? "Menyiapkan Excel…" : "Ekspor Excel"}
        </Button>
        <Button type="button" className="flex-1" onClick={cetakPdf} disabled={busy !== null || invalid}>
          <Printer className="size-4" strokeWidth={2} />
          Cetak PDF
        </Button>
      </div>
    </>
  );
}
