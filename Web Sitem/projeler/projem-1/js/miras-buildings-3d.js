// ============================================================================
// SİVAS KÜLTÜREL MİRAS — 18 FARKLI GELENEKSEL ANADOLU YAPI TİPİ,
// ORTA ÇEVRE MAHALLE KÜTLELERİ (BEYAZ KÜP YOK!) VE SOKAK DETAYLARI
// ============================================================================

window.MirasBuildings3D = {
  TYPES: [
    "single_stone_house",
    "two_story_konak",
    "cumba_konak",
    "corner_cumba_konak",
    "timber_house",
    "garden_house",
    "courtyard_house",
    "historic_shop",
    "coppersmith_shop",
    "kilim_shop",
    "wood_workshop",
    "stone_warehouse",
    "bazaar_arcade",
    "arch_passage",
    "whitewash_house",
    "yellow_stone_house",
    "adobe_house",
    "traditional_bakery"
  ],

  _rng(seed) {
    let s = (seed >>> 0) || 1729;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  },

  _boxGeoCache: {},

  _getBoxGeo(w, h, d) {
    const key = `${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}`;
    if (this._boxGeoCache[key]) return this._boxGeoCache[key];
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.userData.shared = true;
    this._boxGeoCache[key] = geo;
    return geo;
  },

  _mats() {
    if (this._m) return this._m;
    this._m = {
      glass: new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.22, metalness: 0.35 }),
      iron: new THREE.MeshStandardMaterial({ color: 0x1c2129, roughness: 0.45, metalness: 0.72 }),
      copper: new THREE.MeshStandardMaterial({ color: 0xc26e38, roughness: 0.28, metalness: 0.85 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xc99c38, roughness: 0.30, metalness: 0.82 }),
      terra: new THREE.MeshStandardMaterial({ color: 0xa24e2b, roughness: 0.85 }),
      clothRed: new THREE.MeshStandardMaterial({ color: 0x8f2424, roughness: 0.92, side: THREE.DoubleSide }),
      clothCream: new THREE.MeshStandardMaterial({ color: 0xe6d6b8, roughness: 0.92, side: THREE.DoubleSide }),
      clothGreen: new THREE.MeshStandardMaterial({ color: 0x2f5d3e, roughness: 0.92, side: THREE.DoubleSide }),
      sack: new THREE.MeshStandardMaterial({ color: 0xb79d73, roughness: 0.95 }),
      water: new THREE.MeshStandardMaterial({ color: 0x3b8ea5, roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.82 })
    };
    Object.values(this._m).forEach((m) => { m.userData.shared = true; });
    return this._m;
  },

  _addBox(parent, w, h, d, x, y, z, mat, cast = true) {
    const m = new THREE.Mesh(this._getBoxGeo(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  },

  _addWindow(parent, x, y, z, rotY, woodMat, shutterMat, w = 1.05, h = 1.45) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this._addBox(g, w + 0.18, h + 0.18, 0.14, 0, 0, 0, woodMat, false);
    this._addBox(g, w, h, 0.08, 0, 0, 0.04, this._mats().glass, false);
    this._addBox(g, 0.06, h, 0.12, 0, 0, 0.06, woodMat, false);
    this._addBox(g, w, 0.06, 0.12, 0, 0.06, 0.06, woodMat, false);
    // Denizlik (sill)
    this._addBox(g, w + 0.30, 0.12, 0.24, 0, -h / 2 - 0.08, 0.08, woodMat, false);
    // Ahşap kepenk
    if (shutterMat) {
      this._addBox(g, w * 0.42, h, 0.07, -w / 2 - w * 0.22, 0, 0.08, shutterMat, false);
      this._addBox(g, w * 0.42, h, 0.07, w / 2 + w * 0.22, 0, 0.08, shutterMat, false);
    }
    parent.add(g);
  },

  _addDoor(parent, x, y, z, rotY, stoneMat, woodMat, w = 1.45, h = 2.45) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this._addBox(g, w + 0.38, h + 0.24, 0.22, 0, h / 2, 0, stoneMat, true);
    this._addBox(g, w, h, 0.12, 0, h / 2, 0.06, woodMat, false);
    this._addBox(g, 0.06, h, 0.14, 0, h / 2, 0.08, this._mats().iron, false);
    // Kapı tokmağı halkaları
    const kL = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12), this._mats().brass);
    kL.position.set(-0.22, h * 0.46, 0.15);
    const kR = kL.clone();
    kR.position.x = 0.22;
    g.add(kL, kR);
    parent.add(g);
  },

  _addPitchedRoof(parent, w, d, yBase, height, tileMat, stoneMat, withChimney = true, chimneyOff = 0.25) {
    // Saçaklı kırma kiremit çatı
    const eave = 0.65;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, height, 4), tileMat);
    roof.position.y = yBase + height * 0.46;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set((w + eave * 2) / Math.max(w, d), 1.0, (d + eave * 2) / Math.max(w, d));
    roof.castShadow = true;
    roof.receiveShadow = true;
    parent.add(roof);

    // Koyu saçak altı korniş gölgesi
    this._addBox(parent, w + eave * 1.65, 0.22, d + eave * 1.65, 0, yBase - 0.04, 0, window.MirasEnvTex.getWoodMat(2), true);

    let chimneyTip = null;
    if (withChimney) {
      const cx = w * chimneyOff;
      const cz = -d * 0.14;
      const ch = 1.65;
      this._addBox(parent, 0.62, ch, 0.62, cx, yBase + height * 0.55 + 0.35, cz, stoneMat, true);
      this._addBox(parent, 0.78, 0.14, 0.78, cx, yBase + height * 0.55 + 0.35 + ch / 2, cz, tileMat, false);
      chimneyTip = new THREE.Vector3(cx, yBase + height * 0.55 + 0.35 + ch / 2 + 0.15, cz);
    }
    return chimneyTip;
  },

  // --------------------------------------------------------------------------
  // 18 FARKLI YAPI ÜRETİCİSİ — Her yapı gerçekçi tabanlı (y=0), smokePoints kaydeder!
  // --------------------------------------------------------------------------
  createBuilding(type, seed = 1, opts = {}) {
    const T = window.MirasEnvTex;
    const rng = this._rng(seed);
    const grp = new THREE.Group();
    grp.userData.type = type;
    grp.userData.smokePoints = [];

    const stoneMat = T.getStoneMasonryMat(type === "yellow_stone_house" ? 0 : (type === "single_stone_house" || type === "stone_warehouse" ? 1 : (opts.stoneVariant ?? Math.floor(rng() * 3))));
    const plasterMat = T.getPlasterMat(type === "whitewash_house" ? 2 : (type === "adobe_house" ? 4 : Math.floor(rng() * 6)));
    const tileMat = T.getRoofTileMat(Math.floor(rng() * 3));
    const woodMat = T.getWoodMat(Math.floor(rng() * 4));
    const shutterMat = rng() > 0.35 ? T.getWoodMat(rng() > 0.5 ? 4 : 0) : null;
    const M = this._mats();

    const w = opts.w || (6.2 + rng() * 2.4);
    const d = opts.d || (5.8 + rng() * 1.8);
    let colW = w;
    let colD = d;

    const addCumba = (cx, yBase, cz, cw, ch, cd, side = 0) => {
      const cg = new THREE.Group();
      cg.position.set(cx, yBase + ch / 2, cz);
      this._addBox(cg, cw, ch, cd, 0, 0, 0, plasterMat, true);
      // Ahşap köşe dikmeleri (eliböğründe)
      this._addBox(cg, 0.14, ch, 0.14, -cw / 2 + 0.06, 0, cd / 2 - 0.06, woodMat, false);
      this._addBox(cg, 0.14, ch, 0.14, cw / 2 - 0.06, 0, cd / 2 - 0.06, woodMat, false);
      // Alt eğik ahşap payanda (bracket)
      [-cw * 0.36, cw * 0.36].forEach((bx) => {
        const br = this._addBox(cg, 0.16, 1.05, 0.16, bx, -ch / 2 - 0.35, cd * 0.12, woodMat, false);
        br.rotation.x = 0.58;
      });
      this._addWindow(cg, -cw * 0.24, 0.08, cd / 2 + 0.04, 0, woodMat, shutterMat, 0.78, 1.25);
      this._addWindow(cg, cw * 0.24, 0.08, cd / 2 + 0.04, 0, woodMat, shutterMat, 0.78, 1.25);
      if (side !== 0) {
        this._addWindow(cg, side * (cw / 2 + 0.04), 0.08, 0, side * Math.PI / 2, woodMat, null, 0.72, 1.2);
      }
      grp.add(cg);
    };

    if (type === "single_stone_house" || type === "stone_warehouse" || type === "adobe_house") {
      const h = type === "stone_warehouse" ? 4.4 : 3.9 + rng() * 0.6;
      const bodyMat = type === "adobe_house" ? plasterMat : stoneMat;
      this._addBox(grp, w, h, d, 0, h / 2, 0, bodyMat, true);
      this._addDoor(grp, -w * 0.16, 0, d / 2 + 0.04, 0, stoneMat, woodMat, type === "stone_warehouse" ? 1.85 : 1.25, 2.25);
      this._addWindow(grp, w * 0.24, 2.0, d / 2 + 0.04, 0, woodMat, shutterMat, 0.9, 1.1);
      this._addWindow(grp, -w * 0.2, 2.0, -d / 2 - 0.04, Math.PI, woodMat, shutterMat, 0.85, 1.0);
      if (type === "adobe_house") {
        // Düz toprak/ahşap kiriş dam
        this._addBox(grp, w + 0.5, 0.35, d + 0.5, 0, h + 0.14, 0, T.getDirtRoadMat(), true);
        for (let bx = -w * 0.42; bx <= w * 0.42; bx += 0.95) {
          this._addBox(grp, 0.14, 0.14, d + 0.9, bx, h - 0.04, 0, woodMat, false);
        }
      } else {
        const ch = this._addPitchedRoof(grp, w, d, h, 1.7, tileMat, stoneMat, true, 0.25);
        if (ch && rng() > 0.5) grp.userData.smokePoints.push(ch);
      }
      if (type === "stone_warehouse") {
        this._addBox(grp, 0.72, 0.68, 0.72, w * 0.35, 0.34, d / 2 + 0.65, woodMat, true);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.86, 10), woodMat);
        barrel.position.set(w * 0.18, 0.43, d / 2 + 0.72);
        barrel.castShadow = true; grp.add(barrel);
      }
    } else if (type === "historic_shop" || type === "coppersmith_shop" || type === "kilim_shop" || type === "wood_workshop" || type === "traditional_bakery") {
      const h1 = 3.5;
      const h2 = rng() > 0.3 ? 3.2 : 0;
      this._addBox(grp, w, h1, d, 0, h1 / 2, 0, stoneMat, true);
      if (h2 > 0) {
        this._addBox(grp, w + 0.4, h2, d + 0.4, 0, h1 + h2 / 2, 0.12, plasterMat, true);
        this._addBox(grp, w + 0.55, 0.18, d + 0.55, 0, h1 + 0.02, 0.12, woodMat, false);
        this._addWindow(grp, -w * 0.26, h1 + 1.55, d / 2 + 0.36, 0, woodMat, shutterMat, 0.92, 1.32);
        this._addWindow(grp, w * 0.26, h1 + 1.55, d / 2 + 0.36, 0, woodMat, shutterMat, 0.92, 1.32);
        const ch = this._addPitchedRoof(grp, w + 0.4, d + 0.4, h1 + h2, 2.0, tileMat, stoneMat, true, -0.25);
        if (ch && (type === "traditional_bakery" || rng() > 0.55)) grp.userData.smokePoints.push(ch);
      } else {
        const ch = this._addPitchedRoof(grp, w, d, h1, 1.8, tileMat, stoneMat, true, 0.22);
        if (ch && type === "traditional_bakery") grp.userData.smokePoints.push(ch);
      }
      // Geniş ahşap vitrin + kemer + eğimli kumaş tente
      this._addDoor(grp, 0, 0, d / 2 + 0.05, 0, stoneMat, woodMat, 1.9, 2.35);
      const awnMat = type === "kilim_shop" ? M.clothRed : (type === "coppersmith_shop" ? M.clothCream : M.clothGreen);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.07, 1.45), awnMat);
      awning.position.set(0, 2.75, d / 2 + 0.72);
      awning.rotation.x = 0.28;
      awning.castShadow = true;
      grp.add(awning);
      // Tente direkleri
      [-w * 0.4, w * 0.4].forEach((px) => {
        this._addBox(grp, 0.08, 2.55, 0.08, px, 1.275, d / 2 + 1.34, woodMat, false);
      });

      // Esnaf özel detayları!
      if (type === "coppersmith_shop") {
        // Parlak bakır kazan/sini/ibrik tezgâhı
        this._addBox(grp, 2.2, 0.72, 0.7, -w * 0.12, 0.36, d / 2 + 0.65, woodMat, true);
        for (let i = 0; i < 4; i++) {
          const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.28, 10), i % 2 ? M.copper : M.brass);
          pot.position.set(-w * 0.12 - 0.7 + i * 0.46, 0.86, d / 2 + 0.65);
          pot.castShadow = false; grp.add(pot);
        }
        const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 16), M.copper);
        tray.rotation.x = Math.PI / 2;
        tray.position.set(w * 0.28, 1.65, d / 2 + 0.12);
        grp.add(tray);
      } else if (type === "kilim_shop") {
        // Duvara asılı canlı dokuma kilimler
        [-w * 0.28, w * 0.28].forEach((kx, ki) => {
          const km = new THREE.Mesh(
            new THREE.PlaneGeometry(1.15, 2.15),
            new THREE.MeshStandardMaterial({ map: T.getKilimTexture(ki + (seed % 3)), roughness: 0.94, side: THREE.DoubleSide })
          );
          km.position.set(kx, 1.55, d / 2 + 0.14);
          grp.add(km);
        });
      } else if (type === "traditional_bakery") {
        // Odun yığını & fırın taş ocağı çıkıntısı
        this._addBox(grp, 1.4, 1.8, 0.9, -w * 0.3, 0.9, d / 2 + 0.45, stoneMat, true);
        for (let ly = 0; ly < 3; ly++) {
          for (let lx = 0; lx < 4; lx++) {
            const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.75, 6), woodMat);
            log.rotation.x = Math.PI / 2;
            log.position.set(w * 0.22 + lx * 0.17, 0.1 + ly * 0.15, d / 2 + 0.55);
            grp.add(log);
          }
        }
      } else if (type === "wood_workshop") {
        this._addBox(grp, 2.1, 0.75, 0.8, 0, 0.375, d / 2 + 0.65, woodMat, true);
        this._addBox(grp, 1.4, 0.12, 0.55, 0, 0.81, d / 2 + 0.65, T.getWoodMat(3), false);
      } else {
        // Genel tarihî dükkân: hasır sepet / çuval / sebze-meyve kasası
        this._addBox(grp, 1.3, 0.58, 0.65, -w * 0.2, 0.29, d / 2 + 0.55, woodMat, true);
        const cr = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshStandardMaterial({ color: 0xde6b2c, roughness: 0.7 }));
        cr.position.set(-w * 0.2 - 0.25, 0.66, d / 2 + 0.55);
        const cr2 = cr.clone(); cr2.material = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 }); cr2.position.x += 0.32;
        const cr3 = cr.clone(); cr3.material = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.7 }); cr3.position.x += 0.62;
        grp.add(cr, cr2, cr3);
      }
    } else if (type === "bazaar_arcade") {
      const bw = 12.2;
      const bd = 5.4;
      colW = bw; colD = bd;
      this._addBox(grp, bw, 4.1, bd, 0, 2.05, 0, stoneMat, true);
      // 3 kemerli çarşı dükkan boşluğu & tenteleri
      [-3.8, 0, 3.8].forEach((ox, i) => {
        this._addDoor(grp, ox, 0, bd / 2 + 0.04, 0, stoneMat, woodMat, 2.1, 2.55);
        const awn = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 1.4), i === 0 ? M.clothRed : (i === 1 ? M.clothCream : M.clothGreen));
        awn.position.set(ox, 2.88, bd / 2 + 0.68);
        awn.rotation.x = 0.25; awn.castShadow = true; grp.add(awn);
        if (i === 1) {
          const km = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.8), new THREE.MeshStandardMaterial({ map: T.getKilimTexture(seed % 3), side: THREE.DoubleSide }));
          km.position.set(ox + 1.15, 1.45, bd / 2 + 0.14); grp.add(km);
        }
      });
      this._addPitchedRoof(grp, bw, bd, 4.1, 2.1, tileMat, stoneMat, true, -0.3);
    } else if (type === "arch_passage") {
      // Sokak üstünden geçen kemerli sabat geçidi!
      colW = 0; colD = 0; // Yalnızca yan ayaklara çarpışma
      const span = 8.4;
      this._addBox(grp, 2.4, 7.6, 5.2, -span / 2, 3.8, 0, stoneMat, true);
      this._addBox(grp, 2.4, 7.6, 5.2, span / 2, 3.8, 0, stoneMat, true);
      this._addBox(grp, span + 2.4, 3.2, 5.4, 0, 6.2, 0, plasterMat, true);
      this._addWindow(grp, -1.8, 6.25, 2.75, 0, woodMat, shutterMat, 0.9, 1.3);
      this._addWindow(grp, 0, 6.25, 2.75, 0, woodMat, shutterMat, 0.9, 1.3);
      this._addWindow(grp, 1.8, 6.25, 2.75, 0, woodMat, shutterMat, 0.9, 1.3);
      this._addWindow(grp, 0, 6.25, -2.75, Math.PI, woodMat, shutterMat, 0.9, 1.3);
      this._addPitchedRoof(grp, span + 2.6, 5.4, 7.8, 2.0, tileMat, stoneMat, false);
      grp.userData.customPierSpan = span / 2;
    } else {
      // İki katlı konak, cumbalı konak, köşe başı konağı, bahçeli/avlulu, beyaz/sarı/ahşap ev
      const h1 = 3.6 + rng() * 0.4;
      const h2 = 3.4 + rng() * 0.5;
      const gMat = (type === "whitewash_house" || type === "timber_house") ? plasterMat : stoneMat;
      this._addBox(grp, w, h1, d, 0, h1 / 2, 0, gMat, true);
      this._addBox(grp, w + 0.16, 0.20, d + 0.16, 0, h1, 0, woodMat, false);
      this._addBox(grp, w, h2, d, 0, h1 + h2 / 2, 0, plasterMat, true);

      // Ahşap hatıllar
      if (type === "timber_house" || rng() > 0.5) {
        [-w * 0.46, 0, w * 0.46].forEach((hx) => {
          this._addBox(grp, 0.16, h2, d + 0.08, hx, h1 + h2 / 2, 0, woodMat, false);
        });
      }

      // Cumba varyasyonları
      if (type === "cumba_konak" || type === "corner_cumba_konak" || type === "courtyard_house") {
        addCumba(0, h1, d / 2 + 0.48, w * 0.58, h2 * 0.94, 1.12, 1);
      }
      if (type === "corner_cumba_konak") {
        addCumba(w / 2 + 0.42, h1, 0, 1.05, h2 * 0.94, d * 0.54, 0);
      }

      // Giriş kapısı + zemin kat & arka cephe pencereleri
      this._addDoor(grp, -w * 0.18, 0, d / 2 + 0.04, 0, stoneMat, woodMat, 1.4, 2.45);
      this._addWindow(grp, w * 0.25, 2.0, d / 2 + 0.04, 0, woodMat, null, 0.85, 1.1);
      this._addWindow(grp, -w * 0.26, h1 + h2 * 0.52, -d / 2 - 0.04, Math.PI, woodMat, shutterMat, 0.95, 1.3);
      this._addWindow(grp, w * 0.26, h1 + h2 * 0.52, -d / 2 - 0.04, Math.PI, woodMat, shutterMat, 0.95, 1.3);
      if (type !== "cumba_konak" && type !== "corner_cumba_konak") {
        this._addWindow(grp, -w * 0.26, h1 + h2 * 0.52, d / 2 + 0.04, 0, woodMat, shutterMat, 0.95, 1.32);
        this._addWindow(grp, 0, h1 + h2 * 0.52, d / 2 + 0.04, 0, woodMat, shutterMat, 0.95, 1.32);
        this._addWindow(grp, w * 0.26, h1 + h2 * 0.52, d / 2 + 0.04, 0, woodMat, shutterMat, 0.95, 1.32);
      }

      // Bahçe duvarı & saksılı çiçek (garden_house / courtyard_house)
      if (type === "garden_house" || type === "courtyard_house") {
        this._addBox(grp, w * 0.42, 1.85, 0.48, -w * 0.30, 0.925, d / 2 + 2.4, stoneMat, true);
        this._addBox(grp, w * 0.42, 1.85, 0.48, w * 0.30, 0.925, d / 2 + 2.4, stoneMat, true);
        this._addBox(grp, 0.48, 1.85, 2.4, -w / 2, 0.925, d / 2 + 1.2, stoneMat, true);
        this._addBox(grp, 0.48, 1.85, 2.4, w / 2, 0.925, d / 2 + 1.2, stoneMat, true);
      }

      const ch = this._addPitchedRoof(grp, w, d, h1 + h2, 2.2 + rng() * 0.5, tileMat, stoneMat, true, (rng() > 0.5 ? 0.25 : -0.25));
      if (ch && rng() > 0.58) grp.userData.smokePoints.push(ch);

      // Kapı önü saksı çiçeği
      if (window.MirasNature3D && rng() > 0.3) {
        const colors = ["#c82333", "#ea580c", "#d63384", "#9333ea"];
        const pot = window.MirasNature3D.createPlanter({ seed: seed + 17, flowerColor: colors[seed % colors.length], scale: 0.9 });
        pot.position.set(w * 0.26, 0, d / 2 + 0.55);
        grp.add(pot);
      }
    }

    grp.userData.colSize = { w: colW, d: colD };
    return grp;
  },

  // --------------------------------------------------------------------------
  // ORTA ÇEVRE MAHALLE KÜTLELERİ (50–120 m) — BEYAZ/DOKUSUZ KÜP YASAK!
  // Kiremit çatılı, bacalı, pencereli gerçekçi silüet ev kümeleri
  // --------------------------------------------------------------------------
  createMidgroundHouseCluster(seed, count = 18, radiusMin = 42, radiusMax = 88, zoneId = "merkez") {
    const T = window.MirasEnvTex;
    const rng = this._rng(seed);
    const grp = new THREE.Group();
    grp.name = "MidgroundNeighborhood";

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.28;
      // Tarihî Köprüler ve Kaleler'de nehir/vadi çizgisine çok koyma
      const r = radiusMin + rng() * (radiusMax - radiusMin);
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      if (zoneId === "kopruler" && Math.abs(z - (Math.sin(x * 0.055) * 4.5 - 6)) < 17) continue;

      const y = T.getHeight(x, z, zoneId);
      const w = 6.5 + rng() * 5.0;
      const d = 5.5 + rng() * 4.5;
      const h = 4.6 + rng() * 4.2;
      const hg = new THREE.Group();
      const bodyMat = rng() > 0.45 ? T.getPlasterMat(Math.floor(rng() * 6)) : T.getStoneMasonryMat(Math.floor(rng() * 3));
      const tileMat = T.getRoofTileMat(Math.floor(rng() * 3));

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
      body.position.y = h / 2;
      body.receiveShadow = true;
      hg.add(body);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.2 + rng() * 0.8, 4), tileMat);
      roof.position.y = h + 1.0;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set((w + 0.8) / Math.max(w, d), 1.0, (d + 0.8) / Math.max(w, d));
      hg.add(roof);

      // Koyu pencere şeritleri (dokusuz blok hissini tamamen kaldırır)
      const wStrip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.0, d + 0.12), this._mats().glass);
      wStrip.position.y = h * 0.65;
      hg.add(wStrip);

      hg.position.set(x, y - 0.6, z);
      hg.rotation.y = ang + (rng() - 0.5) * 0.6;
      grp.add(hg);
    }
    return grp;
  },

  // --------------------------------------------------------------------------
  // GERÇEKÇİ SOKAK & MEYDAN DONATILARI
  // --------------------------------------------------------------------------
  createFountain(x, y, z) {
    const T = window.MirasEnvTex;
    const M = this._mats();
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const stone = T.getStoneMasonryMat(1);
    // Sekizgen taş havuz
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.72, 8), stone);
    rim.position.y = 0.36; rim.castShadow = true; rim.receiveShadow = true;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, 0.12, 8), M.water);
    water.position.y = 0.56;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.55, 8), stone);
    stem.position.y = 1.0; stem.castShadow = true;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.34, 0.28, 8), stone);
    basin.position.y = 1.65;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.45, 8), M.brass);
    spout.position.y = 1.98;
    // Akan ince su hüzmeleri
    const jets = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const jet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.045, 1.12, 6),
        new THREE.MeshBasicMaterial({ color: 0xcbe8f6, transparent: true, opacity: 0.65 })
      );
      jet.position.set(Math.cos(a) * 0.42, 1.12, Math.sin(a) * 0.42);
      jet.rotation.z = -Math.cos(a) * 0.28;
      jet.rotation.x = Math.sin(a) * 0.28;
      g.add(jet);
      jets.push(jet);
    }
    g.add(rim, water, stem, basin, spout);
    g.userData.waterJets = jets;
    g.userData.isFountain = true;
    return g;
  },

  createBench(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rotY;
    const wood = window.MirasEnvTex.getWoodMat(1);
    const iron = this._mats().iron;
    this._addBox(g, 2.0, 0.1, 0.56, 0, 0.44, 0, wood, true);
    this._addBox(g, 2.0, 0.42, 0.08, 0, 0.72, -0.24, wood, true);
    [-0.82, 0.82].forEach((lx) => {
      this._addBox(g, 0.08, 0.44, 0.52, lx, 0.22, 0, iron, false);
      this._addBox(g, 0.08, 0.36, 0.08, lx, 0.62, -0.24, iron, false);
    });
    return g;
  },

  createLantern(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const iron = this._mats().iron;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 3.85, 8), iron);
    pole.position.y = 1.925; pole.castShadow = true;
    const arm = this._addBox(g, 0.18, 0.12, 0.18, 0, 3.86, 0, iron, false);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.38, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xffe4a1, emissive: 0xd99b38, emissiveIntensity: 0.35, roughness: 0.2 })
    );
    glass.position.y = 4.08;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 4), iron);
    cap.position.y = 4.38; cap.rotation.y = Math.PI / 4;
    g.add(pole, arm, glass, cap);
    return g;
  },

  createWoodenCart(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rotY;
    const wood = window.MirasEnvTex.getWoodMat(1);
    const iron = this._mats().iron;
    const sack = this._mats().sack;
    this._addBox(g, 2.8, 0.18, 1.45, 0, 0.68, 0, wood, true);
    this._addBox(g, 2.8, 0.48, 0.1, 0, 0.96, 0.68, wood, true);
    this._addBox(g, 2.8, 0.48, 0.1, 0, 0.96, -0.68, wood, true);
    // Tekerlekler
    [-0.78, 0.78].forEach((wz) => {
      const wh = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 8, 18), iron);
      wh.position.set(0, 0.56, wz); wh.castShadow = true; g.add(wh);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 8), wood);
      hub.rotation.x = Math.PI / 2; hub.position.set(0, 0.56, wz); g.add(hub);
    });
    // Çekme kolları
    this._addBox(g, 1.5, 0.1, 0.1, 1.9, 0.52, 0.42, wood, true).rotation.z = -0.18;
    this._addBox(g, 1.5, 0.1, 0.1, 1.9, 0.52, -0.42, wood, true).rotation.z = -0.18;
    // Tahıl çuvalları
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), sack);
      s.scale.set(1.25, 0.85, 0.9);
      s.position.set(-0.6 + (i % 2) * 0.82, 0.98 + Math.floor(i / 2) * 0.42, (i % 2 ? -0.22 : 0.22));
      s.castShadow = true; g.add(s);
    }
    return g;
  },

  createStoneArchGate(x, y, z, rotY, label, sub) {
    const T = window.MirasEnvTex;
    const stone = T.getStoneMasonryMat(0);
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rotY;
    this._addBox(g, 1.25, 5.4, 1.25, -4.4, 2.7, 0, stone, true);
    this._addBox(g, 1.25, 5.4, 1.25, 4.4, 2.7, 0, stone, true);
    this._addBox(g, 10.2, 1.25, 1.38, 0, 5.5, 0, stone, true);
    this._addBox(g, 10.6, 0.34, 1.65, 0, 6.22, 0, T.getRoofTileMat(0), true);
    if (window.MirasPBR?.createStreetSignTexture) {
      const tex = window.MirasPBR.createStreetSignTexture(label, sub);
      const pl = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.86, 0.14), new THREE.MeshBasicMaterial({ map: tex }));
      pl.position.set(0, 5.5, 0.72);
      const plB = pl.clone(); plB.position.z = -0.72; plB.rotation.y = Math.PI;
      g.add(pl, plB);
    }
    return g;
  },

  createCastleSilhouette(x, y, z) {
    const stone = window.MirasEnvTex.getStoneMasonryMat(2);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    // Divriği Kalesi & sur burçları silüeti (uzak kayalık tepe üzerinde!)
    this._addBox(g, 28, 7.5, 4, 0, 3.75, 0, stone, false);
    this._addBox(g, 6, 12.5, 6, -12, 6.25, 0, stone, false);
    this._addBox(g, 5.5, 10.5, 5.5, 12, 5.25, 0, stone, false);
    this._addBox(g, 5, 9.2, 5, 0, 4.6, -2, stone, false);
    // Mazgallar
    for (let bx = -12; bx <= 12; bx += 3.2) {
      this._addBox(g, 1.4, 1.2, 4.2, bx, 8.0, 0, stone, false);
    }
    return g;
  }
};
