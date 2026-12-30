"use client";

import { revealChart } from "@/components/dashboard/chart-motion";
type Part = { label: string; count: number };
const numberFormat = new Intl.NumberFormat("id-ID");
const percentFormat = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });

export function CompositionPie({ primary, remainder }: { primary: Part; remainder: Part }) {

  const total = primary.count + remainder.count;
  const hasData = [primary.count, remainder.count, total].every(Number.isSafeInteger)
    && primary.count >= 0 && remainder.count >= 0 && total > 0;
  if (!hasData) return <p className="text-sm text-muted-foreground">Belum ada data.</p>;
  const share = primary.count / total;
  const values = [share, remainder.count / total];
  const toAngle = (part: number) => 2 * Math.PI * part;
  const point = (part: number, r: number) => [140 + r * Math.sin(toAngle(part)), 85 - r * Math.cos(toAngle(part))];
  const [endX, endY] = point(share, 64);
  const colors = ["#087a70", "#d89932"];

  return <figure className="space-y-1" data-chart-style="labeled-composition-donut">
    <svg ref={revealChart} data-motion="ring" key={share} viewBox="0 0 280 176" aria-hidden="true" className="mx-auto block w-full max-w-[18rem]">
      <circle cx="140" cy="85" r="64" fill={colors[share === 1 ? 0 : 1]} />
      {share > 0 && share < 1 && <path d={`M 140 85 L 140 21 A 64 64 0 ${share > 0.5 ? 1 : 0} 1 ${endX} ${endY} Z`}
        fill={colors[0]} stroke="var(--card)" strokeWidth="1.4" />}
      <circle cx="140" cy="85" r="47" className="fill-card" />
      <text x="140" y="83" textAnchor="middle" className="fill-ink text-[22px] font-extrabold tabular-nums">{numberFormat.format(total)}</text>
      <text x="140" y="99" textAnchor="middle" className="fill-muted-foreground text-[11px]">Santri aktif</text>
      {share > 0 && share < 1 && values.map((value, index) => {
        const mid = index === 0 ? share / 2 : share + value / 2;
        const [x, y] = point(mid, 64);
        const [kneeX, kneeY] = point(mid, 75);
        const side = index === 0 ? 1 : -1;
        const labelX = side > 0 ? 230 : 50;
        return <g key={index}>
          <polyline points={`${x},${y} ${kneeX},${kneeY} ${labelX},${kneeY}`} fill="none" stroke={colors[index]} strokeOpacity=".8" strokeWidth="1" />
          <text x={labelX + side * 4} y={kneeY + 4} textAnchor={side > 0 ? "start" : "end"} className="fill-ink text-[13px] font-bold tabular-nums">{percentFormat.format(value)}</text>
        </g>;
      })}
    </svg>
    <ul className="mx-auto max-w-[18rem] space-y-2 text-xs">
      {[primary, remainder].map((part, index) => <li key={part.label} className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: colors[index] }} />{part.label}</span>
        <strong className="shrink-0 tabular-nums">{numberFormat.format(part.count)} <span className="font-normal text-muted-foreground">· {percentFormat.format(values[index])}</span></strong>
      </li>)}
    </ul>
  </figure>;
}
