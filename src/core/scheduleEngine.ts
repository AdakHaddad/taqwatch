/**
 * Schedule Engine - computes all 13 worship markers
 * Pure TypeScript - maps to C++ for ESP32-S3
 */

import { computeSolarEvents, calculateQiblah, getCardinalDirection } from './solarCalc';
import {
  ObserverConfig,
  DailySchedule,
  SolarEvent,
  ActiveWindow,
  QiblahData,
} from './types';

/** Get next day's date at midnight */
function getNextDay(date: Date): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  next.setHours(0, 0, 0, 0);
  return next;
}

/** Add minutes to a date */
function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

/** Get event by ID from events array */
function getEvent(events: SolarEvent[], id: string): SolarEvent | undefined {
  return events.find(e => e.id === id);
}

/**
 * Compute the complete 13-marker daily schedule
 */
export function computeDailySchedule(config: ObserverConfig, date: Date): DailySchedule {
  // Get solar events for today
  const todayEvents = computeSolarEvents(config, date);
  
  // Get tomorrow's Subuh for night duration calculation
  const tomorrow = getNextDay(date);
  const tomorrowEvents = computeSolarEvents(config, tomorrow);
  const nextSubuh = getEvent(tomorrowEvents, 'subuh');
  
  // Get today's key events
  const subuh = getEvent(todayEvents, 'subuh');
  const syuruq = getEvent(todayEvents, 'syuruq');
  const duhaAwal = getEvent(todayEvents, 'duha_awal');
  const dzuhur = getEvent(todayEvents, 'dzuhur');
  const ashar = getEvent(todayEvents, 'ashar');
  const maghrib = getEvent(todayEvents, 'maghrib');
  const isya = getEvent(todayEvents, 'isya');
  
  const allMarkers: SolarEvent[] = [];
  const baseDate = new Date(date);
  baseDate.setHours(0, 0, 0, 0);
  
  // 1. Adzan Awal (Subuh - 45 min, configurable) - might be previous day
  if (subuh) {
    const adzanAwalTime = addMinutes(subuh.time, -config.adzanAwalMins);
    allMarkers.push({
      name: 'Adzan Awal',
      id: 'adzan_awal',
      time: adzanAwalTime
    });
  }
  
  // 2. Imsak (Subuh - 10 min, configurable) - might be previous day
  if (subuh) {
    const imsakTime = addMinutes(subuh.time, -config.imsakMins);
    allMarkers.push({
      name: 'Imsak',
      id: 'imsak',
      time: imsakTime
    });
  }
  
  // 3-10: Main solar events
  if (subuh) allMarkers.push({ ...subuh, name: 'Subuh' });
  if (syuruq) allMarkers.push({ ...syuruq, name: 'Syuruq' });
  if (duhaAwal) allMarkers.push({ ...duhaAwal, name: 'Awal Waktu Duha' });
  
  // 6. Duha Utama (Syuruq + 1/4 * (Dzuhur - Syuruq))
  if (syuruq && dzuhur) {
    const diffMs = dzuhur.time.getTime() - syuruq.time.getTime();
    const duhaUtamaTime = new Date(syuruq.time.getTime() + diffMs * 0.25);
    allMarkers.push({
      name: 'Waktu Utama Duha',
      id: 'duha_utama',
      time: duhaUtamaTime
    });
  }
  
  if (dzuhur) allMarkers.push({ ...dzuhur, name: 'Dzuhur' });
  if (ashar) allMarkers.push({ ...ashar, name: 'Ashar' });
  if (maghrib) allMarkers.push({ ...maghrib, name: 'Maghrib' });
  if (isya) allMarkers.push({ ...isya, name: 'Isya\'' });
  
  // Calculate night duration (NextDay.Subuh - Today.Maghrib)
  let nightDurationMs = 0;
  if (nextSubuh && maghrib) {
    nightDurationMs = nextSubuh.time.getTime() - maghrib.time.getTime();
  }
  
  // 11. Isya Utama (Isya' until Maghrib + 1/3 night)
  if (isya && maghrib && nightDurationMs > 0) {
    const endIsyaUtama = new Date(maghrib.time.getTime() + nightDurationMs / 3);
    allMarkers.push({
      name: 'Utama Sholat Isya\'',
      id: 'isya_utama',
      time: isya.time, // Start
    });
    // Add end marker for timeline
    allMarkers.push({
      name: 'Akhir Utama Isya\'',
      id: 'isya_utama_end',
      time: endIsyaUtama
    });
  }
  
  // 12. Pertengahan Malam (Maghrib + 1/2 night)
  if (maghrib && nightDurationMs > 0) {
    const tengahMalamTime = new Date(maghrib.time.getTime() + nightDurationMs * 0.5);
    allMarkers.push({
      name: 'Pertengahan Malam',
      id: 'tengah_malam',
      time: tengahMalamTime
    });
  }
  
  // 13. Malam Utama (Maghrib + 4/6 night through 5/6 to Subuh)
  if (maghrib && nightDurationMs > 0) {
    const startMalamUtama = new Date(maghrib.time.getTime() + nightDurationMs * (4/6));
    const endMalamUtama = new Date(maghrib.time.getTime() + nightDurationMs * (5/6));
    allMarkers.push({
      name: 'Mulai Utama Malam',
      id: 'malam_utama_start',
      time: startMalamUtama
    });
    allMarkers.push({
      name: 'Akhir Utama Malam',
      id: 'malam_utama_end',
      time: endMalamUtama
    });
  }
  
  // Sort all markers chronologically
  allMarkers.sort((a, b) => a.time.getTime() - b.time.getTime());
  
  // Determine active window
  const now = new Date();
  const activeWindow = findActiveWindow(allMarkers, now, maghrib, nextSubuh, isya, subuh, syuruq, dzuhur, baseDate);
  
  // Calculate Qiblah
  const qiblahCalc = calculateQiblah(config);
  const qiblahData: QiblahData = {
    azimuth: qiblahCalc.azimuth,
    distanceKm: qiblahCalc.distanceKm,
    direction: getCardinalDirection(qiblahCalc.azimuth)
  };
  
  return {
    date,
    observer: config,
    events: allMarkers,
    nightDurationMs,
    activeWindow,
    qiblah: qiblahData
  };
}

/**
 * Find the currently active worship window
 */
function findActiveWindow(
  markers: SolarEvent[],
  now: Date,
  maghrib: SolarEvent | undefined,
  nextSubuh: SolarEvent | undefined,
  isya: SolarEvent | undefined,
  subuh: SolarEvent | undefined,
  syuruq: SolarEvent | undefined,
  dzuhur: SolarEvent | undefined,
  baseDate: Date
): ActiveWindow | null {
  const normalizedNow = new Date(now);
  if (normalizedNow < baseDate) {
    normalizedNow.setDate(normalizedNow.getDate() + 1);
  }
  const normalizedNowMs = normalizedNow.getTime();
  
  // Helper to find marker by ID
  const find = (id: string) => markers.find(m => m.id === id);
  
  // Get key markers
  const adzanAwal = find('adzan_awal');
  const imsak = find('imsak');
  const duhaAwal = find('duha_awal');
  const duhaUtama = find('duha_utama');
  const ashar = find('ashar');
  const isyaUtamaEnd = find('isya_utama_end');
  const tengahMalam = find('tengah_malam');
  const malamUtamaStart = find('malam_utama_start');
  const malamUtamaEnd = find('malam_utama_end');
  
  // Check each window in priority order
  
  // 1. Adzan Awal -> Imsak
  if (adzanAwal && imsak && normalizedNowMs >= adzanAwal.time.getTime() && normalizedNowMs < imsak.time.getTime()) {
    return makeWindow('adzan_awal', 'Adzan Awal', adzanAwal.time, imsak.time, false);
  }
  
  // 2. Imsak -> Subuh
  if (imsak && subuh && normalizedNowMs >= imsak.time.getTime() && normalizedNowMs < subuh.time.getTime()) {
    return makeWindow('imsak', 'Imsak', imsak.time, subuh.time, false);
  }
  
  // 3. Subuh -> Syuruq (Subuh prayer window)
  if (subuh && syuruq && normalizedNowMs >= subuh.time.getTime() && normalizedNowMs < syuruq.time.getTime()) {
    return makeWindow('subuh', 'Subuh', subuh.time, syuruq.time, false);
  }
  
  // 4. Syuruq -> Duha Awal (Forbidden prayer time)
  if (syuruq && duhaAwal && normalizedNowMs >= syuruq.time.getTime() && normalizedNowMs < duhaAwal.time.getTime()) {
    return makeWindow('syuruq_to_duha', 'Larangan Sholat', syuruq.time, duhaAwal.time, false);
  }
  
  // 5. Duha Awal -> Duha Utama
  if (duhaAwal && duhaUtama && normalizedNowMs >= duhaAwal.time.getTime() && normalizedNowMs < duhaUtama.time.getTime()) {
    return makeWindow('duha_awal', 'Awal Waktu Duha', duhaAwal.time, duhaUtama.time, true);
  }
  
  // 6. Duha Utama -> Dzuhur
  if (duhaUtama && dzuhur && normalizedNowMs >= duhaUtama.time.getTime() && normalizedNowMs < dzuhur.time.getTime()) {
    return makeWindow('duha_utama', 'Utama Duha', duhaUtama.time, dzuhur.time, true);
  }
  
  // 7. Dzuhur -> Ashar
  if (dzuhur && ashar && normalizedNowMs >= dzuhur.time.getTime() && normalizedNowMs < ashar.time.getTime()) {
    return makeWindow('dzuhur', 'Dzuhur', dzuhur.time, ashar.time, false);
  }
  
  // 8. Ashar -> Maghrib
  if (ashar && maghrib && normalizedNowMs >= ashar.time.getTime() && normalizedNowMs < maghrib.time.getTime()) {
    return makeWindow('ashar', 'Ashar', ashar.time, maghrib.time, false);
  }
  
  // 9. Maghrib -> Isya
  if (maghrib && isya && normalizedNowMs >= maghrib.time.getTime() && normalizedNowMs < isya.time.getTime()) {
    return makeWindow('maghrib', 'Maghrib', maghrib.time, isya.time, false);
  }
  
  // 10. Isya -> Isya Utama End
  if (isya && isyaUtamaEnd && normalizedNowMs >= isya.time.getTime() && normalizedNowMs < isyaUtamaEnd.time.getTime()) {
    return makeWindow('isya_utama', 'Utama Isya\'', isya.time, isyaUtamaEnd.time, true);
  }
  
  // 11. Isya Utama End -> Pertengahan Malam
  if (isyaUtamaEnd && tengahMalam && normalizedNowMs >= isyaUtamaEnd.time.getTime() && normalizedNowMs < tengahMalam.time.getTime()) {
    return makeWindow('after_isya_utama', 'Ba\'da Isya\'', isyaUtamaEnd.time, tengahMalam.time, false);
  }
  
  // 12. Pertengahan Malam -> Malam Utama Start
  if (tengahMalam && malamUtamaStart && normalizedNowMs >= tengahMalam.time.getTime() && normalizedNowMs < malamUtamaStart.time.getTime()) {
    return makeWindow('tengah_malam', 'Pertengahan Malam', tengahMalam.time, malamUtamaStart.time, true);
  }
  
  // 13. Malam Utama (4/6 to 5/6 night)
  if (malamUtamaStart && malamUtamaEnd && normalizedNowMs >= malamUtamaStart.time.getTime() && normalizedNowMs < malamUtamaEnd.time.getTime()) {
    return makeWindow('malam_utama', 'Utama Malam', malamUtamaStart.time, malamUtamaEnd.time, true);
  }
  
  // 14. After Malam Utama -> Next Subuh
  if (malamUtamaEnd && nextSubuh && normalizedNowMs >= malamUtamaEnd.time.getTime() && normalizedNowMs < nextSubuh.time.getTime()) {
    return makeWindow('after_malam_utama', 'Akhir Malam', malamUtamaEnd.time, nextSubuh.time, false);
  }
  
  // 15. Before Adzan Awal (previous night - before the first marker of the day)
  if (adzanAwal && normalizedNowMs < adzanAwal.time.getTime()) {
    return makeWindow('before_adzan', 'Akhir Malam', new Date(normalizedNowMs - 3600000), adzanAwal.time, false);
  }
  
  return null;
}

function makeWindow(
  id: string,
  name: string,
  start: Date,
  end: Date,
  isSunnah: boolean
): ActiveWindow {
  const now = new Date();
  return {
    id,
    name,
    start,
    end,
    remainingMs: Math.max(0, end.getTime() - now.getTime()),
    isSunnah
  };
}

/**
 * Format remaining time as HH:MM:SS
 */
export function formatRemaining(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600).toString().padStart(2, '0');
  const m = Math.floor((totalSec % 3600) / 60).toString().padStart(2, '0');
  const s = (totalSec % 60).toString().padStart(2, '0');
  return `${h}:${m}:${s}`;
}

/**
 * Get progress through day (0-1) for timeline needle
 */
export function getDayProgress(date: Date): number {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(endOfDay.getDate() + 1);
  return (date.getTime() - startOfDay.getTime()) / (endOfDay.getTime() - startOfDay.getTime());
}

export { computeSolarEvents } from './solarCalc';
