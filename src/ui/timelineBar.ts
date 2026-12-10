/**
 * Timeline Bar - 13-marker horizontal 24h bar, 13-point schedule modal, & settings drawer
 * Binds to unified #app DOM for 800x480 / 480x320 & responsive displays
 */

import { DailySchedule, ObserverConfig, AppSettings, DEFAULT_OBSERVER } from '../core/types';
import { loadObserverConfig, saveObserverConfig, loadSettings, saveSettings } from '../services/storageService';
import { getDayProgress } from '../core/scheduleEngine';

/** Timeline element references */
export interface TimelineElements {
  container: HTMLElement;
  timelineBar: HTMLElement;
  daylightBand: HTMLElement;
  markersContainer: HTMLElement;
  labelsContainer: HTMLElement;
  needle: HTMLElement;
  nextEventChip: HTMLElement;
  qiblahToggle: HTMLElement;
  qiblahExitBtn: HTMLElement;
  scheduleGrid: HTMLElement;
  settingsButton: HTMLElement;
  settingsDrawer: HTMLElement;
  settingsContent: HTMLElement;
  closeSettings: HTMLElement;
}

/** Bind timeline bar, schedule board, and settings drawer to existing DOM elements */
export function createTimelineBar(): TimelineElements {
  const container = document.getElementById('timeline-bar')!;
  const settingsDrawer = document.getElementById('settings-drawer')!;

  return {
    container,
    timelineBar: document.getElementById('timeline-track')!,
    daylightBand: document.getElementById('daylight-band')!,
    markersContainer: document.getElementById('markers-container')!,
    labelsContainer: document.getElementById('timeline-labels')!,
    needle: document.getElementById('timeline-needle')!,
    nextEventChip: document.getElementById('next-event-chip')!,
    qiblahToggle: document.getElementById('qiblah-toggle-btn')!,
    qiblahExitBtn: document.getElementById('qiblah-exit-btn')!,
    scheduleGrid: document.getElementById('schedule-grid')!,
    settingsButton: document.getElementById('settings-btn')!,
    settingsDrawer,
    settingsContent: document.getElementById('settings-content')!,
    closeSettings: document.getElementById('settings-close')!,
  };
}

/** Key markers whose labels sit cleanly below the 24h track without colliding */
const LABELED_MARKER_IDS = new Set(['subuh', 'syuruq', 'dzuhur', 'ashar', 'maghrib', 'isya']);

/** Render all 13 markers on the 24h timeline + daylight band + 13-point modal grid */
export function renderTimelineMarkers(
  elements: TimelineElements,
  schedule: DailySchedule
): void {
  const { markersContainer, labelsContainer, daylightBand, scheduleGrid, nextEventChip } = elements;
  markersContainer.innerHTML = '';
  labelsContainer.innerHTML = '';
  scheduleGrid.innerHTML = '';

  const now = new Date();

  // Position daylight band between Syuruq and Maghrib
  const syuruq = schedule.events.find((e) => e.id === 'syuruq');
  const maghrib = schedule.events.find((e) => e.id === 'maghrib');
  if (syuruq && maghrib) {
    const startPct = getEventProgress(syuruq.time) * 100;
    const endPct = getEventProgress(maghrib.time) * 100;
    daylightBand.style.left = `${startPct}%`;
    daylightBand.style.width = `${Math.max(0, endPct - startPct)}%`;
  }

  // Keep all 13 core markers (include malam_utama_start, exclude _end helpers)
  const mainMarkers = schedule.events.filter(
    (e) => !e.id.includes('_end')
  );
  const isyaUtamaEnd = schedule.events.find((e) => e.id === 'isya_utama_end');
  const malamUtamaEnd = schedule.events.find((e) => e.id === 'malam_utama_end');

  // Compare by time-of-day progress (0..1) so events on the 24h bar are ordered consistently
  const nowProgress = getDayProgress(now);
  const sortedByDay = [...mainMarkers].sort((a, b) => getEventProgress(a.time) - getEventProgress(b.time));
  const nextEvent = sortedByDay.find((e) => getEventProgress(e.time) > nowProgress) ?? sortedByDay[0];
  if (nextEvent) {
    nextEventChip.textContent = `Berikutnya: ${getShortName(nextEvent.id, nextEvent.name)} ${formatTimeHHMM(nextEvent.time)}`;
  }

  sortedByDay.forEach((event) => {
    const progress = getEventProgress(event.time);
    const pct = progress * 100;
    const markerClass = getMarkerClass(event.id);
    const isPassed = progress < nowProgress;
    const isNext = nextEvent?.id === event.id;
    const timeStr = formatTimeHHMM(event.time);
    const shortLabel = getShortName(event.id, event.name);

    // Tick + dot on track
    const marker = document.createElement('div');
    marker.className = `timeline-marker ${markerClass}${isPassed ? ' passed' : ''}${isNext ? ' is-next' : ''}`;
    marker.style.left = `${pct}%`;
    marker.dataset.eventId = event.id;
    marker.title = `${event.name} • ${timeStr}`;
    marker.innerHTML = `
      <span class="marker-tick" aria-hidden="true"></span>
      <span class="marker-dot" aria-hidden="true"></span>
    `;
    markersContainer.appendChild(marker);

    // Non-overlapping key labels below track
    if (LABELED_MARKER_IDS.has(event.id)) {
      const labelEl = document.createElement('div');
      labelEl.className = `timeline-label-item ${markerClass}${isNext ? ' is-next' : ''}`;
      labelEl.dataset.eventId = event.id;
      labelEl.style.left = `${pct}%`;
      labelEl.innerHTML = `
        <span class="tl-name">${shortLabel}</span>
        <span class="tl-time">${timeStr}</span>
      `;
      labelsContainer.appendChild(labelEl);
    }

    // Digital Board schedule tile
    let displayTime = timeStr;
    if (event.id === 'isya_utama' && isyaUtamaEnd) {
      displayTime = `s/d ${formatTimeHHMM(isyaUtamaEnd.time)}`;
    } else if (event.id === 'malam_utama_start' && malamUtamaEnd) {
      displayTime = `${timeStr}`;
    }

    const item = document.createElement('div');
    item.className = `schedule-item ${markerClass}${isPassed ? ' passed' : ''}${isNext ? ' is-next' : ''}`;
    item.title = `${event.name} • ${displayTime}`;
    item.innerHTML = `
      <div class="schedule-item-left">
        <span class="schedule-dot" aria-hidden="true"></span>
        <span class="schedule-name">${shortLabel}</span>
      </div>
      <span class="schedule-time">${displayTime}</span>
    `;
    scheduleGrid.appendChild(item);
  });

  updateNeedle(elements, getDayProgress(now));
}

function formatTimeHHMM(date: Date): string {
  const hh = date.getHours().toString().padStart(2, '0');
  const mm = date.getMinutes().toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Get progress (0-1) of event through the day */
function getEventProgress(eventTime: Date): number {
  const startOfDay = new Date(eventTime);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(endOfDay.getDate() + 1);
  return Math.min(1, Math.max(0, (eventTime.getTime() - startOfDay.getTime()) / (endOfDay.getTime() - startOfDay.getTime())));
}

/** Get CSS class for marker type */
function getMarkerClass(eventId: string): string {
  const fardhu = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];
  const sunnah = ['duha_awal', 'duha_utama', 'isya_utama', 'tengah_malam', 'malam_utama', 'malam_utama_start'];
  const prep = ['adzan_awal', 'imsak', 'syuruq'];

  if (fardhu.includes(eventId)) return 'marker-fardhu';
  if (sunnah.includes(eventId)) return 'marker-sunnah';
  if (prep.includes(eventId)) return 'marker-prep';
  return 'marker-other';
}

/** Get short display name for marker */
function getShortName(eventId: string, fallbackName: string): string {
  const shorts: Record<string, string> = {
    adzan_awal: 'Adzan Awal',
    imsak: 'Imsak',
    subuh: 'Subuh',
    syuruq: 'Syuruq',
    duha_awal: 'Duha',
    duha_utama: 'Duha Utama',
    dzuhur: 'Dzuhur',
    ashar: 'Ashar',
    maghrib: 'Maghrib',
    isya: 'Isya',
    isya_utama: 'Isya Utama',
    tengah_malam: 'Tgh Malam',
    malam_utama: 'Malam Utama',
    malam_utama_start: 'Malam Utama',
  };
  return shorts[eventId] || fallbackName;
}

/** Update needle position */
export function updateNeedle(elements: TimelineElements, progress: number): void {
  const clamped = Math.min(1, Math.max(0, progress));
  elements.needle.style.left = `${clamped * 100}%`;
}

/** Initialize settings drawer & Qiblah controls */
export function initSettingsDrawer(
  elements: TimelineElements,
  onConfigChange: (config: ObserverConfig) => void,
  onSettingsChange: (settings: AppSettings) => void,
  onQiblahToggle: () => void
): void {
  const {
    settingsButton,
    settingsDrawer,
    qiblahToggle,
    qiblahExitBtn,
    closeSettings,
  } = elements;

  // Settings open/close
  settingsButton.addEventListener('click', () => openSettings(elements));
  closeSettings.addEventListener('click', () => closeSettingsDrawer(elements));
  settingsDrawer.querySelector('.settings-backdrop')!.addEventListener('click', () => closeSettingsDrawer(elements));

  // Qiblah toggle & exit
  qiblahToggle.addEventListener('click', onQiblahToggle);
  qiblahExitBtn.addEventListener('click', onQiblahToggle);

  // Escape key to close settings drawer
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !settingsDrawer.classList.contains('hidden')) {
      closeSettingsDrawer(elements);
    }
  });

  renderSettingsContent(elements, onConfigChange, onSettingsChange);
}

/** Render settings form */
function renderSettingsContent(
  elements: TimelineElements,
  onConfigChange: (config: ObserverConfig) => void,
  onSettingsChange: (settings: AppSettings) => void
): void {
  const config = loadObserverConfig();
  const settings = loadSettings();

  elements.settingsContent.innerHTML = `
    <div class="settings-section">
      <h4>Lokasi</h4>
      <div class="setting-row">
        <label for="city-name">Nama Kota</label>
        <input type="text" id="city-name" value="${config.name}" />
      </div>
      <div class="setting-grid-2">
        <div class="setting-row">
          <label for="latitude">Latitude</label>
          <input type="number" id="latitude" step="0.0001" value="${config.latitude}" />
        </div>
        <div class="setting-row">
          <label for="longitude">Longitude</label>
          <input type="number" id="longitude" step="0.0001" value="${config.longitude}" />
        </div>
      </div>
      <div class="setting-row">
        <label for="elevation">Ketinggian (m)</label>
        <input type="number" id="elevation" value="${config.elevationM}" />
      </div>
      <button id="use-gps" type="button" class="btn btn-secondary">Gunakan Lokasi GPS</button>
    </div>

    <div class="settings-section">
      <h4>Perhitungan Sholat & Hijriah</h4>
      <div class="setting-grid-2">
        <div class="setting-row">
          <label for="fajr-angle">Sudut Subuh (°)</label>
          <input type="number" id="fajr-angle" step="0.1" value="${config.fajrAngle}" />
        </div>
        <div class="setting-row">
          <label for="isha-angle">Sudut Isya' (°)</label>
          <input type="number" id="isha-angle" step="0.1" value="${config.ishaAngle}" />
        </div>
      </div>
      <div class="setting-grid-2">
        <div class="setting-row">
          <label for="duha-angle">Sudut Duha Awal (°)</label>
          <input type="number" id="duha-angle" step="0.1" value="${config.duhaStartAngle}" />
        </div>
        <div class="setting-row">
          <label for="hijri-offset">Offset Hijri (hari)</label>
          <input type="number" id="hijri-offset" min="-2" max="2" value="${config.hijriOffsetDays}" />
        </div>
      </div>
      <div class="setting-grid-2">
        <div class="setting-row">
          <label for="adzan-awal">Adzan Awal (mnt)</label>
          <input type="number" id="adzan-awal" min="30" max="60" value="${config.adzanAwalMins}" />
        </div>
        <div class="setting-row">
          <label for="imsak-mins">Imsak (mnt)</label>
          <input type="number" id="imsak-mins" min="5" max="20" value="${config.imsakMins}" />
        </div>
      </div>
    </div>

    <div class="settings-section">
      <h4>Tampilan & Harga Emas</h4>
      <div class="setting-row">
        <label for="theme">Tema</label>
        <select id="theme">
          <option value="auto" ${settings.theme === 'auto' ? 'selected' : ''}>Otomatis (Siang/Malam)</option>
          <option value="day" ${settings.theme === 'day' ? 'selected' : ''}>Terang</option>
          <option value="night" ${settings.theme === 'night' ? 'selected' : ''}>Gelap</option>
        </select>
      </div>
      <div class="setting-row toggle-row">
        <label for="compact-mode">
          <input type="checkbox" id="compact-mode" ${settings.compactMode ? 'checked' : ''} />
          <span>Mode Kompak (layar kecil)</span>
        </label>
      </div>
      <div class="setting-row toggle-row">
        <label for="show-seconds">
          <input type="checkbox" id="show-seconds" ${settings.showSeconds ? 'checked' : ''} />
          <span>Tampilkan detik pada jam</span>
        </label>
      </div>
      <div class="setting-row toggle-row">
        <label for="hourly-chime">
          <input type="checkbox" id="hourly-chime" ${settings.hourlyChime ? 'checked' : ''} />
          <span>Animasi Kiblat 3D setiap jam</span>
        </label>
      </div>
      <div class="setting-row toggle-row">
        <label for="device-compass">
          <input type="checkbox" id="device-compass" ${settings.deviceCompass ? 'checked' : ''} />
          <span>Kompas perangkat (orientasi Kiblat)</span>
        </label>
      </div>
      <div class="setting-row toggle-row">
        <label for="antam-ref">
          <input type="checkbox" id="antam-ref" ${settings.useAntamReference ? 'checked' : ''} />
          <span>Gunakan referensi harga Antam (retail)</span>
        </label>
      </div>
      <div class="setting-row">
        <label for="antam-multiplier">Pengali spread Antam</label>
        <input type="number" id="antam-multiplier" step="0.01" min="1" max="1.5" value="${settings.antamSpreadMultiplier}" />
      </div>
    </div>

    <div class="settings-actions">
      <button id="save-settings" type="button" class="btn btn-primary">Simpan</button>
      <button id="reset-settings" type="button" class="btn btn-secondary">Reset</button>
    </div>
  `;

  const saveBtn = elements.settingsContent.querySelector('#save-settings')!;
  const resetBtn = elements.settingsContent.querySelector('#reset-settings')!;
  const useGpsBtn = elements.settingsContent.querySelector('#use-gps')!;

  saveBtn.addEventListener('click', () => {
    const newConfig: ObserverConfig = {
      name: (elements.settingsContent.querySelector('#city-name') as HTMLInputElement).value.trim() || DEFAULT_OBSERVER.name,
      latitude: parseFloat((elements.settingsContent.querySelector('#latitude') as HTMLInputElement).value) || DEFAULT_OBSERVER.latitude,
      longitude: parseFloat((elements.settingsContent.querySelector('#longitude') as HTMLInputElement).value) || DEFAULT_OBSERVER.longitude,
      elevationM: parseInt((elements.settingsContent.querySelector('#elevation') as HTMLInputElement).value, 10) || 0,
      fajrAngle: parseFloat((elements.settingsContent.querySelector('#fajr-angle') as HTMLInputElement).value) || DEFAULT_OBSERVER.fajrAngle,
      ishaAngle: parseFloat((elements.settingsContent.querySelector('#isha-angle') as HTMLInputElement).value) || DEFAULT_OBSERVER.ishaAngle,
      duhaStartAngle: parseFloat((elements.settingsContent.querySelector('#duha-angle') as HTMLInputElement).value) || DEFAULT_OBSERVER.duhaStartAngle,
      adzanAwalMins: parseInt((elements.settingsContent.querySelector('#adzan-awal') as HTMLInputElement).value, 10) || DEFAULT_OBSERVER.adzanAwalMins,
      imsakMins: parseInt((elements.settingsContent.querySelector('#imsak-mins') as HTMLInputElement).value, 10) || DEFAULT_OBSERVER.imsakMins,
      hijriOffsetDays: parseInt((elements.settingsContent.querySelector('#hijri-offset') as HTMLInputElement).value, 10) || 0,
    };

    const newSettings: AppSettings = {
      useAntamReference: (elements.settingsContent.querySelector('#antam-ref') as HTMLInputElement).checked,
      antamSpreadMultiplier: parseFloat((elements.settingsContent.querySelector('#antam-multiplier') as HTMLInputElement).value) || 1.16,
      theme: (elements.settingsContent.querySelector('#theme') as HTMLSelectElement).value as 'auto' | 'day' | 'night',
      compactMode: (elements.settingsContent.querySelector('#compact-mode') as HTMLInputElement).checked,
      showSeconds: (elements.settingsContent.querySelector('#show-seconds') as HTMLInputElement).checked,
      hourlyChime: (elements.settingsContent.querySelector('#hourly-chime') as HTMLInputElement).checked,
      deviceCompass: (elements.settingsContent.querySelector('#device-compass') as HTMLInputElement).checked,
    };

    saveObserverConfig(newConfig);
    saveSettings(newSettings);
    onConfigChange(newConfig);
    onSettingsChange(newSettings);
    closeSettingsDrawer(elements);
  });

  resetBtn.addEventListener('click', () => {
    if (confirm('Reset semua pengaturan ke default?')) {
      const defaults: AppSettings = {
        useAntamReference: false,
        antamSpreadMultiplier: 1.16,
        theme: 'auto',
        compactMode: false,
        showSeconds: true,
        hourlyChime: true,
        deviceCompass: true,
      };
      saveObserverConfig(DEFAULT_OBSERVER);
      saveSettings(defaults);
      onConfigChange(DEFAULT_OBSERVER);
      onSettingsChange(defaults);
      renderSettingsContent(elements, onConfigChange, onSettingsChange);
    }
  });

  useGpsBtn.addEventListener('click', () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          (elements.settingsContent.querySelector('#latitude') as HTMLInputElement).value = pos.coords.latitude.toFixed(4);
          (elements.settingsContent.querySelector('#longitude') as HTMLInputElement).value = pos.coords.longitude.toFixed(4);
          (elements.settingsContent.querySelector('#elevation') as HTMLInputElement).value = Math.round(pos.coords.altitude || 0).toString();
        },
        (err) => alert('Gagal mendapatkan lokasi: ' + err.message)
      );
    } else {
      alert('Geolocation tidak didukung browser ini');
    }
  });
}

/** Open settings drawer */
export function openSettings(elements: TimelineElements): void {
  elements.settingsDrawer.classList.remove('hidden');
  elements.settingsButton.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
}

/** Close settings drawer */
export function closeSettingsDrawer(elements: TimelineElements): void {
  elements.settingsDrawer.classList.add('hidden');
  elements.settingsButton.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}
