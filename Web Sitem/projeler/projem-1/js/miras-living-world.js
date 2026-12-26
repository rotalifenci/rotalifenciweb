// ============================================================================
// SİVAS KÜLTÜREL MİRAS — YAŞAYAN TARİHÎ ŞEHİR (NPC, ESNAF, KUŞ, KEDİ, DUMAN),
// BOZKIR BİTKİ ÖRTÜSÜ (KAVAK, SÖĞÜT, ÇAM, ARDIÇ, MEYVE, INSTANCED OT/KAYA)
// VE KONUMA BAĞLI 3B ÇEVRE SESLERİ (Web Audio Spatial Engine)
// ============================================================================

window.MirasLivingWorld = {
  _npcs: [],
  _birds: [],
  _pigeons: [],
  _cats: [],
  _smokes: [],
  _fountainJets: [],
  _swayNodes: [],
  _soundSources: [],
  _audio: null,

  _rng(seed) {
    let s = (seed >>> 0) || 98765;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  },

  reset() {
    this._npcs = [];
    this._birds = [];
    this._pigeons = [];
    this._cats = [];
    this._smokes = [];
    this._fountainJets = [];
    this._swayNodes = [];
    this._soundSources = [];
  },

  registerSoundSource(type, x, y, z, maxDist = 28) {
    this._soundSources.push({ type, x, y, z, maxDist });
  },

  registerFountain(fountainObj) {
    if (fountainObj?.userData?.waterJets) {
      this._fountainJets.push(...fountainObj.userData.waterJets);
      this.registerSoundSource("fountain", fountainObj.position.x, fountainObj.position.y, fountainObj.position.z, 22);
    }
  },

  // --------------------------------------------------------------------------
  // 1) SİVAS İKLİMİNE UYGUN AĞAÇ ÇEŞİTLERİ (Kavak, Söğüt, Çam/Ardıç, Meyve)
  // --------------------------------------------------------------------------
  createRegionalTree(kind = "kavak", scale = 1.0, seed = 1) {
    const N = window.MirasNature3D;
    const rng = this._rng(seed);

    if (kind === "cinar" || kind === "ihlamur" || kind === "servi") {
      if (N?.createTree) return N.createTree({ variant: kind, scale, seed });
    }

    const grp = new THREE.Group();
    const barkMat = N?.getBarkMaterial ? N.getBarkMaterial(kind === "kavak" ? "cinar" : "walnut") : new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.94 });

    if (kind === "kavak") {
      // Sivas kavak ağacı: uzun, ince gövde + dikey yoğun yapraklı sütun taç
      const h = (7.8 + rng() * 2.2) * scale;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.24 * scale, h * 0.72, 7), barkMat);
      trunk.position.y = h * 0.36; trunk.castShadow = true; grp.add(trunk);
      const fol = N?.getFoliageMaterial ? N.getFoliageMaterial("cinar") : null;
      const crown = new THREE.Group();
      for (let i = 0; i < 12; i++) {
        const y = h * (0.28 + (i / 12) * 0.68);
        const rad = (0.75 + Math.sin((i / 12) * Math.PI) * 0.85) * scale;
        const card = new THREE.Mesh(new THREE.PlaneGeometry(rad * 1.9, rad * 2.1), fol ? fol.mat : new THREE.MeshStandardMaterial({ color: 0x4f7a38, side: THREE.DoubleSide }));
        if (fol?.depthMat) card.customDepthMaterial = fol.depthMat;
        card.position.set((rng() - 0.5) * 0.45 * scale, y, (rng() - 0.5) * 0.45 * scale);
        card.rotation.y = (i * 0.9) + rng() * 0.6;
        card.rotation.x = (rng() - 0.5) * 0.2;
        card.castShadow = true; crown.add(card);
      }
      grp.add(crown);
      this._swayNodes.push({ obj: crown, phase: rng() * 6.28, amp: 0.022 });
    } else if (kind === "sogut") {
      // Nehir kenarı söğüt: eğik gövde + aşağı sarkan yeşil dallar
      const h = (4.6 + rng() * 1.2) * scale;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, h * 0.65, 8), barkMat);
      trunk.position.set(0.2 * scale, h * 0.32, 0);
      trunk.rotation.z = -0.14; trunk.castShadow = true; grp.add(trunk);
      const fol = N?.getFoliageMaterial ? N.getFoliageMaterial("ihlamur") : null;
      const crown = new THREE.Group();
      crown.position.set(0.45 * scale, h * 0.72, 0);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = (1.1 + rng() * 0.8) * scale;
        const card = new THREE.Mesh(new THREE.PlaneGeometry(1.1 * scale, 2.8 * scale), fol ? fol.mat : new THREE.MeshStandardMaterial({ color: 0x567f3d, side: THREE.DoubleSide }));
        if (fol?.depthMat) card.customDepthMaterial = fol.depthMat;
        card.position.set(Math.cos(a) * r, -0.55 * scale + (rng() - 0.5) * 0.4 * scale, Math.sin(a) * r);
        card.rotation.y = a + Math.PI / 2;
        card.castShadow = true; crown.add(card);
      }
      grp.add(crown);
      this._swayNodes.push({ obj: crown, phase: rng() * 6.28, amp: 0.03 });
    } else if (kind === "cam" || kind === "ardic") {
      // Bozkır çamı / ardıcı: katmanlı koyu iğne yapraklı taç (konik değil, doğal yelpazeler)
      const h = (kind === "cam" ? 5.8 : 3.2) * scale * (0.9 + rng() * 0.28);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10 * scale, 0.22 * scale, h * 0.68, 7), barkMat);
      trunk.position.y = h * 0.34; trunk.castShadow = true; grp.add(trunk);
      const fol = N?.getFoliageMaterial ? N.getFoliageMaterial("servi") : null;
      const crown = new THREE.Group();
      const tiers = kind === "cam" ? 5 : 4;
      for (let t = 0; t < tiers; t++) {
        const ty = h * (0.28 + t * 0.16);
        const tw = (1.95 - t * 0.30) * scale * (kind === "ardic" ? 0.85 : 1.0);
        for (let k = 0; k < 3; k++) {
          const card = new THREE.Mesh(new THREE.PlaneGeometry(tw * 1.65, tw * 1.05), fol ? fol.mat : new THREE.MeshStandardMaterial({ color: 0x2f542d, side: THREE.DoubleSide }));
          if (fol?.depthMat) card.customDepthMaterial = fol.depthMat;
          card.position.set((rng() - 0.5) * 0.35 * scale, ty, (rng() - 0.5) * 0.35 * scale);
          card.rotation.y = (k / 3) * Math.PI + t * 0.5;
          card.rotation.x = 0.22;
          card.castShadow = true; crown.add(card);
        }
      }
      grp.add(crown);
      this._swayNodes.push({ obj: crown, phase: rng() * 6.28, amp: 0.012 });
    } else {
      // İlkbahar çiçekli meyve ağacı (elma / kayısı — konak avluları!)
      const h = (3.4 + rng() * 0.8) * scale;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.19 * scale, h * 0.58, 7), barkMat);
      trunk.position.y = h * 0.29; trunk.castShadow = true; grp.add(trunk);
      const crown = new THREE.Group();
      crown.position.y = h * 0.68;
      const fl = N?.getFlowerMaterial ? N.getFlowerMaterial(rng() > 0.5 ? "#f5d0da" : "#f8edf0") : null;
      const fol = N?.getFoliageMaterial ? N.getFoliageMaterial("cinar") : null;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const m = (i % 2 === 0 && fl) ? fl.mat : (fol ? fol.mat : new THREE.MeshStandardMaterial({ color: 0x628c45, side: THREE.DoubleSide }));
        const card = new THREE.Mesh(new THREE.PlaneGeometry(1.65 * scale, 1.45 * scale), m);
        card.position.set(Math.cos(a) * 0.65 * scale, (rng() - 0.5) * 0.45 * scale, Math.sin(a) * 0.65 * scale);
        card.rotation.y = a + rng() * 0.5;
        card.castShadow = true; crown.add(card);
      }
      grp.add(crown);
      this._swayNodes.push({ obj: crown, phase: rng() * 6.28, amp: 0.016 });
    }

    return grp;
  },

  // --------------------------------------------------------------------------
  // 2) DOĞAL ÇİM/BUĞDAY YAPRAKLARI (InstancedMesh — Sarı Üçgen Koni Yok!) VE
  //    8 GERÇEK BLENDER 3B KAYA + KEKİK ÇALISI + OT GRUBU (.glb)
  // --------------------------------------------------------------------------
  _createNaturalGrassTuftGeo() {
    if (this._grassTuftGeo) return this._grassTuftGeo;
    const verts = [];
    const normals = [];
    const indices = [];
    let vOff = 0;
    const blades = [
      { ang: 0.0, h: 0.44, lean: 0.24, w: 0.032 },
      { ang: 1.25, h: 0.36, lean: 0.20, w: 0.028 },
      { ang: 2.52, h: 0.48, lean: 0.28, w: 0.034 },
      { ang: 3.78, h: 0.34, lean: 0.19, w: 0.026 },
      { ang: 5.05, h: 0.42, lean: 0.25, w: 0.030 },
      { ang: 0.65, h: 0.56, lean: 0.32, w: 0.026 }
    ];
    blades.forEach((b) => {
      const dx = Math.cos(b.ang), dz = Math.sin(b.ang);
      const sx = -dz, sz = dx;
      const segs = 3;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const hw = b.w * (1.0 - t * 0.88);
        const cx = dx * (t * t) * b.lean;
        const cz = dz * (t * t) * b.lean;
        const cy = b.h * (t - 0.14 * t * t * t);
        verts.push(cx + sx * hw, cy, cz + sz * hw);
        verts.push(cx - sx * hw, cy, cz - sz * hw);
        normals.push(dx * 0.3, 0.95, dz * 0.3);
        normals.push(dx * 0.3, 0.95, dz * 0.3);
      }
      for (let s = 0; s < segs; s++) {
        const a = vOff + s * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      vOff += (segs + 1) * 2;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    geo.userData.shared = true;
    this._grassTuftGeo = geo;
    return geo;
  },

  _loadRockClusterCache() {
    if (this._rockCachePromise) return this._rockCachePromise;
    if (!window.THREE?.GLTFLoader) return Promise.resolve([]);
    const loader = new THREE.GLTFLoader();
    const promises = [];
    for (let i = 1; i <= 8; i++) {
      const url = `models/nature/rock-cluster-0${i}.glb?v=2`;
      const fetchP = window.MirasPerf?.loadAssetUrl ? window.MirasPerf.loadAssetUrl(url, "low") : Promise.resolve(url);
      promises.push(fetchP.then((resolvedUrl) => new Promise((resolve) => {
        loader.load(
          resolvedUrl || url,
          (gltf) => {
            const root = gltf.scene;
            root.traverse((ch) => {
              if (ch.isMesh) {
                if (ch.geometry) ch.geometry.userData.shared = true;
                if (ch.material) {
                  ch.material.userData.shared = true;
                  const nm = (ch.name || "").toLowerCase();
                  if (nm.includes("grass") || nm.includes("sage") || nm.includes("flower")) {
                    ch.material.side = THREE.DoubleSide;
                  }
                  if ("envMapIntensity" in ch.material) ch.material.envMapIntensity = 0.14;
                  if (ch.material.map && "encoding" in ch.material.map && THREE.sRGBEncoding) {
                    ch.material.map.encoding = THREE.sRGBEncoding;
                  }
                }
              }
            });
            resolve(root);
          },
          undefined,
          () => resolve(null)
        );
      })).catch(() => null));
    }
    this._rockCachePromise = Promise.all(promises).then((list) => list.filter(Boolean));
    return this._rockCachePromise;
  },

  populateSteppeDetails(parent, zoneId, colliders, qualityLevel = "high") {
    const T = window.MirasEnvTex;
    const rng = this._rng(zoneId.length * 733 + 19);
    const pSet = window.MirasPerf?.getSettings ? window.MirasPerf.getSettings(qualityLevel) : null;
    const mult = pSet ? pSet.grassMult : (qualityLevel === "verylow" ? 0.30 : (qualityLevel === "low" ? 0.45 : (qualityLevel === "medium" ? 0.72 : (qualityLevel === "ultra" ? 1.25 : 1.0))));

    // A) Doğal kıvrımlı çim & kuru ot yaprak demetleri (eski sarı üçgen koniler tamamen kaldırıldı!)
    const tuftCount = Math.round(280 * mult);
    const tuftGeo = this._createNaturalGrassTuftGeo();
    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
      envMapIntensity: 0.12
    });
    tuftMat.userData.owned = true;
    const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let placed = 0;
    for (let tries = 0; tries < tuftCount * 3 && placed < tuftCount; tries++) {
      const ang = rng() * Math.PI * 2;
      const rad = 8.5 + rng() * 62;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      // Yürüyüş yollarını ve meydan ortasını boş bırak
      if (Math.abs(x) < 4.9 && z > -25 && z < 24) continue;
      if (Math.abs(x) < 16 && z > -23 && z < -6 && (zoneId === "divrigi" || zoneId === "merkez")) continue;
      if (colliders.some((b) => x > b.min.x - 0.35 && x < b.max.x + 0.35 && z > b.min.z - 0.35 && z < b.max.z + 0.35)) continue;
      const y = T.getHeight(x, z, zoneId);
      if (zoneId === "kopruler" && y < -0.35) continue;
      dummy.position.set(x, y - 0.03, z);
      dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
      const sc = 0.75 + rng() * 0.85;
      dummy.scale.set(sc * 1.1, sc * (0.7 + rng() * 0.65), sc * 1.1);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(placed, dummy.matrix);
      // Doğal zeytin yeşili, kuru bozkır samanı ve koyu çayır tonları (parlak sarı yok!)
      const p = rng();
      col.setHex(p < 0.42 ? 0x5d6e39 : (p < 0.74 ? 0x4c5f2f : 0x8e7c4c));
      tuftInst.setColorAt(placed, col);
      placed++;
    }
    tuftInst.count = placed;
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    tuftInst.receiveShadow = true;
    parent.add(tuftInst);

    // B) 8 GERÇEK BLENDER 3B KAYA + KEKİK ÇALISI + DOĞAL OT GRUBU (beyaz yarım küreler tamamen kaldırıldı!)
    const baseRockCount = zoneId === "divrigi" || zoneId === "kaleler" ? 36 : (zoneId === "kangal" ? 30 : 24);
    const maxRocks = pSet ? pSet.maxRocks : Math.round(baseRockCount * mult);
    const clusterTarget = Math.min(baseRockCount, maxRocks);
    const placements = [];
    // Önceden belirlenmiş yol kenarı, duvar dibi ve bahçe kenarı noktaları (yürüyüş yolu %100 açık!)
    const curatedSpots = [
      [-6.6, 10.6], [6.6, 10.2], [-6.8, -4.8], [6.8, -4.5],
      [-12.2, 6.4], [12.4, 6.8], [-16.2, -13.5], [16.5, -13.2],
      [-5.6, 18.8], [5.8, 19.2], [-17.8, 1.5], [18.0, 2.2]
    ];
    curatedSpots.forEach(([cx, cz]) => {
      if (placements.length >= clusterTarget) return;
      if (colliders.some((b) => cx > b.min.x - 0.9 && cx < b.max.x + 0.9 && cz > b.min.z - 0.9 && cz < b.max.z + 0.9)) return;
      if (zoneId === "kopruler" && Math.abs(cz - (Math.sin(cx * 0.055) * 4.5 - 6)) < 11) return;
      placements.push({ x: cx, z: cz, sc: 0.72 + rng() * 0.42, ry: rng() * Math.PI * 2, vIdx: Math.floor(rng() * 8) });
    });
    for (let tries = 0; tries < clusterTarget * 5 && placements.length < clusterTarget; tries++) {
      const ang = rng() * Math.PI * 2;
      const rad = zoneId === "divrigi" ? 14 + rng() * 44 : 16 + rng() * 44;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (Math.abs(x) < 5.6 && z > -26 && z < 24) continue;
      if (Math.abs(x) < 17 && z > -24 && z < -6 && (zoneId === "divrigi" || zoneId === "merkez")) continue;
      if (colliders.some((b) => x > b.min.x - 1.3 && x < b.max.x + 1.3 && z > b.min.z - 1.3 && z < b.max.z + 1.3)) continue;
      if (placements.some((p) => Math.hypot(p.x - x, p.z - z) < 3.4)) continue;
      if (zoneId === "kopruler" && T.getHeight(x, z, zoneId) < -0.45) continue;
      placements.push({ x, z, sc: 0.68 + rng() * 0.88, ry: rng() * Math.PI * 2, vIdx: Math.floor(rng() * 8) });
    }

    const holder = new THREE.Group();
    holder.name = "BlenderRockClustersGroup";
    parent.add(holder);

    this._loadRockClusterCache().then((templates) => {
      if (!templates || !templates.length || !holder.parent) return;
      const castSh = qualityLevel !== "verylow" && qualityLevel !== "low";
      placements.forEach((p, idx) => {
        const tpl = templates[(p.vIdx + idx) % templates.length];
        const inst = tpl.clone(true);
        inst.traverse((ch) => {
          if (ch.isMesh) {
            const nm = (ch.name || "").toLowerCase();
            // Yalnızca ana kaya kütlesi (RockBody) gölge düşürür; ot/kekik/çiçek/çakıl için gölge kapalı!
            ch.castShadow = castSh && nm.includes("rockbody");
            ch.receiveShadow = true;
          }
        });
        const y = T.getHeight(p.x, p.z, zoneId);
        inst.position.set(p.x, y - 0.04, p.z);
        inst.rotation.y = p.ry;
        inst.scale.setScalar(p.sc);
        holder.add(inst);
      });
    });

    // C) Nehir kenarı sazlık (sadece kopruler)
    if (zoneId === "kopruler") {
      const reedCount = Math.round(140 * mult);
      const rGeo = new THREE.CylinderGeometry(0.025, 0.045, 1.65, 5);
      rGeo.translate(0, 0.8, 0);
      const rMat = new THREE.MeshStandardMaterial({ color: 0x62733d, roughness: 0.92 });
      const reedInst = new THREE.InstancedMesh(rGeo, rMat, reedCount);
      let idx = 0;
      for (let i = 0; i < reedCount; i++) {
        const x = (rng() - 0.5) * 90;
        if (Math.abs(x) < 6.5) continue;
        const side = rng() > 0.5 ? 1 : -1;
        const rc = Math.sin(x * 0.055) * 4.5 - 6;
        const z = rc + side * (11.5 + rng() * 3.8);
        const y = T.getHeight(x, z, zoneId);
        dummy.position.set(x, y - 0.15, z);
        dummy.rotation.set((rng() - 0.5) * 0.18, rng() * 6.28, (rng() - 0.5) * 0.18);
        dummy.scale.set(1, 0.7 + rng() * 0.65, 1);
        dummy.updateMatrix();
        reedInst.setMatrixAt(idx++, dummy.matrix);
      }
      reedInst.count = idx;
      reedInst.instanceMatrix.needsUpdate = true;
      parent.add(reedInst);
    }
  },

  // --------------------------------------------------------------------------
  // 3) YAŞAYAN NPC'LER (Döneme Uygun Kıyafetli Yürüyen Vatandaşlar & Esnaflar)
  // --------------------------------------------------------------------------
  _buildPersonMesh(seed, role = "walker") {
    const rng = this._rng(seed);
    const g = new THREE.Group();
    const robeColors = [0x6b1d24, 0x1e3a5f, 0x3b4d2a, 0x5c3c20, 0x4c2848, 0x7a4f2b];
    const clothCol = role === "bakirci" ? 0x5c301c : (role === "kilimci" ? 0x7a1a28 : robeColors[Math.floor(rng() * robeColors.length)]);
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xbf8a64, roughness: 0.88, envMapIntensity: 0.08 });
    const coatMat = new THREE.MeshStandardMaterial({ color: clothCol, roughness: 0.96, envMapIntensity: 0.08 });
    const sashMat = new THREE.MeshStandardMaterial({ color: 0x9c2a2a, roughness: 0.94, envMapIntensity: 0.08 });
    const pantMat = new THREE.MeshStandardMaterial({ color: 0x26221e, roughness: 0.95, envMapIntensity: 0.06 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x1b1512, roughness: 0.9 });
    const headMat = new THREE.MeshStandardMaterial({ color: rng() > 0.5 ? 0x3b2a20 : 0x6e2420, roughness: 0.95, envMapIntensity: 0.08 });

    const legGeo = new THREE.CylinderGeometry(0.082, 0.072, 0.72, 8);
    const legL = new THREE.Mesh(legGeo, pantMat); legL.position.set(-0.1, 0.36, 0); legL.castShadow = true;
    const legR = new THREE.Mesh(legGeo, pantMat); legR.position.set(0.1, 0.36, 0); legR.castShadow = true;
    const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.22), bootMat); bootL.position.set(0, -0.34, 0.04); legL.add(bootL);
    const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.22), bootMat); bootR.position.set(0, -0.34, 0.04); legR.add(bootR);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.66, 10), coatMat);
    torso.position.set(0, 1.04, 0); torso.castShadow = true;
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.14, 10), sashMat);
    sash.position.set(0, 0.80, 0);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.138, 12, 10), skinMat);
    head.position.set(0, 1.54, 0); head.castShadow = true;

    // Geleneksel başlık / fes / koyu saç (kafada parlak beyaz balon yok!)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.146, 0.14, 10), headMat);
    cap.position.set(0, 1.63, 0);

    const armGeo = new THREE.CylinderGeometry(0.056, 0.05, 0.56, 7);
    const armL = new THREE.Mesh(armGeo, coatMat); armL.position.set(-0.27, 1.06, 0); armL.castShadow = true;
    const armR = new THREE.Mesh(armGeo, coatMat); armR.position.set(0.27, 1.06, 0); armR.castShadow = true;

    g.add(legL, legR, torso, sash, head, cap, armL, armR);
    g.userData.parts = { legL, legR, armL, armR };
    return g;
  },

  addWalkingNPC(parent, waypoints, seed, speed = 1.25) {
    if (!waypoints || waypoints.length < 2) return;
    const mesh = this._buildPersonMesh(seed, "walker");
    const p0 = waypoints[0];
    mesh.position.set(p0.x, p0.y || 0, p0.z);
    parent.add(mesh);
    this._npcs.push({
      mesh,
      waypoints,
      idx: 1,
      speed,
      phase: seed * 0.7,
      role: "walker"
    });
  },

  addCraftsman(parent, x, y, z, rotY, role = "bakirci", seed = 10) {
    const mesh = this._buildPersonMesh(seed, role);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    parent.add(mesh);
    this._npcs.push({ mesh, role, phase: seed * 1.1 });
    if (role === "bakirci") this.registerSoundSource("copper", x, y, z, 20);
    if (role === "kilimci" || role === "vendor") this.registerSoundSource("bazaar", x, y, z, 22);
  },

  // --------------------------------------------------------------------------
  // 4) KUŞLAR, GÜVERCİNLER, KEDİLER VE BACA DUMANI
  // --------------------------------------------------------------------------
  addSoaringBirds(parent, count = 8, centerY = 20, radius = 26) {
    const wingMat = new THREE.MeshBasicMaterial({ color: 0x2f3542, side: THREE.DoubleSide });
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.24), wingMat);
      wL.position.x = -0.32;
      const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.24), wingMat);
      wR.position.x = 0.32;
      g.add(wL, wR);
      parent.add(g);
      this._birds.push({
        grp: g, wL, wR,
        ang: (i / count) * Math.PI * 2,
        speed: 0.16 + (i % 4) * 0.04,
        rad: radius + (i % 3) * 7,
        y: centerY + (i % 4) * 2.6,
        flapPhase: i * 1.4
      });
    }
  },

  addPlazaPigeons(parent, cx, cy, cz, count = 6) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.85 });
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), bodyMat);
      b.scale.set(1.0, 0.78, 1.4); b.position.y = 0.12; b.castShadow = false;
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), bodyMat);
      h.position.set(0, 0.20, 0.13);
      g.add(b, h);
      const a = (i / count) * Math.PI * 2;
      g.position.set(cx + Math.cos(a) * (1.8 + (i % 3) * 0.7), cy, cz + Math.sin(a) * (1.8 + (i % 3) * 0.7));
      g.rotation.y = a + Math.PI;
      parent.add(g);
      this._pigeons.push({ grp: g, phase: i * 1.3 });
    }
  },

  addCat(parent, x, y, z, rotY = 0, colorHex = 0xc88d55) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.88 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.36, 7), mat);
    body.rotation.x = Math.PI / 2; body.position.y = 0.14; body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), mat);
    head.position.set(0, 0.22, 0.19);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.32, 6), mat);
    tail.position.set(0, 0.22, -0.22); tail.rotation.x = -0.65;
    g.add(body, head, tail);
    g.position.set(x, y, z); g.rotation.y = rotY;
    parent.add(g);
    this._cats.push({ tail, phase: x * 0.7 + z });
  },

  registerChimneySmoke(parent, worldPos) {
    if (!worldPos) return;
    const puffMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.28, depthWrite: false });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 6), puffMat.clone());
      m.position.copy(worldPos);
      parent.add(m);
      this._smokes.push({
        mesh: m,
        origin: worldPos.clone(),
        age: i * 0.25,
        speed: 0.22 + (i % 2) * 0.04
      });
    }
  },

  update(dt, timeSec) {
    // 1) Yürüyen NPC'ler & el sanatları ustaları (uzakta gizlenenler animasyon harcamaz!)
    for (let i = 0; i < this._npcs.length; i++) {
      const n = this._npcs[i];
      if (!n.mesh?.visible) continue;
      const parts = n.mesh.userData.parts;
      if (n.role === "walker") {
        const tgt = n.waypoints[n.idx];
        const dx = tgt.x - n.mesh.position.x;
        const dz = tgt.z - n.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35) {
          n.idx = (n.idx + 1) % n.waypoints.length;
        } else {
          n.mesh.position.x += (dx / dist) * n.speed * dt;
          n.mesh.position.z += (dz / dist) * n.speed * dt;
          n.mesh.rotation.y = Math.atan2(dx, dz);
        }
        const sw = Math.sin(timeSec * 5.2 + n.phase) * 0.42;
        if (parts) {
          parts.legL.rotation.x = sw;
          parts.legR.rotation.x = -sw;
          parts.armL.rotation.x = -sw * 0.7;
          parts.armR.rotation.x = sw * 0.7;
        }
      } else if (n.role === "bakirci" && parts) {
        parts.armR.rotation.x = -0.75 + Math.sin(timeSec * 5.6 + n.phase) * 0.52;
      } else if (parts) {
        parts.armL.rotation.x = Math.sin(timeSec * 1.6 + n.phase) * 0.16;
      }
    }

    // 2) Gökyüzünde süzülen kuşlar
    for (let i = 0; i < this._birds.length; i++) {
      const b = this._birds[i];
      b.ang += b.speed * dt;
      const nx = Math.cos(b.ang) * b.rad;
      const nz = Math.sin(b.ang) * b.rad;
      b.grp.position.set(nx, b.y + Math.sin(timeSec * 0.8 + b.flapPhase) * 0.8, nz);
      b.grp.rotation.y = -b.ang;
      const fl = Math.sin(timeSec * 7.5 + b.flapPhase) * 0.52;
      b.wL.rotation.z = fl;
      b.wR.rotation.z = -fl;
    }

    // 3) Meydan güvercinleri hafif gagalama
    for (let i = 0; i < this._pigeons.length; i++) {
      const p = this._pigeons[i];
      if (!p.grp?.visible) continue;
      p.grp.rotation.x = Math.max(0, Math.sin(timeSec * 3.1 + p.phase)) * 0.28;
    }

    // 4) Kedi kuyruk hareketi
    for (let i = 0; i < this._cats.length; i++) {
      const c = this._cats[i];
      if (!c.tail?.parent?.visible) continue;
      c.tail.rotation.z = Math.sin(timeSec * 2.2 + c.phase) * 0.35;
    }

    // 5) Bacalardan yükselen hafif duman
    for (let i = 0; i < this._smokes.length; i++) {
      const s = this._smokes[i];
      if (!s.mesh?.visible) continue;
      s.age = (s.age + dt * s.speed) % 1.0;
      const t = s.age;
      s.mesh.position.set(
        s.origin.x + Math.sin(timeSec * 0.6 + i) * t * 1.1 + t * 0.9,
        s.origin.y + t * 4.2,
        s.origin.z + t * 0.5
      );
      s.mesh.scale.setScalar(0.55 + t * 2.1);
      s.mesh.material.opacity = (1.0 - t) * 0.26;
    }

    // 6) Rüzgârda ağaç salınımı
    for (let i = 0; i < this._swayNodes.length; i++) {
      const w = this._swayNodes[i];
      w.obj.rotation.z = Math.sin(timeSec * 0.95 + w.phase) * w.amp;
      w.obj.rotation.x = Math.cos(timeSec * 0.72 + w.phase) * w.amp * 0.6;
    }

    // 7) Çeşme su hüzmesi titreşimi
    for (let i = 0; i < this._fountainJets.length; i++) {
      const j = this._fountainJets[i];
      j.scale.x = 0.85 + Math.sin(timeSec * 12 + i) * 0.16;
      j.scale.z = 0.85 + Math.cos(timeSec * 11 + i) * 0.16;
    }
  },

  // --------------------------------------------------------------------------
  // 5) KONUMA BAĞLI 3B ÇEVRE SESLERİ (Web Audio — Sıfır Dış Dosya!)
  // --------------------------------------------------------------------------
  ensureAudio() {
    if (this._audio) return this._audio;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();

      // Pembe gürültü tamponu (rüzgâr / su / çarşı ambiyansı için)
      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const out = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        out[i] = (b0 + b1 + b2) * 0.35;
      }

      // Hafif rüzgâr / yaprak sesi
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buf; windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass"; windFilter.frequency.value = 340; windFilter.Q.value = 0.7;
      const windGain = ctx.createGain(); windGain.gain.value = 0.0;
      windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(ctx.destination);
      windSrc.start();

      // Akan su (çeşme / nehir)
      const waterSrc = ctx.createBufferSource();
      waterSrc.buffer = buf; waterSrc.loop = true;
      const waterFilter = ctx.createBiquadFilter();
      waterFilter.type = "bandpass"; waterFilter.frequency.value = 1150; waterFilter.Q.value = 0.9;
      const waterGain = ctx.createGain(); waterGain.gain.value = 0.0;
      waterSrc.connect(waterFilter); waterFilter.connect(waterGain); waterGain.connect(ctx.destination);
      waterSrc.start();

      // Çarşı hafif uğultu
      const bazSrc = ctx.createBufferSource();
      bazSrc.buffer = buf; bazSrc.loop = true;
      const bazFilter = ctx.createBiquadFilter();
      bazFilter.type = "lowpass"; bazFilter.frequency.value = 520;
      const bazGain = ctx.createGain(); bazGain.gain.value = 0.0;
      bazSrc.connect(bazFilter); bazFilter.connect(bazGain); bazGain.connect(ctx.destination);
      bazSrc.start();

      this._audio = { ctx, windGain, waterGain, bazGain, birdTimer: 2.5, copperTimer: 3.2 };
      return this._audio;
    } catch (_) {
      return null;
    }
  },

  updateAmbientAudio(dt, px, pz, muted, zoneId) {
    const a = this._audio;
    if (!a || !a.ctx) return;
    if (muted) {
      a.windGain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.15);
      a.waterGain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.15);
      a.bazGain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.15);
      return;
    }
    if (a.ctx.state === "suspended") return;

    // Rüzgâr: açık alan / tepe / bozkırda biraz daha belirgin
    const windVol = (zoneId === "kaleler" || zoneId === "kangal" || zoneId === "divrigi") ? 0.055 : 0.032;
    a.windGain.gain.setTargetAtTime(windVol, a.ctx.currentTime, 0.3);

    // Mesafeye bağlı çeşme & nehir suyu
    let waterLevel = zoneId === "kopruler" ? Math.max(0, 0.08 * (1 - Math.abs(pz + 6) / 36)) : 0;
    let bazLevel = 0;
    let nearCopper = false;
    for (let i = 0; i < this._soundSources.length; i++) {
      const s = this._soundSources[i];
      const d = Math.hypot(px - s.x, pz - s.z);
      const att = Math.max(0, 1 - d / s.maxDist);
      if (s.type === "fountain") waterLevel = Math.max(waterLevel, att * att * 0.085);
      if (s.type === "bazaar") bazLevel = Math.max(bazLevel, att * 0.032);
      if (s.type === "copper" && att > 0.25) nearCopper = att;
    }
    a.waterGain.gain.setTargetAtTime(waterLevel, a.ctx.currentTime, 0.2);
    a.bazGain.gain.setTargetAtTime(bazLevel, a.ctx.currentTime, 0.25);

    // Rastgele yumuşak kuş cıvıltısı
    a.birdTimer -= dt;
    if (a.birdTimer <= 0) {
      a.birdTimer = 3.8 + Math.random() * 5.2;
      try {
        const now = a.ctx.currentTime;
        const osc = a.ctx.createOscillator();
        const g = a.ctx.createGain();
        osc.type = "sine";
        const f = 2200 + Math.random() * 1400;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.32, now + 0.07);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.14);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.018, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(g); g.connect(a.ctx.destination);
        osc.start(now); osc.stop(now + 0.19);
      } catch (_) {}
    }

    // Bakırcı çekiç tınısı (yaklaşınca hafif, ritmik)
    if (nearCopper) {
      a.copperTimer -= dt;
      if (a.copperTimer <= 0) {
        a.copperTimer = 0.85 + Math.random() * 0.95;
        try {
          const now = a.ctx.currentTime;
          const osc = a.ctx.createOscillator();
          const g = a.ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(1620 + Math.random() * 240, now);
          g.gain.setValueAtTime(0.018 * nearCopper, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
          osc.connect(g); g.connect(a.ctx.destination);
          osc.start(now); osc.stop(now + 0.1);
        } catch (_) {}
      }
    }
  }
};
