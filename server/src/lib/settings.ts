import { eq } from "drizzle-orm";
import { PILOT_FROM, pilotDuty, pilotSession, type PresensiSlot } from "./presensi-pilot";
import { db } from "../db";
import { settings } from "../db/schema";
import { wibParts, isWithinWindow, haversineMeter } from "./wib";

export const SETTING_DEFAULTS: Record<string, string> = {
  gps_radius_meter: "200",
  gps_latitude: "-6.1286195",
  gps_longitude: "106.9648116",
  presensi_subuh_mulai: "04:30",
  presensi_subuh_selesai: "06:00",
  presensi_maghrib_mulai: "18:00",
  presensi_maghrib_selesai: "20:00",
  presensi_jumat_mulai: "04:30",
  presensi_jumat_selesai: "21:00",
  evaluasi_subuh_mulai: "05:00",
  evaluasi_subuh_selesai: "07:00",
  evaluasi_maghrib_mulai: "18:30",
  evaluasi_maghrib_selesai: "20:30",
  tasmi_unlock_periodic: "0",
};

export const SETTING_KEYS = Object.keys(SETTING_DEFAULTS);

export type AppSettings = Record<string, string>;

export function getSettings(): AppSettings {
  const rows = db.select().from(settings).all();
  const merged: AppSettings = { ...SETTING_DEFAULTS };
  for (const row of rows) {
    merged[row.key] = row.value;
  }
  return merged;
}

export function setSetting(key: string, value: string): void {
  db.insert(settings)
    .values({ key, value, updatedAt: wibParts().timestamp })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedAt: wibParts().timestamp },
    })
    .run();
}

export function resolvePresensiSession(now = wibParts(), s = getSettings()): {
  open: boolean;
  sesi: "Subuh" | "Maghrib" | null;
  reason: string | null;
} {
  if (now.date >= PILOT_FROM) return pilotSession(now.day, now.time, s);

  if (now.day === 0 || now.day === 6) {
    return { open: false, sesi: null, reason: "Sabtu & Minggu libur — presensi tidak dibuka" };
  }

  if (now.day === 5) {
    if (isWithinWindow(now.time, s.presensi_jumat_mulai, s.presensi_jumat_selesai)) {
      return {
        open: true,
        sesi: now.time < "12:00" ? "Subuh" : "Maghrib",
        reason: null,
      };
    }
    return {
      open: false,
      sesi: null,
      reason: `Di luar sesi khusus Jumat (${s.presensi_jumat_mulai}–${s.presensi_jumat_selesai} WIB)`,
    };
  }

  if (isWithinWindow(now.time, s.presensi_subuh_mulai, s.presensi_subuh_selesai)) {
    return { open: true, sesi: "Subuh", reason: null };
  }
  if (isWithinWindow(now.time, s.presensi_maghrib_mulai, s.presensi_maghrib_selesai)) {
    return { open: true, sesi: "Maghrib", reason: null };
  }
  return {
    open: false,
    sesi: null,
    reason: `Di luar jadwal sesi — Subuh ${s.presensi_subuh_mulai}–${s.presensi_subuh_selesai}, Maghrib ${s.presensi_maghrib_mulai}–${s.presensi_maghrib_selesai} WIB`,
  };
}

const SLOT_ORDER = ["Subuh", "Maghrib"] as const;
const HARI = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function presensiSlots(date: string, day: number, settings: AppSettings) {
  return SLOT_ORDER.flatMap((sesi) => {
    const duty = date >= PILOT_FROM ? pilotDuty(day, sesi) : (day >= 1 && day <= 5 ? "pengawasan" : null);
    if (!duty) return [];
    const key = sesi.toLowerCase();
    const isLegacyFriday = date < PILOT_FROM && day === 5;
    const mulai = isLegacyFriday
      ? (sesi === "Subuh" ? settings.presensi_jumat_mulai : maxTime("12:00", settings.presensi_jumat_mulai))
      : settings[`presensi_${key}_mulai`];
    const selesai = isLegacyFriday
      ? (sesi === "Subuh" ? minTime("11:59", settings.presensi_jumat_selesai) : settings.presensi_jumat_selesai)
      : settings[`presensi_${key}_selesai`];
    return mulai <= selesai ? [{ sesi, duty, mulai, selesai }] : [];
  }).sort((a, b) => a.mulai.localeCompare(b.mulai));
}

function minTime(a: string, b: string) { return a < b ? a : b; }
function maxTime(a: string, b: string) { return a > b ? a : b; }

export function presensiDisplay(now = wibParts(), settings = getSettings()) {
  const current = resolvePresensiSession(now, settings);
  const slots = presensiSlots(now.date, now.day, settings);
  const label = (slot: (typeof slots)[number]) =>
    slot.duty === "murojaah" ? `Murojaah ${slot.sesi}` : `Sesi ${slot.sesi}`;
  if (current.open) {
    const active = slots.find(({ sesi }) => sesi === current.sesi);
    return {
      current, slots,
      message: `Dibuka: ${active ? label(active) : `Sesi ${current.sesi}`} sedang berlangsung.`,
    };
  }

  for (let offset = 0; offset <= 7; offset++) {
    const date = new Date(`${now.date}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    const candidate = wibParts(date);
    const next = presensiSlots(candidate.date, candidate.day, settings)
      .find((slot) => offset > 0 || slot.mulai > now.time);
    if (next) {
      const dayLabel = offset === 0
        ? "hari ini"
        : `${HARI[candidate.day]}, ${new Intl.DateTimeFormat("id-ID", {
          day: "numeric", month: "long", timeZone: "UTC",
        }).format(date)}`;
      return {
        current, slots,
        message: `Ditutup. Berikutnya: ${label(next)} ${dayLabel} (${next.mulai}–${next.selesai} WIB).`,
      };
    }
  }
  return { current, slots, message: `Ditutup: ${current.reason ?? "Tidak ada sesi yang dijadwalkan."}` };
}

export function checkEvaluasiWindow(sesi: PresensiSlot, now = wibParts(), s = getSettings()) {
  const scheduled = now.date >= PILOT_FROM
    ? pilotDuty(now.day, sesi) === "pengawasan"
    : now.day >= 1 && now.day <= 4;
  const key = sesi.toLowerCase();
  const mulai = s[`evaluasi_${key}_mulai`];
  const selesai = s[`evaluasi_${key}_selesai`];

  if (!scheduled) {
    const reason = now.day === 5 ? "Jumat khusus setoran; evaluasi harian tidak dijadwalkan."
      : (now.day === 0 || now.day === 6) ? "Akhir pekan khusus murojaah; evaluasi harian tidak dijadwalkan."
      : "Kamis hanya ada evaluasi sesi Subuh.";
    return { scheduled, mulai, selesai, open: false, reason };
  }
  if (!isWithinWindow(now.time, mulai, selesai)) {
    return { scheduled, mulai, selesai, open: false, reason: `Sesi ${sesi} dibuka pukul ${mulai}–${selesai} WIB` };
  }
  return { scheduled, mulai, selesai, open: true, reason: null };
}

export function jarakDariPesantren(
  latitude: number,
  longitude: number,
  accuracy?: number | null
): {
  jarakMeter: number;
  effectiveJarakMeter: number;
  radiusMeter: number;
  dalamRadius: boolean;
  accuracyDiscount: number;
} {
  const s = getSettings();
  const radiusMeter = Number(s.gps_radius_meter);
  const jarakMeter = haversineMeter(
    latitude,
    longitude,
    Number(s.gps_latitude),
    Number(s.gps_longitude)
  );

  // Toleransi akurasi hingga 80 meter untuk deviasi gedung/indoor/atap masjid/asrama
  const MAX_ACCURACY_DISCOUNT = 80;
  const accuracyDiscount = accuracy != null && accuracy > 0
    ? Math.min(Math.round(accuracy), MAX_ACCURACY_DISCOUNT)
    : 0;

  const effectiveJarakMeter = Math.max(0, jarakMeter - accuracyDiscount);

  return {
    jarakMeter,
    effectiveJarakMeter,
    radiusMeter,
    dalamRadius: effectiveJarakMeter <= radiusMeter,
    accuracyDiscount,
  };
}

export function checkTasmiWindow(
  jenisTasmi: "Pekanan" | "Per 3 Bulan" | "Per 6 Bulan",
  userRole?: string,
  now = wibParts()
): { open: boolean; reason: string | null } {
  const s = getSettings();
  const isFriday = now.day === 5;
  const isPeriodic = jenisTasmi === "Per 3 Bulan" || jenisTasmi === "Per 6 Bulan";

  if (isFriday) {
    return { open: true, reason: null };
  }

  if (userRole === "Admin") {
    return { open: true, reason: null };
  }

  if (!isPeriodic) {
    return {
      open: false,
      reason: "Input Ujian Tasmi' Pekanan hanya dibuka pada hari Jumat.",
    };
  }

  if (s.tasmi_unlock_periodic === "1") {
    return { open: true, reason: null };
  }

  return {
    open: false,
    reason:
      "Input Ujian Tasmi' Per 3 Bulan & Per 6 Bulan di luar hari Jumat terkunci. Hubungi Admin untuk membuka kunci di Pengaturan.",
  };
}

