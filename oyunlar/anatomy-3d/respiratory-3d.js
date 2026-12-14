/**
 * 7. Sınıf Fen Bilimleri - Solunum Sistemi 3D Sanal Laboratuvarı
 * Anatomik 3B Solunum Organları, 3B Kubbeli Kaslı Diyafram, Yarı Saydam 3B Göğüs Kafesi,
 * 3B Şişe-Balon Diyafram Düzeneği ve 3B Alveol-Kılcal Damar Gaz Alışverişi
 *
 * Modeller:
 *  - NIH HuBMAP CCF (CC BY 4.0): larynx.glb, trachea.glb, bronchus.glb
 *  - BodyParts3D (CC BY-SA 2.1 JP): lungs.glb
 */
(function (global) {
  'use strict';

  const ORGANS_META = {
    burun: {
      title: '1. Burun (Hava Girişi ve Filtre)',
      role: 'Havanın solunum sistemine ilk giriş kapısıdır. Burun kılları ve mukus havayı süzer; kılcal damarlar havayı ısıtır ve mukus nemlendirir.',
      explodeVec: [0, 0.35, 0.40]
    },
    yutak: {
      title: '2. Yutak (Farinks)',
      role: 'Burun ve ağız boşluğunun arkasında yer alır. Burundan gelen temizlenmiş havayı gırtlağa doğru yönlendirir.',
      explodeVec: [0, 0.28, 0.22]
    },
    girtlak: {
      title: '3. Gırtlak (Larinks & Ses Telleri)',
      role: 'Yutaktan gelen havayı soluk borusuna iletir. İçindeki ses telleri havanın geçişiyle titreşerek ses oluşumunda görev alır.',
      explodeVec: [0, 0.22, 0.30]
    },
    soluk: {
      title: '4. Soluk Borusu (Trakea)',
      role: 'Üst üste dizilmiş kıkırdak halkalardan oluşur; bu sayede her zaman açık kalır ve havayı bronşlara iletir.',
      explodeVec: [0, 0.14, 0.25]
    },
    brons: {
      title: '5. Sağ ve Sol Bronşlar',
      role: 'Soluk borusunun iki ana kola ayrıldığı bölümdür. Havayı sağ ve sol akciğerlere dağıtarak bronşçuklara ulaştırır.',
      explodeVec: [0, 0.08, 0.28]
    },
    akciger: {
      title: '6. Akciğerler (Sağ & Sol)',
      role: 'Göğüs boşluğunda yer alan süngerimsi temel solunum organlarıdır. Soluk alırken genişler, soluk verirken küçülür.',
      explodeVec: [0, 0.10, -0.30]
    },
    alveol: {
      title: '7. Alveoller (Hava Kesecikleri)',
      role: 'Akciğer içindeki milyonlarca mikroskobik hava keseciğidir. Etrafını saran kılcal damarlarla O₂ ve CO₂ gaz alışverişi burada gerçekleşir.',
      explodeVec: [0.35, 0.05, 0.20]
    },
    diyafram: {
      title: '8. Diyafram Kası (Kubbeli Yapı)',
      role: 'Göğüs boşluğu ile karın boşluğunu ayıran kaslı kubbedir. Soluk alırken kasılıp aşağı inerek yassılaşır; sakin soluk verirken gevşeyip yukarı doğru kubbeleşir.',
      explodeVec: [0, -0.45, 0.25]
    },
    gogus: {
      title: '9. Göğüs Kafesi (Kaburgalar)',
      role: 'Kaburgalar ve göğüs kemiğinden oluşur. Akciğerleri korur; soluk alırken yukarı ve dışarı doğru genişleyip göğüs boşluğunu büyütür.',
      explodeVec: [0, 0.16, 0.45]
    }
  };

  function makeCurveTube(points, radius, color, matOpts) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const geom = new THREE.TubeGeometry(curve, 36, radius, 12, false);
    const mat = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.4, metalness: 0.05 }, matOpts || {}));
    return { curve, mesh: new THREE.Mesh(geom, mat) };
  }

  function createRespiratoryLab3D(container, callbacks) {
    const cb = callbacks || {};
    const viewer = global.AnatomyViewerCore.createViewer(container, {
      onSelectOrgan(id, info) {
        if (cb.onSelectOrgan) cb.onSelectOrgan(id, info);
      },
      onPointerDownMesh(mesh) {
        let p = mesh;
        while (p) {
          if (p.userData && p.userData.alvGasType && cb.onClickAlveoliParticle) {
            cb.onClickAlveoliParticle(p.userData.alvGasType);
            return true;
          }
          p = p.parent;
        }
        return false;
      }
    });

    if (!viewer.init()) return null;

    const scene = viewer.getScene();
    const mainSystemGroup = new THREE.Group();
    const bottle3DGroup = new THREE.Group();
    const alveoli3DGroup = new THREE.Group();
    const airway3DGroup = new THREE.Group();

    bottle3DGroup.visible = false;
    alveoli3DGroup.visible = false;
    airway3DGroup.visible = false;

    scene.add(mainSystemGroup);
    scene.add(bottle3DGroup);
    scene.add(alveoli3DGroup);
    scene.add(airway3DGroup);

    const state = {
      mode: 'exp2',        // 'exp2'|'exp1'|'exp3'|'exp4'|'exp5'|'exp6'|'exp7'|'exp8'|'link'|'health'
      rate: 14,            // 8..40 breaths/min
      speed: 1,
      isPlaying: true,
      manualMode: false,   // false = auto cycle, true = manual hold/bottle pull
      lungExpand: 0.35,    // 0 (exhaled dome high) .. 1 (inhaled flattened diaphragm & inflated lungs)
      targetExpand: 0.35,
      autoPhase: 0.25,     // 0..1 continuous cycle
      cycles: 0,
      lastCycleIdx: 0,
      bottlePull: 0.35,
      bottleSyncHuman: true,
      alvMode: 'both',     // 'o2' | 'co2' | 'both'
      alvPaused: false,
      alvSpeed: 1,
      alvParticlesVis: true,
      airEnv: 'clean',
      loaded: false
    };

    const refs = {
      lungsGroup: null,
      ribPairs: [],
      ribGroup: null,
      diaphragmGeom: null,
      diaphragmBaseY: null,
      diaphragmGroup: null,
      alveoliInLungs: null,
      airParticles: [],
      airCurve: null,
      bottleBalloonL: null,
      bottleBalloonR: null,
      bottleMembraneMesh: null,
      bottleMembraneGeom: null,
      bottleHandle: null,
      alvO2Spheres: [],
      alvCO2Spheres: [],
      alvRBCs: [],
      airwayParticles: []
    };

    // ------------------------------------------------------------------
    // 1. İNSAN SOLUNUM SİSTEMİ + 3B GÖĞÜS KAFESİ + KUBBELİ DİYAFRAM
    // ------------------------------------------------------------------
    function buildHumanThoraxAndDiaphragm() {
      const torsoFrame = viewer.createHumanTorsoFrame();
      torsoFrame.position.set(0, 0.05, -0.04);
      mainSystemGroup.add(torsoFrame);

      // 1. Burun (Anatomik Burun Boşluğu & Konkalar)
      const burunGroup = new THREE.Group();
      const nasalBridge = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.26, 16),
        new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.48 })
      );
      nasalBridge.rotation.x = Math.PI * 0.42;
      nasalBridge.position.set(0, 1.94, 0.32);
      const nasalChamber = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 0.22),
        new THREE.MeshPhysicalMaterial({ color: 0xfb923c, transparent: true, opacity: 0.72, roughness: 0.35 })
      );
      nasalChamber.position.set(0, 1.94, 0.18);
      burunGroup.add(nasalBridge, nasalChamber);
      mainSystemGroup.add(burunGroup);
      viewer.registerOrgan('burun', burunGroup, ORGANS_META.burun);

      // 2. Yutak (Farinks Kanalı)
      const yutakT = makeCurveTube([[0, 1.93, 0.08], [0, 1.72, 0.04], [0, 1.48, 0.03]], 0.068, 0xfb7185, { roughness: 0.45 });
      const yutakGroup = new THREE.Group();
      yutakGroup.add(yutakT.mesh);
      mainSystemGroup.add(yutakGroup);
      viewer.registerOrgan('yutak', yutakGroup, ORGANS_META.yutak);

      // 8. GERÇEK 3B KUBBELİ KASLI DİYAFRAM (Parametrik kas kubbesi — düz çizgi değil!)
      const diagGroup = new THREE.Group();
      diagGroup.position.set(0, 0.04, 0);
      const segsR = 28;
      const segsT = 36;
      const diagGeom = new THREE.CylinderGeometry(0.76, 0.80, 0.06, segsT, 6, false);
      // Üst ve alt köşeleri kubbe şeklinde kalıpla:
      const posAttr = diagGeom.attributes.position;
      const basePos = new Float32Array(posAttr.array.length);
      for (let i = 0; i < posAttr.count; i++) {
        basePos[i * 3] = posAttr.getX(i);
        basePos[i * 3 + 1] = posAttr.getY(i);
        basePos[i * 3 + 2] = posAttr.getZ(i);
      }
      refs.diaphragmGeom = diagGeom;
      refs.diaphragmBaseY = basePos;

      const diagMat = new THREE.MeshStandardMaterial({
        color: 0xea580c,
        roughness: 0.48,
        metalness: 0.06,
        emissive: 0x7c2d12,
        emissiveIntensity: 0.12
      });
      const diagMesh = new THREE.Mesh(diagGeom, diagMat);
      diagMesh.scale.set(1.02, 1, 0.72); // Göğüs-karın eliptik kesiti
      diagGroup.add(diagMesh);

      // Merkezi tendon (diyafram tepe bağ dokusu vurgusu)
      const tendon = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 18, 12),
        new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.55 })
      );
      tendon.scale.set(1.3, 0.25, 0.85);
      tendon.position.set(0, 0.08, 0);
      diagGroup.add(tendon);
      diagGroup.userData.tendon = tendon;

      refs.diaphragmGroup = diagGroup;
      mainSystemGroup.add(diagGroup);
      viewer.registerOrgan('diyafram', diagGroup, ORGANS_META.diyafram);

      // 9. YARI SAYDAM 3B GÖĞÜS KAFESİ (Sternum + 7 çift kavisli gerçek kaburga)
      const ribGroup = new THREE.Group();
      const boneMat = new THREE.MeshPhysicalMaterial({
        color: 0xf1f5f9,
        transparent: true,
        opacity: 0.42,
        roughness: 0.35,
        metalness: 0.05
      });
      // Sternum (Göğüs kemiği)
      const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.05), boneMat.clone());
      sternum.position.set(0, 0.65, 0.46);
      ribGroup.add(sternum);

      for (let i = 0; i < 6; i++) {
        const y = 0.96 - i * 0.125;
        const w = 0.52 + Math.sin((i / 5) * Math.PI * 0.85) * 0.24;
        for (const side of [-1, 1]) {
          const pts = [
            [side * 0.06, y + 0.04, -0.32],
            [side * w, y, 0.0],
            [side * (w * 0.68), y - 0.05, 0.34],
            [side * 0.05, y - 0.02, 0.45]
          ];
          const ribT = makeCurveTube(pts, 0.022, 0xf8fafc, { transparent: true, opacity: 0.45, roughness: 0.32 });
          ribGroup.add(ribT.mesh);
          refs.ribPairs.push({ mesh: ribT.mesh, side, baseY: y });
        }
      }
      refs.ribGroup = ribGroup;
      mainSystemGroup.add(ribGroup);
      viewer.registerOrgan('gogus', ribGroup, ORGANS_META.gogus);

      // 7. İç Alveol Dallanma Vurgusu (Akciğer içinde parlayan bronşiol ve üzüm salkımı alveol kümesi)
      const innerAlv = new THREE.Group();
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.048, 12, 10),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.28 })
          );
          orb.position.set(side * (0.28 + (i % 3) * 0.08), 0.52 + Math.floor(i / 3) * 0.14, 0.02 + ((i % 2) - 0.5) * 0.08);
          innerAlv.add(orb);
        }
      }
      refs.alveoliInLungs = innerAlv;
      mainSystemGroup.add(innerAlv);
      viewer.registerOrgan('alveol', innerAlv, ORGANS_META.alveol);

      // Hava Yolu Parçacıkları (Burun -> Yutak -> Gırtlak -> Soluk Borusu -> Bronşlar)
      const airCurveL = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.94, 0.28),
        new THREE.Vector3(0, 1.85, 0.06),
        new THREE.Vector3(0, 1.45, 0.03),
        new THREE.Vector3(0, 1.10, 0.02),
        new THREE.Vector3(-0.34, 0.72, 0.01)
      ]);
      const airCurveR = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.94, 0.28),
        new THREE.Vector3(0, 1.85, 0.06),
        new THREE.Vector3(0, 1.45, 0.03),
        new THREE.Vector3(0, 1.10, 0.02),
        new THREE.Vector3(0.34, 0.72, 0.01)
      ]);
      for (let i = 0; i < 14; i++) {
        const p = new THREE.Mesh(
          new THREE.SphereGeometry(0.032, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 })
        );
        mainSystemGroup.add(p);
        refs.airParticles.push({ mesh: p, curve: i % 2 === 0 ? airCurveL : airCurveR, t: i / 14 });
      }
    }

    // ------------------------------------------------------------------
    // 2. DENEY 3: 3B ŞİŞE–BALON DİYAFRAM DÜZENEĞİ
    // ------------------------------------------------------------------
    function buildBottleRig3D() {
      // Şeffaf plastik/cam fanus (Göğüs kafesi temsili)
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.12, 2.1, 36, 1, true),
        new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.05, side: THREE.DoubleSide, depthWrite: false })
      );
      jar.position.set(0, 0.1, 0);
      bottle3DGroup.add(jar);

      // Tıpa ve üst boyun
      const stopper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.24, 24),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 })
      );
      stopper.position.set(0, 1.20, 0);
      bottle3DGroup.add(stopper);

      // Y Borusu (Soluk borusu + Bronşlar)
      const yStem = makeCurveTube([[0, 1.65, 0], [0, 0.72, 0]], 0.075, 0x334155);
      const yL = makeCurveTube([[0, 0.75, 0], [-0.46, 0.45, 0]], 0.06, 0x334155);
      const yR = makeCurveTube([[0, 0.75, 0], [0.46, 0.45, 0]], 0.06, 0x334155);
      bottle3DGroup.add(yStem.mesh, yL.mesh, yR.mesh);

      // İki esnek pembe-mercan balon (Akciğerler)
      const mkBalloon = (x) => {
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 24, 20),
          new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.35, metalness: 0.05 })
        );
        b.scale.set(0.85, 1.25, 0.85);
        b.position.set(x, 0.16, 0);
        bottle3DGroup.add(b);
        return b;
      };
      refs.bottleBalloonL = mkBalloon(-0.48);
      refs.bottleBalloonR = mkBalloon(0.48);

      // Alttaki esnek turuncu diyafram zarı
      const memGeom = new THREE.CylinderGeometry(1.12, 1.12, 0.06, 36, 5);
      const memPos = memGeom.attributes.position;
      const memBase = new Float32Array(memPos.array.length);
      for (let i = 0; i < memPos.count; i++) {
        memBase[i * 3] = memPos.getX(i);
        memBase[i * 3 + 1] = memPos.getY(i);
        memBase[i * 3 + 2] = memPos.getZ(i);
      }
      memGeom.userData.base = memBase;
      refs.bottleMembraneGeom = memGeom;
      const memMesh = new THREE.Mesh(
        memGeom,
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 })
      );
      memMesh.position.set(0, -0.95, 0);
      refs.bottleMembraneMesh = memMesh;
      bottle3DGroup.add(memMesh);

      const handle = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 16, 14),
        new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.3 })
      );
      handle.position.set(0, -1.06, 0);
      refs.bottleHandle = handle;
      bottle3DGroup.add(handle);
    }

    // ------------------------------------------------------------------
    // 3. DENEY 4: YAKINLAŞTIRILMIŞ 3B ALVEOL & KILCAL DAMAR GAZ ALIŞVERİŞİ
    // ------------------------------------------------------------------
    function buildAlveoli3D() {
      // Üzüm salkımı şeklinde 3B Alveol kesecikleri (yarı saydam ince duvar)
      const sacMat = new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.56,
        roughness: 0.2,
        side: THREE.DoubleSide
      });
      const sacPositions = [
        [0, 0.55, 0, 0.72],
        [-0.55, 0.25, 0.25, 0.46],
        [0.55, 0.25, 0.25, 0.46],
        [0, 0.15, -0.45, 0.48],
        [-0.38, 0.78, -0.22, 0.40],
        [0.38, 0.78, -0.22, 0.40]
      ];
      sacPositions.forEach(([x, y, z, r]) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 20), sacMat);
        s.position.set(x, y, z);
        alveoli3DGroup.add(s);
      });
      // Üst bronşiol girişi
      const duct = makeCurveTube([[0, 1.85, 0], [0, 1.05, 0]], 0.20, 0xfda4af, { transparent: true, opacity: 0.65 });
      alveoli3DGroup.add(duct.mesh);

      // Kılcal Damar Yatağı (Alveolü saran yarı saydam damar)
      const capCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.1, -0.68, 0.2),
        new THREE.Vector3(-0.95, -0.48, 0.42),
        new THREE.Vector3(0, -0.35, 0.46),
        new THREE.Vector3(0.95, -0.48, 0.42),
        new THREE.Vector3(2.1, -0.68, 0.2)
      ]);
      const capTube = new THREE.Mesh(
        new THREE.TubeGeometry(capCurve, 48, 0.26, 18, false),
        new THREE.MeshPhysicalMaterial({ color: 0xf87171, transparent: true, opacity: 0.36, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false })
      );
      alveoli3DGroup.add(capTube);

      // Akan Alyuvarlar (Kılcal damar içinde)
      for (let i = 0; i < 8; i++) {
        const rbc = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 }));
        rbc.scale.set(1, 0.42, 1);
        alveoli3DGroup.add(rbc);
        refs.alvRBCs.push({ mesh: rbc, curve: capCurve, t: i / 8 });
      }

      // O₂ Molekülleri (Mavi: Alveolden -> Kılcal Damara)
      for (let i = 0; i < 8; i++) {
        const sp = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 16, 14),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x38bdf8, emissiveIntensity: 0.55 })
        );
        sp.userData.alvGasType = 'o2';
        alveoli3DGroup.add(sp);
        refs.alvO2Spheres.push({ mesh: sp, t: i / 8, xOff: ((i % 4) - 1.5) * 0.35 });
      }

      // CO₂ Molekülleri (Turuncu: Kılcal Damardan -> Alveole ve Yukarı)
      for (let i = 0; i < 8; i++) {
        const sp = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 16, 14),
          new THREE.MeshStandardMaterial({ color: 0xea580c, emissive: 0xfb923c, emissiveIntensity: 0.55 })
        );
        sp.userData.alvGasType = 'co2';
        alveoli3DGroup.add(sp);
        refs.alvCO2Spheres.push({ mesh: sp, t: (i + 0.5) / 8, xOff: ((i % 4) - 1.5) * 0.35 });
      }
    }

    // ------------------------------------------------------------------
    // 4. DENEY 8: 3B BURUN HAVA YOLU FİLTRELEME TÜNELİ
    // ------------------------------------------------------------------
    function buildAirway3D() {
      const tunnel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.75, 3.6, 28, 1, true, 0, Math.PI * 1.4),
        new THREE.MeshPhysicalMaterial({ color: 0xfed7aa, roughness: 0.5, side: THREE.DoubleSide })
      );
      tunnel.rotation.z = Math.PI / 2;
      airway3DGroup.add(tunnel);

      // Mukus tabakası
      const mucus = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 3.55, 24, 1, true, 0, Math.PI * 1.35),
        new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
      );
      mucus.rotation.z = Math.PI / 2;
      airway3DGroup.add(mucus);

      // Burun kılları
      for (let i = 0; i < 16; i++) {
        const ang = (i % 5) * 0.45 - 0.9;
        const hair = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.008, 0.38, 8),
          new THREE.MeshStandardMaterial({ color: 0x7c2d12 })
        );
        hair.position.set(-1.3 + (i % 6) * 0.25, Math.cos(ang) * 0.55, Math.sin(ang) * 0.55);
        airway3DGroup.add(hair);
      }

      // Hava ve toz parçacıkları
      for (let i = 0; i < 18; i++) {
        const isDust = i < 6;
        const p = new THREE.Mesh(
          new THREE.SphereGeometry(isDust ? 0.08 : 0.06, 12, 10),
          new THREE.MeshStandardMaterial({ color: isDust ? 0x78716c : 0x38bdf8 })
        );
        p.userData.isDust = isDust;
        airway3DGroup.add(p);
        refs.airwayParticles.push({ mesh: p, x: -1.7 + (i / 18) * 3.4, y: (Math.sin(i * 2) * 0.3), z: (Math.cos(i * 3) * 0.3), isDust });
      }
    }

    // ------------------------------------------------------------------
    // 5. GERÇEK ANATOMİK GLB MODELLERİNİ YÜKLEME
    // ------------------------------------------------------------------
    async function loadAllModels() {
      try {
        buildHumanThoraxAndDiaphragm();
        buildBottleRig3D();
        buildAlveoli3D();
        buildAirway3D();

        if (cb.onProgress) cb.onProgress(20, 'Gırtlak ve soluk borusu 3B modelleri yükleniyor...');

        const larynx = await viewer.loadGLB('../assets/models-3d/larynx.glb', { targetSize: 0.24, color: 0xfb923c, roughness: 0.4 });
        larynx.position.set(0, 1.45, 0.03);
        mainSystemGroup.add(larynx);
        viewer.registerOrgan('girtlak', larynx, ORGANS_META.girtlak);

        const trachea = await viewer.loadGLB('../assets/models-3d/trachea.glb', { targetSize: 0.44, color: 0x38bdf8, roughness: 0.35 });
        trachea.position.set(0, 1.15, 0.02);
        mainSystemGroup.add(trachea);
        viewer.registerOrgan('soluk', trachea, ORGANS_META.soluk);

        if (cb.onProgress) cb.onProgress(52, 'Bronşlar ve akciğerler yükleniyor...');

        const bronchus = await viewer.loadGLB('../assets/models-3d/bronchus.glb', { targetSize: 0.60, color: 0x7dd3fc, roughness: 0.38 });
        bronchus.position.set(0, 0.80, 0.01);
        mainSystemGroup.add(bronchus);
        viewer.registerOrgan('brons', bronchus, ORGANS_META.brons);

        const lungs = await viewer.loadGLB('../assets/models-3d/lungs.glb', { targetSize: 1.50, color: 0xfb7185, roughness: 0.42 });
        lungs.position.set(0, 0.65, 0);
        lungs.traverse((m) => {
          if (m.isMesh && m.material) {
            m.material.transparent = true;
            m.material.opacity = 0.78;
          }
        });
        refs.lungsGroup = lungs;
        mainSystemGroup.add(lungs);
        viewer.registerOrgan('akciger', lungs, ORGANS_META.akciger);

        state.loaded = true;
        if (cb.onProgress) cb.onProgress(100, 'Hazır');
        if (cb.onLoaded) cb.onLoaded();
      } catch (err) {
        viewer.showErrorOverlay('3B Solunum modelleri yüklenemedi: ' + (err && err.message ? err.message : String(err)), loadAllModels);
      }
    }

    // ------------------------------------------------------------------
    // 6. KUBBELİ DİYAFRAM DEFORMASYONU VE FİZYOLOJİK ANİMASYON
    // ------------------------------------------------------------------
    function applyExpandPhysics(exp01, isInhaling) {
      // 1. Gerçek Akciğerlerin Genişlemesi / Küçülmesi
      if (refs.lungsGroup) {
        const sX = 0.90 + exp01 * 0.18;
        const sY = 0.90 + exp01 * 0.18;
        const sZ = 0.92 + exp01 * 0.16;
        refs.lungsGroup.scale.set(sX, sY, sZ);
      }

      // 2. Kaburgaların Dışarı & Yukarı Açılması
      refs.ribPairs.forEach((rb) => {
        rb.mesh.position.y = exp01 * 0.06;
        rb.mesh.scale.set(1 + exp01 * 0.09, 1, 1 + exp01 * 0.08);
      });

      // 3. 3B KUBBELİ DİYAFRAM DEFORMASYONU (Soluk almada yassılaşıp aşağı iner; soluk vermede yukarı kubbeleşir)
      if (refs.diaphragmGeom && refs.diaphragmBaseY) {
        const pos = refs.diaphragmGeom.attributes.position;
        const base = refs.diaphragmBaseY;
        const domeAmp = 0.24 * (1 - exp01 * 0.85); // exp=0 iken +0.24 yüksek kubbe, exp=1 iken ~0.036 yassılaşmış
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3];
          const y = base[i * 3 + 1];
          const z = base[i * 3 + 2];
          const rNorm = Math.min(1, Math.sqrt(x * x + z * z) / 0.80);
          const domeOffset = domeAmp * Math.cos(rNorm * Math.PI * 0.5);
          pos.setY(i, y + domeOffset);
        }
        pos.needsUpdate = true;
        refs.diaphragmGeom.computeVertexNormals();
      }
      if (refs.diaphragmGroup) {
        refs.diaphragmGroup.position.y = 0.12 - exp01 * 0.22; // Kasılınca aşağı iner
        if (refs.diaphragmGroup.userData.tendon) {
          refs.diaphragmGroup.userData.tendon.position.y = 0.03 + 0.20 * (1 - exp01 * 0.85);
        }
      }

      // 4. Şişe-Balon 3B Düzeneği (Zarın konumu + balon hacmi)
      if (refs.bottleMembraneGeom && refs.bottleBalloonL && refs.bottleBalloonR) {
        const bExp = state.bottleSyncHuman ? exp01 : state.bottlePull;
        const sB = 0.72 + bExp * 0.58;
        refs.bottleBalloonL.scale.set(sB * 0.85, sB * 1.25, sB * 0.85);
        refs.bottleBalloonR.scale.set(sB * 0.85, sB * 1.25, sB * 0.85);

        const pos = refs.bottleMembraneGeom.attributes.position;
        const base = refs.bottleMembraneGeom.userData.base;
        const arch = (0.35 - bExp) * 0.42; // Yukarı itilince kubbeleşir (+), aşağı çekilince aşağı sarkar (-)
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3];
          const y = base[i * 3 + 1];
          const z = base[i * 3 + 2];
          const rNorm = Math.min(1, Math.sqrt(x * x + z * z) / 1.12);
          pos.setY(i, y + arch * Math.cos(rNorm * Math.PI * 0.5));
        }
        pos.needsUpdate = true;
        refs.bottleMembraneGeom.computeVertexNormals();
        if (refs.bottleHandle) refs.bottleHandle.position.y = -0.96 + arch;
      }
    }

    viewer.startLoop(function (dt) {
      if (!state.loaded) return;
      const step = state.isPlaying ? dt : 0;
      const cycleSec = 60 / state.rate;

      if (!state.manualMode) {
        state.autoPhase += step / cycleSec;
        const newIdx = Math.floor(state.autoPhase);
        if (state.isPlaying && newIdx > state.lastCycleIdx) {
          state.lastCycleIdx = newIdx;
          state.cycles = newIdx;
          if (cb.onCycleComplete) cb.onCycleComplete(state.cycles);
        }
        const ph = state.autoPhase - newIdx;
        // İlk %45 soluk alma (hızlı genişleme), %55 sakin soluk verme
        const prevExp = state.lungExpand;
        state.lungExpand = ph < 0.45
          ? 0.5 - 0.5 * Math.cos((ph / 0.45) * Math.PI)
          : 0.5 + 0.5 * Math.cos(((ph - 0.45) / 0.55) * Math.PI);
        const isInhaling = state.lungExpand >= prevExp;
        applyExpandPhysics(state.lungExpand, isInhaling);
        if (cb.onTelemetry) cb.onTelemetry(state.lungExpand, isInhaling);

        // Hava parçacıkları
        refs.airParticles.forEach((ap) => {
          ap.t = (ap.t + (isInhaling ? 1 : -1) * step * 0.45 + 1) % 1;
          ap.mesh.position.copy(ap.curve.getPointAt(ap.t));
          ap.mesh.material.color.setHex(isInhaling ? 0x38bdf8 : 0xf97316);
        });
      } else {
        // Manuel veya Şişe çekme modu
        state.lungExpand += (state.targetExpand - state.lungExpand) * Math.min(1, dt * 8);
        const isIn = state.targetExpand >= state.lungExpand;
        applyExpandPhysics(state.lungExpand, isIn);
        if (cb.onTelemetry) cb.onTelemetry(state.lungExpand, isIn);
      }

      // Deney 4: Alveollerde 3B O2 / CO2 Gaz Alışverişi
      if (alveoli3DGroup.visible && !state.alvPaused) {
        const gStep = dt * 0.25 * state.alvSpeed;
        refs.alvRBCs.forEach((r) => {
          r.t = (r.t + gStep) % 1;
          r.mesh.position.copy(r.curve.getPointAt(r.t));
          r.mesh.material.color.setHex(r.t < 0.48 ? 0x3b82f6 : 0xdc2626); // Oksijenlenince kızarır
        });
        refs.alvO2Spheres.forEach((o) => {
          o.mesh.visible = state.alvParticlesVis && (state.alvMode === 'o2' || state.alvMode === 'both');
          if (!o.mesh.visible) return;
          o.t = (o.t + gStep) % 1;
          // Alveol üstten aşağı kılcal damara ve sağa doğru akar
          const y = 0.65 - o.t * 1.15;
          const x = o.xOff + (o.t > 0.65 ? (o.t - 0.65) * 3.8 : 0);
          o.mesh.position.set(x, y, 0.35);
        });
        refs.alvCO2Spheres.forEach((c) => {
          c.mesh.visible = state.alvParticlesVis && (state.alvMode === 'co2' || state.alvMode === 'both');
          if (!c.mesh.visible) return;
          c.t = (c.t + gStep) % 1;
          // Kılcal damardan yukarı alveol kesesine
          const y = -0.52 + c.t * 1.55;
          const x = c.xOff * (1 - c.t * 0.5);
          c.mesh.position.set(x, y, 0.25);
        });
      }

      // Deney 8: Burun hava süzme tüneli
      if (airway3DGroup.visible) {
        refs.airwayParticles.forEach((p) => {
          p.x += dt * (p.isDust ? 0.55 : 0.95);
          if (p.isDust && state.airEnv === 'dust' && p.x > -0.3) {
            // Mukusa takılıp yakalanır
            p.x = -1.65;
          } else if (p.x > 1.7) {
            p.x = -1.65;
          }
          p.mesh.visible = !p.isDust || state.airEnv === 'dust';
          p.mesh.position.set(p.x, p.y, p.z);
        });
      }
    });

    function setMode(tabId) {
      state.mode = tabId;
      mainSystemGroup.visible = !['exp3', 'exp4', 'exp8'].includes(tabId);
      bottle3DGroup.visible = (tabId === 'exp3');
      alveoli3DGroup.visible = (tabId === 'exp4');
      airway3DGroup.visible = (tabId === 'exp8');

      const cam = viewer.getCamera();
      const ctrl = viewer.getControls();
      if (tabId === 'exp3' || tabId === 'exp4' || tabId === 'exp8') {
        cam.position.set(0.3, 0.35, 3.8);
        ctrl.target.set(0, 0.1, 0);
        ctrl.update();
      } else {
        viewer.isolateOrgan(null);
        viewer.setCameraPreset('front');
      }
    }

    loadAllModels();

    return {
      viewer,
      setMode,
      setRate(r) { state.rate = Math.max(8, Math.min(40, Number(r) || 14)); },
      setSpeed(s) { state.speed = Number(s) || 1; viewer.setSpeed(state.speed); },
      setPlaying(p) { state.isPlaying = !!p; state.manualMode = false; viewer.setPlaying(!!p); },
      manualInhale() { state.manualMode = true; state.targetExpand = 1; },
      manualExhale() { state.manualMode = true; state.targetExpand = 0; },
      singleCycle() {
        state.manualMode = false;
        state.isPlaying = true;
        state.autoPhase = Math.floor(state.autoPhase) + 0.01;
        viewer.setPlaying(true);
      },
      setBottlePull(pct01) {
        state.bottlePull = Math.max(0, Math.min(1, pct01));
        if (state.bottleSyncHuman) {
          state.manualMode = true;
          state.targetExpand = state.bottlePull;
        }
      },
      setBottleSync(on) { state.bottleSyncHuman = !!on; },
      setAlveoliMode(m) { state.alvMode = m; },
      setAlveoliSpeed(s) { state.alvSpeed = s; },
      setAlveoliPaused(p) { state.alvPaused = !!p; },
      setAlveoliParticlesVis(v) { state.alvParticlesVis = !!v; },
      setAirEnv(e) { state.airEnv = e; },
      reset() {
        state.manualMode = false;
        state.isPlaying = true;
        state.rate = 14;
        state.speed = 1;
        state.cycles = 0;
        state.lastCycleIdx = 0;
        state.autoPhase = 0;
        viewer.isolateOrgan(null);
        viewer.setExplode(0);
        viewer.setCrossSection(false, 0);
        viewer.setBodyTransparency(0.24);
        setMode(state.mode);
      }
    };
  }

  global.createRespiratoryLab3D = createRespiratoryLab3D;
})(window);
