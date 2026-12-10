/**
 * Hijri Calendar Calculation - Algorithmic (no external API)
 * Pure TypeScript - maps to C++ for ESP32-S3
 * Uses the Kuwaiti algorithm / Umm al-Qura approximation
 */

import { HijriDate, ObserverConfig } from './types';

/** Hijri month names in Indonesian */
const HIJRI_MONTHS_ID = [
  'Muharram', 'Safar', 'Rabi\'ul Awwal', 'Rabi\'ul Akhir',
  'Jumadil Awwal', 'Jumadil Akhir', 'Rajab', 'Sya\'ban',
  'Ramadhan', 'Syawal', 'Dzulqa\'dah', 'Dzulhijjah'
];

/** Day names in Indonesian */
const DAY_NAMES_ID = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/**
 * Convert Gregorian date to Hijri date using astronomical calculation
 * Based on the algorithm from "Calendrical Calculations" (Kuwaiti algorithm)
 * This is an approximation; actual visibility may vary by ±1 day
 */
export function gregorianToHijri(gregorian: Date, offsetDays: number = 0): HijriDate {
  // Apply manual offset first
  const adjustedDate = new Date(gregorian);
  adjustedDate.setDate(adjustedDate.getDate() + offsetDays);
  
  const year = adjustedDate.getFullYear();
  const month = adjustedDate.getMonth() + 1;
  const day = adjustedDate.getDate();
  
  // Convert to Julian Day Number
  const jd = gregorianToJulianDay(year, month, day);
  
  // Convert JD to Hijri
  const { hyear, hmonth, hday } = julianDayToHijri(jd);
  
  const dayOfWeek = adjustedDate.getDay();
  
  return {
    year: hyear,
    month: hmonth,
    day: hday,
    dayName: DAY_NAMES_ID[dayOfWeek],
    monthName: HIJRI_MONTHS_ID[hmonth - 1]
  };
}

/**
 * Gregorian to Julian Day Number
 */
function gregorianToJulianDay(year: number, month: number, day: number): number {
  let a = Math.floor((14 - month) / 12);
  let y = year + 4800 - a;
  let m = month + 12 * a - 3;
  let jd = day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  return jd;
}

/**
 * Julian Day Number to Hijri date
 */
function julianDayToHijri(jd: number): { hyear: number; hmonth: number; hday: number } {
  // Kuwaiti algorithm
  jd = jd - 1948440 + 10632;
  let n = Math.floor((jd - 1) / 10631);
  jd = jd - 10631 * n + 354;
  let j = Math.floor((10985 - jd) / 5316) * Math.floor((50 * jd) / 17719) +
          Math.floor(jd / 5670) * Math.floor((43 * jd) / 15238);
  jd = jd - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
       Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  
  const hmonth = Math.floor((24 * jd) / 709);
  const hday = jd - Math.floor((709 * hmonth) / 24);
  const hyear = 30 * n + j - 30;
  
  return { hyear, hmonth, hday };
}

/**
 * Get Hijri date for today with configurable offset
 */
export function getTodayHijri(config: ObserverConfig): HijriDate {
  return gregorianToHijri(new Date(), config.hijriOffsetDays);
}

/**
 * Get Hijri date for specific date with configurable offset
 */
export function getHijriForDate(date: Date, config: ObserverConfig): HijriDate {
  return gregorianToHijri(date, config.hijriOffsetDays);
}

/**
 * Check if a given Gregorian date is a special Islamic day
 */
export function getSpecialIslamicDay(hijri: HijriDate): string | null {
  const { month, day } = hijri;
  
  if (month === 1 && day === 1) return 'Tahun Baru Hijriyah (1 Muharram)';
  if (month === 1 && day === 10) return 'Asyura (10 Muharram)';
  if (month === 3 && day === 12) return 'Maulid Nabi (12 Rabiul Awal)';
  if (month === 7 && day === 27) return 'Isra Mi\'raj (27 Rajab)';
  if (month === 8 && day === 15) return 'Nisfu Sya\'ban (15 Sya\'ban)';
  if (month === 9 && day === 1) return 'Awal Ramadhan (1 Ramadhan)';
  if (month === 9 && day === 17) return 'Nuzulul Qur\'an (17 Ramadhan)';
  if (month === 9 && day >= 21 && day <= 29 && day % 2 === 1) return `Lailatul Qadar (${day} Ramadhan)`;
  if (month === 10 && day === 1) return 'Idul Fitri (1 Syawal)';
  if (month === 12 && day === 9) return 'Arafah (9 Dzulhijjah)';
  if (month === 12 && day === 10) return 'Idul Adha (10 Dzulhijjah)';
  if (month === 12 && day >= 11 && day <= 13) return `Tasyriq (${day} Dzulhijjah)`;
  
  return null;
}

/**
 * Format Hijri date as "Jumat, 17 Ramadhan 1447 H"
 */
export function formatHijriDate(hijri: HijriDate): string {
  return `${hijri.dayName}, ${hijri.day} ${hijri.monthName} ${hijri.year} H`;
}

/**
 * Format short: "17 Ramadhan 1447"
 */
export function formatHijriShort(hijri: HijriDate): string {
  return `${hijri.day} ${hijri.monthName} ${hijri.year}`;
}
