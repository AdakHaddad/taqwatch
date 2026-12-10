/**
 * Storage Service - localStorage persistence for offline-first operation
 * Pure TypeScript - uses browser localStorage API
 */

import { 
  ObserverConfig, 
  NishabCache, 
  DEFAULT_OBSERVER, 
  FALLBACK_PRICE_PER_GRAM_IDR, 
  FALLBACK_NISHAB_85G_IDR,
  AppSettings,
  DEFAULT_SETTINGS
} from '../core/types';

const STORAGE_KEYS = {
  OBSERVER_CONFIG: 'mizan_observer_config',
  NISHAB_CACHE: 'mizan_nishab_cache',
  SETTINGS: 'mizan_settings',
} as const;

/**
 * Load observer config from localStorage
 */
export function loadObserverConfig(): ObserverConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.OBSERVER_CONFIG);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Merge with defaults to ensure all fields exist
      return { ...DEFAULT_OBSERVER, ...parsed };
    }
  } catch (e) {
    console.warn('Failed to load observer config:', e);
  }
  return { ...DEFAULT_OBSERVER };
}

/**
 * Save observer config to localStorage
 */
export function saveObserverConfig(config: ObserverConfig): void {
  try {
    localStorage.setItem(STORAGE_KEYS.OBSERVER_CONFIG, JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save observer config:', e);
  }
}

/**
 * Load Nishab cache from localStorage
 */
export function loadNishabCache(): NishabCache | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.NISHAB_CACHE);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.warn('Failed to load nishab cache:', e);
  }
  return null;
}

/**
 * Save Nishab cache to localStorage
 */
export function saveNishabCache(cache: NishabCache): void {
  try {
    localStorage.setItem(STORAGE_KEYS.NISHAB_CACHE, JSON.stringify(cache));
  } catch (e) {
    console.error('Failed to save nishab cache:', e);
  }
}

/**
 * Load app settings from localStorage
 */
export function loadSettings(): AppSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (stored) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
    }
  } catch (e) {
    console.warn('Failed to load settings:', e);
  }
  return { ...DEFAULT_SETTINGS };
}

/**
 * Save app settings to localStorage
 */
export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save settings:', e);
  }
}

/**
 * Get fallback Nishab cache (bundled constant for first offline boot)
 */
export function getFallbackNishabCache(): NishabCache {
  return {
    xauIdrPerOz: FALLBACK_PRICE_PER_GRAM_IDR * 31.1034768,
    pricePerGramIdr: FALLBACK_PRICE_PER_GRAM_IDR,
    nishab85gIdr: FALLBACK_NISHAB_85G_IDR,
    updatedAtIso: new Date('2026-12-01T00:00:00.000Z').toISOString(),
    isStale: true,
  };
}

/**
 * Check if cache is stale (older than 6 hours)
 */
export function isCacheStale(cache: NishabCache): boolean {
  const cacheTime = new Date(cache.updatedAtIso).getTime();
  const now = Date.now();
  const sixHours = 6 * 60 * 60 * 1000;
  return (now - cacheTime) > sixHours || cache.isStale;
}
