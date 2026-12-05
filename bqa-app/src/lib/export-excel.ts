import type { AttendanceExportRow } from "./api";

export type ExcelValue = string | number | boolean | Date | null | undefined;

export function attendanceExcelRow(row: AttendanceExportRow): Record<string, ExcelValue> {
  return {
    Tanggal: row.tanggal,
    "Jam (WIB)": row.jam,
    Nama: row.nama,
    Halqah: row.halqah ?? "",
    Sesi: row.sesi,
    Status: row.status,
    "Jarak (m)": row.jarakMeter,
    Validasi: row.lokasiValidasi ? "Valid" : "—",
    Keterangan: row.keterangan ?? "",
    "Override Admin": row.isAdminOverride ? "Ya" : "",
  };
}

export async function buildExcel(title: string, rows: ReadonlyArray<Record<string, ExcelValue>>) {
  const { Workbook } = await import("exceljs");
  const book = new Workbook();
  book.title = title;
  const sheetName = title.slice(0, 31).replace(/[\\/*?:\[\]]/g, "-").replace(/^'+|'+$/g, "") || "Laporan";
  const sheet = book.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const headers = Object.keys(rows[0] ?? {});
  sheet.columns = headers.map((header) => ({
    header,
    width: Math.max(13, Math.min(48, Math.max(header.length, ...rows.slice(0, 150).map(row => String(row[header] ?? "").length)) + 3)),
  }));
  for (const row of rows) sheet.addRow(headers.map(header => row[header] ?? ""));
  if (headers.length) {
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: headers.length } };
    const header = sheet.getRow(1);
    header.height = 22;
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF14523F" } };
  }
  return book.xlsx.writeBuffer();
}

export async function downloadExcel(title: string, filename: string, rows: ReadonlyArray<Record<string, ExcelValue>>) {
  const bytes = await buildExcel(title, rows);
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes as ArrayBuffer)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename}.xlsx`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
