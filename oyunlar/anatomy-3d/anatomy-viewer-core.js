/**
 * ROTALI FENCİ – 7. SINIF 3. ÜNİTE ORTAK 3B ANATOMİ İNCELEME MOTORU
 * Three.js r128 + OrbitControls + GLTFLoader + PBR Organ Dokuları + Gerçek Kesit (ClippingPlane)
 * Türkiye Yüzyılı Maarif Modeli – Tıbbi Atlas Kalitesinde Etkileşimli Öğretim Altyapısı
 */
(function (root) {
  'use strict';

  function createOrganicBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const r = 2 + (i % 6);
      const shade = 110 + ((i * 29) % 45);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  function createViewer(containerEl, opts) {
    const options = opts || {};
    let renderer = null;
    let scene = null;
    let camera = null;
    let controls = null;
    let gltfLoader = null;
    let animId = null;
    let isPlaying = true;
    let animSpeed = 1.0;
    let quality = 'medium';
    let labelsVisible = false;
    let isolatedId = null;
    let selectedId = null;
    let explodeTarget = 0;
    let explodeCurrent = 0;
    let clipDepth = 1.0; // 1.0 = kesit kapalı, -1.0..0.9 = kesit açık
    let clippingActive = false;
    let bodyOpacity = 0.24;
    let organOpacity = 1.0;
    let followMesh = null;
    let tickHandler = null;
    let onOrganSelectCb = options.onSelectOrgan || null;
    let onPointerDownMeshCb = options.onPointerDownMesh || null;

    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 5.0);
    const organs = new Map(); // id -> { group, meta, meshes, basePos, explodeVec, visible, pinEl }
    const shellMeshes = [];
    const glbCache = new Map();
    let sharedBumpTex = null;
    let labelLayer = null;

    function showErrorOverlay(msg, retryFn) {
      containerEl.innerHTML = `
        <div class="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-white">
          <div class="w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-400 flex items-center justify-center text-2xl text-rose-300 mb-3">
            <i class="fa-solid fa-triangle-exclamation"></i>
          </div>
          <h3 class="text-base font-extrabold mb-1">3B Anatomi Modeli Yüklenemedi</h3>
          <p class="text-xs text-slate-300 max-w-md mb-4">${msg}</p>
          <button type="button" id="av-retry-btn" class="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs cursor-pointer">
            <i class="fa-solid fa-rotate-right"></i> Yeniden Yükle
          </button>
        </div>
      `;
      const btn = containerEl.querySelector('#av-retry-btn');
      if (btn && retryFn) btn.onclick = retryFn;
    }

    function init() {
      if (typeof THREE === 'undefined') {
        showErrorOverlay('Three.js 3B motoru yüklenemedi. İnternet bağlantınızı kontrol edip yeniden deneyin.', () => location.reload());
        return false;
      }
      try {
        renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', alpha: false, powerPreference: 'high-performance' });
      } catch (e) {
        showErrorOverlay('Tarayıcınız WebGL 3B grafiklerini başlatamadı.', () => location.reload());
        return false;
      }
      renderer.localClippingEnabled = true;
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setClearColor('#e6f2fa', 1);
      applyQuality();

      const w = containerEl.clientWidth || 800;
      const h = containerEl.clientHeight || 540;
      renderer.setSize(w, h);
      containerEl.innerHTML = '';
      containerEl.style.position = 'relative';
      containerEl.appendChild(renderer.domElement);

      labelLayer = document.createElement('div');
      labelLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5;';
      containerEl.appendChild(labelLayer);

      scene = new THREE.Scene();
      scene.fog = new THREE.Fog('#e6f2fa', 16, 42);

      camera = new THREE.PerspectiveCamera(40, w / h, 0.05, 60);
      camera.position.set(0.35, 0.35, 6.2);

      if (THREE.OrbitControls) {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.minDistance = 1.1;
        controls.maxDistance = 14.0;
        controls.target.set(0, 0, 0);
      }

      if (THREE.GLTFLoader) {
        gltfLoader = new THREE.GLTFLoader();
      }
      sharedBumpTex = createOrganicBumpTexture();
      setupLights();
      bindInteractions();
      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => resize());
        ro.observe(containerEl);
        containerEl.__rfResizeObs = ro;
      }
      window.addEventListener('resize', resize);
      window.addEventListener('orientationchange', resize);
      return true;
    }

    function applyQuality() {
      if (!renderer) return;
      const dpr = window.devicePixelRatio || 1;
      if (quality === 'low') {
        renderer.setPixelRatio(Math.min(dpr, 1));
        renderer.shadowMap.enabled = false;
      } else if (quality === 'high') {
        renderer.setPixelRatio(Math.min(dpr, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      } else {
        renderer.setPixelRatio(Math.min(dpr, 1.5));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
      }
    }

    function setupLights() {
      const hemi = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 0.92);
      scene.add(hemi);

      const key = new THREE.DirectionalLight('#fffbf0', 1.25);
      key.position.set(3.8, 5.5, 5.2);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 22;
      key.shadow.camera.left = -4; key.shadow.camera.right = 4;
      key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
      scene.add(key);

      const rim = new THREE.DirectionalLight('#38bdf8', 0.55);
      rim.position.set(-4.5, 2.2, -3.8);
      scene.add(rim);

      const fill = new THREE.DirectionalLight('#fef2f2', 0.45);
      fill.position.set(-2.5, -2.0, 4.0);
      scene.add(fill);

      // Klinik stüdyo taban diski
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(4.2, 48),
        new THREE.MeshStandardMaterial({ color: '#d8ebf8', roughness: 0.85, metalness: 0.05 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -2.85;
      floor.receiveShadow = true;
      scene.add(floor);
    }

    function bindInteractions() {
      const dom = renderer.domElement;
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downPos = null;

      dom.addEventListener('pointerdown', (e) => {
        downPos = { x: e.clientX, y: e.clientY };
      });
      function isEffectivelyVisible(obj) {
        let p = obj;
        while (p) {
          if (!p.visible) return false;
          p = p.parent;
        }
        return true;
      }

      dom.addEventListener('pointerup', (e) => {
        if (!downPos) return;
        const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
        downPos = null;
        if (dist > 6) return; // Sürüklemeyi tıklama sayma
        const rect = dom.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        if (onPointerDownMeshCb) {
          const specialHits = raycaster.intersectObjects(scene.children, true);
          for (let i = 0; i < specialHits.length; i++) {
            const obj = specialHits[i].object;
            if (!isEffectivelyVisible(obj) || shellMeshes.includes(obj)) continue;
            if (onPointerDownMeshCb(obj)) return;
            break;
          }
        }

        const candidates = [];
        organs.forEach((entry) => {
          if (isEffectivelyVisible(entry.group)) {
            entry.meshes.forEach((m) => candidates.push(m));
          }
        });
        const hits = raycaster.intersectObjects(candidates, false);
        if (hits.length > 0) {
          const hitMesh = hits[0].object;
          const oid = hitMesh.userData.organId;
          if (oid) {
            selectOrgan(oid);
          }
        }
      });

      // Klavye desteği (360° inceleme, yakınlaştırma, sıfırlama)
      dom.tabIndex = 0;
      dom.addEventListener('keydown', (e) => {
        if (e.key === '+' || e.key === '=') zoomStep(-0.4);
        else if (e.key === '-' || e.key === '_') zoomStep(0.4);
        else if (e.key === 'r' || e.key === 'R') setCameraPreset('front');
      });
    }

    function zoomStep(delta) {
      if (!camera || !controls) return;
      const dir = camera.position.clone().sub(controls.target).normalize();
      const nextDist = Math.max(1.2, Math.min(13.0, camera.position.distanceTo(controls.target) + delta));
      camera.position.copy(controls.target).add(dir.multiplyScalar(nextDist));
      controls.update();
    }

    function setCameraPreset(preset) {
      if (!camera || !controls) return;
      followMesh = null;
      if (preset === 'front') {
        camera.position.set(0.15, 0.25, 6.0);
        controls.target.set(0, 0, 0);
      } else if (preset === 'back') {
        camera.position.set(0, 0.25, -6.0);
        controls.target.set(0, 0, 0);
      } else if (preset === 'left') {
        camera.position.set(-5.8, 0.25, 0.2);
        controls.target.set(0, 0, 0);
      } else if (preset === 'right') {
        camera.position.set(5.8, 0.25, 0.2);
        controls.target.set(0, 0, 0);
      } else if (preset === 'top') {
        camera.position.set(0, 6.2, 0.35);
        controls.target.set(0, 0, 0);
      } else if (preset === 'close') {
        const cur = controls.target.clone();
        camera.position.copy(cur).add(new THREE.Vector3(0.25, 0.15, 2.7));
      }
      controls.update();
    }

    function focusOnOrgan(id) {
      const entry = organs.get(id);
      if (!entry || !camera || !controls) return;
      const box = new THREE.Box3().setFromObject(entry.group);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3()).length();
      controls.target.copy(center);
      const dist = Math.max(1.6, Math.min(5.2, size * 1.9));
      camera.position.copy(center).add(new THREE.Vector3(0.35, 0.22, dist));
      controls.update();
    }

    /**
     * Ham GLB dosyasını indirir, merkeze hizalar, hedef yüksekliğe ölçekler ve PBR dokularla zenginleştirir.
     */
    function loadGLB(url, config) {
      const cfg = config || {};
      return new Promise((resolve, reject) => {
        if (!gltfLoader) return reject(new Error('GLTFLoader bulunamadı'));
        const finish = (gltf) => {
          const clone = gltf.scene.clone(true);
          const box = new THREE.Box3().setFromObject(clone);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const targetSize = cfg.targetSize || 1.6;
          const sc = targetSize / maxDim;

          const wrapper = new THREE.Group();
          clone.position.sub(center);
          wrapper.add(clone);
          wrapper.scale.setScalar(sc);

          clone.traverse((child) => {
            if (child.isMesh) {
              child.castShadow = !cfg.isShell;
              child.receiveShadow = !cfg.isShell;
              const origColor = child.material && child.material.color ? child.material.color.clone() : new THREE.Color(cfg.color || '#d97757');
              const baseColor = (cfg.tintColor || cfg.color) ? new THREE.Color(cfg.tintColor || cfg.color) : origColor;
              child.material = new THREE.MeshStandardMaterial({
                color: baseColor,
                bumpMap: cfg.isShell ? null : sharedBumpTex,
                bumpScale: cfg.isShell ? 0 : 0.014,
                roughness: cfg.isShell ? 0.15 : (cfg.roughness ?? 0.42),
                metalness: cfg.metalness ?? 0.05,
                transparent: Boolean(cfg.isShell),
                opacity: cfg.isShell ? bodyOpacity : 1.0,
                depthWrite: !cfg.isShell,
                side: THREE.DoubleSide,
                clippingPlanes: cfg.allowClip !== false ? [clipPlane] : [],
                clipShadows: true
              });
            }
          });
          resolve(wrapper);
        };

        if (glbCache.has(url)) {
          return finish(glbCache.get(url));
        }
        gltfLoader.load(
          url,
          (gltf) => { glbCache.set(url, gltf); finish(gltf); },
          undefined,
          (err) => reject(err || new Error('GLB yüklenemedi: ' + url))
        );
      });
    }

    function registerOrgan(id, group, meta) {
      const m = meta || {};
      const meshes = [];
      group.traverse((ch) => {
        if (ch.isMesh) {
          ch.userData.organId = id;
          if (ch.material && !m.noClip) {
            ch.material.clippingPlanes = [clipPlane];
            ch.material.clipShadows = true;
          }
          meshes.push(ch);
        }
      });

      const pin = document.createElement('div');
      pin.className = 'av-pin';
      pin.style.cssText = 'position:absolute;transform:translate(-50%,-50%);background:rgba(15,41,74,0.9);color:#fff;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800;border:1.5px solid #38bdf8;white-space:nowrap;display:none;box-shadow:0 2px 6px rgba(0,0,0,0.22);';
      pin.textContent = m.title || id;
      if (labelLayer) labelLayer.appendChild(pin);

      organs.set(id, {
        id,
        group,
        meta: m,
        meshes,
        basePos: group.position.clone(),
        explodeVec: Array.isArray(m.explodeVec) ? new THREE.Vector3(m.explodeVec[0] || 0, m.explodeVec[1] || 0, m.explodeVec[2] || 0) : (m.explodeVec && typeof m.explodeVec.clone === 'function' ? m.explodeVec.clone() : new THREE.Vector3(0, 0, 0)),
        visible: true,
        pinEl: pin
      });
    }

    function registerShellMesh(meshOrGroup) {
      meshOrGroup.traverse((ch) => {
        if (ch.isMesh) {
          shellMeshes.push(ch);
          if (ch.material) {
            ch.material.transparent = true;
            ch.material.opacity = bodyOpacity;
            ch.material.depthWrite = false;
          }
        }
      });
    }

    function selectOrgan(id) {
      selectedId = id;
      organs.forEach((entry, oid) => {
        const active = oid === id;
        entry.meshes.forEach((m) => {
          if (m.material && m.material.emissive) {
            m.material.emissive.set(active ? '#f59e0b' : '#000000');
            m.material.emissiveIntensity = active ? 0.35 : 0;
          }
        });
      });
      if (onOrganSelectCb) {
        const found = organs.get(id);
        onOrganSelectCb(id, found ? found.meta : null);
      }
    }

    function setOrganVisible(id, vis) {
      const entry = organs.get(id);
      if (!entry) return;
      entry.visible = vis;
      updateVisibilityState();
    }

    function isolateOrgan(id) {
      isolatedId = id || null;
      updateVisibilityState();
      if (isolatedId) focusOnOrgan(isolatedId);
    }

    function updateVisibilityState() {
      organs.forEach((entry, oid) => {
        entry.group.visible = isolatedId ? (oid === isolatedId) : entry.visible;
      });
    }

    function setBodyTransparency(alpha) {
      bodyOpacity = Math.max(0.05, Math.min(0.85, alpha));
      shellMeshes.forEach((m) => {
        if (m.material) {
          m.material.opacity = bodyOpacity;
          m.visible = bodyOpacity > 0.06;
        }
      });
    }

    function setOrganOpacity(alpha) {
      organOpacity = Math.max(0.15, Math.min(1.0, alpha));
      organs.forEach((entry) => {
        entry.meshes.forEach((m) => {
          if (m.material) {
            m.material.transparent = organOpacity < 0.99;
            m.material.opacity = organOpacity;
          }
        });
      });
    }

    function setExplode(val) {
      explodeTarget = Math.max(0, Math.min(1, val));
    }

    function setCrossSection(enabled, normalizedPos) {
      clippingActive = Boolean(enabled);
      if (!clippingActive) {
        clipPlane.constant = 8.0;
      } else {
        const p = Number.isFinite(normalizedPos) ? normalizedPos : 0.05;
        clipPlane.constant = p * 1.4;
      }
    }

    function setLabelsVisible(vis) {
      labelsVisible = Boolean(vis);
      if (!labelsVisible) {
        organs.forEach((entry) => { if (entry.pinEl) entry.pinEl.style.display = 'none'; });
      }
    }

    function updateProjectedLabels() {
      if (!labelsVisible || !camera || !containerEl) return;
      const w = containerEl.clientWidth || 800;
      const h = containerEl.clientHeight || 540;
      const v = new THREE.Vector3();
      organs.forEach((entry) => {
        if (!entry.pinEl || !entry.group.visible) {
          if (entry.pinEl) entry.pinEl.style.display = 'none';
          return;
        }
        const box = new THREE.Box3().setFromObject(entry.group);
        box.getCenter(v);
        v.project(camera);
        if (v.z > 1) {
          entry.pinEl.style.display = 'none';
          return;
        }
        const sx = (v.x * 0.5 + 0.5) * w;
        const sy = (-v.y * 0.5 + 0.5) * h;
        entry.pinEl.style.left = sx.toFixed(0) + 'px';
        entry.pinEl.style.top = sy.toFixed(0) + 'px';
        entry.pinEl.style.display = 'block';
      });
    }

    /**
     * Anatomik yarı saydam dış gövde silueti + baş/boyun rehberi oluşturur.
     */
    function createHumanTorsoFrame() {
      const g = new THREE.Group();
      const shellMat = new THREE.MeshPhysicalMaterial({
        color: '#bae6fd',
        roughness: 0.25,
        metalness: 0.05,
        transparent: true,
        opacity: bodyOpacity,
        depthWrite: false,
        side: THREE.DoubleSide
      });

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), shellMat);
      head.scale.set(0.88, 1.08, 0.94);
      head.position.set(0, 1.98, 0.02);
      g.add(head);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.42, 20), shellMat);
      neck.position.set(0, 1.46, 0);
      g.add(neck);

      const pts = [
        new THREE.Vector2(0.01, -1.65),
        new THREE.Vector2(0.76, -1.58),
        new THREE.Vector2(0.72, -0.65),
        new THREE.Vector2(0.68, -0.05),
        new THREE.Vector2(0.84, 0.65),
        new THREE.Vector2(0.92, 1.18),
        new THREE.Vector2(0.24, 1.32),
        new THREE.Vector2(0.01, 1.32)
      ];
      const torso = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), shellMat);
      torso.scale.set(1.06, 1.0, 0.62);
      g.add(torso);

      registerShellMesh(g);
      return g;
    }

    function clearDynamicRoot(group) {
      while (group.children.length > 0) {
        const ch = group.children[0];
        group.remove(ch);
      }
      organs.forEach((entry) => {
        if (entry.pinEl && entry.pinEl.parentNode) entry.pinEl.parentNode.removeChild(entry.pinEl);
      });
      organs.clear();
      shellMeshes.length = 0;
    }

    function startLoop(fn) {
      tickHandler = fn;
      if (animId) cancelAnimationFrame(animId);
      let last = performance.now();
      function frame(now) {
        const rawDt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        const dt = isPlaying ? rawDt * animSpeed : 0;

        // Organları ayır/birleştir yumuşak geçiş
        if (Math.abs(explodeCurrent - explodeTarget) > 0.001) {
          explodeCurrent += (explodeTarget - explodeCurrent) * Math.min(1, rawDt * 7);
          organs.forEach((entry) => {
            entry.group.position.copy(entry.basePos).addScaledVector(entry.explodeVec, explodeCurrent);
          });
        }

        if (tickHandler) tickHandler(dt, rawDt);
        if (followMesh && controls) {
          const wp = new THREE.Vector3();
          followMesh.getWorldPosition(wp);
          controls.target.lerp(wp, 0.14);
        }
        if (controls) controls.update();
        if (renderer && scene && camera) {
          renderer.render(scene, camera);
          updateProjectedLabels();
        }
        animId = requestAnimationFrame(frame);
      }
      animId = requestAnimationFrame(frame);
    }

    function resize() {
      if (!renderer || !camera || !containerEl) return;
      const w = containerEl.clientWidth || 800;
      const h = containerEl.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    function dispose() {
      if (animId) cancelAnimationFrame(animId);
      if (sharedBumpTex) sharedBumpTex.dispose();
      if (scene) {
        scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
            ms.forEach((m) => m.dispose());
          }
        });
      }
      if (controls) controls.dispose();
      if (renderer) renderer.dispose();
    }

    return {
      init,
      getScene: () => scene,
      getCamera: () => camera,
      getControls: () => controls,
      loadGLB,
      registerOrgan,
      registerShellMesh,
      selectOrgan,
      setOrganVisible,
      isolateOrgan,
      setBodyTransparency,
      setOrganOpacity,
      setExplode,
      setCrossSection,
      setLabelsVisible,
      setCameraPreset,
      focusOnOrgan,
      zoomStep,
      setPlaying: (p) => { isPlaying = Boolean(p); },
      isPlaying: () => isPlaying,
      setSpeed: (s) => { animSpeed = Number(s) || 1.0; },
      setQuality: (q) => { quality = q; applyQuality(); },
      setFollowTarget: (mesh) => { followMesh = mesh || null; },
      createHumanTorsoFrame,
      clearDynamicRoot,
      showErrorOverlay,
      startLoop,
      resize,
      dispose,
      sharedBumpTex: () => sharedBumpTex
    };
  }

  root.AnatomyViewerCore = { createViewer };
}(typeof self !== 'undefined' ? self : this));
