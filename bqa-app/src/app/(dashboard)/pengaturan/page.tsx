import { PageHeader } from "@/components/ui/page-header";
import { GpsForm, EvaluasiTimeForm, PresensiTimeForm, TasmiLockForm, TentangCard } from "./pengaturan-forms";

export const metadata = { title: "Pengaturan" };

export default function PengaturanPage() {
  return (
    <>
      <PageHeader
        title="Pengaturan Sistem"
        subtitle="Atur lokasi GPS, waktu presensi, jadwal evaluasi, dan akses ujian Tasmi’"
      />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <GpsForm />
        </div>
        <PresensiTimeForm />
        <EvaluasiTimeForm />
        <TasmiLockForm />
        <TentangCard />
      </div>
    </>
  );
}
