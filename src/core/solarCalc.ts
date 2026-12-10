/**
 * Solar Calculations using astronomy-engine
 * Pure TypeScript - no DOM, no Three.js - maps to astronomy.h C++
 * 
 * Computes exact timestamps for:
 * - Subuh (Fajr): -20° depression (Kemenag RI)
 * - Syuruq (Sunrise): 0° apparent / -0.833° geometric
 * - Duha Awal: +4.0° altitude after Syuruq
 * - Dzuhur: Solar transit + 2 min ikhtiyat
 * - Ashar: Shafi'i (shadow = 1x height + noon shadow)
 * - Maghrib: Sunset + 2 min ikhtiyat
 * - Isya': -18° depression (Kemenag RI)
 */

import * as Astronomy from 'astronomy-engine';
import {
  ObserverConfig,
  SolarEvent,
  KAABA_COORDS
} from './types';

/** Create Astronomy.Observer from our config */
function createObserver(config: ObserverConfig): Astronomy.Observer {
  return new Astronomy.Observer(
    config.latitude,
    config.longitude,
    config.elevationM
  );
}

/** Get yesterday's noon in local time */
function getYesterdayNoon(localDate: Date): Date {
  const d = new Date(localDate);
  d.setDate(d.getDate() - 1);
  d.setHours(12, 0, 0, 0);
  return d;
}

/** Get today's noon in local time */
function getTodayNoon(localDate: Date): Date {
  const d = new Date(localDate);
  d.setHours(12, 0, 0, 0);
  return d;
}

/** Convert local date to AstroTime (UTC) */
function toAstroTime(localDate: Date): Astronomy.AstroTime {
  // astronomy-engine expects UTC internally
  // JavaScript Date stores time as UTC, toISOString shows UTC
  return new Astronomy.AstroTime(localDate);
}

/** Search for time when sun reaches specific altitude */
function searchAltitude(
  observer: Astronomy.Observer,
  targetAltitude: number,
  startDate: Date,
  direction: 1 | -1
): Date | null {
  try {
    const astroTime = toAstroTime(startDate);
    const search = Astronomy.SearchAltitude(
      Astronomy.Body.Sun,
      observer,
      direction,
      astroTime,
      1.0, // limitDays
      targetAltitude
    );
    if (search) {
      return search.date; // Returns Date object in local timezone
    }
  } catch (e) {
    console.warn(`SearchAltitude failed for altitude ${targetAltitude}:`, e);
  }
  return null;
}

/** Get solar transit (meridian passage) using SearchHourAngle with hourAngle=0
 * Search from yesterday noon to get today's transit
 */
function getSolarTransit(observer: Astronomy.Observer, localDate: Date): Date | null {
  try {
    const yesterdayNoon = getYesterdayNoon(localDate);
    const astroTime = toAstroTime(yesterdayNoon);
    const event = Astronomy.SearchHourAngle(
      Astronomy.Body.Sun,
      observer,
      0, // hour angle 0 = transit
      astroTime
    );
    if (event) {
      return event.time.date;
    }
  } catch (e) {
    console.warn('SearchHourAngle failed:', e);
  }
  return null;
}

/** Get sunrise/sunset using SearchRiseSet
 * Search from yesterday noon for sunrise (morning of target date),
 * or from today noon for sunset (evening of target date)
 */
function getSunriseSunset(
  observer: Astronomy.Observer,
  localDate: Date,
  isRising: boolean
): Date | null {
  try {
    const startRef = isRising ? getYesterdayNoon(localDate) : getTodayNoon(localDate);
    const astroTime = toAstroTime(startRef);
    const search = Astronomy.SearchRiseSet(
      Astronomy.Body.Sun,
      observer,
      isRising ? 1 : -1,
      astroTime,
      1.0 // limitDays
    );
    if (search) {
      return search.date;
    }
  } catch (e) {
    console.warn('SearchRiseSet failed:', e);
  }
  return null;
}

/** Get solar equatorial coordinates (RA/Dec) at specific time */
function getSunEquatorial(date: Date, observer: Astronomy.Observer): { ra: number; dec: number } | null {
  try {
    const astroTime = toAstroTime(date);
    const eq = Astronomy.Equator(Astronomy.Body.Sun, astroTime, observer, true, true);
    return { ra: eq.ra, dec: eq.dec };
  } catch (e) {
    console.warn('Equator failed:', e);
    return null;
  }
}

/** Get solar horizontal coordinates (altitude/azimuth) at specific time for observer */
function getSunHorizontal(observer: Astronomy.Observer, date: Date): { altitude: number; azimuth: number } | null {
  try {
    const eq = getSunEquatorial(date, observer);
    if (!eq) return null;
    const astroTime = toAstroTime(date);
    const horiz = Astronomy.Horizon(astroTime, observer, eq.ra, eq.dec, 'normal');
    return { altitude: horiz.altitude, azimuth: horiz.azimuth };
  } catch (e) {
    console.warn('Horizon failed:', e);
    return null;
  }
}

/** Calculate Ashar time using Shafi'i method: shadow = 1x object + noon shadow */
function calculateAsharShafii(
  observer: Astronomy.Observer,
  transitTime: Date
): Date | null {
  try {
    // At transit, get sun altitude to calculate noon shadow factor
    const horiz = getSunHorizontal(observer, transitTime);
    if (!horiz) return null;
    
    // Noon shadow factor = cot(altitude)
    const noonAltitude = horiz.altitude;
    const noonShadowFactor = Math.tan((90 - noonAltitude) * Math.PI / 180); // cot = tan(90-alt)
    
    // Shafi'i: shadow = 1 * height + noonShadow = height * (1 + noonShadowFactor)
    const targetShadowFactor = 1 + noonShadowFactor;
    const targetAltitude = 90 - Math.atan(targetShadowFactor) * 180 / Math.PI;
    
    // Search after transit (setting direction) - search from transit + 5 min offset
    const searchStart = new Date(transitTime.getTime() + 5 * 60 * 1000);
    return searchAltitude(observer, targetAltitude, searchStart, -1);
  } catch (e) {
    console.warn('Ashar calculation failed:', e);
  }
  return null;
}

/**
 * Compute all solar events for a given LOCAL date
 * Returns events that occur on that local date
 */
export function computeSolarEvents(config: ObserverConfig, localDate: Date): SolarEvent[] {
  const observer = createObserver(config);
  const events: SolarEvent[] = [];
  
  // Create local midnight for the target date
  const localMidnight = new Date(localDate);
  localMidnight.setHours(0, 0, 0, 0);
  
  // For morning events (Subuh, Syuruq, Duha), search from yesterday noon
  const yesterdayNoon = getYesterdayNoon(localDate);
  
  // 1. Subuh (Fajr) - -20° depression (rising) - morning of target date
  const subuh = searchAltitude(observer, config.fajrAngle, yesterdayNoon, 1);
  if (subuh) {
    events.push({ name: 'Subuh', id: 'subuh', time: subuh });
  }
  
  // 2. Syuruq (Sunrise) - upper limb - morning of target date
  const syuruq = getSunriseSunset(observer, localDate, true);
  if (syuruq) {
    events.push({ name: 'Syuruq', id: 'syuruq', time: syuruq });
  }
  
  // 3. Duha Awal - +4.0° altitude (after Syuruq) - morning of target date
  if (syuruq) {
    const duhaAwal = searchAltitude(observer, config.duhaStartAngle, syuruq, 1);
    if (duhaAwal) {
      events.push({ name: 'Awal Waktu Duha', id: 'duha_awal', time: duhaAwal, altitude: config.duhaStartAngle });
    }
  }
  
  // 4. Dzuhur - Solar transit + 2 min ikhtiyat - midday of target date
  const transit = getSolarTransit(observer, localDate);
  let dzuhur: Date | null = null;
  if (transit) {
    dzuhur = new Date(transit.getTime() + 2 * 60 * 1000); // +2 minutes
    events.push({ name: 'Dzuhur', id: 'dzuhur', time: dzuhur });
  }
  
  // 5. Ashar Shafi'i - afternoon of target date
  if (dzuhur && transit) {
    const ashar = calculateAsharShafii(observer, transit);
    if (ashar) {
      events.push({ name: 'Ashar', id: 'ashar', time: ashar });
    }
  }
  
  // 6. Maghrib - Sunset upper limb + 2 min ikhtiyat - evening of target date
  const sunset = getSunriseSunset(observer, localDate, false);
  let maghrib: Date | null = null;
  if (sunset) {
    maghrib = new Date(sunset.getTime() + 2 * 60 * 1000); // +2 minutes
    events.push({ name: 'Maghrib', id: 'maghrib', time: maghrib });
  }
  
  // 7. Isya' - -18° depression (setting) - evening of target date
  // Search from today's noon
  const todayNoon = getTodayNoon(localDate);
  const isya = searchAltitude(observer, config.ishaAngle, todayNoon, -1);
  if (isya) {
    events.push({ name: 'Isya\'', id: 'isya', time: isya });
  }
  
  // Sort by time
  events.sort((a, b) => a.time.getTime() - b.time.getTime());
  
  return events;
}

/**
 * Get solar position (altitude, azimuth) at specific time
 */
export function getSolarPosition(config: ObserverConfig, date: Date): { altitude: number; azimuth: number } | null {
  const observer = createObserver(config);
  return getSunHorizontal(observer, date);
}

/**
 * Calculate Qiblah bearing and distance from observer to Ka'bah
 */
export function calculateQiblah(config: ObserverConfig): { azimuth: number; distanceKm: number } {
  const lat1 = config.latitude * Math.PI / 180;
  const lon1 = config.longitude * Math.PI / 180;
  const lat2 = KAABA_COORDS.latitude * Math.PI / 180;
  const lon2 = KAABA_COORDS.longitude * Math.PI / 180;
  
  const dLon = lon2 - lon1;
  
  // Bearing (azimuth)
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  let azimuth = Math.atan2(y, x) * 180 / Math.PI;
  azimuth = (azimuth + 360) % 360;
  
  // Haversine distance
  const R = 6371; // Earth radius in km
  const dLat = lat2 - lat1;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon/2)**2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distanceKm = R * c;
  
  return { azimuth, distanceKm };
}

/**
 * Get cardinal direction from azimuth
 */
export function getCardinalDirection(azimuth: number): string {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(azimuth / 22.5) % 16;
  return directions[index];
}

export { createObserver };
