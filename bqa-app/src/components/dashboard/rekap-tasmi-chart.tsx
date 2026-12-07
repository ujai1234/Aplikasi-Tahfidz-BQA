import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
            <p className="text-sm font-semibold text-ink">
              {results > 0 ? `${passed} dari ${results} hasil valid lulus` : "Belum ada hasil kelulusan yang valid"} · {tested} santri diuji
            </p>
            <ul className="space-y-2">
              {data.map(item => (
                <li key={item.name} className="grid grid-cols-[minmax(0,9rem)_1fr_2.25rem] items-center gap-2 text-sm">
                  <span>{item.name}</span>
                  <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <span className={`block h-full rounded-full ${item.name === "Rasib" ? "bg-amber-700" : "bg-teal-700"}`}
                      style={{ width: `${item.count / tested * 100}%` }} />
                  </span>
                  <strong className="text-right tabular-nums">{item.count}</strong>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">Panjang batang dibandingkan dengan jumlah santri yang diuji, bukan seluruh santri aktif.</p>
            {needsReview > 0 && <p className="text-xs font-medium text-amber-800">{needsReview} status kelulusan perlu diverifikasi dan tidak dihitung dalam persentase lulus.</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
