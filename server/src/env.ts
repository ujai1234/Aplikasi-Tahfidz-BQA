import { validPilotDate } from "./lib/attendance-policy";
import "dotenv/config";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Environment variable ${name} wajib diisi (lihat .env.example)`);
  }
  return value;
}

const dbPath = required("DB_PATH", "./data/bqa.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

function authSecret(name: string): string {
  const configured = process.env[name]?.trim();
  if (configured && configured.length >= 32) return configured;
  if (configured) {
    console.warn(`${name} terlalu pendek. Menggunakan rahasia yang dibuat server.`);
  }

  const secretPath = path.join(path.dirname(dbPath), `${path.basename(dbPath)}.${name.toLowerCase()}.v2`);
  if (!fs.existsSync(secretPath)) {
    const tempPath = `${secretPath}.${randomBytes(12).toString("hex")}.tmp`;
    fs.writeFileSync(tempPath, randomBytes(48).toString("hex"), { mode: 0o600, flag: "wx" });
    try {
      fs.linkSync(tempPath, secretPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    } finally {
      fs.unlinkSync(tempPath);
    }
  }
  return fs.readFileSync(secretPath, "utf8").trim();
}

const pilotFrom = process.env.TAHFIDZ_PILOT_FROM?.trim() || undefined;
if (pilotFrom && !validPilotDate(pilotFrom)) throw new Error("TAHFIDZ_PILOT_FROM harus tanggal valid YYYY-MM-DD");
const configuredMuqim = (process.env.TAHFIDZ_MUQIM_IDS ?? "").split(",").map(v => v.trim()).filter(Boolean);
if (configuredMuqim.some(v => !/^[1-9]\d*$/.test(v) || !Number.isSafeInteger(Number(v)))) {
  throw new Error("TAHFIDZ_MUQIM_IDS harus berisi ID akun numerik yang valid");
}
if (pilotFrom && !configuredMuqim.length) throw new Error("Daftar muqim wajib diisi sebelum pilot diaktifkan");

export const env = {
  TAHFIDZ_PILOT_FROM: pilotFrom,
  TAHFIDZ_MUQIM_IDS: new Set(configuredMuqim.map(Number)),
  HRIS_API_KEY: process.env.TAHFIDZ_PAYROLL_API_KEY?.trim() || undefined,
  PORT: Number(process.env.PORT ?? 4000),
  JWT_SECRET: authSecret("JWT_SECRET"),
  BETTER_AUTH_SECRET: authSecret("BETTER_AUTH_SECRET"),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? "5m",
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? "https://tahfidz.baitulquranalikhwan.cloud,http://localhost:3000,http://localhost:3001,http://localhost:3002,http://localhost:5173,http://localhost:5174,http://127.0.0.1:3000,http://127.0.0.1:3001,http://127.0.0.1:5173",
  DB_PATH: dbPath,
};

