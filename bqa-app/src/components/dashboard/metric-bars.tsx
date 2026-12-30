"use client";

import { revealChart } from "@/components/dashboard/chart-motion";
export type BarTone = "teal" | "indigo" | "amber" | "slate" | "rose" | "sky";
export type MetricBar = { name: string; count: number; tone?: BarTone };
const tones: Record<BarTone, string> = {
  teal: "bg-[#087a70]", indigo: "bg-[#426386]", amber: "bg-[#d89932]",
  slate: "bg-[#748980]", rose: "bg-[#b84959]", sky: "bg-[#479e92]",
};
const fmt = new Intl.NumberFormat("id-ID");
const percent = new Intl.NumberFormat("id-ID", { style:"percent", maximumFractionDigits:1 });

export function MetricBars({ items, total, mode = "count" }: { items: MetricBar[]; total: number; mode?: "count" | "share" }) {
  if (total <= 0 || items.length === 0) return null;
  const share = mode === "share";
  return <figure data-chart-style={share ? "evaluation-status-tracks" : "predikat-count-bars"}>
    {share ? (
      <ul className="space-y-4">
        {items.map(item => {
          const color = tones[item.tone ?? "sky"];
          return <li key={item.name}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">{item.name}</span>
              <span className="shrink-0 tabular-nums"><span className="text-muted-foreground">{fmt.format(item.count)} <span className="sr-only">santri</span>· </span>
                <strong className="text-ink">{percent.format(item.count / total)}</strong></span>
            </div>
            <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <span ref={revealChart} data-motion="bar" key={item.count} className={`block h-full rounded-full ${color}`} style={{ width: `${100 * item.count / total}%` }} />
            </div>
          </li>;
        })}
      </ul>
    ) : <>
      <figcaption className="mb-2 grid grid-cols-[minmax(0,1fr)_minmax(2rem,1fr)_minmax(3rem,auto)] items-center gap-2 text-[10px] text-muted-foreground sm:gap-3">
        <span>Predikat</span><span className="flex justify-between gap-1"><span>0</span><span>{fmt.format(total)}</span></span><span className="text-right">Santri</span>
      </figcaption>
      <ul className="space-y-2.5">
        {items.map(item => {
          const color = tones[item.tone ?? "sky"];
          return <li key={item.name} className="grid grid-cols-[minmax(0,1fr)_minmax(2rem,1fr)_minmax(3rem,auto)] items-center gap-2 text-xs sm:gap-3">
            <span className="font-medium text-ink">{item.name}</span>
            <div className="relative h-5 overflow-hidden rounded-md bg-muted">
              <span aria-hidden="true" ref={revealChart} data-motion="bar" key={item.count} className={`block h-full rounded-md ${color}`} style={{ width: `${100 * item.count / total}%` }} />
            </div>
            <strong className="text-right tabular-nums text-ink">{fmt.format(item.count)}</strong>
          </li>;
        })}
      </ul>
    </>}
  </figure>;
}
