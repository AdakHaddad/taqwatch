# AGENTS.md — AI Coding Guidelines & Project Constraints

## 1. Project Identity
We are building **Mizan / Compact Muslim Clock**, an offline-first smart clock web prototype (Vite + TypeScript + Three.js) designed to be ported cleanly to an **ESP32-S3 (C++ / LVGL)** physical desk clock in Phase 5.

## 2. Core Engineering Rules (Strict)
1. **100% Offline-First Prayer & Solar Math:**
   - NEVER call external APIs for prayer times, Hijri dates, solar elevation angles, or Qiblah bearings.
   - All astronomical calculations MUST run locally using `astronomy-engine` (matching `astronomy.h` in C++).
2. **Strict Decoupling (MCU Portability):**
   - `src/core/` MUST contain **pure TypeScript functions and plain data interfaces only**.
   - NEVER import `three`, `window`, `document`, or `localStorage` inside `src/core/`. Every function in `src/core/` must be deterministic and easily translatable to C++ structs/functions for ESP32-S3.
3. **Graceful Network Degradation (Gold Nishab API):**
   - Only `src/services/goldService.ts` may use `fetch()`.
   - Always read from `localStorage` first on boot, display the cached value immediately with a `lastUpdated` timestamp, and refresh in the background every 6 hours. Never block UI rendering on network calls.
4. **Compact Display Ergonomics:**
   - Design for small landscape displays (`800x480` / `480x320` aspect ratios) with high-contrast legibility at a glance, plus responsive scaling for desktop/tablet browsers.

## 3. Code Style & Stack
- **Build Tool:** Vite + TypeScript (strict mode)
- **3D Engine:** Three.js (procedural geometries only — no external `.glb`/`.gltf` model downloads so the PWA bundle stays < 300 KB and works offline)
- **Astronomy:** `astronomy-engine`
- **Styling:** Tailwind CSS or clean modular CSS with CSS custom properties for Day/Night auto-dimming themes.
