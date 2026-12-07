export type BarTone = "teal" | "indigo" | "amber" | "slate" | "rose" | "sky";
export type MetricBar = { name: string; count: number; tone?: BarTone };
const tones: Record<BarTone, { gradient: string; text: string }> = {
  teal: {gradient:"from-teal-300 to-teal-600", text:"text-teal-800 dark:text-teal-300"},
  indigo: {gradient:"from-indigo-300 to-indigo-600", text:"text-indigo-800 dark:text-indigo-300"},
  amber: {gradient:"from-amber-300 to-orange-500", text:"text-amber-800 dark:text-amber-300"},
  slate: {gradient:"from-slate-300 to-slate-500", text:"text-slate-700 dark:text-slate-300"},
  rose: {gradient:"from-rose-300 to-rose-600", text:"text-rose-800 dark:text-rose-300"},
  sky: {gradient:"from-sky-300 to-sky-600", text:"text-sky-800 dark:text-sky-300"},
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
          const style = tones[item.tone ?? "sky"];
          return <li key={item.name}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">{item.name}</span>
              <span className="shrink-0 tabular-nums"><span className="text-muted-foreground">{fmt.format(item.count)} <span className="sr-only">santri</span>· </span>
                <strong className={style.text}>{percent.format(item.count / total)}</strong></span>
            </div>
            <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <span className={`block h-full rounded-full bg-linear-to-r ${style.gradient}`} style={{ width: `${100 * item.count / total}%` }} />
            </div>
          </li>;
        })}
      </ul>
    ) : <>
      <figcaption className="mb-2 grid grid-cols-[minmax(0,8rem)_minmax(2rem,1fr)_2.75rem] items-center gap-2 text-[10px] text-muted-foreground sm:gap-3">
        <span>Predikat</span><span className="flex justify-between gap-1"><span>0</span><span>{fmt.format(total)}</span></span><span className="text-right">Santri</span>
      </figcaption>
      <ul className="space-y-2.5">
        {items.map(item => {
          const style = tones[item.tone ?? "sky"];
          return <li key={item.name} className="grid grid-cols-[minmax(0,8rem)_minmax(2rem,1fr)_2.75rem] items-center gap-2 text-xs sm:gap-3">
            <span className="font-medium text-ink">{item.name}</span>
            <div className="relative h-4">
              <span aria-hidden="true" className={`block h-full rounded-r-md bg-linear-to-r ${style.gradient}`} style={{ width: `${100 * item.count / total}%` }} />
              <strong className={`absolute top-0 translate-x-1.5 tabular-nums ${style.text}`} style={{ left: `${100 * item.count / total}%` }}>{fmt.format(item.count)}</strong>
            </div>
          </li>;
        })}
      </ul>
    </>}
  </figure>;
}
