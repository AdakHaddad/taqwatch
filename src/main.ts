/**
 * Main App Entry Point - Mizan Compact Muslim Clock
 * Bootstraps HUD, Timeline, Qiblah 3D Scene, and starts render loops
 */

import { 
  computeDailySchedule, 
  getTodayHijri,
  getSolarPosition,
  ObserverConfig,
  DailySchedule,
  HijriDate,
  NishabCache
} from './core';

import { 
  createHudOverlay, 
  updateHud, 
  startClockLoop,
  setQiblahHudMode
} from './ui/hudOverlay';

import { 
  createTimelineBar, 
  renderTimelineMarkers, 
  updateNeedle,
  initSettingsDrawer,
} from './ui/timelineBar';

import { 
  getGoldPrice, 
  forceRefreshGoldPrice,
  loadSettings,
  saveSettings,
  AppSettings
} from './services/goldService';

import { 
  loadObserverConfig, 
  saveObserverConfig 
} from './services/storageService';

import { 
  createQiblahScene, 
  updateSceneForTime,
  resizeScene,
  disposeScene,
  QiblahSceneObjects 
} from './scene/qiblahScene';

import { 
  createCameraStretch, 
  toggleQiblahMode,
  createHourlyChime,
  CameraStretchController
} from './scene/cameraStretch';

import './styles/main.css';

/** App State */
interface AppState {
  observer: ObserverConfig;
  schedule: DailySchedule;
  hijri: HijriDate;
  goldCache: NishabCache;
  isOnline: boolean;
  qiblahMode: boolean;
  cleanup: (() => void)[];
  // 3D Scene
  qiblahScene: QiblahSceneObjects;
  cameraStretch: CameraStretchController;
  stopHourlyChime: () => void;
  animationFrameId: number;
}

/** Initialize app */
async function initApp(): Promise<AppState> {
  // Load persisted config
  let observer = loadObserverConfig();
  const settings = loadSettings();
  
  // Apply compact mode class
  if (settings.compactMode) {
    document.body.classList.add('compact-mode');
  }
  
  // Apply theme
  document.body.classList.add(settings.theme === 'night' ? 'night-mode' : 'day-mode');
  
  // Initial computations
  let schedule = computeDailySchedule(observer, new Date());
  let hijri = getTodayHijri(observer);
  let goldCache = await getGoldPrice();
  
  // Online detection
  let isOnline = navigator.onLine;
  window.addEventListener('online', () => { 
    isOnline = true; 
    refreshGoldIfNeeded();
  });
  window.addEventListener('offline', () => { isOnline = false; });
  
  // Listen for gold price updates
  window.addEventListener('goldPriceUpdated', (e: Event) => {
    const customEvent = e as CustomEvent<NishabCache>;
    goldCache = customEvent.detail;
    renderUI();
  });
  
  // Create UI components
  const hudElements = createHudOverlay();
  const timelineElements = createTimelineBar();
  
  // Create Qiblah 3D Scene
  const qiblahContainer = document.getElementById('qiblah-canvas-container')!;
  const qiblahScene = createQiblahScene(qiblahContainer, observer, schedule.qiblah);
  const cameraStretch = createCameraStretch(qiblahScene, schedule.qiblah);
  
  // Store mode start time for auto-exit
  (cameraStretch as any).modeStartTime = 0;
  
  let animationFrameId = 0;
  
  // Render initial UI
  function renderUI() {
    updateHud(hudElements, schedule, goldCache, hijri, isOnline);
    renderTimelineMarkers(timelineElements, schedule);
    updateNeedle(timelineElements, getDayProgress(new Date()));
  }
  
  renderUI();
  
  // Start clock loop (updates every second)
  const stopClock = startClockLoop(
    hudElements,
    () => schedule,
    () => goldCache,
    () => hijri,
    () => isOnline
  );
  
  // Start timeline needle update loop (updates every 30 seconds)
  const stopNeedle = startNeedleLoop(timelineElements);
  
  // Schedule refresh at midnight
  const stopMidnight = scheduleMidnightRefresh(() => {
    refreshAll();
    renderUI();
    // Update 3D scene with new qiblah data
    updateQiblahScene();
  });
  
  // Settings drawer handlers
  function onConfigChange(newConfig: ObserverConfig) {
    observer = newConfig;
    saveObserverConfig(newConfig);
    refreshAll();
    renderUI();
    updateQiblahScene();
  }
  
  async function onSettingsChange(newSettings: AppSettings) {
    saveSettings(newSettings);
    applySettings(newSettings);
    goldCache = await getGoldPrice();
    renderUI();
  }
  
  async function onQiblahToggle() {
    const isNowQiblah = await toggleQiblahMode(cameraStretch);
    if (isNowQiblah) {
      (cameraStretch as any).modeStartTime = Date.now();
    }
    setQiblahHudMode(hudElements, isNowQiblah);
    updateQiblahToggleButton(isNowQiblah);
  }
  
  function applySettings(settings: AppSettings) {
    document.body.classList.toggle('compact-mode', settings.compactMode);
    document.body.classList.toggle('night-mode', settings.theme === 'night');
    document.body.classList.toggle('day-mode', settings.theme === 'day');
  }
  
  function refreshAll() {
    const now = new Date();
    schedule = computeDailySchedule(observer, now);
    hijri = getTodayHijri(observer);
  }
  
  async function refreshGoldIfNeeded() {
    goldCache = await getGoldPrice();
  }
  
  function updateQiblahScene() {
    if (qiblahScene && cameraStretch) {
      // Recreate scene with new qiblah data (or update existing)
      // For now, update the camera stretch target
      const newQiblahData = schedule.qiblah;
      // Update horizon arc and beam rotation
      const qiblahRad = THREE.MathUtils.degToRad(newQiblahData.azimuth);
      
      // Update kaaba position
      const kaabaDistance = 5000;
      qiblahScene.kaaba.position.set(
        Math.sin(qiblahRad) * kaabaDistance,
        5,
        Math.cos(qiblahRad) * kaabaDistance
      );
      qiblahScene.kaaba.rotation.y = THREE.MathUtils.degToRad(newQiblahData.azimuth + 180);
      
      // Update horizon arc
      qiblahScene.horizonArc.rotation.y = qiblahRad;
      
      // Update qiblah beam
      qiblahScene.qiblahBeam.rotation.y = THREE.MathUtils.degToRad(newQiblahData.azimuth + 180);
    }
  }
  
  // Start 3D render loop
  const stopRenderLoop = startRenderLoop(qiblahScene, cameraStretch, observer);
  
  // Start hourly chime trigger
  const stopHourlyChime = createHourlyChime(cameraStretch, () => {
    (cameraStretch as any).modeStartTime = Date.now();
    setQiblahHudMode(hudElements, true);
    updateQiblahToggleButton(true);
  });

  // Manual gold price refresh button
  hudElements.refreshGoldBtn.addEventListener('click', async () => {
    hudElements.refreshGoldBtn.classList.add('spinning');
    hudElements.refreshGoldBtn.disabled = true;
    try {
      goldCache = await forceRefreshGoldPrice();
      renderUI();
    } finally {
      hudElements.refreshGoldBtn.classList.remove('spinning');
      hudElements.refreshGoldBtn.disabled = false;
    }
  });
  
  // Settings drawer
  initSettingsDrawer(timelineElements, onConfigChange, onSettingsChange, onQiblahToggle);
  
  // Handle window resize
  window.addEventListener('resize', () => {
    resizeScene(qiblahScene, qiblahContainer.clientWidth, qiblahContainer.clientHeight);
  });
  
  // Handle visibility change (pause when hidden)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      // Could pause render loop here
    }
  });
  
  return {
    observer,
    schedule,
    hijri,
    goldCache,
    isOnline,
    qiblahMode: false,
    cleanup: [stopClock, stopNeedle, stopMidnight, stopRenderLoop, stopHourlyChime],
    qiblahScene,
    cameraStretch,
    stopHourlyChime,
    animationFrameId
  };
}

/** Start 3D render loop */
function startRenderLoop(
  sceneObjects: QiblahSceneObjects,
  cameraStretch: CameraStretchController,
  observer: ObserverConfig
): () => void {
  let lastTime = performance.now();
  let animationFrameId = 0;
  
  function animate() {
    const now = performance.now();
    const deltaTime = now - lastTime;
    lastTime = now;
    
    // Update camera stretch animation
    cameraStretch.update(deltaTime);
    
    // Update scene for time of day
    const solarPos = getSolarPosition(observer, new Date());
    const isDay = solarPos ? solarPos.altitude > -5 : false;
    updateSceneForTime(sceneObjects, solarPos?.altitude || -90, solarPos?.azimuth || 0, isDay);
    
    // Render
    sceneObjects.renderer.render(sceneObjects.scene, sceneObjects.camera);
    
    animationFrameId = requestAnimationFrame(animate);
  }
  
  animate();
  
  return () => {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
    }
    disposeScene(sceneObjects);
  };
}

/** Start needle position update loop */
function startNeedleLoop(elements: ReturnType<typeof createTimelineBar>): () => void {
  const update = () => {
    updateNeedle(elements, getDayProgress(new Date()));
  };
  
  update();
  const intervalId = setInterval(update, 30000);
  return () => clearInterval(intervalId);
}

/** Schedule midnight refresh */
function scheduleMidnightRefresh(callback: () => void): () => void {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 1, 0);
  
  const msUntilMidnight = tomorrow.getTime() - now.getTime();
  const timeoutId = setTimeout(() => {
    callback();
    scheduleMidnightRefresh(callback);
  }, msUntilMidnight);
  
  return () => clearTimeout(timeoutId);
}

/** Get day progress helper */
function getDayProgress(date: Date): number {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(endOfDay.getDate() + 1);
  return (date.getTime() - startOfDay.getTime()) / (endOfDay.getTime() - startOfDay.getTime());
}

/** Update Qiblah toggle button in UI */
function updateQiblahToggleButton(isQiblahMode: boolean) {
  const btn = document.getElementById('qiblah-toggle-btn');
  if (btn) {
    btn.classList.toggle('active', isQiblahMode);
    btn.setAttribute('aria-pressed', isQiblahMode.toString());
    const label = btn.querySelector('.btn-label');
    if (label) {
      label.textContent = isQiblahMode ? 'Kembali ke Jam' : 'Kiblat 3D';
    }
  }
}

/** Boot the app */
initApp().then(state => {
  console.log('🕋 Mizan Compact Muslim Clock initialized');
  console.log('Observer:', state.observer.name);
  console.log('Qiblah:', state.schedule.qiblah.azimuth.toFixed(1) + '° ' + state.schedule.qiblah.direction);
  console.log('Active window:', state.schedule.activeWindow?.name);
  
  // Expose for debugging
  (window as any).__MIZAN__ = state;
}).catch(err => {
  console.error('Failed to initialize app:', err);
  document.body.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;height:100vh;padding:20px;text-align:center;">
      <div>
        <h1 style="color:#ef4444;margin-bottom:16px;">Gagal Memuat</h1>
        <p>${err.message}</p>
        <button onclick="location.reload()" style="margin-top:16px;padding:12px 24px;background:#0ea5e9;color:white;border:none;border-radius:8px;cursor:pointer;">Coba Lagi</button>
      </div>
    </div>
  `;
});

// Import THREE for use in main.ts (for qiblahScene update)
import * as THREE from 'three';
