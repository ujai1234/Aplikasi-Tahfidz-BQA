import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TrenPekananChart } from "../components/dashboard/tren-pekanan-chart";
import { CompositionPie } from "../components/dashboard/composition-pie";
import { PersentaseTargetChart } from "../components/dashboard/persentase-target-chart";
import { RekapTasmiChart } from "../components/dashboard/rekap-tasmi-chart";
import { MetricBars } from "../components/dashboard/metric-bars";
import { countScale, distributionStops, trendChartModel } from "./tahfidz-chart";
import type { DashboardTrendWeek } from "./api";

const rows: DashboardTrendWeek[] = [
  { start:"2026-11-23", end:"2026-11-29", cutoff:"2026-11-29", partial:false, evaluated:7, tested:1 },
  { start:"2026-11-30", end:"2026-12-06", cutoff:"2026-12-06", partial:false, evaluated:9, tested:1 },
  { start:"2026-12-07", end:"2026-12-13", cutoff:"2026-12-07", partial:true, evaluated:0, tested:0 },
];

test("line chart compares only complete weeks, exposes labels and marks a partial week",()=>{
 const model=trendChartModel(rows);
 assert.equal(model.lastComplete?.start,"2026-11-30");
 assert.deepEqual(model.changes,{evaluated:2,tested:0});
 assert.deepEqual(countScale(9),{limit:10,ticks:[0,5,10]});
 const html=renderToStaticMarkup(<TrenPekananChart weeks={rows}/>);
 assert.match(html,/Pekan mulai \(WIB\)/);
 assert.match(html,/Pekan lengkap terakhir/);
 assert.match(html,/Pekan berjalan s.d./);
 assert.match(html,/\+2/);
 assert.match(html,/Lihat angka per pekan/);
 assert.equal(html.match(/vector-effect="non-scaling-stroke"/g)?.length,2);
 assert.match(renderToStaticMarkup(<TrenPekananChart weeks={rows.map(w=>({...w,evaluated:0,tested:0}))}/>),/Belum ada catatan/);
 assert.doesNotMatch(renderToStaticMarkup(<TrenPekananChart/>),/<svg/);
});

test("category bars share one zero-based scale and keep real zero visible",()=>{
 const html=renderToStaticMarkup(<MetricBars total={20} items={[{name:"Tuntas",count:8},{name:"Belum dievaluasi",count:0}]}/>);
 assert.match(html,/width:40%/);
 assert.match(html,/width:0%/);
 assert.match(html,/Belum dievaluasi/);
 assert.equal(renderToStaticMarkup(<MetricBars total={0} items={[]}/>),"");
});

test("donut shows labeled shares and handles empty and full data", () => {
 const view = (yes: number, no: number) => renderToStaticMarkup(<CompositionPie
   primary={{ label: "Sudah", count: yes }} remainder={{ label: "Belum", count: no }}/>);
 assert.match(view(1, 7), /12,5%/);
 assert.match(view(1, 7), /87,5%/);
 assert.match(view(1, 7), /<path/);
 assert.equal(view(1, 7).match(/<polyline/g)?.length,2);
 assert.match(view(0, 4), /100%/);
 assert.doesNotMatch(view(0, 4), /<path|<polyline/);
 assert.doesNotMatch(view(4, 0), /<path|<polyline/);
 assert.equal(view(4, 0).match(/<circle/g)?.length, 2);
 assert.match(view(0, 0), /Belum ada data/);
 assert.doesNotMatch(view(0, 0), /<svg/);
 assert.doesNotMatch(view(2, -1), /<svg/);
});

test("status shares use all active students and Tasmi bars use only tested students", () => {
 const evaluation = renderToStaticMarkup(<PersentaseTargetChart view="comparison" totalSantri={8} evaluated={2}
  data={[{ name:"Tuntas target", count:1, percent:13, color:"" }]}/>);
 assert.match(evaluation, /12,5%/);
 assert.match(evaluation, /width:12.5%/);
 const tasmi = renderToStaticMarkup(<RekapTasmiChart tested={12} data={[{ name:"Mumtaz", count:6 }]}/>);
 assert.match(tasmi, /12 santri diuji/);
 assert.match(tasmi, /width:50%/);
 assert.doesNotMatch(tasmi, /75%/);
 const pending = renderToStaticMarkup(<RekapTasmiChart tested={0}/>);
 assert.match(pending, /Belum ada hasil Tasmi/);
 assert.doesNotMatch(pending, /predikat-count-bars/);
});

test("dashboard KPI uses written sessions and real coverage; missing Tasmi does not render zero percent", async () => {
 const { OverviewKpis } = await import("../components/dashboard/overview-kpis");
 const stats = { totalSantri:8, evaluatedCount:2, belumEvaluasi:6, tuntas:1, sedang:1, recovery:0,
  presensiHadir:1, presensiTotal:1, presensiSubuh:3, presensiMaghrib:4, lulusTasmiPercent:null };
 const html=renderToStaticMarkup(<OverviewKpis stats={stats} scope="Halqah 1" supervisor={false}/>);
 assert.match(html,/25%/);
 assert.match(html,/Presensi saya/);
 assert.match(html,/>7<\/dd>/);
 assert.match(html,/Belum ada hasil valid/);
 assert.match(html,/>—<\/dd>/);
 assert.doesNotMatch(html,/>0%/);
});

test("composition and comparison can be placed in separate dashboard panels", () => {
 const data=[{name:"Tuntas target",count:2,percent:25,color:"#0f766e"}];
 const composition=renderToStaticMarkup(<PersentaseTargetChart view="composition" data={data} evaluated={2} totalSantri={8}/>);
 assert.match(composition,/r="47"/);
 assert.match(composition,/75%/);
 assert.doesNotMatch(composition,/Tuntas target/);
 const comparison=renderToStaticMarkup(<PersentaseTargetChart view="comparison" data={data} evaluated={2} totalSantri={8}/>);
 assert.doesNotMatch(comparison,/Sudah vs belum dievaluasi/);
 assert.match(comparison,/width:25%/);
});

test("tinted areas and lines only span adjacent complete weeks", () => {
 const chart=renderToStaticMarkup(<TrenPekananChart weeks={rows}/>);
 assert.equal(chart.match(/<linearGradient/g)?.length, 2);
 assert.equal(chart.match(/vector-effect="non-scaling-stroke"/g)?.length, 2);
 assert.equal(chart.match(/data-partial="true"/g)?.length, 2);
 assert.match(chart,/stroke-dasharray="6 4"/);
 assert.match(chart,/Evaluasi: 9 · Tasmi’: 1 santri/);
 assert.match(chart,/M [\d.]+ 67.5 C [^"]+ 36.5"/);
 const gap=renderToStaticMarkup(<TrenPekananChart weeks={[rows[0], {...rows[2], partial:false, evaluated:3}]}/>);
 assert.doesNotMatch(gap,/vector-effect="non-scaling-stroke"/);
 assert.doesNotMatch(gap,/fill="url\(#/);
 assert.doesNotMatch(gap,/vs sebelumnya/);
});

test("halqah distribution uses cumulative boundaries and handles empty data", () => {
  const parts = [2, 1, 5].map((total, i) => ({ total, color: ["red", "gold", "teal"][i] }));
  assert.deepEqual(distributionStops(parts), ["red 0% 25%", "gold 25% 37.5%", "teal 37.5% 100%"]);
  assert.deepEqual(distributionStops([{ total: 0, color: "red" }]), []);
  assert.deepEqual(distributionStops([{ total: -1, color: "red" }]), []);
});

test("weekly picker exposes a button per week and selects the newest", () => {
  const html = renderToStaticMarkup(<TrenPekananChart weeks={rows} />);
  assert.equal(html.match(/aria-pressed=/g)?.length, rows.length);
  assert.match(html, /aria-pressed="true">7 Des/);
});
