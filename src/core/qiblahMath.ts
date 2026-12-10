/**
 * Qiblah Mathematics - Great Circle calculations
 * Pure TypeScript - maps to C++ for ESP32-S3
 */

import { ObserverConfig, QiblahData, KAABA_COORDS } from './types';

/**
 * Calculate Qiblah bearing (azimuth) and distance from observer to Ka'bah
 * Uses spherical trigonometry (Great Circle)
 */
export function calculateQiblah(config: ObserverConfig): QiblahData {
  const lat1 = deg2rad(config.latitude);
  const lon1 = deg2rad(config.longitude);
  const lat2 = deg2rad(KAABA_COORDS.latitude);
  const lon2 = deg2rad(KAABA_COORDS.longitude);
  
  const dLon = lon2 - lon1;
  
  // Calculate azimuth (bearing from observer to Ka'bah)
  // Formula: atan2(sin(Δλ) * cos(φ2), cos(φ1) * sin(φ2) - sin(φ1) * cos(φ2) * cos(Δλ))
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  let azimuth = Math.atan2(y, x) * 180 / Math.PI;
  
  // Normalize to 0-360
  azimuth = (azimuth + 360) % 360;
  
  // Calculate distance using Haversine formula
  const dLat = lat2 - lat1;
  const a = Math.sin(dLat / 2) ** 2 + 
            Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = 6371 * c; // Earth radius in km
  
  return {
    azimuth,
    distanceKm,
    direction: getCardinalDirection(azimuth)
  };
}

/**
 * Get cardinal direction abbreviation from azimuth
 */
export function getCardinalDirection(azimuth: number): string {
  const directions = [
    'N', 'NNE', 'NE', 'ENE', 
    'E', 'ESE', 'SE', 'SSE', 
    'S', 'SSW', 'SW', 'WSW', 
    'W', 'WNW', 'NW', 'NNW'
  ];
  const index = Math.round(azimuth / 22.5) % 16;
  return directions[index];
}

/**
 * Convert degrees to radians
 */
function deg2rad(deg: number): number {
  return deg * Math.PI / 180;
}

/**
 * Convert radians to degrees
 */
export function rad2deg(rad: number): number {
  return rad * 180 / Math.PI;
}

/**
 * Calculate the angle between two vectors (for compass deviation)
 */
export function angleDifference(a1: number, a2: number): number {
  let diff = Math.abs(a1 - a2) % 360;
  if (diff > 180) diff = 360 - diff;
  return diff;
}

/**
 * Normalize angle to 0-360 range
 */
export function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/**
 * Format azimuth as "294.5° WNW"
 */
export function formatAzimuth(azimuth: number): string {
  return `${azimuth.toFixed(1)}° ${getCardinalDirection(azimuth)}`;
}

/**
 * Format distance as "8,325 km"
 */
export function formatDistance(km: number): string {
  if (km >= 1000) {
    return `${km.toLocaleString('id-ID', { maximumFractionDigits: 0 })} km`;
  }
  return `${km.toFixed(1)} km`;
}
