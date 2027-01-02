import type { Metadata } from "next";
import {
  Award,
  ChartPie,
  ClipboardList,
  Clock,
  Users,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Banner } from "@/components/ui/banner";
import { ReportActions } from "./report-actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Laporan & Cetak" };

const iconTone: Record<string, string> = {
  primary: "bg-primary-soft text-primary",
  gold: "bg-gold-soft text-gold-ink",
  info: "bg-info-soft text-info",
  purple: "bg-purple-soft text-purple",
};

function ReportCard({
  icon: Icon,
  tone,
  title,
  kind,
  description,
}: {
  icon: LucideIcon;
  tone: keyof typeof iconTone;
  title: string;
  kind: "santri" | "tasmi" | "evaluasi" | "presensi";
  description: string;
}) {
  return (
    <Card className="h-full">
      <CardContent>
        <div className="mb-5 flex items-center gap-3 border-b border-line pb-4">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-xl",
              iconTone[tone]
            )}
          >
            <Icon className="size-5" strokeWidth={1.9} />
          </span>
          <div>
            <h3 className="font-display text-[15px] font-extrabold tracking-tight text-ink">
              {title}
            </h3>
            <p className="text-xs font-medium text-muted-foreground">{description}</p>
          </div>
        </div>
        <ReportActions title={title} kind={kind} />
      </CardContent>
    </Card>
  );
}

export default function LaporanPage() {
  return (
    <>
      <PageHeader
        title="Laporan & Cetak"
        subtitle="Pilih periode dan cetak laporan pesantren"
      />

      <Banner tone="info" icon={ChartPie}>
        <b>Pusat laporan.</b> Atur filter terlebih dahulu, lalu cetak sebagai PDF atau
        ekspor ke Excel. Kepala Pesantren memiliki akses <b>view-only</b> ke seluruh
        laporan.
      </Banner>

      <div className="grid items-stretch gap-5 md:grid-cols-2">
        <ReportCard
          icon={Users}
          tone="primary"
          title="Rekap Data Santri"
          kind="santri"
          description="Master santri per halqah & tingkatan"
        />

        <ReportCard
          icon={Award}
          tone="gold"
          title="Rekap Ujian Tasmi'"
          kind="tasmi"
          description="Nilai, predikat & kelulusan per santri/halqah"
        />

        <ReportCard
          icon={ClipboardList}
          tone="info"
          title="Laporan Evaluasi Harian"
          kind="evaluasi"
          description="Rekap capaian santri berdasarkan tanggal"
        />

        <ReportCard
          icon={Clock}
          tone="purple"
          title="Laporan Presensi Ustadz"
          kind="presensi"
          description="Rekap kehadiran, izin & sakit"
        />
      </div>
    </>
  );
}
