import { useId } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardTrendWeek } from "@/lib/api";
import { trendChartModel } from "@/lib/tahfidz-chart";

const dayFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (date: string) => dayFormat.format(new Date(date + "T00:00:00Z"));
const weekLabel = (w: DashboardTrendWeek) => `${dayLabel(w.start)}–${dayLabel(w.end)}`;
const count = new Intl.NumberFormat("id-ID");
const signed = new Intl.NumberFormat("id-ID", { signDisplay: "exceptZero" });
const dayMs = 86400000;
const series = [
  { label: "Santri dievaluasi", key: "evaluated", color: "#0284c7", tone: "text-sky-700 dark:text-sky-400", solid: true },
  { label: "Santri ikut Tasmi’", key: "tested", color: "#ea580c", tone: "text-orange-700 dark:text-orange-400", solid: false },
] as const;

function completeRuns(weeks: DashboardTrendWeek[]) {
  const runs: number[][] = [];
  weeks.forEach((week, index) => {
    if (week.partial) return;
    const previous = runs.at(-1)?.at(-1);
    if (previous !== undefined && Date.parse(week.start) - Date.parse(weeks[previous].start) === 7 * dayMs) {
      runs.at(-1)!.push(index);
    } else {
      runs.push([index]);
    }
  });
  return runs.filter(run => run.length > 1);
}

export function TrenPekananChart({ weeks = [] }: { weeks?: DashboardTrendWeek[] }) {
  const gradient = useId();
  const model = trendChartModel(weeks);
  const hasActivity = weeks.some(week => week.evaluated || week.tested);
  const partial = weeks.find(w => w.partial);
  const runs = completeRuns(weeks);
  const x = (i: number) => weeks.length === 1 ? 222 : 56 + i * (328 / Math.max(1, weeks.length - 1));
  const baseline = 143;
  const y = (value: number) => baseline - (value / model.limit) * 120;
  return <Card aria-label="Tren Tahfidz 4 Pekan" className="h-full min-w-0 gap-4 rounded-2xl shadow-sm">
    <CardHeader className="pb-0">
      <CardTitle>Tren Tahfidz 4 Pekan</CardTitle>
      <CardDescription>Santri aktif yang tercatat mengikuti Evaluasi dan Tasmi’ per pekan (Senin–Ahad, WIB).</CardDescription>
    </CardHeader>
    <CardContent className="space-y-3.5">
      {!weeks.length ? <p className="text-sm text-muted-foreground">Data tren belum tersedia. Coba muat ulang dashboard.</p>
      : !hasActivity ? <p className="text-sm text-muted-foreground">Belum ada catatan Evaluasi atau Tasmi’ dalam empat pekan ini.</p>
      : <>
        <figure className="space-y-1">
          <figcaption className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <span className="text-xs font-semibold text-muted-foreground">Jumlah santri</span>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground">
              {series.map(s => <span key={s.key} className="inline-flex items-center gap-1.5">
                <svg aria-hidden="true" width="23" height="12" viewBox="0 0 23 12" className={s.tone}>
                  <line x1="0" y1="6" x2="23" y2="6" stroke="currentColor" strokeWidth="2" strokeDasharray={s.solid ? undefined : "4 3"} />
                  {s.solid ? <circle cx="11.5" cy="6" r="2.6" fill="currentColor" /> : <rect x="9" y="3.5" width="5" height="5" fill="currentColor" />}
                </svg>{s.label}
              </span>)}
            </div>
          </figcaption>
          <svg aria-hidden="true" data-chart-style="weekly-area-line" viewBox="0 0 420 171" className="mx-auto block h-auto max-h-[245px] w-full">
            <defs>
              {series.map(s => <linearGradient key={s.key} id={`${gradient}-${s.key}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.23" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0.025" />
              </linearGradient>)}
            </defs>
            {partial && <rect x={x(weeks.indexOf(partial)) - 21} y="17" width="42" height="126" rx="5" className="fill-slate-100/70 dark:fill-slate-800/40" />}
            {model.ticks.map(tick => <g key={tick}>
              <line x1="43" x2="410" y1={y(tick)} y2={y(tick)} className={tick === 0 ? "stroke-slate-300 dark:stroke-slate-600" : "stroke-slate-200 dark:stroke-slate-700"} />
              <text x="35" y={y(tick) + 4} textAnchor="end" className="fill-slate-600 text-[13px] dark:fill-slate-300">{count.format(tick)}</text>
            </g>)}
            {series.map(s => runs.map(run => {
              const coords = run.map(i => `${x(i)} ${y(weeks[i][s.key])}`);
              return <path key={`${s.key}-${run[0]}`} d={`M ${x(run[0])} ${baseline} L ${coords.join(" L ")} L ${x(run[run.length - 1])} ${baseline} Z`}
                fill={`url(#${gradient}-${s.key})`} />;
            }))}
            {series.map(s => <g key={s.key} className={s.tone}>
              {runs.map(run => <polyline key={run[0]} points={run.map(i => `${x(i)},${y(weeks[i][s.key])}`).join(" ")}
                fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                strokeDasharray={s.solid ? undefined : "6 4"} vectorEffect="non-scaling-stroke" />)}
              {weeks.map((week, i) => s.solid
                ? <circle key={week.start} cx={x(i)} cy={y(week[s.key])} r="4" fill={week.partial ? "var(--card)" : "currentColor"} stroke="currentColor" strokeWidth="1.6" data-partial={week.partial || undefined} />
                : <rect key={week.start} x={x(i) - 3} y={y(week[s.key]) - 3} width="6" height="6" rx="1" fill={week.partial ? "var(--card)" : "currentColor"} stroke="currentColor" strokeWidth="1.6" data-partial={week.partial || undefined} />)}
            </g>)}
            {weeks.map((week, i) => <g key={week.start}>
              <text x={x(i)} y="162" textAnchor="middle" className="fill-slate-600 text-[14px] dark:fill-slate-300">{dayLabel(week.start)}{week.partial ? "*" : ""}</text>
              <rect x={x(i) - 20} y="16" width="40" height="128" fill="transparent">
                <title>{`${weekLabel(week)}${week.partial ? " (belum lengkap)" : ""} · Evaluasi: ${count.format(week.evaluated)} · Tasmi’: ${count.format(week.tested)} santri`}</title>
              </rect>
            </g>)}
          </svg>
          {partial && <p className="mt-1 text-xs text-muted-foreground">* Pekan belum lengkap (sampai {dayLabel(partial.cutoff)}). Titik ini tidak disambung ke garis tren.</p>}
        </figure>
        {model.lastComplete && <div className="rounded-xl border border-sky-100 bg-sky-50/80 px-3 py-2.5 text-xs text-slate-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-slate-200">
          <strong className="text-sky-900 dark:text-sky-200">Pekan lengkap terakhir ({weekLabel(model.lastComplete)})</strong>
          <p className="mt-1">{count.format(model.lastComplete.evaluated)} santri dievaluasi · {count.format(model.lastComplete.tested)} santri ikut Tasmi’</p>
          {model.changes && <p className="mt-1 text-muted-foreground">Dibanding pekan sebelumnya: Evaluasi {signed.format(model.changes.evaluated)}, Tasmi’ {signed.format(model.changes.tested)} santri.</p>}
        </div>}
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold text-sky-800 underline underline-offset-4 dark:text-sky-200">Lihat angka per pekan</summary>
          <table className="mt-2 w-full text-left">
            <caption className="sr-only">Jumlah santri menurut kegiatan dan pekan</caption>
            <thead><tr><th scope="col" className="pb-1">Pekan</th><th scope="col" className="px-1 text-right">Evaluasi</th><th scope="col" className="text-right">Tasmi’</th></tr></thead>
            <tbody>{weeks.map(w => <tr key={w.start} className="border-t border-line">
              <th scope="row" className="py-2 font-normal">{weekLabel(w)}{w.partial && " (belum lengkap)"}</th>
              <td className="px-1 text-right tabular-nums">{count.format(w.evaluated)}</td><td className="text-right tabular-nums">{count.format(w.tested)}</td>
            </tr>)}</tbody>
          </table>
        </details>
      </>}
      <p className="text-xs text-muted-foreground">Satu santri dihitung sekali per kegiatan per pekan. Angka 0 berarti belum ada catatan, bukan mutu hafalan.</p>
    </CardContent>
  </Card>;
}
