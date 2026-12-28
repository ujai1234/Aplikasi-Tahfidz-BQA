import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import Database from "better-sqlite3";

test("startup creates only one admin and never resets an existing account", t => {
  const dir = mkdtempSync(join(tmpdir(), "bqa-seed-"));
  const file = join(dir, "test.db");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  function seed(username: string) {
    execFileSync(process.execPath, ["--import", "tsx", "src/db/seed.ts"], {
      env: {
        ...process.env, DB_PATH: file, NODE_ENV: "test",
        SEED_ADMIN_USERNAME: username, SEED_ADMIN_PASSWORD: randomBytes(20).toString("hex"),
      },
      timeout: 30000,
      stdio: "pipe",
    });
  }
  seed("first");
  const db = new Database(file, { readonly: true });
  try {
    const users = db.prepare("SELECT username, role, password_hash FROM users");
    const initial = users.all();
    assert.equal(initial.length, 1);
    assert.deepEqual(db.prepare("SELECT username, role FROM users").get(), { username: "first", role: "Admin" });
    assert.equal(db.prepare("SELECT count(*) FROM students").pluck().get(), 0);
    seed("second");
    assert.ok(JSON.stringify(users.all()) === JSON.stringify(initial));
  } finally {
    db.close();
  }
});
