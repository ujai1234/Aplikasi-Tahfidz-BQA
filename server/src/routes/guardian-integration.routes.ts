import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { and, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { dataSantri, dataTasmi, masterSantri } from "../db/schema";
import { wibParts } from "../lib/wib";

export const guardianIntegrationRouter = Router();
const identity = z.object({
  nis: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(200),
  gender: z.enum(["L", "P"]),
}).strict();
const normalizeName = (name: string) => name.normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("id-ID");
const secretPattern = /^[\da-f]{64}$/i;

function shiftDay(day: string, n: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

guardianIntegrationRouter.post("/student-summary", (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const secret = process.env.TAHFIDZ_PORTAL_SHARED_KEY?.trim() ?? "";
  if (!secretPattern.test(secret)) return res.status(503).json({ error: "Integrasi wali belum dikonfigurasi." });
  const auth = req.get("authorization") ?? "";
  const incoming = /^Bearer ([\da-f]{64})$/i.exec(auth)?.[1];
  if (!incoming || !timingSafeEqual(Buffer.from(incoming, "hex"), Buffer.from(secret, "hex"))) {
    return res.status(401).json({ error: "Integrasi tidak diizinkan." });
  }
  const parsed = identity.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Identitas santri tidak valid." });

  const { nis, name, gender } = parsed.data;
  const matches = db.select({ id: masterSantri.id, name: masterSantri.nama, gender: masterSantri.jenisKelamin })
    .from(masterSantri).where(eq(masterSantri.nis, nis)).limit(2).all();
  if (matches.length !== 1 || normalizeName(matches[0].name) !== normalizeName(name) || matches[0].gender !== gender) {
    return res.status(409).json({ error: "Data santri belum cocok antara HRIS dan Tahfidz." });
  }

  const studentId = matches[0].id;
  const today = wibParts();
  const monday = shiftDay(today.date, -((today.day + 6) % 7));
  const weeklyTrend = Array.from({ length: 4 }, (_, i) => {
    const weekStart = shiftDay(monday, (i - 3) * 7);
    const weekEnd = i === 3 ? today.date : shiftDay(weekStart, 6);
    const evaluations = db.select({ value: count() }).from(dataSantri)
      .where(and(eq(dataSantri.santriId, studentId), gte(dataSantri.tanggal, weekStart), lte(dataSantri.tanggal, weekEnd))).get()?.value ?? 0;
    const tasmi = db.select({ value: count() }).from(dataTasmi)
      .where(and(eq(dataTasmi.santriId, studentId), gte(dataTasmi.tanggal, weekStart), lte(dataTasmi.tanggal, weekEnd))).get()?.value ?? 0;
    return { weekStart, evaluations, tasmi };
  });

  // The daily workflow writes 0 as a placeholder, not a measured cumulative value.
  const recordedJuz = sql<number | null>`CASE WHEN ${dataSantri.juzCompleted} BETWEEN 1 AND 30 THEN ${dataSantri.juzCompleted} ELSE NULL END`;
  const evaluationScope = and(eq(dataSantri.santriId, studentId), lte(dataSantri.tanggal, today.date));
  const evaluations = db.select({
    id: dataSantri.id, date: dataSantri.tanggal, session: dataSantri.sesi,
    status: dataSantri.statusCapaian, juzCompleted: recordedJuz,
  }).from(dataSantri).where(evaluationScope)
    .orderBy(desc(dataSantri.tanggal), desc(dataSantri.createdAt), desc(dataSantri.id)).limit(30).all();
  const lastTasmi = db.select({
    date: dataTasmi.tanggal, type: dataTasmi.jenisTasmi, score: dataTasmi.nilai, predicate: dataTasmi.predikat, passed: dataTasmi.statusKelulusan,
  }).from(dataTasmi).where(and(eq(dataTasmi.santriId, studentId), lte(dataTasmi.tanggal, today.date)))
    .orderBy(desc(dataTasmi.tanggal), desc(dataTasmi.createdAt), desc(dataTasmi.id)).limit(1).get() ?? null;
  const juzCompleted = db.select({ value: recordedJuz }).from(dataSantri)
    .where(and(evaluationScope, gte(dataSantri.juzCompleted, 1), lte(dataSantri.juzCompleted, 30)))
    .orderBy(desc(dataSantri.tanggal), desc(dataSantri.createdAt), desc(dataSantri.id)).limit(1).get()?.value ?? null;

  res.json({ data: { source: "tahfidz", asOf: today.date, juzCompleted,
    lastEvaluation: evaluations[0] ?? null, lastTasmi, weeklyTrend, evaluations } });
});
