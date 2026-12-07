export type MetricBar = { name: string; count: number; color?: string };

export function MetricBars({ items, total, endpoint }: { items: MetricBar[]; total: number; endpoint: string }) {
  if (total <= 0 || items.length === 0) return null;
  return <figure className="space-y-1">
    <figcaption className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_2.5rem] gap-2 text-xs text-muted-foreground">
      <span>Kategori</span><span className="flex justify-between gap-1"><span>0</span><span>{endpoint}</span></span><span className="text-right">Jumlah</span>
    </figcaption>
    <ul className="space-y-2">
      {items.map(item => <li key={item.name} className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_2.5rem] items-center gap-2 text-sm">
        <span className="break-words">{item.name}</span>
        <span aria-hidden="true" className="h-2.5 overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
          <span className={`block h-full ${item.color ?? "bg-sky-700 dark:bg-sky-500"}`}
            style={{ width: `${Math.max(0, Math.min(1, item.count / total)) * 100}%` }} />
        </span>
        <strong className="text-right tabular-nums">{item.count.toLocaleString("id-ID")}</strong>
      </li>)}
    </ul>
  </figure>;
}
