// ============================================================================
// EREN VE AYBÜKE İLE MİRASIN İZİNDE — 3B DİJİTAL GEZİ VE KEŞİF MOTORU
// Three.js PBR • Üçüncü Şahıs Karakter Kontrolü • Etkileşim Noktaları •
// Gezi Rotası • Mini Harita • Çarpışma • Otomatik Kayıt • Kalite Ayarı
// ============================================================================

window.MirasWorldEngine = {
  container: null,
  hotspotLayer: null,
  scene: null,
  camera: null,
  renderer: null,
  clock: null,
  gltfLoader: null,
  envGroup: null,
  stopsGroup: null,
  routeGroup: null,
  characterGroup: null,
  characterMixer: null,
  characterActions: {},
  activeAction: null,
  loadedStopMeshes: [],
  colliders: [],
  parkLayout: null,
  parkStops: null,
  hotspotDomItems: [],
  config: null,
  progress: null,
  nearbyStop: null,
  inspectingStop: null,
  keys: {},
  joyVec: { x: 0, y: 0 },
  touchRun: false,
  camYaw: 0,
  camPitch: 0.22,
  camDist: 4.3,
  isDraggingCam: false,
  lastPointer: { x: 0, y: 0 },
  inspectYaw: 0,
  inspectPitch: 0.28,
  inspectDist: 10.5,
  hintLevel: 0,
  guideAudio: null,
  isInitialized: false,
  saveTimer: 0,
  animId: null,
  walkPhase: 0,
  charModelRef: null,
  activeObjectUrls: [],
  _activeEnvObjectUrls: [],
  _activeCharObjectUrl: null,
  _zoneBuildSeq: 0,
  _charReady: false,
  _priorityStopReady: false,
  _forceReady: false,
  _readyTimeoutId: null,
  _bannerNormT: -1,
  _minimapTimer: 99,
  _hudTimer: 99,
  _offscreenTimer: 99,
  _lastMmState: "",

  // --------------------------------------------------------------------------
  // Başlatma
  // --------------------------------------------------------------------------
  init() {
    if (this.isInitialized) return;
    this.container = document.getElementById("mwCanvasHost");
    this.hotspotLayer = document.getElementById("mwHotspotLayer");
    if (!this.container || !window.THREE) return;

    this.config = window.MirasWorldData.loadConfig();
    this.progress = window.MirasWorldData.loadProgress();
    this.clock = new THREE.Clock();
    this.gltfLoader = THREE.GLTFLoader ? new THREE.GLTFLoader() : null;

    this.setupScene();
    const savedQual = window.MirasDeviceAdapter?.prefs?.qualityMode;
    this.applyQuality((savedQual && savedQual !== "auto") ? savedQual : (this.progress.quality || "auto"));
    if (window.MirasPlaqueSystem?.init) window.MirasPlaqueSystem.init(this);
    this.buildZoneWorld(this.progress.zone || "divrigi", true);
    this.bindInput();
    this.bindUI();
    this.populateZoneSelect();
    this.updateEntryUI();
    this.updateHUD();

    // Önceden oyuna girilmişse sayfa yenilemesinde doğrudan kaldığı yerden devam et!
    const entry = document.getElementById("mwEntryOverlay");
    if (this.progress.inWorld) {
      if (entry) entry.style.display = "none";
      this.loadCharacter(this.progress.character || "eren");
    } else if (entry) {
      entry.style.display = "flex";
    }

    this.isInitialized = true;
    this.animate();
  },

  setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bc4e8);
    this.scene.fog = new THREE.FogExp2(0xd0e2f0, 0.0022); // Hafif uzak dağ atmosferik perspektifi!

    const w = this.container.clientWidth || 960;
    const h = this.container.clientHeight || 600;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.2, 420);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78; // Zengin taş/ahşap/yeşil kontrastı — beyaz yıkama yok!
    if ("outputColorSpace" in this.renderer && THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if ("outputEncoding" in this.renderer && THREE.sRGBEncoding) {
      this.renderer.outputEncoding = THREE.sRGBEncoding;
    }
    this.container.appendChild(this.renderer.domElement);

    if (THREE.PMREMGenerator && THREE.RoomEnvironment) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.08).texture;
        pmrem.dispose();
      } catch (_) {}
    }

    // Açık ilkbahar günü: doğal altın güneş + mavi gökyüzü dolgu + toprak yansıması
    const hemi = new THREE.HemisphereLight(0x88bef7, 0x614f35, 0.44);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffebc2, 1.62);
    sun.position.set(38, 42, 34);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 165;
    const sc = 52;
    sun.shadow.camera.left = -sc;
    sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc;
    sun.shadow.camera.bottom = -sc;
    sun.shadow.bias = -0.00045;
    this.scene.add(sun);
    this.sunLight = sun;

    const rim = new THREE.DirectionalLight(0x6196cc, 0.22);
    rim.position.set(-34, 18, -28);
    this.scene.add(rim);

    // Fotogerçekçi Rayleigh + Mie gökyüzü ve yavaş hareket eden FBM bulutlar (güneşle eş yönlü!)
    if (window.MirasEnvTex?.createRealisticSkyDome) {
      this.scene.add(window.MirasEnvTex.createRealisticSkyDome(sun.position));
    } else if (window.MirasPBR?.createSkyDome) {
      this.scene.add(window.MirasPBR.createSkyDome());
    }

    this.envGroup = new THREE.Group();
    this.stopsGroup = new THREE.Group();
    this.routeGroup = new THREE.Group();
    this.characterGroup = new THREE.Group();
    this.scene.add(this.envGroup, this.routeGroup, this.stopsGroup, this.characterGroup);

    window.addEventListener("resize", () => this.onResize());
    window.addEventListener("orientationchange", () => {
      setTimeout(() => this.onResize(), 120);
      setTimeout(() => this.onResize(), 380);
    });
    if (window.ResizeObserver && this.container) {
      this._resizeObserver = new ResizeObserver(() => this.onResize());
      this._resizeObserver.observe(this.container);
    }
    const syncFs = () => this.syncFullscreenUI();
    document.addEventListener("fullscreenchange", syncFs);
    document.addEventListener("webkitfullscreenchange", syncFs);
    this.initResponsiveCollapse();
  },

  initResponsiveCollapse() {
    if (window.innerWidth < 768) {
      const mm = document.getElementById("mwMinimapBox");
      const qb = document.getElementById("mwQuestBar");
      const tb = document.getElementById("mwBtnToggleMap");
      const tq = document.getElementById("mwBtnToggleQuest");
      if (mm) mm.classList.add("collapsed");
      if (qb) qb.classList.add("collapsed");
      if (tb) tb.textContent = "Aç";
      if (tq) tq.textContent = "Aç";
    }
  },

  syncFullscreenUI() {
    const shell = document.getElementById("mwShell");
    const nativeFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const active = nativeFs || !!shell?.classList.contains("is-pseudo-fullscreen");
    const btn = document.getElementById("mwBtnFullscreen");
    const lbl = document.getElementById("mwFsLabel");
    if (btn) {
      const icon = btn.querySelector("i");
      if (icon) icon.className = active ? "fa-solid fa-compress" : "fa-solid fa-expand";
      btn.title = active ? "Tam Ekrandan Çık (ESC)" : "Tam Ekran";
      btn.setAttribute("aria-label", active ? "Tam Ekrandan Çık" : "Tam Ekran");
    }
    if (lbl) lbl.textContent = active ? "Çık" : "Tam Ekran";
    if (!nativeFs && shell && this._hadNativeFs) {
      shell.classList.remove("is-pseudo-fullscreen");
    }
    this._hadNativeFs = nativeFs;
    setTimeout(() => this.onResize(), 100);
  },

  toggleFullscreen() {
    const shell = document.getElementById("mwShell");
    if (!shell) return;
    const nativeFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const isPseudo = shell.classList.contains("is-pseudo-fullscreen");
    if (nativeFs || isPseudo) {
      shell.classList.remove("is-pseudo-fullscreen");
      if (nativeFs) {
        const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
        if (exitFn) Promise.resolve(exitFn.call(document)).catch(() => {});
      }
    } else {
      shell.classList.add("is-pseudo-fullscreen");
      const reqFn = shell.requestFullscreen || shell.webkitRequestFullscreen;
      if (reqFn) {
        Promise.resolve(reqFn.call(shell)).catch(() => {});
      }
    }
    this.syncFullscreenUI();
  },

  applyQuality(mode) {
    const safeMode = mode || "auto";
    this.progress.quality = safeMode;
    if (window.MirasPerf?.applyTier) {
      window.MirasPerf.activeMode = safeMode;
      const level = safeMode === "auto"
        ? window.MirasPerf.detectInitialTier(this.renderer)
        : (window.MirasPerf.TIER_SETTINGS[safeMode] ? safeMode : "medium");
      window.MirasPerf.applyTier(this, level);
      this.saveProgress();
      return;
    }
    let level = safeMode;
    if (safeMode === "auto") {
      const mobile = window.innerWidth < 768 || navigator.maxTouchPoints > 1;
      level = mobile ? "low" : "high";
    }
    this._resolvedQuality = level;
    if (level === "verylow" || level === "low") {
      this.renderer.setPixelRatio(level === "verylow" ? 0.6 : 0.8);
      this.renderer.shadowMap.enabled = false;
      this.scene.fog.density = level === "verylow" ? 0.0034 : 0.0029;
    } else if (level === "medium") {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) this.sunLight.shadow.mapSize.set(1024, 1024);
      this.scene.fog.density = 0.0024;
    } else if (level === "ultra") {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) this.sunLight.shadow.mapSize.set(2048, 2048);
      this.scene.fog.density = 0.0018;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) this.sunLight.shadow.mapSize.set(2048, 2048);
      this.scene.fog.density = 0.0022;
    }
    this.saveProgress();
  },

  // --------------------------------------------------------------------------
  // Bölgeye Özel 360° Tarihî Keşif Dünyası (Divriği, Merkez, Köprüler, Han, Konaklar, Kaleler)
  // --------------------------------------------------------------------------
  _resolveParkRawStops(zoneId) {
    // 1. Aktif özel gezi rotası varsa (2..39 eser) onu temel al
    const jState = window.MirasJourney?.state;
    const cfgStops = this.config?.stops || [];
    const mons = window.SIVAS_MONUMENTS || [];
    if (jState?.routeStarted && Array.isArray(jState.routeStopIds) && jState.routeStopIds.length > 0) {
      const seen = new Set();
      const out = [];
      jState.routeStopIds.forEach((id, idx) => {
        if (seen.has(id)) return;
        seen.add(id);
        let st = cfgStops.find((s) => s.id === id && s.published !== false);
        if (!st) {
          const m = mons.find((x) => x.id === id);
          if (m && window.MirasWorldData?._makeStopObj) {
            st = window.MirasWorldData._makeStopObj(m, { x: 0, z: 0, rotY: 0, scale: 1.0, order: idx + 1, zone: zoneId });
          }
        }
        if (st) out.push(Object.assign({}, st, { order: idx + 1 }));
      });
      if (out.length > 0) return out;
    }
    // 2. Yoksa seçili bölgenin eserleri
    return cfgStops
      .filter((s) => (s.zone || "merkez") === zoneId && s.published !== false)
      .sort((a, b) => (a.order || 99) - (b.order || 99));
  },

  async buildZoneWorld(zoneId, preserveSavedPos = false) {
    const prevZone = this.progress.zone;
    this.progress.zone = zoneId;
    const seq = ++this._zoneBuildSeq;
    this._priorityStopReady = false;
    this._minimapTimer = 99;
    this._lastMmState = "";

    // Eski bölge IndexedDB blob URL'lerini serbest bırak (karakter URL'sine dokunulmaz!)
    if (this._activeEnvObjectUrls?.length) {
      this._activeEnvObjectUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (_) {} });
      this._activeEnvObjectUrls = [];
    }
    this.clearGroup(this.envGroup);
    this.clearGroup(this.stopsGroup);
    this.clearGroup(this.routeGroup);
    this.loadedStopMeshes = [];
    this.colliders = [];
    this.parkLayout = null;
    this.parkStops = null;
    this.clearHotspots();
    if (window.MirasPlaqueSystem?.reset) window.MirasPlaqueSystem.reset();

    let zoneStops = [];
    let zSpawn = { x: 0, z: 2.0, rotY: Math.PI, camYaw: 0 };

    if (window.MirasParkLayout?.planPark && window.MirasParkLayout?.buildParkScene) {
      const rawStops = this._resolveParkRawStops(zoneId);
      const layout = window.MirasParkLayout.planPark(rawStops, { zoneId, seed: zoneId.length * 73 + rawStops.length * 19 });
      this.parkLayout = layout;
      this.parkStops = layout.stops.map((g, idx) => Object.assign({}, g.stop, {
        order: idx + 1,
        parkPlaquePos: g.plaquePos,
        parkEntryPoint: g.entryPoint,
        parkTheme: g.theme,
        parkTargetSize: g.profile.targetSize,
        parkFootprint: { w: g.profile.footW, d: g.profile.footD }
      }));
      zoneStops = this.parkStops;
      zSpawn = layout.spawn;
      // Büyük parklar için kamera görüş mesafesini otomatik genişlet
      const maxSpan = Math.max(layout.bounds.w, layout.bounds.d);
      if (this.camera) {
        this.camera.far = Math.max(460, maxSpan * 1.35 + 220);
        this.camera.updateProjectionMatrix();
      }
      if (this.scene?.fog) {
        this.scene.fog.density = maxSpan > 350 ? 0.0011 : 0.0016;
      }
      if (this.sunLight?.shadow?.camera) {
        const sc = Math.min(110, Math.max(58, maxSpan * 0.28));
        this.sunLight.shadow.camera.left = -sc;
        this.sunLight.shadow.camera.right = sc;
        this.sunLight.shadow.camera.top = sc;
        this.sunLight.shadow.camera.bottom = -sc;
        this.sunLight.shadow.camera.far = Math.max(220, sc * 3.2);
        this.sunLight.shadow.camera.updateProjectionMatrix();
      }
      window.MirasParkLayout.buildParkScene(this, layout);
    } else if (window.MirasZones3D?.buildZone) {
      window.MirasZones3D.buildZone(this, zoneId);
      zoneStops = this.getZoneStops(zoneId);
      zSpawn = window.MirasZones3D?.getSpawn ? window.MirasZones3D.getSpawn(zoneId) : zSpawn;
      this.buildRoutePaths(zoneStops);
    } else {
      this.buildHistoricStreet();
      zoneStops = this.getZoneStops(zoneId);
      this.buildRoutePaths(zoneStops);
    }

    // İsteğe bağlı özel yüklenmiş çevre .glb modeli (Yönetim Panelinden)
    const customEnvBlob = await window.MirasAssetDB.getBlob("env_glb");
    if (seq !== this._zoneBuildSeq) return;
    if (customEnvBlob && this.gltfLoader) {
      const url = URL.createObjectURL(customEnvBlob);
      this._activeEnvObjectUrls.push(url);
      this.gltfLoader.load(url, (gltf) => {
        if (seq !== this._zoneBuildSeq) return;
        gltf.scene.traverse((c) => {
          if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; }
        });
        this.envGroup.add(gltf.scene);
      });
    }

    // Durakları yükle (büyük rotalarda performans için ilk durak öncelikli!)
    if (!zoneStops.length) this._priorityStopReady = true;
    zoneStops.forEach((stop, idx) => this.buildStopNode(stop, seq, idx === 0));

    // Park/bölge başlangıç noktası (ilk esere ~18-24 m, yüzü doğrudan esere dönük!)
    const bnd = this.parkLayout?.bounds || { minX: -44, maxX: 44, minZ: -44, maxZ: 44 };
    const canRestore = preserveSavedPos && prevZone === zoneId && this.progress.inWorld && this.progress.pos &&
      typeof this.progress.pos.x === "number" && typeof this.progress.pos.z === "number" &&
      this.progress.pos.x >= bnd.minX + 4 && this.progress.pos.x <= bnd.maxX - 4 &&
      this.progress.pos.z >= bnd.minZ + 4 && this.progress.pos.z <= bnd.maxZ - 4 &&
      !this._collidesAt(this.progress.pos.x, this.progress.pos.z, 0.45);
    const spawnX = canRestore ? THREE.MathUtils.clamp(this.progress.pos.x, bnd.minX + 4, bnd.maxX - 4) : zSpawn.x;
    const spawnZ = canRestore ? THREE.MathUtils.clamp(this.progress.pos.z, bnd.minZ + 4, bnd.maxZ - 4) : zSpawn.z;
    const spawnY = this.parkLayout ? 0.14 : (window.MirasEnvTex?.getHeight ? window.MirasEnvTex.getHeight(spawnX, spawnZ, zoneId) : 0);
    const spawnRot = (canRestore && typeof this.progress.rotY === "number") ? this.progress.rotY : zSpawn.rotY;
    this.characterGroup.position.set(spawnX, spawnY, spawnZ);
    this.characterGroup.rotation.y = spawnRot;
    this.camYaw = (canRestore && typeof this.progress.camYaw === "number") ? this.progress.camYaw : (zSpawn.camYaw || 0);
    this.camPitch = (canRestore && typeof this.progress.camPitch === "number") ? THREE.MathUtils.clamp(this.progress.camPitch, 0.14, 0.65) : 0.22;
    this.camDist = (canRestore && typeof this.progress.camDist === "number") ? THREE.MathUtils.clamp(this.progress.camDist, 1.5, 12.0) : 4.3;
    this._currentCamDist = this.camDist;
    this.progress.pos = { x: spawnX, z: spawnZ };
    this.updateHUD();
    this.saveProgress();
  },

  buildHistoricStreet() {
    const cobble = window.MirasPBR?.getCobblePath(3, 14);
    const plazaTex = window.MirasPBR?.getStonePlaza(6, 6);
    const facadeTex = window.MirasPBR?.getTraditionalFacade();
    const wallTex = window.MirasPBR?.getStoneWall(6, 1);

    const streetMat = new THREE.MeshStandardMaterial({
      map: cobble?.map || null, bumpMap: cobble?.bumpMap || null, bumpScale: 0.1,
      color: cobble ? 0xd2c4ad : 0x9c8b74, roughness: 0.9, envMapIntensity: 0.22
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: plazaTex?.map || null, bumpMap: plazaTex?.bumpMap || null, bumpScale: 0.06,
      color: plazaTex ? 0xcabaa1 : 0xb8a68c, roughness: 0.88, envMapIntensity: 0.22
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex?.map || null, bumpMap: wallTex?.bumpMap || null, bumpScale: 0.08,
      color: wallTex ? 0xcbb79b : 0x8b775f, roughness: 0.92, envMapIntensity: 0.2
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x7d3a20, roughness: 0.88, envMapIntensity: 0.2 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.85, envMapIntensity: 0.2 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x151e2c, metalness: 0.72, roughness: 0.42 });
    const facadeMat = new THREE.MeshStandardMaterial({ map: facadeTex?.map || null, color: 0xe6d6be, roughness: 0.88, envMapIntensity: 0.22 });

    // Ana taş döşeli tarihî sokak (z: -12 → +30)
    const road = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 44), streetMat);
    road.position.set(0, 0.02, 9);
    road.receiveShadow = true;
    this.envGroup.add(road);

    // İki yanda yükseltilmiş taş kaldırım ve bordür
    [-4.6, 4.6].forEach((sx) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 42), sidewalkMat);
      sw.position.set(sx, 0.09, 10);
      sw.receiveShadow = true;
      this.envGroup.add(sw);
    });

    // Sokağın açıldığı tarihî eser meydancığı (Çifte Minareli Medrese önü)
    const court = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 22), sidewalkMat);
    court.position.set(0, 0.025, -18);
    court.receiveShadow = true;
    this.envGroup.add(court);

    // Geleneksel 2 katlı Sivas konak/ev sırası (3 farklı sıcak renk tonu — kopyala-yapıştır görünüm yok!)
    const facadeTints = [0xfff6e8, 0xf2d3b1, 0xe8d5b5];
    const flowerMats = [
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.7 })
    ];
    const potGreen = new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.85 });
    const terraMat = new THREE.MeshStandardMaterial({ color: 0x9a4727, roughness: 0.88 });

    const houseRows = [
      { x: -9.0, z: 18, w: 6.8, h: 7.4, d: 8.6, ry: Math.PI / 2, tint: 0 },
      { x: -9.2, z: 8, w: 6.6, h: 8.1, d: 8.8, ry: Math.PI / 2, tint: 1 },
      { x: -9.6, z: -2, w: 6.8, h: 7.2, d: 7.8, ry: Math.PI / 2, tint: 2 },
      { x: 9.0, z: 18, w: 6.8, h: 7.6, d: 8.6, ry: -Math.PI / 2, tint: 2 },
      { x: 9.2, z: 8, w: 6.6, h: 7.9, d: 8.8, ry: -Math.PI / 2, tint: 0 },
      { x: 9.6, z: -2, w: 6.8, h: 7.0, d: 7.8, ry: -Math.PI / 2, tint: 1 }
    ];
    houseRows.forEach((hr, idx) => {
      const hGrp = new THREE.Group();
      const mat = facadeMat.clone();
      mat.color.setHex(facadeTints[hr.tint]);
      const body = new THREE.Mesh(new THREE.BoxGeometry(hr.d, hr.h, hr.w), mat);
      body.position.y = hr.h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      hGrp.add(body);

      // Kırma kiremit çatı (canlı terracotta tonu)
      const roof = new THREE.Mesh(new THREE.ConeGeometry(hr.d * 0.72, 2.3, 4), roofMat);
      roof.position.y = hr.h + 1.1;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.0, 1.0, hr.w / hr.d);
      roof.castShadow = true;
      hGrp.add(roof);

      // Kapı önü gerçekçi torna saksı & alpha yaprak/çiçek demetleri (küre yok!)
      if (window.MirasNature3D) {
        const flowerPalette = ["#c82333", "#d63384", "#7e22ce"];
        const planter = window.MirasNature3D.createPlanter({
          seed: 500 + idx * 73,
          flowerColor: flowerPalette[idx % flowerPalette.length],
          scale: 0.95 + (idx % 3) * 0.08
        });
        planter.position.set(1.8, 0, hr.w / 2 + 0.58);
        hGrp.add(planter);
      }

      hGrp.position.set(hr.x, 0, hr.z);
      hGrp.rotation.y = hr.ry;
      this.envGroup.add(hGrp);

      // Sokaktan evlerin içine girilmesini önle (kaldırımı daraltmamak için tam cephe ölçüsüyle eşleşir)
      const halfThick = (hr.w / 2) - 0.05;
      this.colliders.push(new THREE.Box3(
        new THREE.Vector3(hr.x - halfThick, 0, hr.z - hr.d / 2),
        new THREE.Vector3(hr.x + halfThick, hr.h, hr.z + hr.d / 2)
      ));
    });

    // Beyaz zeminli, gerçekçi kumaş dokulu, çift yüzlü TÜBİTAK logolu proje flaması (tüm bölgelerde)
    this._bannerWaves = [];
    this.addTubitakBanner(-4.1, -2.5, ironMat);
    this.addTubitakBanner(4.1, 20.5, ironMat);

    // Başlangıç Meydanı (SİVAS KÜLTÜREL MİRAS KEŞİF MEYDANI) + Bağlantı Bulvarları + Bitiş Meydanı
    const startPlaza = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 12), sidewalkMat);
    startPlaza.position.set(0, 0.025, 23);
    startPlaza.receiveShadow = true;
    this.envGroup.add(startPlaza);

    const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(58, 0.075, 6.2), streetMat);
    crossRoad.position.set(0, 0.02, -12);
    crossRoad.receiveShadow = true;
    this.envGroup.add(crossRoad);

    const finishPlaza = new THREE.Mesh(new THREE.BoxGeometry(20, 0.08, 12), sidewalkMat);
    finishPlaza.position.set(0, 0.025, -34);
    finishPlaza.receiveShadow = true;
    this.envGroup.add(finishPlaza);

    // Tarihî Taş Giriş Kemeri (Başlangıç Meydanı) ve Tamamlanma Kemeri (Bitiş Meydanı)
    const addArchGate = (gz, label, sub) => {
      const g = new THREE.Group();
      const pillarGeo = new THREE.BoxGeometry(1.1, 5.4, 1.1);
      const pL = new THREE.Mesh(pillarGeo, wallMat);
      pL.position.set(-4.3, 2.7, 0);
      pL.castShadow = true; pL.receiveShadow = true;
      const pR = new THREE.Mesh(pillarGeo, wallMat);
      pR.position.set(4.3, 2.7, 0);
      pR.castShadow = true; pR.receiveShadow = true;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(10.0, 1.15, 1.25), wallMat);
      beam.position.set(0, 5.6, 0);
      beam.castShadow = true;
      g.add(pL, pR, beam);
      if (window.MirasPBR?.createStreetSignTexture) {
        const sTex = window.MirasPBR.createStreetSignTexture(label, sub);
        const plaque = new THREE.Mesh(
          new THREE.BoxGeometry(6.8, 0.9, 0.14),
          new THREE.MeshBasicMaterial({ map: sTex })
        );
        plaque.position.set(0, 5.6, 0.68);
        const plaqueBack = plaque.clone();
        plaqueBack.position.z = -0.68;
        plaqueBack.rotation.y = Math.PI;
        g.add(plaque, plaqueBack);
      }
      g.position.set(0, 0, gz);
      this.envGroup.add(g);
    };
    addArchGate(18.5, "SİVAS KÜLTÜREL MİRAS", "KEŞİF MEYDANI");
    addArchGate(-29.5, "SİVAS KÜLTÜREL MİRAS", "BİTİŞ MEYDANI");

    // Sol duvara asılı ferforje ahşap "Sivas Tarihî Sokağı" tabelası
    const signTex = window.MirasPBR?.createStreetSignTexture("Sivas", "Tarihî Sokağı");
    if (signTex) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.08), ironMat);
      bracket.position.set(-4.85, 3.65, 9.2);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.92, 0.08),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      board.position.set(-4.4, 3.12, 9.2);
      this.envGroup.add(bracket, board);
    }

    // Meydan çevresi geleneksel taş duvarlar (üçgen dağlar yerine!)
    [[-16, -28, 18, 3.6, 0.8], [16, -28, 18, 3.6, 0.8], [-22, -16, 0.8, 3.2, 22], [22, -16, 0.8, 3.2, 22]].forEach(([x, z, w, h, d]) => {
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      wMesh.position.set(x, h / 2, z);
      wMesh.castShadow = true;
      wMesh.receiveShadow = true;
      this.envGroup.add(wMesh);
    });

    // Uzak tarihî şehir dokusu silüeti (boş ufku doğal şehir kütleleriyle doldur)
    const cityMat = new THREE.MeshStandardMaterial({ color: 0xb7aa96, roughness: 0.94 });
    [[-26, -42, 12, 9, 10], [-8, -46, 14, 7.5, 9], [14, -44, 15, 8.5, 10], [32, -38, 12, 10, 11], [-36, -18, 10, 8, 14], [36, -18, 11, 8.5, 14]].forEach(([x, z, w, h, d]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cityMat);
      b.position.set(x, h / 2, z);
      this.envGroup.add(b);
    });

    // Sokak boyunca ferforje tarihî sokak lambaları
    const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    [[-4.1, 16], [4.1, 16], [-4.1, 4], [4.1, 4], [-5.2, -9], [5.2, -9]].forEach(([x, z]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 4.1, 8), ironMat);
      pole.position.set(x, 2.05, z);
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), lampGlow);
      lantern.position.set(x, 4.25, z);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 4), ironMat);
      cap.position.set(x, 4.56, z);
      this.envGroup.add(pole, lantern, cap);
    });

    // Ahşap + döküm tarihî banklar
    [[-4.6, 12, Math.PI / 2], [4.6, 12, -Math.PI / 2], [4.6, 0, -Math.PI / 2]].forEach(([x, z, ry]) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.46, 0.62), woodMat);
      bench.position.set(x, 0.34, z);
      bench.rotation.y = ry;
      bench.castShadow = true;
      this.envGroup.add(bench);
    });

    // Gerçekçi dallı gövdeli, PBR kabuklu ve alpha yapraklı ağaç varyasyonları (sıfır küre/balon!)
    if (window.MirasNature3D) {
      window.MirasNature3D.resetSway();
      const treeSpecs = [
        { x: -6.8, z: -12, variant: "cinar", scale: 1.05, seed: 101, ry: 0.4 },
        { x: 6.8, z: -12, variant: "ihlamur", scale: 1.08, seed: 202, ry: 2.1 },
        { x: -13.2, z: -22.5, variant: "cinar", scale: 1.24, seed: 303, ry: 1.2 },
        { x: 13.2, z: -22.5, variant: "ihlamur", scale: 1.18, seed: 404, ry: 3.7 },
        { x: -5.4, z: 22.2, variant: "ihlamur", scale: 0.96, seed: 505, ry: 0.9 },
        { x: 5.4, z: 22.2, variant: "cinar", scale: 0.98, seed: 606, ry: 2.8 },
        { x: -17.5, z: -10.5, variant: "servi", scale: 1.05, seed: 707, ry: 0.5 },
        { x: 17.5, z: -10.5, variant: "servi", scale: 1.12, seed: 808, ry: 1.8 }
      ];
      treeSpecs.forEach((sp) => {
        const tree = window.MirasNature3D.createTree(sp);
        tree.position.set(sp.x, 0, sp.z);
        tree.rotation.y = sp.ry;
        this.envGroup.add(tree);
      });
    }
  },

  getTubitakBannerMaterial() {
    if (this._tubitakBannerMat) return this._tubitakBannerMat;
    const w = 512;
    const h = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = 256;
    bumpCanvas.height = 512;
    const bCtx = bumpCanvas.getContext("2d");
    bCtx.fillStyle = "#808080";
    bCtx.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 3) {
      bCtx.fillStyle = y % 6 === 0 ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.14)";
      bCtx.fillRect(0, y, 256, 1);
    }
    for (let x = 0; x < 256; x += 3) {
      bCtx.fillStyle = x % 6 === 0 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)";
      bCtx.fillRect(x, 0, 1, 512);
    }

    const paintCanvas = (img) => {
      // Temiz beyaz kumaş zemin + hafif dokuma çizgileri
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(15,23,42,0.025)";
      for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1);
      for (let x = 0; x < w; x += 6) ctx.fillRect(x, 0, 1, h);

      // İnce dikişli kenar bordürü
      ctx.strokeStyle = "rgba(203,213,225,0.85)";
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.setLineDash([]);

      // Üstte ince kurumsal kırmızı şerit ve altta nötr kenar
      ctx.fillStyle = "#d90429";
      ctx.fillRect(0, 0, w, 18);
      ctx.fillRect(0, h - 18, w, 18);

      if (img) {
        // Yüklenen TÜBİTAK logosunun özgün 422x473 oranını birebir koru (esnetme/kırpma yok!)
        const maxW = w - 84;
        const maxH = h - 220;
        const ratio = img.naturalWidth / img.naturalHeight;
        let dw = maxW;
        let dh = dw / ratio;
        if (dh > maxH) { dh = maxH; dw = dh * ratio; }
        const dx = (w - dw) / 2;
        const dy = (h - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
      }
      tex.needsUpdate = true;
    };

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    if ("colorSpace" in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if ("encoding" in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;

    paintCanvas(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => paintCanvas(img);
    img.src = "assets/tubitak-logo.png?v=33";

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bumpTex,
      bumpScale: 0.045,
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.14
    });
    this._tubitakBannerMat = mat;
    return mat;
  },

  addTubitakBanner(x, z, ironMat) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);

    // Ferforje direk, topuz ve yatay askı kolu
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.064, 4.75, 10), ironMat);
    pole.position.set(0, 2.375, 0);
    pole.castShadow = true;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.72, roughness: 0.35 }));
    finial.position.set(0, 4.82, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.055, 0.055), ironMat);
    arm.position.set(0.54, 4.44, 0);
    arm.castShadow = true;
    const armTip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), ironMat);
    armTip.position.set(1.1, 4.44, 0);
    grp.add(pole, finial, arm, armTip);

    // Çift yüzlü kumaş (her iki yüzde de TÜBİTAK yazısı düz ve okunaklı!)
    const bw = 0.98;
    const bh = 1.96;
    const mat = this.getTubitakBannerMaterial();
    const frontGeo = new THREE.PlaneGeometry(bw, bh, 10, 18);
    const backGeo = new THREE.PlaneGeometry(bw, bh, 10, 18);
    const front = new THREE.Mesh(frontGeo, mat);
    const back = new THREE.Mesh(backGeo, mat);
    front.position.set(0.54, 3.40, 0.008);
    back.position.set(0.54, 3.40, -0.008);
    back.rotation.y = Math.PI;
    front.castShadow = true;
    front.receiveShadow = true;
    back.castShadow = true;
    back.receiveShadow = true;
    grp.add(front, back);

    const recordMesh = (mesh, invert) => {
      const pos = mesh.geometry.attributes.position;
      const base = new Float32Array(pos.array.length);
      base.set(pos.array);
      this._bannerWaves.push({ mesh, base, invert, phase: x * 0.7 + z * 0.5 });
    };
    recordMesh(front, 1);
    recordMesh(back, -1);

    this.envGroup.add(grp);
  },

  updateBanners(timeSec) {
    if (!this._bannerWaves || !this._bannerWaves.length) return;
    if (this._resolvedQuality === "verylow") return;
    // Normal güncellemesini ~15 Hz ile sınırla; uzaktayken atla (60 FPS CPU darboğazını giderir!)
    if (timeSec - (this._bannerNormT || 0) < 0.066) return;
    const px = this.characterGroup ? this.characterGroup.position.x : 0;
    const pz = this.characterGroup ? this.characterGroup.position.z : 0;
    if (Math.abs(px) > 40 || Math.abs(pz) > 45) return;
    this._bannerNormT = timeSec;
    for (let i = 0; i < this._bannerWaves.length; i++) {
      const b = this._bannerWaves[i];
      const pos = b.mesh.geometry.attributes.position;
      const base = b.base;
      for (let v = 0; v < pos.count; v++) {
        const bx = base[v * 3];
        const by = base[v * 3 + 1];
        // Üst kenar (askı koluna bağlı) sabit kalır, alt ve dış kenar doğal dalgalanır
        const hang = Math.max(0, (0.98 - by) / 1.96);
        const edge = Math.max(0, (b.invert > 0 ? bx + 0.49 : 0.49 - bx) / 0.98);
        const amp = (0.04 + edge * 0.06) * hang;
        const wave = Math.sin(timeSec * 2.1 + by * 2.6 - bx * 2.2 + b.phase) * amp
                   + Math.sin(timeSec * 1.15 + by * 1.4 + b.phase) * amp * 0.35;
        pos.setZ(v, wave * b.invert);
      }
      pos.needsUpdate = true;
      b.mesh.geometry.computeVertexNormals();
    }
  },

  getZoneStops(zoneId) {
    if (this.parkStops && this.parkStops.length > 0 && (!zoneId || zoneId === this.progress?.zone)) {
      return this.parkStops;
    }
    return (this.config.stops || [])
      .filter((s) => (s.zone || "merkez") === zoneId && s.published !== false)
      .sort((a, b) => (a.order || 99) - (b.order || 99));
  },

  buildRoutePaths(stops) {
    // Sokağın ortasından Çifte Minareli Medrese'ye giden parlak altın chevron (ok) rota izleri!
    const chevronMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const addChevron = (x, z, angle) => {
      const grp = new THREE.Group();
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.14), chevronMat);
      l.position.set(-0.22, 0, 0.12);
      l.rotation.y = Math.PI / 5;
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.14), chevronMat);
      r.position.set(0.22, 0, 0.12);
      r.rotation.y = -Math.PI / 5;
      grp.add(l, r);
      grp.position.set(x, 0.09, z);
      grp.rotation.y = angle;
      this.routeGroup.add(grp);
    };

    // Giriş sokağından ilk durağa altın chevron izi (arazi yüksekliğine oturan!)
    const startZ = window.MirasZones3D?.getSpawn ? window.MirasZones3D.getSpawn(this.progress.zone).z : 3.5;
    const zId = this.progress.zone || "divrigi";
    for (let z = startZ - 1.5; z >= -10; z -= 2.5) {
      const grp = new THREE.Group();
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.14), chevronMat);
      l.position.set(-0.22, 0, 0.12); l.rotation.y = Math.PI / 5;
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.14), chevronMat);
      r.position.set(0.22, 0, 0.12); r.rotation.y = -Math.PI / 5;
      grp.add(l, r);
      const gy = window.MirasEnvTex?.getHeight ? window.MirasEnvTex.getHeight(0, z, zId) : 0;
      grp.position.set(0, gy + 0.14, z);
      this.routeGroup.add(grp);
    }
    // İlk duraktan diğer duraklara hafif bronz/altın yol izi
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xd97706, emissive: 0x92400e, emissiveIntensity: 0.25, metalness: 0.6, roughness: 0.35
    });
    let prev = new THREE.Vector3(0, 0.08, -12);
    stops.slice(1).forEach((stop) => {
      const next = new THREE.Vector3(stop.x, 0.08, stop.z);
      const dist = prev.distanceTo(next);
      const mid = prev.clone().add(next).multiplyScalar(0.5);
      const ang = Math.atan2(next.x - prev.x, next.z - prev.z);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, Math.max(1, dist - 2)), stripMat);
      strip.position.copy(mid);
      strip.rotation.y = ang;
      this.routeGroup.add(strip);
      prev = next;
    });
  },

  async buildStopNode(stop, zoneSeq = this._zoneBuildSeq, isPriority = false) {
    const group = new THREE.Group();
    const terrainY = this.parkLayout ? 0.14 : (window.MirasEnvTex?.getHeight ? window.MirasEnvTex.getHeight(stop.x, stop.z, this.progress.zone || "divrigi") : 0);
    const stopBaseY = (stop.y || 0) + terrainY;
    group.position.set(stop.x, stopBaseY, stop.z);
    group.rotation.y = stop.rotY || 0;
    this.stopsGroup.add(group);

    // Park modunda eserin üzerinde durak numarası rozeti
    if (this.parkLayout && window.MirasParkLayout?.createStopBadgeSprite) {
      const doneBadge = this.progress.visitedStops.includes(stop.id);
      const badge = window.MirasParkLayout.createStopBadgeSprite(THREE, stop.order || 1, stop.name, doneBadge);
      badge.position.set(0, stop.parkFootprint ? Math.max(8.5, stop.parkTargetSize * 0.72) : 9.0, 0);
      group.add(badge);
    }

    // Keşif durağı dairesel platform işareti
    const done = this.progress.visitedStops.includes(stop.id);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 4.9, 32),
      new THREE.MeshBasicMaterial({ color: done ? 0x059669 : 0xd97706, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    group.add(ring);

    // Yönlendirme levhası (sağ kenarda, karakteri ve eserin taçkapısını kapatmaz!)
    const signCanvas = document.createElement("canvas");
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext("2d");
    sctx.fillStyle = "rgba(11, 22, 40, 0.94)";
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = "#f59e0b";
    sctx.lineWidth = 8;
    sctx.strokeRect(4, 4, 504, 120);
    sctx.fillStyle = "#fcd34d";
    sctx.font = "bold 22px Arial";
    sctx.fillText(`DURAK ${stop.order} • ${stop.period}`, 20, 44);
    sctx.fillStyle = "#ffffff";
    sctx.font = "bold 24px Arial";
    sctx.fillText(stop.name.slice(0, 34), 20, 90);
    const signTex = new THREE.CanvasTexture(signCanvas);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 0.62),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
    );
    sign.position.set(6.2, 1.35, 5.2);
    group.add(sign);

    // Kayıtlı gerçek .glb varsa IndexedDB veya URL'den (ağ profiline göre LOD + Cache Storage) yükle; YOKSA SAHTE BİNA ÇİZME!
    const customBlob = await window.MirasAssetDB.getBlob(`stop_glb_${stop.id}`);
    if (zoneSeq !== this._zoneBuildSeq) return;
    let urlToLoad = "";
    let upgradeUrl = null;
    if (customBlob) {
      urlToLoad = URL.createObjectURL(customBlob);
      this._activeEnvObjectUrls.push(urlToLoad);
    } else if (window.MirasPerf?.pickMonumentGlbUrl) {
      const picked = window.MirasPerf.pickMonumentGlbUrl(stop);
      urlToLoad = picked.initial || "";
      upgradeUrl = picked.upgrade || null;
      if (urlToLoad && window.MirasWorldData.normalizeModelUrl) {
        urlToLoad = window.MirasWorldData.normalizeModelUrl(urlToLoad);
      }
      if (upgradeUrl && window.MirasWorldData.normalizeModelUrl) {
        upgradeUrl = window.MirasWorldData.normalizeModelUrl(upgradeUrl);
      }
    } else if (stop.glbUrl) {
      urlToLoad = window.MirasWorldData.normalizeModelUrl
        ? window.MirasWorldData.normalizeModelUrl(stop.glbUrl)
        : stop.glbUrl;
    }

    const record = {
      stop,
      group,
      ring,
      size: new THREE.Vector3(6, 5, 6),
      center: new THREE.Vector3(stop.x, 2.5, stop.z),
      hasRealGlb: false
    };
    this.loadedStopMeshes.push(record);

    // Varsayılan çarpışma kutusu (yapının içinden geçilmesin, GLB yüklendiğinde Box3 ile güncellenir)
    const defHw = stop.parkFootprint ? (Math.abs(Math.sin(stop.rotY || 0)) > 0.5 ? stop.parkFootprint.d : stop.parkFootprint.w) * 0.44 : 3.6;
    const defHd = stop.parkFootprint ? (Math.abs(Math.sin(stop.rotY || 0)) > 0.5 ? stop.parkFootprint.w : stop.parkFootprint.d) * 0.44 : 3.2;
    const colBox = new THREE.Box3(
      new THREE.Vector3(stop.x - defHw, -1, stop.z - defHd),
      new THREE.Vector3(stop.x + defHw, 12, stop.z + defHd)
    );
    this.colliders.push(colBox);
    if (window.MirasPlaqueSystem?.attachForStop) {
      window.MirasPlaqueSystem.attachForStop(stop, group, stopBaseY, zoneSeq);
    }

    const mountStopRoot = (gltf, isUpgrade = false) => {
      if (zoneSeq !== this._zoneBuildSeq) return;
      const root = gltf.scene;
      const raw = new THREE.Box3().setFromObject(root);
      const rawSize = raw.getSize(new THREE.Vector3());
      // Yalnızca Z-Up eski GLB'leri döndür; Blender export_yup=True modelleri zaten Y-Up'tır
      if (stop.id !== "divrigi-ulu-camii" && stop.id !== "sivas-ulu-camii" && stop.id !== "cifte-minareli-medrese" && stop.id !== "alacahan-kervansarayi" && stop.id !== "sivas-arkeoloji-muzesi" && rawSize.z > rawSize.y * 1.15 && rawSize.z > 0) {
        root.rotation.x = -Math.PI / 2;
        root.updateMatrixWorld(true);
      }
      const b1 = new THREE.Box3().setFromObject(root);
      const s1 = b1.getSize(new THREE.Vector3());
      const maxDim = Math.max(s1.x, s1.y, s1.z) || 1;
      const targetSize = stop.parkTargetSize || (stop.id === "cifte-minareli-medrese"
        ? 16.8
        : (stop.id === "divrigi-ulu-camii" ? 20.5 : (stop.id === "sivas-ulu-camii" || stop.id === "alacahan-kervansarayi" ? 19.5 : (stop.id === "sivas-arkeoloji-muzesi" ? 18.0 : 9.5))));
      const sc = (targetSize / maxDim) * (stop.scale || 1);
      root.scale.setScalar(sc);
      // Divriği Ulu Camii Blender -X batı cephesi (iki taçkapı + çift külah + minare) glTF'te +Z'ye gelsin
      if (stop.id === "divrigi-ulu-camii") {
        root.rotation.y = 0; // v3: North (Cennet Kapisi) already faces +Z
      }
      root.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(root);
      const c2 = b2.getCenter(new THREE.Vector3());
      root.position.x -= c2.x;
      root.position.z -= c2.z;
      root.position.y -= b2.min.y;
      // Orijinal gömülü PBR dokularını ve kabartmaları koru (üzerine düz renk/prosedürel doku yazma!)
      const castSh = this._resolvedQuality !== "verylow";
      root.traverse((ch) => {
        if (ch.isMesh) {
          ch.castShadow = castSh;
          ch.receiveShadow = true;
          if (ch.material) {
            if ("envMapIntensity" in ch.material) ch.material.envMapIntensity = 0.16;
            if (ch.material.map && "encoding" in ch.material.map && THREE.sRGBEncoding) {
              ch.material.map.encoding = THREE.sRGBEncoding;
            }
          }
        }
      });
      if (isUpgrade && record._activeRoot) {
        group.remove(record._activeRoot);
      }
      record._activeRoot = root;
      group.add(root);

      group.updateMatrixWorld(true);
      const wb = new THREE.Box3().setFromObject(root);
      wb.getSize(record.size);
      // Gerçek THREE.Box3 ayak izine göre çarpışma kutusunu güncelle (0 iç içe girme!)
      colBox.set(
        new THREE.Vector3(wb.min.x + 0.35, -1, wb.min.z + 0.35),
        new THREE.Vector3(wb.max.x - 0.35, Math.max(8, wb.max.y), wb.max.z - 0.35)
      );
      record.center.set(stop.x, stopBaseY + record.size.y * 0.45, stop.z);
      record.hasRealGlb = true;
      if (isPriority) this._priorityStopReady = true;
    };

    if (urlToLoad && this.gltfLoader) {
      const dlP = window.MirasPerf?.loadAssetUrl ? window.MirasPerf.loadAssetUrl(urlToLoad, isPriority ? "high" : "normal") : Promise.resolve(urlToLoad);
      dlP.then((resolvedUrl) => {
        if (zoneSeq !== this._zoneBuildSeq) return;
        this.gltfLoader.load(
          resolvedUrl || urlToLoad,
          (gltf) => {
            mountStopRoot(gltf, false);
            // Yavaş bağlantıda önce LOD2/LOD1 açılır, ardından arka planda kesintisiz tam detay modele yükselir!
            if (upgradeUrl && zoneSeq === this._zoneBuildSeq) {
              const upP = window.MirasPerf?.loadAssetUrl ? window.MirasPerf.loadAssetUrl(upgradeUrl, "low") : Promise.resolve(upgradeUrl);
              upP.then((upBlobUrl) => {
                if (zoneSeq !== this._zoneBuildSeq) return;
                this.gltfLoader.load(upBlobUrl || upgradeUrl, (upGltf) => mountStopRoot(upGltf, true), undefined, () => {});
              }).catch(() => {});
            }
          },
          undefined,
          () => {
            if (zoneSeq !== this._zoneBuildSeq) return;
            this.addHonestPlaceholder(group, stop);
            if (isPriority) this._priorityStopReady = true;
          }
        );
      }).catch(() => {
        if (zoneSeq !== this._zoneBuildSeq) return;
        this.addHonestPlaceholder(group, stop);
        if (isPriority) this._priorityStopReady = true;
      });
    } else {
      this.addHonestPlaceholder(group, stop);
      if (isPriority) this._priorityStopReady = true;
    }
  },

  // Gerçeğe aykırı sahte bina YOK — yalnızca şık taş/bronz müze bilgilendirme kaidesi
  addHonestPlaceholder(group, stop) {
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.65, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0x7c6f5e, roughness: 0.9, envMapIntensity: 0.12 })
    );
    plinth.position.y = 0.275;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    const stele = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 2.0, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.18 })
    );
    stele.position.y = 1.48;
    stele.castShadow = true;
    const pc = document.createElement("canvas");
    pc.width = 512; pc.height = 512;
    const ctx = pc.getContext("2d");
    ctx.fillStyle = "#172033"; ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "#d4a048"; ctx.lineWidth = 12; ctx.strokeRect(18, 18, 476, 476);
    ctx.fillStyle = "#fcd34d"; ctx.font = "bold 30px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("BİLGİ NOKTASI", 256, 110);
    ctx.fillStyle = "#f8fafc"; ctx.font = "bold 28px sans-serif";
    const nm = String(stop.name || "Tarihî Eser");
    ctx.fillText(nm.slice(0, 22), 256, 215);
    if (nm.length > 22) ctx.fillText(nm.slice(22, 44), 256, 255);
    ctx.fillStyle = "#94a3b8"; ctx.font = "22px sans-serif";
    ctx.fillText("3B model için referans", 256, 350);
    ctx.fillText("fotoğraf seti bekleniyor", 256, 386);
    const pTex = new THREE.CanvasTexture(pc);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, 1.78),
      new THREE.MeshBasicMaterial({ map: pTex, side: THREE.DoubleSide })
    );
    face.position.set(0, 1.48, 0.15);
    const faceB = face.clone(); faceB.position.z = -0.15; faceB.rotation.y = Math.PI;
    group.add(plinth, stele, face, faceB);
  },

  // --------------------------------------------------------------------------
  // Eren / Aybüke Gerçek .GLB Karakter Yükleme (Sahte/Rastgele Karakter Üretme!)
  // --------------------------------------------------------------------------
  async loadCharacter(charId) {
    this.progress.character = charId;
    this._charReady = false;
    this._forceReady = false;
    if (this._readyTimeoutId) clearTimeout(this._readyTimeoutId);
    // 12 sn güvenlik zaman aşımı: yavaş ağda sayaç sonsuza dek beklemez
    this._readyTimeoutId = setTimeout(() => { this._forceReady = true; }, 12000);
    if (this._activeCharObjectUrl) {
      try { URL.revokeObjectURL(this._activeCharObjectUrl); } catch (_) {}
      this._activeCharObjectUrl = null;
    }
    this.clearGroup(this.characterGroup);
    this.characterMixer = null;
    this.characterActions = {};
    this.activeAction = null;

    const info = window.MirasWorldData.characters[charId] || window.MirasWorldData.characters.eren;
    // Animasyonlu rigged GLB modellerine geçiş için eski IndexedDB kaydını bir kez temizle
    if (localStorage.getItem("miras_char_db_ver") !== "v31") {
      await window.MirasAssetDB.deleteBlob("char_glb_eren");
      await window.MirasAssetDB.deleteBlob("char_glb_aybuke");
      localStorage.setItem("miras_char_db_ver", "v31");
    }
    const blob = await window.MirasAssetDB.getBlob(`char_glb_${charId}`);
    let url = blob ? URL.createObjectURL(blob) : (window.MirasWorldData.normalizeModelUrl ? window.MirasWorldData.normalizeModelUrl(info.defaultGlb) : info.defaultGlb);
    if (blob) this._activeCharObjectUrl = url;
    const fallbackUrl = info.fallbackGlb ? (window.MirasWorldData.normalizeModelUrl ? window.MirasWorldData.normalizeModelUrl(info.fallbackGlb) : info.fallbackGlb) : "";
    let triedFallback = false;

    const onLoaded = (gltf) => {
      this._charReady = true;
      const model = gltf.scene;
      const rawBox = new THREE.Box3().setFromObject(model);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      // Yatan referans düzlem/Z-Up karakter modeli gelirse otomatik dikey eksene al
      if ((rawSize.y < 0.05 && rawSize.z > 0.1) || (rawSize.z > rawSize.y * 1.4 && rawSize.z > 0.1)) {
        model.rotation.x = -Math.PI / 2;
        model.updateMatrixWorld(true);
      }
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const scale = 1.72 / (Math.max(size.y, 0.1));
      model.scale.setScalar(scale);
      model.userData.baseScaleY = model.scale.y;
      model.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(model);
      const c2 = b2.getCenter(new THREE.Vector3());
      model.position.x -= c2.x;
      model.position.z -= c2.z;
      model.position.y -= b2.min.y;
      model.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
          if (c.isSkinnedMesh) c.frustumCulled = false;
          if (c.material && "envMapIntensity" in c.material) {
            c.material.envMapIntensity = 0.28;
            c.material.needsUpdate = true;
          }
        }
      });
      this.charModelRef = model;
      this.characterGroup.add(model);
      // Ayak altında yumuşak temas gölgesi (Contact Shadow)
      if (window.MirasEnvTex?.createContactShadowTex) {
        const cShadow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 1.15),
          new THREE.MeshBasicMaterial({ map: window.MirasEnvTex.createContactShadowTex(), transparent: true, depthWrite: false })
        );
        cShadow.rotation.x = -Math.PI / 2;
        cShadow.position.y = 0.04;
        this.characterGroup.add(cShadow);
      }

      if (gltf.animations && gltf.animations.length > 0) {
        this.characterMixer = new THREE.AnimationMixer(model);
        this.characterActions = {};
        gltf.animations.forEach((clip) => {
          const nm = clip.name.toLowerCase();
          const act = this.characterMixer.clipAction(clip);
          act.setLoop(THREE.LoopRepeat, Infinity);
          if (nm.includes("idle") || nm.includes("stand")) this.characterActions.idle = act;
          else if (nm.includes("backward") || nm.includes("back")) this.characterActions.walkbackward = act;
          else if (nm.includes("turnleft") || nm.includes("turn_left")) this.characterActions.turnleft = act;
          else if (nm.includes("turnright") || nm.includes("turn_right")) this.characterActions.turnright = act;
          else if (nm.includes("inspect")) this.characterActions.inspect = act;
          else if (nm.includes("run") || nm.includes("sprint")) this.characterActions.run = act;
          else if (nm.includes("walk")) this.characterActions.walk = act;
        });
        if (!this.characterActions.idle) {
          const fallbackAct = this.characterMixer.clipAction(gltf.animations[0]);
          fallbackAct.setLoop(THREE.LoopRepeat, Infinity);
          this.characterActions.idle = fallbackAct;
        }
        this.playAnim("idle");
      }
      this.showGuideToast(info.greeting);
    };

    const onMissing = () => {
      if (!blob && !triedFallback && fallbackUrl && this.gltfLoader) {
        triedFallback = true;
        this.gltfLoader.load(fallbackUrl, onLoaded, undefined, onMissing);
        return;
      }
      // Rastgele karakter çizme — yalnızca şık bir konum işaretleyici halkası koy
      this._charReady = true;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.08, 24),
        new THREE.MeshBasicMaterial({ color: charId === "aybuke" ? 0x0d9488 : 0xc8102e })
      );
      disc.position.y = 0.05;
      const pin = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.9, 12),
        new THREE.MeshStandardMaterial({ color: charId === "aybuke" ? 0x0d9488 : 0xc8102e })
      );
      pin.rotation.x = Math.PI;
      pin.position.y = 1.05;
      this.characterGroup.add(disc, pin);
      this.showGuideToast(`${info.name} .glb karakter modeli henüz yüklenmedi. Yönetim Paneli → 3B Keşif Yönetimi bölümünden yükleyebilirsiniz.`);
    };

    if (this.gltfLoader && url) {
      const charP = window.MirasPerf?.loadAssetUrl ? window.MirasPerf.loadAssetUrl(url, "high") : Promise.resolve(url);
      charP.then((resolvedUrl) => {
        this.gltfLoader.load(resolvedUrl || url, onLoaded, undefined, onMissing);
      }).catch(() => onMissing());
    } else {
      onMissing();
    }
    this.updateHUD();
    this.saveProgress();
  },

  playAnim(name, timeScale = 1.0) {
    if (!this.characterMixer) return;
    const key = (name || "idle").toLowerCase();
    const next = this.characterActions[key] || this.characterActions.idle;
    if (!next) return;
    next.setEffectiveTimeScale(timeScale);
    if (next === this.activeAction) return;
    if (this.activeAction) this.activeAction.crossFadeTo(next, 0.18, true);
    next.reset().setEffectiveWeight(1.0).play();
    this.activeAction = next;
  },

  playFootstep(running = false) {
    if (this.soundMuted) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this._audioCtx) this._audioCtx = new AC();
      if (this._audioCtx.state === "suspended") this._audioCtx.resume().catch(() => {});
      const ctx = this._audioCtx;
      const now = ctx.currentTime;
      const px = this.characterGroup ? this.characterGroup.position.x : 0;
      const pz = this.characterGroup ? this.characterGroup.position.z : 0;
      // Taş sokak vs toprak zemin ayrımı
      const onStone = (Math.abs(px) <= 6.2 && pz >= -28 && pz <= 30) || (Math.abs(px) <= 18 && pz >= -29 && pz <= -7);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = onStone ? "triangle" : "sine";
      osc.frequency.setValueAtTime(onStone ? (running ? 195 : 155) + Math.random() * 28 : 92 + Math.random() * 14, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
      gain.gain.setValueAtTime(onStone ? (running ? 0.08 : 0.055) : 0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch (_) {}
  },

  // --------------------------------------------------------------------------
  // Kontroller (Klavye + Fare + Dokunmatik Joystick)
  // --------------------------------------------------------------------------
  bindInput() {
    this._speedPresets = {
      slow: { walk: 2.0, run: 3.8 },
      normal: { walk: 3.0, run: 5.5 },
      fast: { walk: 4.5, run: 7.5 }
    };
    this._camPresets = {
      low: 0.65,
      normal: 1.0,
      high: 1.55
    };
    this._ctrlPrefs = Object.assign({ walkPreset: "normal", camPreset: "normal" }, (() => {
      try { return JSON.parse(localStorage.getItem("mw_ctrl_prefs_v2") || "{}"); } catch (_) { return {}; }
    })());

    const clearInputs = () => {
      this.keys = {};
      this.joyVec = { x: 0, y: 0 };
      this._currentSpeed = 0;
    };

    window.addEventListener("keydown", (e) => {
      const tab = document.getElementById("tab-3d");
      if (!tab || !tab.classList.contains("active")) return;
      const modalOpen = document.getElementById("mwInfoModal")?.classList.contains("open") ||
        document.getElementById("mwPlaqueModal")?.classList.contains("open");
      if (modalOpen) { clearInputs(); return; }
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
        e.preventDefault();
      }
      this.keys[k] = true;
      if (!this.soundMuted && window.MirasLivingWorld) {
        const a = window.MirasLivingWorld.ensureAudio();
        if (a?.ctx?.state === "suspended") a.ctx.resume().catch(() => {});
      }
      if (k === "e") this.triggerInteract();
      if (k === "m") this.toggleMinimapExpand();
      if (k === "c") this.centerCameraBehindCharacter();
      if (k === "escape" && this.inspectingStop) this.exitInspectMode();
    });
    window.addEventListener("keyup", (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });
    window.addEventListener("blur", clearInputs);
    document.addEventListener("visibilitychange", () => { if (document.hidden) clearInputs(); });

    const el = this.renderer.domElement;
    const camTargets = [el, document.getElementById("mwCamLookZone")].filter(Boolean);
    let camPointerId = null;
    camTargets.forEach((tgt) => {
      tgt.addEventListener("pointerdown", (e) => {
        if (camPointerId !== null) return;
        camPointerId = e.pointerId;
        this.isDraggingCam = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      });
    });
    window.addEventListener("pointermove", (e) => {
      if (!this.isDraggingCam || e.pointerId !== camPointerId) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      const sens = (this._camPresets && this._camPresets[this._ctrlPrefs?.camPreset]) || 1.0;
      this._centerSnap = false;
      if (this.inspectingStop) {
        this.inspectYaw -= dx * 0.0075 * sens;
        this.inspectPitch = THREE.MathUtils.clamp(this.inspectPitch + dy * 0.0055 * sens, 0.08, 1.15);
      } else {
        this.camYaw -= dx * 0.007 * sens;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045 * sens, 0.12, 0.92);
      }
    });
    const endCamDrag = (e) => {
      if (e.pointerId === camPointerId) {
        camPointerId = null;
        this.isDraggingCam = false;
      }
    };
    window.addEventListener("pointerup", endCamDrag);
    window.addEventListener("pointercancel", endCamDrag);

    el.addEventListener("wheel", (e) => {
      const tab = document.getElementById("tab-3d");
      if (!tab || !tab.classList.contains("active")) return;
      e.preventDefault();
      if (this.inspectingStop) {
        this.inspectDist = THREE.MathUtils.clamp(this.inspectDist + e.deltaY * 0.009, 4.2, 22);
      } else {
        this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.008, 1.5, 12.0);
      }
    }, { passive: false });

    // İki parmakla yakınlaştırma/uzaklaştırma (Pinch-to-Zoom — Telefon/Tablet/Akıllı Tahta)
    let pinchDist = null;
    const touchDist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    el.addEventListener("touchstart", (e) => {
      if (e.touches && e.touches.length === 2) {
        pinchDist = touchDist(e.touches);
        this.isDraggingCam = false;
      }
    }, { passive: true });
    el.addEventListener("touchmove", (e) => {
      if (e.touches && e.touches.length === 2 && pinchDist !== null) {
        e.preventDefault();
        const d = touchDist(e.touches);
        const delta = (pinchDist - d) * 0.025;
        pinchDist = d;
        if (this.inspectingStop) {
          this.inspectDist = THREE.MathUtils.clamp(this.inspectDist + delta * 1.4, 4.2, 22);
        } else {
          this.camDist = THREE.MathUtils.clamp(this.camDist + delta, 1.5, 12.0);
        }
      }
    }, { passive: false });
    el.addEventListener("touchend", () => { pinchDist = null; }, { passive: true });
    el.addEventListener("touchcancel", () => { pinchDist = null; }, { passive: true });

    // Çoklu dokunma destekli şeffaf Sanal Joystick (360° kamera-bağıl hareket)
    const joy = document.getElementById("mwJoystick");
    const knob = document.getElementById("mwJoystickKnob");
    if (joy && knob) {
      let joyPointerId = null;
      const updateJoy = (cx, cy) => {
        const r = joy.getBoundingClientRect();
        const dx = cx - (r.left + r.width / 2);
        const dy = cy - (r.top + r.height / 2);
        const maxR = r.width * 0.36;
        const len = Math.hypot(dx, dy) || 1;
        const clamped = Math.min(maxR, len);
        const nx = (dx / len) * clamped;
        const ny = (dy / len) * clamped;
        knob.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;
        this.joyVec = { x: nx / maxR, y: ny / maxR };
      };
      joy.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        joyPointerId = e.pointerId;
        updateJoy(e.clientX, e.clientY);
      });
      window.addEventListener("pointermove", (e) => {
        if (joyPointerId !== null && e.pointerId === joyPointerId) {
          updateJoy(e.clientX, e.clientY);
        }
      });
      const endJoy = (e) => {
        if (e.pointerId !== joyPointerId) return;
        joyPointerId = null;
        this.joyVec = { x: 0, y: 0 };
        knob.style.transform = "translate(-50%, -50%)";
      };
      window.addEventListener("pointerup", endJoy);
      window.addEventListener("pointercancel", endJoy);
    }

    // Ekran Yön Tuşları (D-Pad — Akıllı Tahta & Tablet)
    const dpadMap = { up: "arrowup", down: "arrowdown", left: "arrowleft", right: "arrowright" };
    document.querySelectorAll("#mwDpad .mw-dpad-btn[data-dir]").forEach((btn) => {
      const k = dpadMap[btn.getAttribute("data-dir")];
      if (!k) return;
      const down = (e) => { e.stopPropagation(); this.keys[k] = true; };
      const up = () => { this.keys[k] = false; };
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointerleave", up);
      btn.addEventListener("pointercancel", up);
    });
  },

  // --------------------------------------------------------------------------
  // Hareket, Çarpışma ve Yaklaşma Kontrolü
  // --------------------------------------------------------------------------
  lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  },

  computeCameraSafeDist(origin, dir, maxDist) {
    let closest = maxDist;
    const ox = origin.x, oz = origin.z;
    const dx = dir.x, dz = dir.z;
    for (let i = 0; i < this.colliders.length; i++) {
      const b = this.colliders[i];
      let tmin = 0.0;
      let tmax = closest;
      if (Math.abs(dx) < 1e-6) {
        if (ox < b.min.x - 0.35 || ox > b.max.x + 0.35) continue;
      } else {
        let t1 = (b.min.x - 0.35 - ox) / dx;
        let t2 = (b.max.x + 0.35 - ox) / dx;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (Math.abs(dz) < 1e-6) {
        if (oz < b.min.z - 0.35 || oz > b.max.z + 0.35) continue;
      } else {
        let t1 = (b.min.z - 0.35 - oz) / dz;
        let t2 = (b.max.z + 0.35 - oz) / dz;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (tmin > 0.05 && tmin < closest) {
        closest = Math.max(1.1, tmin - 0.38);
      }
    }
    return closest;
  },

  centerCameraBehindCharacter() {
    this._centerSnap = true;
  },

  _collidesAt(x, z, pad = 0.42) {
    return this.colliders.some((b) =>
      x > b.min.x - pad && x < b.max.x + pad &&
      z > b.min.z - pad && z < b.max.z + pad
    );
  },

  rescueCharacter() {
    this.exitInspectMode();
    const cur = this.characterGroup.position;
    const candidates = this.parkLayout
      ? [this.parkLayout.spawn, ...this.parkLayout.stops.map((g) => g.entryPoint)]
      : [
          { x: 0, z: THREE.MathUtils.clamp(cur.z, -26, 24) },
          { x: 0, z: 11 },
          { x: 0, z: 22 },
          { x: 0, z: -12 },
          { x: 8, z: -12 },
          { x: -8, z: -12 }
        ];
    let safe = candidates.find((c) => !this._collidesAt(c.x, c.z, 0.55));
    if (!safe) {
      safe = this.parkLayout?.spawn || (window.MirasZones3D?.getSpawn ? window.MirasZones3D.getSpawn(this.progress.zone) : { x: 0, z: 3.5 });
    }
    const sy = this.parkLayout ? 0.14 : (window.MirasEnvTex?.getHeight ? window.MirasEnvTex.getHeight(safe.x, safe.z, this.progress.zone || "divrigi") : 0);
    this.characterGroup.position.set(safe.x, sy, safe.z);
    this._currentSpeed = 0;
    this._currentCamDist = this.camDist;
    this.camYaw = this.characterGroup.rotation.y + Math.PI;
    this._centerSnap = false;
    this.progress.pos = { x: Number(safe.x.toFixed(2)), z: Number(safe.z.toFixed(2)) };
    this.saveProgress();
    this.showGuideToast("Karakter güvenli yürünebilir alana alındı. İlerlemen korundu.");
  },

  updateMovement(dt) {
    if (this.inspectingStop) return;
    if (document.getElementById("mwInfoModal")?.classList.contains("open") ||
        document.getElementById("mwPlaqueModal")?.classList.contains("open")) {
      this._currentSpeed = 0;
      this.playAnim("idle", 1.0);
      return;
    }

    const presets = this._speedPresets || {
      slow: { walk: 2.0, run: 3.8 },
      normal: { walk: 3.0, run: 5.5 },
      fast: { walk: 4.5, run: 7.5 }
    };
    const sp = presets[this._ctrlPrefs?.walkPreset] || presets.normal;
    const walkSpeed = sp.walk;
    const runSpeed = sp.run;
    const turnRate = THREE.MathUtils.degToRad(900); // 180° dönüş en fazla 0,20 sn!

    // Kamera yönüne göre 360° girdi (W/↑ ileri, S/↓ geri, A/← sola, D/→ sağa, çaprazlar normalize)
    let inRight = this.joyVec.x || 0;
    let inFwd = -(this.joyVec.y || 0);
    if (this.keys["w"] || this.keys["arrowup"]) inFwd += 1;
    if (this.keys["s"] || this.keys["arrowdown"]) inFwd -= 1;
    if (this.keys["d"] || this.keys["arrowright"]) inRight += 1;
    if (this.keys["a"] || this.keys["arrowleft"]) inRight -= 1;

    // Klavye + joystick birleşimi için sınırla; ölü bölgeyi temizle
    const rawLen = Math.hypot(inRight, inFwd);
    const mag = rawLen < 0.08 ? 0 : Math.min(1, rawLen);
    const running = !!(this.keys["shift"] || this.touchRun);

    // Sadece kullanıcı C / "Ortala" bastığında kamera yumuşakça arkaya geçer (yön kontrolüyle çakışmaz!)
    if (this._centerSnap && !this.isDraggingCam) {
      const behindYaw = this.characterGroup.rotation.y + Math.PI;
      this.camYaw = this.lerpAngle(this.camYaw, behindYaw, 1 - Math.exp(-16.0 * dt));
      let diff = ((behindYaw - this.camYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.02) this._centerSnap = false;
    }

    const cur = this.characterGroup.position;
    let movedDist = 0;
    let blocked = false;

    if (mag > 0) {
      const nx = inRight / rawLen;
      const ny = inFwd / rawLen;

      // Kamera yatay düzlem ileri (F) ve sağ (R) vektörleri
      const sinC = Math.sin(this.camYaw);
      const cosC = Math.cos(this.camYaw);
      const moveX = (-sinC) * ny + (cosC) * nx;
      const moveZ = (-cosC) * ny + (-sinC) * nx;

      // Anında ve seri dönüş (yürürken aynı anda döner, 180° <= 0,20 sn)
      const targetFacing = Math.atan2(moveX, moveZ);
      let diff = ((targetFacing - this.characterGroup.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = turnRate * dt;
      this.characterGroup.rotation.y += Math.max(-maxTurn, Math.min(maxTurn, diff));

      // Anında tepkili, kaymasız hareket (deltaTime tabanlı, tüm FPS'lerde aynı hız)
      const moveSpeed = (running ? runSpeed : walkSpeed) * mag;
      this._currentSpeed = moveSpeed;
      const stepX = moveX * moveSpeed * dt;
      const stepZ = moveZ * moveSpeed * dt;
      const bnd = this.parkLayout?.bounds || { minX: -44, maxX: 44, minZ: -44, maxZ: 44 };
      const tryX = THREE.MathUtils.clamp(cur.x + stepX, bnd.minX + 3, bnd.maxX - 3);
      const tryZ = THREE.MathUtils.clamp(cur.z + stepZ, bnd.minZ + 3, bnd.maxZ - 3);

      const prevX = cur.x;
      const prevZ = cur.z;
      const hitX = this._collidesAt(tryX, cur.z);
      const hitZ = this._collidesAt(cur.x, tryZ);
      if (!hitX) cur.x = tryX;
      if (!hitZ) cur.z = tryZ;
      // Karakter daima arazi eğimine/park zeminine tam otursun (uçma veya zemine batma yok!)
      const groundY = this.parkLayout ? 0.14 : (window.MirasEnvTex?.getHeight ? window.MirasEnvTex.getHeight(cur.x, cur.z, this.progress.zone || "divrigi") : 0);
      cur.y = groundY;
      movedDist = Math.hypot(cur.x - prevX, cur.z - prevZ);
      blocked = hitX && hitZ;
      this.progress.pos = { x: Number(cur.x.toFixed(2)), z: Number(cur.z.toFixed(2)) };

      // Yürüyüş/koşma animasyonunu gerçek hıza göre senkronize et
      if (blocked || movedDist < 0.0005) {
        this.playAnim("idle", 1.0);
        this._stepTimer = 0.65;
      } else {
        const isRun = running && mag > 0.35;
        const actualSpeed = movedDist / Math.max(dt, 0.001);
        const animScale = THREE.MathUtils.clamp(
          actualSpeed / (isRun ? 4.6 : 2.3),
          0.8,
          1.55
        );
        this.playAnim(isRun ? "run" : "walk", animScale);
        this._stepTimer = (this._stepTimer || 0) + dt * (isRun ? 3.2 : 2.25) * mag;
        if (this._stepTimer >= 1.0) {
          this._stepTimer -= 1.0;
          this.playFootstep(isRun);
        }
      }
    } else {
      // Tuş bırakıldığı anda sıfır kaymayla hemen dur!
      this._currentSpeed = 0;
      this._stepTimer = 0.65;
      this.playAnim("idle", 1.0);
    }

    // Yakındaki tarihî eseri bul (büyük yapılarda ayak izine göre orantılı mesafe!)
    let closest = null;
    let bestScore = Infinity;
    for (const rec of this.loadedStopMeshes) {
      const d = Math.hypot(
        this.characterGroup.position.x - rec.stop.x,
        this.characterGroup.position.z - rec.stop.z
      );
      const fp = rec.stop.parkFootprint;
      const reach = fp ? Math.max(10.5, Math.max(fp.w, fp.d) * 0.6 + 6.5) : 9.5;
      if (d < reach && d < bestScore) { bestScore = d; closest = rec; }
    }
    this.nearbyStop = closest;
    const banner = document.getElementById("mwApproachBanner");
    if (banner) {
      if (closest) {
        document.getElementById("mwApproachName").textContent = closest.stop.name;
        banner.classList.add("show");
      } else {
        banner.classList.remove("show");
      }
    }
  },

  updateCamera(dt = 0.016) {
    if (this.inspectingStop) {
      const smoothInspect = 1 - Math.exp(-16.0 * dt);
      const c = this.inspectingStop.center;
      const px = c.x + Math.sin(this.inspectYaw) * Math.cos(this.inspectPitch) * this.inspectDist;
      const py = Math.max(1.2, c.y + Math.sin(this.inspectPitch) * this.inspectDist);
      const pz = c.z + Math.cos(this.inspectYaw) * Math.cos(this.inspectPitch) * this.inspectDist;
      this.camera.position.lerp(new THREE.Vector3(px, py, pz), smoothInspect);
      this.camera.lookAt(c);
    } else {
      const p = this.characterGroup.position;
      const baseDist = this.camera.aspect < 0.85 ? this.camDist * 1.12 : this.camDist;
      const dirX = Math.sin(this.camYaw) * Math.cos(this.camPitch);
      const dirY = Math.sin(this.camPitch);
      const dirZ = Math.cos(this.camYaw) * Math.cos(this.camPitch);
      const pivot = new THREE.Vector3(p.x, p.y + 1.42, p.z);
      const safeDist = this.computeCameraSafeDist(pivot, new THREE.Vector3(dirX, 0, dirZ), baseDist);

      if (typeof this._currentCamDist !== "number") this._currentCamDist = safeDist;
      // Duvara yaklaşınca anında içeri çekil (duvar içine girmesin!), açılınca yumuşakça geri çık
      if (safeDist < this._currentCamDist) {
        this._currentCamDist = safeDist;
      } else {
        this._currentCamDist += (safeDist - this._currentCamDist) * (1 - Math.exp(-16.0 * dt));
      }

      const tx = pivot.x + dirX * this._currentCamDist;
      const tz = pivot.z + dirZ * this._currentCamDist;
      const camGround = window.MirasEnvTex?.getHeight ? window.MirasEnvTex.getHeight(tx, tz, this.progress.zone || "divrigi") : 0;
      const ty = Math.max(Math.max(p.y + 1.35, camGround + 0.9), pivot.y + dirY * this._currentCamDist);

      // Minimum gecikmeli, sallantısız ve keskin üçüncü şahıs takip
      const tightAlpha = 1 - Math.exp(-26.0 * dt);
      this.camera.position.lerp(new THREE.Vector3(tx, ty, tz), tightAlpha);
      this.camera.lookAt(p.x, p.y + 1.48, p.z);
    }
  },

  // --------------------------------------------------------------------------
  // Eser İnceleme & Etkileşim Noktaları
  // --------------------------------------------------------------------------
  triggerInteract() {
    if (this.inspectingStop) {
      this.exitInspectMode();
      return;
    }
    if (window.MirasPlaqueSystem?.tryInteractNearest?.()) {
      return;
    }
    if (this.nearbyStop) {
      this.enterInspectMode(this.nearbyStop);
    }
  },

  enterInspectMode(rec) {
    this.inspectingStop = rec;
    this.inspectYaw = rec.stop.rotY || 0;
    this.inspectPitch = 0.28;
    this.inspectDist = Math.max(8, Math.max(rec.size.x, rec.size.y) * 1.45);
    this.hintLevel = 0;

    if (!this.progress.visitedStops.includes(rec.stop.id)) {
      this.progress.visitedStops.push(rec.stop.id);
      this.saveProgress();
    }
    // 13 bağımsız sesli keşif noktası varsa (ör. 01 Divriği) yeni sistemi bağla
    if (window.KesifNoktalariSistemi?.hasDataset?.(rec.stop.id)) {
      this.playAnim("inspect", 1.0);
      window.EserBilgiPaneli?.close?.();
      window.KesifNoktalariSistemi.mountForStop(this, rec);
      this.showGuideToast(`${rec.stop.name} üzerindeki 13 sesli keşif noktasına tıklayarak bilgileri eksiksiz dinleyebilirsin!`);
      document.getElementById("mwExitInspectBtn").style.display = "inline-flex";
      this.updateHUD();
      return;
    }

    // Doğrulanmış literatür bilgi noktaları varsa model üzerinde onları göster
    const rich = window.EserBilgiPaneli?.getRecord?.(rec.stop.id);
    if (rich?.modelBilgiNoktalari?.length) {
      rec.stop._origHotspots = rec.stop._origHotspots || rec.stop.hotspots;
      rec.stop.hotspots = rich.modelBilgiNoktalari.map((p) => ({
        id: p.id,
        name: p.name,
        desc: `${p.desc} ${p.purpose ? "Amaç: " + p.purpose : ""} ${p.artisticImportance ? "Önem: " + p.artisticImportance : ""}`.trim(),
        normPos: p.normPos,
        kind: p.kind || "detail"
      }));
    }
    this.playAnim("inspect", 1.0);
    this.renderStopHotspots(rec);
    if (rich && window.EserBilgiPaneli?.open) {
      const mode = window.MirasJourney?.getAudioModeForDuration?.(window.MirasJourney?.state?.durationMinutes) || "kisa";
      window.EserBilgiPaneli.open(rec.stop.id, { audioMode: mode === "detayli" ? "detayli" : "kisa", allowAutoPlay: false });
      // Sonraki eserin sesini arka planda hafifçe ön-hazırla (preload=metadata)
      const zStops = this.getZoneStops(this.progress.zone) || [];
      const curIdx = zStops.findIndex((s) => s.id === rec.stop.id);
      if (curIdx >= 0 && zStops[curIdx + 1]) {
        window.EserBilgiPaneli.prefetchNext(zStops[curIdx + 1].id);
      }
    }
    this.showGuideToast(rec.stop.guideLines?.approach || `${rec.stop.name} yakından inceleniyor.`);
    document.getElementById("mwExitInspectBtn").style.display = "inline-flex";
    this.updateHUD();
  },

  exitInspectMode() {
    this.inspectingStop = null;
    this.clearHotspots();
    window.KesifNoktalariSistemi?.unmount?.();
    document.getElementById("mwExitInspectBtn").style.display = "none";
    this.updateHUD();
  },

  renderStopHotspots(rec) {
    this.clearHotspots();
    if (!this.hotspotLayer) return;
    const s = rec.size;
    const c = rec.center;
    (rec.stop.hotspots || []).forEach((hs, idx) => {
      const done = this.progress.inspectedHotspots.includes(hs.id);
      const wp = new THREE.Vector3(
        c.x + (hs.normPos?.[0] || 0) * s.x,
        Math.max(0.8, (hs.normPos?.[1] || 0.4) * s.y),
        c.z + (hs.normPos?.[2] || 0.4) * s.z
      );
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `mw-hs-dot${done ? " done" : ""}`;
      btn.textContent = done ? "✓" : String(idx + 1);
      btn.title = hs.name;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.openHotspotCard(rec.stop, hs, btn);
      });
      this.hotspotLayer.appendChild(btn);
      this.hotspotDomItems.push({ el: btn, worldPos: wp });
    });
  },

  clearHotspots() {
    if (this.hotspotLayer) this.hotspotLayer.innerHTML = "";
    this.hotspotDomItems = [];
  },

  updateHotspotPositions() {
    window.KesifNoktalariSistemi?.updatePositions?.();
    if (!this.hotspotDomItems.length) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const v = new THREE.Vector3();
    this.hotspotDomItems.forEach((item) => {
      v.copy(item.worldPos).project(this.camera);
      if (v.z > 1 || v.z < -1) { item.el.style.display = "none"; return; }
      item.el.style.display = "flex";
      item.el.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
      item.el.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
    });
  },

  openHotspotCard(stop, hs, btnEl) {
    if (!this.progress.inspectedHotspots.includes(hs.id)) {
      this.progress.inspectedHotspots.push(hs.id);
      this.progress.collectedEvidence.push(`${stop.name} — ${hs.name}`);
      if (btnEl) { btnEl.classList.add("done"); btnEl.textContent = "✓"; }
      // İlgili find_hotspot görevini tamamla
      const q = (stop.quests || []).find((x) => x.type === "find_hotspot" && x.targetHotspotId === hs.id);
      if (q && !this.progress.completedQuests.includes(q.id)) {
        this.completeQuest(stop, q);
      }
      this.saveProgress();
      this.updateHUD();
    }

    const body = document.getElementById("mwInfoModalBody");
    document.getElementById("mwInfoModalTitle").textContent = `${stop.name} — ${hs.name}`;
    const audioUrl = hs.audioUrl || (window.AudioTracks ? window.AudioTracks.getMonumentUrl(stop.id) : "");
    body.innerHTML = `
      ${hs.img ? `<img src="${hs.img}" alt="${hs.name}" style="width:100%;max-height:200px;object-fit:cover;border-radius:10px;margin-bottom:10px;" onerror="this.style.display='none'">` : ""}
      <p style="font-size:14px;line-height:1.55;margin:0 0 10px;">${hs.desc || ""}</p>
      <div style="font-size:12px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:10px;">
        <strong>Kaynak:</strong> ${hs.source || "Atlas Araştırma Verisi"}<br>
        <strong>İlgili Atlas:</strong> ${hs.atlasPage || "Tarihi Eserler Atlası"}
      </div>
      ${audioUrl ? `<audio controls src="${audioUrl}" style="width:100%;margin-bottom:10px;"></audio>` : `<div style="font-size:12px;color:#9a3412;margin-bottom:10px;">Bu bölüm için ses kaydı henüz eklenmedi.</div>`}
      <button type="button" class="mw-pill-btn primary" onclick="SivasApp.switchTab('tab-map')">
        <i class="fa-solid fa-book-open"></i> Atlas Bölümünde İncele
      </button>
    `;
    document.getElementById("mwInfoModal").classList.add("open");
  },

  // --------------------------------------------------------------------------
  // Görevler, 3 Kademeli İpucu & Keşif Mühürleri
  // --------------------------------------------------------------------------
  getActiveStop() {
    if (this.inspectingStop) return this.inspectingStop.stop;
    if (this.nearbyStop) return this.nearbyStop.stop;
    const list = this.getZoneStops(this.progress.zone);
    return list.find((s) => !this.progress.earnedStamps.includes(s.id)) || list[0] || null;
  },

  getNextQuest(stop) {
    if (!stop) return null;
    let qs = stop.quests || [];
    if (!qs.length && window.MirasJourney) {
      qs = window.MirasJourney.getQuestsForMonument(stop);
      stop.quests = qs;
    }
    return qs.find((q) => !this.progress.completedQuests.includes(q.id)) || null;
  },

  completeQuest(stop, q) {
    if (!this.progress.completedQuests.includes(q.id)) {
      this.progress.completedQuests.push(q.id);
    }
    const allDone = (stop.quests || []).every((x) => this.progress.completedQuests.includes(x.id));
    if (allDone && !this.progress.earnedStamps.includes(stop.id)) {
      this.progress.earnedStamps.push(stop.id);
      this.showGuideToast(stop.guideLines?.complete || `Tebrikler! ${stop.name} keşif mührünü kazandın.`);
    }
    this.saveProgress();
    this.updateHUD();
  },

  openActiveQuestModal() {
    const stop = this.getActiveStop();
    const q = this.getNextQuest(stop);
    if (!stop || !q) {
      this.showGuideToast("Bu duraktaki tüm görevler tamamlandı! Sıradaki esere geçebilirsin.");
      return;
    }
    if (q.type === "find_hotspot") {
      this.showGuideToast(`Görev: ${q.prompt}`);
      return;
    }
    const body = document.getElementById("mwInfoModalBody");
    document.getElementById("mwInfoModalTitle").textContent = `${stop.name} — ${q.title}`;
    body.innerHTML = `
      <p style="font-size:14.5px;font-weight:600;margin:0 0 12px;">${q.prompt}</p>
      <div id="mwQuestOptions"></div>
      <div id="mwQuestFeedback" style="font-size:13px;font-weight:700;margin-top:8px;"></div>
    `;
    const optWrap = document.getElementById("mwQuestOptions");
    const fb = document.getElementById("mwQuestFeedback");
    (q.options || []).forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mw-option-btn";
      btn.textContent = opt;
      btn.addEventListener("click", () => {
        const correct = q.type === "period_match" ? opt === q.answer : idx === q.answerIndex;
        if (correct) {
          fb.style.color = "#047857";
          fb.textContent = "Harika! Doğru yanıtladın ve görev tamamlandı.";
          if (q.type === "scenario") this.progress.protectionNotes.push(`${stop.name}: ${opt}`);
          this.completeQuest(stop, q);
          setTimeout(() => document.getElementById("mwInfoModal").classList.remove("open"), 900);
        } else {
          fb.style.color = "#b45309";
          fb.textContent = "Tekrar deneyebilirsin! İpucu butonuna basarak rehberden destek al.";
        }
      });
      optWrap.appendChild(btn);
    });
    document.getElementById("mwInfoModal").classList.add("open");
  },

  showNextHint() {
    const stop = this.getActiveStop();
    const q = this.getNextQuest(stop);
    if (!q || !q.hints || !q.hints.length) {
      this.showGuideToast("Mevcut görev için ek ipucu bulunmuyor. Haritadan sonraki durağı takip edebilirsin.");
      return;
    }
    const idx = Math.min(this.hintLevel, q.hints.length - 1);
    this.showGuideToast(`İpucu ${idx + 1}/${q.hints.length}: ${q.hints[idx]}`);
    this.hintLevel = (this.hintLevel + 1) % q.hints.length;
  },

  // --------------------------------------------------------------------------
  // Mini Harita, Pasaport, HUD & Rehber
  // --------------------------------------------------------------------------
  drawMinimap(force = false) {
    const cvs = document.getElementById("mwMinimapCanvas");
    if (!cvs) return;
    // Mini harita yeniden boyutlandırma (sadece boyut değişirse — 60×/sn GPU bitmap tahsisini bitirir!)
    const w = 220;
    const h = 220;
    if (cvs.width !== w || cvs.height !== h) {
      cvs.width = w;
      cvs.height = h;
      force = true;
    }
    const pxRaw = this.characterGroup ? this.characterGroup.position.x : 0;
    const pzRaw = this.characterGroup ? this.characterGroup.position.z : 0;
    const yawRaw = this.characterGroup ? this.characterGroup.rotation.y : 0;
    const stateKey = `${this.progress.zone}|${Math.round(pxRaw * 2)}|${Math.round(pzRaw * 2)}|${Math.round(yawRaw * 10)}|${this.progress.earnedStamps.length}`;
    if (!force && stateKey === this._lastMmState) return;
    this._lastMmState = stateKey;

    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "#1a2921";
    ctx.fillRect(0, 0, w, h);

    let toX, toY, scale;
    if (this.parkLayout) {
      const b = this.parkLayout.bounds;
      const pad = 12;
      const sx = (w - pad * 2) / Math.max(40, b.w);
      const sz = (h - pad * 2) / Math.max(40, b.d);
      scale = Math.min(sx, sz);
      toX = (x) => w / 2 + (x - b.cx) * scale;
      toY = (z) => h / 2 + (z - b.cz) * scale;

      // Gerçek yol ağı (12 m ana / 7 m yan)
      this.parkLayout.roads.forEach((r) => {
        ctx.strokeStyle = r.kind === "main" ? "#94a3b8" : "#64748b";
        ctx.lineWidth = Math.max(2, r.width * scale);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(toX(r.x1), toY(r.z1));
        ctx.lineTo(toX(r.x2), toY(r.z2));
        ctx.stroke();
      });
      // Meydanlar
      this.parkLayout.plazas.forEach((p) => {
        ctx.fillStyle = p.isStart ? "rgba(251,191,36,0.38)" : "rgba(203,213,225,0.45)";
        const pw = Math.max(5, p.w * scale);
        const pd = Math.max(5, p.d * scale);
        ctx.fillRect(toX(p.cx) - pw / 2, toY(p.cz) - pd / 2, pw, pd);
      });
      // Gerçek A* gezi rotası çizgisi
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      (this.parkLayout.routePolylines || []).forEach((seg, si) => {
        (seg.points || []).forEach((pt, pi) => {
          if (si === 0 && pi === 0) ctx.moveTo(toX(pt.x), toY(pt.z));
          else ctx.lineTo(toX(pt.x), toY(pt.z));
        });
      });
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      scale = 2.45;
      toX = (x) => w / 2 + x * scale;
      toY = (z) => h / 2 + z * scale;
      if (this.progress.zone === "kopruler") {
        ctx.fillStyle = "#2b6f8c";
        ctx.fillRect(0, toY(-19), w, 26 * scale);
      }
      ctx.fillStyle = "#475569";
      ctx.fillRect(toX(-17), toY(-26), 34 * scale, 22 * scale);
      ctx.fillRect(toX(-3.8), toY(-14), 7.6 * scale, 38 * scale);
      if (this.progress.zone === "merkez" || this.progress.zone === "kangal" || this.progress.zone === "konaklar") {
        ctx.fillRect(toX(-26), toY(-3), 52 * scale, 5.2 * scale);
      }
      const stopsFallback = this.getZoneStops(this.progress.zone);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(toX(0), toY(20));
      stopsFallback.forEach((s) => ctx.lineTo(toX(s.x), toY(s.z)));
      ctx.lineTo(toX(0), toY(-34));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const stops = this.getZoneStops(this.progress.zone);

    // Durak noktaları (yeşil onay / altın aktif / kilitli rehberli)
    const nextStop = stops.find((s) => !this.progress.earnedStamps.includes(s.id));
    stops.forEach((s, idx) => {
      const done = this.progress.earnedStamps.includes(s.id);
      const isNext = nextStop && nextStop.id === s.id;
      const sx = toX(s.x);
      const sy = toY(s.z);
      ctx.beginPath();
      ctx.arc(sx, sy, isNext ? 8 : 6.5, 0, Math.PI * 2);
      ctx.fillStyle = done ? "#059669" : (isNext ? "#f59e0b" : "#475569");
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 8px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(done ? "✓" : String(idx + 1), sx, sy + 0.5);
    });

    // Karakter konumu + baktığı yön üçgeni
    const px = toX(this.characterGroup.position.x);
    const py = toY(this.characterGroup.position.z);
    const yaw = this.characterGroup.rotation.y;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-yaw + Math.PI);
    ctx.fillStyle = "rgba(252,211,77,0.45)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-7, -15);
    ctx.lineTo(7, -15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#c8102e";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
  },

  findMyWay() {
    const stop = this.getActiveStop();
    if (!stop) {
      this.showGuideToast("Aktif durak bulunamadı. Haritadan bir keşif bölgesi seçebilirsin.");
      return;
    }
    const px = this.characterGroup.position.x;
    const pz = this.characterGroup.position.z;
    let targetX = stop.parkEntryPoint ? stop.parkEntryPoint.x : stop.x;
    let targetZ = stop.parkEntryPoint ? stop.parkEntryPoint.z : stop.z;
    let dist = Math.round(Math.hypot(stop.x - px, stop.z - pz));
    if (this.parkLayout && window.MirasParkLayout?.findPath) {
      const path = window.MirasParkLayout.findPath(this.parkLayout, px, pz, targetX, targetZ);
      if (path.length >= 2) {
        dist = Math.round(window.MirasParkLayout.polylineLength(path));
        targetX = path[1].x;
        targetZ = path[1].z;
        // İlk segmentten aktif hedefe kadar A* rota çizgisini güncelle
        const idx = this.parkLayout.routePolylines.findIndex((seg) => seg.stopId === stop.id);
        if (idx >= 0) {
          this.parkLayout.routePolylines[idx].points = path;
          window.MirasParkLayout.drawParkRouteArrows(this, this.parkLayout);
        }
      }
    }
    const dx = targetX - px;
    const dz = targetZ - pz;
    this.characterGroup.rotation.y = Math.atan2(dx, dz);
    this.centerCameraBehindCharacter();
    this.showGuideToast(`Yönlendirme güncellendi! <strong>${stop.name}</strong> yürünebilir rota üzerinden yaklaşık <strong>${dist} m</strong> ileride. Altın renkli okları takip et.`);
  },

  updateJourneyHUD(dt) {
    const barText = document.getElementById("mwTopTargetText");
    const distPill = document.getElementById("mwTopDistPill");
    const timerPill = document.getElementById("mwTopTimerPill");
    const fixedTimer = document.getElementById("mwFixedTimer");
    const fixedVal = document.getElementById("mwFixedTimerVal");
    const stop = this.getActiveStop();
    if (stop && barText && distPill) {
      const dist = Math.round(Math.hypot(
        stop.x - this.characterGroup.position.x,
        stop.z - this.characterGroup.position.z
      ));
      barText.textContent = `${stop.order ? `${stop.order}. DURAK • ` : ""}${stop.name}`;
      distPill.style.display = "inline-block";
      distPill.textContent = `${dist} m`;
    }
    if (window.MirasJourney && this.progress.inWorld) {
      const st = window.MirasJourney.state;
      const assetsReady = (this._charReady && this._priorityStopReady) || this._forceReady;
      // İlk GLB modeller yüklenene kadar süreyi dondur (öğrenci yüklemede 0 sn kaybeder!)
      if (!assetsReady && !st.timerPaused && st.remainingSeconds > 0 && st.routeStarted) {
        st.endTimestampMs = Date.now() + st.remainingSeconds * 1000;
      } else if (!st.timerPaused && st.endTimestampMs > 0) {
        st.remainingSeconds = Math.max(0, (st.endTimestampMs - Date.now()) / 1000);
      } else if (!st.timerPaused && st.remainingSeconds > 0 && st.routeStarted) {
        st.endTimestampMs = Date.now() + st.remainingSeconds * 1000;
      }

      if (!st.warn5Shown && st.remainingSeconds <= 300 && st.remainingSeconds > 60) {
        st.warn5Shown = true;
        this.showGuideToast("Gezinin tamamlanmasına 5 dakika kaldı!");
      }
      if (!st.warn1Shown && st.remainingSeconds <= 60 && st.remainingSeconds > 0) {
        st.warn1Shown = true;
        this.showGuideToast("Son 1 dakika! Keşiflerini tamamlamayı unutma!");
      }
      if (st.routeStarted && !st.timerPaused && st.remainingSeconds <= 0 && !st.timerEndedShown) {
        st.timerEndedShown = true;
        st.timerPaused = true;
        window.MirasJourney.saveState();
        window.MirasJourney.openTimeUpModal(this.progress, false);
      }

      const formatted = window.MirasJourney.formatClock(st.remainingSeconds);
      if (timerPill) timerPill.style.display = "none";
      if (fixedTimer && fixedVal) {
        fixedTimer.style.display = "block";
        fixedVal.textContent = formatted;
        fixedTimer.classList.toggle("warn5", st.remainingSeconds <= 300 && st.remainingSeconds > 60);
        fixedTimer.classList.toggle("warn1", st.remainingSeconds <= 60);
        fixedTimer.classList.toggle("blink", st.remainingSeconds <= 10 && st.remainingSeconds > 0 && !st.timerPaused);
      }
    } else if (fixedTimer) {
      fixedTimer.style.display = "none";
    }
  },

  updateOffscreenIndicator() {
    const el = document.getElementById("mwOffscreenArrow");
    const lbl = document.getElementById("mwOffscreenLabel");
    if (!el || !this.camera || !this.progress.inWorld || this.inspectingStop) {
      if (el) el.style.display = "none";
      return;
    }
    const stop = this.getActiveStop();
    if (!stop) { el.style.display = "none"; return; }
    const v = new THREE.Vector3(stop.x, 3.0, stop.z).project(this.camera);
    const inFront = v.z >= -1 && v.z <= 1;
    const onScreen = inFront && Math.abs(v.x) < 0.88 && Math.abs(v.y) < 0.85;
    if (onScreen) { el.style.display = "none"; return; }

    let sx = v.x;
    let sy = v.y;
    if (!inFront) { sx = -sx; sy = -sy; }
    const ang = Math.atan2(sy, sx);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const rx = Math.max(70, Math.min(w - 70, w / 2 + Math.cos(ang) * (w * 0.42)));
    const ry = Math.max(78, Math.min(h - 110, h / 2 - Math.sin(ang) * (h * 0.36)));
    el.style.display = "flex";
    el.style.left = `${rx}px`;
    el.style.top = `${ry}px`;
    el.style.transform = "translate(-50%, -50%)";
    if (lbl) lbl.textContent = stop.name.slice(0, 18);
  },

  initJourneyWizard() {
    if (!window.MirasJourney) return;
    window.MirasJourney.loadState();
    const st = window.MirasJourney.state;

    const resumeBtn = document.getElementById("mwResumeBtn");
    if (resumeBtn && (this.progress.inWorld || (this.progress.visitedStops || []).length > 0)) {
      resumeBtn.style.display = "inline-flex";
    }

    const renderWizard = () => {
      const catGrid = document.getElementById("mwCategoryGrid");
      const durRow = document.getElementById("mwDurationRow");
      const prevBox = document.getElementById("mwRoutePreviewBox");
      const statsEl = document.getElementById("mwPlanStats");
      const warnEl = document.getElementById("mwPlanWarn");
      const badgeEl = document.getElementById("mwPlanModeBadge");
      const customInp = document.getElementById("mwCustomMinutes");
      if (!catGrid || !durRow || !prevBox) return;

      const cats = window.MirasJourney.getCategories(this.progress.earnedStamps || []);
      const allNonAllKeys = cats.filter((c) => c.key !== "ALL").map((c) => c.key);

      catGrid.innerHTML = cats.map((c) => {
        const sel = st.selectedCategories.includes(c.key);
        const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
        return `<button type="button" class="mw-cat-card${sel ? " selected" : ""}" data-cat="${c.key}">
          <span class="mw-cat-check"><i class="fa-solid fa-check"></i></span>
          <div>
            <div class="mw-cat-title"><i class="fa-solid ${c.icon}"></i> ${c.title}</div>
            <div class="mw-cat-meta">${c.done}/${c.total} eser tamamlandı</div>
          </div>
          <div class="mw-cat-prog"><i style="width:${pct}%"></i></div>
        </button>`;
      }).join("");
      catGrid.querySelectorAll("[data-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const k = btn.getAttribute("data-cat");
          if (k === "ALL") {
            st.selectedCategories = ["ALL"];
          } else {
            st.selectedCategories = st.selectedCategories.filter((x) => x !== "ALL");
            if (st.selectedCategories.includes(k)) {
              st.selectedCategories = st.selectedCategories.filter((x) => x !== k);
            } else {
              st.selectedCategories.push(k);
            }
          }
          window.MirasJourney.saveState();
          renderWizard();
        });
      });

      const route = window.MirasJourney.buildRoute(st.selectedCategories, st.durationMinutes, this.progress.visitedStops || []);
      st.recommendedMinutes = route.recommendedMinutes;
      if (st.timeMode !== "manual") {
        st.durationMinutes = route.recommendedMinutes;
      }
      st.routeStopIds = route.stops.map((m) => m.id);
      if (customInp) customInp.value = st.timeMode === "manual" ? String(st.durationMinutes) : "";

      if (badgeEl) {
        badgeEl.textContent = st.timeMode === "manual" ? "Manuel Süre" : "Otomatik Süre";
        badgeEl.classList.toggle("manual", st.timeMode === "manual");
      }

      const selTypeCount = st.selectedCategories.includes("ALL") ? allNonAllKeys.length : st.selectedCategories.length;
      if (statsEl) {
        statsEl.innerHTML = `
          <div class="mw-plan-stat"><span>Seçilen Eser Türü</span><strong>${selTypeCount}</strong></div>
          <div class="mw-plan-stat"><span>Toplam Benzersiz Eser</span><strong>${route.stops.length}</strong></div>
          <div class="mw-plan-stat"><span>Önerilen Süre</span><strong>${route.recommendedMinutes} dk</strong></div>
          <div class="mw-plan-stat"><span>Seçilen Süre</span><strong>${route.selectedMinutes} dk</strong></div>
          <div class="mw-plan-stat"><span>Eser Başına Süre</span><strong>${route.stops.length ? route.minPerStop.toFixed(1) : "0"} dk</strong></div>
          <div class="mw-plan-stat"><span>Eser Başına Soru</span><strong>${route.questionsPerStop} soru</strong></div>
          <div class="mw-plan-stat" style="grid-column:1 / -1;"><span>Toplam Soru Sayısı</span><strong>${route.totalTasks} soru</strong></div>
        `;
      }

      if (warnEl) {
        if (route.stops.length > 0 && route.isShort) {
          warnEl.style.display = "block";
          warnEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Seçtiğin eserleri ayrıntılı incelemek için süren kısa olabilir. Süreni artırabilir veya daha az eser seçebilirsin.`;
        } else {
          warnEl.style.display = "none";
        }
      }

      durRow.innerHTML = window.MirasJourney.PRESET_MINUTES.map((m) => {
        const act = st.timeMode === "manual" && Number(st.durationMinutes) === m;
        return `<button type="button" class="mw-dur-btn${act ? " active" : ""}" data-min="${m}">${m} dk</button>`;
      }).join("");
      durRow.querySelectorAll("[data-min]").forEach((btn) => {
        btn.addEventListener("click", () => {
          st.timeMode = "manual";
          st.durationMinutes = Number(btn.getAttribute("data-min"));
          window.MirasJourney.saveState();
          renderWizard();
        });
      });

      const shown = route.stops.slice(0, 14);
      prevBox.innerHTML = route.stops.length
        ? shown.map((m, i) => `<span style="background:rgba(30,41,59,0.9);border:1px solid rgba(252,211,77,0.35);border-radius:999px;padding:2px 8px;font-size:10.5px;">${i + 1}. ${m.name}</span>`).join("") +
          (route.stops.length > 14 ? `<span style="color:#fcd34d;font-weight:700;font-size:10.5px;">+${route.stops.length - 14} eser daha ("Tam Liste")</span>` : "")
        : `<span style="color:#94a3b8;">Lütfen sol taraftan en az bir eser türü seçin.</span>`;
      this._latestPlannedStops = route.stops;
    };

    const entryCard = document.querySelector(".mw-entry-card");
    const s1 = document.getElementById("mwWizardStep1");
    const s2 = document.getElementById("mwWizardStep2");
    document.getElementById("mwBtnNextWizard")?.addEventListener("click", () => {
      if (s1) s1.style.display = "none";
      if (s2) s2.style.display = "flex";
      entryCard?.classList.add("is-planner-full");
      renderWizard();
    });
    document.getElementById("mwBtnBackWizard")?.addEventListener("click", () => {
      if (s2) s2.style.display = "none";
      if (s1) s1.style.display = "block";
      entryCard?.classList.remove("is-planner-full");
    });
    document.getElementById("mwBtnSelectAllCats")?.addEventListener("click", () => {
      st.selectedCategories = ["ALL"];
      window.MirasJourney.saveState();
      renderWizard();
    });
    document.getElementById("mwBtnClearCats")?.addEventListener("click", () => {
      st.selectedCategories = [];
      window.MirasJourney.saveState();
      renderWizard();
    });
    document.getElementById("mwBtnSub5")?.addEventListener("click", () => {
      st.timeMode = "manual";
      st.durationMinutes = Math.max(1, Number(st.durationMinutes || 10) - 5);
      window.MirasJourney.saveState();
      renderWizard();
    });
    document.getElementById("mwBtnAdd5")?.addEventListener("click", () => {
      st.timeMode = "manual";
      st.durationMinutes = Math.min(480, Number(st.durationMinutes || 10) + 5);
      window.MirasJourney.saveState();
      renderWizard();
    });
    document.getElementById("mwCustomMinutes")?.addEventListener("change", (e) => {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val) && val > 0) {
        st.timeMode = "manual";
        st.durationMinutes = Math.min(480, val);
        window.MirasJourney.saveState();
        renderWizard();
      }
    });
    document.getElementById("mwBtnAutoTime")?.addEventListener("click", () => {
      st.timeMode = "auto";
      st.durationMinutes = st.recommendedMinutes || 0;
      window.MirasJourney.saveState();
      renderWizard();
    });
    document.getElementById("mwBtnExpandRoute")?.addEventListener("click", () => {
      const list = this._latestPlannedStops || [];
      const body = document.getElementById("mwInfoModalBody");
      const title = document.getElementById("mwInfoModalTitle");
      if (!body || !title) return;
      title.textContent = `Tam Rota Ön İzlemesi (${list.length} Eser)`;
      body.innerHTML = `<ol style="margin:0;padding-left:20px;line-height:1.7;font-size:13.5px;">${list.map((m) => `<li><strong>${m.name}</strong> — ${m.district} (${m.type})</li>`).join("")}</ol>`;
      document.getElementById("mwInfoModal").classList.add("open");
    });
    document.getElementById("mwHubFullscreenBtn")?.addEventListener("click", () => this.toggleFullscreen());
    document.getElementById("mwBtnRefreshRoute")?.addEventListener("click", renderWizard);
    document.getElementById("mwBtnLaunchRoute")?.addEventListener("click", () => {
      if (!st.routeStopIds.length) {
        this.showGuideToast("Başlamak için en az bir eser türü seçin.");
        return;
      }
      const mins = Math.max(1, Number(st.durationMinutes || st.recommendedMinutes || 20));
      st.durationMinutes = mins;
      st.remainingSeconds = mins * 60;
      st.endTimestampMs = Date.now() + st.remainingSeconds * 1000;
      st.timerPaused = false;
      st.timerEndedShown = false;
      st.warn5Shown = false;
      st.warn1Shown = false;
      st.routeStarted = true;
      window.MirasJourney.saveState();
      this.progress.inWorld = true;
      this.saveProgress();
      entryCard?.classList.remove("is-planner-full");
      document.getElementById("mwEntryOverlay").style.display = "none";
      this.buildZoneWorld(this.progress.zone || "divrigi", false);
      this.loadCharacter(this.progress.character || "eren");
      this.showGuideToast("Merhaba! Sivas'ın tarihî eserlerini birlikte keşfedeceğiz. Gezi haritamızı inceleyelim ve yönlendirme işaretlerini takip ederek ilk eserimize ulaşalım.");
    });

    // Sağ üst sayaç öğretmen kontrolleri
    document.getElementById("mwBtnTimerToggle")?.addEventListener("click", () => {
      st.timerPaused = !st.timerPaused;
      if (st.timerPaused) {
        st.remainingSeconds = Math.max(0, (st.endTimestampMs - Date.now()) / 1000);
      } else {
        st.endTimestampMs = Date.now() + st.remainingSeconds * 1000;
      }
      const ic = document.querySelector("#mwBtnTimerToggle i");
      if (ic) ic.className = st.timerPaused ? "fa-solid fa-play" : "fa-solid fa-pause";
      window.MirasJourney.saveState();
    });
    document.getElementById("mwBtnTimerAdd5")?.addEventListener("click", () => {
      window.MirasJourney.addExtraSeconds(300);
      this.showGuideToast("Gezi süresine +5 dakika eklendi.");
    });
    document.getElementById("mwBtnTimerAdd10")?.addEventListener("click", () => {
      window.MirasJourney.addExtraSeconds(600);
      this.showGuideToast("Gezi süresine +10 dakika eklendi.");
    });
    document.getElementById("mwBtnTimerEnd")?.addEventListener("click", () => {
      st.timerPaused = true;
      window.MirasJourney.saveState();
      window.MirasJourney.openTimeUpModal(this.progress, true);
    });
    resumeBtn?.addEventListener("click", () => {
      this.progress.inWorld = true;
      this.saveProgress();
      document.getElementById("mwEntryOverlay").style.display = "none";
      this.loadCharacter(this.progress.character || "eren");
    });

    // Hub modal kısayolları
    document.getElementById("mwHubPassportBtn")?.addEventListener("click", () => this.openPassport());
    document.getElementById("mwHubBadgesBtn")?.addEventListener("click", () => window.MirasJourney.openBadgesModal(this.progress));
    document.getElementById("mwHubCertBtn")?.addEventListener("click", () => window.MirasJourney.openCertificateModal(this.progress));
    document.getElementById("mwHubTutorialBtn")?.addEventListener("click", () => window.MirasJourney.openTutorialModal());
    document.getElementById("mwBtnFindWay")?.addEventListener("click", () => this.findMyWay());
    document.getElementById("mwBtnBottomReturn")?.addEventListener("click", () => this.returnToRoute());
    document.getElementById("mwBtnQuickSave")?.addEventListener("click", () => {
      this.saveProgress();
      if (window.MirasJourney) window.MirasJourney.saveState();
      this.showGuideToast("İlerlemen, konumun ve kalan süren kaydedildi.");
    });
    document.getElementById("mwBtnExitGame")?.addEventListener("click", () => {
      this.saveProgress();
      if (window.MirasJourney) window.MirasJourney.saveState();
      if (s2) s2.style.display = "none";
      if (s1) s1.style.display = "block";
      document.getElementById("mwEntryOverlay").style.display = "flex";
    });
  },

  toggleMinimapExpand() {
    document.getElementById("mwMinimapBox")?.classList.toggle("expanded");
  },

  guideToNextStop() {
    const stops = this.getZoneStops(this.progress.zone);
    const next = stops.find((s) => !this.progress.earnedStamps.includes(s.id)) || stops[0];
    if (!next) return;
    this.exitInspectMode();
    this.characterGroup.position.set(next.x, 0, next.z + (next.z < 0 ? 6.5 : -6.5));
    this.showGuideToast(`Sıradaki durak: ${next.name} (${next.period}).`);
  },

  returnToRoute() {
    this.exitInspectMode();
    const sp = window.MirasZones3D?.getSpawn ? window.MirasZones3D.getSpawn(this.progress.zone) : { x: 0, z: 3.5, rotY: Math.PI, camYaw: 0 };
    const sy = window.MirasEnvTex?.getHeight ? window.MirasEnvTex.getHeight(sp.x, sp.z, this.progress.zone || "divrigi") : 0;
    this.characterGroup.position.set(sp.x, sy, sp.z);
    this.characterGroup.rotation.y = sp.rotY;
    this.camYaw = sp.camYaw || 0;
    this.showGuideToast("Başlangıç meydanına ve gezi rotasına dönüldü.");
  },

  showGuideToast(msg) {
    const el = document.getElementById("mwGuideToast");
    if (!el) return;
    const nm = this.progress.character === "aybuke" ? "Aybüke" : "Eren";
    el.innerHTML = `<strong style="color:#fcd34d;">${nm}:</strong> ${msg}`;
    el.style.display = "block";
  },

  openPassport() {
    const body = document.getElementById("mwInfoModalBody");
    document.getElementById("mwInfoModalTitle").textContent = "Dijital Kültürel Miras Pasaportu";
    const nm = this.progress.character === "aybuke" ? "Aybüke" : "Eren";
    const stops = this.config.stops || [];
    const stamps = stops.filter((s) => this.progress.earnedStamps.includes(s.id));
    const plaqueReads = Array.isArray(this.progress.plaqueReadIds) ? this.progress.plaqueReadIds : [];
    const plaqueAudios = Array.isArray(this.progress.plaqueAudioDoneIds) ? this.progress.plaqueAudioDoneIds : [];
    const quizDoneIds = Array.isArray(this.progress.quizCompletedIds) ? this.progress.quizCompletedIds : [];
    const explorerBadges = Array.isArray(this.progress.explorerBadges) ? this.progress.explorerBadges : [];
    const discoveryPts = typeof this.progress.discoveryPoints === "number" ? this.progress.discoveryPoints : 0;
    const readStops = stops.filter((s) => plaqueReads.includes(s.id));
    const badgeStops = stops.filter((s) => explorerBadges.includes(s.id) || quizDoneIds.includes(s.id));
    body.innerHTML = `
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:12px;margin-bottom:12px;font-size:13px;line-height:1.7;">
        <strong>Rehber:</strong> ${nm} &bull;
        <strong>Ziyaret:</strong> ${this.progress.visitedStops.length}/${stops.length} &bull;
        <strong>Mühür:</strong> ${stamps.length} &bull;
        <strong>Görev:</strong> ${this.progress.completedQuests.length}<br>
        <strong>📖 Kitabe İncelendi:</strong> ${plaqueReads.length}/${stops.length} &bull;
        <strong>🔊 Sesli Anlatım:</strong> ${plaqueAudios.length} &bull;
        <strong>🏅 Kaşif Rozeti:</strong> ${explorerBadges.length} &bull;
        <strong>⭐ Keşif Puanı:</strong> ${discoveryPts}
      </div>
      <h4 style="margin:8px 0 6px;font-size:14px;">Kazanılan Keşif Mühürleri</h4>
      ${stamps.length ? stamps.map((s) => `<div style="padding:7px 10px;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:9px;margin-bottom:6px;font-size:13px;">✓ <strong>${s.name}</strong> (${s.district} — ${s.period})</div>`).join("") : `<p style="font-size:13px;color:#64748b;">Henüz mühür kazanılmadı. Bir eserin 3 görevini tamamlayarak mühür kazanabilirsin.</p>`}
      <h4 style="margin:12px 0 6px;font-size:14px;">Kültürel Miras Kaşifi Rozetleri (3 Soruluk Mini Keşif)</h4>
      ${badgeStops.length ? badgeStops.map((s) => `<div style="padding:6px 10px;border:1px solid #fde68a;background:#fffbeb;border-radius:9px;margin-bottom:5px;font-size:12.5px;">🏅 <strong>${s.name}</strong> — Tanıyorum ✓ • Değer Veriyorum ✓ • Koruyorum ✓</div>`).join("") : `<p style="font-size:13px;color:#64748b;">Bir eseri inceledikten sonra <strong>İncelemeyi Bitir</strong> butonuna basıp 3 soruluk mini keşfi tamamlayarak rozet kazanabilirsin.</p>`}
      <h4 style="margin:12px 0 6px;font-size:14px;">İncelenen Eser Kitabeleri (+10 puan)</h4>
      ${readStops.length ? readStops.map((s) => `<div style="padding:6px 10px;border:1px solid #fde68a;background:#fffbeb;border-radius:9px;margin-bottom:5px;font-size:12.5px;">📖 <strong>${s.name}</strong> — Kitabe İncelendi ${plaqueAudios.includes(s.id) ? "• 🔊 Sesli Anlatım Tamamlandı" : ""}</div>`).join("") : `<p style="font-size:13px;color:#64748b;">Henüz kitabe incelenmedi. Eser önündeki tanıtım kitabesine yaklaşıp <strong>E</strong> tuşuna bas veya tıkla.</p>`}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
        <button type="button" class="mw-pill-btn primary" id="mwDownloadPassportBtn"><i class="fa-solid fa-download"></i> Pasaportu İndir</button>
        <button type="button" class="mw-pill-btn" id="mwManualSaveBtn"><i class="fa-solid fa-floppy-disk"></i> İlerlemeyi Kaydet</button>
      </div>
      <p style="font-size:11px;color:#64748b;margin-top:10px;">Pasaport bir bilimsel ölçme aracı değil, öğrencinin kişisel öğrenme ürünüdür.</p>
    `;
    document.getElementById("mwInfoModal").classList.add("open");
    document.getElementById("mwDownloadPassportBtn")?.addEventListener("click", () => window.MirasWorldData.downloadPassportHTML(this.progress, this.config));
    document.getElementById("mwManualSaveBtn")?.addEventListener("click", () => {
      this.saveProgress();
      this.showGuideToast("Gezi ilerlemen ve pasaportun kaydedildi.");
    });
  },

  populateZoneSelect() {
    const sel = document.getElementById("mwZoneSelect");
    if (!sel) return;
    sel.innerHTML = window.MIRAS_DEFAULT_ZONES
      .map((z) => `<option value="${z.id}" ${z.id === this.progress.zone ? "selected" : ""}>${z.name}</option>`)
      .join("");
  },

  updateEntryUI() {
    const chosen = this.progress.character || "eren";
    document.querySelectorAll(".mw-char-card").forEach((c) => {
      c.classList.toggle("selected", c.getAttribute("data-char") === chosen);
    });
    document.querySelectorAll(".mw-mode-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-mode") === (this.progress.mode || "guided"));
    });
  },

  updateHUD() {
    const nm = this.progress.character === "aybuke" ? "Aybüke" : "Eren";
    const total = (this.config.stops || []).length;
    const nmEl = document.getElementById("mwHudCharName");
    const avEl = document.getElementById("mwHudAvatar");
    const prEl = document.getElementById("mwHudProgress");
    if (nmEl) nmEl.textContent = nm;
    if (avEl) avEl.textContent = nm.charAt(0);
    if (prEl) {
      prEl.innerHTML = `<span>Eser: ${this.progress.visitedStops.length}/${total}</span><span>Görev: ${this.progress.completedQuests.length}</span><span>Mühür: ${this.progress.earnedStamps.length}</span>`;
    }
    const stop = this.getActiveStop();
    const q = this.getNextQuest(stop);
    const qt = document.getElementById("mwQuestText");
    if (qt) {
      qt.textContent = q
        ? `${stop.name}: ${q.prompt}`
        : (stop ? `${stop.name} tamamlandı! Yeni durağa ilerle.` : "Gezi rotasından bir esere ilerle.");
    }
  },

  saveProgress() {
    if (this.characterGroup) {
      this.progress.pos = {
        x: Number(this.characterGroup.position.x.toFixed(2)),
        z: Number(this.characterGroup.position.z.toFixed(2))
      };
      this.progress.rotY = Number(this.characterGroup.rotation.y.toFixed(3));
    }
    if (typeof this.camYaw === "number") this.progress.camYaw = Number(this.camYaw.toFixed(3));
    if (typeof this.camPitch === "number") this.progress.camPitch = Number(this.camPitch.toFixed(3));
    if (typeof this.camDist === "number") this.progress.camDist = Number(this.camDist.toFixed(2));
    window.MirasWorldData.saveProgress(this.progress);
  },

  clearGroup(grp) {
    if (window.MirasPerf?.safeDisposeGroup) {
      window.MirasPerf.safeDisposeGroup(grp);
      return;
    }
    while (grp.children.length > 0) grp.remove(grp.children[0]);
  },

  bindUI() {
    document.querySelectorAll(".mw-char-card").forEach((card) => {
      card.addEventListener("click", () => {
        this.progress.character = card.getAttribute("data-char");
        this.updateEntryUI();
      });
    });
    document.querySelectorAll(".mw-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.progress.mode = btn.getAttribute("data-mode");
        this.updateEntryUI();
      });
    });
    document.getElementById("mwStartBtn")?.addEventListener("click", () => {
      const charId = this.progress.character || "eren";
      this.progress.inWorld = true;
      this.saveProgress();
      document.getElementById("mwEntryOverlay").style.display = "none";
      this.loadCharacter(charId);
    });
    document.getElementById("mwZoneSelect")?.addEventListener("change", (e) => {
      this.buildZoneWorld(e.target.value, false);
    });
    document.getElementById("mwQualitySelect")?.addEventListener("change", (e) => {
      this.applyQuality(e.target.value);
      this.buildZoneWorld(this.progress.zone || "divrigi", true);
    });
    document.getElementById("mwBtnInteract")?.addEventListener("click", () => this.triggerInteract());
    document.getElementById("mwBtnApproachInspect")?.addEventListener("click", () => this.triggerInteract());
    document.getElementById("mwExitInspectBtn")?.addEventListener("click", () => this.exitInspectMode());
    document.getElementById("mwBtnQuest")?.addEventListener("click", () => this.openActiveQuestModal());
    document.getElementById("mwBtnHint")?.addEventListener("click", () => this.showNextHint());
    document.getElementById("mwBtnPassport")?.addEventListener("click", () => this.openPassport());
    document.getElementById("mwBtnExpandMap")?.addEventListener("click", () => this.toggleMinimapExpand());
    document.getElementById("mwBtnNextStop")?.addEventListener("click", () => this.guideToNextStop());
    document.getElementById("mwBtnReturnRoute")?.addEventListener("click", () => this.returnToRoute());
    document.getElementById("mwBtnChangeChar")?.addEventListener("click", () => {
      this.progress.inWorld = false;
      this.saveProgress();
      document.getElementById("mwEntryOverlay").style.display = "flex";
    });
    document.getElementById("mwBtnFullscreen")?.addEventListener("click", () => this.toggleFullscreen());
    document.getElementById("mwBtnCenterCam")?.addEventListener("click", () => this.centerCameraBehindCharacter());
    document.getElementById("mwBtnSettings")?.addEventListener("click", () => {
      document.getElementById("mwSettingsBox")?.classList.toggle("open");
    });
    document.getElementById("mwBtnRescue")?.addEventListener("click", () => this.rescueCharacter());
    document.getElementById("mwBtnRescueMap")?.addEventListener("click", () => this.rescueCharacter());
    const savePrefs = () => {
      try { localStorage.setItem("mw_ctrl_prefs_v2", JSON.stringify(this._ctrlPrefs)); } catch (_) {}
    };
    const syncPresetBtns = (groupSel, activeVal) => {
      document.querySelectorAll(groupSel).forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-val") === activeVal);
      });
    };
    syncPresetBtns("#mwWalkPresetGroup button", this._ctrlPrefs?.walkPreset || "normal");
    syncPresetBtns("#mwCamPresetGroup button", this._ctrlPrefs?.camPreset || "normal");
    document.querySelectorAll("#mwWalkPresetGroup button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-val") || "normal";
        this._ctrlPrefs.walkPreset = val;
        syncPresetBtns("#mwWalkPresetGroup button", val);
        savePrefs();
      });
    });
    document.querySelectorAll("#mwCamPresetGroup button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-val") || "normal";
        this._ctrlPrefs.camPreset = val;
        syncPresetBtns("#mwCamPresetGroup button", val);
        savePrefs();
      });
    });
    document.getElementById("mwBtnSound")?.addEventListener("click", () => {
      this.soundMuted = !this.soundMuted;
      if (!this.soundMuted && window.MirasLivingWorld) {
        const a = window.MirasLivingWorld.ensureAudio();
        if (a?.ctx?.state === "suspended") a.ctx.resume().catch(() => {});
      }
      const btn = document.getElementById("mwBtnSound");
      if (btn) {
        const ic = btn.querySelector("i");
        if (ic) ic.className = this.soundMuted ? "fa-solid fa-volume-xmark" : "fa-solid fa-volume-high";
        btn.title = this.soundMuted ? "Çevre ve Ayak Seslerini Aç" : "Çevre ve Ayak Seslerini Kapat";
      }
    });
    document.getElementById("mwBtnBackAtlas")?.addEventListener("click", () => {
      if (window.SivasApp) window.SivasApp.switchTab("tab-map");
    });
    document.getElementById("mwBtnBottomAtlas")?.addEventListener("click", () => {
      if (window.SivasApp) window.SivasApp.switchTab("tab-map");
    });
    document.getElementById("mwBtnToggleMap")?.addEventListener("click", () => {
      const box = document.getElementById("mwMinimapBox");
      if (!box) return;
      const collapsed = box.classList.toggle("collapsed");
      if (collapsed) box.classList.remove("expanded");
      const btn = document.getElementById("mwBtnToggleMap");
      if (btn) btn.textContent = collapsed ? "Aç" : "Gizle";
    });
    document.getElementById("mwBtnToggleQuest")?.addEventListener("click", () => {
      const qb = document.getElementById("mwQuestBar");
      if (!qb) return;
      const collapsed = qb.classList.toggle("collapsed");
      const btn = document.getElementById("mwBtnToggleQuest");
      if (btn) btn.textContent = collapsed ? "Aç" : "Gizle";
    });
    document.getElementById("mwBtnToggleDpad")?.addEventListener("click", () => {
      const dp = document.getElementById("mwDpad");
      const btn = document.getElementById("mwBtnToggleDpad");
      if (!dp || !btn) return;
      const show = dp.classList.toggle("show");
      btn.classList.toggle("active", show);
      btn.setAttribute("aria-pressed", String(show));
    });
    document.getElementById("mwBtnTouchRun")?.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
    });
    document.getElementById("mwBtnTouchRun")?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.touchRun = !this.touchRun;
      const btn = document.getElementById("mwBtnTouchRun");
      if (btn) {
        btn.classList.toggle("active", this.touchRun);
        btn.setAttribute("aria-pressed", String(this.touchRun));
      }
    });
    document.getElementById("mwBtnDismissRotate")?.addEventListener("click", () => {
      document.getElementById("mwRotateHint")?.classList.add("dismissed");
    });
    document.getElementById("mwBtnCloseInfo")?.addEventListener("click", () => {
      document.getElementById("mwInfoModal").classList.remove("open");
    });
    this.initJourneyWizard();
  },

  onResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth || 800;
    const h = this.container.clientHeight || window.innerHeight || 550;
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Dikey telefonlarda ve masaüstünde önerilen 55–68° gerçekçi üçüncü şahıs görüş açısı
    this.camera.fov = aspect < 0.85 ? 68 : (aspect < 1.2 ? 62 : 58);
    this.camera.updateProjectionMatrix();
    if (window.MirasPerf?.getSettings) {
      const pRatio = window.MirasPerf.getSettings().pixelRatio;
      this.renderer.setPixelRatio(pRatio);
    } else if (this.progress?.quality === "auto" || !this.progress?.quality) {
      const isTouch = window.innerWidth < 768 || navigator.maxTouchPoints > 1;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.5));
    }
    this.renderer.setSize(w, h, false);
  },

  getPerfReport() {
    return window.MirasPerf?.getReport ? window.MirasPerf.getReport(this) : null;
  },

  animate() {
    this.animId = requestAnimationFrame(() => this.animate());
    const rawDt = this.clock.getDelta();
    const tab = document.getElementById("tab-3d");
    // Arka plan sekmesinde veya Atlas/diğer sekmeler açıkken 3B render tamamen durur!
    if (document.hidden || !tab || !tab.classList.contains("active")) return;

    const dt = Math.min(0.05, rawDt);
    const assetsReady = (this._charReady && this._priorityStopReady) || this._forceReady;
    if (this.characterMixer) this.characterMixer.update(dt);
    if (window.MirasNature3D && this._resolvedQuality !== "verylow") {
      window.MirasNature3D.updateWind(this.clock.elapsedTime);
    }
    if (window.MirasEnvTex?.updateAnimated) window.MirasEnvTex.updateAnimated(this.clock.elapsedTime);
    if (window.MirasLivingWorld) {
      window.MirasLivingWorld.update(dt, this.clock.elapsedTime);
      if (this.progress?.inWorld && this.characterGroup) {
        window.MirasLivingWorld.updateAmbientAudio(dt, this.characterGroup.position.x, this.characterGroup.position.z, !!this.soundMuted, this.progress.zone);
      }
    }
    this.updateBanners(this.clock.elapsedTime);
    this.updateMovement(dt);
    this.updateCamera(dt);
    this.updateHotspotPositions();

    // Performans yöneticisi: FPS histerezisi + mesafeye bağlı gizleme (~5 Hz)
    if (window.MirasPerf) {
      window.MirasPerf.recordFrame(dt, this, !!this.progress?.inWorld && assetsReady);
      window.MirasPerf.updateDistanceCulling(dt, this);
    }

    // HUD / Mini Harita / Ok göstergesi ~10 Hz ile sınırlı (saniyede 60 kez DOM/canvas çizimini keser!)
    this._hudTimer = (this._hudTimer || 0) + dt;
    if (this._hudTimer >= 0.1) {
      this._hudTimer = 0;
      this.updateJourneyHUD(dt);
      this.updateOffscreenIndicator();
      if (window.MirasPlaqueSystem?.update && this.characterGroup) {
        window.MirasPlaqueSystem.update(this.characterGroup.position);
      }
    }
    this._minimapTimer = (this._minimapTimer || 0) + dt;
    if (this._minimapTimer >= 0.1) {
      this._minimapTimer = 0;
      this.drawMinimap(false);
    }

    this.saveTimer += dt;
    if (this.saveTimer > 6) {
      this.saveTimer = 0;
      this.saveProgress();
      if (window.MirasJourney) window.MirasJourney.saveState();
    }
    this.renderer.render(this.scene, this.camera);
  }
};
