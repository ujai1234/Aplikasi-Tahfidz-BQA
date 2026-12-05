"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  api,
  errorMessage,
  type AttendanceFilters,
  type PresensiStatus,
  type Sesi,
  type Evaluasi,
  type Santri,
  type Tasmi,
} from "@/lib/api";

type Kind = "santri" | "tasmi" | "evaluasi" | "presensi";

import { attendanceExcelRow, downloadExcel, type ExcelValue } from "@/lib/export-excel";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";

function htmlText(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

async function fetchData(
  kind: Kind, filters: AttendanceFilters
): Promise<Array<Record<string, ExcelValue>>> {
  switch (kind) {
    case "santri": {
      const res = await api.santri.list();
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
      const res = await api.tasmi.list({ limit: 200 });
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
      const res = await api.evaluasi.list({ limit: 200 });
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
      const res = await api.absensi.export(filters);
      return res.data.map(attendanceExcelRow);
    }
  }
}

export function ReportActions({ title, kind }: { title: string; kind: Kind }) {
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [sesi, setSesi] = useState("Semua Sesi");
  const [status, setStatus] = useState("Semua Status");
  const [busy, setBusy] = useState(false);
  const invalid = kind === "presensi" && !!dari && !!sampai && dari > sampai;
  const filters: AttendanceFilters = kind === "presensi" ? {
    dari: dari || undefined,
    sampai: sampai || undefined,
    sesi: sesi === "Semua Sesi" ? undefined : sesi as Sesi,
    status: status === "Semua Status" ? undefined : status as PresensiStatus,
  } : {};

  const exportData = async () => {
    if (busy || invalid) return;
    setBusy(true);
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
      setBusy(false);
    }
  };

  const cetakPdf = () => {
    if (invalid) return;
    // Safari iOS requires window.open to be synchronous with the user interaction.
    // So we open it BEFORE the async fetchData.
    let win: Window | null = null;
    try {
      win = window.open("", "_blank");
      if (!win) {
        toast.error("Popup diblokir — izinkan popup pada browser Anda untuk mencetak");
        return;
      }
      win.document.write("<html><body><p style='font-family:sans-serif;'>Menyiapkan data cetak...</p></body></html>");
      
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
          const headers = Object.keys(rows[0]!);
          
          // Overwrite the loading text
          if (win) {
            win.document.open();
            win.document.write(`<html dir="ltr"><head><title>${htmlText(title)}</title>
              <style>
                body{font-family:system-ui,sans-serif;padding:24px}
                h1{font-size:18px;margin-bottom:4px}
                p{color:#666;font-size:12px;margin-top:0}
                table{border-collapse:collapse;width:100%;font-size:11px}
                th,td{border:1px solid #ccc;padding:5px 8px;text-align:left}
                th{background:#f0f4f2}
              </style></head><body>
              <h1>${htmlText(title)}</h1>
              <p>Pesantren Baitul Qur'an Al-Ikhwan · Dicetak ${new Date().toLocaleString("id-ID")}</p>
              <table><thead><tr>${headers
                .map((h) => `<th>${htmlText(h)}</th>`)
                .join("")}</tr></thead><tbody>${rows
              .map(
                (row) =>
                  `<tr>${headers.map((h) => `<td>${htmlText(row[h])}</td>`).join("")}</tr>`
              )
              .join("")}</tbody></table>
              <script>window.onload=()=>window.print()</script>
              </body></html>`);
            win.document.close();
          }
        } catch (err) {
          if (win) win.close();
          toast.error(errorMessage(err));
        }
      })();
    } catch (err) {
      if (win) win.close();
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      {kind === "presensi" && <div className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Tanggal awal <Input type="date" value={dari}
            onChange={event => setDari(event.target.value)} /></label>
          <label className="text-sm">Tanggal akhir <Input type="date" value={sampai}
            onChange={event => setSampai(event.target.value)} /></label>
        </div>
        <FilterSelect label="Sesi laporan presensi" options={["Semua Sesi", "Subuh", "Maghrib"]}
          className="w-full" value={sesi} onValueChange={setSesi} />
        <FilterSelect label="Status laporan presensi" options={["Semua Status", "Hadir", "Izin", "Sakit"]}
          className="w-full" value={status} onValueChange={setStatus} />
        {invalid && <p role="alert" className="text-sm text-destructive">Tanggal awal tidak boleh setelah tanggal akhir.</p>}
      </div>}
      <div className="mt-4 flex gap-2.5">
        <Button type="button" variant="outline" className="flex-1" onClick={() => void exportData()} disabled={busy || invalid}>
          {busy ? "Menyiapkan Excel…" : "Ekspor Excel"}
        </Button>
        <Button type="button" className="flex-1" onClick={cetakPdf} disabled={invalid}>
          <Printer className="size-4" strokeWidth={2} />
          Cetak PDF
        </Button>
      </div>
    </>
  );
}
