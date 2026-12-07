import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardTrendWeek } from "@/lib/api";
import { trendChartModel } from "@/lib/tahfidz-chart";

const dayFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (date: string) => dayFormat.format(new Date(date + "T00:00:00Z"));
const weekLabel = (w: DashboardTrendWeek) => `${dayLabel(w.start)}–${dayLabel(w.end)}`;
const count = new Intl.NumberFormat("id-ID");
const signed = new Intl.NumberFormat("id-ID", {signDisplay:"exceptZero"});
const series = [
  { label: "Dievaluasi", key: "evaluated", stroke: "stroke-emerald-700 dark:stroke-emerald-400", solid:true },
  { label: "Tasmi’ tercatat", key: "tested", stroke: "stroke-sky-700 dark:stroke-sky-400", solid:false },
] as const;

export function TrenPekananChart({ weeks }: { weeks?: DashboardTrendWeek[] }) {
  const model = trendChartModel(weeks ?? []);
  const hasActivity = weeks?.some(week => week.evaluated || week.tested);
  const partial = weeks?.find(w => w.partial);
  const x = (i: number) => 52 + i * (333 / Math.max(1, (weeks?.length ?? 1) - 1));
  const y = (value: number) => 145 - (value / model.limit) * 113;
  return <Card aria-label="Tren Tahfidz 4 Pekan" className="h-full min-w-0 rounded-2xl shadow-sm">
    <CardHeader className="border-b border-line pb-4">
      <CardTitle>Tren Tahfidz 4 Pekan</CardTitle>
      <CardDescription>Jumlah santri aktif per pekan (Senin–Ahad, WIB). Satu santri dihitung sekali per kegiatan.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      {!weeks?.length ? <p className="text-sm text-muted-foreground">Data tren belum tersedia. Coba muat ulang dashboard.</p>
      : !hasActivity ? <p className="text-sm text-muted-foreground">Belum ada catatan Evaluasi atau Tasmi’ dalam empat pekan ini.</p>
      : <>
        {model.lastComplete && <div className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-800 dark:bg-slate-800 dark:text-slate-100">
          <strong>Pekan lengkap terakhir ({weekLabel(model.lastComplete)}):</strong>{" "}
          {count.format(model.lastComplete.evaluated)} santri dievaluasi, {count.format(model.lastComplete.tested)} tercatat Tasmi’.
          {model.changes && <span className="mt-1 block">Dibanding pekan sebelumnya: Evaluasi {signed.format(model.changes.evaluated)}, Tasmi’ {signed.format(model.changes.tested)} santri.</span>}
        </div>}
        <figure className="space-y-2">
          <figcaption className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {series.map(s => <span key={s.key} className="inline-flex items-center gap-2">
              <svg aria-hidden="true" width="28" height="12" viewBox="0 0 28 12" className={s.stroke}>
                <line x1="0" y1="6" x2="28" y2="6" strokeWidth="2" strokeDasharray={s.solid ? undefined : "4 3"} />
                {s.solid ? <circle cx="14" cy="6" r="3" fill="currentColor" /> : <rect x="11" y="3" width="6" height="6" fill="white" />}
              </svg>{s.label}
            </span>)}
          </figcaption>
          <svg aria-hidden="true" viewBox="0 0 420 178" className="mx-auto block h-auto max-h-[245px] w-full overflow-visible">
            <text x="3" y="15" className="fill-slate-700 text-[16px] dark:fill-slate-200">Jumlah santri</text>
            {model.ticks.map(tick => <g key={tick}>
              <line x1="47" x2="401" y1={y(tick)} y2={y(tick)} className={tick === 0 ? "stroke-slate-400" : "stroke-slate-200 dark:stroke-slate-700"} />
              <text x="41" y={y(tick)+4} textAnchor="end" className="fill-slate-700 text-[16px] dark:fill-slate-200">{count.format(tick)}</text>
            </g>)}
            {partial && <rect x={x(weeks.findIndex(w => w.partial))-24} y="24" width="48" height="122" className="fill-slate-100/30 stroke-slate-400 dark:fill-slate-800/40" strokeDasharray="4 3" />}
            {series.map(s => <g key={s.key} className={s.stroke}>
              {weeks.slice(1).map((week,j) => !week.partial && !weeks[j]?.partial &&
                <line key={week.start} x1={x(j)} y1={y(weeks[j][s.key])} x2={x(j+1)} y2={y(week[s.key])}
                  strokeWidth="2.5" strokeDasharray={s.solid ? undefined : "7 5"} vectorEffect="non-scaling-stroke" />)}
              {weeks.map((week,j) => s.solid
                ? <circle key={week.start} cx={x(j)} cy={y(week[s.key])} r="6" className={week.partial ? "fill-card" : "fill-emerald-700 dark:fill-emerald-400"} strokeWidth="2" />
                : <rect key={week.start} x={x(j)-3.5} y={y(week[s.key])-3.5} width="7" height="7" className={week.partial ? "fill-card" : "fill-sky-700 dark:fill-sky-400"} strokeWidth="2" />)}
            </g>)}
            {weeks.map((week,j) => <text key={week.start} x={x(j)} y="168" textAnchor="middle" className="fill-slate-700 text-[16px] dark:fill-slate-200">{dayLabel(week.start)}{week.partial ? "*" : ""}</text>)}
          </svg>
          {partial && <p className="text-xs text-muted-foreground">* Pekan belum lengkap (data sampai {dayLabel(partial.cutoff)}). Titik ini tidak disambung ke garis tren.</p>}
        </figure>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold underline underline-offset-4">Lihat angka per pekan</summary>
          <table className="mt-2 w-full text-left">
            <caption className="sr-only">Jumlah santri menurut kegiatan dan pekan</caption>
            <thead><tr><th scope="col" className="pb-1">Pekan</th><th scope="col" className="px-1 text-right">Dievaluasi</th><th scope="col" className="text-right">Tasmi’</th></tr></thead>
            <tbody>{weeks.map(w => <tr key={w.start} className="border-t border-line">
              <th scope="row" className="py-2 font-normal">{weekLabel(w)}{w.partial && " (belum lengkap)"}</th>
              <td className="px-1 text-right tabular-nums">{count.format(w.evaluated)}</td><td className="text-right tabular-nums">{count.format(w.tested)}</td>
            </tr>)}</tbody>
          </table>
        </details>
      </>}
      <p className="text-xs text-muted-foreground">Tasmi’ mencakup semua jenis ujian. Angka 0 berarti tidak ada catatan. Grafik ini mengukur kegiatan tercatat, bukan mutu hafalan.</p>
    </CardContent>
  </Card>;
}
