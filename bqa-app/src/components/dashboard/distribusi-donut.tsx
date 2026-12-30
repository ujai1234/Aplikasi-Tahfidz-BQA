"use client";

import { revealChart } from "@/components/dashboard/chart-motion";
import { distributionStops } from "@/lib/tahfidz-chart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const COLORS = ["#087a70", "#d89932", "#426386", "#75b9a2", "#995d38", "#c25465"];

export function DistribusiDonut({
  data,
}: {
  data: Array<{ name: string; total: number; percent: number }>;
}) {
  const colored = data.map((item, index) => ({
    ...item,
    color: COLORS[index % COLORS.length],
  }));
  const totalSantri = colored.reduce((sum, item) => sum + item.total, 0);
  const stops = distributionStops(colored);
  const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });

  return (
    <Card className="h-full">
      <CardHeader className="border-b border-line pb-4">
        <CardTitle>Distribusi Santri per Halqah</CardTitle>
        <CardDescription>Total {totalSantri} santri aktif</CardDescription>
      </CardHeader>
      <CardContent>
        {stops.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Belum ada santri aktif
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-6">
            <div
              ref={revealChart} data-motion="ring" key={stops.join()}
              role="img"
              aria-label="Diagram lingkaran distribusi santri per halqah"
              className="relative size-44 rounded-full shadow-soft sm:size-[185px]"
              style={{ background: `conic-gradient(${stops.join(", ")})` }}
            >
              <div className="absolute inset-[21%] rounded-full bg-card shadow-[inset_0_2px_6px_rgba(0,0,0,0.04)]" />
              <div className="absolute inset-0 grid place-content-center text-center">
                <p className="font-display text-2xl font-extrabold">{totalSantri}</p>
                <p className="text-[11.5px] text-muted-foreground">Santri</p>
              </div>
            </div>
            <ul className="min-w-44 flex-1 space-y-3 text-[13px]">
              {colored.map((item) => (
                <li key={item.name} className="relative flex items-center gap-2.5 pb-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded"
                    style={{ background: item.color }}
                  />
                  <span className="min-w-0 wrap-anywhere">{item.name}</span>
                  <span ref={revealChart} data-motion="bar" aria-hidden className="absolute bottom-0 left-0 h-1 rounded-full" style={{background:item.color,width:`${100*item.total/totalSantri}%`}} />
                  <b className="ml-auto font-bold">{item.total}</b>
                  <small className="w-14 shrink-0 text-right text-muted-foreground">{percent.format(item.total / totalSantri)}</small>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
