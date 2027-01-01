import { docsRouter } from "./lib/docs-router";
import { requireAdmin } from "./middleware/auth";
import { db } from "./db";
import { users } from "./db/schema";
import { eq } from "drizzle-orm";
import express from "express";
import cors from "cors";
import { ZodError } from "zod";
import { env } from "./env";
import { HttpError } from "./lib/errors";
import { authRouter } from "./routes/auth.routes";
import { auth } from "./lib/auth";
import { toNodeHandler } from "better-auth/node";
import { usersRouter } from "./routes/users.routes";
import { santriRouter } from "./routes/santri.routes";
import { evaluasiRouter } from "./routes/evaluasi.routes";
import { absensiRouter } from "./routes/absensi.routes";
import { tasmiRouter } from "./routes/tasmi.routes";
import { settingsRouter } from "./routes/settings.routes";
import { dashboardRouter } from "./routes/dashboard.routes";
import { backupRouter } from "./routes/backup.routes";
import { payrollRouter } from "./routes/payroll.routes";
import { guardianIntegrationRouter } from "./routes/guardian-integration.routes";

export function createApp() {
  const app = express();

  app.use(cors({ origin: env.CORS_ORIGIN.split(",").map((o) => o.trim()) }));
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    res.set("X-Content-Type-Options", "nosniff");
    next();
  });
  app.use(express.json({ limit: "1mb" }));

  app.use((req, _res, next) => {
    const time = new Date().toISOString();
    console.log(`[${time}] ${req.method} ${req.path}`);
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", app: "BQA Tahfidz API", time: new Date().toISOString() });
  });

  app.use("/api/docs", docsRouter(...requireAdmin, (req, res, next) => {
    // Recheck revocation even if the JWT was issued before the role changed.
    const current = db.select({ role: users.role, status: users.status })
      .from(users).where(eq(users.id, req.user!.id)).get();
    if (current?.role !== "Admin" || current.status !== "Aktif") {
      res.status(403).json({ error: "Khusus administrator aktif." });
      return;
    }
    next();
  }));

  app.use("/api/auth", authRouter);
  
  // Better Auth
  app.all("/api/better-auth/*", toNodeHandler(auth));
  app.use("/api/users", usersRouter);
  app.use("/api/santri", santriRouter);
  app.use("/api/evaluasi", evaluasiRouter);
  app.use("/api/absensi", absensiRouter);
  app.use("/api/tasmi", tasmiRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/backup", backupRouter);
  // Endpoint khusus untuk integrasi HRIS Payroll
  app.use("/api/payroll", payrollRouter);
  app.use("/api/integrations/guardian", guardianIntegrationRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Endpoint tidak ditemukan" });
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      if (err instanceof ZodError) {
        res.status(400).json({
          error: "Validasi gagal",
          details: err.flatten().fieldErrors,
        });
        return;
      }
      const code = err instanceof Error && "code" in err ? String(err.code) : "";
      if (code.startsWith("SQLITE_BUSY") || code.startsWith("SQLITE_LOCKED")) {
        res.set("Retry-After", "3").status(503).json({ error: "Database sedang sibuk. Tunggu sebentar lalu coba lagi." });
        return;
      }
      if (err instanceof SyntaxError && "status" in err && err.status === 400) {
        res.status(400).json({ error: "Format permintaan tidak valid." });
        return;
      }
      console.error("[error]", _req.method, _req.path, code || "internal");
      res.status(500).json({ error: "Terjadi kesalahan internal server" });
    }
  );

  return app;
}
