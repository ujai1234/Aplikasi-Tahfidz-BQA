import type { DashboardTrendWeek } from "./api";

export function countScale(maximum: number) {
  const raw = Math.max(1, maximum) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, ([1, 2, 5, 10].find(v => v * power >= raw) ?? 10) * power);
  const limit = Math.max(step, Math.ceil(maximum / step) * step);
  return { limit, ticks: Array.from({ length: Math.round(limit / step) + 1 }, (_, index) => index * step) };
}

export function trendChartModel(weeks: DashboardTrendWeek[]) {
  const complete = weeks.filter(week => !week.partial);
  const lastComplete = complete.at(-1);
  const priorComplete = complete.at(-2);
  const comparable = lastComplete && priorComplete && (Date.parse(lastComplete.start) - Date.parse(priorComplete.start) === 7 * 86400000);
  const changes = comparable ? {
    evaluated: lastComplete.evaluated - priorComplete.evaluated,
    tested: lastComplete.tested - priorComplete.tested,
  } : undefined;
  return { lastComplete, changes, ...countScale(Math.max(0, ...weeks.flatMap(w => [w.evaluated, w.tested]))) };
}
