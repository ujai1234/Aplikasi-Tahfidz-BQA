import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CompositionPie } from "./composition-pie";
import { MetricBars } from "./metric-bars";
import { LinkMore } from "@/components/ui/link-more";

export function RekapTasmiChart({ data = [], tested, passed, results, needsReview }: {
  data?: Array<{ name: string; count: number }>;
  tested: number;
  passed: number;
  results: number;
  needsReview: number;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader className="border-b border-line pb-3.5">
        <div>
          <CardTitle>Hasil Tasmi’</CardTitle>
          <CardDescription>Tasmi’ terakhir per santri aktif, seluruh jenis ujian dalam periode terpilih.</CardDescription>
        </div>
        <CardAction><LinkMore href="/tasmi">Tasmi’</LinkMore></CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        {!tested ? <p className="text-sm text-muted-foreground">Belum ada hasil Tasmi’ santri aktif pada periode ini.</p> : (
          <>
            <CompositionPie title="Proporsi kelulusan Tasmi’" denominator={`Dari ${results.toLocaleString("id-ID")} hasil dengan status kelulusan valid; ${tested.toLocaleString("id-ID")} santri diuji.`}
              primary={{ label: "Lulus", count: passed }}
              remainder={{ label: "Tidak lulus", count: results - passed }} />
            {needsReview > 0 && <p className="text-xs font-medium text-amber-800 dark:text-amber-400">{needsReview} status kelulusan perlu diverifikasi dan tidak dihitung dalam persentase lulus.</p>}
            <p className="border-t border-line pt-3 text-sm font-semibold">Perbandingan jumlah santri per predikat</p>
            <MetricBars total={tested} endpoint={String(tested)} items={data.map(item => ({
              ...item,
              color: item.name === "Rasib" || item.name === "Predikat belum valid" ? "bg-amber-700 dark:bg-amber-500" : "bg-sky-700 dark:bg-sky-500",
            }))} />
            <p className="text-xs text-muted-foreground">Panjang batang dibandingkan dengan jumlah santri yang diuji, bukan seluruh santri aktif.</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
