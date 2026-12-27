import { Award, BookOpen, CheckCircle2, UserCheck, Users, type LucideIcon } from "lucide-react";
import type { DashboardData } from "@/lib/api";

const number = new Intl.NumberFormat("id-ID");
const onlyPercent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
const format = (n: number) => number.format(n);
const amount = (n: number, label: string) => `${format(n)} ${label}`;

type Metric = { label: string; value: string; note: string; chip: string; icon: LucideIcon };

export function OverviewKpis({ stats, scope, supervisor }: { stats: DashboardData["stats"]; scope: string; supervisor: boolean }) {
  const evaluated = stats.evaluatedCount ?? (stats.belumEvaluasi == null ? null : stats.totalSantri - stats.belumEvaluasi);
  const coverage = stats.totalSantri > 0 && evaluated != null ? onlyPercent.format(evaluated / stats.totalSantri) : "—";
  const valid = stats.tasmiWithValidResult ?? 0;
  const tasmiRate = valid && stats.lulusTasmiPercent != null ? onlyPercent.format(stats.lulusTasmiPercent / 100) : "—";
  const checkIns = stats.presensiSubuh + stats.presensiMaghrib;
  const metrics: Metric[] = [
    { label:"Santri aktif", value:format(stats.totalSantri), note:scope, chip:"Master santri", icon:Users },
    { label:"Cakupan evaluasi", value:coverage, note:evaluated == null ? "Data cakupan belum tersedia" : `${format(evaluated)} dari ${amount(stats.totalSantri, "santri aktif")}`,
      chip:stats.belumEvaluasi == null ? "Periode terpilih" : amount(stats.belumEvaluasi,"belum dievaluasi"), icon:BookOpen },
    { label:"Tuntas target", value:format(stats.tuntas), note:`Dari ${amount(stats.totalSantri,"santri aktif")}`, chip:`${format(stats.sedang)} sedang · ${format(stats.recovery)} recovery`, icon:CheckCircle2 },
    { label:"Kelulusan Tasmi’", value:tasmiRate, note:valid ? `${format(stats.tasmiLulus ?? 0)} dari ${amount(valid,"hasil valid")}` : "Belum ada hasil valid",
      chip:amount(stats.testedTasmiCount ?? 0,"santri diuji"), icon:Award },
    { label:supervisor ? "Presensi pengawas" : "Presensi saya", value:format(checkIns), note:"Sesi hadir tercatat",
      chip:`Subuh ${format(stats.presensiSubuh)} · Maghrib ${format(stats.presensiMaghrib)}`, icon:UserCheck },
  ];
  return <section aria-label="Indikator utama Tahfidz">
    <dl className="kpi-register grid grid-cols-2 xl:grid-cols-5">
      {metrics.map(({label,value,note,chip,icon:Icon}) =>
        <div key={label} className="min-w-0 bg-card p-4">
          <dt className="flex items-start justify-between gap-2 text-xs font-semibold text-muted-foreground">
            <span>{label}</span><Icon aria-hidden="true" className="metric-accent size-6 shrink-0 rounded-md p-1" />
          </dt>
          <dd className="mt-1 font-display text-2xl font-extrabold tabular-nums tracking-tight text-ink sm:text-[2rem]">{value}</dd>
          <dd className="mt-1 text-xs leading-snug text-muted-foreground">{note}</dd>
          <dd className="mt-2 text-xs font-semibold text-muted-foreground">{chip}</dd>
        </div>)}
    </dl>
  </section>;
}
