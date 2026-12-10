/**
 * HUD Overlay - Digital clock, worship window pill, Qiblah readout, Nishab badge
 * Binds to unified #app DOM for 800x480 / 480x320 & responsive displays
 */

import { DailySchedule, HijriDate, NishabCache } from '../core/types';
import { formatHijriDate, getSpecialIslamicDay } from '../core/hijriCalc';
import {
  formatRemaining,
  formatPricePerGram,
  formatNishab,
  getLastUpdatedString,
  loadSettings,
} from '../services/goldService';

/** HUD element references */
export interface HudElements {
  container: HTMLElement;
  topStrip: HTMLElement;
  gregorianDate: HTMLElement;
  hijriDate: HTMLElement;
  locationInfo: HTMLElement;
  syncStatus: HTMLElement;
  heroClock: HTMLElement;
  windowPill: HTMLElement;
  windowLabel: HTMLElement;
  windowCountdown: HTMLElement;
  qiblahPill: HTMLElement;
  qiblahAzimuth: HTMLElement;
  qiblahDistance: HTMLElement;
  qiblahInlineText: HTMLElement;
  nishabPill: HTMLElement;
  goldPrice: HTMLElement;
  nishabValue: HTMLElement;
  lastSynced: HTMLElement;
  refreshGoldBtn: HTMLButtonElement;
}

/** Bind HUD overlay to existing DOM elements */
export function createHudOverlay(): HudElements {
  const container = document.getElementById('hud-overlay')!;

  return {
    container,
    topStrip: container.querySelector('.top-strip')!,
    gregorianDate: document.getElementById('gregorian-date')!,
    hijriDate: document.getElementById('hijri-date')!,
    locationInfo: document.getElementById('location-info')!,
    syncStatus: document.getElementById('sync-status')!,
    heroClock: document.getElementById('hero-clock')!,
    windowPill: document.getElementById('window-pill')!,
    windowLabel: document.getElementById('window-label')!,
    windowCountdown: document.getElementById('window-countdown')!,
    qiblahPill: document.getElementById('qiblah-pill')!,
    qiblahAzimuth: document.getElementById('qiblah-azimuth')!,
    qiblahDistance: document.getElementById('qiblah-distance')!,
    qiblahInlineText: document.getElementById('qiblah-inline-text')!,
    nishabPill: document.getElementById('nishab-pill')!,
    goldPrice: document.getElementById('gold-price')!,
    nishabValue: document.getElementById('nishab-total')!,
    lastSynced: document.getElementById('last-synced')!,
    refreshGoldBtn: document.getElementById('refresh-gold-btn') as HTMLButtonElement,
  };
}

/** Update HUD with current schedule and gold data */
export function updateHud(
  elements: HudElements,
  schedule: DailySchedule,
  goldCache: NishabCache,
  hijri: HijriDate,
  isOnline: boolean
): void {
  const now = new Date();
  const settings = loadSettings();

  // Update Gregorian date
  elements.gregorianDate.textContent = now.toLocaleDateString('id-ID', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // Update Hijri date
  let hijriText = formatHijriDate(hijri);
  const specialDay = getSpecialIslamicDay(hijri);
  if (specialDay) {
    hijriText += ` • ${specialDay}`;
  }
  elements.hijriDate.textContent = hijriText;

  // Update location info
  const obs = schedule.observer;
  elements.locationInfo.textContent = `${obs.name} (${obs.latitude.toFixed(2)}°, ${obs.longitude.toFixed(2)}°)`;

  // Update sync status
  const statusText = elements.syncStatus.querySelector('.status-text')!;
  elements.syncStatus.classList.remove('online', 'stale');
  if (isOnline && !goldCache.isStale) {
    elements.syncStatus.classList.add('online');
    statusText.textContent = 'Sinkron';
  } else if (goldCache.isStale) {
    elements.syncStatus.classList.add('stale');
    statusText.textContent = isOnline ? 'Cache' : 'Offline';
  } else {
    statusText.textContent = 'Offline';
  }

  // Update hero clock (respecting showSeconds setting, always using ':' separator)
  const hh = now.getHours().toString().padStart(2, '0');
  const mm = now.getMinutes().toString().padStart(2, '0');
  const ss = now.getSeconds().toString().padStart(2, '0');
  elements.heroClock.textContent = settings.showSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;

  // Compute live remaining time for active window
  const activeWindow = schedule.activeWindow;
  if (activeWindow) {
    const liveRemainingMs = Math.max(0, activeWindow.end.getTime() - now.getTime());
    elements.windowPill.classList.remove('hidden');
    elements.windowLabel.textContent = activeWindow.name;
    elements.windowCountdown.textContent = `Sisa ${formatRemaining(liveRemainingMs)}`;
    elements.windowPill.classList.toggle('sunnah', activeWindow.isSunnah);
    elements.windowPill.classList.toggle('fardhu', !activeWindow.isSunnah);
  } else {
    // Show next upcoming event countdown when outside active worship window
    const nextEvent = schedule.events.find((e) => e.time.getTime() > now.getTime());
    if (nextEvent) {
      const untilMs = Math.max(0, nextEvent.time.getTime() - now.getTime());
      elements.windowPill.classList.remove('hidden', 'sunnah', 'fardhu');
      elements.windowLabel.textContent = `Menuju ${nextEvent.name}`;
      elements.windowCountdown.textContent = formatRemaining(untilMs);
    } else {
      elements.windowPill.classList.add('hidden');
    }
  }

  // Update Qiblah readout (both inline top-bar badge and 3D floating pill)
  const azText = `${schedule.qiblah.azimuth.toFixed(1)}° ${schedule.qiblah.direction}`;
  const distText = `${Math.round(schedule.qiblah.distanceKm).toLocaleString('id-ID')} km`;
  elements.qiblahAzimuth.textContent = azText;
  elements.qiblahDistance.textContent = distText;
  elements.qiblahInlineText.textContent = `${azText} • ${distText}`;

  // Update Nishab pill
  elements.goldPrice.textContent = formatPricePerGram(goldCache);
  elements.nishabValue.textContent = formatNishab(goldCache);
  elements.lastSynced.textContent = `${getLastUpdatedString(goldCache)}${goldCache.isStale ? ' (cache)' : ''}`;

  // Apply theme to document.body so all drawers/modals/timeline share the theme
  applyTheme(document.body, schedule, settings);
}

/** Toggle Qiblah mode UI state */
export function setQiblahHudMode(elements: HudElements, active: boolean): void {
  document.body.classList.toggle('qiblah-active', active);
  elements.qiblahPill.classList.toggle('hidden', !active);
}

/** Apply day/night theme based on prayer times */
function applyTheme(
  target: HTMLElement,
  schedule: DailySchedule,
  settings: ReturnType<typeof loadSettings>
): void {
  if (settings.theme === 'day') {
    target.classList.remove('night-mode');
    target.classList.add('day-mode');
    return;
  }
  if (settings.theme === 'night') {
    target.classList.remove('day-mode');
    target.classList.add('night-mode');
    return;
  }

  // Auto mode: night between Isya and Adzan Awal
  const now = new Date();
  const isya = schedule.events.find((e) => e.id === 'isya');
  const adzanAwal = schedule.events.find((e) => e.id === 'adzan_awal');

  let isNight = false;
  if (isya && adzanAwal) {
    const isyaTime = isya.time.getTime();
    const adzanTime = adzanAwal.time.getTime();
    const nowTime = now.getTime();
    isNight = nowTime >= isyaTime || nowTime < adzanTime;
  }

  target.classList.toggle('night-mode', isNight);
  target.classList.toggle('day-mode', !isNight);
}

/** Start 1-second clock update loop */
export function startClockLoop(
  elements: HudElements,
  getSchedule: () => DailySchedule,
  getGoldCache: () => NishabCache,
  getHijri: () => HijriDate,
  getOnlineStatus: () => boolean
): () => void {
  const update = () => {
    updateHud(elements, getSchedule(), getGoldCache(), getHijri(), getOnlineStatus());
  };

  update();
  const intervalId = setInterval(update, 1000);
  return () => clearInterval(intervalId);
}
