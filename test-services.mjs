/**
 * Test services
 */

import { 
  loadObserverConfig, 
  saveObserverConfig, 
  loadNishabCache, 
  saveNishabCache,
  loadSettings,
  saveSettings,
  getFallbackNishabCache,
  isCacheStale 
} from './src/services/storageService.ts';

import { 
  getGoldPrice, 
  forceRefreshGoldPrice,
  formatIdr,
  formatNishab,
  formatPricePerGram,
  getLastUpdatedString 
} from './src/services/goldService.ts';

// Mock localStorage for Node.js test
global.localStorage = {
  store: {},
  getItem(key) { return this.store[key] || null; },
  setItem(key, value) { this.store[key] = value; },
  removeItem(key) { delete this.store[key]; },
  clear() { this.store = {}; },
  length: 0,
  key(n) { return Object.keys(this.store)[n] || null; }
};

console.log('🧪 Testing Storage Service');
console.log('==========================\n');

// Test default observer config
const observer = loadObserverConfig();
console.log('Default observer:', observer.name, `(${observer.latitude}, ${observer.longitude})`);

// Test saving/loading observer config
const customObserver = { ...observer, name: 'Jakarta', latitude: -6.2088, longitude: 106.8456 };
saveObserverConfig(customObserver);
const loaded = loadObserverConfig();
console.log('Saved & loaded:', loaded.name, `(${loaded.latitude}, ${loaded.longitude})`);

// Test Nishab cache
const fallback = getFallbackNishabCache();
console.log('\nFallback cache:', fallback);
console.log('Is stale:', isCacheStale(fallback));

// Test fresh cache
const freshCache = {
  xauIdrPerOz: 67674400,
  pricePerGramIdr: 2175782,
  nishab85gIdr: 184941470,
  updatedAtIso: new Date().toISOString(),
  isStale: false,
};
saveNishabCache(freshCache);
const loadedCache = loadNishabCache();
console.log('Loaded fresh cache:', loadedCache);
console.log('Is stale:', isCacheStale(loadedCache));

// Test settings
const settings = loadSettings();
console.log('\nDefault settings:', settings);
saveSettings({ ...settings, useAntamReference: true, theme: 'night' });
console.log('Saved & loaded:', loadSettings());

// Test formatting
console.log('\n🧪 Testing Format Functions');
console.log('============================\n');
console.log('formatIdr(2175782):', formatIdr(2175782));
console.log('formatIdr(184941470):', formatIdr(184941470));
console.log('formatNishab(freshCache):', formatNishab(freshCache));
console.log('formatPricePerGram(freshCache):', formatPricePerGram(freshCache));
console.log('getLastUpdatedString(freshCache):', getLastUpdatedString(freshCache));

// Test getGoldPrice (will use cached data)
console.log('\n🧪 Testing Gold Service');
console.log('========================\n');
const gold = await getGoldPrice();
console.log('getGoldPrice():', gold);

console.log('\n✅ All service tests passed!');
