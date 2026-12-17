import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  WeatherKind,
  WorldAtmospherePatch,
  WorldBiome,
  WorldSceneSpec,
} from '../types/world';
import {
  createGroundTexture,
  createSoftParticleTexture,
  createStonePathTexture,
  createWaterBumpTexture,
  createWoodPlankTexture,
} from './worldTextures';

export type MoveControlKey =
  | 'key_w'
  | 'key_a'
  | 'key_s'
  | 'key_d'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_left'
  | 'arrow_right';

export interface WorldTelemetry {
  headingDeg: number;
  distanceMeters: number;
}

// Pre-allocated math helpers outside the render loop (zero per-frame GC)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _sunPos = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createSkyMaterial(topHex: string, horizonHex: string, sunHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(topHex) },
      uHorizonColor: { value: new THREE.Color(horizonHex) },
      uSunColor: { value: new THREE.Color(sunHex) },
      uSunDir: { value: new THREE.Vector3(0.3, 0.35, -0.85).normalize() },
      uNightFactor: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y * 1.15 + 0.06, 0.0, 1.0);
        float curve = pow(h, 0.58);
        vec3 col = mix(uHorizonColor, uTopColor, curve);

        // Warm horizon band glow near sun azimuth
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 10.0) * (1.0 - uNightFactor * 0.72) * 0.42;
        float disc = smoothstep(0.9965, 0.9992, sunDot) * (1.0 - uNightFactor * 0.65);
        col += uSunColor * (halo + disc * 1.15);

        // Subtle horizon mist blend below horizon
        if (dir.y < 0.0) {
          col = mix(uHorizonColor, col * 0.78, clamp(-dir.y * 4.0, 0.0, 1.0));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createAuroraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.x += sin(p.z * 0.05 + uTime * 0.45) * 6.0;
        p.y += cos(p.x * 0.04 + uTime * 0.35) * 3.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float wave = sin(vUv.x * 16.0 + uTime * 0.7) * 0.5 + 0.5;
        float wave2 = sin(vUv.x * 31.0 - uTime * 0.4) * 0.5 + 0.5;
        float vertFade = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float edgeFade = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        vec3 emerald = vec3(0.18, 0.92, 0.62);
        vec3 violet = vec3(0.45, 0.36, 0.95);
        vec3 col = mix(emerald, violet, pow(vUv.y, 1.4));
        float alpha = (0.35 + 0.65 * wave * wave2) * vertFade * edgeFade * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export class DriftpostWorldEngine {
  private container: HTMLElement;
  private spec: WorldSceneSpec;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremEnv: THREE.Texture | null = null;
  private clock = new THREE.Clock();

  private skyMat: THREE.ShaderMaterial;
  private auroraMat: THREE.ShaderMaterial;
  private starsMat: THREE.PointsMaterial;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private waterMesh: THREE.Mesh | null = null;
  private waterBumpTex: THREE.CanvasTexture | null = null;
  private waterMat: THREE.MeshStandardMaterial | null = null;
  private accentMaterials: THREE.MeshStandardMaterial[] = [];
  private accentPointLights: THREE.PointLight[] = [];
  private floatingBoats: THREE.Object3D[] = [];
  private swayingFoliage: THREE.Object3D[] = [];

  // Pooled weather particles
  private particlePoints: THREE.Points;
  private particlePositions: Float32Array;
  private particleSeeds: Float32Array;
  private particleMat: THREE.PointsMaterial;
  private readonly particleCount = 1400;

  // Target atmosphere states for silky exponential damping
  private targetSkyTop = new THREE.Color();
  private targetSkyHorizon = new THREE.Color();
  private targetFogColor = new THREE.Color();
  private targetWaterColor = new THREE.Color();
  private targetSunColor = new THREE.Color();
  private targetHemiSky = new THREE.Color();
  private targetHemiGround = new THREE.Color();
  private targetAccentGlow = new THREE.Color();
  private targetSunElevation = 24;
  private targetSunAzimuth = 140;
  private targetSunIntensity = 1.6;
  private targetHemiIntensity = 0.7;
  private targetFogDensity = 0.011;
  private targetExposure = 1.08;
  private targetWeather: WeatherKind = 'clear';
  private targetWeatherIntensity = 0.4;
  private targetWindSpeed = 0.8;

  private currentSunElevation = 24;
  private currentSunAzimuth = 140;
  private currentAuroraOpacity = 0;

  // Player locomotion & camera
  private heldKeys = new Set<MoveControlKey>();
  private playerPos = new THREE.Vector3(0, 1.72, 18);
  private velocity = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0.04;
  private targetYaw = 0;
  private targetPitch = 0.04;
  private stridePhase = 0;
  private distanceWalked = 0;
  private isPaused = false;

  // Pointer drag look
  private isPointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Lifecycle & callbacks
  private frameId = 0;
  private disposed = false;
  private onTelemetry?: (t: WorldTelemetry) => void;
  private lastTelemetryTime = 0;
  private onFootstep?: () => void;
  private lastStepSign = 1;

  // Track created textures/geometries/materials for guaranteed disposal
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(
    container: HTMLElement,
    spec: WorldSceneSpec,
    options?: {
      onTelemetry?: (t: WorldTelemetry) => void;
      onFootstep?: () => void;
    },
  ) {
    this.container = container;
    this.spec = spec;
    this.onTelemetry = options?.onTelemetry;
    this.onFootstep = options?.onFootstep;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, window.innerWidth, 320);
    const height = Math.max(container.clientHeight, window.innerHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = spec.lighting.exposure;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.cursor = 'grab';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(spec.palette.fogColor, spec.lighting.fogDensity);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(spec.palette.fogColor);

    // Mandatory studio environment map for crisp PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.pmremEnv = envTarget.texture;
    this.scene.environment = this.pmremEnv;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 360);

    // Warm key directional light + cool sky/ground hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(
      spec.lighting.hemiSky,
      spec.lighting.hemiGround,
      spec.lighting.hemiIntensity,
    );
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      spec.lighting.sunColor,
      spec.lighting.sunIntensity,
    );
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 1024;
      this.sunLight.shadow.mapSize.height = 1024;
      const d = 42;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 160;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);

    // Sky dome
    const skyGeo = new THREE.SphereGeometry(260, 32, 20);
    this.skyMat = createSkyMaterial(
      spec.palette.skyTop,
      spec.palette.skyHorizon,
      spec.lighting.sunColor,
    );
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(skyMesh);
    this.disposables.push(skyGeo, this.skyMat);

    // Aurora curtains high in northern sky
    const auroraGeo = new THREE.PlaneGeometry(180, 48, 36, 8);
    this.auroraMat = createAuroraMaterial();
    const auroraMesh = new THREE.Mesh(auroraGeo, this.auroraMat);
    auroraMesh.position.set(0, 56, -120);
    auroraMesh.rotation.y = 0.14;
    this.scene.add(auroraMesh);
    this.disposables.push(auroraGeo, this.auroraMat);

    // Starfield dome
    const starPositions = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 210;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) + 12;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const particleSprite = createSoftParticleTexture();
    this.starsMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: particleSprite,
      size: 1.9,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    const stars = new THREE.Points(starsGeo, this.starsMat);
    this.scene.add(stars);
    this.disposables.push(starsGeo, this.starsMat, particleSprite);

    // Pooled weather particle field
    this.particlePositions = new Float32Array(this.particleCount * 3);
    this.particleSeeds = new Float32Array(this.particleCount);
    for (let i = 0; i < this.particleCount; i++) {
      this.particlePositions[i * 3] = (Math.random() - 0.5) * 64;
      this.particlePositions[i * 3 + 1] = Math.random() * 26;
      this.particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 64;
      this.particleSeeds[i] = Math.random() * Math.PI * 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: particleSprite,
      size: 0.25,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.particlePoints = new THREE.Points(pGeo, this.particleMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
    this.disposables.push(pGeo, this.particleMat);

    // Sync initial targets
    this.setInitialTargets(spec);

    // Build terrain, water, horizon panorama, and composite biome world
    this.buildBiomeWorld(spec);

    // Ground player at scenic starting overlook looking down the path (-Z)
    this.playerPos.set(0, this.groundHeightAt(0, 18) + 1.72, 18);
    this.camera.position.copy(this.playerPos);
    this.updateSunPosition();

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind resize, context loss, and drag-look listeners
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.clock.start();
    this.tick();
  }

  private setInitialTargets(spec: WorldSceneSpec) {
    this.targetSkyTop.set(spec.palette.skyTop);
    this.targetSkyHorizon.set(spec.palette.skyHorizon);
    this.targetFogColor.set(spec.palette.fogColor);
    this.targetWaterColor.set(spec.palette.waterColor);
    this.targetSunColor.set(spec.lighting.sunColor);
    this.targetHemiSky.set(spec.lighting.hemiSky);
    this.targetHemiGround.set(spec.lighting.hemiGround);
    this.targetAccentGlow.set(spec.palette.accentGlow);

    this.targetSunElevation = spec.lighting.sunElevation;
    this.targetSunAzimuth = spec.lighting.sunAzimuth;
    this.currentSunElevation = spec.lighting.sunElevation;
    this.currentSunAzimuth = spec.lighting.sunAzimuth;
    this.targetSunIntensity = spec.lighting.sunIntensity;
    this.targetHemiIntensity = spec.lighting.hemiIntensity;
    this.targetFogDensity = spec.lighting.fogDensity;
    this.targetExposure = spec.lighting.exposure;
    this.targetWeather = spec.weather.type;
    this.targetWeatherIntensity = spec.weather.intensity;
    this.targetWindSpeed = spec.weather.windSpeed;
    this.currentAuroraOpacity = spec.weather.type === 'aurora' ? 0.85 : 0;
  }

  public applyAtmosphere(patch: WorldAtmospherePatch) {
    this.targetSkyTop.set(patch.skyTop);
    this.targetSkyHorizon.set(patch.skyHorizon);
    this.targetFogColor.set(patch.fogColor);
    this.targetWaterColor.set(patch.waterColor);
    this.targetAccentGlow.set(patch.accentGlow);

    this.targetSunElevation = patch.lighting.sunElevation;
    this.targetSunAzimuth = patch.lighting.sunAzimuth;
    this.targetSunColor.set(patch.lighting.sunColor);
    this.targetSunIntensity = patch.lighting.sunIntensity;
    this.targetHemiSky.set(patch.lighting.hemiSky);
    this.targetHemiGround.set(patch.lighting.hemiGround);
    this.targetHemiIntensity = patch.lighting.hemiIntensity;
    this.targetFogDensity = patch.lighting.fogDensity;
    this.targetExposure = patch.lighting.exposure;

    this.targetWeather = patch.weather.type;
    this.targetWeatherIntensity = patch.weather.intensity;
    this.targetWindSpeed = patch.weather.windSpeed;
  }

  public groundHeightAt(x: number, z: number): number {
    const biome = this.spec.biome;
    const distFromPath = Math.abs(x);

    if (biome === 'canal') {
      // Flat stone canal promenade along x in [-3.4, 2.2]; water drops to right (x > 2.6)
      if (x > 2.8 && x < 16) return -1.35;
      if (x >= 16) return 0.15 + Math.sin(z * 0.08) * 0.15;
      if (x < -4.2) return 0.18;
      return 0.08;
    }

    if (biome === 'fjord') {
      // Timber pier along x in [-2.6, 2.6], water surrounding beyond
      if (distFromPath < 2.9 && z > -26 && z < 30) return 0.45;
      const shore = Math.max(0, (Math.abs(x) - 18) * 0.32 + Math.max(0, z - 24) * 0.2);
      const ridge =
        Math.sin(x * 0.06) * Math.cos(z * 0.05) * 3.8 +
        Math.max(0, (-z - 36) * 0.45);
      return -1.4 + Math.max(0, shore + ridge);
    }

    if (biome === 'coastal') {
      // Elevated coastal cliff promenade on left/center; drops steeply to sea on right (x > 5)
      if (x > 4.2) {
        return Math.max(-7.5, 0.2 - (x - 4.2) * 0.9);
      }
      if (x < -3.5) {
        return 0.2 + (-3.5 - x) * 0.42 + Math.sin(z * 0.09) * 0.55;
      }
      return 0.2 + Math.sin(z * 0.05) * 0.12;
    }

    // Alpine, forest, desert: gently rolling valley around a clear central trail
    const trailMask = THREE.MathUtils.smoothstep(distFromPath, 2.6, 11.0);
    const gentleHill =
      (Math.sin(x * 0.055) * Math.cos(z * 0.05) * 3.6 +
        Math.sin(x * 0.12 + z * 0.09) * 1.15) *
      trailMask;
    const valleySlope = Math.pow(Math.max(0, distFromPath - 14) / 26, 1.65) * 18;
    const farPeak = Math.max(0, (-z - 42) * 0.38) * (0.45 + 0.55 * Math.abs(Math.sin(x * 0.07)));
    return Math.sin(z * 0.06) * 0.35 + gentleHill + valleySlope + farPeak;
  }

  private buildBiomeWorld(spec: WorldSceneSpec) {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // 1. Sculpted terrain mesh extending well into horizon fog (no boxed walls)
    const terrainSize = 240;
    const terrainSegs = 96;
    const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      posAttr.setY(i, this.groundHeightAt(vx, vz));
    }
    terrainGeo.computeVertexNormals();

    const groundTex = createGroundTexture(
      spec.palette.groundPrimary,
      spec.palette.groundAccent,
      maxAniso,
    );
    const terrainMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);
    this.disposables.push(terrainGeo, terrainMat, groundTex);

    // 2. Central scenic promenade / walkway / timber pier
    this.buildCentralWalkway(spec, maxAniso);

    // 3. Reflective animated water plane for water biomes
    if (
      spec.biome === 'canal' ||
      spec.biome === 'coastal' ||
      spec.biome === 'fjord' ||
      spec.biome === 'desert'
    ) {
      const waterY =
        spec.biome === 'coastal' ? -5.8 : spec.biome === 'desert' ? -0.42 : -0.68;
      const waterW = spec.biome === 'desert' ? 18 : 240;
      const waterH = spec.biome === 'desert' ? 28 : 240;
      const waterGeo = new THREE.PlaneGeometry(waterW, waterH);
      waterGeo.rotateX(-Math.PI / 2);
      this.waterBumpTex = createWaterBumpTexture(maxAniso);
      this.waterMat = new THREE.MeshStandardMaterial({
        color: spec.palette.waterColor,
        roughness: 0.14,
        metalness: 0.62,
        bumpMap: this.waterBumpTex,
        bumpScale: 0.08,
      });
      this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
      this.waterMesh.position.set(
        spec.biome === 'desert' ? 11 : 0,
        waterY,
        spec.biome === 'desert' ? -8 : 0,
      );
      this.waterMesh.receiveShadow = true;
      this.scene.add(this.waterMesh);
      this.disposables.push(waterGeo, this.waterMat, this.waterBumpTex);
    }

    // 4. Distant mountain silhouettes encircling the horizon naturally
    this.buildHorizonMountains(spec);

    // 5. Optional panoramic landscape photo backdrop ring (for uploaded photos or curated vistas!)
    if (spec.panoramaUrl) {
      this.buildPanoramaVistaBackdrop(spec.panoramaUrl);
    }

    // 6. Composite 3-12 part procedural biome architecture & instanced foliage
    switch (spec.biome) {
      case 'canal':
        this.buildCanalBiome(spec, maxAniso);
        break;
      case 'coastal':
        this.buildCoastalBiome(spec);
        break;
      case 'fjord':
        this.buildFjordBiome(spec);
        break;
      case 'alpine':
        this.buildAlpineBiome(spec);
        break;
      case 'desert':
        this.buildDesertBiome(spec);
        break;
      case 'forest':
        this.buildForestBiome(spec);
        break;
    }
  }

  private buildCentralWalkway(spec: WorldSceneSpec, maxAniso: number) {
    const isTimber = spec.biome === 'fjord';
    const pathW = spec.biome === 'canal' ? 4.8 : spec.biome === 'fjord' ? 4.6 : 3.8;
    const pathLen = 78;
    const pathGeo = new THREE.PlaneGeometry(pathW, pathLen, 8, 56);
    pathGeo.rotateX(-Math.PI / 2);

    const posAttr = pathGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const y = isTimber ? 0.52 : this.groundHeightAt(vx, vz) + 0.04;
      posAttr.setY(i, y);
    }
    pathGeo.computeVertexNormals();

    const tex = isTimber
      ? createWoodPlankTexture('#6E5B4B', maxAniso)
      : createStonePathTexture(spec.palette.groundAccent, maxAniso);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: isTimber ? 0.78 : 0.72,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pathMesh = new THREE.Mesh(pathGeo, mat);
    pathMesh.receiveShadow = true;
    this.scene.add(pathMesh);
    this.disposables.push(pathGeo, mat, tex);
  }

  private buildHorizonMountains(spec: WorldSceneSpec) {
    const peakCount = 26;
    const peakGeo = new THREE.ConeGeometry(28, 42, 6);
    peakGeo.translate(0, 21, 0);
    const peakMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.palette.groundPrimary).lerp(
        new THREE.Color(spec.palette.fogColor),
        0.35,
      ),
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    });

    const snowCapGeo = new THREE.ConeGeometry(12.2, 18, 6);
    snowCapGeo.translate(0, 33.4, 0);
    const snowMat = new THREE.MeshStandardMaterial({
      color: '#ECEFF2',
      roughness: 0.72,
      metalness: 0.04,
      flatShading: true,
    });

    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, peakCount);
    const caps = new THREE.InstancedMesh(snowCapGeo, snowMat, peakCount);
    const showSnow = spec.biome === 'alpine' || spec.biome === 'fjord';

    for (let i = 0; i < peakCount; i++) {
      const angle = (i / peakCount) * Math.PI * 2;
      // Leave coastal sea side open to the right (+X)
      const radius =
        spec.biome === 'coastal' && Math.cos(angle) > 0.35 ? 165 : 104 + (i % 4) * 14;
      const sx = 0.75 + ((i * 7) % 10) * 0.09;
      const sy =
        spec.biome === 'alpine' || spec.biome === 'fjord'
          ? 0.95 + ((i * 5) % 9) * 0.14
          : 0.45 + ((i * 3) % 7) * 0.08;
      _pos.set(Math.cos(angle) * radius, -3, Math.sin(angle) * radius);
      _quat.setFromAxisAngle(_up, angle + i * 0.3);
      _scale.set(sx, sy, sx);
      _mat4.compose(_pos, _quat, _scale);
      peaks.setMatrixAt(i, _mat4);
      caps.setMatrixAt(i, _mat4);
    }

    peaks.computeBoundingSphere();
    caps.computeBoundingSphere();
    this.scene.add(peaks);
    if (showSnow) {
      this.scene.add(caps);
    }
    this.disposables.push(peakGeo, peakMat, snowCapGeo, snowMat);
  }

  private buildPanoramaVistaBackdrop(url: string) {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      url,
      (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

        // Sweeping curved panoramic vista band in the forward distance
        const arcGeo = new THREE.CylinderGeometry(
          86,
          86,
          44,
          48,
          1,
          true,
          Math.PI * 0.62,
          Math.PI * 0.76,
        );
        const arcMat = new THREE.MeshBasicMaterial({
          map: tex,
          side: THREE.BackSide,
          transparent: true,
          opacity: 0.48,
          fog: true,
          depthWrite: false,
        });
        const arcMesh = new THREE.Mesh(arcGeo, arcMat);
        arcMesh.position.set(0, 16, 4);
        this.scene.add(arcMesh);
        this.disposables.push(tex, arcGeo, arcMat);
      },
      undefined,
      () => {
        // Ignore non-critical panorama texture errors; 3D procedural world remains complete
      },
    );
  }

  private registerAccentMaterial(hex: string, emissiveIntensity = 1.6): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: new THREE.Color(hex),
      emissiveIntensity,
      roughness: 0.35,
      metalness: 0.05,
    });
    this.accentMaterials.push(mat);
    this.disposables.push(mat);
    return mat;
  }

  private buildCanalBiome(spec: WorldSceneSpec, maxAniso: number) {
    const darkWood = new THREE.MeshStandardMaterial({
      color: '#2F241E',
      roughness: 0.82,
      metalness: 0.06,
    });
    const stoneWallMat = new THREE.MeshStandardMaterial({
      color: '#5B5E61',
      roughness: 0.9,
      metalness: 0.04,
    });
    const roofTileMat = new THREE.MeshStandardMaterial({
      color: '#22272D',
      roughness: 0.62,
      metalness: 0.18,
    });
    const lanternMat = this.registerAccentMaterial(spec.palette.accentGlow, 2.2);
    const shojiMat = this.registerAccentMaterial(spec.palette.accentGlow, 0.95);
    this.disposables.push(darkWood, stoneWallMat, roofTileMat);

    // Canal stone embankment along right edge of walkway
    const curbGeo = new THREE.BoxGeometry(0.45, 0.95, 76);
    const curbMesh = new THREE.Mesh(curbGeo, stoneWallMat);
    curbMesh.position.set(2.55, 0.25, 0);
    curbMesh.castShadow = true;
    curbMesh.receiveShadow = true;
    this.scene.add(curbMesh);
    this.disposables.push(curbGeo);

    // Composite 7-part Machiya wooden lantern townhouses lining left side of canal
    for (let i = 0; i < 9; i++) {
      const z = 22 - i * 8.2;
      const house = new THREE.Group();
      const y = this.groundHeightAt(-5.4, z);
      house.position.set(-5.8, y, z);

      // 1. Stone foundation plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.5, 7.2), stoneWallMat);
      plinth.position.y = 0.25;
      house.add(plinth);

      // 2. Main timber façade
      const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.4, 6.8), darkWood);
      body.position.y = 2.7;
      body.castShadow = true;
      body.receiveShadow = true;
      house.add(body);

      // 3. Glowing warm shoji lattice window
      const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 3.2), shojiMat);
      windowMesh.position.set(2.6, 1.9, 0);
      house.add(windowMesh);

      // 4. Sloped overhanging tiled eave roof
      const eave = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 7.5), roofTileMat);
      eave.position.set(0.6, 3.55, 0);
      eave.rotation.z = -0.18;
      eave.castShadow = true;
      house.add(eave);

      // 5. Upper pitched roof
      const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 2.2, 4), roofTileMat);
      upperRoof.position.set(0, 6.0, 0);
      upperRoof.rotation.y = Math.PI / 4;
      house.add(upperRoof);

      // 6. Hanging paper lantern under eave
      const lanternBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.22, 0.62, 12),
        lanternMat,
      );
      lanternBody.position.set(3.15, 2.75, 1.8);
      house.add(lanternBody);

      const lanternCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.27, 0.27, 0.08, 12),
        darkWood,
      );
      lanternCap.position.set(3.15, 3.08, 1.8);
      house.add(lanternCap);

      // Add a warm local PointLight on every second lantern (keeps total point lights <= 4)
      if (i % 2 === 0 && this.accentPointLights.length < 4) {
        const pt = new THREE.PointLight(spec.palette.accentGlow, 4.5, 16, 1.8);
        pt.position.set(3.3, 2.6, 1.8);
        house.add(pt);
        this.accentPointLights.push(pt);
      }

      this.scene.add(house);
    }

    // Arched timber canal footbridge ahead
    const bridge = new THREE.Group();
    bridge.position.set(8.2, 0.25, -14);
    const bridgeTex = createWoodPlankTexture('#543E32', maxAniso);
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ map: bridgeTex, roughness: 0.78 });
    this.disposables.push(bridgeTex, bridgeDeckMat);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.35, 3.2), bridgeDeckMat);
    deck.position.y = 0.85;
    bridge.add(deck);
    for (let p = -5; p <= 5; p += 2.5) {
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 0.18), darkWood);
      postL.position.set(p, 1.45, -1.45);
      const postR = postL.clone();
      postR.position.z = 1.45;
      bridge.add(postL, postR);
    }
    const railL = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.14, 0.14), darkWood);
    railL.position.set(0, 2.08, -1.45);
    const railR = railL.clone();
    railR.position.z = 1.45;
    bridge.add(railL, railR);
    this.scene.add(bridge);

    // Instanced weeping willow trees lining far bank
    this.buildInstancedTrees(spec.palette.foliageColor, 42, (idx) => {
      const side = idx % 2 === 0 ? 1 : -1;
      const x = side > 0 ? 15.5 + (idx % 5) * 3.4 : -13.5 - (idx % 4) * 3.2;
      const z = 34 - idx * 2.1;
      return [x, z];
    });
  }

  private buildCoastalBiome(spec: WorldSceneSpec) {
    const limestoneMat = new THREE.MeshStandardMaterial({
      color: '#D8CDBB',
      roughness: 0.86,
      metalness: 0.02,
    });
    const terracottaMat = new THREE.MeshStandardMaterial({
      color: '#B85A3A',
      roughness: 0.78,
      metalness: 0.04,
    });
    const citrusLeafMat = new THREE.MeshStandardMaterial({
      color: spec.palette.foliageColor,
      roughness: 0.74,
      metalness: 0.02,
    });
    const lemonMat = new THREE.MeshStandardMaterial({
      color: '#F2CC39',
      roughness: 0.42,
      metalness: 0.05,
    });
    const boatHullMat = new THREE.MeshStandardMaterial({
      color: '#F3EFE6',
      roughness: 0.45,
      metalness: 0.08,
    });
    const sailMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    this.disposables.push(
      limestoneMat,
      terracottaMat,
      citrusLeafMat,
      lemonMat,
      boatHullMat,
      sailMat,
    );

    // Composite limestone arched terrace colonnade on left & low sea parapet on right
    for (let i = 0; i < 11; i++) {
      const z = 24 - i * 5.2;
      const y = this.groundHeightAt(-2.6, z);

      const archBay = new THREE.Group();
      archBay.position.set(-2.6, y, z);

      // 1. Stone pedestal
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.7, 0.85), limestoneMat);
      ped.position.y = 0.35;
      archBay.add(ped);

      // 2. Column shaft
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.3, 12), limestoneMat);
      col.position.y = 2.35;
      col.castShadow = true;
      archBay.add(col);

      // 3. Capital & lintel cornice
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 5.2), limestoneMat);
      cap.position.set(0, 4.15, -2.6);
      cap.castShadow = true;
      archBay.add(cap);

      // 4. Decorative limestone arch
      const archRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.2, 0.24, 8, 18, Math.PI),
        limestoneMat,
      );
      archRing.rotation.y = Math.PI / 2;
      archRing.position.set(0, 3.65, -2.6);
      archBay.add(archRing);

      // 5. Terracotta planter with citrus canopy & bright lemons
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.65, 12), terracottaMat);
      pot.position.set(0.75, 0.32, -1.6);
      archBay.add(pot);

      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), citrusLeafMat);
      shrub.position.set(0.75, 1.15, -1.6);
      archBay.add(shrub);

      for (let l = 0; l < 3; l++) {
        const lemon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lemonMat);
        lemon.position.set(
          0.75 + Math.cos(l * 2.1) * 0.45,
          1.15 + (l - 1) * 0.18,
          -1.6 + Math.sin(l * 2.1) * 0.45,
        );
        archBay.add(lemon);
      }

      this.scene.add(archBay);
    }

    // Sea parapet wall along right cliff edge
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 68), limestoneMat);
    parapet.position.set(2.55, 0.72, -4);
    parapet.castShadow = true;
    parapet.receiveShadow = true;
    this.scene.add(parapet);

    // Bobbing sailboats far out on the azure sea
    for (let i = 0; i < 6; i++) {
      const boat = new THREE.Group();
      boat.position.set(24 + i * 9, -5.6, 12 - i * 13);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 2.8), boatHullMat);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.1, 6), limestoneMat);
      mast.position.y = 1.6;
      const sail = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.5, 3), sailMat);
      sail.position.set(0, 1.75, 0.2);
      boat.add(hull, mast, sail);
      boat.rotation.y = i * 0.7;
      this.scene.add(boat);
      this.floatingBoats.push(boat);
    }

    // Mediterranean hillside cypress & olive trees climbing left cliffs
    this.buildInstancedTrees(spec.palette.foliageColor, 56, (idx) => {
      const x = -7.5 - (idx % 7) * 4.5;
      const z = 34 - idx * 1.6;
      return [x, z];
    });
  }

  private buildFjordBiome(spec: WorldSceneSpec) {
    const timberMat = new THREE.MeshStandardMaterial({
      color: '#5C4D42',
      roughness: 0.85,
      metalness: 0.04,
    });
    const redBarnMat = new THREE.MeshStandardMaterial({
      color: '#8F2D24',
      roughness: 0.76,
      metalness: 0.05,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#EAE7DF',
      roughness: 0.68,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#262C33',
      roughness: 0.65,
      metalness: 0.14,
    });
    const lampGlow = this.registerAccentMaterial(spec.palette.accentGlow, 2.4);
    this.disposables.push(timberMat, redBarnMat, trimMat, roofMat);

    // Composite wooden pier pilings, bollards & brass harbor lanterns along both sides
    for (let i = 0; i < 12; i++) {
      const z = 24 - i * 4.6;
      for (const side of [-1, 1]) {
        const postGroup = new THREE.Group();
        postGroup.position.set(side * 2.25, 0.5, z);

        const piling = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.16, 3.2, 8),
          timberMat,
        );
        piling.position.y = -0.35;
        piling.castShadow = true;
        postGroup.add(piling);

        if (i % 3 === 0) {
          const lampCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.14, 8), roofMat);
          lampCap.position.y = 1.68;
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lampGlow);
          bulb.position.y = 1.5;
          postGroup.add(lampCap, bulb);

          if (side === 1 && this.accentPointLights.length < 3) {
            const pt = new THREE.PointLight(spec.palette.accentGlow, 3.5, 14, 1.8);
            pt.position.set(0, 1.5, 0);
            postGroup.add(pt);
            this.accentPointLights.push(pt);
          }
        }
        this.scene.add(postGroup);
      }
    }

    // Nordic waterfront timber boathouses on the distant right shore
    for (let i = 0; i < 4; i++) {
      const z = -12 - i * 8.5;
      const x = 18 + (i % 2) * 3.5;
      const cabin = new THREE.Group();
      cabin.position.set(x, Math.max(-0.2, this.groundHeightAt(x, z)), z);
      cabin.rotation.y = -Math.PI * 0.42;

      const walls = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 4.4), redBarnMat);
      walls.position.y = 1.6;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 4), roofMat);
      roof.position.y = 4.3;
      roof.rotation.y = Math.PI / 4;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.12), lampGlow);
      win.position.set(0, 1.7, 2.22);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.22, 4.55), trimMat);
      trim.position.y = 3.15;
      cabin.add(walls, roof, win, trim);
      this.scene.add(cabin);
    }

    // Moored wooden fishing boats gently bobbing beside pier
    for (let i = 0; i < 3; i++) {
      const boat = new THREE.Group();
      boat.position.set(5.4 + i * 1.4, -0.55, 6 - i * 9);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 3.8), trimMat);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.3), redBarnMat);
      cabin.position.set(0, 0.72, -0.4);
      boat.add(hull, cabin);
      this.scene.add(boat);
      this.floatingBoats.push(boat);
    }
  }

  private buildAlpineBiome(spec: WorldSceneSpec) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#7D7B76', roughness: 0.92 });
    const timberMat = new THREE.MeshStandardMaterial({ color: '#4B3629', roughness: 0.84 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#2F2723', roughness: 0.74 });
    const windowGlow = this.registerAccentMaterial(spec.palette.accentGlow, 1.3);
    this.disposables.push(stoneMat, timberMat, roofMat);

    // 3 Composite Swiss Alpine Chalets nestled on rolling green ridges
    const chaletCoords: Array<[number, number, number]> = [
      [13.5, -6, -0.4],
      [-14.5, -18, 0.35],
      [16, -28, -0.6],
    ];

    for (const [cx, cz, rot] of chaletCoords) {
      const chalet = new THREE.Group();
      chalet.position.set(cx, this.groundHeightAt(cx, cz), cz);
      chalet.rotation.y = rot;

      const base = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.2, 5.4), stoneMat);
      base.position.y = 0.6;
      const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.0, 5.0), timberMat);
      body.position.y = 2.7;
      body.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.6, 4), roofMat);
      roof.position.y = 5.45;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.65), stoneMat);
      chimney.position.set(1.6, 5.8, -0.8);
      const win1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.12), windowGlow);
      win1.position.set(-1.3, 2.8, 2.52);
      const win2 = win1.clone();
      win2.position.x = 1.3;
      chalet.add(base, body, roof, chimney, win1, win2);
      this.scene.add(chalet);
    }

    // Wooden pasture fence posts flanking the footpath
    for (let i = 0; i < 10; i++) {
      const z = 20 - i * 4.2;
      const x = -2.45;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 6), timberMat);
      post.position.set(x, this.groundHeightAt(x, z) + 0.55, z);
      this.scene.add(post);
    }

    // Instanced Alpine Spruce Trees + Vibrant Wildflower Clusters
    this.buildInstancedTrees(spec.palette.foliageColor, 72, (idx) => {
      const side = idx % 2 === 0 ? 1 : -1;
      const x = side * (6.5 + ((idx * 13) % 28));
      const z = 30 - ((idx * 7) % 72);
      return [x, z];
    });

    this.buildWildflowers(160);
  }

  private buildDesertBiome(spec: WorldSceneSpec) {
    const sandstoneMat = new THREE.MeshStandardMaterial({
      color: '#C79B74',
      roughness: 0.88,
      metalness: 0.03,
    });
    const brassGlow = this.registerAccentMaterial(spec.palette.accentGlow, 2.1);
    this.disposables.push(sandstoneMat);

    // Carved sandstone courtyard arches along the path
    for (let i = 0; i < 5; i++) {
      const z = 14 - i * 10.5;
      const arch = new THREE.Group();
      arch.position.set(0, this.groundHeightAt(0, z), z);

      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.4, 0.95), sandstoneMat);
      leftPillar.position.set(-2.9, 2.2, 0);
      leftPillar.castShadow = true;
      const rightPillar = leftPillar.clone();
      rightPillar.position.x = 2.9;

      const beam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.75, 1.15), sandstoneMat);
      beam.position.set(0, 4.6, 0);
      beam.castShadow = true;

      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), brassGlow);
      lantern.position.set(0, 3.85, 0);
      arch.add(leftPillar, rightPillar, beam, lantern);

      if (i < 3) {
        const pt = new THREE.PointLight(spec.palette.accentGlow, 3.5, 14, 1.8);
        pt.position.set(0, 3.8, 0);
        arch.add(pt);
        this.accentPointLights.push(pt);
      }

      this.scene.add(arch);
    }

    this.buildInstancedTrees(spec.palette.foliageColor, 48, (idx) => {
      const side = idx % 2 === 0 ? 1 : -1;
      const x = side * (7.5 + ((idx * 11) % 24));
      const z = 26 - ((idx * 9) % 68);
      return [x, z];
    });
  }

  private buildForestBiome(spec: WorldSceneSpec) {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#636A65',
      roughness: 0.94,
    });
    const lanternGlow = this.registerAccentMaterial(spec.palette.accentGlow, 1.8);
    this.disposables.push(stoneMat);

    // Mossy trail boulders & glowing trail waystones
    for (let i = 0; i < 8; i++) {
      const z = 18 - i * 7.2;
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * 3.1;
      const waystone = new THREE.Group();
      waystone.position.set(x, this.groundHeightAt(x, z), z);

      const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), stoneMat);
      base.position.y = 0.35;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 6), stoneMat);
      cap.position.y = 0.95;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lanternGlow);
      lamp.position.y = 1.4;
      waystone.add(base, cap, lamp);
      this.scene.add(waystone);
    }

    this.buildInstancedTrees(spec.palette.foliageColor, 86, (idx) => {
      const side = idx % 2 === 0 ? 1 : -1;
      const x = side * (4.6 + ((idx * 17) % 28));
      const z = 30 - ((idx * 5) % 78);
      return [x, z];
    });
  }

  private buildInstancedTrees(
    foliageHex: string,
    count: number,
    coordFn: (idx: number) => [number, number],
  ) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 3.2, 7);
    trunkGeo.translate(0, 1.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: '#4A392C',
      roughness: 0.92,
      metalness: 0.02,
    });

    const lowerCrownGeo = new THREE.ConeGeometry(1.9, 3.6, 7);
    lowerCrownGeo.translate(0, 4.1, 0);
    const upperCrownGeo = new THREE.ConeGeometry(1.35, 3.1, 7);
    upperCrownGeo.translate(0, 6.2, 0);

    const foliageMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.82,
      metalness: 0.02,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const lowerCrowns = new THREE.InstancedMesh(lowerCrownGeo, foliageMat, count);
    const upperCrowns = new THREE.InstancedMesh(upperCrownGeo, foliageMat, count);
    trunks.castShadow = !this.isSoftwareGl;
    lowerCrowns.castShadow = !this.isSoftwareGl;
    lowerCrowns.receiveShadow = true;

    const baseColor = new THREE.Color(foliageHex);
    for (let i = 0; i < count; i++) {
      const [x, z] = coordFn(i);
      const y = this.groundHeightAt(x, z);
      const s = 0.82 + ((i * 29) % 34) * 0.014;
      _pos.set(x, y - 0.1, z);
      _quat.setFromAxisAngle(_up, (i * 1.37) % (Math.PI * 2));
      _scale.set(s, s * (0.9 + (i % 4) * 0.09), s);
      _mat4.compose(_pos, _quat, _scale);

      trunks.setMatrixAt(i, _mat4);
      lowerCrowns.setMatrixAt(i, _mat4);
      upperCrowns.setMatrixAt(i, _mat4);

      const tint = 0.84 + ((i * 19) % 28) * 0.012;
      _tmpColor.copy(baseColor).multiplyScalar(tint);
      lowerCrowns.setColorAt(i, _tmpColor);
      _tmpColor.copy(baseColor).multiplyScalar(tint * 1.1);
      upperCrowns.setColorAt(i, _tmpColor);
    }

    trunks.computeBoundingSphere();
    lowerCrowns.computeBoundingSphere();
    upperCrowns.computeBoundingSphere();
    this.scene.add(trunks, lowerCrowns, upperCrowns);
    this.swayingFoliage.push(upperCrowns);
    this.disposables.push(trunkGeo, trunkMat, lowerCrownGeo, upperCrownGeo, foliageMat);
  }

  private buildWildflowers(count: number) {
    const geo = new THREE.DodecahedronGeometry(0.16, 0);
    geo.translate(0, 0.24, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.72,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const flowerPalette = ['#7F64B8', '#E9C435', '#F4F1EA', '#D97B48'];

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const x = side * (2.3 + ((i * 37) % 140) * 0.08);
      const z = 24 - ((i * 19) % 58);
      const y = this.groundHeightAt(x, z);
      const s = 0.7 + (i % 5) * 0.18;
      _pos.set(x, y, z);
      _quat.setFromAxisAngle(_up, i * 0.9);
      _scale.set(s, s * 1.3, s);
      _mat4.compose(_pos, _quat, _scale);
      mesh.setMatrixAt(i, _mat4);
      _tmpColor.set(flowerPalette[i % flowerPalette.length]);
      mesh.setColorAt(i, _tmpColor);
    }
    mesh.computeBoundingSphere();
    this.scene.add(mesh);
    this.disposables.push(geo, mat);
  }

  public setKeyState(key: MoveControlKey, pressed: boolean) {
    if (pressed) {
      this.heldKeys.add(key);
    } else {
      this.heldKeys.delete(key);
    }
  }

  public releaseAllKeys() {
    this.heldKeys.clear();
  }

  public setPaused(paused: boolean) {
    this.isPaused = paused;
    if (paused) {
      this.heldKeys.clear();
    }
  }

  public getCanvasForCapture(): HTMLCanvasElement {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  private updateSunPosition() {
    const elevRad = THREE.MathUtils.degToRad(this.currentSunElevation);
    const azimRad = THREE.MathUtils.degToRad(this.currentSunAzimuth);
    const r = 90;
    _sunPos.set(
      Math.cos(elevRad) * Math.sin(azimRad) * r,
      Math.sin(elevRad) * r,
      -Math.cos(elevRad) * Math.cos(azimRad) * r,
    );
    this.sunLight.position.copy(_sunPos);
    this.skyMat.uniforms.uSunDir.value.copy(_sunPos).normalize();
    const nightFactor = THREE.MathUtils.clamp((-this.currentSunElevation + 6) / 18, 0, 1);
    this.skyMat.uniforms.uNightFactor.value = nightFactor;
    this.starsMat.opacity = nightFactor * 0.85;
  }

  private updateAtmosphere(dt: number, elapsed: number) {
    const k = 1 - Math.exp(-2.6 * dt);

    this.skyMat.uniforms.uTopColor.value.lerp(this.targetSkyTop, k);
    this.skyMat.uniforms.uHorizonColor.value.lerp(this.targetSkyHorizon, k);
    this.skyMat.uniforms.uSunColor.value.lerp(this.targetSunColor, k);
    this.fog.color.lerp(this.targetFogColor, k);
    (this.scene.background as THREE.Color).copy(this.fog.color);
    this.fog.density = THREE.MathUtils.damp(this.fog.density, this.targetFogDensity, 2.6, dt);

    this.sunLight.color.lerp(this.targetSunColor, k);
    this.sunLight.intensity = THREE.MathUtils.damp(
      this.sunLight.intensity,
      this.targetSunIntensity,
      2.6,
      dt,
    );
    this.hemiLight.color.lerp(this.targetHemiSky, k);
    this.hemiLight.groundColor.lerp(this.targetHemiGround, k);
    this.hemiLight.intensity = THREE.MathUtils.damp(
      this.hemiLight.intensity,
      this.targetHemiIntensity,
      2.6,
      dt,
    );
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(
      this.renderer.toneMappingExposure,
      this.targetExposure,
      2.6,
      dt,
    );

    if (this.waterMat) {
      this.waterMat.color.lerp(this.targetWaterColor, k);
    }
    if (this.waterBumpTex) {
      this.waterBumpTex.offset.x = (elapsed * 0.025 * this.targetWindSpeed) % 1;
      this.waterBumpTex.offset.y = (elapsed * 0.018 * this.targetWindSpeed) % 1;
    }

    for (const mat of this.accentMaterials) {
      mat.emissive.lerp(this.targetAccentGlow, k);
      mat.color.lerp(this.targetAccentGlow, k);
    }
    for (const pt of this.accentPointLights) {
      pt.color.lerp(this.targetAccentGlow, k);
    }

    this.currentSunElevation = THREE.MathUtils.damp(
      this.currentSunElevation,
      this.targetSunElevation,
      2.4,
      dt,
    );
    this.currentSunAzimuth = THREE.MathUtils.damp(
      this.currentSunAzimuth,
      this.targetSunAzimuth,
      2.4,
      dt,
    );
    this.updateSunPosition();

    // Aurora curtains
    const wantAurora = this.targetWeather === 'aurora' ? 0.85 * this.targetWeatherIntensity : 0;
    this.currentAuroraOpacity = THREE.MathUtils.damp(
      this.currentAuroraOpacity,
      wantAurora,
      2.2,
      dt,
    );
    this.auroraMat.uniforms.uTime.value = elapsed;
    this.auroraMat.uniforms.uOpacity.value = this.currentAuroraOpacity;

    // Gentle boat & foliage motion
    for (let i = 0; i < this.floatingBoats.length; i++) {
      const boat = this.floatingBoats[i];
      boat.rotation.z = Math.sin(elapsed * 1.1 + i * 1.7) * 0.045;
      boat.rotation.x = Math.cos(elapsed * 0.9 + i * 1.3) * 0.025;
    }

    // Weather particles
    this.updateWeatherParticles(dt, elapsed);
  }

  private updateWeatherParticles(dt: number, elapsed: number) {
    const kind = this.targetWeather;
    let targetOpacity = 0;
    let targetSize = 0.25;

    if (kind === 'rain') {
      targetOpacity = 0.65 * this.targetWeatherIntensity;
      targetSize = 0.16;
      this.particleMat.color.set('#CFE2F3');
    } else if (kind === 'snow') {
      targetOpacity = 0.85 * this.targetWeatherIntensity;
      targetSize = 0.28;
      this.particleMat.color.set('#F5F8FC');
    } else if (kind === 'leaves') {
      targetOpacity = 0.85 * this.targetWeatherIntensity;
      targetSize = 0.34;
      this.particleMat.color.set('#DF8238');
    } else if (kind === 'fireflies') {
      targetOpacity = 0.9 * this.targetWeatherIntensity;
      targetSize = 0.36;
      this.particleMat.color.set('#FFE07D');
    } else if (kind === 'mist') {
      targetOpacity = 0.28 * this.targetWeatherIntensity;
      targetSize = 2.6;
      this.particleMat.color.set('#E2E8EE');
    }

    this.particleMat.opacity = THREE.MathUtils.damp(
      this.particleMat.opacity,
      targetOpacity,
      3.0,
      dt,
    );
    this.particleMat.size = THREE.MathUtils.damp(this.particleMat.size, targetSize, 3.0, dt);

    if (this.particleMat.opacity < 0.01) return;

    const posAttr = this.particlePoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = this.particlePositions;
    const cx = this.playerPos.x;
    const cz = this.playerPos.z;
    const wind = this.targetWindSpeed;

    for (let i = 0; i < this.particleCount; i++) {
      const idx = i * 3;
      const seed = this.particleSeeds[i];
      let x = arr[idx];
      let y = arr[idx + 1];
      let z = arr[idx + 2];

      if (kind === 'rain') {
        y -= 24 * dt;
        x += 2.2 * wind * dt;
      } else if (kind === 'snow') {
        y -= 2.4 * dt;
        x += Math.sin(elapsed * 0.9 + seed) * 1.1 * wind * dt;
        z += Math.cos(elapsed * 0.7 + seed) * 0.8 * dt;
      } else if (kind === 'leaves') {
        y -= 1.8 * dt;
        x += (1.9 * wind + Math.sin(elapsed * 1.6 + seed) * 1.4) * dt;
        z += Math.cos(elapsed * 1.2 + seed) * 1.1 * dt;
      } else if (kind === 'fireflies') {
        y += Math.sin(elapsed * 1.4 + seed) * 0.45 * dt;
        x += Math.cos(elapsed * 0.8 + seed) * 0.7 * dt;
        z += Math.sin(elapsed * 0.9 + seed) * 0.7 * dt;
      } else if (kind === 'mist') {
        x += 1.4 * wind * dt;
      }

      // Wrap seamlessly around player
      if (y < 0.2) y = kind === 'fireflies' ? 1.5 + (seed % 3.5) : 22;
      if (y > 24) y = 1.0;
      if (x - cx > 32) x -= 64;
      if (x - cx < -32) x += 64;
      if (z - cz > 32) z -= 64;
      if (z - cz < -32) z += 64;

      arr[idx] = x;
      arr[idx + 1] = y;
      arr[idx + 2] = z;
    }

    posAttr.needsUpdate = true;
  }

  private updateMovement(dt: number, elapsed: number) {
    if (this.isPaused) return;

    const turnSpeed = 1.65;
    const pitchSpeed = 1.15;
    if (this.heldKeys.has('arrow_left')) this.targetYaw += turnSpeed * dt;
    if (this.heldKeys.has('arrow_right')) this.targetYaw -= turnSpeed * dt;
    if (this.heldKeys.has('arrow_up')) this.targetPitch += pitchSpeed * dt;
    if (this.heldKeys.has('arrow_down')) this.targetPitch -= pitchSpeed * dt;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch, -0.58, 0.72);

    this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 10, dt);
    this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 10, dt);

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

    _move.set(0, 0, 0);
    if (this.heldKeys.has('key_w')) _move.add(_forward);
    if (this.heldKeys.has('key_s')) _move.sub(_forward);
    if (this.heldKeys.has('key_d')) _move.add(_right);
    if (this.heldKeys.has('key_a')) _move.sub(_right);

    const walkSpeed = 6.4;
    if (_move.lengthSq() > 0) {
      _move.normalize().multiplyScalar(walkSpeed);
    }

    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, _move.x, 9, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, _move.z, 9, dt);

    const prevX = this.playerPos.x;
    const prevZ = this.playerPos.z;
    this.playerPos.x += this.velocity.x * dt;
    this.playerPos.z += this.velocity.z * dt;

    // Natural biome perimeter clamps so the explorer stays on walkable ground/pier
    const maxX =
      this.spec.biome === 'canal'
        ? 1.9
        : this.spec.biome === 'fjord'
          ? 1.85
          : this.spec.biome === 'coastal'
            ? 1.85
            : 18;
    const minX =
      this.spec.biome === 'canal'
        ? -2.3
        : this.spec.biome === 'fjord'
          ? -1.85
          : this.spec.biome === 'coastal'
            ? -1.8
            : -18;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, minX, maxX);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -30, 26);

    const stepDist = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ);
    this.distanceWalked += stepDist;

    const speedRatio = Math.min(1, Math.hypot(this.velocity.x, this.velocity.z) / walkSpeed);
    if (speedRatio > 0.15) {
      this.stridePhase += dt * 7.8 * speedRatio;
      const sinStep = Math.sin(this.stridePhase);
      if (sinStep < -0.65 && this.lastStepSign >= -0.65) {
        this.onFootstep?.();
      }
      this.lastStepSign = sinStep;
    }

    const groundY = this.groundHeightAt(this.playerPos.x, this.playerPos.z);
    const headBob = Math.sin(this.stridePhase) * 0.055 * speedRatio;
    const targetEyeY = groundY + 1.72 + headBob;
    this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, targetEyeY, 12, dt);

    this.camera.position.copy(this.playerPos);
    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    if (this.onTelemetry && elapsed - this.lastTelemetryTime > 0.18) {
      this.lastTelemetryTime = elapsed;
      const rawDeg = ((-THREE.MathUtils.radToDeg(this.yaw)) % 360 + 360) % 360;
      this.onTelemetry({
        headingDeg: Math.round(rawDeg),
        distanceMeters: Math.round(this.distanceWalked),
      });
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    this.updateMovement(dt, elapsed);
    this.updateAtmosphere(dt, elapsed);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, window.innerWidth, 320);
    const h = Math.max(this.container.clientHeight, window.innerHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.isPaused) return;
    this.isPointerDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.renderer.domElement.style.cursor = 'grabbing';
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isPointerDragging || this.isPaused) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.targetYaw -= dx * 0.0045;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dy * 0.0035, -0.58, 0.72);
  };

  private handlePointerUp = () => {
    this.isPointerDragging = false;
    if (!this.disposed) {
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
    for (const item of this.disposables) {
      item.dispose();
    }
    this.pmremEnv?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
