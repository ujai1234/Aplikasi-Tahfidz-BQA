export type Session = "Subuh" | "Maghrib";
export type Duty = "legacy" | "tahfidz" | "murojaah";
export const PILOT_HONOR = 20_000;
export const LEGACY_HONOR = 40_000;

export function validPilotDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

export function pilotDuty(day: number, session: Session): Exclude<Duty, "legacy"> | null {
  if (day >= 1 && day <= 3) return "tahfidz";
  if (day === 4 && session === "Subuh") return "tahfidz";
  if ((day === 6 && session === "Subuh") || (day === 0 && session === "Maghrib")) return "murojaah";
  return null;
}

export function dutyReason(day: number): string {
  if (day === 5) return "Jumat setoran khusus dengan penguji luar. Presensi internal tidak dibuka.";
  if (day === 4) return "Kamis hanya ada sesi pagi.";
  if (day === 6) return "Sabtu hanya ada murojaah pagi (tugas rutin).";
  if (day === 0) return "Ahad hanya ada murojaah malam (tugas rutin).";
  return "Di luar jam presensi.";
}

export function recordedHonor(duty: Duty, status: string, muqim: boolean): number {
  if (status !== "Hadir") return 0;
  if (duty === "legacy") return LEGACY_HONOR;
  return duty === "tahfidz" && muqim ? PILOT_HONOR : 0;
}

export function honorForRow(row: { tanggal: string; status: string; dutyType: Duty | null; honorAmount: number | null }, pilotFrom: string | undefined) {
  if (row.status !== "Hadir") return { honor: 0, routine: false, needsReview: false };
  const pilotPeriod = !!pilotFrom && row.tanggal >= pilotFrom;
  // Late configuration can leave legacy rows with the old rate inside the pilot.
  if (pilotPeriod && row.dutyType === "legacy") return { honor: 0, routine: false, needsReview: true };
  if (row.dutyType && row.honorAmount !== null) {
    return { honor: row.honorAmount, routine: row.dutyType === "murojaah", needsReview: false };
  }
  if (pilotPeriod) return { honor: 0, routine: false, needsReview: true };
  return { honor: LEGACY_HONOR, routine: false, needsReview: false };
}
