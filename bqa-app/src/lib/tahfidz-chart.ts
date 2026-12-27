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

// Derive adjacent arcs from counts, avoiding gaps from rounded percentages.
export function distributionStops(items: { total: number; color: string }[]) {
  const total = items.reduce((sum, item) => sum + item.total, 0);
  if (!total || items.some(item => !Number.isSafeInteger(item.total) || item.total < 0)) return [];
  let offset = 0;
  return items.map(item => {
    const start = offset;
    offset += item.total;
    return `${item.color} ${100 * start / total}% ${100 * offset / total}%`;
  });
}
