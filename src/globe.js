import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import gsap from 'gsap';
import { CORE_DESTINATIONS, DESTINATIONS, FLIGHT_ROUTES } from './data/destinations.js';

export const EARTH_RADIUS = 2.0;

/**
 * Exact spherical coordinate mapping verified against earth.glb's cubemap-cross UV mesh:
 * At lat=0, lon=0 (Prime Meridian / Gulf of Guinea), local vector is (0, 0, -R).
 * So theta = (lon + 90) deg, phi = (90 - lat) deg.
 */
export function latLonToVector3(lat, lon, radius = EARTH_RADIUS) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 90) * (Math.PI / 180);
  return new THREE.Vector3(
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    -radius * Math.sin(phi) * Math.sin(theta)
  );
}

export function formatCoords(lat, lon) {
  const latStr = `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr} · ${lonStr}`;
}

export class ZoloGlobeEngine {
  constructor({ canvas, hotspotLayer, onSelectDestination, onHoverDestination, onLoadProgress, onFallback }) {
    this.canvas = canvas;
    this.hotspotLayer = hotspotLayer;
    this.onSelectDestination = onSelectDestination;
    this.onHoverDestination = onHoverDestination;
    this.onLoadProgress = onLoadProgress;
    this.onFallback = onFallback;

    this.autoRotate = true;
    this._savedAutoRotate = true;
    this.isFlying = false;
    this.isPausedExternally = false;
    this._isHoveringRail = false;
    this._isDragging = false;
    this.activeId = CORE_DESTINATIONS[0].id;
    this.hoveredId = null;
    this.webglReady = false;
    this._activeFlightTl = null;
    this._previewTween = null;

    this.defaultCamDistance = 6.2;
    this.clock = new THREE.Clock();
    this.tempVec = new THREE.Vector3();
    this.tempNormal = new THREE.Vector3();
    this.worldCenter = new THREE.Vector3();
    this.camDir = new THREE.Vector3();
    this._sunDir = new THREE.Vector3();
    this._sunRight = new THREE.Vector3();
    this._upVec = new THREE.Vector3(0, 1, 0);
    this._sunOffset = new THREE.Vector3(0, 4.5, 0);
    this.hotspots = [];
    this.routeDots = [];
    this.dynamicBeacon = null;

    try {
      this._initScene();
      this._initLights();
      this._initStarfield();
      this._initOrbitalRings();
      this._initAtmosphere();
      this._initHotspots();
      this._initDynamicBeacon();
      this._initFlightRoutes();
      this._loadEarthModel();
      this._bindEvents();
      this.webglReady = true;
      this._animate();
    } catch (err) {
      console.error('WebGL initialization failed, activating fallback:', err);
      this.onFallback?.(err);
      this.onLoadProgress?.(100);
    }
  }

  _initScene() {
    this.scene = new THREE.Scene();

    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 160);
    const startDir = latLonToVector3(24, 32, 1).normalize();
    this.camera.position.copy(startDir.multiplyScalar(this.defaultCamDistance));

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.85;
    this.controls.maxDistance = 10.5;
    this.controls.rotateSpeed = 0.6;
    this.controls.zoomSpeed = 0.85;
    this.controls.autoRotate = false;

    this.earthPivot = new THREE.Group();
    this.scene.add(this.earthPivot);
    this.earthPivot.rotation.z = THREE.MathUtils.degToRad(6.5);
  }

  _initLights() {
    this.scene.add(new THREE.AmbientLight(0x88a8d6, 0.72));
    this.scene.add(new THREE.HemisphereLight(0xcbe8ff, 0x101c32, 0.8));

    this.sunLight = new THREE.DirectionalLight(0xfff8ee, 2.35);
    this.sunLight.position.set(8, 5, 7);
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight(0x42e6d5, 0.95);
    rimLight.position.set(-7, 2.5, -6);
    this.scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x9fc2f8, 0.95);
    fillLight.position.set(0, -6, 3);
    this.scene.add(fillLight);
  }

  _initStarfield() {
    // Soft subtle slate/cyan orbital particles tuned for crisp white porcelain background
    const isMobile = window.innerWidth < 768;
    const scale = isMobile ? 0.5 : 1;
    const makeStars = (count, spread, size, opacity, colorHex) => {
      const n = Math.round(count * scale);
      const positions = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const r = spread * (0.45 + Math.random() * 0.55);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.cos(phi);
        positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: colorHex,
        size,
        transparent: true,
        opacity,
        depthWrite: false,
        sizeAttenuation: true,
      });
      return new THREE.Points(geo, mat);
    };

    this.starGroup = new THREE.Group();
    this.starGroup.add(makeStars(900, 56, 0.14, 0.24, 0x94a3b8));
    this.starGroup.add(makeStars(320, 42, 0.18, 0.34, 0x2bbfb1));
    this.starGroup.add(makeStars(160, 38, 0.2, 0.28, 0x60a5fa));
    this.scene.add(this.starGroup);
  }

  _initOrbitalRings() {
    this.ringGroup = new THREE.Group();
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.58, 0.005, 8, 140),
      new THREE.MeshBasicMaterial({ color: 0x0d8f83, transparent: true, opacity: 0.22 })
    );
    ring1.rotation.x = Math.PI / 2 - 0.22;
    this.ringGroup.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.85, 0.004, 8, 160),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.2 })
    );
    ring2.rotation.x = Math.PI / 2 + 0.34;
    ring2.rotation.y = 0.25;
    this.ringGroup.add(ring2);

    this.scene.add(this.ringGroup);
  }

  _initAtmosphere() {
    // Crisp cyan-blue atmospheric halo visible cleanly over light porcelain canvas
    const innerGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.03, 64, 64);
    const innerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.FrontSide,
      uniforms: { uColor: { value: new THREE.Color(0x3bd8df) } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 viewDir = normalize(vViewPos);
          float rim = 1.0 - max(dot(vNormal, viewDir), 0.0);
          float intensity = pow(rim, 3.0) * 0.42;
          gl_FragColor = vec4(uColor, intensity);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(innerGeo, innerMat));

    const outerGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.14, 64, 64);
    const outerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.BackSide,
      uniforms: { uColor: { value: new THREE.Color(0x7cc4f5) } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 viewDir = normalize(vViewPos);
          float intensity = pow(0.62 - dot(vNormal, viewDir), 3.4) * 0.34;
          gl_FragColor = vec4(uColor, clamp(intensity, 0.0, 0.28));
        }
      `,
    });
    this.scene.add(new THREE.Mesh(outerGeo, outerMat));
  }

  _initHotspots() {
    this.hotspotGroup = new THREE.Group();
    this.earthPivot.add(this.hotspotGroup);

    const pinGeo = new THREE.SphereGeometry(0.026, 16, 16);
    const ringGeo = new THREE.RingGeometry(0.042, 0.056, 28);
    const spikeGeo = new THREE.CylinderGeometry(0.004, 0.007, 0.14, 8);

    CORE_DESTINATIONS.forEach((dest, idx) => {
      const surfacePos = latLonToVector3(dest.lat, dest.lon, EARTH_RADIUS * 1.006);
      const normal = surfacePos.clone().normalize();
      const color = new THREE.Color(dest.accent);

      const anchor = new THREE.Group();
      anchor.position.copy(surfacePos);
      anchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);

      const spike = new THREE.Mesh(
        spikeGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 })
      );
      spike.position.y = 0.07;
      anchor.add(spike);

      const dot = new THREE.Mesh(pinGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      dot.position.y = 0.14;
      anchor.add(dot);

      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.008;
      anchor.add(ring);

      this.hotspotGroup.add(anchor);

      const tipLocalPos = latLonToVector3(dest.lat, dest.lon, EARTH_RADIUS * 1.08);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot-pin';
      btn.dataset.id = dest.id;
      btn.dataset.cursor = 'Enter';
      btn.style.setProperty('--pin-color', dest.accent);
      btn.innerHTML = `
        <span class="pin-core-wrap">
          <span class="pin-pulse" style="animation-delay:${(idx * 0.24).toFixed(2)}s"></span>
          <span class="pin-dot"></span>
        </span>
        <span class="pin-label">
          <small>${dest.index}</small>
          <span>${dest.name}</span>
        </span>
      `;
      btn.addEventListener('pointerenter', () => {
        if (this.isFlying) return;
        this.hoveredId = dest.id;
        this.setActiveHotspot(dest.id);
        this.onHoverDestination?.(dest);
      });
      btn.addEventListener('pointerleave', () => {
        this.hoveredId = null;
        this.onHoverDestination?.(null);
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onSelectDestination?.(dest, this.getScreenCoords(tipLocalPos));
      });
      this.hotspotLayer.appendChild(btn);

      this.hotspots.push({ dest, surfaceLocalPos: surfacePos, tipLocalPos, ring, dot, spike, el: btn, phase: idx * 0.65 });
    });

    this.setActiveHotspot(this.activeId);
  }

  _initDynamicBeacon() {
    const anchor = new THREE.Group();
    const spike = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.009, 0.22, 8),
      new THREE.MeshBasicMaterial({ color: 0xf5b963, transparent: true, opacity: 0.9 })
    );
    spike.position.y = 0.11;
    anchor.add(spike);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    orb.position.y = 0.22;
    anchor.add(orb);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.088, 32),
      new THREE.MeshBasicMaterial({ color: 0xf5b963, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    anchor.add(ring);

    anchor.visible = false;
    this.earthPivot.add(anchor);
    this.dynamicBeacon = { anchor, ring, dest: null };
  }

  _initFlightRoutes() {
    const destMap = new Map(CORE_DESTINATIONS.map((d) => [d.id, d]));
    this.routesGroup = new THREE.Group();
    this.earthPivot.add(this.routesGroup);

    FLIGHT_ROUTES.forEach(([fromId, toId], i) => {
      const a = destMap.get(fromId);
      const b = destMap.get(toId);
      if (!a || !b) return;

      const start = latLonToVector3(a.lat, a.lon, EARTH_RADIUS * 1.008);
      const end = latLonToVector3(b.lat, b.lon, EARTH_RADIUS * 1.008);
      const dist = start.distanceTo(end);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const peakHeight = EARTH_RADIUS + Math.min(0.95, 0.2 + dist * 0.22);
      mid.normalize().multiplyScalar(peakHeight);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const points = curve.getPoints(48);
      this.routesGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(points),
          new THREE.LineBasicMaterial({ color: 0x0d8f83, transparent: true, opacity: 0.44 })
        )
      );

      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.019, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x0d8f83 })
      );
      this.routesGroup.add(bead);
      this.routeDots.push({ curve, bead, speed: 0.12 + (i % 3) * 0.04, offset: (i * 0.17) % 1 });
    });
  }

  _loadEarthModel() {
    const baseUrl = import.meta.env?.BASE_URL || './';
    const glbUrl = `${baseUrl.replace(/\/?$/, '/')}models/earth.glb`;
    const loader = new GLTFLoader();
    loader.load(
      glbUrl,
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = (EARTH_RADIUS * 2) / maxDim;
        model.position.sub(center);
        const wrapper = new THREE.Group();
        wrapper.scale.setScalar(scale);
        wrapper.add(model);

        const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
        model.traverse((child) => {
          if (child.isMesh && child.material) {
            const mat = child.material;
            if (mat.map) {
              mat.map.anisotropy = maxAniso;
              mat.map.colorSpace = THREE.SRGBColorSpace;
            }
            if (mat.normalMap) mat.normalMap.anisotropy = maxAniso;
            mat.roughness = 0.72;
            mat.metalness = 0.12;
            mat.needsUpdate = true;
          }
        });

        this.earthPivot.add(wrapper);
        this.onLoadProgress?.(100);
      },
      (xhr) => {
        if (xhr.total) this.onLoadProgress?.(Math.min(99, Math.round((xhr.loaded / xhr.total) * 100)));
      },
      (err) => {
        console.error(`Failed to load ${glbUrl}:`, err);
        this._buildProceduralEarthFallback();
        this.onLoadProgress?.(100);
      }
    );
  }

  _buildProceduralEarthFallback() {
    // Rich textured procedural 3D Earth fallback if GLB fails while WebGL is alive
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 512;
    const ctx = cv.getContext('2d');
    const ocean = ctx.createLinearGradient(0, 0, 0, 512);
    ocean.addColorStop(0, '#0a2548');
    ocean.addColorStop(0.5, '#0f3c73');
    ocean.addColorStop(1, '#081d38');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = '#24523b';
    // Stylized continental silhouettes + polar caps
    const blobs = [
      [180, 160, 95, 70], [280, 310, 55, 85], [530, 150, 110, 65],
      [540, 270, 75, 95], [740, 180, 130, 85], [840, 360, 65, 42],
    ];
    blobs.forEach(([x, y, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#d7e8f5';
    ctx.fillRect(0, 0, 1024, 24);
    ctx.fillRect(0, 488, 1024, 24);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.earthPivot.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(EARTH_RADIUS, 64, 64),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.14 })
      )
    );
  }

  getScreenCoords(localVec) {
    if (!this.webglReady) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    this.earthPivot.updateMatrixWorld(true);
    const v = localVec.clone().applyMatrix4(this.earthPivot.matrixWorld).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  _getDestinationById(id) {
    return DESTINATIONS.find((d) => d.id === id) || null;
  }

  _placeDynamicBeacon(dest) {
    if (!this.dynamicBeacon || !dest) return;
    const isCore = CORE_DESTINATIONS.some((c) => c.id === dest.id);
    if (isCore) {
      this.dynamicBeacon.anchor.visible = false;
      this.dynamicBeacon.dest = null;
      return;
    }
    const pos = latLonToVector3(dest.lat, dest.lon, EARTH_RADIUS * 1.006);
    const normal = pos.clone().normalize();
    this.dynamicBeacon.anchor.position.copy(pos);
    this.dynamicBeacon.anchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    this.dynamicBeacon.anchor.visible = true;
    this.dynamicBeacon.dest = dest;
  }

  setActiveHotspot(id) {
    this.activeId = id;
    this.hotspots.forEach((h) => {
      h.el.classList.toggle('is-active', h.dest.id === id);
    });
  }

  focusDestinationPreview(id) {
    if (!this.webglReady || this.isFlying) return;
    const dest = this._getDestinationById(id);
    if (!dest) return;

    this.setActiveHotspot(id);
    this._placeDynamicBeacon(dest);
    this.earthPivot.updateMatrixWorld(true);

    const localPos = latLonToVector3(dest.lat, dest.lon, EARTH_RADIUS);
    const worldDir = localPos.clone().applyMatrix4(this.earthPivot.matrixWorld).normalize();
    const targetDist = Math.max(4.8, Math.min(6.2, this.camera.position.length()));
    const startDir = this.camera.position.clone().normalize();
    const startDist = this.camera.position.length();

    const qStart = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), startDir);
    const qEnd = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), worldDir);
    const qTmp = new THREE.Quaternion();
    const dirTmp = new THREE.Vector3();

    this._previewTween?.kill();
    const state = { t: 0 };
    this._previewTween = gsap.to(state, {
      t: 1,
      duration: 1.05,
      ease: 'power3.inOut',
      onUpdate: () => {
        qTmp.slerpQuaternions(qStart, qEnd, state.t);
        dirTmp.set(0, 0, 1).applyQuaternion(qTmp);
        const dist = startDist + (targetDist - startDist) * state.t;
        this.camera.position.copy(dirTmp.multiplyScalar(dist));
        this.camera.lookAt(0, 0, 0);
      },
    });
  }

  /**
   * Synchronized Stage A + B cinematic camera flight returning a Promise
   * with the exact final screen position of the destination beacon so the
   * expanding portal iris reveal originates smoothly from that point.
   */
  animateFlightTo(id, { reducedMotion = false } = {}) {
    const dest = this._getDestinationById(id);
    if (!dest) return Promise.resolve({ x: window.innerWidth / 2, y: window.innerHeight / 2 });

    this._previewTween?.kill();
    this._activeFlightTl?.kill();

    if (!this.webglReady || reducedMotion) {
      this.setActiveHotspot(id);
      return Promise.resolve({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    }

    this._savedAutoRotate = this.autoRotate;
    this.isFlying = true;
    this.controls.enabled = false;
    this.setActiveHotspot(id);
    this._placeDynamicBeacon(dest);

    // Stage A: highlight target beacon dot & spike gently
    const hs = this.hotspots.find((h) => h.dest.id === id);
    if (hs) {
      gsap.to(hs.dot.scale, { x: 2.1, y: 2.1, z: 2.1, duration: 0.35, ease: 'power2.out' });
      gsap.to(hs.ring.scale, { x: 2.8, y: 2.8, z: 1, duration: 0.5, ease: 'power2.out' });
    }

    this.earthPivot.updateMatrixWorld(true);
    const localPos = latLonToVector3(dest.lat, dest.lon, EARTH_RADIUS);
    const worldDir = localPos.clone().applyMatrix4(this.earthPivot.matrixWorld).normalize();
    const startDir = this.camera.position.clone().normalize();
    const startDist = this.camera.position.length();
    const angle = Math.acos(THREE.MathUtils.clamp(startDir.dot(worldDir), -1, 1));
    const arcBoost = Math.sin(angle * 0.5) * 1.15; // Graceful orbital pull-back on far-side jumps

    const qStart = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), startDir);
    const qEnd = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), worldDir);
    const qTmp = new THREE.Quaternion();
    const dirTmp = new THREE.Vector3();
    const targetCloseDist = 2.42;

    const flightState = { t: 0 };

    return new Promise((resolve) => {
      this._activeFlightTl = gsap.timeline({
        onComplete: () => {
          const origin = this.getScreenCoords(localPos);
          if (hs) {
            gsap.set(hs.dot.scale, { x: 1, y: 1, z: 1 });
          }
          resolve(origin);
        },
      });

      this._activeFlightTl.to(flightState, {
        t: 1,
        duration: Math.max(1.15, Math.min(1.65, 1.0 + angle * 0.25)),
        ease: 'power3.inOut',
        onUpdate: () => {
          const t = flightState.t;
          qTmp.slerpQuaternions(qStart, qEnd, t);
          dirTmp.set(0, 0, 1).applyQuaternion(qTmp);

          // Parabolic orbital altitude arc easing seamlessly down toward the city beacon
          const baseDist = startDist + (targetCloseDist - startDist) * Math.pow(t, 1.25);
          const lift = Math.sin(t * Math.PI) * arcBoost;
          this.camera.position.copy(dirTmp.multiplyScalar(baseDist + lift));
          this.camera.lookAt(0, 0, 0);
        },
      });
    });
  }

  finishFlightAndPark() {
    this.isFlying = false;
    this.controls.enabled = true;
    this.autoRotate = this._savedAutoRotate;
  }

  returnToOrbit({ reducedMotion = false } = {}) {
    if (!this.webglReady) return Promise.resolve();
    this._previewTween?.kill();
    this._activeFlightTl?.kill();
    this.isPausedExternally = false;
    this.isFlying = true;
    this.controls.enabled = false;

    const currentDir = this.camera.position.clone().normalize();
    const targetPos = currentDir.multiplyScalar(this.defaultCamDistance);

    if (reducedMotion) {
      this.camera.position.copy(targetPos);
      this.camera.lookAt(0, 0, 0);
      this.isFlying = false;
      this.controls.enabled = true;
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      this._activeFlightTl = gsap.to(this.camera.position, {
        x: targetPos.x,
        y: targetPos.y,
        z: targetPos.z,
        duration: 1.25,
        ease: 'expo.out',
        onUpdate: () => this.camera.lookAt(0, 0, 0),
        onComplete: () => {
          this.controls.enabled = true;
          this.isFlying = false;
          this.autoRotate = this._savedAutoRotate;
          resolve();
        },
      });
    });
  }

  resetView() {
    if (!this.webglReady) return;
    this._previewTween?.kill();
    this.dynamicBeacon.anchor.visible = false;
    const startDir = latLonToVector3(24, 32, 1).normalize();
    const targetPos = startDir.multiplyScalar(this.defaultCamDistance);
    this._previewTween = gsap.to(this.camera.position, {
      x: targetPos.x,
      y: targetPos.y,
      z: targetPos.z,
      duration: 1.1,
      ease: 'power3.inOut',
      onUpdate: () => this.camera.lookAt(0, 0, 0),
    });
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled;
    this._savedAutoRotate = enabled;
  }

  setHoveringRail(hovering) {
    this._isHoveringRail = hovering;
  }

  setPausedExternally(paused) {
    this.isPausedExternally = paused;
  }

  _bindEvents() {
    this._onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    };
    window.addEventListener('resize', this._onResize);
    this._onContextLost = (e) => {
      e.preventDefault();
      console.warn('WebGL context lost — awaiting restore');
    };
    this._onContextRestored = () => {
      console.info('WebGL context restored');
    };
    this.canvas.addEventListener('webglcontextlost', this._onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored);
    this.controls.addEventListener('start', () => { this._isDragging = true; });
    this.controls.addEventListener('end', () => { this._isDragging = false; });
  }

  _updateHotspotProjections(elapsed) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.earthPivot.getWorldPosition(this.worldCenter);
    this.camDir.copy(this.camera.position).sub(this.worldCenter).normalize();

    if (this.dynamicBeacon?.anchor.visible) {
      const s = 1 + 0.35 * Math.sin(elapsed * 3.8);
      this.dynamicBeacon.ring.scale.setScalar(s);
    }

    for (const hs of this.hotspots) {
      if (!this.isFlying) {
        const pulse = 0.85 + 0.38 * Math.sin(elapsed * 2.6 + hs.phase);
        hs.ring.scale.setScalar(pulse);
        hs.ring.material.opacity = 0.45 + 0.4 * Math.sin(elapsed * 2.6 + hs.phase);
      }

      this.tempVec.copy(hs.tipLocalPos).applyMatrix4(this.earthPivot.matrixWorld);
      this.tempNormal
        .copy(hs.surfaceLocalPos)
        .applyMatrix4(this.earthPivot.matrixWorld)
        .sub(this.worldCenter)
        .normalize();

      const facing = this.tempNormal.dot(this.camDir);
      if (facing < 0.08) {
        hs.el.classList.add('is-hidden');
        continue;
      }

      this.tempVec.project(this.camera);
      if (this.tempVec.z > 1) {
        hs.el.classList.add('is-hidden');
        continue;
      }

      const sx = (this.tempVec.x * 0.5 + 0.5) * w;
      const sy = (-this.tempVec.y * 0.5 + 0.5) * h;

      hs.el.classList.remove('is-hidden');
      const alpha = THREE.MathUtils.clamp((facing - 0.08) / 0.34, 0, 1);
      hs.el.style.opacity = alpha.toFixed(2);
      const scale = hs.dest.id === this.activeId ? 1.05 : 0.94 + alpha * 0.08;
      hs.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-10px, -50%) scale(${scale.toFixed(2)})`;
      hs.el.style.zIndex = hs.dest.id === this.activeId ? '18' : String(Math.round(facing * 12));
    }
  }

  _animate() {
    this._raf = requestAnimationFrame(() => this._animate());
    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (
      this.autoRotate &&
      !this.isFlying &&
      !this._isDragging &&
      !this.hoveredId &&
      !this._isHoveringRail &&
      !this.isPausedExternally
    ) {
      this.earthPivot.rotation.y += delta * 0.085;
    }

    this.starGroup.rotation.y -= delta * 0.008;
    this.ringGroup.rotation.z += delta * 0.02;

    for (const r of this.routeDots) {
      const t = (elapsed * r.speed + r.offset) % 1;
      r.curve.getPointAt(t, r.bead.position);
    }

    this._sunDir.copy(this.camera.position).normalize();
    this._sunRight.crossVectors(this._upVec, this._sunDir);
    if (this._sunRight.lengthSq() > 0.0001) this._sunRight.normalize();
    else this._sunRight.set(1, 0, 0);

    this.sunLight.position
      .copy(this._sunDir)
      .multiplyScalar(7)
      .addScaledVector(this._sunRight, -5.5)
      .add(this._sunOffset);

    this.controls.update();
    this.earthPivot.updateMatrixWorld();
    this._updateHotspotProjections(elapsed);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this._activeFlightTl?.kill();
    this._previewTween?.kill();
    window.removeEventListener('resize', this._onResize);
    this.controls?.dispose();
    this.renderer?.dispose();
  }
}
