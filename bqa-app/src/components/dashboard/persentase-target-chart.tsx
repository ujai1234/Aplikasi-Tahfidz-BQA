import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
            <div aria-hidden="true" className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              {data.filter(item => item.count > 0).map(item => (
                <div key={item.name} className="h-full" style={{ width: `${item.count / totalSantri * 100}%`, backgroundColor: item.color }} />
              ))}
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {data.map(item => (
                <li key={item.name} className="flex items-center gap-2 text-sm">
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="flex-1">{item.name}</span>
                  <strong className="tabular-nums">{item.count}</strong>
                </li>
              ))}
            </ul>
            {missing > 0 && <p className="text-xs text-muted-foreground">{missing} santri belum memiliki catatan pada periode ini. Cek tindak lanjut di bawah.</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
