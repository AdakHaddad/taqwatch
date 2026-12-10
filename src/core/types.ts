/**
 * Core type definitions - pure TypeScript, zero dependencies
 * Maps 1:1 to C++ structs for ESP32-S3 porting
 */

export interface ObserverConfig {
  name: string;
  latitude: number;       // e.g., -6.9667 (Semarang)
  longitude: number;      // e.g., 110.4167
  elevationM: number;     // e.g., 10
  fajrAngle: number;      // default: -20.0 (Kemenag RI)
  ishaAngle: number;      // default: -18.0 (Kemenag RI)
  duhaStartAngle: number; // default: +4.0
  adzanAwalMins: number;  // default: 45
  imsakMins: number;      // default: 10
  hijriOffsetDays: number;// default: 0 (-2 to +2)
}

export interface SolarEvent {
  name: string;
  id: string;
  time: Date;           // Local time
  altitude?: number;    // Solar altitude at this moment
  azimuth?: number;     // Solar azimuth at this moment
}

export interface QiblahData {
  azimuth: number;      // Degrees 0-360 (True North)
  distanceKm: number;   // Great circle distance
  direction: string;    // e.g., "WNW", "NE"
}

export interface DailySchedule {
  date: Date;                      // Local date (midnight)
  observer: ObserverConfig;
  events: SolarEvent[];            // All 13 markers in chronological order
  nightDurationMs: number;         // NextDay.Subuh - Today.Maghrib
  activeWindow: ActiveWindow | null;
  qiblah: QiblahData;
}

export interface ActiveWindow {
  id: string;
  name: string;
  start: Date;
  end: Date;
  remainingMs: number;
  isSunnah: boolean;
}

export interface NishabCache {
  xauIdrPerOz: number;
  pricePerGramIdr: number;
  nishab85gIdr: number;
  updatedAtIso: string;
  isStale: boolean;
}

export interface HijriDate {
  year: number;
  month: number;    // 1-12
  day: number;      // 1-30
  dayName: string;  // Arabic/Indonesian name
  monthName: string;
}

/** App settings for UI preferences */
export interface AppSettings {
  useAntamReference: boolean;  // Use Antam retail price instead of spot
  antamSpreadMultiplier: number; // e.g., 1.16 for ~16% spread
  theme: 'auto' | 'day' | 'night';
  compactMode: boolean;
  showSeconds: boolean;
  hourlyChime: boolean;
  deviceCompass: boolean;
}

/** Default settings */
export const DEFAULT_SETTINGS: AppSettings = {
  useAntamReference: false,
  antamSpreadMultiplier: 1.16,
  theme: 'auto',
  compactMode: false,
  showSeconds: true,
  hourlyChime: true,
  deviceCompass: true,
};

/** Default observer config for Semarang, Indonesia */
export const DEFAULT_OBSERVER: ObserverConfig = {
  name: 'Semarang',
  latitude: -6.9667,
  longitude: 110.4167,
  elevationM: 10,
  fajrAngle: -20.0,
  ishaAngle: -18.0,
  duhaStartAngle: 4.0,
  adzanAwalMins: 45,
  imsakMins: 10,
  hijriOffsetDays: 0
};

/** Ka'bah coordinates (Makkah) */
export const KAABA_COORDS = {
  latitude: 21.4225,
  longitude: 39.8262
} as const;

/** Fallback gold price (Dec 2026 baseline) */
export const FALLBACK_PRICE_PER_GRAM_IDR = 2_175_782;
export const FALLBACK_NISHAB_85G_IDR = 184_941_470;
