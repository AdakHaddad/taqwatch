# ARCHITECTURE.md — System Design & MCU Porting Bridge

## 1. Directory Structure
```text
muslim-compact-clock/
├── AGENTS.md
├── PRD.md
├── ARCHITECTURE.md
├── PLAN.md
├── index.html
├── public/
│   ├── manifest.json          # PWA installable fullscreen kiosk manifest
│   └── sw.js                  # Service Worker for 100% offline asset caching
└── src/
    ├── main.ts                # App bootstrap & main 1Hz render loop
    ├── core/                  # PURE TS (Zero DOM/Three.js — maps 1:1 to C++ ESP32)
    │   ├── types.ts           # Shared structs (ObserverConfig, DailySchedule, NishabData)
    │   ├── solarCalc.ts       # Wraps astronomy-engine for +4° Duha, -20° Subuh, -18° Isya'
    │   ├── scheduleEngine.ts  # Computes all 13 markers, night thirds, and active countdown
    │   ├── qiblahMath.ts      # Great-circle bearing & Haversine distance to Ka'bah
    │   └── hijriCalc.ts       # Local algorithmic Hijri calendar + manual day offset
    ├── services/
    │   ├── goldService.ts     # Fetches XAU/IDR JSON + localStorage 6h cache & fallback
    │   └── storageService.ts  # Persists user lat/lon, offsets, and cached gold price
    ├── scene/
    │   ├── qiblahScene.ts     # Three.js procedural Aula mihrab, golden arc & Ka'bah
    │   └── cameraStretch.ts   # Dolly-zoom FOV + position interpolation controller
    └── ui/
        ├── hudOverlay.ts      # Digital clock, countdown pill, Nishab badge
        └── timelineBar.ts     # 13-marker horizontal progress bar & settings modal

## 2. Core Data Contracts (ESP32-S3 Struct Equivalents)
Keep data structures flat and primitive-based so they map directly to C++ structs in Phase 5:
```typescript
export interface ObserverConfig {
  name: string;
  latitude: number;       // e.g., -6.9667 (Semarang)
  longitude: number;      // e.g., 110.4167
  elevationM: number;     // e.g., 10
  fajrAngle: number;      // default: -20.0
  ishaAngle: number;      // default: -18.0
  duhaStartAngle: number; // default: 4.0
  adzanAwalMins: number;  // default: 45
  imsakMins: number;      // default: 10
  hijriOffsetDays: number;// default: 0 (-2 to +2)
}

export interface NishabCache {
  xauIdrPerOz: number;
  pricePerGramIdr: number;
  nishab85gIdr: number;
  updatedAtIso: string;
  isStale: boolean;
}
```

## 3. Offline & PWA Caching Flow
 * Service Worker (sw.js): Pre-caches index.html, compiled JS/CSS bundles, and fonts on first load (Cache-First strategy).
 * Gold Price Cache (storageService.ts):
   * On startup, load NishabCache from localStorage. If empty (first-ever offline boot), seed with bundled fallback constant (Rp 2,175,782/g).
   * If navigator.onLine and Date.now() - lastFetch > 6 * 3600 * 1000, fetch fresh xau.json asynchronously and update UI upon resolution.

## 4. ESP32-S3 Porting Path (Phase 5 Reference)
 * src/core/solarCalc.ts → astronomy.h (Astronomy_SearchAltitude)
 * src/services/storageService.ts → ESP32 Preferences.h (NVS Flash)
 * src/ui/ → LVGL v9 compact 480x320 / 800x480 screens
 * src/scene/ → Pre-rendered sprite frames or lightweight 2D Qiblah compass arc on MCU
