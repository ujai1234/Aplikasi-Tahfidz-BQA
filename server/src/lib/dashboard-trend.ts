type TrendRecord = { tanggal: string; santriId: string };
export type DashboardTrendWeek = { start: string; end: string; cutoff: string; partial: boolean; evaluated: number; tested: number };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const offset = (day: string, days: number) => {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return iso(date);
};
export function dashboardTrendCutoff(today: string, option: { targetDate?: string | null; weekEnd?: string | null; month?: string | null; year?: number | null }) {
  let end = option.targetDate || option.weekEnd || today;
  if (option.month) {
    const [year, month] = option.month.split("-").map(Number);
    end = iso(new Date(Date.UTC(year, month, 0)));
  } else if (option.year) end = `${option.year}-12-31`;
  return end < today ? end : today;
}
export function buildDashboardTrend(
  cutoff: string,
  evaluations: TrendRecord[],
  exams: TrendRecord[],
  resolveActiveId: (value: string) => string | null,
): DashboardTrendWeek[] {
  const day = new Date(cutoff + "T00:00:00Z").getUTCDay();
  const monday = offset(cutoff, -(day + 6) % 7);
  const bins = Array.from({ length: 4 }, (_, i) => {
    const start = offset(monday, (i - 3) * 7), end = offset(start, 6);
    return { start, end, cutoff: end < cutoff ? end : cutoff, partial: end > cutoff,
      evaluated: new Set<string>(), tested: new Set<string>() };
  });
  for (const [rows, key] of [[evaluations, "evaluated"], [exams, "tested"]] as const) {
    for (const { tanggal, santriId } of rows) {
      if (tanggal < bins[0].start || tanggal > cutoff || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) continue;
      const date = new Date(tanggal + "T00:00:00Z");
      if (!Number.isFinite(date.valueOf()) || iso(date) !== tanggal) continue;
      const id = resolveActiveId(santriId);
      if (!id) continue;
      bins.find(b => tanggal >= b.start && tanggal <= b.cutoff)?.[key].add(id);
    }
  }
  return bins.map(b => ({...b, evaluated: b.evaluated.size, tested: b.tested.size}));
}
