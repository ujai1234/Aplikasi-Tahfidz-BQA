import { once } from "node:events";
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("Tahfidz docs reject stale administrator claims and guard every asset", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tah-docs-"));
  process.env.DB_PATH = join(dir, "empty.db");
  delete process.env.API_DOCS_ENABLED;
  const { sqlite } = await import("../db");
  const { createApp } = await import("../app");
  const { signToken } = await import("../lib/auth");
  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const token = signToken({
    id: 1,
    username: "fixture",
    nama: "Simulasi",
    role: "Admin",
    halqah: null,
  });
  const request = (path: string, auth = true) =>
    fetch(
      "http://127.0.0.1:" +
        (server.address() as AddressInfo).port +
        "/api/docs/" +
        path,
      { headers: auth ? { Authorization: "Bearer " + token } : {} },
    );
  assert.equal((await request("tahfidz")).status, 404);
  process.env.API_DOCS_ENABLED = "true";
  process.env.NODE_ENV = "production";
  const specPath = "tahfidz/openapi.json";
  assert.equal((await request(specPath)).status, 403);
  sqlite
    .prepare(
      "INSERT INTO users (id,username,nama,password_hash,role,created_at,updated_at) VALUES (1,'fixture','Simulasi','-','Admin','2026','2026')",
    )
    .run();
  for (const path of [
    "tahfidz",
    specPath,
    "swagger-ui.css",
    "swagger-ui-bundle.js",
  ]) {
    assert.equal((await request(path, false)).status, 401);
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control")!, /no-store/);
    await response.arrayBuffer();
  }
  const spec = (await (await request(specPath)).json()) as {
    openapi: string;
    paths: Record<string, { post: { requestBody: unknown } }>;
  };
  assert.equal(spec.openapi, "3.1.0");
  assert.ok(spec.paths["/api/evaluasi"].post.requestBody);
  assert.equal(spec.paths["/api/finance/trend"], undefined);
  assert.match(
    await (await request("tahfidz")).text(),
    /supportedSubmitMethods:\[\]/,
  );
  sqlite.exec("UPDATE users SET status='Nonaktif'");
  assert.equal((await request(specPath)).status, 403);
  sqlite.exec("UPDATE users SET status='Aktif',role='Ustadz'");
  assert.equal((await request("swagger-ui.css")).status, 403);
});
