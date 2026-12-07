import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MetricBars } from "./metric-bars";
import { LinkMore } from "@/components/ui/link-more";

export function PersentaseTargetChart({
  data = [], evaluated, totalSantri,
}: {
  data?: Array<{ name: string; count: number; percent: number | null; color: string }>;
  evaluated: number;
  totalSantri: number;
}) {
  const missing = Math.max(0, totalSantri - evaluated);
  return (
    <Card className="min-w-0">
      <CardHeader className="border-b border-line pb-3.5">
        <div>
          <CardTitle>Evaluasi santri</CardTitle>
          <CardDescription>Evaluasi terakhir per santri aktif dalam periode terpilih.</CardDescription>
        </div>
        <CardAction><LinkMore href="/evaluasi">Evaluasi</LinkMore></CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        {totalSantri === 0 ? <p className="text-sm text-muted-foreground">Tidak ada santri aktif dalam pilihan ini.</p> : (
          <>
            <p className="text-sm font-semibold text-ink">{evaluated} dari {totalSantri} santri sudah dievaluasi</p>
            <MetricBars total={totalSantri} endpoint={String(totalSantri)}
              items={data.map(item => ({
                ...item,
                color: item.name === "Belum Dievaluasi" ? "bg-slate-600 dark:bg-slate-400" :
                  item.name === "Recovery" || item.name === "Perlu Verifikasi" ? "bg-amber-700 dark:bg-amber-500" : "bg-emerald-700 dark:bg-emerald-500",
              }))} />
            {missing > 0 && <p className="text-xs text-muted-foreground">{missing} santri belum memiliki catatan pada periode ini. Cek tindak lanjut di bawah.</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
