/**
 * ROTALI FENCİ – 3B DENETLEYİCİ VE DÜZENLEYİCİ SİSTEMLER LABORATUVARI
 * Ortak 3B Görüntüleyici Motoru (Three.js r128 + OrbitControls)
 * Bağımsız proje • 6. Sınıf Fen Bilimleri • 3. Ünite • FB.6.3.6 – FB.6.3.7
 */
(function (root) {
  'use strict';

  const MODULE_REGISTRY = new Map();
  const SHARED_TEXTURES = {};

  function registerModule(id, def) {
    if (!id || !def) return;
    MODULE_REGISTRY.set(id, def);
  }
  function getModules() { return Array.from(MODULE_REGISTRY.values()); }
  function getModule(id) { return MODULE_REGISTRY.get(id) || null; }

  function makeCanvasTexture(key, w, h, drawFn, rx = 2, ry = 2) {
    if (SHARED_TEXTURES[key]) return SHARED_TEXTURES[key];
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    SHARED_TEXTURES[key] = tex;
    return tex;
  }

  function getBrainGyriTexture() {
    return makeCanvasTexture('brainGyri', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      ctx.lineCap = 'round';
      for (let i = 0; i < 42; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#bcbcbc' : '#4a4a4a';
        ctx.lineWidth = 7 + (i % 5);
        const y0 = ((i * 37) % h);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const y = y0 + Math.sin(x * 0.055 + i) * 14 + Math.cos(x * 0.03 - i * 0.7) * 7;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }, 2, 2);
  }

  function getOrganicBump() {
    return makeCanvasTexture('organicBump', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 520; i++) {
        const x = (i * 73) % w;
        const y = (i * 137) % h;
        const r = 2 + (i % 6);
        const s = 105 + ((i * 29) % 48);
        ctx.fillStyle = `rgb(${s},${s},${s})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 2, 2);
  }

  function getBoneTexture() {
    return makeCanvasTexture('boneTex', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#ede8dc';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(180,170,150,0.22)' : 'rgba(255,255,255,0.35)';
        ctx.fillRect((i * 41) % w, (i * 89) % h, 2 + (i % 5), 14 + (i % 24));
      }
    }, 1, 2);
  }

  function mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.52,
      metalness: opts.metalness ?? 0.06,
      bumpMap: opts.gyri ? getBrainGyriTexture() : (opts.bump ? getOrganicBump() : null),
      bumpScale: opts.gyri ? 0.055 : (opts.bump ? 0.025 : 0),
      map: opts.map || null,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : ((opts.opacity ?? 1) > 0.65),
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function disposeObject(obj) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.geometry && typeof child.geometry.dispose === 'function') child.geometry.dispose();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (!m) return;
          if (m.map && !Object.values(SHARED_TEXTURES).includes(m.map)) m.map.dispose();
          if (m.bumpMap && !Object.values(SHARED_TEXTURES).includes(m.bumpMap)) m.bumpMap.dispose();
          m.dispose();
        });
      }
    });
  }

  /**
   * Proportional, head-to-toe semi-transparent 3D anatomical human body.
   * Coordinates: feet at y ~ -2.85, knees ~ -1.85, hip ~ -0.75, abdomen ~ 0.15,
   * chest ~ 1.05, shoulders ~ 1.55, neck ~ 1.85, head center ~ 2.38, top ~ 2.86.
   */
  function createHumanBodyShell(opts = {}) {
    const scale = opts.scale || 1.0;
    const body = new THREE.Group();
    body.scale.setScalar(scale);
    const skinMat = mat(opts.skinColor ?? 0x93c5fd, {
      roughness: 0.35,
      metalness: 0.05,
      transparent: true,
      opacity: opts.opacity ?? 0.28,
      depthWrite: false,
      doubleSide: true
    });

    const addPart = (geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(geo, skinMat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.scale.set(sx, sy, sz);
      body.add(m);
      return m;
    };

    // Head & Neck
    addPart(new THREE.SphereGeometry(0.42, 24, 20), 0, 2.38, 0, 0, 0, 0, 0.88, 1.08, 0.96);
    addPart(new THREE.CylinderGeometry(0.16, 0.19, 0.34, 16), 0, 1.82, 0);

    // Torso (Chest + Abdomen + Pelvis)
    addPart(new THREE.CylinderGeometry(0.56, 0.43, 0.95, 22), 0, 1.18, 0, 0, 0, 0, 1.06, 1, 0.66);
    addPart(new THREE.CylinderGeometry(0.43, 0.41, 0.72, 20), 0, 0.36, 0, 0, 0, 0, 1.02, 1, 0.64);
    addPart(new THREE.SphereGeometry(0.45, 20, 16), 0, -0.15, 0, 0, 0, 0, 1.08, 0.72, 0.68);

    // Arms (left/right) — named groups for animations like "Elini kaldırma"
    const rightArm = new THREE.Group();
    rightArm.position.set(-0.68, 1.5, 0);
    const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.92, 14), skinMat);
    rUpper.position.set(-0.14, -0.42, 0); rUpper.rotation.z = -0.14;
    const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.88, 14), skinMat);
    rFore.position.set(-0.24, -1.24, 0.04); rFore.rotation.z = -0.06;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), skinMat);
    rHand.scale.set(0.8, 1.25, 0.55); rHand.position.set(-0.27, -1.76, 0.06);
    rightArm.add(rUpper, rFore, rHand);

    const leftArm = new THREE.Group();
    leftArm.position.set(0.68, 1.5, 0);
    const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.92, 14), skinMat);
    lUpper.position.set(0.14, -0.42, 0); lUpper.rotation.z = 0.14;
    const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.88, 14), skinMat);
    lFore.position.set(0.24, -1.24, 0.04); lFore.rotation.z = 0.06;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), skinMat);
    lHand.scale.set(0.8, 1.25, 0.55); lHand.position.set(0.27, -1.76, 0.06);
    leftArm.add(lUpper, lFore, lHand);
    body.add(rightArm, leftArm);

    // Legs (left/right)
    const rightLeg = new THREE.Group();
    rightLeg.position.set(-0.24, -0.35, 0);
    const rThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.14, 1.15, 14), skinMat);
    rThigh.position.set(-0.04, -0.55, 0);
    const rShin = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.095, 1.15, 14), skinMat);
    rShin.position.set(-0.06, -1.62, 0);
    const rFoot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skinMat);
    rFoot.scale.set(0.85, 0.52, 1.55); rFoot.position.set(-0.06, -2.26, 0.12);
    rightLeg.add(rThigh, rShin, rFoot);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(0.24, -0.35, 0);
    const lThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.14, 1.15, 14), skinMat);
    lThigh.position.set(0.04, -0.55, 0);
    const lShin = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.095, 1.15, 14), skinMat);
    lShin.position.set(0.06, -1.62, 0);
    const lFoot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skinMat);
    lFoot.scale.set(0.85, 0.52, 1.55); lFoot.position.set(0.06, -2.26, 0.12);
    leftLeg.add(lThigh, lShin, lFoot);
    body.add(rightLeg, leftLeg);

    body.userData = { rightArm, leftArm, rightLeg, leftLeg, skinMat };
    return body;
  }

  /**
   * 3D Anatomical Skeleton (separate vertebral column `omurga`, ribcage, skull outline, pelvis).
   */
  function createSkeletonGroup() {
    const sk = new THREE.Group();
    const boneMat = mat(0xf3efe4, { map: getBoneTexture(), roughness: 0.65, transparent: true, opacity: 0.85 });

    // Vertebral column (distinct stacked vertebrae along z = -0.14)
    const vertebrae = new THREE.Group();
    for (let i = 0; i < 20; i++) {
      const y = -0.12 + i * 0.096;
      const r = 0.088 - (i > 13 ? 0.015 : 0);
      const v = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.064, 12), boneMat);
      v.position.set(0, y, -0.14);
      const spinous = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.045, 0.09), boneMat);
      spinous.position.set(0, y, -0.22);
      vertebrae.add(v, spinous);
    }
    sk.add(vertebrae);

    // Ribcage (front ribs arc around chest)
    for (let i = 0; i < 7; i++) {
      const y = 0.68 + i * 0.13;
      const rx = 0.44 - Math.abs(i - 3) * 0.025;
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, y, -0.13),
        new THREE.Vector3(-rx, y - 0.02, -0.02),
        new THREE.Vector3(-rx * 0.72, y - 0.05, 0.25),
        new THREE.Vector3(0, y - 0.06, 0.30),
        new THREE.Vector3(rx * 0.72, y - 0.05, 0.25),
        new THREE.Vector3(rx, y - 0.02, -0.02),
        new THREE.Vector3(0.08, y, -0.13)
      ]);
      sk.add(new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 24, 0.021, 6, false), boneMat));
    }

    // Clavicles & Pelvis ring
    const pelvis = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 22), boneMat);
    pelvis.rotation.x = Math.PI / 2.2; pelvis.scale.set(1.22, 0.85, 0.8); pelvis.position.set(0, -0.18, -0.04);
    sk.add(pelvis);

    // Long bones hint (femur & humerus)
    [-1, 1].forEach((s) => {
      const hum = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.88, 8), boneMat);
      hum.position.set(s * 0.79, 1.08, 0); hum.rotation.z = s * 0.14;
      const fem = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 1.05, 8), boneMat);
      fem.position.set(s * 0.27, -0.92, 0);
      const tib = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 1.05, 8), boneMat);
      tib.position.set(s * 0.29, -1.96, 0);
      sk.add(hum, fem, tib);
    });

    // Skull halo (transparent dome so brain stays clear)
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), mat(0xf5f0e6, { transparent: true, opacity: 0.22, depthWrite: false }));
    skull.scale.set(0.92, 1.02, 1.0); skull.position.set(0, 2.42, 0);
    sk.add(skull);

    sk.userData = { vertebrae };
    return sk;
  }

  /**
   * Builds reusable 3D CNS organs (Brain w/ folded hemispheres, Cerebellum, Medulla, Spinal Cord).
   */
  function createCNSOrgans(opts = {}) {
    const brainMat = mat(opts.brainColor ?? 0xfb7185, { gyri: true, roughness: 0.48 });
    const cerebMat = mat(opts.cerebColor ?? 0xf59e0b, { bump: true, roughness: 0.55 });
    const medullaMat = mat(opts.medullaColor ?? 0xa855f7, { roughness: 0.48 });
    const cordMat = mat(opts.cordColor ?? 0xfacc15, { roughness: 0.42 });

    // Brain (two folded hemispheres — NO lobe breakdown)
    const brain = new THREE.Group();
    const hL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), brainMat);
    hL.scale.set(0.72, 0.92, 1.18); hL.position.set(-0.095, 0, 0.02);
    const hR = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), brainMat.clone());
    hR.scale.set(0.72, 0.92, 1.18); hR.position.set(0.095, 0, 0.02);
    brain.add(hL, hR);
    brain.position.set(0, 2.46, 0.0);

    // Cerebellum (arka-alt / back-bottom of brain)
    const cerebellum = new THREE.Group();
    const cL = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), cerebMat);
    cL.scale.set(1.05, 0.78, 0.85); cL.position.set(-0.085, 0, 0);
    const cR = cL.clone(); cR.position.x = 0.085;
    cerebellum.add(cL, cR);
    cerebellum.position.set(0, 2.21, -0.15);

    // Medulla oblongata (omurilik soğanı — lower brainstem)
    const medulla = new THREE.Group();
    const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.24, 14), medullaMat);
    mStem.rotation.x = 0.16;
    const pons = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), medullaMat);
    pons.position.set(0, 0.1, 0.02);
    medulla.add(mStem, pons);
    medulla.position.set(0, 2.09, -0.05);

    // Spinal cord (omurilik — inside vertebral column, z = -0.11)
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.97, -0.07),
      new THREE.Vector3(0, 1.35, -0.13),
      new THREE.Vector3(0, 0.65, -0.11),
      new THREE.Vector3(0, -0.02, -0.12)
    ]);
    const spinalCord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 28, 0.044, 10, false), cordMat);

    return { brain, cerebellum, medulla, spinalCord, cordCurve };
  }

  /** Creates glowing signal pulse spheres along a THREE.CatmullRomCurve3 */
  function createSignalPulses(curve, color, count = 4, radius = 0.045) {
    const grp = new THREE.Group();
    const dots = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 12, 10),
        mat(color, { emissive: color, emissiveIntensity: 0.95, roughness: 0.2 })
      );
      grp.add(m);
      dots.push({ mesh: m, offset: i / count });
    }
    return {
      group: grp,
      update(t, reverse = false) {
        dots.forEach((d) => {
          let u = (t + d.offset) % 1;
          if (u < 0) u += 1;
          if (reverse) u = 1 - u;
          d.mesh.position.copy(curve.getPoint(u));
        });
      }
    };
  }

  function createViewer(containerEl, pinLayer, callbacks = {}) {
    let scene, camera, renderer, controls, activeRoot, clock;
    let clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.12);
    let clippingActive = false;
    let labelsVisible = true;
    let isolateSelected = false;
    let transparencyValue = 0.28;
    let quality = 'medium';
    let isPlaying = true;
    let speed = 1;
    let progress = 0;
    let durationSec = 10;
    let onUpdateFn = null;
    let animFrameId = null;
    let isDisposed = false;
    let cameraTween = null;
    let selectedPartId = null;
    let pickInterceptor = null;

    const parts = new Map();
    const shells = [];
    const defaultCamPos = new THREE.Vector3(0, 0.4, 7.6);
    const defaultTarget = new THREE.Vector3(0, 0.2, 0);
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function applyQuality() {
      if (!renderer) return;
      const dpr = quality === 'low' ? 1 : (quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setPixelRatio(dpr);
      renderer.shadowMap.enabled = quality !== 'low';
      resize();
    }

    function applyClipping() {
      if (!renderer) return;
      renderer.localClippingEnabled = clippingActive;
      activeRoot.traverse((c) => {
        if (!c.isMesh || !c.material) return;
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach((m) => {
          m.clippingPlanes = (clippingActive && !c.userData.noClip) ? [clipPlane] : [];
          m.needsUpdate = true;
        });
      });
    }

    function applyTransparency() {
      shells.forEach(({ obj, baseOpacity }) => {
        obj.traverse((c) => {
          if (!c.isMesh || !c.material) return;
          const op = Math.max(0.03, Math.min(0.95, baseOpacity * (transparencyValue / 0.28)));
          c.material.transparent = op < 0.96;
          c.material.opacity = op;
          c.material.depthWrite = op > 0.65;
        });
      });
    }

    function refreshPartVisuals() {
      parts.forEach((p, pid) => {
        const isSel = pid === selectedPartId;
        p.pinEl.classList.toggle('selected', isSel);
        const shouldHide = isolateSelected && selectedPartId && !isSel && !p.meta.keepVisibleWhenIsolated;
        p.obj.visible = p.userVisible && !shouldHide;
        p.obj.traverse((c) => {
          if (!c.isMesh || !c.material) return;
          if (c.material.emissive) {
            c.material.emissive.setHex(isSel ? 0x38bdf8 : (c.userData.origEmissive || 0x000000));
            c.material.emissiveIntensity = isSel ? 0.38 : (c.userData.origEmissive ? 0.28 : 0);
          }
          if (!isolateSelected && selectedPartId && !isSel && !p.meta.keepOpaque) {
            c.material.transparent = true;
            c.material.opacity = Math.min(c.userData.origOpacity ?? 1, 0.32);
          } else if (c.userData.origOpacity !== undefined) {
            c.material.opacity = c.userData.origOpacity;
            c.material.transparent = !!c.userData.origTransparent || (c.material.opacity < 0.99);
          }
        });
      });
    }

    function init() {
      scene = new THREE.Scene();
      clock = new THREE.Clock();
      activeRoot = new THREE.Group();
      scene.add(activeRoot);

      const w = Math.max(containerEl.clientWidth, 320);
      const h = Math.max(containerEl.clientHeight, 260);
      camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 80);
      camera.position.copy(defaultCamPos);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setSize(w, h);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      containerEl.innerHTML = '';
      containerEl.appendChild(renderer.domElement);

      // Studio-grade bright medical lab lighting
      scene.add(new THREE.HemisphereLight(0xf8fbff, 0x94a3b8, 0.95));
      const keyLight = new THREE.DirectionalLight(0xffffff, 0.92);
      keyLight.position.set(5, 8, 7);
      keyLight.castShadow = true;
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
      fillLight.position.set(-6, 3, -4);
      scene.add(fillLight);

      if (typeof THREE.OrbitControls === 'function') {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.minDistance = 1.1;
        controls.maxDistance = 14.5;
        controls.target.copy(defaultTarget);
      }

      let downX = 0, downY = 0;
      renderer.domElement.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
      renderer.domElement.addEventListener('pointerup', (e) => {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(activeRoot.children, true);
        const hit = hits.find((it) => it.object && it.object.userData && it.object.userData.partId);
        if (hit) {
          const pid = hit.object.userData.partId;
          if (pickInterceptor && pickInterceptor(pid)) return;
          selectPart(pid, true);
        }
      });

      applyQuality();
      window.addEventListener('resize', resize);
      animate();
    }

    function clearScene() {
      parts.forEach((p) => { if (p.pinEl && p.pinEl.parentNode) p.pinEl.parentNode.removeChild(p.pinEl); });
      parts.clear();
      shells.length = 0;
      selectedPartId = null;
      isolateSelected = false;
      onUpdateFn = null;
      progress = 0;
      while (activeRoot.children.length > 0) {
        const c = activeRoot.children[0];
        activeRoot.remove(c);
        disposeObject(c);
      }
      if (callbacks.onSelectPart) callbacks.onSelectPart(null);
      if (callbacks.onIsolateChange) callbacks.onIsolateChange(false);
    }

    function registerPart(id, obj, meta = {}) {
      if (!obj || !id) return;
      obj.userData.partId = id;
      obj.traverse((c) => {
        if (c.isMesh) {
          c.userData.partId = id;
          if (c.material) {
            c.userData.origEmissive = c.material.emissive ? c.material.emissive.getHex() : 0x000000;
            c.userData.origOpacity = c.material.opacity ?? 1;
            c.userData.origTransparent = !!c.material.transparent;
          }
        }
      });
      const pinEl = document.createElement('button');
      pinEl.type = 'button';
      pinEl.className = 'dl-pin';
      pinEl.textContent = meta.label || meta.name || id;
      pinEl.style.display = labelsVisible ? 'block' : 'none';
      pinEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (pickInterceptor && pickInterceptor(id)) return;
        selectPart(id, true);
      });
      if (pinLayer) pinLayer.appendChild(pinEl);
      parts.set(id, {
        id,
        obj,
        meta,
        userVisible: obj.visible !== false,
        pinOffset: meta.pinOffset ? meta.pinOffset.clone() : new THREE.Vector3(0, 0.3, 0),
        pinEl
      });
    }

    function registerShell(obj, baseOpacity = 0.28) {
      if (!obj) return;
      shells.push({ obj, baseOpacity });
      applyTransparency();
    }

    function setPartVisible(id, v) {
      const p = parts.get(id);
      if (!p) return;
      p.userVisible = !!v;
      refreshPartVisuals();
    }

    function selectPart(id, focusCam = false) {
      selectedPartId = id;
      refreshPartVisuals();
      const entry = id ? parts.get(id) : null;
      if (entry && focusCam && camera && controls) {
        const box = new THREE.Box3().setFromObject(entry.obj);
        if (!box.isEmpty()) {
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          const dist = Math.max(1.5, Math.min(8.2, Math.max(size.x, size.y, size.z) * 3.0 + 0.6));
          const dir = camera.position.clone().sub(controls.target).normalize();
          cameraTween = { toTarget: center, toPos: center.clone().add(dir.multiplyScalar(dist)), t: 0 };
        }
      }
      if (callbacks.onSelectPart) callbacks.onSelectPart(entry ? { id, ...entry.meta } : null);
    }

    function setIsolateSelected(v) {
      isolateSelected = !!v && !!selectedPartId;
      refreshPartVisuals();
      if (callbacks.onIsolateChange) callbacks.onIsolateChange(isolateSelected);
    }

    function setCameraView(pos, target) {
      defaultCamPos.set(pos[0], pos[1], pos[2]);
      defaultTarget.set(target[0], target[1], target[2]);
      cameraTween = { toPos: defaultCamPos.clone(), toTarget: defaultTarget.clone(), t: 0 };
    }

    function resetCamera() {
      isolateSelected = false;
      selectPart(null, false);
      cameraTween = { toPos: defaultCamPos.clone(), toTarget: defaultTarget.clone(), t: 0 };
      if (callbacks.onIsolateChange) callbacks.onIsolateChange(false);
    }

    function zoomBy(factor) {
      if (!camera || !controls) return;
      const offset = camera.position.clone().sub(controls.target).multiplyScalar(factor);
      const len = offset.length();
      if (len < controls.minDistance) offset.setLength(controls.minDistance);
      if (len > controls.maxDistance) offset.setLength(controls.maxDistance);
      camera.position.copy(controls.target).add(offset);
    }

    function updatePins() {
      if (!camera || !renderer) return;
      if (!labelsVisible) {
        parts.forEach((p) => { p.pinEl.style.display = 'none'; });
        return;
      }
      const w = renderer.domElement.clientWidth || 1;
      const h = renderer.domElement.clientHeight || 1;
      const tempV = new THREE.Vector3();
      const box = new THREE.Box3();
      parts.forEach((p) => {
        if (!p.obj.visible) { p.pinEl.style.display = 'none'; return; }
        box.setFromObject(p.obj);
        if (box.isEmpty()) p.obj.getWorldPosition(tempV);
        else box.getCenter(tempV);
        tempV.add(p.pinOffset);
        tempV.project(camera);
        const vis = tempV.z > -1 && tempV.z < 1 && tempV.x >= -1.04 && tempV.x <= 1.04 && tempV.y >= -1.04 && tempV.y <= 1.04;
        p.pinEl.style.display = vis ? 'block' : 'none';
        if (vis) {
          p.pinEl.style.left = ((tempV.x * 0.5 + 0.5) * w) + 'px';
          p.pinEl.style.top = ((-tempV.y * 0.5 + 0.5) * h) + 'px';
        }
      });
    }

    function animate() {
      if (isDisposed) return;
      animFrameId = requestAnimationFrame(animate);
      const dt = Math.min(clock ? clock.getDelta() : 0.016, 0.05);
      if (isPlaying && durationSec > 0) {
        progress += (dt * speed) / durationSec;
        if (progress > 1) progress = 0;
        if (callbacks.onProgress) callbacks.onProgress(progress);
      }
      if (cameraTween && camera && controls) {
        cameraTween.t = Math.min(1, cameraTween.t + dt * 3.5);
        const e = 1 - Math.pow(1 - cameraTween.t, 3);
        camera.position.lerp(cameraTween.toPos, e);
        controls.target.lerp(cameraTween.toTarget, e);
        if (cameraTween.t >= 1) cameraTween = null;
      }
      if (onUpdateFn) onUpdateFn(progress, dt, isPlaying);
      if (controls) controls.update();
      renderer.render(scene, camera);
      updatePins();
    }

    function resize() {
      if (!renderer || !camera || isDisposed) return;
      const w = Math.max(containerEl.clientWidth, 200);
      const h = Math.max(containerEl.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    function dispose() {
      isDisposed = true;
      if (animFrameId) cancelAnimationFrame(animFrameId);
      window.removeEventListener('resize', resize);
      clearScene();
      if (renderer) renderer.dispose();
    }

    return {
      init,
      resize,
      dispose,
      clearScene,
      addToScene: (obj) => activeRoot.add(obj),
      registerPart,
      registerShell,
      setPartVisible,
      selectPart,
      getSelectedPartId: () => selectedPartId,
      setIsolateSelected,
      getIsolateSelected: () => isolateSelected,
      setPickInterceptor: (fn) => { pickInterceptor = fn || null; },
      setCameraView,
      resetCamera,
      zoomBy,
      setUpdateHandler: (fn) => { onUpdateFn = fn; },
      setDuration: (s) => { durationSec = Math.max(0.5, Number(s) || 8); },
      setPlaying: (v) => { isPlaying = !!v; },
      isPlaying: () => isPlaying,
      setSpeed: (s) => { speed = Number(s) || 1; },
      setProgress: (p) => { progress = Math.max(0, Math.min(1, Number(p) || 0)); if (callbacks.onProgress) callbacks.onProgress(progress); },
      getProgress: () => progress,
      setLabelsVisible: (v) => { labelsVisible = !!v; updatePins(); },
      getLabelsVisible: () => labelsVisible,
      setClipping: (active, nx = 0, ny = 0, nz = -1, constant = 0.08) => {
        clippingActive = !!active;
        clipPlane.set(new THREE.Vector3(nx, ny, nz).normalize(), constant);
        applyClipping();
      },
      getClipping: () => clippingActive,
      setTransparency: (val) => { transparencyValue = Math.max(0.05, Math.min(1, Number(val))); applyTransparency(); },
      getTransparency: () => transparencyValue,
      setQuality: (q) => { quality = q; applyQuality(); },
      getParts: () => Array.from(parts.keys())
    };
  }

  root.DenetleyiciViewerCore = {
    registerModule,
    getModules,
    getModule,
    createViewer,
    disposeObject,
    createHumanBodyShell,
    createSkeletonGroup,
    createCNSOrgans,
    createSignalPulses,
    mat,
    getBrainGyriTexture,
    getOrganicBump,
    getBoneTexture
  };
})(window);
