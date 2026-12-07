import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MetricBars, type BarTone } from "./metric-bars";
import { LinkMore } from "@/components/ui/link-more";

const tones: Record<string, BarTone> = { Mumtaz:"teal", "Jayyid Jiddan":"sky", Jayyid:"indigo", Rasib:"amber", "Predikat belum valid":"slate" };

export function RekapTasmiChart({ data = [], tested }: {
  data?: Array<{ name: string; count: number }>;
  tested: number;
}) {
  return <Card className="min-w-0 gap-4 rounded-2xl shadow-sm">
    <CardHeader className="pb-0">
      <CardTitle>Predikat Tasmi’</CardTitle>
      <CardDescription>Tasmi’ terakhir · {tested.toLocaleString("id-ID")} santri diuji</CardDescription>
      <CardAction><LinkMore href="/tasmi">Tasmi’</LinkMore></CardAction>
    </CardHeader>
    <CardContent className="space-y-3">
      {!tested ? <p className="text-sm text-muted-foreground">Belum ada hasil Tasmi’.</p> :
        data.length ? <MetricBars items={data.map(item => ({ ...item, tone:tones[item.name] ?? "slate" }))} total={tested} /> :
          <p className="text-sm text-muted-foreground">Predikat belum tersedia.</p>}
    </CardContent>
  </Card>;
}
