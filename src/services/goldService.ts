/**
 * Gold Price Service - fetches XAU/IDR from API with 6-hour caching
 * Only service allowed to use fetch() - graceful network degradation
 */

import { NishabCache, AppSettings } from '../core/types';
import { 
  loadNishabCache, 
  saveNishabCache, 
  getFallbackNishabCache, 
  isCacheStale,
  loadSettings,
  saveSettings
} from './storageService';

// API endpoint for gold price (XAU in IDR)
const GOLD_API_URL = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json';

// Troy ounce to grams conversion
const TROY_OUNCE_TO_GRAMS = 31.1034768;
const NISHAB_GRAMS = 85;

/**
 * Fetch gold price from API
 * Returns NishabCache object or null on failure
 */
async function fetchGoldPrice(): Promise<NishabCache | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout
    
    const response = await fetch(GOLD_API_URL, { 
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    // API returns { xau: { idr: price_per_troy_ounce } }
    const xauIdrPerOz = data?.xau?.idr;
    
    if (typeof xauIdrPerOz !== 'number' || xauIdrPerOz <= 0) {
      throw new Error('Invalid gold price data');
    }
    
    // Convert to price per gram
    const pricePerGramIdr = xauIdrPerOz / TROY_OUNCE_TO_GRAMS;
    
    // Calculate nishab (85g pure gold)
    const nishab85gIdr = pricePerGramIdr * NISHAB_GRAMS;
    
    const cache: NishabCache = {
      xauIdrPerOz,
      pricePerGramIdr: Math.round(pricePerGramIdr),
      nishab85gIdr: Math.round(nishab85gIdr),
      updatedAtIso: new Date().toISOString(),
      isStale: false,
    };
    
    return cache;
  } catch (e) {
    console.warn('Gold price fetch failed:', e);
    return null;
  }
}

/**
 * Get current gold price - returns cached data immediately, refreshes in background
 * Never blocks UI rendering on network calls
 */
export async function getGoldPrice(): Promise<NishabCache> {
  // 1. Load from localStorage first (instant)
  let cache = loadNishabCache();
  
  // 2. If no cache, use fallback constant
  if (!cache) {
    cache = getFallbackNishabCache();
    saveNishabCache(cache);
    // Trigger background refresh
    refreshGoldPriceInBackground();
    return cache;
  }
  
  // 3. Check if cache is stale (> 6 hours)
  if (isCacheStale(cache)) {
    // Trigger background refresh but return stale cache immediately
    refreshGoldPriceInBackground();
  }
  
  // 4. Apply Antam spread if enabled
  const settings = loadSettings();
  if (settings.useAntamReference && !cache.isStale) {
    return {
      ...cache,
      pricePerGramIdr: Math.round(cache.pricePerGramIdr * settings.antamSpreadMultiplier),
      nishab85gIdr: Math.round(cache.nishab85gIdr * settings.antamSpreadMultiplier),
    };
  }
  
  return cache;
}

/**
 * Background refresh - non-blocking
 */
let refreshPromise: Promise<void> | null = null;

export function refreshGoldPriceInBackground(): void {
  // Prevent multiple simultaneous refreshes
  if (refreshPromise) return;
  
  refreshPromise = (async () => {
    try {
      const freshCache = await fetchGoldPrice();
      if (freshCache) {
        saveNishabCache(freshCache);
        // Dispatch event for UI to update
        window.dispatchEvent(new CustomEvent('goldPriceUpdated', { detail: freshCache }));
      }
    } catch (e) {
      console.warn('Background gold refresh failed:', e);
    } finally {
      refreshPromise = null;
    }
  })();
}

/**
 * Force refresh gold price (user-initiated)
 */
export async function forceRefreshGoldPrice(): Promise<NishabCache> {
  const freshCache = await fetchGoldPrice();
  if (freshCache) {
    saveNishabCache(freshCache);
    window.dispatchEvent(new CustomEvent('goldPriceUpdated', { detail: freshCache }));
    return freshCache;
  }
  // Return current cache on failure
  return getGoldPrice();
}

/**
 * Format IDR price for display
 */
export function formatIdr(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (amount >= 1_000) {
    return `Rp ${(amount / 1_000).toFixed(1).replace('.', ',')} rb`;
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

/**
 * Format nishab for display (e.g., "Rp 184,9jt" or "Rp 184,9 M")
 */
export function formatNishab(cache: NishabCache): string {
  return formatIdr(cache.nishab85gIdr);
}

/**
 * Format price per gram for display
 */
export function formatPricePerGram(cache: NishabCache): string {
  return formatIdr(cache.pricePerGramIdr);
}

/**
 * Get last updated string for display
 */
export function getLastUpdatedString(cache: NishabCache): string {
  const date = new Date(cache.updatedAtIso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  
  if (diffMins < 1) return 'Baru saja';
  if (diffMins < 60) return `${diffMins} menit lalu`;
  if (diffHours < 24) return `${diffHours} jam lalu`;
  return `${diffDays} hari lalu`;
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

// Re-export from storageService
export { loadSettings, saveSettings };
export type { AppSettings };
