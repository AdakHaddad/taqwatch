# PLAN.md — Implementation Roadmap

## Phase 1: Project Setup & Pure Offline Math Engine
- [ ] Initialize Vite + TypeScript project and install `astronomy-engine` and `three` (`@types/three`).
- [ ] Implement `src/core/types.ts` with default Semarang coordinates (`-6.9667, 110.4167`).
- [ ] Implement `src/core/solarCalc.ts` using `Astronomy.SearchAltitude` to find exact timestamps for `-20°` Subuh, `0°` Syuruq, `+4.0°` Awal Duha, Transit Dzuhur, Shafi'i Ashar, Maghrib, and `-18°` Isya'.
- [ ] Implement `src/core/scheduleEngine.ts` to compute all 13 markers (including `1/4` siang Utama Duha, `1/3` night Utama Isya', `1/2` night Pertengahan Malam, and `4/6`–`5/6` Utama Malam) and return the active window + remaining seconds.
- [ ] Implement `src/core/qiblahMath.ts` (Great Circle azimuth & distance to Ka'bah `21.4225° N, 39.8262° E`) and `src/core/hijriCalc.ts`.

## Phase 2: Gold Price API & Offline Storage Service
- [ ] Implement `src/services/storageService.ts` for `localStorage` persistence.
- [ ] Implement `src/services/goldService.ts` fetching `xau.json`, dividing by `31.1034768`, multiplying by `85`, and caching for 6 hours with offline fallback.

## Phase 3: Compact HUD & 13-Marker Timeline UI
- [ ] Build `src/ui/hudOverlay.ts` featuring high-contrast `HH:MM:SS` clock, Hijri/Gregorian header, active worship window pill, and Nishab 85g badge.
- [ ] Build `src/ui/timelineBar.ts` plotting all 13 markers across a 24h bar with current-time needle and a compact settings drawer (City/GPS, Hijri `±1` offset, Antam spread toggle).
- [ ] Add automatic night-mode dimming between `Isya'` and `Adzan Awal`.

## Phase 4: Three.js "Aula/Masjid -> Ka'bah" Qiblah Visualization
- [ ] Build `src/scene/qiblahScene.ts` with procedural Islamic mihrab arches, geometric floor grid, curved horizon arc, glowing Qiblah beam, and stylized 3D Ka'bah.
- [ ] Build `src/scene/cameraStretch.ts` implementing smooth dolly-zoom camera + FOV stretch animation when toggling **Qiblah View**.
- [ ] Add optional `DeviceOrientationEvent` compass rotation for mobile/tablet devices.

## Phase 5: PWA Offline Packaging & ESP32-S3 Prep
- [ ] Configure `public/manifest.json` and `public/sw.js` so the app installs as a fullscreen offline kiosk clock.
- [ ] Verify 100% offline boot in Chrome DevTools (`Offline` network mode).
- [ ] Export `src/core/` specs for ESP32-S3 + `astronomy.h` + LVGL firmware port.
