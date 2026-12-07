import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("guardian API uses exact NIS and verified identity, scopes data, and never invents progress", async () => {
  const folder = mkdtempSync(join(tmpdir(), "guardian-tahfidz-"));
  process.env.DB_PATH = join(folder, "dummy.db");
  const { createApp } = await import("../app");
  const { sqlite } = await import("../db");
  const { wibParts, wibDaysAgo } = await import("../lib/wib");
  const key = randomBytes(32).toString("hex");
  const today = wibParts().date;
  const earlier = wibDaysAgo(3);
  const future = wibDaysAgo(-20);
  const now = Math.floor(Date.now() / 1_000);
  const student = sqlite.prepare("INSERT INTO students (id,nis,name,gender,created_at) VALUES (?,?,?,?,?)");
  student.run("one", "0012", "Siswa  Fiktif", "L", now);
  student.run("two", "12", "Siswa Fiktif", "L", now);
  const ev = sqlite.prepare("INSERT INTO tahfidz_evaluations (id,date,session,student_id,status,notes,teacher_name,juz_completed,created_at) VALUES (?,?,'Subuh',?,'Tuntas','private fixture','Teacher',0,?)");
  ev.run("one-eval", today, "one", now);
  ev.run("other-eval", earlier, "two", now);
  ev.run("future-eval", future, "one", now);
  sqlite.prepare("INSERT INTO tahfidz_tasmi (id,date,student_id,type,score,predicate,passed,created_at) VALUES ('one-tasmi',?,'one','Pekanan',80,'Jayyid',1,?)").run(today, now);
  const server = createApp().listen(0, "127.0.0.1");
  try {
    await new Promise<void>(resolve => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const url = `http://127.0.0.1:${address.port}/api/integrations/guardian/student-summary`;
    const post = (body: unknown, bearer?: string) => fetch(url, { method: "POST",
      headers: { "content-type":"application/json", ...(bearer ? { authorization: "Bearer " + bearer } : {}) },
      body: JSON.stringify(body) });
    const exact = { nis: "0012", name: "siswa fiktif", gender: "L" };
    delete process.env.TAHFIDZ_PORTAL_SHARED_KEY;
    assert.equal((await post(exact)).status, 503);
    process.env.TAHFIDZ_PORTAL_SHARED_KEY = key;
    assert.equal((await post(exact)).status, 401);
    assert.equal((await post(exact, randomBytes(32).toString("hex"))).status, 401);
    for (const mismatch of [{...exact, nis: "012"}, {...exact, name:"Fiktif"}, {...exact,gender:"P"}]) {
      assert.equal((await post(mismatch, key)).status, 409);
    }
    const response = await post(exact, key);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const { data } = await response.json() as any;
    assert.equal(data.source, "tahfidz");
    assert.equal(data.asOf, today);
    assert.equal(data.juzCompleted, null);
    assert.deepEqual(data.evaluations.map((row: any) => row.id), ["one-eval"]);
    assert.ok(!("notes" in data.evaluations[0]) && !("teacherName" in data.evaluations[0]));
    assert.equal(data.lastTasmi.score, 80);
    assert.equal(data.weeklyTrend.length, 4);
    assert.equal(data.weeklyTrend.reduce((sum: number, row: any) => sum + row.evaluations, 0), 1);
    assert.equal(data.weeklyTrend.reduce((sum: number, row: any) => sum + row.tasmi, 0), 1);
    const other = await post({ ...exact, nis: "12" }, key);
    const otherSummary = (await other.json() as any).data;
    assert.deepEqual(otherSummary.evaluations.map((r: any) => r.id), ["other-eval"]);
    assert.equal(otherSummary.lastTasmi, null);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    sqlite.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
