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
  hotspotDomItems: [],
  config: null,
  progress: null,
  nearbyStop: null,
  inspectingStop: null,
  keys: {},
  joyVec: { x: 0, y: 0 },
  touchRun: false,
  camYaw: Math.PI,
  camPitch: 0.36,
  camDist: 10.5,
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
  activeObjectUrls: [],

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
    this.applyQuality(this.progress.quality || "auto");
    this.buildZoneWorld(this.progress.zone || "merkez");
    this.bindInput();
    this.bindUI();
    this.populateZoneSelect();
    this.updateEntryUI();
    this.updateHUD();

    // Kayıtlı karakter varsa doğrudan giriş ekranında "Devam Et" olarak hazırlar
    const entry = document.getElementById("mwEntryOverlay");
    if (entry) entry.style.display = "flex";

    this.isInitialized = true;
    this.animate();
  },

  setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88b4d8);
    this.scene.fog = new THREE.FogExp2(0xd9d2c5, 0.0082);

    // Sinematik gökyüzü kubbesi ve bulutlar
    if (window.MirasPBR?.createSkyDome) {
      this.scene.add(window.MirasPBR.createSkyDome());
    }

    const w = this.container.clientWidth || 960;
    const h = this.container.clientHeight || 600;
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.2, 260);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    if ("outputColorSpace" in this.renderer && THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if ("outputEncoding" in this.renderer && THREE.sRGBEncoding) {
      this.renderer.outputEncoding = THREE.sRGBEncoding;
    }
    this.container.appendChild(this.renderer.domElement);

    if (THREE.PMREMGenerator && THREE.RoomEnvironment) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      } catch (_) {}
    }

    // Sinematik Anadolu gün ışığı (sıcak güneş + yumuşak mavi gökyüzü dolgu ışığı)
    const hemi = new THREE.HemisphereLight(0xcbe2fa, 0x8f7c60, 0.78);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe9c7, 1.75);
    sun.position.set(32, 40, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 140;
    const sc = 48;
    sun.shadow.camera.left = -sc;
    sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc;
    sun.shadow.camera.bottom = -sc;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);
    this.sunLight = sun;

    const rim = new THREE.DirectionalLight(0x9ec5eb, 0.45);
    rim.position.set(-28, 18, -24);
    this.scene.add(rim);

    this.envGroup = new THREE.Group();
    this.stopsGroup = new THREE.Group();
    this.routeGroup = new THREE.Group();
    this.characterGroup = new THREE.Group();
    this.scene.add(this.envGroup, this.routeGroup, this.stopsGroup, this.characterGroup);

    window.addEventListener("resize", () => this.onResize());
  },

  applyQuality(mode) {
    this.progress.quality = mode;
    let level = mode;
    if (mode === "auto") {
      const mobile = window.innerWidth < 768 || navigator.maxTouchPoints > 1;
      level = mobile ? "low" : "high";
    }
    if (level === "low") {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.scene.fog.near = 36;
      this.scene.fog.far = 85;
    } else if (level === "medium") {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
      this.renderer.shadowMap.enabled = true;
      this.scene.fog.near = 46;
      this.scene.fog.far = 110;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.scene.fog.near = 56;
      this.scene.fog.far = 140;
    }
    this.saveProgress();
  },

  // --------------------------------------------------------------------------
  // Temsili Tarihî Keşif Çevresi (Taş Meydan, Yollar, Ağaçlar, Banklar, Levhalar)
  // --------------------------------------------------------------------------
  async buildZoneWorld(zoneId) {
    this.progress.zone = zoneId;
    this.clearGroup(this.envGroup);
    this.clearGroup(this.stopsGroup);
    this.clearGroup(this.routeGroup);
    this.loadedStopMeshes = [];
    this.colliders = [];
    this.clearHotspots();

    // 1. Doğal Anadolu Çayır & Toprak Zemin (PBR Dokulu — Plastik Düz Yeşil Yok!)
    const gTex = window.MirasPBR ? window.MirasPBR.getNaturalGround(22, 22) : null;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({
        map: gTex?.map || null,
        color: gTex ? 0xffffff : 0x737d57,
        roughness: 0.96,
        metalness: 0.02
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.envGroup.add(ground);

    // 2. Gerçekçi Kesme Taş Meydan (Base Color + Bump PBR)
    const pTex = window.MirasPBR ? window.MirasPBR.getStonePlaza(9, 9) : null;
    const plazaMat = new THREE.MeshStandardMaterial({
      map: pTex?.map || null,
      bumpMap: pTex?.bumpMap || null,
      bumpScale: 0.06,
      color: pTex ? 0xffffff : 0xd0c2ab,
      roughness: 0.86,
      metalness: 0.04
    });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.6, 0.14, 64), plazaMat);
    plaza.position.y = 0.03;
    plaza.receiveShadow = true;
    this.envGroup.add(plaza);

    // Geleneksel taş bordür çemberi
    const borderMat = new THREE.MeshStandardMaterial({ color: 0x8b7e6b, roughness: 0.88 });
    const border = new THREE.Mesh(new THREE.TorusGeometry(15.9, 0.24, 8, 64), borderMat);
    border.rotation.x = Math.PI / 2;
    border.position.y = 0.09;
    border.receiveShadow = true;
    this.envGroup.add(border);

    // Meydan ortası zarif bronz-turkuaz Selçuklu yıldız madalyon
    const medOuter = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.52, metalness: 0.45 })
    );
    medOuter.rotation.x = -Math.PI / 2;
    medOuter.position.y = 0.11;
    const medInner = new THREE.Mesh(
      new THREE.RingGeometry(1.7, 2.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.42, metalness: 0.2 })
    );
    medInner.rotation.x = -Math.PI / 2;
    medInner.position.y = 0.115;
    this.envGroup.add(medOuter, medInner);

    // Uzak planda Anadolu tepe/dağ silüeti (boş ufuk çizgisi görünmesin!)
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x8c8a79, roughness: 0.98 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const dist = 92 + (i % 3) * 14;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(28 + (i % 4) * 8, 16 + (i % 3) * 9, 10), hillMat);
      hill.position.set(Math.cos(a) * dist, 5.5, Math.sin(a) * dist);
      this.envGroup.add(hill);
    }

    // 3. İsteğe bağlı özel yüklenmiş çevre .glb modeli (Yönetim Panelinden)
    const customEnvBlob = await window.MirasAssetDB.getBlob("env_glb");
    if (customEnvBlob && this.gltfLoader) {
      const url = URL.createObjectURL(customEnvBlob);
      this.activeObjectUrls.push(url);
      this.gltfLoader.load(url, (gltf) => {
        gltf.scene.traverse((c) => {
          if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; }
        });
        this.envGroup.add(gltf.scene);
      });
    }

    // 4. Ağaçlar, Banklar, Fenerler (meydan çevresinde doğal düzen)
    const treePos = [
      [-15, 4], [15, 4], [-17, -24], [17, -24], [-34, 0], [34, 0],
      [-12, 30], [12, 30], [-30, 22], [30, 22], [0, -34]
    ];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4d7c4f, roughness: 0.85 });
    treePos.forEach(([x, z]) => {
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.2, 8), trunkMat);
      trunk.position.y = 1.1;
      trunk.castShadow = true;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 0), leafMat);
      crown.position.y = 3.1;
      crown.castShadow = true;
      t.add(trunk, crown);
      t.position.set(x, 0, z);
      this.envGroup.add(t);
    });

    // Oturma bankları (dinlenme ve gözlem alanları)
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x9c8970, roughness: 0.85 });
    [[-9, 6, 0.6], [9, 6, -0.6], [-8, -8, -0.7], [8, -8, 0.7]].forEach(([x, z, ry]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.65), benchMat);
      b.position.set(x, 0.24, z);
      b.rotation.y = ry;
      b.castShadow = true;
      b.receiveShadow = true;
      this.envGroup.add(b);
    });

    // Tarihî fener direkleri
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.5 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    [[-11, -2], [11, -2], [0, -10], [0, 14]].forEach(([x, z]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8), poleMat);
      pole.position.set(x, 1.6, z);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), lampMat);
      lamp.position.set(x, 3.3, z);
      this.envGroup.add(pole, lamp);
    });

    // 5. Bölgedeki Durakları ve Gezi Güzergâhını Oluştur
    const zoneStops = this.getZoneStops(zoneId);
    this.buildRoutePaths(zoneStops);
    zoneStops.forEach((stop) => this.buildStopNode(stop));

    // Karakter konumu sıfırla (ilk girişte meydan merkezi)
    if (!this.progress.pos || this.progress.zone !== zoneId) {
      this.characterGroup.position.set(0, 0, 8);
    } else {
      this.characterGroup.position.set(this.progress.pos.x || 0, 0, this.progress.pos.z || 8);
    }
    this.updateHUD();
    this.saveProgress();
  },

  getZoneStops(zoneId) {
    return (this.config.stops || [])
      .filter((s) => (s.zone || "merkez") === zoneId && s.published !== false)
      .sort((a, b) => (a.order || 99) - (b.order || 99));
  },

  buildRoutePaths(stops) {
    // Gerçekçi Arnavut Kaldırımı Taş Yol + İnce Altın/Bronz Rota Çizgisi (Pembe Üçgenler Kaldırıldı!)
    const cTex = window.MirasPBR ? window.MirasPBR.getCobblePath(2, 7) : null;
    const stoneMat = new THREE.MeshStandardMaterial({
      map: cTex?.map || null,
      bumpMap: cTex?.bumpMap || null,
      bumpScale: 0.05,
      color: cTex ? 0xffffff : 0xbcae98,
      roughness: 0.9
    });
    const bronzeLineMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x92400e,
      emissiveIntensity: 0.25,
      metalness: 0.6,
      roughness: 0.35
    });
    let prev = new THREE.Vector3(0, 0.05, 8);

    stops.forEach((stop) => {
      const next = new THREE.Vector3(stop.x, 0.05, stop.z + (stop.z < 0 ? 5.2 : -5.2));
      const dist = prev.distanceTo(next);
      const mid = prev.clone().add(next).multiplyScalar(0.5);
      const angle = Math.atan2(next.x - prev.x, next.z - prev.z);

      // Taş döşeli yürüyüş yolu
      const path = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, Math.max(1, dist)), stoneMat);
      path.position.set(mid.x, 0.04, mid.z);
      path.rotation.y = angle;
      path.receiveShadow = true;
      this.routeGroup.add(path);

      // Zemine uyumlu ince bronz/altın gezi güzergâhı şeridi
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, Math.max(1, dist - 0.8)), bronzeLineMat);
      strip.position.set(mid.x, 0.085, mid.z);
      strip.rotation.y = angle;
      this.routeGroup.add(strip);

      prev = next;
    });
  },

  async buildStopNode(stop) {
    const group = new THREE.Group();
    group.position.set(stop.x, stop.y || 0, stop.z);
    group.rotation.y = stop.rotY || 0;
    this.stopsGroup.add(group);

    // Keşif durağı dairesel platform işareti
    const done = this.progress.visitedStops.includes(stop.id);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 4.9, 32),
      new THREE.MeshBasicMaterial({ color: done ? 0x059669 : 0xd97706, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    group.add(ring);

    // Yönlendirme levhası (sıra no + gerçek yapı bilgisi)
    const signCanvas = document.createElement("canvas");
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext("2d");
    sctx.fillStyle = "#0f172a";
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = "#f59e0b";
    sctx.lineWidth = 8;
    sctx.strokeRect(4, 4, 504, 120);
    sctx.fillStyle = "#fcd34d";
    sctx.font = "bold 26px Arial";
    sctx.fillText(`DURAK ${stop.order} • ${stop.period}`, 24, 46);
    sctx.fillStyle = "#ffffff";
    sctx.font = "bold 30px Arial";
    sctx.fillText(stop.name.slice(0, 28), 24, 92);
    const signTex = new THREE.CanvasTexture(signCanvas);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.85),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
    );
    sign.position.set(0, 1.5, 4.8);
    group.add(sign);

    // Kayıtlı gerçek .glb varsa IndexedDB veya URL'den yükle; YOKSA SAHTE BİNA ÇİZME!
    const customBlob = await window.MirasAssetDB.getBlob(`stop_glb_${stop.id}`);
    let urlToLoad = "";
    if (customBlob) {
      urlToLoad = URL.createObjectURL(customBlob);
      this.activeObjectUrls.push(urlToLoad);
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

    // Varsayılan çarpışma kutusu (yapının içinden geçilmesin)
    const colBox = new THREE.Box3(
      new THREE.Vector3(stop.x - 3.6, 0, stop.z - 3.2),
      new THREE.Vector3(stop.x + 3.6, 6, stop.z + 3.2)
    );
    this.colliders.push(colBox);

    if (urlToLoad && this.gltfLoader) {
      this.gltfLoader.load(
        urlToLoad,
        (gltf) => {
          const root = gltf.scene;
          const raw = new THREE.Box3().setFromObject(root);
          const rawSize = raw.getSize(new THREE.Vector3());
          if (rawSize.z > rawSize.y * 1.15 && rawSize.z > 0) {
            root.rotation.x = -Math.PI / 2;
            root.updateMatrixWorld(true);
          }
          const b1 = new THREE.Box3().setFromObject(root);
          const s1 = b1.getSize(new THREE.Vector3());
          const maxDim = Math.max(s1.x, s1.y, s1.z) || 1;
          const sc = (7.8 / maxDim) * (stop.scale || 1);
          root.scale.setScalar(sc);
          root.updateMatrixWorld(true);
          const b2 = new THREE.Box3().setFromObject(root);
          const c2 = b2.getCenter(new THREE.Vector3());
          root.position.x -= c2.x;
          root.position.z -= c2.z;
          root.position.y -= b2.min.y;
          root.traverse((ch) => {
            if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; }
          });
          group.add(root);

          const wb = new THREE.Box3().setFromObject(root);
          wb.getSize(record.size);
          record.center.set(stop.x, record.size.y * 0.45, stop.z);
          record.hasRealGlb = true;
        },
        undefined,
        () => this.addHonestPlaceholder(group, stop)
      );
    } else {
      this.addHonestPlaceholder(group, stop);
    }
  },

  // Gerçeğe aykırı sahte bina YOK — yalnızca şeffaf bilgi kaidesi
  addHonestPlaceholder(group, stop) {
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.6, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 })
    );
    plinth.position.y = 0.25;
    plinth.receiveShadow = true;
    const stele = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.8, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    stele.position.y = 1.4;
    stele.castShadow = true;
    group.add(plinth, stele);
  },

  // --------------------------------------------------------------------------
  // Eren / Aybüke Gerçek .GLB Karakter Yükleme (Sahte/Rastgele Karakter Üretme!)
  // --------------------------------------------------------------------------
  async loadCharacter(charId) {
    this.progress.character = charId;
    this.clearGroup(this.characterGroup);
    this.characterMixer = null;
    this.characterActions = {};
    this.activeAction = null;

    const info = window.MirasWorldData.characters[charId] || window.MirasWorldData.characters.eren;
    const blob = await window.MirasAssetDB.getBlob(`char_glb_${charId}`);
    let url = blob ? URL.createObjectURL(blob) : (window.MirasWorldData.normalizeModelUrl ? window.MirasWorldData.normalizeModelUrl(info.defaultGlb) : info.defaultGlb);
    if (blob) this.activeObjectUrls.push(url);

    const onLoaded = (gltf) => {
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
      model.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(model);
      const c2 = b2.getCenter(new THREE.Vector3());
      model.position.x -= c2.x;
      model.position.z -= c2.z;
      model.position.y -= b2.min.y;
      model.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
      this.characterGroup.add(model);

      if (gltf.animations && gltf.animations.length > 0) {
        this.characterMixer = new THREE.AnimationMixer(model);
        gltf.animations.forEach((clip) => {
          const nm = clip.name.toLowerCase();
          if (nm.includes("idle") || nm.includes("stand")) this.characterActions.idle = this.characterMixer.clipAction(clip);
          else if (nm.includes("run") || nm.includes("sprint")) this.characterActions.run = this.characterMixer.clipAction(clip);
          else if (nm.includes("walk")) this.characterActions.walk = this.characterMixer.clipAction(clip);
        });
        if (!this.characterActions.idle) this.characterActions.idle = this.characterMixer.clipAction(gltf.animations[0]);
        this.playAnim("idle");
      }
      this.showGuideToast(info.greeting);
    };

    const onMissing = () => {
      // Rastgele karakter çizme — yalnızca şık bir konum işaretleyici halkası koy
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
      this.gltfLoader.load(url, onLoaded, undefined, onMissing);
    } else {
      onMissing();
    }
    this.updateHUD();
    this.saveProgress();
  },

  playAnim(name) {
    if (!this.characterMixer) return;
    const next = this.characterActions[name] || this.characterActions.idle;
    if (!next || next === this.activeAction) return;
    if (this.activeAction) this.activeAction.fadeOut(0.18);
    next.reset().fadeIn(0.18).play();
    this.activeAction = next;
  },

  // --------------------------------------------------------------------------
  // Kontroller (Klavye + Fare + Dokunmatik Joystick)
  // --------------------------------------------------------------------------
  bindInput() {
    window.addEventListener("keydown", (e) => {
      const tab = document.getElementById("tab-3d");
      if (!tab || !tab.classList.contains("active")) return;
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (k === "e") this.triggerInteract();
      if (k === "m") this.toggleMinimapExpand();
      if (k === "escape" && this.inspectingStop) this.exitInspectMode();
    });
    window.addEventListener("keyup", (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", (e) => {
      this.isDraggingCam = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener("pointermove", (e) => {
      if (!this.isDraggingCam) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      if (this.inspectingStop) {
        this.inspectYaw -= dx * 0.007;
        this.inspectPitch = THREE.MathUtils.clamp(this.inspectPitch + dy * 0.005, 0.08, 1.15);
      } else {
        this.camYaw -= dx * 0.006;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.14, 0.95);
      }
    });
    window.addEventListener("pointerup", () => { this.isDraggingCam = false; });
    el.addEventListener("wheel", (e) => {
      const tab = document.getElementById("tab-3d");
      if (!tab || !tab.classList.contains("active")) return;
      e.preventDefault();
      if (this.inspectingStop) {
        this.inspectDist = THREE.MathUtils.clamp(this.inspectDist + e.deltaY * 0.01, 5, 22);
      } else {
        this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.01, 5, 22);
      }
    }, { passive: false });

    // Sanal Joystick
    const joy = document.getElementById("mwJoystick");
    const knob = document.getElementById("mwJoystickKnob");
    if (joy && knob) {
      let active = false;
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
      joy.addEventListener("pointerdown", (e) => { active = true; updateJoy(e.clientX, e.clientY); });
      window.addEventListener("pointermove", (e) => { if (active) updateJoy(e.clientX, e.clientY); });
      window.addEventListener("pointerup", () => {
        if (!active) return;
        active = false;
        this.joyVec = { x: 0, y: 0 };
        knob.style.transform = "translate(-50%, -50%)";
      });
    }
  },

  // --------------------------------------------------------------------------
  // Hareket, Çarpışma ve Yaklaşma Kontrolü
  // --------------------------------------------------------------------------
  updateMovement(dt) {
    if (this.inspectingStop) return;
    let mx = this.joyVec.x;
    let mz = this.joyVec.y;
    if (this.keys["w"] || this.keys["arrowup"]) mz -= 1;
    if (this.keys["s"] || this.keys["arrowdown"]) mz += 1;
    if (this.keys["a"] || this.keys["arrowleft"]) mx -= 1;
    if (this.keys["d"] || this.keys["arrowright"]) mx += 1;

    const moving = Math.hypot(mx, mz) > 0.08;
    const running = !!(this.keys["shift"] || this.touchRun);
    if (moving) {
      const len = Math.hypot(mx, mz);
      mx /= len; mz /= len;
      const speed = (running ? 9.2 : 5.2) * dt;
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      const dx = (mx * cos + mz * sin) * speed;
      const dz = (-mx * sin + mz * cos) * speed;

      const cur = this.characterGroup.position;
      const nextPos = new THREE.Vector3(
        THREE.MathUtils.clamp(cur.x + dx, -58, 58),
        0,
        THREE.MathUtils.clamp(cur.z + dz, -58, 58)
      );

      // AABB çarpışma kontrolü (yapıların içinden geçme engeli)
      const hit = this.colliders.some((b) =>
        nextPos.x > b.min.x - 0.6 && nextPos.x < b.max.x + 0.6 &&
        nextPos.z > b.min.z - 0.6 && nextPos.z < b.max.z + 0.6
      );
      if (!hit) {
        cur.copy(nextPos);
        this.characterGroup.rotation.y = Math.atan2(dx, dz);
      }
      this.playAnim(running ? "run" : "walk");
      this.progress.pos = { x: Number(cur.x.toFixed(2)), z: Number(cur.z.toFixed(2)) };
    } else {
      this.playAnim("idle");
    }

    // Yakındaki tarihî eseri bul
    let closest = null;
    let bestD = 9.5;
    for (const rec of this.loadedStopMeshes) {
      const d = Math.hypot(
        this.characterGroup.position.x - rec.stop.x,
        this.characterGroup.position.z - rec.stop.z
      );
      if (d < bestD) { bestD = d; closest = rec; }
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

  updateCamera() {
    if (this.inspectingStop) {
      const c = this.inspectingStop.center;
      const px = c.x + Math.sin(this.inspectYaw) * Math.cos(this.inspectPitch) * this.inspectDist;
      const py = Math.max(1.2, c.y + Math.sin(this.inspectPitch) * this.inspectDist);
      const pz = c.z + Math.cos(this.inspectYaw) * Math.cos(this.inspectPitch) * this.inspectDist;
      this.camera.position.lerp(new THREE.Vector3(px, py, pz), 0.1);
      this.camera.lookAt(c);
    } else {
      const p = this.characterGroup.position;
      const tx = p.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      const ty = Math.max(1.6, p.y + 1.8 + Math.sin(this.camPitch) * this.camDist);
      const tz = p.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      this.camera.position.lerp(new THREE.Vector3(tx, ty, tz), 0.12);
      this.camera.lookAt(p.x, p.y + 1.5, p.z);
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
    this.renderStopHotspots(rec);
    this.showGuideToast(rec.stop.guideLines?.approach || `${rec.stop.name} yakından inceleniyor.`);
    document.getElementById("mwExitInspectBtn").style.display = "inline-flex";
    this.updateHUD();
  },

  exitInspectMode() {
    this.inspectingStop = null;
    this.clearHotspots();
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
    return (stop.quests || []).find((q) => !this.progress.completedQuests.includes(q.id)) || null;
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
  drawMinimap() {
    const cvs = document.getElementById("mwMinimapCanvas");
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    const w = cvs.width = 220;
    const h = cvs.height = 220;
    const scale = 2.6;
    const toX = (x) => w / 2 + x * scale;
    const toY = (z) => h / 2 + z * scale;

    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, w, h);

    // Yol çizgisi
    const stops = this.getZoneStops(this.progress.zone);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(8));
    stops.forEach((s) => ctx.lineTo(toX(s.x), toY(s.z)));
    ctx.stroke();

    // Durak noktaları
    const nextStop = stops.find((s) => !this.progress.earnedStamps.includes(s.id));
    stops.forEach((s) => {
      const done = this.progress.earnedStamps.includes(s.id);
      const isNext = nextStop && nextStop.id === s.id;
      ctx.beginPath();
      ctx.arc(toX(s.x), toY(s.z), isNext ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = done ? "#059669" : (isNext ? "#d97706" : "#475569");
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Karakter
    const px = toX(this.characterGroup.position.x);
    const py = toY(this.characterGroup.position.z);
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#c8102e";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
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
    this.characterGroup.position.set(0, 0, 8);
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
    body.innerHTML = `
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:12px;margin-bottom:12px;font-size:13px;">
        <strong>Rehber:</strong> ${nm} &bull;
        <strong>Ziyaret:</strong> ${this.progress.visitedStops.length}/${stops.length} &bull;
        <strong>Mühür:</strong> ${stamps.length} &bull;
        <strong>Görev:</strong> ${this.progress.completedQuests.length}
      </div>
      <h4 style="margin:8px 0 6px;font-size:14px;">Kazanılan Keşif Mühürleri</h4>
      ${stamps.length ? stamps.map((s) => `<div style="padding:7px 10px;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:9px;margin-bottom:6px;font-size:13px;">✓ <strong>${s.name}</strong> (${s.district} — ${s.period})</div>`).join("") : `<p style="font-size:13px;color:#64748b;">Henüz mühür kazanılmadı. Bir eserin 3 görevini tamamlayarak mühür kazanabilirsin.</p>`}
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
    window.MirasWorldData.saveProgress(this.progress);
  },

  clearGroup(grp) {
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
      document.getElementById("mwEntryOverlay").style.display = "none";
      this.loadCharacter(charId);
    });
    document.getElementById("mwZoneSelect")?.addEventListener("change", (e) => {
      this.buildZoneWorld(e.target.value);
    });
    document.getElementById("mwQualitySelect")?.addEventListener("change", (e) => {
      this.applyQuality(e.target.value);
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
      document.getElementById("mwEntryOverlay").style.display = "flex";
    });
    document.getElementById("mwBtnFullscreen")?.addEventListener("click", () => {
      const shell = document.getElementById("mwShell");
      if (!shell) return;
      const isFs = shell.classList.toggle("is-pseudo-fullscreen");
      if (isFs && shell.requestFullscreen) shell.requestFullscreen().catch(() => {});
      else if (!isFs && document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setTimeout(() => this.onResize(), 120);
    });
    document.getElementById("mwBtnTouchRun")?.addEventListener("pointerdown", () => { this.touchRun = true; });
    window.addEventListener("pointerup", () => { this.touchRun = false; });
    document.getElementById("mwBtnCloseInfo")?.addEventListener("click", () => {
      document.getElementById("mwInfoModal").classList.remove("open");
    });
  },

  onResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 550;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  },

  animate() {
    this.animId = requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.characterMixer) this.characterMixer.update(dt);
    this.updateMovement(dt);
    this.updateCamera();
    this.updateHotspotPositions();
    this.drawMinimap();

    this.saveTimer += dt;
    if (this.saveTimer > 6) {
      this.saveTimer = 0;
      this.saveProgress();
    }
    this.renderer.render(this.scene, this.camera);
  }
};
