import { Award, BookOpen, CheckCircle2, UserCheck, Users, type LucideIcon } from "lucide-react";
import type { DashboardData } from "@/lib/api";

const number = new Intl.NumberFormat("id-ID");
const onlyPercent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
const format = (n: number) => number.format(n);
const amount = (n: number, label: string) => `${format(n)} ${label}`;

type Tone = "blue" | "teal" | "green" | "violet" | "amber";
type Metric = { label: string; value: string; note: string; chip: string; icon: LucideIcon; tone: Tone };
const color: Record<Tone, string> = {
  blue: "border-l-sky-500 [&_.metric-accent]:bg-sky-50 [&_.metric-accent]:text-sky-900 dark:[&_.metric-accent]:bg-sky-950 dark:[&_.metric-accent]:text-sky-200",
  teal: "border-l-teal-500 [&_.metric-accent]:bg-teal-50 [&_.metric-accent]:text-teal-900 dark:[&_.metric-accent]:bg-teal-950 dark:[&_.metric-accent]:text-teal-200",
  green: "border-l-emerald-500 [&_.metric-accent]:bg-emerald-50 [&_.metric-accent]:text-emerald-900 dark:[&_.metric-accent]:bg-emerald-950 dark:[&_.metric-accent]:text-emerald-200",
  violet: "border-l-violet-500 [&_.metric-accent]:bg-violet-50 [&_.metric-accent]:text-violet-900 dark:[&_.metric-accent]:bg-violet-950 dark:[&_.metric-accent]:text-violet-200",
  amber: "border-l-amber-500 [&_.metric-accent]:bg-amber-50 [&_.metric-accent]:text-amber-900 dark:[&_.metric-accent]:bg-amber-950 dark:[&_.metric-accent]:text-amber-200",
};

export function OverviewKpis({ stats, scope, supervisor }: { stats: DashboardData["stats"]; scope: string; supervisor: boolean }) {
  const evaluated = stats.evaluatedCount ?? (stats.belumEvaluasi == null ? null : stats.totalSantri - stats.belumEvaluasi);
  const coverage = stats.totalSantri > 0 && evaluated != null ? onlyPercent.format(evaluated / stats.totalSantri) : "—";
  const valid = stats.tasmiWithValidResult ?? 0;
  const tasmiRate = valid && stats.lulusTasmiPercent != null ? onlyPercent.format(stats.lulusTasmiPercent / 100) : "—";
  const checkIns = stats.presensiSubuh + stats.presensiMaghrib;
  const metrics: Metric[] = [
    { label:"Santri aktif", value:format(stats.totalSantri), note:scope, chip:"Master santri", icon:Users, tone:"blue" },
    { label:"Cakupan evaluasi", value:coverage, note:evaluated == null ? "Data cakupan belum tersedia" : `${format(evaluated)} dari ${amount(stats.totalSantri, "santri aktif")}`,
      chip:stats.belumEvaluasi == null ? "Periode terpilih" : amount(stats.belumEvaluasi,"belum dievaluasi"), icon:BookOpen, tone:"teal" },
    { label:"Tuntas target", value:format(stats.tuntas), note:`Dari ${amount(stats.totalSantri,"santri aktif")}`, chip:`${format(stats.sedang)} sedang · ${format(stats.recovery)} recovery`, icon:CheckCircle2, tone:"green" },
    { label:"Kelulusan Tasmi’", value:tasmiRate, note:valid ? `${format(stats.tasmiLulus ?? 0)} dari ${amount(valid,"hasil valid")}` : "Belum ada hasil valid",
      chip:amount(stats.testedTasmiCount ?? 0,"santri diuji"), icon:Award, tone:"violet" },
    { label:supervisor ? "Presensi pengawas" : "Presensi saya", value:format(checkIns), note:"Kehadiran tercatat, bukan jumlah jadwal",
      chip:`Subuh ${format(stats.presensiSubuh)} · Maghrib ${format(stats.presensiMaghrib)}`, icon:UserCheck, tone:"amber" },
  ];
  return <section aria-label="Indikator utama Tahfidz">
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {metrics.map(({label,value,note,chip,icon:Icon,tone}) =>
        <div key={label} className={`relative min-w-0 rounded-2xl border border-line border-l-4 bg-card p-3 shadow-sm sm:p-4 ${color[tone]}`}>
          <dt className="flex items-start justify-between gap-2 text-xs font-semibold text-muted-foreground">
            <span>{label}</span><Icon aria-hidden="true" className="metric-accent size-6 shrink-0 rounded-md p-1" />
          </dt>
          <dd className="mt-1 font-display text-2xl font-extrabold tabular-nums tracking-tight text-ink sm:text-[2rem]">{value}</dd>
          <dd className="mt-1 text-xs leading-snug text-muted-foreground">{note}</dd>
          <dd className="metric-accent mt-3 inline-block rounded-full px-2 py-1 text-[10px] leading-snug font-semibold">{chip}</dd>
        </div>)}
    </dl>
  </section>;
}
