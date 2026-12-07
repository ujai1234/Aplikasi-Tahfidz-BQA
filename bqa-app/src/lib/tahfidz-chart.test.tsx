import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TrenPekananChart } from "../components/dashboard/tren-pekanan-chart";
import { MetricBars } from "../components/dashboard/metric-bars";
import { countScale, trendChartModel } from "./tahfidz-chart";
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
 assert.match(html,/Pekan lengkap terakhir/);
 assert.match(html,/Titik ini tidak disambung ke garis tren/);
 assert.match(html,/\+2/);
 assert.match(html,/Lihat angka per pekan/);
 assert.equal(html.match(/vector-effect="non-scaling-stroke"/g)?.length,2);
 assert.match(renderToStaticMarkup(<TrenPekananChart weeks={rows.map(w=>({...w,evaluated:0,tested:0}))}/>),/Belum ada catatan/);
 assert.doesNotMatch(renderToStaticMarkup(<TrenPekananChart/>),/<svg/);
});

test("category bars share one zero-based scale and keep real zero visible",()=>{
 const html=renderToStaticMarkup(<MetricBars total={20} endpoint="20" items={[{name:"Tuntas",count:8},{name:"Belum dievaluasi",count:0}]}/>);
 assert.match(html,/width:40%/);
 assert.match(html,/width:0%/);
 assert.match(html,/Belum dievaluasi/);
 assert.equal(renderToStaticMarkup(<MetricBars total={0} endpoint="0" items={[]}/>),"");
});
