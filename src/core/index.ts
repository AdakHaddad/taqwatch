/**
 * Core module exports - Pure TypeScript astronomy & schedule engine
 * Zero DOM/Three.js dependencies - portable to ESP32-S3 C++
 */

export * from './types';
export { 
  computeSolarEvents, 
  getSolarPosition, 
  calculateQiblah as calculateQiblahSolar, 
  getCardinalDirection as getCardinalDirectionSolar,
  createObserver
} from './solarCalc';
export * from './scheduleEngine';
export { 
  calculateQiblah, 
  getCardinalDirection, 
  rad2deg, 
  angleDifference, 
  normalizeAngle, 
  formatAzimuth, 
  formatDistance 
} from './qiblahMath';
export * from './hijriCalc';
