import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDashboardTrend, dashboardTrendCutoff } from "../lib/dashboard-trend";

test("trend uses four Monday-Sunday weeks and clamps future or partial periods", () => {
  assert.equal(dashboardTrendCutoff("2026-12-07", { month: "2024-02", year: 2024 }), "2024-02-29");
  assert.equal(dashboardTrendCutoff("2026-12-07", { year: 2025 }), "2025-12-31");
  assert.equal(dashboardTrendCutoff("2026-12-07", { weekEnd: "2026-12-13" }), "2026-12-07");
  assert.equal(dashboardTrendCutoff("2026-12-07", { targetDate: "2026-11-30" }), "2026-11-30");
  const make = (tanggal: string, santriId = "a") => ({ tanggal, santriId });
  const weeks = buildDashboardTrend("2026-12-07",[
    make("2026-11-15"), make("2026-11-16"), make("2026-11-18","legacy-a"),
    make("2026-11-25","b"), make("2026-12-06"), make("2026-12-07","foreign"),
    make("2026-12-07"), make("2026-12-08","b"), make("2026-11-31"),
  ],[make("2026-12-06"),make("2026-12-07"),make("2026-12-07","legacy-a")], id => ({a:"a",b:"b","legacy-a":"a"} as Record<string,string>)[id] ?? null);
  assert.deepEqual(weeks.map(w => [w.start,w.evaluated,w.tested,w.partial]), [
    ["2026-11-16",1,0,false],["2026-11-23",1,0,false],["2026-11-30",1,1,false],["2026-12-07",1,1,true],
  ]);
  assert.equal(weeks[3].end,"2026-12-13");
  assert.equal(weeks[3].cutoff,"2026-12-07");
});
