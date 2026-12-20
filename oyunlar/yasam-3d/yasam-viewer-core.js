/**
 * ROTALI FENCİ – 3B YAŞAM LABORATUVARI ORTAK GÖRÜNTÜLEYİCİ MOTORU
 * Genişletilebilir modül kayıt sistemi + Three.js r128 WebGL + Gerçek Kesit + Explode + Etiket Projeksiyonu + Bellek Temizliği
 * 6. Sınıf Fen Bilimleri • 3. Ünite • FB.6.3.1 – FB.6.3.5
 */
(function (root) {
  'use strict';

  const MODULE_REGISTRY = new Map();
  const SHARED_TEXTURES = {};

  function registerModule(id, def) {
    if (!id || !def) return;
    MODULE_REGISTRY.set(id, def);
  }

  function getModules() {
    return Array.from(MODULE_REGISTRY.values());
  }

  function getModule(id) {
    return MODULE_REGISTRY.get(id) || null;
  }

  function makeCanvasTexture(key, width, height, drawFn, repeatX = 2, repeatY = 2) {
    if (SHARED_TEXTURES[key]) return SHARED_TEXTURES[key];
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    drawFn(ctx, width, height);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    SHARED_TEXTURES[key] = tex;
    return tex;
  }

  function getOrganicBump() {
    return makeCanvasTexture('organicBump', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        const x = (i * 73) % w;
        const y = (i * 137) % h;
        const r = 2 + (i % 6);
        const s = 105 + ((i * 29) % 50);
        ctx.fillStyle = `rgb(${s},${s},${s})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 2, 2);
  }

  function getSoilTexture() {
    return makeCanvasTexture('soil', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5c4033';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1200; i++) {
        const x = (i * 97) % w;
        const y = (i * 53) % h;
        const sz = 1 + (i % 4);
        ctx.fillStyle = i % 3 === 0 ? '#3e2723' : (i % 3 === 1 ? '#795548' : '#8d6e63');
        ctx.fillRect(x, y, sz, sz);
      }
    }, 2, 2);
  }

  function getCottonTexture() {
    return makeCanvasTexture('cotton', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        const x = (i * 61) % w;
        const y = (i * 113) % h;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(203,213,225,0.55)' : 'rgba(241,245,249,0.9)';
        ctx.lineWidth = 1.5 + (i % 3);
        ctx.beginPath();
        ctx.arc(x, y, 6 + (i % 10), 0, Math.PI * 1.4);
        ctx.stroke();
      }
    }, 2, 2);
  }

  function getLeafTexture() {
    return makeCanvasTexture('leaf', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(220,252,231,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      for (let y = 20; y < h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(w / 2, y);
        ctx.lineTo(12, y - 16);
        ctx.moveTo(w / 2, y);
        ctx.lineTo(w - 12, y - 16);
        ctx.stroke();
      }
    }, 1, 1);
  }

  function disposeObject(obj) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.geometry && typeof child.geometry.dispose === 'function') {
        child.geometry.dispose();
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (!m) return;
          if (m.map && !Object.values(SHARED_TEXTURES).includes(m.map)) m.map.dispose();
          if (m.bumpMap && !Object.values(SHARED_TEXTURES).includes(m.bumpMap)) m.bumpMap.dispose();
          if (typeof m.dispose === 'function') m.dispose();
        });
      }
    });
  }

  function createViewer(containerEl, opts) {
    const options = opts || {};
    let renderer = null;
    let scene = null;
    let camera = null;
    let controls = null;
    let pinLayer = null;
    let animFrameId = null;
    let clock = null;
    let isDisposed = false;

    let quality = options.quality || 'medium';
    let isPlaying = true;
    let speed = 1.0;
    let progress = 0.0; // 0..1
    let durationSec = 10.0;
    let labelsVisible = true;
    let explodeTarget = 0;
    let explodeCurrent = 0;
    let clippingActive = false;
    let clipDepth = 1.0; // 1 open/full, -1 cut
    let transparencyValue = 1.0; // 0..1 for soil/shells
    let selectedPartId = null;
    let cameraTween = null;
    let defaultCamPos = new THREE.Vector3(0.4, 2.2, 7.2);
    let defaultTarget = new THREE.Vector3(0, 0.2, 0);

    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 8.0);
    const activeRoot = new THREE.Group();
    const parts = new Map(); // id -> { obj, meta, basePos, explodeVec, origOpacity, pinEl }
    const shellObjects = []; // soil, jar shells, body outlines
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let onUpdateFn = null;
    let onSelectPartCb = options.onSelectPart || null;
    let onProgressCb = options.onProgress || null;
    let onCustomPointerCb = null;

    function showWebglFallback(msg) {
      containerEl.innerHTML = `
        <div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;background:#0f172a;color:#f8fafc;">
          <i class="fa-solid fa-cube" style="font-size:38px;color:#38bdf8;margin-bottom:10px;"></i>
          <h3 style="margin:0 0 6px;font-size:16px;font-weight:900;">3B Sahne Başlatılamadı</h3>
          <p style="margin:0 0 12px;font-size:12px;color:#cbd5e1;max-width:340px;">${msg}</p>
          <button type="button" onclick="location.reload()" style="padding:8px 16px;border-radius:10px;border:none;background:#0284c7;color:#fff;font-weight:800;cursor:pointer;">Yeniden Dene</button>
        </div>
      `;
    }

    function applyQuality() {
      if (!renderer) return;
      const dpr = window.devicePixelRatio || 1;
      if (quality === 'low') {
        renderer.setPixelRatio(Math.min(dpr, 1.0));
        renderer.shadowMap.enabled = false;
      } else if (quality === 'high') {
        renderer.setPixelRatio(Math.min(dpr, 2.0));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      } else {
        renderer.setPixelRatio(Math.min(dpr, 1.4));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
      }
      if (scene) {
        scene.traverse((o) => {
          if (o.isLight && o.shadow) o.castShadow = quality !== 'low' && o.userData.allowShadow === true;
        });
      }
    }

    function init() {
      if (typeof THREE === 'undefined') {
        showWebglFallback('Three.js 3B motoru yüklenemedi. İnternet bağlantısını kontrol edin.');
        return false;
      }
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: quality !== 'low',
          alpha: true,
          powerPreference: 'high-performance'
        });
      } catch (err) {
        showWebglFallback('Tarayıcınız WebGL 3B grafiklerini desteklemiyor veya devre dışı.');
        return false;
      }

      renderer.localClippingEnabled = true;
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      applyQuality();

      const w = Math.max(containerEl.clientWidth, 300);
      const h = Math.max(containerEl.clientHeight, 240);
      renderer.setSize(w, h);

      containerEl.innerHTML = '';
      containerEl.appendChild(renderer.domElement);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';

      pinLayer = document.createElement('div');
      pinLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:10;';
      containerEl.appendChild(pinLayer);

      scene = new THREE.Scene();
      scene.add(activeRoot);

      camera = new THREE.PerspectiveCamera(40, w / h, 0.08, 120);
      camera.position.copy(defaultCamPos);

      if (THREE.OrbitControls) {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.minDistance = 1.2;
        controls.maxDistance = 26;
        controls.target.copy(defaultTarget);
      }

      // Studio scientific light rig
      const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x94a3b8, 0.92);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xffffff, 1.15);
      key.position.set(6, 10, 8);
      key.userData.allowShadow = true;
      key.castShadow = quality !== 'low';
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 35;
      key.shadow.camera.left = -8;
      key.shadow.camera.right = 8;
      key.shadow.camera.top = 8;
      key.shadow.camera.bottom = -8;
      scene.add(key);

      const fill = new THREE.DirectionalLight(0xbae6fd, 0.48);
      fill.position.set(-7, 4, 4);
      scene.add(fill);

      const rim = new THREE.DirectionalLight(0xfef3c7, 0.4);
      rim.position.set(-2, 6, -9);
      scene.add(rim);

      clock = new THREE.Clock();
      bindEvents();
      animate();
      return true;
    }

    function bindEvents() {
      const dom = renderer.domElement;
      dom.addEventListener('pointerdown', (e) => {
        pointerDownPos.x = e.clientX;
        pointerDownPos.y = e.clientY;
        cameraTween = null;
      });
      dom.addEventListener('pointerup', (e) => {
        const dx = Math.abs(e.clientX - pointerDownPos.x);
        const dy = Math.abs(e.clientY - pointerDownPos.y);
        if (dx > 6 || dy > 6) return;
        const rect = dom.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(activeRoot.children, true);
        if (onCustomPointerCb && onCustomPointerCb(hits, e)) return;
        for (const h of hits) {
          let curr = h.object;
          while (curr && curr !== activeRoot) {
            if (curr.userData && curr.userData.partId && parts.has(curr.userData.partId)) {
              selectPart(curr.userData.partId, true);
              return;
            }
            curr = curr.parent;
          }
        }
      });
    }

    function applyClipping() {
      clipPlane.constant = clippingActive ? clipDepth : 50.0;
      activeRoot.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (o.userData.noClip) return;
          m.clippingPlanes = clippingActive ? [clipPlane] : [];
          m.clipShadows = clippingActive;
          m.side = clippingActive ? THREE.DoubleSide : (m.userDataOrigSide ?? m.side);
          m.needsUpdate = true;
        });
      });
    }

    function applyTransparency() {
      shellObjects.forEach((entry) => {
        const target = entry.baseOpacity * transparencyValue;
        entry.obj.traverse((c) => {
          if (!c.isMesh || !c.material) return;
          c.material.transparent = target < 0.99 || entry.forceTransparent;
          c.material.opacity = target;
          c.material.depthWrite = target > 0.55;
          c.visible = target > 0.03;
        });
      });
    }

    function clearScene() {
      if (pinLayer) pinLayer.innerHTML = '';
      parts.clear();
      shellObjects.length = 0;
      selectedPartId = null;
      onUpdateFn = null;
      onCustomPointerCb = null;
      explodeCurrent = 0;
      explodeTarget = 0;
      cameraTween = null;
      while (activeRoot.children.length > 0) {
        const c = activeRoot.children[0];
        activeRoot.remove(c);
        disposeObject(c);
      }
      if (onSelectPartCb) onSelectPartCb(null);
    }

    function registerPart(id, obj, meta = {}, explodeVec = null) {
      if (!obj || !id) return;
      obj.userData.partId = id;
      obj.traverse((c) => {
        if (c.isMesh) {
          c.userData.partId = id;
          if (c.material) {
            c.material.userDataOrigSide = c.material.side;
            c.userData.origEmissive = c.material.emissive ? c.material.emissive.getHex() : 0x000000;
            c.userData.origOpacity = c.material.opacity ?? 1;
            c.userData.origTransparent = !!c.material.transparent;
          }
        }
      });
      const pinEl = document.createElement('button');
      pinEl.type = 'button';
      pinEl.className = 'yl-pin';
      pinEl.textContent = meta.label || meta.name || id;
      pinEl.style.display = labelsVisible ? 'block' : 'none';
      pinEl.addEventListener('click', (e) => {
        e.stopPropagation();
        selectPart(id, true);
      });
      if (pinLayer) pinLayer.appendChild(pinEl);

      parts.set(id, {
        id,
        obj,
        meta,
        basePos: obj.position.clone(),
        explodeVec: explodeVec ? explodeVec.clone() : new THREE.Vector3(0, 0, 0),
        pinOffset: meta.pinOffset ? meta.pinOffset.clone() : new THREE.Vector3(0, 0.35, 0),
        pinEl
      });
    }

    function registerShell(obj, baseOpacity = 0.85, forceTransparent = true) {
      if (!obj) return;
      shellObjects.push({ obj, baseOpacity, forceTransparent });
      applyTransparency();
    }

    function selectPart(id, focusCam = false) {
      selectedPartId = id;
      parts.forEach((p, pid) => {
        const isSel = pid === id;
        p.pinEl.classList.toggle('selected', isSel);
        p.obj.traverse((c) => {
          if (!c.isMesh || !c.material) return;
          if (c.material.emissive) {
            c.material.emissive.setHex(isSel ? 0x38bdf8 : (c.userData.origEmissive || 0x000000));
            c.material.emissiveIntensity = isSel ? 0.36 : (c.userData.origEmissive ? 0.25 : 0);
          }
          if (id && !isSel && !p.meta.keepOpaque) {
            c.material.transparent = true;
            c.material.opacity = Math.min(c.userData.origOpacity ?? 1, 0.42);
          } else {
            c.material.opacity = c.userData.origOpacity ?? 1;
            c.material.transparent = !!c.userData.origTransparent || (c.material.opacity < 0.99);
          }
        });
      });

      const entry = id ? parts.get(id) : null;
      if (entry && focusCam && camera && controls) {
        const box = new THREE.Box3().setFromObject(entry.obj);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const dist = Math.max(2.2, Math.min(9.5, Math.max(size.x, size.y, size.z) * 3.1));
        const dir = camera.position.clone().sub(controls.target).normalize();
        cameraTween = {
          toTarget: center.clone(),
          toPos: center.clone().add(dir.multiplyScalar(dist)),
          t: 0
        };
      }
      if (onSelectPartCb) onSelectPartCb(entry ? entry.meta : null);
    }

    function setCameraView(pos, target) {
      defaultCamPos.set(pos[0], pos[1], pos[2]);
      defaultTarget.set(target[0], target[1], target[2]);
      cameraTween = {
        toPos: defaultCamPos.clone(),
        toTarget: defaultTarget.clone(),
        t: 0
      };
    }

    function resetCamera() {
      cameraTween = {
        toPos: defaultCamPos.clone(),
        toTarget: defaultTarget.clone(),
        t: 0
      };
      selectPart(null, false);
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
      if (!labelsVisible || !camera || !renderer) return;
      const w = renderer.domElement.clientWidth || 1;
      const h = renderer.domElement.clientHeight || 1;
      const tempV = new THREE.Vector3();
      parts.forEach((p) => {
        if (!p.obj.visible) {
          p.pinEl.style.display = 'none';
          return;
        }
        p.obj.getWorldPosition(tempV);
        tempV.add(p.pinOffset);
        tempV.project(camera);
        const visible = tempV.z > -1 && tempV.z < 1 && tempV.x >= -1.05 && tempV.x <= 1.05 && tempV.y >= -1.05 && tempV.y <= 1.05;
        p.pinEl.style.display = visible ? 'block' : 'none';
        if (visible) {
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
        if (onProgressCb) onProgressCb(progress);
      }

      if (Math.abs(explodeCurrent - explodeTarget) > 0.002) {
        explodeCurrent += (explodeTarget - explodeCurrent) * Math.min(1, dt * 7);
        parts.forEach((p) => {
          if (p.explodeVec.lengthSq() > 0) {
            p.obj.position.copy(p.basePos).addScaledVector(p.explodeVec, explodeCurrent);
          }
        });
      }

      if (cameraTween && camera && controls) {
        cameraTween.t = Math.min(1, cameraTween.t + dt * 3.2);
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
      selectPart,
      setCameraView,
      resetCamera,
      zoomBy,
      setUpdateHandler: (fn) => { onUpdateFn = fn; },
      setPointerHandler: (fn) => { onCustomPointerCb = fn; },
      setDuration: (sec) => { durationSec = Math.max(0.5, sec); },
      setPlaying: (v) => { isPlaying = !!v; },
      isPlaying: () => isPlaying,
      setSpeed: (s) => { speed = Number(s) || 1; },
      getSpeed: () => speed,
      setProgress: (p) => {
        progress = Math.max(0, Math.min(1, Number(p) || 0));
        if (onProgressCb) onProgressCb(progress);
      },
      getProgress: () => progress,
      setExplode: (v) => { explodeTarget = Math.max(0, Math.min(1, Number(v) || 0)); },
      getExplode: () => explodeTarget,
      setLabelsVisible: (v) => {
        labelsVisible = !!v;
        parts.forEach((p) => { p.pinEl.style.display = labelsVisible ? 'block' : 'none'; });
      },
      getLabelsVisible: () => labelsVisible,
      setClipping: (active, depth = 0.0) => {
        clippingActive = !!active;
        clipDepth = Number(depth);
        applyClipping();
      },
      setTransparency: (val) => {
        transparencyValue = Math.max(0, Math.min(1, Number(val)));
        applyTransparency();
      },
      setQuality: (q) => { quality = q; applyQuality(); },
      getRoot: () => activeRoot,
      getCamera: () => camera,
      getScene: () => scene
    };
  }

  // Geometry Builders
  function mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.55,
      metalness: opts.metalness ?? 0.05,
      bumpMap: opts.bump ? getOrganicBump() : null,
      bumpScale: opts.bump ? 0.025 : 0,
      map: opts.map || null,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function createSoilBlock(width = 4.2, height = 1.6, depth = 2.8) {
    const grp = new THREE.Group();
    const soilGeo = new THREE.BoxGeometry(width, height, depth);
    const soilMat = new THREE.MeshStandardMaterial({
      map: getSoilTexture(),
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92
    });
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.position.y = -height / 2;
    soil.receiveShadow = true;
    grp.add(soil);

    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.04, 0.14, depth + 0.04),
      new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85, transparent: true, opacity: 0.95 })
    );
    grass.position.y = 0.05;
    grass.receiveShadow = true;
    grp.add(grass);
    return grp;
  }

  root.YasamViewerCore = {
    registerModule,
    getModules,
    getModule,
    createViewer,
    disposeObject,
    getOrganicBump,
    getSoilTexture,
    getCottonTexture,
    getLeafTexture,
    mat,
    createSoilBlock
  };
})(window);
