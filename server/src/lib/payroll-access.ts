import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";

const keyPattern = /^[\da-f]{64}$/i;

export const requirePayrollService: RequestHandler = (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  const key = process.env.TAHFIDZ_PAYROLL_SHARED_KEY?.trim() ?? "";
  const portalKey = process.env.TAHFIDZ_PORTAL_SHARED_KEY?.trim() ?? "";
  if (!keyPattern.test(key) || key.toLowerCase() === portalKey.toLowerCase()) {
    return res.status(503).json({ error: "Integrasi payroll belum dikonfigurasi." });
  }
  const incoming = /^Bearer ([\da-f]{64})$/i.exec(req.get("authorization") ?? "")?.[1];
  if (!incoming || !timingSafeEqual(Buffer.from(incoming, "hex"), Buffer.from(key, "hex"))) {
    return res.status(401).json({ error: "Integrasi tidak diizinkan." });
  }
  next();
};
