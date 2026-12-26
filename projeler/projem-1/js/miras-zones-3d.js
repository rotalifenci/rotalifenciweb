// ============================================================================
// SİVAS KÜLTÜREL MİRAS — BÖLGEYE ÖZEL 360° ÇEVRE KURUCUSU
// Divriği (Öncelikli), Sivas Merkez, Tarihî Köprüler, Han ve Kervansaray,
// Konaklar, Kaleler ve İlçeler — Her Biri Özgün Coğrafya & Mimari Dokulu!
// ============================================================================

window.MirasZones3D = {
  SPAWNS: {
    divrigi: { x: 0, z: 3.5, rotY: Math.PI, camYaw: 0 },      // Divriği Ulu Camii'ne ~18.5 m!
    merkez:  { x: 0, z: 0.5, rotY: Math.PI, camYaw: 0 },      // Çifte Minareli Medrese'ye ~18.5 m!
    kopruler:{ x: 0, z: 6.5, rotY: Math.PI, camYaw: 0 },      // Eğri Köprü & nehre ~18.5 m!
    kangal:  { x: 0, z: 2.0, rotY: Math.PI, camYaw: 0 },      // Alacahan Kervansarayı'na ~18 m!
    konaklar:{ x: 0, z: 2.0, rotY: Math.PI, camYaw: 0 },      // Susamışlar Konağı'na ~18 m!
    kaleler: { x: 0, z: 2.5, rotY: Math.PI, camYaw: 0 },      // Kale platosuna ~17.5 m!
    diger:   { x: 0, z: 2.0, rotY: Math.PI, camYaw: 0 }       // Altınyayla / İlçe meydanı ~18 m!
  },

  getSpawn(zoneId) {
    return this.SPAWNS[zoneId] || this.SPAWNS.divrigi;
  },

  // Kaldırım / taş sokak / kıvrımlı yol parçası (arazi yüksekliğine oturan)
  _addRoadSegment(parent, w, len, x, z, ry, mat, zoneId, yLift = 0.05) {
    const T = window.MirasEnvTex;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, len), mat);
    const y = T.getHeight(x, z, zoneId);
    m.position.set(x, y + yLift, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  },

  // Kıvrımlı taş yol (cetvelle çizilmiş düz şerit yerine organik Anadolu sokağı!)
  _addCurvedRoad(parent, pts, width, mat, zoneId) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const len = Math.hypot(b.x - a.x, b.z - a.z) + width * 0.35;
      const ang = Math.atan2(b.x - a.x, b.z - a.z);
      this._addRoadSegment(parent, width, len, mx, mz, ang, mat, zoneId, 0.04);
    }
  },

  _placeBuilding(parent, colliders, type, x, z, rotY, seed, zoneId, opts = {}) {
    const B = window.MirasBuildings3D;
    const T = window.MirasEnvTex;
    const b = B.createBuilding(type, seed, opts);
    const y = T.getHeight(x, z, zoneId);
    b.position.set(x, y - 0.12, z);
    b.rotation.y = rotY;
    parent.add(b);

    // Duman çıkan baca noktalarını dünya koordinatına çevir
    if (window.MirasLivingWorld && b.userData.smokePoints?.length) {
      b.updateMatrixWorld(true);
      b.userData.smokePoints.forEach((lp) => {
        const wp = lp.clone().applyMatrix4(b.matrixWorld);
        window.MirasLivingWorld.registerChimneySmoke(parent, wp);
      });
    }

    // Dükkan & esnaf ses kaynağı
    if (window.MirasLivingWorld) {
      if (type === "coppersmith_shop") window.MirasLivingWorld.registerSoundSource("copper", x, y, z, 22);
      else if (type === "kilim_shop" || type === "bazaar_arcade" || type === "historic_shop" || type === "traditional_bakery") {
        window.MirasLivingWorld.registerSoundSource("bazaar", x, y, z, 20);
      }
    }

    // Çarpışma kutusu (kemerli sabat geçişinde yol ortası tamamen açık!)
    if (b.userData.customPierSpan) {
      const span = b.userData.customPierSpan;
      const dx = Math.cos(rotY) * span;
      const dz = -Math.sin(rotY) * span;
      colliders.push(new THREE.Box3(new THREE.Vector3(x + dx - 1.3, y - 1, z + dz - 1.3), new THREE.Vector3(x + dx + 1.3, y + 8, z + dz + 1.3)));
      colliders.push(new THREE.Box3(new THREE.Vector3(x - dx - 1.3, y - 1, z - dz - 1.3), new THREE.Vector3(x - dx + 1.3, y + 8, z - dz + 1.3)));
    } else if (b.userData.colSize && b.userData.colSize.w > 0) {
      const cw = b.userData.colSize.w;
      const cd = b.userData.colSize.d;
      const isRot = Math.abs(Math.sin(rotY)) > 0.5;
      const hx = (isRot ? cd : cw) * 0.48;
      const hz = (isRot ? cw : cd) * 0.48;
      colliders.push(new THREE.Box3(new THREE.Vector3(x - hx, y - 1, z - hz), new THREE.Vector3(x + hx, y + 9, z + hz)));
    }
    return b;
  },

  _addTree(parent, kind, x, z, scale, seed, zoneId) {
    if (!window.MirasLivingWorld) return;
    const T = window.MirasEnvTex;
    const t = window.MirasLivingWorld.createRegionalTree(kind, scale, seed);
    const y = T.getHeight(x, z, zoneId);
    t.position.set(x, y - 0.08, z);
    t.rotation.y = (seed * 1.7) % (Math.PI * 2);
    parent.add(t);
  },

  _addWall(parent, colliders, x, z, w, h, d, ry, stoneMat, zoneId, cast = true) {
    const T = window.MirasEnvTex;
    const y = T.getHeight(x, z, zoneId);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stoneMat);
    m.position.set(x, y + h / 2 - 0.25, z);
    m.rotation.y = ry;
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    if (colliders) {
      const isRot = Math.abs(Math.sin(ry)) > 0.5;
      const hx = (isRot ? d : w) * 0.5;
      const hz = (isRot ? w : d) * 0.5;
      colliders.push(new THREE.Box3(new THREE.Vector3(x - hx, y - 1, z - hz), new THREE.Vector3(x + hx, y + h, z + hz)));
    }
    return m;
  },

  buildZone(engine, zoneId) {
    const env = engine.envGroup;
    const colliders = engine.colliders;
    const T = window.MirasEnvTex;
    const B = window.MirasBuildings3D;
    const L = window.MirasLivingWorld;
    const q = engine._resolvedQuality || "high";

    T.resetWaterUniforms();
    L.reset();
    if (window.MirasNature3D) window.MirasNature3D.resetSway();
    engine._bannerWaves = [];

    // 1. ÇOK DOKULU HEIGHTMAP ARAZİ + 360° UZAK DAĞ SİLÜETLERİ (Her Bölgede!)
    env.add(T.createBlendedTerrain(zoneId));
    env.add(T.createMountainRing(zoneId));

    // Ortak dokular
    const cobblePBR = window.MirasPBR?.getCobblePath(4, 10);
    const plazaPBR = window.MirasPBR?.getStonePlaza(6, 6);
    const cobbleMat = new THREE.MeshStandardMaterial({
      map: cobblePBR?.map || null, bumpMap: cobblePBR?.bumpMap || null, bumpScale: 0.11,
      color: 0xd0c1a8, roughness: 0.9, envMapIntensity: 0.2
    });
    const plazaMat = new THREE.MeshStandardMaterial({
      map: plazaPBR?.map || null, bumpMap: plazaPBR?.bumpMap || null, bumpScale: 0.08,
      color: 0xd3c4ab, roughness: 0.88, envMapIntensity: 0.2
    });
    const dirtMat = T.getDirtRoadMat();
    const stoneWallMat = T.getStoneMasonryMat(zoneId === "divrigi" ? 2 : 1);
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, metalness: 0.72, roughness: 0.42 });

    // Bölgeye özel yerleşim
    if (zoneId === "divrigi") {
      this._buildDivrigi(env, colliders, engine, cobbleMat, plazaMat, stoneWallMat, ironMat, q);
    } else if (zoneId === "kopruler") {
      this._buildBridges(env, colliders, engine, cobbleMat, plazaMat, dirtMat, stoneWallMat, ironMat, q);
    } else if (zoneId === "kangal") {
      this._buildCaravanserai(env, colliders, engine, cobbleMat, plazaMat, dirtMat, stoneWallMat, ironMat, q);
    } else if (zoneId === "konaklar") {
      this._buildMansions(env, colliders, engine, cobbleMat, plazaMat, stoneWallMat, ironMat, q);
    } else if (zoneId === "kaleler") {
      this._buildCastles(env, colliders, engine, cobbleMat, plazaMat, dirtMat, stoneWallMat, ironMat, q);
    } else if (zoneId === "diger") {
      this._buildDistricts(env, colliders, engine, cobbleMat, plazaMat, dirtMat, stoneWallMat, ironMat, q);
    } else {
      this._buildMerkez(env, colliders, engine, cobbleMat, plazaMat, stoneWallMat, ironMat, q);
    }

    // 2. ORTA ÇEVRE MAHALLE KÜTLELERİ (50–100 m — BEYAZ KÜP YOK!)
    const pSet = window.MirasPerf?.getSettings ? window.MirasPerf.getSettings(q) : null;
    const midCount = pSet ? pSet.midCount : (q === "verylow" ? 12 : (q === "low" ? 16 : (q === "medium" ? 22 : (q === "ultra" ? 34 : 28))));
    env.add(B.createMidgroundHouseCluster(zoneId.length * 419 + 77, midCount, 40, 82, zoneId));

    // 3. BOZKIR OT/ÇALI/KAYA (InstancedMesh + 8 optimize GLB) & KUŞLAR
    L.populateSteppeDetails(env, zoneId, colliders, q);
    const birdCount = q === "verylow" ? 2 : (q === "low" ? 4 : (q === "medium" ? 7 : (q === "ultra" ? 12 : 9)));
    L.addSoaringBirds(env, birdCount, zoneId === "kaleler" ? 18 : 22, 26);

    // 4. Doğal dış yürüme sınırı (alçak taş bahçe/teras duvarı) — uzak duvarlarda gölge kapalı
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = 48;
      if (zoneId === "kopruler" && Math.abs(Math.sin(a) * rr + 6) < 16) continue;
      this._addWall(env, null, Math.cos(a) * rr, Math.sin(a) * rr, 19, 1.4, 0.9, -a + Math.PI / 2, stoneWallMat, zoneId, false);
    }
  },

  // --------------------------------------------------------------------------
  // BÖLGE 1 (ÖNCELİKLİ): DİVRİĞİ KEŞİF BÖLGESİ
  // Kayalık tepeler, teras/istinat duvarları, taş merdivenler, kale silüeti,
  // yamaç konakları, Divriği Ulu Camii'nin önünde yaşayan tarihî taş sokak!
  // --------------------------------------------------------------------------
  _buildDivrigi(env, colliders, engine, cobbleMat, plazaMat, wallMat, ironMat, q) {
    const T = window.MirasEnvTex;
    const B = window.MirasBuildings3D;
    const L = window.MirasLivingWorld;

    // Geniş taş teras meydanı (Divriği Ulu Camii önü)
    this._addRoadSegment(env, 34, 24, 0, -14, 0, plazaMat, "divrigi", 0.04);
    // Kıvrımlı Divriği taş sokağı (oyuncu z=+3.5 noktasında doğar, Ulu Camii ~18.5 m önde!)
    this._addCurvedRoad(env, [
      { x: -1.8, z: 22 }, { x: -0.4, z: 12 }, { x: 0, z: 3.5 }, { x: 0.3, z: -4 }, { x: 0, z: -12 }
    ], 7.4, cobbleMat, "divrigi");
    // Yan sokaklar (doğu kale yamacına ve batı konaklarına bağlantı)
    this._addCurvedRoad(env, [{ x: 0, z: -8 }, { x: 10, z: -6 }, { x: 20, z: -4 }], 5.2, cobbleMat, "divrigi");
    this._addCurvedRoad(env, [{ x: 0, z: -2 }, { x: -9, z: 1 }, { x: -17, z: 4 }], 5.0, cobbleMat, "divrigi");
    this._addCurvedRoad(env, [{ x: 0, z: 8 }, { x: 10, z: 10 }, { x: 18, z: 10 }], 4.8, cobbleMat, "divrigi");

    // Doğal teras istinat duvarı ve batı taş merdivenleri
    this._addWall(env, colliders, -19.5, -14, 1.2, 3.8, 22, 0, wallMat, "divrigi");
    this._addWall(env, colliders, 19.5, -20, 1.2, 4.4, 18, 0, wallMat, "divrigi");
    for (let st = 0; st < 7; st++) {
      this._addRoadSegment(env, 4.6, 1.0, -21 - st * 0.85, -8, Math.PI / 2, plazaMat, "divrigi", -st * 0.25);
    }

    // Doğu kayalık tepesi üzerinde gerçek konumuna uygun Divriği Kalesi silüeti!
    const castleY = T.getHeight(50, -48, "divrigi");
    env.add(B.createCastleSilhouette(50, castleY - 1.5, -48));

    // Ön/arka/sağ/sol 360° Divriği geleneksel konak ve esnaf dokusu (12 farklı yapı!)
    const layout = [
      // Sokağın sol yanı
      ["cumba_konak", -8.8, 13.5, Math.PI / 2, 11],
      ["coppersmith_shop", -8.5, 5.2, Math.PI / 2, 12],
      ["yellow_stone_house", -9.2, -3.5, Math.PI / 2, 13],
      // Sokağın sağ yanı
      ["corner_cumba_konak", 8.8, 13.5, -Math.PI / 2, 14],
      ["kilim_shop", 8.6, 4.8, -Math.PI / 2, 15],
      ["traditional_bakery", 9.0, -2.8, -Math.PI / 2, 16],
      // Oyuncunun ARKASI (180° dönünce boş dünya yok!)
      ["arch_passage", -0.5, 17.5, 0, 17],
      ["two_story_konak", -9.5, 22.8, Math.PI / 3, 18],
      ["courtyard_house", 8.5, 23.0, -Math.PI / 3, 19],
      ["historic_shop", 0.5, 28.0, Math.PI, 20],
      // Yan/arka yamaç evleri
      ["whitewash_house", -22.5, -1.5, Math.PI / 2.2, 21],
      ["garden_house", 23.0, 1.5, -Math.PI / 2.1, 22],
      ["timber_house", -20.0, 15.0, Math.PI / 2.6, 23],
      ["single_stone_house", 23.5, 16.5, -Math.PI / 2.4, 24],
      ["stone_warehouse", -18.5, -24.0, 0.3, 25],
      ["adobe_house", 17.0, -28.0, -0.4, 26]
    ];
    layout.forEach(([type, x, z, ry, seed]) => this._placeBuilding(env, colliders, type, x, z, ry, seed, "divrigi"));

    // Meydan şadırvanı / taş çeşmesi + banklar + lambalar + TÜBİTAK flamaları (açık teras solunda!)
    const fountain = B.createFountain(-6.2, T.getHeight(-6.2, -7.8, "divrigi"), -7.8);
    env.add(fountain); L.registerFountain(fountain);
    env.add(B.createBench(-4.6, T.getHeight(-4.6, 0.5, "divrigi"), 0.5, Math.PI / 2));
    env.add(B.createBench(4.6, T.getHeight(4.6, 8.2, "divrigi"), 8.2, -Math.PI / 2));
    [[-4.2, 9.5], [4.2, 9.5], [-4.2, -1.5], [4.2, -1.5], [-10.5, -9.5], [10.5, -9.5]].forEach(([lx, lz]) => {
      env.add(B.createLantern(lx, T.getHeight(lx, lz, "divrigi"), lz));
    });
    engine.addTubitakBanner(-4.1, 2.2, ironMat);
    engine.addTubitakBanner(4.1, -6.2, ironMat);
    env.add(B.createStoneArchGate(0, T.getHeight(0, 11.4, "divrigi"), 11.4, 0, "DİVRİĞİ MİRAS YOLU", "ULU CAMİİ MEYDANI"));

    // Divriği iklimine uygun ağaçlar (çınar, kavak, çam, ardıç, meyve ağacı!)
    const trees = [
      ["cinar", -13.5, -10.5, 1.15, 301],
      ["cinar", 13.5, -11.5, 1.05, 302],
      ["kavak", -14.5, 11.0, 1.05, 303],
      ["kavak", 14.0, 12.0, 1.12, 304],
      ["cam", 26.0, -14.0, 1.25, 305],
      ["ardic", 31.0, -24.0, 1.15, 306],
      ["cam", -28.0, -16.0, 1.20, 307],
      ["meyve", -14.5, 2.0, 0.98, 308],
      ["meyve", 15.0, 3.0, 0.94, 309],
      ["servi", 24.0, -32.0, 1.15, 310],
      ["servi", -24.0, -31.0, 1.10, 311],
      ["cam", 32.0, 8.0, 1.30, 312],
      ["ardic", -32.0, 10.0, 1.15, 313]
    ];
    trees.forEach(([k, x, z, sc, sd]) => this._addTree(env, k, x, z, sc, sd, "divrigi"));

    // Yaşayan şehir: yürüyen vatandaşlar, bakırcı, kilimci, güvercinler, kedi!
    L.addWalkingNPC(env, [{ x: -2.2, z: 9 }, { x: -2.2, z: -6 }, { x: 2.0, z: -8 }, { x: 2.0, z: 9 }], 401, 1.18);
    L.addWalkingNPC(env, [{ x: 2.5, z: -5 }, { x: 11.0, z: -5.5 }, { x: 2.5, z: -7 }], 402, 1.08);
    L.addWalkingNPC(env, [{ x: -2.5, z: -1 }, { x: -10.0, z: 1.0 }, { x: -3.0, z: 2.0 }], 403, 1.12);
    L.addCraftsman(env, -4.7, 0, 5.2, Math.PI / 2, "bakirci", 410);
    L.addCraftsman(env, 4.7, 0, 4.8, -Math.PI / 2, "kilimci", 411);
    L.addPlazaPigeons(env, -6.2, 0.08, -7.8, q === "low" ? 3 : 6);
    L.addCat(env, -4.5, 0.48, 0.7, 0.6, 0xc88d55);
    L.addCat(env, 4.6, 0.08, -5.2, -1.2, 0x64748b);
  },

  // --------------------------------------------------------------------------
  // BÖLGE 2: SİVAS MERKEZ KEŞİF BÖLGESİ
  // Geniş Selçuklu meydanı, çarşılar, cumbalı konaklar, kemerli geçit, yaşayan kent!
  // --------------------------------------------------------------------------
  _buildMerkez(env, colliders, engine, cobbleMat, plazaMat, wallMat, ironMat, q) {
    const T = window.MirasEnvTex;
    const B = window.MirasBuildings3D;
    const L = window.MirasLivingWorld;

    this._addRoadSegment(env, 40, 26, 0, -16, 0, plazaMat, "merkez", 0.04);
    this._addCurvedRoad(env, [{ x: 0, z: 24 }, { x: 0.4, z: 10 }, { x: 0, z: 0.5 }, { x: -0.3, z: -10 }], 8.0, cobbleMat, "merkez");
    this._addCurvedRoad(env, [{ x: -28, z: -12 }, { x: 0, z: -12 }, { x: 28, z: -12 }], 6.6, cobbleMat, "merkez");
    this._addCurvedRoad(env, [{ x: -26, z: 14 }, { x: 0, z: 14 }, { x: 26, z: 14 }], 5.4, cobbleMat, "merkez");

    const layout = [
      ["bazaar_arcade", -10.5, 7.2, Math.PI / 2, 101],
      ["coppersmith_shop", -9.2, -1.5, Math.PI / 2, 102],
      ["kilim_shop", 9.2, -1.5, -Math.PI / 2, 103],
      ["bazaar_arcade", 10.5, 7.2, -Math.PI / 2, 104],
      ["arch_passage", 0, 14.2, 0, 105],
      ["corner_cumba_konak", -10.8, 19.5, Math.PI / 2.2, 106],
      ["two_story_konak", 10.8, 19.5, -Math.PI / 2.2, 107],
      ["traditional_bakery", -0.5, 26.0, Math.PI, 108],
      ["wood_workshop", -21.0, 2.0, Math.PI / 2, 109],
      ["yellow_stone_house", 21.0, 2.0, -Math.PI / 2, 110],
      ["cumba_konak", -24.5, -24.0, 0.25, 111],
      ["courtyard_house", 24.5, -24.0, -0.25, 112],
      ["whitewash_house", -12.0, -32.0, 0.1, 113],
      ["garden_house", 12.0, -32.0, -0.1, 114],
      ["stone_warehouse", -30.0, -14.0, Math.PI / 2, 115],
      ["historic_shop", 30.0, -14.0, -Math.PI / 2, 116]
    ];
    layout.forEach(([type, x, z, ry, seed]) => this._placeBuilding(env, colliders, type, x, z, ry, seed, "merkez"));

    const fountain = B.createFountain(0, 0, -6.2);
    env.add(fountain); L.registerFountain(fountain);
    [[-4.5, 6], [4.5, 6], [-4.5, -3], [4.5, -3]].forEach(([x, z]) => {
      env.add(B.createBench(x, 0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2));
      env.add(B.createLantern(x * 0.96, 0, z + 2.5));
    });
    engine.addTubitakBanner(-4.3, 1.5, ironMat);
    engine.addTubitakBanner(4.3, -9.0, ironMat);
    env.add(B.createStoneArchGate(0, 0, 10.6, 0, "SİVAS KÜLTÜREL MİRAS", "TARİHÎ KENT MEYDANI"));

    [["cinar", -6.5, -10.2, 1.15, 501], ["ihlamur", 6.5, -10.2, 1.1, 502], ["kavak", -18, 18, 1.05, 503],
     ["kavak", 18, 18, 1.08, 504], ["cinar", -17, -23, 1.25, 505], ["ihlamur", 17, -23, 1.22, 506],
     ["servi", -26, -6, 1.08, 507], ["servi", 26, -6, 1.12, 508], ["meyve", -14, 10, 0.95, 509], ["meyve", 14, 10, 0.95, 510]
    ].forEach(([k, x, z, sc, sd]) => this._addTree(env, k, x, z, sc, sd, "merkez"));

    L.addWalkingNPC(env, [{ x: -2.4, z: 8 }, { x: -2.4, z: -9 }, { x: 2.4, z: -9 }, { x: 2.4, z: 8 }], 520, 1.22);
    L.addWalkingNPC(env, [{ x: -16, z: -12 }, { x: 16, z: -12 }], 521, 1.15);
    L.addWalkingNPC(env, [{ x: 3.5, z: -15 }, { x: 3.5, z: 3 }, { x: -3.5, z: 3 }], 522, 1.1);
    L.addCraftsman(env, -5.2, 0, -1.5, Math.PI / 2, "bakirci", 530);
    L.addCraftsman(env, 5.2, 0, -1.5, -Math.PI / 2, "kilimci", 531);
    L.addPlazaPigeons(env, 0, 0.08, -6.2, q === "low" ? 4 : 8);
    L.addCat(env, -4.6, 0.48, 6.2, 0.4, 0x334155);
  },

  // --------------------------------------------------------------------------
  // BÖLGE 3: TARİHÎ KÖPRÜLER BÖLGESİ (Akan Nehir, Söğüt, Kavak, Sazlık!)
  // --------------------------------------------------------------------------
  _buildBridges(env, colliders, engine, cobbleMat, plazaMat, dirtMat, wallMat, ironMat, q) {
    const T = window.MirasEnvTex;
    const B = window.MirasBuildings3D;
    const L = window.MirasLivingWorld;

    // Gerçekçi hareketli ve yansımalı Kızılırmak benzeri nehir
    env.add(T.createRiverSurface(250, 28));
    // Köprü yaklaşım taş yolları
    this._addCurvedRoad(env, [{ x: 0, z: 24 }, { x: -0.5, z: 12 }, { x: 0, z: 4 }, { x: 0, z: -18 }, { x: 0.6, z: -32 }], 6.2, cobbleMat, "kopruler");
    this._addCurvedRoad(env, [{ x: -24, z: 11 }, { x: 0, z: 11 }, { x: 24, z: 11 }], 4.8, dirtMat, "kopruler");

    // Taş köprü korkuluklu geçit güvertesi
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.65, 24), cobbleMat);
    deck.position.set(0, 0.15, -6); deck.receiveShadow = true; env.add(deck);
    [-3.1, 3.1].forEach((px) => {
      const par = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 24), wallMat);
      par.position.set(px, 0.85, -6); par.castShadow = true; env.add(par);
    });

    // Kıyıda geleneksel su kenarı değirmen/han evleri
    [
      ["single_stone_house", -11.5, 15.0, Math.PI / 3, 201],
      ["timber_house", 11.5, 15.5, -Math.PI / 3, 202],
      ["garden_house", -12.0, -24.0, Math.PI / 4, 203],
      ["stone_warehouse", 12.5, -24.5, -Math.PI / 4, 204],
      ["whitewash_house", 0, 24.5, Math.PI, 205]
    ].forEach(([type, x, z, ry, seed]) => this._placeBuilding(env, colliders, type, x, z, ry, seed, "kopruler"));

    // Nehir kenarı söğüt & kavak koruluğu
    [["sogut", -9.5, 4.5, 1.15, 601], ["sogut", 9.5, 4.0, 1.1, 602], ["sogut", -14, -18, 1.2, 603],
     ["sogut", 15, -18, 1.15, 604], ["kavak", -18, 12, 1.15, 605], ["kavak", -22, 13, 1.05, 606],
     ["kavak", 18, 12, 1.2, 607], ["kavak", 22, 13, 1.0, 608], ["cinar", -6.5, 18, 1.0, 609]
    ].forEach(([k, x, z, sc, sd]) => this._addTree(env, k, x, z, sc, sd, "kopruler"));

    engine.addTubitakBanner(-3.9, 6.2, ironMat);
    env.add(B.createLantern(-3.6, 0, 12));
    env.add(B.createLantern(3.6, 0, 12));
    env.add(B.createWoodenCart(-6.8, 0, 13.8, 0.4));
    L.addWalkingNPC(env, [{ x: -1.5, z: 10 }, { x: -1.5, z: -18 }, { x: 1.5, z: -18 }, { x: 1.5, z: 10 }], 620, 1.15);
    L.registerSoundSource("fountain", 0, 0, -6, 36);
  },

  // --------------------------------------------------------------------------
  // BÖLGE 4: HAN VE KERVANSARAY BÖLGESİ (İpek Yolu, Bozkır, Arabalar, Çuvallar)
  // --------------------------------------------------------------------------
  _buildCaravanserai(env, colliders, engine, cobbleMat, plazaMat, dirtMat, wallMat, ironMat, q) {
    const B = window.MirasBuildings3D;
    const L = window.MirasLivingWorld;

    this._addRoadSegment(env, 36, 26, 0, -14, 0, plazaMat, "kangal", 0.04);
    this._addCurvedRoad(env, [{ x: -2, z: 26 }, { x: 0, z: 10 }, { x: 0, z: -10 }], 7.8, dirtMat, "kangal");
    this._addCurvedRoad(env, [{ x: -30, z: 4 }, { x: 0, z: 4 }, { x: 30, z: 4 }], 6.2, dirtMat, "kangal");

    [
      ["stone_warehouse", -10.5, 11.5, Math.PI / 2, 301],
      ["historic_shop", -10.0, 2.0, Math.PI / 2, 302],
      ["traditional_bakery", 10.2, 2.0, -Math.PI / 2, 303],
      ["bazaar_arcade", 11.2, 12.0, -Math.PI / 2, 304],
      ["adobe_house", -12.0, 22.0, Math.PI / 3, 305],
      ["yellow_stone_house", 12.0, 22.0, -Math.PI / 3, 306],
      ["single_stone_house", 0, 27.5, Math.PI, 307],
      ["stone_warehouse", -24.0, -12.0, 0.2, 308],
      ["adobe_house", 24.0, -12.0, -0.2, 309]
    ].forEach(([type, x, z, ry, seed]) => this._placeBuilding(env, colliders, type, x, z, ry, seed, "kangal"));

    // Ticaret atmosferi: ahşap arabalar, taş çeşme, fenerler
    env.add(B.createWoodenCart(-5.2, 0, 6.2, 0.45));
    env.add(B.createWoodenCart(5.6, 0, -2.5, -2.3));
    const f = B.createFountain(6.4, 0, 6.8); env.add(f); L.registerFountain(f);
    engine.addTubitakBanner(-4.5, 3.0, ironMat);
    env.add(B.createStoneArchGate(0, 0, 14.5, 0, "İPEK YOLU DURAĞI", "HAN & KERVANSARAY"));
    env.add(B.createLantern(-4.8, 0, 9.5)); env.add(B.createLantern(4.8, 0, 9.5));

    [["kavak", -18, -18, 1.15, 701], ["kavak", 18, -18, 1.12, 702], ["ardic", -26, 8, 1.2, 703],
     ["ardic", 26, 8, 1.15, 704], ["cam", -16, 16, 1.1, 705], ["cam", 16, 16, 1.1, 706]
    ].forEach(([k, x, z, sc, sd]) => this._addTree(env, k, x, z, sc, sd, "kangal"));

    L.addWalkingNPC(env, [{ x: -2.2, z: 12 }, { x: -2.2, z: -8 }, { x: 2.2, z: -8 }, { x: 2.2, z: 12 }], 720, 1.12);
    L.addCraftsman(env, -5.6, 0, 2.0, Math.PI / 2, "vendor", 721);
    L.addPlazaPigeons(env, 6.4, 0.08, 6.8, 5);
  },

  // --------------------------------------------------------------------------
  // BÖLGE 5: KONAKLAR BÖLGESİ (Bahçeli/Avlulu Cumbalı Konak Mahallesi!)
  // --------------------------------------------------------------------------
  _buildMansions(env, colliders, engine, cobbleMat, plazaMat, wallMat, ironMat, q) {
    const B = window.MirasBuildings3D;
    const L = window.MirasLivingWorld;

    this._addCurvedRoad(env, [{ x: 0, z: 24 }, { x: 1.2, z: 12 }, { x: 0, z: 2 }, { x: -0.8, z: -12 }, { x: 0, z: -22 }], 6.4, cobbleMat, "konaklar");
    this._addCurvedRoad(env, [{ x: -24, z: 0 }, { x: 0, z: 0 }, { x: 24, z: 0 }], 5.0, cobbleMat, "konaklar");

    [
      ["corner_cumba_konak", -9.5, 11.5, Math.PI / 2, 401],
      ["cumba_konak", 9.5, 11.5, -Math.PI / 2, 402],
      ["garden_house", -9.8, -1.5, Math.PI / 2, 403],
      ["courtyard_house", 9.8, -1.5, -Math.PI / 2, 404],
      ["whitewash_house", -11.0, -14.5, Math.PI / 2.6, 405],
      ["two_story_konak", 11.0, -14.5, -Math.PI / 2.6, 406],
      ["arch_passage", 0.4, 15.8, 0, 407],
      ["timber_house", -8.0, 23.0, Math.PI / 3, 408],
      ["yellow_stone_house", 8.0, 23.0, -Math.PI / 3, 409]
    ].forEach(([type, x, z, ry, seed]) => this._placeBuilding(env, colliders, type, x, z, ry, seed, "konaklar"));

    const f = B.createFountain(0, 0, -6.5); env.add(f); L.registerFountain(f);
    env.add(B.createBench(-4.2, 0, 4.5, Math.PI / 2));
    env.add(B.createBench(4.2, 0, 4.5, -Math.PI / 2));
    env.add(B.createLantern(-3.9, 0, 9.0)); env.add(B.createLantern(3.9, 0, 9.0));
    engine.addTubitakBanner(-3.9, 2.2, ironMat);

    // Meyve ağaçları + saksılar + mahalle kedileri!
    [["meyve", -14.5, 6.5, 1.05, 801], ["meyve", 14.5, 6.5, 1.0, 802], ["meyve", -14.0, -8.5, 1.1, 803],
     ["meyve", 14.0, -8.5, 1.05, 804], ["cinar", -6.5, 18.5, 1.08, 805], ["ihlamur", 6.5, 18.5, 1.1, 806]
    ].forEach(([k, x, z, sc, sd]) => this._addTree(env, k, x, z, sc, sd, "konaklar"));

    L.addWalkingNPC(env, [{ x: -1.8, z: 10 }, { x: -1.8, z: -9 }, { x: 1.8, z: -9 }, { x: 1.8, z: 10 }], 820, 1.05);
    L.addCat(env, -4.1, 0.48, 4.6, 0.9, 0xea580c);
    L.addCat(env, 4.1, 0.48, 4.4, -0.7, 0x1e293b);
    L.addPlazaPigeons(env, 0, 0.08, -6.5, 6);
  },

  // --------------------------------------------------------------------------
  // BÖLGE 6: KALELER BÖLGESİ (Kayalık Tepe, Sur Kalıntıları, Panoramik Manzara)
  // --------------------------------------------------------------------------
  _buildCastles(env, colliders, engine, cobbleMat, plazaMat, dirtMat, wallMat, ironMat, q) {
    const T = window.MirasEnvTex;
    const B = window.MirasBuildings3D;
    const L = window.MirasLivingWorld;

    this._addCurvedRoad(env, [{ x: 0, z: 22 }, { x: -1.2, z: 11 }, { x: 0, z: 2.5 }, { x: 0, z: -15 }], 5.6, dirtMat, "kaleler");
    this._addRoadSegment(env, 28, 16, 0, -14, 0, plazaMat, "kaleler", 0.04);
    // Tarihi sur burcu kalıntıları (alçak/doğal yamaç sınırı)
    this._addWall(env, colliders, -16, -24, 18, 4.8, 1.8, 0.15, wallMat, "kaleler");
    this._addWall(env, colliders, 16, -24, 18, 4.6, 1.8, -0.15, wallMat, "kaleler");
    env.add(B.createCastleSilhouette(38, T.getHeight(38, -32, "kaleler") - 2, -32));

    [["single_stone_house", -11.0, 9.5, Math.PI / 2.2, 501], ["stone_warehouse", 11.0, 9.5, -Math.PI / 2.2, 502],
     ["yellow_stone_house", -9.0, 20.0, Math.PI / 3, 503], ["single_stone_house", 9.0, 20.0, -Math.PI / 3, 504]
    ].forEach(([type, x, z, ry, seed]) => this._placeBuilding(env, colliders, type, x, z, ry, seed, "kaleler"));

    [["cam", -18, -8, 1.25, 901], ["ardic", 18, -8, 1.15, 902], ["ardic", -22, 6, 1.2, 903], ["cam", 22, 6, 1.3, 904]
    ].forEach(([k, x, z, sc, sd]) => this._addTree(env, k, x, z, sc, sd, "kaleler"));

    engine.addTubitakBanner(-3.8, 3.0, ironMat);
    env.add(B.createBench(4.2, 0, 2.0, -Math.PI / 2));
    env.add(B.createLantern(-3.8, 0, 8.0));
    L.addWalkingNPC(env, [{ x: -1.8, z: 10 }, { x: 0, z: -8 }, { x: 1.8, z: 10 }], 920, 1.0);
  },

  // --------------------------------------------------------------------------
  // BÖLGE 7: İLÇELER & KÜLTÜR ROTASI (Anadolu Kasaba Meydanı + Değirmen)
  // --------------------------------------------------------------------------
  _buildDistricts(env, colliders, engine, cobbleMat, plazaMat, dirtMat, wallMat, ironMat, q) {
    const B = window.MirasBuildings3D;
    const L = window.MirasLivingWorld;

    this._addRoadSegment(env, 32, 22, 0, -14, 0, plazaMat, "diger", 0.04);
    this._addCurvedRoad(env, [{ x: 0, z: 22 }, { x: 0.6, z: 10 }, { x: 0, z: 0 }, { x: 0, z: -12 }], 6.6, cobbleMat, "diger");
    [
      ["two_story_konak", -10.0, 9.0, Math.PI / 2, 601],
      ["traditional_bakery", 10.0, 9.0, -Math.PI / 2, 602],
      ["kilim_shop", -9.5, -1.5, Math.PI / 2, 603],
      ["historic_shop", 9.5, -1.5, -Math.PI / 2, 604],
      ["adobe_house", -9.0, 20.0, Math.PI / 3, 605],
      ["whitewash_house", 9.0, 20.0, -Math.PI / 3, 606]
    ].forEach(([type, x, z, ry, seed]) => this._placeBuilding(env, colliders, type, x, z, ry, seed, "diger"));

    const f = B.createFountain(0, 0, -6.0); env.add(f); L.registerFountain(f);
    engine.addTubitakBanner(-4.0, 2.0, ironMat);
    env.add(B.createBench(-4.2, 0, 5.5, Math.PI / 2));
    env.add(B.createLantern(-3.8, 0, 10)); env.add(B.createLantern(3.8, 0, 10));
    [["kavak", -16, -6, 1.15, 1001], ["kavak", 16, -6, 1.12, 1002], ["meyve", -14, 14, 1.0, 1003], ["cinar", 14, 14, 1.05, 1004]
    ].forEach(([k, x, z, sc, sd]) => this._addTree(env, k, x, z, sc, sd, "diger"));
    L.addWalkingNPC(env, [{ x: -1.8, z: 9 }, { x: -1.8, z: -7 }, { x: 1.8, z: -7 }, { x: 1.8, z: 9 }], 1020, 1.12);
    L.addPlazaPigeons(env, 0, 0.08, -6.0, 5);
  }
};
