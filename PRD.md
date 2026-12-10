# PRD.md — Product Requirements Document

## 1. Product Vision
A compact, distraction-free Muslim companion clock that displays exact astronomical prayer and sunnah worship windows, live Zakat Nishab (85g gold), and an interactive 3D Qiblah visualization stretching from a local Aula/Masjid mihrab view toward the Ka'bah.

## 2. Daily Worship & Solar Markers (13-Point Schedule)
Given observer coordinates `(latitude, longitude, elevation)` and local date, compute the following markers in chronological order:

| # | Marker ID | Display Name (ID) | Exact Rule / Astronomical Formula |
| :- | :--- | :--- | :--- |
| 1 | `adzan_awal` | **Adzan Awal** | `Subuh - 45 minutes` *(user-configurable 30–60m)* |
| 2 | `imsak` | **Imsak** | `Subuh - 10 minutes` *(equivalent to 50 medium Qur'an verses)* |
| 3 | `subuh` | **Subuh** | Morning solar depression angle = `-20.0°` *(Kemenag RI standard)* |
| 4 | `syuruq` | **Syuruq** | Upper limb sunrise (`0.0°` apparent horizon / `-0.833°` geometric) |
| 5 | `duha_awal` | **Awal Waktu Duha** | Exact timestamp when morning solar altitude reaches **`+4.0°`** after Syuruq |
| 6 | `duha_utama` | **Waktu Utama Duha** | `Syuruq + 0.25 * (Dzuhur - Syuruq)` *(1/4 siang pertama)* |
| 7 | `dzuhur` | **Waktu Dzuhur** | Solar transit (meridian passage) + `2 minutes` ikhtiyat |
| 8 | `ashar` | **Waktu Ashar** | Shafi'i shadow rule: shadow length = `1.0x object height + noon shadow` |
| 9 | `maghrib` | **Waktu Maghrib** | Upper limb sunset + `2 minutes` ikhtiyat |
| 10 | `isya` | **Waktu Isya'** | Evening solar depression angle = `-18.0°` *(Kemenag RI standard)* |
| 11 | `isya_utama` | **Utama Sholat Isya'** | Window from `Isya'` until `Maghrib + (1/3 * NightDuration)` |
| 12 | `tengah_malam` | **Pertengahan Malam** | `Maghrib + (0.5 * NightDuration)` *(waktu mulai boleh sahur)* |
| 13 | `malam_utama` | **Utama Sholat Malam** | Window from `Maghrib + (4/6 * NightDuration)` through `5/6` to `Subuh` |

*Where `NightDuration = NextDay.Subuh - Today.Maghrib`.*

## 3. Live Gold Price & Nishab Zakat Tracker
- **Primary Spot Endpoint:** `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json` (returns `1 Troy Ounce XAU` in `IDR`).
- **Conversion Math:**
  - `pricePerGramIDR = xauToIdr / 31.1034768`
  - `nishabMaalIDR = pricePerGramIDR * 85` *(85 grams pure gold)*
  - `nishabMonthlyIDR = nishabMaalIDR / 12` *(Zakat Penghasilan reference)*
- **Reference Baseline (Dec 2026):** Spot XAU/IDR `~67,674,400` (`~Rp 2,175,782/g`, Nishab 85g `~Rp 184,941,470`), Antam retail `Rp 2,525,000/g` (Nishab 85g `Rp 214,625,000`) — support an optional toggle or spread multiplier for Antam retail reference.
- **Offline Behavior:** Cache response in `localStorage`. Refresh every 6 hours. Display `Last Synced` badge if offline.

## 4. Interactive 3D Qiblah ("Aula/Masjid -> Ka'bah")
- **Idle State (Clock Mode):** Subtle 3D architectural view from inside a minimalist Aula/Masjid mihrab looking out along the local horizon.
- **Stretch Transition (Qiblah Mode — triggered on tap or top-of-hour chime):**
  - Camera performs a smooth **dolly-zoom stretch** (translating forward along the exact Great Circle Qiblah azimuth while narrowing FOV from `60°` to `28°`), visually bridging the distance from the Aula floor across a glowing golden meridian arc straight to a stylized 3D **Ka'bah** at the horizon.
  - Displays exact **Qiblah Azimuth** (e.g., `294.5° WNW` for Semarang) and **Great Circle Distance** (`~8,325 km`).
  - Optional mobile/tablet `DeviceOrientationEvent` compass sync so rotating the device rotates the Aula orientation live.

## 5. Compact UI Layout
1. **Top Status Strip:** Gregorian & Hijri date (`±1 day` offset adjustable), City/Coordinates, Offline/Gold Sync status dot.
2. **Center Hero:** Large high-contrast `HH:MM:SS` digital clock + active worship window pill & live countdown (e.g., `UTAMA DUHA • Sisa 01:12:40`).
3. **Nishab Pill:** Compact `Emas: Rp 2,18jt/g | Nishab 85g: Rp 184,9jt` ticker.
4. **Bottom Progress Timeline:** Horizontal bar plotting all 13 markers across the 24-hour cycle with a `"Kiblat 3D"` toggle button.
