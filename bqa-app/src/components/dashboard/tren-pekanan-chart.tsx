"use client";

import { revealChart } from "@/components/dashboard/chart-motion";
import { useEffect, useId, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardTrendWeek } from "@/lib/api";
import { trendChartModel } from "@/lib/tahfidz-chart";

const dayFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (date: string) => dayFormat.format(new Date(date + "T00:00:00Z"));
const weekLabel = (w: DashboardTrendWeek) => `${dayLabel(w.start)}–${dayLabel(w.end)}`;
const count = new Intl.NumberFormat("id-ID");
const signed = new Intl.NumberFormat("id-ID", { signDisplay: "exceptZero" });
const dayMs = 86400000;
const series = [
  { label: "Santri dievaluasi", key: "evaluated", color: "#087a70", tone: "text-teal-700 dark:text-teal-300", solid: true },
  { label: "Santri ikut Tasmi’", key: "tested", color: "#d89932", tone: "text-amber-700 dark:text-amber-300", solid: false },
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
  const [selected, select] = useState<string>();
  const current = weeks.find(w => w.start === selected) ?? weeks.at(-1);
  const model = trendChartModel(weeks);
  const hasActivity = weeks.some(week => week.evaluated || week.tested);
  const partial = weeks.find(w => w.partial);
  const runs = completeRuns(weeks);
  const plot = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(540);
  useEffect(() => {
    if (!plot.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(250, Math.round(entry.contentRect.width))));
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, [hasActivity]);
  const left = Math.max(32, count.format(model.limit).length * 8 + 10);
  const step = (width - left) / Math.max(1, weeks.length);
  const x = (i: number) => left + step * (i + 0.5);
  const baseline = 176;
  const y = (value: number) => baseline - (value / model.limit) * 155;
  // Horizontal handles stay inside each pair of measurements. Never interpolate missing weeks.
  const curve = (run: number[], key: "evaluated" | "tested") => run.map((i, j) => {
    const end = y(weeks[i][key]);
    if (!j) return `M ${x(i)} ${end}`;
    const prev = run[j - 1];
    return `C ${x(prev) + step * .4} ${y(weeks[prev][key])} ${x(i) - step * .4} ${end} ${x(i)} ${end}`;
  }).join(" ");
  return <Card aria-label="Tren Tahfidz 4 Pekan" className="h-full min-w-0 gap-4 rounded-2xl shadow-sm">
    <CardHeader className="pb-0">
      <CardTitle>Tren Tahfidz 4 Pekan</CardTitle>
    </CardHeader>
    <CardContent className="space-y-3.5">
      {!weeks.length ? <p className="text-sm text-muted-foreground">Data tren belum tersedia. Coba muat ulang dashboard.</p>
      : !hasActivity ? <p className="text-sm text-muted-foreground">Belum ada catatan Evaluasi atau Tasmi’ dalam empat pekan ini.</p>
      : <>
        <figure ref={plot} className="weekly-plot">
          <figcaption aria-live="polite" aria-atomic="true">
            <span className="week-range">{current && weekLabel(current)}{current?.partial && " · Berjalan"}</span>
            {series.map(s => <span key={s.key} className={s.tone}>
              <strong>{count.format(current?.[s.key] ?? 0)}</strong>{s.key === "evaluated" ? "Dievaluasi" : "Tasmi’"}
            </span>)}
          </figcaption>
          <svg aria-hidden="true" data-chart-style="weekly-area-line" viewBox={`0 0 ${width} 192`} className="block w-full">
            <defs>
              {series.map(s => <linearGradient key={s.key} id={`${gradient}-${s.key}`} x2="0%" y2="100%">
                <stop stopColor={s.color} stopOpacity=".12" />
                <stop offset="100%" stopColor={s.color} stopOpacity=".01" />
              </linearGradient>)}
            </defs>
            {model.ticks.map(tick => <g key={tick}>
              <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} stroke="var(--border)" strokeDasharray={tick ? "4 5" : undefined} />
              <text x={left - 8} y={y(tick)+4} textAnchor="end" fill="var(--muted-foreground)" fontSize="12">{count.format(tick)}</text>
            </g>)}
            {current && <line x1={x(weeks.indexOf(current))} x2={x(weeks.indexOf(current))} y1="10" y2={baseline} stroke="var(--muted-foreground)" opacity=".45" strokeDasharray="3 3" />}
            <g ref={revealChart} data-motion="line" key={JSON.stringify(weeks)}>
              {series.map(s => <g key={s.key} className={s.tone}>
                {runs.map(run => <g key={run[0]}>
                  <path d={`${curve(run,s.key)} V ${baseline} H ${x(run[0])} Z`} fill={`url(#${gradient}-${s.key})`} />
                  <path d={curve(run,s.key)} stroke="currentColor" fill="none" strokeWidth="2.5" strokeLinecap="round"
                    vectorEffect="non-scaling-stroke" strokeDasharray={s.solid ? undefined : "6 4"} />
                </g>)}
                {weeks.map((week,i) => <g key={week.start} transform={`translate(${x(i)},${y(week[s.key])})`}
                  data-partial={week.partial || undefined}>
                  {week === current && <circle r="10" fill="currentColor" opacity=".13" />}
                  {s.solid ? <circle r="5" stroke="currentColor" fill="var(--card)" strokeWidth="3" /> :
                    <rect x="-3.5" y="-3.5" width="7" height="7" transform="rotate(45)" fill="currentColor" />}
                </g>)}
              </g>)}
            </g>
            {weeks.map((week,i) => <rect key={week.start} x={x(i)-step/2} width={step} height="192"
              fill="transparent" onPointerEnter={() => select(week.start)} onClick={() => select(week.start)}>
              <title>{`${weekLabel(week)} · Evaluasi: ${count.format(week.evaluated)} · Tasmi’: ${count.format(week.tested)} santri`}</title>
            </rect>)}
          </svg>
          <div className="week-picker" role="group" aria-label="Pekan mulai (WIB)" style={{paddingLeft:left}}>
            {weeks.map(w => <button type="button" key={w.start} aria-pressed={current === w}
              onClick={() => select(w.start)}>{dayLabel(w.start)}</button>)}
          </div>
          {partial && <p className="mt-2 text-xs text-muted-foreground">Data hingga {dayLabel(partial.cutoff)}. Titik terpisah menandai pekan berjalan.</p>}
        </figure>
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold text-[var(--focus)] underline underline-offset-4">Lihat angka per pekan</summary>
          {model.lastComplete && model.changes && <p className="mt-2 text-muted-foreground">
            Pekan lengkap terakhir ({weekLabel(model.lastComplete)}) vs sebelumnya: Evaluasi {signed.format(model.changes.evaluated)} · Tasmi’ {signed.format(model.changes.tested)}.
          </p>}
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
    </CardContent>
  </Card>;
}
