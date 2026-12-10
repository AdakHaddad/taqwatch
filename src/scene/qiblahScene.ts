/**
 * Qiblah 3D Scene - Procedural Aula/Masjid → Ka'bah Visualization
 * Pure Three.js with procedural geometries (no external models)
 * Bundle stays < 300 KB for offline PWA
 */

import * as THREE from 'three';
import type { ObserverConfig, QiblahData } from '../core/types';

export interface QiblahSceneObjects {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  // Key objects for animation control
  aulaGroup: THREE.Group;
  mihrabArch: THREE.Mesh;
  floorGrid: THREE.LineSegments;
  horizonArc: THREE.Group;
  qiblahBeam: THREE.Group;
  kaaba: THREE.Group;
  // Lighting
  sunLight: THREE.DirectionalLight;
  ambientLight: THREE.AmbientLight;
  // Stars
  stars: THREE.Points;
  // Animation state
  isQiblahMode: boolean;
  animationProgress: number; // 0 = clock mode, 1 = qiblah mode
}

/** Create the complete Qiblah scene */
export function createQiblahScene(
  container: HTMLElement,
  _observer: ObserverConfig,
  qiblahData: QiblahData
): QiblahSceneObjects {
  // ── Scene Setup ─────────────────────────────────────────────
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a); // Night sky base

  // ── Camera ──────────────────────────────────────────────────
  // Start with 60° FOV for Aula interior view
  const camera = new THREE.PerspectiveCamera(
    60,
    container.clientWidth / container.clientHeight,
    0.1,
    10000
  );
  // Position inside Aula, looking toward mihrab (qiblah direction)
  camera.position.set(0, 1.6, -8);
  camera.lookAt(0, 1.6, 0);

  // ── Renderer ────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ 
    antialias: true, 
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);

  // ── Lighting ────────────────────────────────────────────────
  const ambientLight = new THREE.AmbientLight(0x404060, 0.4);
  scene.add(ambientLight);

  // Sun/moon directional light - will be updated based on time
  const sunLight = new THREE.DirectionalLight(0xfff8e7, 1.2);
  sunLight.position.set(100, 100, 50);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 200;
  sunLight.shadow.camera.left = -50;
  sunLight.shadow.camera.right = 50;
  sunLight.shadow.camera.top = 50;
  sunLight.shadow.camera.bottom = -50;
  scene.add(sunLight);

  // Subtle fill light from qiblah direction (golden glow)
  const qiblahFillLight = new THREE.DirectionalLight(0xffd700, 0.15);
  const qiblahRad = THREE.MathUtils.degToRad(qiblahData.azimuth);
  qiblahFillLight.position.set(
    Math.sin(qiblahRad) * 50,
    20,
    Math.cos(qiblahRad) * 50
  );
  scene.add(qiblahFillLight);

  // ── Aula / Masjid Interior ──────────────────────────────────
  const aulaGroup = new THREE.Group();
  scene.add(aulaGroup);

  // Floor - large geometric tiles with subtle pattern
  const floorGeometry = new THREE.PlaneGeometry(40, 40, 20, 20);
  const floorMaterial = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.8,
    metalness: 0.1,
    side: THREE.DoubleSide
  });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  aulaGroup.add(floor);

  // Floor grid lines (procedural)
  const gridGeometry = new THREE.BufferGeometry();
  const gridPositions: number[] = [];
  const gridSize = 40;
  const gridDivisions = 20;
  const step = gridSize / gridDivisions;
  
  for (let i = 0; i <= gridDivisions; i++) {
    const pos = -gridSize / 2 + i * step;
    // Vertical lines
    gridPositions.push(pos, 0.01, -gridSize / 2);
    gridPositions.push(pos, 0.01, gridSize / 2);
    // Horizontal lines
    gridPositions.push(-gridSize / 2, 0.01, pos);
    gridPositions.push(gridSize / 2, 0.01, pos);
  }
  gridGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gridPositions, 3));
  const gridMaterial = new THREE.LineBasicMaterial({ 
    color: 0x334155, 
    transparent: true, 
    opacity: 0.4 
  });
  const floorGrid = new THREE.LineSegments(gridGeometry, gridMaterial);
  aulaGroup.add(floorGrid);

  // Mihrab Arch (main architectural feature)
  const mihrabArch = createMihrabArch();
  mihrabArch.position.set(0, 0, 15);
  mihrabArch.rotation.y = Math.PI; // Face inward
  aulaGroup.add(mihrabArch);

  // Side walls with geometric Islamic patterns
  const walls = createSideWalls();
  aulaGroup.add(walls);

  // Ceiling with subtle dome hint
  const ceiling = createCeiling();
  aulaGroup.add(ceiling);

  // ── Horizon Arc (Golden Meridian) ───────────────────────────
  const horizonArc = createHorizonArc(qiblahData.azimuth);
  scene.add(horizonArc);

  // ── Qiblah Beam (Golden light stretching toward Ka'bah) ─────
  const qiblahBeam = createQiblahBeam(qiblahData.azimuth);
  scene.add(qiblahBeam);

  // ── Ka'bah (Stylized, at horizon distance) ──────────────────
  const kaaba = createKaaba();
  // Position at far distance along qiblah azimuth
  const kaabaDistance = 5000;
  const kaabaRad = THREE.MathUtils.degToRad(qiblahData.azimuth);
  kaaba.position.set(
    Math.sin(kaabaRad) * kaabaDistance,
    5,
    Math.cos(kaabaRad) * kaabaDistance
  );
  // Orient Ka'bah to face the observer (its front faces the viewer)
  kaaba.rotation.y = THREE.MathUtils.degToRad(qiblahData.azimuth + 180);
  scene.add(kaaba);

  // ── Stars / Sky Dome (for night atmosphere) ─────────────────
  const stars = createStarField();
  scene.add(stars);

  return {
    scene,
    camera,
    renderer,
    aulaGroup,
    mihrabArch,
    floorGrid,
    horizonArc,
    qiblahBeam,
    kaaba,
    sunLight,
    ambientLight,
    stars,
    isQiblahMode: false,
    animationProgress: 0
  };
}

/** Create the Mihrab Arch - central architectural element */
function createMihrabArch(): THREE.Mesh {
  const group = new THREE.Group();
  
  // Main arch shape - pointed Islamic arch
  const width = 4;
  const height = 6;
  
  const archShape = new THREE.Shape();
  archShape.moveTo(-width/2, 0);
  archShape.lineTo(-width/2, height * 0.6);
  archShape.quadraticCurveTo(0, height, width/2, height * 0.6);
  archShape.lineTo(width/2, 0);
  archShape.lineTo(-width/2, 0);
  
  const extrudeSettings = {
    steps: 1,
    depth: 0.5,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 4
  };
  
  const archGeometry = new THREE.ExtrudeGeometry(archShape, extrudeSettings);
  const archMaterial = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.2,
    emissive: 0xffd700,
    emissiveIntensity: 0.05
  });
  const archMesh = new THREE.Mesh(archGeometry, archMaterial);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  group.add(archMesh);
  
  // Inner decorative arch (golden trim)
  const innerShape = new THREE.Shape();
  const inset = 0.3;
  innerShape.moveTo(-width/2 + inset, inset);
  innerShape.lineTo(-width/2 + inset, height * 0.6 - inset);
  innerShape.quadraticCurveTo(0, height - inset, width/2 - inset, height * 0.6 - inset);
  innerShape.lineTo(width/2 - inset, inset);
  innerShape.lineTo(-width/2 + inset, inset);
  
  const innerGeometry = new THREE.ExtrudeGeometry(innerShape, {
    ...extrudeSettings,
    depth: 0.3
  });
  const innerMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    roughness: 0.3,
    metalness: 0.8,
    emissive: 0xffd700,
    emissiveIntensity: 0.2
  });
  const innerMesh = new THREE.Mesh(innerGeometry, innerMaterial);
  innerMesh.position.z = 0.25;
  group.add(innerMesh);
  
  // Geometric pattern on arch face
  const patternGroup = createArchPattern(width, height);
  patternGroup.position.z = 0.4;
  group.add(patternGroup);
  
  // Return the main arch mesh for type compatibility
  return archMesh;
}

/** Create geometric Islamic pattern for arch decoration */
function createArchPattern(width: number, height: number): THREE.Group {
  const group = new THREE.Group();
  const patternMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd700,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide
  });
  
  // Create a series of interlocking circles/star pattern
  const rows = 4;
  const cols = 5;
  const spacingX = width / (cols + 1);
  const spacingY = (height * 0.6) / (rows + 1);
  
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = -width/2 + (col + 1) * spacingX;
      const y = (row + 1) * spacingY;
      
      // 8-pointed star (common in Islamic geometry)
      const starShape = new THREE.Shape();
      const outerR = Math.min(spacingX, spacingY) * 0.35;
      const innerR = outerR * 0.4;
      const points = 8;
      
      for (let i = 0; i < points * 2; i++) {
        const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) starShape.moveTo(px, py);
        else starShape.lineTo(px, py);
      }
      starShape.closePath();
      
      const starGeom = new THREE.ShapeGeometry(starShape);
      const star = new THREE.Mesh(starGeom, patternMaterial);
      star.position.set(x, y, 0);
      group.add(star);
    }
  }
  
  return group;
}

/** Create side walls with subtle geometric patterning */
function createSideWalls(): THREE.Group {
  const group = new THREE.Group();
  const wallMaterial = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.1
  });
  
  // Left wall
  const leftWallGeom = new THREE.BoxGeometry(0.3, 8, 35);
  const leftWall = new THREE.Mesh(leftWallGeom, wallMaterial);
  leftWall.position.set(-10, 4, -2.5);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  group.add(leftWall);
  
  // Right wall
  const rightWall = new THREE.Mesh(leftWallGeom, wallMaterial);
  rightWall.position.set(10, 4, -2.5);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  group.add(rightWall);
  
  // Back wall (behind camera)
  const backWallGeom = new THREE.BoxGeometry(20, 8, 0.3);
  const backWall = new THREE.Mesh(backWallGeom, wallMaterial);
  backWall.position.set(0, 4, -20);
  backWall.receiveShadow = true;
  group.add(backWall);
  
  return group;
}

/** Create ceiling with subtle dome geometry */
function createCeiling(): THREE.Mesh {
  const ceilingGeom = new THREE.CylinderGeometry(22, 20, 2, 16, 1, true);
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.BackSide
  });
  const ceiling = new THREE.Mesh(ceilingGeom, ceilingMat);
  ceiling.position.set(0, 9, -2.5);
  ceiling.receiveShadow = true;
  return ceiling;
}

/** Create the golden horizon arc (meridian line stretching to Ka'bah) */
function createHorizonArc(qiblahAzimuth: number): THREE.Group {
  const group = new THREE.Group();
  
  // Main arc - large radius, thin tube following great circle
  const arcRadius = 8000;
  const arcLength = Math.PI * 0.6; // ~108 degrees of arc
  const arcSegments = 128;
  
  const points: THREE.Vector3[] = [];
  const startAngle = -arcLength / 2;
  
  for (let i = 0; i <= arcSegments; i++) {
    const angle = startAngle + (i / arcSegments) * arcLength;
    // Project onto horizontal plane at slight elevation
    const x = Math.sin(angle) * arcRadius;
    const z = -Math.cos(angle) * arcRadius;
    const y = Math.sin((i / arcSegments) * Math.PI) * 200 + 50; // Parabolic arc
    points.push(new THREE.Vector3(x, y, z));
  }
  
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeom = new THREE.TubeGeometry(curve, 200, 3, 8, false);
  
  // Gradient material - gold to transparent
  const tubeMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd700,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  
  const arcMesh = new THREE.Mesh(tubeGeom, tubeMaterial);
  arcMesh.rotation.y = THREE.MathUtils.degToRad(qiblahAzimuth);
  group.add(arcMesh);
  
  // Add glowing particles along the arc
  const particleCount = 200;
  const particleGeom = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(particleCount * 3);
  const particleSizes = new Float32Array(particleCount);
  const particleAlphas = new Float32Array(particleCount);
  
  for (let i = 0; i < particleCount; i++) {
    const t = i / particleCount;
    const pt = curve.getPoint(t);
    particlePositions[i * 3] = pt.x;
    particlePositions[i * 3 + 1] = pt.y;
    particlePositions[i * 3 + 2] = pt.z;
    particleSizes[i] = 2 + Math.random() * 4;
    particleAlphas[i] = 0.3 + Math.random() * 0.5;
  }
  
  particleGeom.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeom.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1));
  particleGeom.setAttribute('alpha', new THREE.BufferAttribute(particleAlphas, 1));
  
  const particleMat = new THREE.PointsMaterial({
    color: 0xffd700,
    size: 3,
    transparent: true,
    opacity: 0.8,
    vertexColors: false,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  
  const particles = new THREE.Points(particleGeom, particleMat);
  particles.rotation.y = THREE.MathUtils.degToRad(qiblahAzimuth);
  group.add(particles);
  
  // Store reference for animation
  (group as any).particles = particles;
  (group as any).arcMesh = arcMesh;
  (group as any).curve = curve;
  
  return group;
}

/** Create the Qiblah beam - golden light stretching from mihrab to horizon */
function createQiblahBeam(qiblahAzimuth: number): THREE.Group {
  const group = new THREE.Group();
  
  // Volumetric light beam using cone geometry
  const beamLength = 5000;
  const beamGeom = new THREE.ConeGeometry(2, beamLength, 16, 1, true);
  beamGeom.translate(0, beamLength / 2, 0);
  beamGeom.rotateX(-Math.PI / 2);
  
  // Custom shader material for volumetric beam effect
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd700,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  
  const beamMesh = new THREE.Mesh(beamGeom, beamMaterial);
  beamMesh.position.set(0, 1.6, 15); // Start from mihrab
  beamMesh.rotation.y = THREE.MathUtils.degToRad(qiblahAzimuth + 180);
  group.add(beamMesh);
  
  // Inner intense core beam
  const coreGeom = new THREE.ConeGeometry(0.5, beamLength, 8, 1, true);
  coreGeom.translate(0, beamLength / 2, 0);
  coreGeom.rotateX(-Math.PI / 2);
  
  const coreMaterial = new THREE.MeshBasicMaterial({
    color: 0xfff8e7,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  
  const coreMesh = new THREE.Mesh(coreGeom, coreMaterial);
  coreMesh.position.set(0, 1.6, 15);
  coreMesh.rotation.y = THREE.MathUtils.degToRad(qiblahAzimuth + 180);
  group.add(coreMesh);
  
  // Store for animation
  (group as any).beamMesh = beamMesh;
  (group as any).coreMesh = coreMesh;
  
  return group;
}

/** Create stylized Ka'bah at horizon */
function createKaaba(): THREE.Group {
  const group = new THREE.Group();
  
  // Main cube - 1:1.5:1 ratio (approx real proportions)
  const kaabaWidth = 12;
  const kaabaHeight = 15;
  const kaabaDepth = 10;
  
  const cubeGeom = new THREE.BoxGeometry(kaabaWidth, kaabaHeight, kaabaDepth);
  
  // Black cloth material with gold embroidery hints
  const clothMaterial = new THREE.MeshStandardMaterial({
    color: 0x0a0a0a,
    roughness: 0.95,
    metalness: 0.0,
    emissive: 0x111111,
    emissiveIntensity: 0.1
  });
  
  const kaabaMesh = new THREE.Mesh(cubeGeom, clothMaterial);
  kaabaMesh.castShadow = true;
  kaabaMesh.receiveShadow = true;
  kaabaMesh.position.y = kaabaHeight / 2;
  group.add(kaabaMesh);
  
  // Gold band (Hizam) around upper portion
  const bandGeom = new THREE.BoxGeometry(kaabaWidth + 0.1, 1.5, kaabaDepth + 0.1);
  const bandMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    roughness: 0.2,
    metalness: 0.9,
    emissive: 0xffd700,
    emissiveIntensity: 0.3
  });
  const bandMesh = new THREE.Mesh(bandGeom, bandMaterial);
  bandMesh.position.y = kaabaHeight * 0.65;
  group.add(bandMesh);
  
  // Black Stone corner (Hajar al-Aswad) - eastern corner
  const stoneGeom = new THREE.SphereGeometry(0.5, 16, 16);
  const stoneMaterial = new THREE.MeshStandardMaterial({
    color: 0x1a1a1a,
    roughness: 0.3,
    metalness: 0.7,
    emissive: 0xff8800,
    emissiveIntensity: 0.5
  });
  const stoneMesh = new THREE.Mesh(stoneGeom, stoneMaterial);
  stoneMesh.position.set(
    kaabaWidth / 2 + 0.3,
    kaabaHeight * 0.4,
    kaabaDepth / 2 + 0.3
  );
  group.add(stoneMesh);
  
  // Subtle glow around Ka'bah (divine light)
  const glowGeom = new THREE.SphereGeometry(kaabaWidth * 1.5, 32, 32);
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd700,
    transparent: true,
    opacity: 0.02,
    side: THREE.BackSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const glowMesh = new THREE.Mesh(glowGeom, glowMaterial);
  glowMesh.position.y = kaabaHeight / 2;
  group.add(glowMesh);
  
  // Animated pulsing glow
  (group as any).glowMesh = glowMesh;
  (group as any).bandMesh = bandMesh;
  (group as any).stoneMesh = stoneMesh;
  
  return group;
}

/** Create star field for night atmosphere */
function createStarField(): THREE.Points {
  const starCount = 2000;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  
  for (let i = 0; i < starCount; i++) {
    // Spherical distribution
    const radius = 10000 + Math.random() * 5000;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);
    
    // Star colors - mostly white, some warm/cool
    const colorType = Math.random();
    if (colorType < 0.6) {
      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = 1.0;
      colors[i * 3 + 2] = 1.0;
    } else if (colorType < 0.8) {
      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = 0.9;
      colors[i * 3 + 2] = 0.7;
    } else {
      colors[i * 3] = 0.7;
      colors[i * 3 + 1] = 0.9;
      colors[i * 3 + 2] = 1.0;
    }
    
    sizes[i] = 0.5 + Math.random() * 1.5;
  }
  
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  
  const material = new THREE.PointsMaterial({
    size: 1,
    vertexColors: true,
    transparent: true,
    opacity: 0.6,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  
  const stars = new THREE.Points(geometry, material);
  (stars as any).initialPositions = positions.slice();
  return stars;
}

/** Update scene for time of day (sun/moon position, sky color) */
export function updateSceneForTime(
  objects: QiblahSceneObjects,
  sunAltitude: number,
  sunAzimuth: number,
  isDay: boolean
) {
  const { scene, sunLight, ambientLight, stars, kaaba } = objects;
  
  if (isDay && sunAltitude > -5) {
    // Daytime - bright sun
    const sunRad = THREE.MathUtils.degToRad(sunAzimuth);
    const altRad = THREE.MathUtils.degToRad(Math.max(0, sunAltitude));
    sunLight.position.set(
      Math.cos(altRad) * Math.sin(sunRad) * 200,
      Math.sin(altRad) * 200,
      Math.cos(altRad) * Math.cos(sunRad) * 200
    );
    sunLight.intensity = THREE.MathUtils.clamp(sunAltitude / 90, 0.3, 1.2);
    sunLight.color.setHSL(0.1, 0.8, 0.9);
    ambientLight.intensity = 0.5;
    scene.background = new THREE.Color(0x87ceeb);
    stars.visible = false;
  } else {
    // Nighttime - moonlight
    const moonAlt = Math.max(0, -sunAltitude - 10);
    const moonAz = (sunAzimuth + 180) % 360;
    const moonRad = THREE.MathUtils.degToRad(moonAz);
    const moonAltRad = THREE.MathUtils.degToRad(moonAlt);
    sunLight.position.set(
      Math.cos(moonAltRad) * Math.sin(moonRad) * 200,
      Math.sin(moonAltRad) * 200,
      Math.cos(moonAltRad) * Math.cos(moonRad) * 200
    );
    sunLight.intensity = 0.15;
    sunLight.color.setHSL(0.55, 0.3, 0.8);
    ambientLight.intensity = 0.15;
    scene.background = new THREE.Color(0x050814);
    stars.visible = true;
    
    // Slowly rotate star field
    stars.rotation.y += 0.00001;
  }
  
  // Ka'bah glow pulse
  if (kaaba && (kaaba as any).glowMesh) {
    const pulse = Math.sin(Date.now() * 0.001) * 0.01 + 0.02;
    (kaaba as any).glowMesh.material.opacity = pulse;
  }
  
  // Horizon arc particles animation
  if (objects.horizonArc && (objects.horizonArc as any).particles) {
    const particles = (objects.horizonArc as any).particles;
    const positions = particles.geometry.attributes.position.array;
    const time = Date.now() * 0.0005;
    
    for (let i = 0; i < positions.length / 3; i++) {
      positions[i * 3 + 1] += Math.sin(time + i * 0.1) * 0.1;
    }
    particles.geometry.attributes.position.needsUpdate = true;
  }
}

/** Resize renderer and camera aspect */
export function resizeScene(objects: QiblahSceneObjects, width: number, height: number) {
  const { camera, renderer } = objects;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

/** Cleanup scene resources */
export function disposeScene(objects: QiblahSceneObjects) {
  const { scene, renderer } = objects;
  
  // Dispose geometries and materials
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach(m => m.dispose());
      } else {
        obj.material?.dispose();
      }
    } else if (obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      obj.material?.dispose();
    }
  });
  
  renderer.dispose();
  if (renderer.domElement.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement);
  }
}
