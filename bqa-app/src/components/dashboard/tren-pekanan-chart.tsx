import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardTrendWeek } from "@/lib/api";

const dayFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (day: string) => dayFormat.format(new Date(day + "T00:00:00Z"));
const count = new Intl.NumberFormat("id-ID");
export function TrenPekananChart({ weeks }: { weeks?: DashboardTrendWeek[] }) {
  if (!weeks?.length) return (
    <Card><CardHeader><CardTitle>Tren Tahfidz 4 Pekan</CardTitle>
      <CardDescription>Data tren belum tersedia. Coba muat ulang dashboard.</CardDescription>
    </CardHeader></Card>
  );
  const max = Math.max(1, ...weeks.flatMap(week => [week.evaluated, week.tested]));
  const last = weeks[weeks.length - 1];
  const hasActivity = weeks.some(week => week.evaluated || week.tested);
  return <Card aria-label="Tren Tahfidz 4 Pekan">
    <CardHeader className="border-b border-line pb-4">
      <CardTitle>Tren Tahfidz 4 Pekan</CardTitle>
      <CardDescription>Senin–Ahad, WIB. Menampilkan empat pekan sampai batas periode yang dipilih.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      {hasActivity ? <div className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-800 dark:bg-slate-800 dark:text-slate-100">
        <strong>{last.partial ? "Pekan terakhir (belum penuh)" : "Pekan terakhir"}:</strong> {count.format(last.evaluated)} santri dievaluasi, {count.format(last.tested)} mengikuti Tasmi’.
      </div> : <p className="text-sm text-muted-foreground">Belum ada catatan Evaluasi atau Tasmi’ pada empat pekan ini.</p>}
      {hasActivity && <>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <li className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-emerald-600" />Dievaluasi</li>
          <li className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-sky-700" />Mengikuti Tasmi’</li>
        </ul>
        <ol className="divide-y divide-line">
          {weeks.map(week => <li key={week.start} className="grid items-center gap-2 py-3 sm:grid-cols-[10rem_1fr]">
            <div>
              <p className="text-sm font-semibold tabular-nums">{dayLabel(week.start)}–{dayLabel(week.end)}</p>
              {week.partial && <p className="text-xs text-muted-foreground">Data sampai {dayLabel(week.cutoff)}</p>}
            </div>
            <div className="grid gap-1.5">
              {([{label:"Dievaluasi", value:week.evaluated, color:"bg-emerald-600"}, {label:"Mengikuti Tasmi’", value:week.tested, color:"bg-sky-700"}]).map(row =>
                <div key={row.label} className="grid grid-cols-[minmax(0,1fr)_3rem] items-center gap-2">
                  <span className="sr-only">{row.label}:</span>
                  <div aria-hidden="true" className="h-2.5 overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                    <div style={{width: `${row.value / max * 100}%`}} className={`h-full ${row.color}`} />
                  </div>
                  <span className="text-right text-sm font-semibold tabular-nums">{count.format(row.value)}</span>
                </div>
              )}
            </div>
          </li>)}
        </ol>
      </>}
      <p className="text-xs text-muted-foreground">Satu santri aktif dihitung sekali per kegiatan tiap pekan. Tasmi’ mencakup semua jenis ujian. Angka 0 berarti tidak ada catatan, bukan tidak ikut. Bandingkan pekan yang sudah lengkap.</p>
    </CardContent>
  </Card>;
}
