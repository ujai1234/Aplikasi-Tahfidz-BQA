import { CardDescription } from "@/components/ui/card";

type Part = { label: string; count: number };
const numberFormat = new Intl.NumberFormat("id-ID");
const percentFormat = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });

export function CompositionPie({ title, primary, remainder, denominator, donut = false }: {
  title: string;
  primary: Part;
  remainder: Part;
  denominator: string;
  donut?: boolean;
}) {
  const total = primary.count + remainder.count;
  const hasData = [primary.count, remainder.count, total].every(Number.isSafeInteger)
    && primary.count >= 0 && remainder.count >= 0 && total > 0;
  const share = hasData ? primary.count / total : 0;
  const endX = 48 + 43 * Math.sin(2 * Math.PI * share);
  const endY = 48 - 43 * Math.cos(2 * Math.PI * share);

  return (
    <figure className="space-y-3">
      <figcaption>
        <p className="text-sm font-semibold">{title}</p>
        <CardDescription>{denominator}</CardDescription>
      </figcaption>
      {hasData ? (
        <div className={donut ? "grid gap-4" : "grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[6rem_minmax(0,1fr)]"}>
          {/* The legend carries the values for all readers, including when a slice is zero. */}
          <svg viewBox="0 0 96 96" aria-hidden="true" className={donut ? "mx-auto w-36 max-w-full drop-shadow-sm" : "w-full"}>
            <circle cx="48" cy="48" r="43" fill="#cbd5e1" />
            {share === 1 ? <circle cx="48" cy="48" r="43" fill="#0f766e" /> :
              share > 0 ? <path d={`M 48 48 L 48 5 A 43 43 0 ${share > 0.5 ? 1 : 0} 1 ${endX} ${endY} Z`}
                fill="#0f766e" stroke="currentColor" strokeWidth="1.5" className="text-card" /> : null}
            {donut && <><circle cx="48" cy="48" r="27" className="fill-card" />
              <text x="48" y="51" textAnchor="middle" className="fill-ink text-[13px] font-bold">{percentFormat.format(share)}</text>
            </>}
          </svg>
          <ul className="space-y-2.5 text-sm">
            {[primary, remainder].map((part, index) => (
              <li key={part.label} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-sm ${index === 0 ? "bg-[#0f766e]" : "bg-slate-300"}`} />
                  {part.label}
                </span>
                <span className="whitespace-nowrap tabular-nums">
                  {numberFormat.format(part.count)} <strong>({percentFormat.format(part.count / total)})</strong>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : <p className="text-sm text-muted-foreground">Belum ada dasar untuk menghitung persentase.</p>}
    </figure>
  );
}
