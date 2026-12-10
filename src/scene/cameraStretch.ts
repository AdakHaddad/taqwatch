/**
 * Camera Stretch Animation - Dolly-Zoom FOV Transition
 * Smoothly transitions from Aula interior (60° FOV) to Ka'bah view (28° FOV)
 * with forward translation along Qiblah azimuth
 */

import * as THREE from 'three';
import type { QiblahSceneObjects } from './qiblahScene';
import type { QiblahData } from '../core/types';

export interface StretchConfig {
  /** Starting FOV (Aula interior view) */
  startFov: number;
  /** Ending FOV (Ka'bah close-up view) */
  endFov: number;
  /** Animation duration in milliseconds */
  duration: number;
  /** Distance to translate forward during stretch */
  translateDistance: number;
  /** Easing function */
  easing: (t: number) => number;
}

/** Default stretch configuration */
export const DEFAULT_STRETCH_CONFIG: StretchConfig = {
  startFov: 60,
  endFov: 28,
  duration: 2500,
  translateDistance: 4800, // Move most of the way to Ka'bah
  easing: (t: number) => t < 0.5 
    ? 2 * t * t 
    : 1 - Math.pow(-2 * t + 2, 2) / 2 // easeInOutQuad
};

export interface CameraStretchController {
  isAnimating: boolean;
  isQiblahMode: boolean;
  progress: number; // 0 = clock mode, 1 = qiblah mode
  start: () => Promise<void>;
  reverse: () => Promise<void>;
  update: (_deltaTime: number) => void;
  setProgress: (progress: number) => void;
}

/** Create camera stretch controller */
export function createCameraStretch(
  objects: QiblahSceneObjects,
  qiblahData: QiblahData,
  config: Partial<StretchConfig> = {}
): CameraStretchController {
  const { camera, kaaba, qiblahBeam, horizonArc } = objects;
  
  const stretchConfig: StretchConfig = {
    ...DEFAULT_STRETCH_CONFIG,
    ...config
  };
  
  // Calculate the target camera position (along qiblah azimuth)
  const qiblahRad = THREE.MathUtils.degToRad(qiblahData.azimuth);
  const targetPosition = new THREE.Vector3(
    Math.sin(qiblahRad) * stretchConfig.translateDistance,
    camera.position.y,
    Math.cos(qiblahRad) * stretchConfig.translateDistance
  );
  
  // Target look-at point (slightly above Ka'bah base)
  const targetTarget = new THREE.Vector3(
    Math.sin(qiblahRad) * (stretchConfig.translateDistance + 100),
    8, // Ka'bah height center
    Math.cos(qiblahRad) * (stretchConfig.translateDistance + 100)
  );
  
  // Initial state
  const initialPosition = camera.position.clone();
  const initialTarget = new THREE.Vector3(0, 1.6, 0); // Looking at mihrab center
  const initialFov = stretchConfig.startFov;
  
  let isAnimating = false;
  let isQiblahMode = false;
  let progress = 0;
  let startTime = 0;
  
  /** Easing functions */
  const easings = {
    easeInOutQuad: (t: number) => t < 0.5 
      ? 2 * t * t 
      : 1 - Math.pow(-2 * t + 2, 2) / 2,
    easeOutCubic: (t: number) => 1 - Math.pow(1 - t, 3),
    easeInOutCubic: (t: number) => t < 0.5
      ? 4 * t * t * t
      : 1 - Math.pow(-2 * t + 2, 3) / 2,
    easeOutElastic: (t: number) => {
      const c4 = (2 * Math.PI) / 3;
      return t === 0 ? 0 : t === 1 ? 1 
        : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    }
  };
  
  const easingFn = stretchConfig.easing || easings.easeInOutQuad;
  
  /** Start forward animation (Clock → Qiblah) */
  async function start(): Promise<void> {
    if (isAnimating && isQiblahMode) return;
    
    isAnimating = true;
    startTime = performance.now();
    isQiblahMode = true;
    objects.isQiblahMode = true;
    
    return new Promise((resolve) => {
      const animate = () => {
        const elapsed = performance.now() - startTime;
        const t = Math.min(elapsed / stretchConfig.duration, 1);
        const eased = easingFn(t);
        
        progress = eased;
        applyStretch(eased);
        
        // Update beam and arc visibility during transition
        updateTransitionEffects(eased);
        
        if (t < 1) {
          requestAnimationFrame(animate);
        } else {
          isAnimating = false;
          isQiblahMode = true;
          progress = 1;
          // Ensure exact final values
          camera.fov = stretchConfig.endFov;
          camera.position.copy(targetPosition);
          camera.lookAt(targetTarget);
          camera.updateProjectionMatrix();
          resolve();
        }
      };
      requestAnimationFrame(animate);
    });
  }
  
  /** Reverse animation (Qiblah → Clock) */
  async function reverse(): Promise<void> {
    if (isAnimating && !isQiblahMode) return;
    
    isAnimating = true;
    startTime = performance.now();
    isQiblahMode = false;
    objects.isQiblahMode = false;
    
    // Current state becomes start
    const startPos = camera.position.clone();
    const startTarget = new THREE.Vector3();
    camera.getWorldDirection(startTarget);
    startTarget.multiplyScalar(10).add(camera.position);
    const startFov = camera.fov;
    
    return new Promise((resolve) => {
      const animate = () => {
        const elapsed = performance.now() - startTime;
        const t = Math.min(elapsed / stretchConfig.duration, 1);
        const eased = easingFn(t);
        
        // Reverse progress (1 → 0)
        const revProgress = 1 - eased;
        progress = revProgress;
        
        // Interpolate back to initial state
        camera.position.lerpVectors(startPos, initialPosition, eased);
        camera.fov = THREE.MathUtils.lerp(startFov, initialFov, eased);
        
        const currentTarget = new THREE.Vector3();
        currentTarget.lerpVectors(startTarget, initialTarget, eased);
        camera.lookAt(currentTarget);
        camera.updateProjectionMatrix();
        
        updateTransitionEffects(revProgress);
        
        if (t < 1) {
          requestAnimationFrame(animate);
        } else {
          isAnimating = false;
          isQiblahMode = false;
          progress = 0;
          // Restore exact initial values
          camera.position.copy(initialPosition);
          camera.lookAt(initialTarget);
          camera.fov = initialFov;
          camera.updateProjectionMatrix();
          resolve();
        }
      };
      requestAnimationFrame(animate);
    });
  }
  
  /** Apply stretch transformation at given progress (0-1) */
  function applyStretch(progressValue: number) {
    // Position: interpolate from initial to target
    camera.position.lerpVectors(initialPosition, targetPosition, progressValue);
    
    // FOV: interpolate from start to end
    camera.fov = THREE.MathUtils.lerp(stretchConfig.startFov, stretchConfig.endFov, progressValue);
    
    // Target: interpolate from mihrab center to Ka'bah
    const currentTarget = new THREE.Vector3();
    currentTarget.lerpVectors(initialTarget, targetTarget, progressValue);
    camera.lookAt(currentTarget);
    
    camera.updateProjectionMatrix();
  }
  
  /** Update visual effects during transition */
  function updateTransitionEffects(progressValue: number) {
    // Qiblah beam - fade in/out intensity
    if (qiblahBeam) {
      const beamMesh = (qiblahBeam as any).beamMesh;
      const coreMesh = (qiblahBeam as any).coreMesh;
      if (beamMesh) beamMesh.material.opacity = 0.15 + progressValue * 0.25;
      if (coreMesh) coreMesh.material.opacity = 0.3 + progressValue * 0.3;
      
      // Scale beam length during transition
      const beamScale = 0.3 + progressValue * 0.7;
      qiblahBeam.scale.z = beamScale;
    }
    
    // Horizon arc - fade in particles
    if (horizonArc) {
      const particles = (horizonArc as any).particles;
      const arcMesh = (horizonArc as any).arcMesh;
      if (particles) particles.material.opacity = progressValue * 0.8;
      if (arcMesh) arcMesh.material.opacity = 0.3 + progressValue * 0.3;
    }
    
    // Ka'bah - fade in glow
    if (kaaba) {
      const glowMesh = (kaaba as any).glowMesh;
      if (glowMesh) glowMesh.material.opacity = 0.01 + progressValue * 0.05;
    }
    
    // Aula interior - fade out as we leave
    if (objects.aulaGroup) {
      objects.aulaGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach(m => {
              if (m.transparent) m.opacity = 1 - progressValue * 0.8;
            });
          } else if (obj.material.transparent) {
            obj.material.opacity = 1 - progressValue * 0.8;
          }
        }
      });
    }
  }
  
  /** Update animation frame (call in render loop) */
  function update(_deltaTime: number) {
    // Animate Ka'bah glow pulse when in Qiblah mode
    if (isQiblahMode && kaaba) {
      const glowMesh = (kaaba as any).glowMesh;
      const bandMesh = (kaaba as any).bandMesh;
      const stoneMesh = (kaaba as any).stoneMesh;
      const time = Date.now() * 0.001;
      
      if (glowMesh) {
        glowMesh.material.opacity = 0.02 + Math.sin(time * 2) * 0.01;
        glowMesh.scale.setScalar(1 + Math.sin(time * 1.5) * 0.02);
      }
      if (bandMesh) {
        bandMesh.material.emissiveIntensity = 0.3 + Math.sin(time * 3) * 0.1;
      }
      if (stoneMesh) {
        stoneMesh.material.emissiveIntensity = 0.5 + Math.sin(time * 4) * 0.2;
      }
    }
    
    // Animate horizon arc particles
    if (horizonArc && (horizonArc as any).particles) {
      const particles = (horizonArc as any).particles;
      const positions = particles.geometry.attributes.position.array;
      const time = Date.now() * 0.0008;
      
      for (let i = 0; i < positions.length / 3; i++) {
        positions[i * 3 + 1] += Math.sin(time + i * 0.15) * 0.05;
      }
      particles.geometry.attributes.position.needsUpdate = true;
    }
    
    // Animate qiblah beam subtle pulse
    if (qiblahBeam && isQiblahMode) {
      const beamMesh = (qiblahBeam as any).beamMesh;
      const coreMesh = (qiblahBeam as any).coreMesh;
      const time = Date.now() * 0.002;
      
      if (beamMesh) {
        beamMesh.material.opacity = 0.35 + Math.sin(time) * 0.05;
      }
      if (coreMesh) {
        coreMesh.material.opacity = 0.5 + Math.sin(time * 1.3) * 0.08;
      }
    }
  }
  
  /** Set progress directly (for manual control) */
  function setProgress(progressValue: number) {
    const clamped = THREE.MathUtils.clamp(progressValue, 0, 1);
    progress = clamped;
    applyStretch(clamped);
    updateTransitionEffects(clamped);
    isQiblahMode = clamped > 0.5;
    objects.isQiblahMode = isQiblahMode;
  }
  
  return {
    get isAnimating() { return isAnimating; },
    get isQiblahMode() { return isQiblahMode; },
    get progress() { return progress; },
    start,
    reverse,
    update,
    setProgress
  };
}

/** Toggle between clock and qiblah mode */
export async function toggleQiblahMode(
  stretchController: CameraStretchController
): Promise<boolean> {
  if (stretchController.isAnimating) return stretchController.isQiblahMode;
  
  if (stretchController.isQiblahMode) {
    await stretchController.reverse();
    return false;
  } else {
    await stretchController.start();
    return true;
  }
}

/** Create hourly chime trigger for automatic Qiblah mode */
export function createHourlyChime(
  stretchController: CameraStretchController,
  onChime?: () => void
): () => void {
  let lastChimeHour = -1;
  
  const check = () => {
    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();
    const second = now.getSeconds();
    
    // Trigger at top of hour (minute 0, second 0-5)
    if (minute === 0 && second <= 5 && hour !== lastChimeHour) {
      lastChimeHour = hour;
      if (!stretchController.isQiblahMode && !stretchController.isAnimating) {
        stretchController.start();
        onChime?.();
      }
    }
    
    // Auto-exit after 30 seconds in qiblah mode
    if (stretchController.isQiblahMode && !stretchController.isAnimating) {
      const timeInMode = Date.now() - (stretchController as any).modeStartTime;
      if (timeInMode > 30000) {
        stretchController.reverse();
      }
    }
  };
  
  const intervalId = setInterval(check, 1000);
  
  return () => clearInterval(intervalId);
}
