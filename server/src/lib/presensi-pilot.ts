import { isWithinWindow } from "./wib";

export const PILOT_FROM = "2026-12-07"; // Tanggal kalender WIB
export const LEGACY_RATE = 40_000;
export const PILOT_RATE = 20_000;

export type PresensiSlot = "Subuh" | "Maghrib";
export type PresensiDuty = "pengawasan" | "murojaah";

export function pilotDuty(day: number, slot: PresensiSlot): PresensiDuty | null {
  if ((day >= 1 && day <= 3) || (day === 4 && slot === "Subuh")) return "pengawasan";
  if ((day === 6 && slot === "Subuh") || (day === 0 && slot === "Maghrib")) return "murojaah";
  return null;
}

export function pilotSession(day: number, time: string, settings: Record<string, string>) {
  const subuh = pilotDuty(day, "Subuh");
  const maghrib = pilotDuty(day, "Maghrib");
  if (subuh && isWithinWindow(time, settings.presensi_subuh_mulai, settings.presensi_subuh_selesai)) {
    return { open: true, sesi: "Subuh" as const, reason: null };
  }
  if (maghrib && isWithinWindow(time, settings.presensi_maghrib_mulai, settings.presensi_maghrib_selesai)) {
    return { open: true, sesi: "Maghrib" as const, reason: null };
  }
  const reason = day === 5 ? "Jumat khusus setoran; presensi internal tidak dibuka."
    : day === 4 ? "Kamis: presensi hanya dibuka saat sesi Subuh."
    : day === 6 ? "Sabtu: presensi hanya dibuka saat murojaah Subuh."
    : day === 0 ? "Ahad: presensi hanya dibuka saat murojaah Maghrib."
    : "Di luar jadwal sesi Subuh dan Maghrib.";
  return { open: false, sesi: null, reason };
}

export function hasHalqah(halqah: string | null | undefined): boolean {
  const label = halqah?.trim();
  return !!label && label !== "-" && label !== "—";
}

export function attendanceHonor(date: string, slot: string, status: string, muqim: boolean): number {
  if (status !== "Hadir" || (slot !== "Subuh" && slot !== "Maghrib")) return 0;
  if (date < PILOT_FROM) return LEGACY_RATE;
  // Tanggal absensi sudah disimpan dalam WIB. Hitung hari dari tanggal itu, bukan jam server.
  const day = new Date(date + "T00:00:00Z").getUTCDay();
  return muqim && pilotDuty(day, slot) === "pengawasan" ? PILOT_RATE : 0;
}
