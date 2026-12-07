import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CompositionPie } from "./composition-pie";
import { MetricBars, type BarTone } from "./metric-bars";

const tones: Record<string, BarTone> = {
  "Tuntas target":"teal",
  "Sedang proses":"indigo",
  "Recovery":"amber",
  "Belum dievaluasi":"slate",
  "Status perlu verifikasi":"rose",
};

export function PersentaseTargetChart({ data = [], evaluated, totalSantri, view }: {
  data?: Array<{ name: string; count: number; percent: number | null; color: string }>;
  evaluated: number;
  totalSantri: number;
  view: "composition" | "comparison";
}) {
  const composition = view === "composition";
  return <Card className="h-full min-w-0 gap-4 rounded-2xl shadow-sm">
    <CardHeader className="pb-0">
      <CardTitle>{composition ? "Cakupan Evaluasi" : "Status Evaluasi"}</CardTitle>
      <CardDescription>{composition ? "Sudah vs belum dievaluasi" : "Evaluasi terakhir · % dari santri aktif"}</CardDescription>
    </CardHeader>
    <CardContent>
      {totalSantri === 0 ? <p className="text-sm text-muted-foreground">Belum ada santri aktif.</p> : composition ? (
        <CompositionPie primary={{ label:"Sudah dievaluasi", count:evaluated }} remainder={{ label:"Belum dievaluasi", count:totalSantri - evaluated }} />
      ) : data.length ? (
        <MetricBars items={data.map(item => ({ ...item, tone:tones[item.name] ?? "slate" }))} total={totalSantri} mode="share" />
      ) : <p className="text-sm text-muted-foreground">Status belum tersedia.</p>}
    </CardContent>
  </Card>;
}
