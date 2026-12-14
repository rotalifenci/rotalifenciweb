/**
 * 7. Sınıf Fen Bilimleri - Dolaşım Sistemi 3D Sanal Laboratuvarı
 * Anatomik 3B Kalp, Akciğerler, Damar Ağları, Kesit Damar Modelleri ve 3B Kan Mikroskobu
 *
 * Modeller:
 *  - BodyParts3D (CC BY-SA 2.1 JP) / OrganUI: heart.glb (11 ayrı anatomik yapı), lungs.glb, kidneys.glb
 *  - NIH HuBMAP CCF (CC BY 4.0): liver.glb
 */
(function (global) {
  'use strict';

  const ORGANS_META = {
    'right-atrium': {
      title: 'Sağ Kulakçık',
      role: 'Vücuttan üst ve alt ana toplardamarlarla gelen oksijence fakir kanı toplar ve triküspit kapakçık üzerinden sağ karıncığa iletir.',
      explodeVec: [-0.22, 0.20, 0.16]
    },
    'left-atrium': {
      title: 'Sol Kulakçık',
      role: 'Akciğer toplardamarlarıyla akciğerlerden dönen oksijence zengin kanı karşılar ve mitral kapakçık üzerinden sol karıncığa aktarır.',
      explodeVec: [0.22, 0.20, 0.14]
    },
    'right-ventricle': {
      title: 'Sağ Karıncık',
      role: 'Oksijence fakir kanı akciğer atardamarı aracılığıyla oksijenlenmesi için akciğerlere pompalar (Küçük kan dolaşımının başlangıcı).',
      explodeVec: [-0.22, -0.18, 0.24]
    },
    'left-ventricle': {
      title: 'Sol Karıncık',
      role: 'Kalbin en kalın kas duvarına sahip odacığıdır. Oksijence zengin kanı yüksek basınçla aort üzerinden tüm vücuda pompalar.',
      explodeVec: [0.24, -0.20, 0.22]
    },
    'valves': {
      title: 'Kalp Kapakçıkları',
      role: 'Kulakçık-karıncık arası (triküspit, mitral) ve atardamar çıkışındaki yarımay kapakçıkları kanın kalpte geriye kaçmasını önleyerek tek yönlü akış sağlar.',
      explodeVec: [0, 0.05, 0.26]
    },
    'aorta': {
      title: 'Aort (Ana Atardamar)',
      role: 'Sol karıncıktan çıkan en büyük atardamardır; oksijence zengin kanı beyin, kol, gövde ve bacaklara dağıtan dallara ayırır.',
      explodeVec: [0.16, 0.36, 0.12]
    },
    'pulmonary-artery': {
      title: 'Akciğer Atardamarı',
      role: 'ÖNEMLİ İSTİSNA: Atardamar olmasına rağmen sağ karıncıktan aldığı oksijence FAHİR (karbondioksitçe zengin) kanı akciğerlere taşır.',
      explodeVec: [-0.14, 0.32, 0.22]
    },
    'pulmonary-vein': {
      title: 'Akciğer Toplardamarları',
      role: 'ÖNEMLİ İSTİSNA: Toplardamar olmasına rağmen akciğerlerden sol kulakçığa oksijence ZENGİN kan getiren 4 damardır.',
      explodeVec: [0.30, 0.18, -0.08]
    },
    'vena-cava': {
      title: 'Üst ve Alt Ana Toplardamarlar',
      role: 'Baş, kol, gövde ve bacak dokularından gelen oksijence fakir kanı kalbin sağ kulakçığına taşır.',
      explodeVec: [-0.30, 0.14, -0.10]
    },
    'lungs': {
      title: 'Akciğerler (Gaz Alışverişi)',
      role: 'Küçük kan dolaşımında kılcal damarlarla sarılı alveollerde karbondioksit dışarı verilir, oksijen kana geçer.',
      explodeVec: [0, 0.30, -0.35]
    },
    'capillaries': {
      title: 'Kılcal Damar Ağları (Beyin, Organlar, Kaslar)',
      role: 'Tek katlı ince duvarlarıyla kan ile hücreler arasında oksijen, besin ve karbondioksit alışverişini gerçekleştirir.',
      explodeVec: [0, -0.25, 0.25]
    }
  };

  function makeSphere(r, color, roughness, metalness) {
    const geom = new THREE.SphereGeometry(r, 18, 16);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: roughness ?? 0.35, metalness: metalness ?? 0.08 });
    return new THREE.Mesh(geom, mat);
  }

  function makeBiconcaveDisc(r, color) {
    // Gerçek alyuvar (bikonkav disk) geometrisi
    const geom = new THREE.SphereGeometry(r, 24, 18);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const radial = Math.sqrt(x * x + z * z) / r;
      const profile = 0.24 + 0.34 * Math.sin(Math.min(1, radial) * Math.PI * 0.92);
      pos.setY(i, y * profile);
    }
    geom.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.32,
      metalness: 0.08,
      emissive: new THREE.Color(color).multiplyScalar(0.12)
    });
    return new THREE.Mesh(geom, mat);
  }

  function makeCurveTube(points, radius, color, opacity) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const geom = new THREE.TubeGeometry(curve, 64, radius, 14, false);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.38,
      metalness: 0.06,
      transparent: opacity != null && opacity < 1,
      opacity: opacity ?? 0.92
    });
    return { curve, mesh: new THREE.Mesh(geom, mat) };
  }

  function createCirculatoryLab3D(container, callbacks) {
    const cb = callbacks || {};
    const viewer = global.AnatomyViewerCore.createViewer(container, {
      onSelectOrgan: function (id, info) {
        if (cb.onSelectOrgan) cb.onSelectOrgan(id, info);
      },
      onPointerDownMesh: function (mesh) {
        // Check if blood cell or special interactive mesh clicked
        let p = mesh;
        while (p) {
          if (p.userData && p.userData.bloodComp && cb.onSelectBloodComp) {
            cb.onSelectBloodComp(p.userData.bloodComp);
            return true;
          }
          if (p.userData && p.userData.rbcTag && cb.onClickRBC) {
            cb.onClickRBC(p.userData.rbcTag);
            return true;
          }
          p = p.parent;
        }
        return false;
      }
    });

    if (!viewer.init()) return null;

    const scene = viewer.getScene();

    // Ana mod grupları
    const mainSystemGroup = new THREE.Group();
    const vesselCutawayGroup = new THREE.Group();
    const bloodMicroGroup = new THREE.Group();
    const wristPulseGroup = new THREE.Group();
    vesselCutawayGroup.visible = false;
    bloodMicroGroup.visible = false;
    wristPulseGroup.visible = false;

    scene.add(mainSystemGroup);
    scene.add(vesselCutawayGroup);
    scene.add(bloodMicroGroup);
    scene.add(wristPulseGroup);

    const state = {
      mode: 'heart',        // 'heart' | 'small' | 'large' | 'vessels' | 'blood' | 'exercise' | 'oxygen' | 'pulse' | 'health'
      bpm: 76,
      speed: 1,
      isPlaying: true,
      arrowsOn: true,
      followRBC: false,
      largeRegion: 'brain',
      gasMode: 'o2',
      exerciseAct: 'rest',
      selectedVessel: 'artery',
      selectedBlood: 'rbc',
      beatPhase: 0,
      lastBeatCycle: -1,
      simClock: 0,
      pulseActive: false,
      loaded: false
    };

    const heartParts = {
      wholeGroup: null,
      subMeshes: {},
      valves: [],
      rightSide: [],
      leftSide: []
    };

    const rbcAgents = []; // { mesh, curve, speedMul, offset, kind: 'pulm'|'sys_upper'|'sys_lower'|'gas', tag }
    let heroRBC = null;
    let arrowCones = [];
    let bodyLimbParts = { head: null, armL: null, armR: null, legL: null, legR: null, torso: null, brainCap: null, liverNode: null, legCap: null, armCap: null };
    let cutawayRefs = { artery: null, vein: null, capillary: null, valveLeaflets: [] };
    let bloodMicroAgents = [];
    let wristDotMesh = null;

    // ------------------------------------------------------------------
    // 1. İNSAN VÜCUDU SİLÜETİ + UZUV KASLARI + DOLAŞIM AĞI
    // ------------------------------------------------------------------
    function buildBodyAndCircuits() {
      const torsoFrame = viewer.createHumanTorsoFrame();
      torsoFrame.position.set(0, 0.05, -0.04);
      mainSystemGroup.add(torsoFrame);

      // Kollar & Bacaklar (özellikle Büyük Dolaşım ve Egzersiz modunda kaslar)
      const limbMat = new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.24,
        roughness: 0.45,
        depthWrite: false
      });
      const mkLimb = (rTop, rBot, h, x, y, rz) => {
        const g = new THREE.CylinderGeometry(rTop, rBot, h, 20);
        const m = new THREE.Mesh(g, limbMat.clone());
        m.position.set(x, y, 0);
        m.rotation.z = rz;
        viewer.registerShellMesh(m);
        mainSystemGroup.add(m);
        return m;
      };
      bodyLimbParts.armL = mkLimb(0.14, 0.11, 1.35, -1.06, 0.15, 0.12);
      bodyLimbParts.armR = mkLimb(0.14, 0.11, 1.35, 1.06, 0.15, -0.12);
      bodyLimbParts.legL = mkLimb(0.19, 0.14, 1.45, -0.34, -2.15, 0.03);
      bodyLimbParts.legR = mkLimb(0.19, 0.14, 1.45, 0.34, -2.15, -0.03);

      // Hedef Doku Kılcal Ağları (Beyin, Kol Kasları, Bacak Kasları)
      const buildCapNet = (x, y, z, colorHex, label) => {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        for (let i = -2; i <= 2; i++) {
          const t = makeCurveTube([
            [-0.14, i * 0.035, 0],
            [-0.04, i * 0.045 + (i % 2 === 0 ? 0.03 : -0.03), 0.05],
            [0.05, i * 0.045 - (i % 2 === 0 ? 0.02 : -0.02), -0.03],
            [0.14, i * 0.035, 0]
          ], 0.011, i < 0 ? 0xdc2626 : (i === 0 ? 0xa855f7 : 0x2563eb), 0.9);
          g.add(t.mesh);
        }
        const glow = makeSphere(0.18, colorHex, 0.4, 0.1);
        glow.material.transparent = true;
        glow.material.opacity = 0.22;
        glow.material.emissive = new THREE.Color(colorHex).multiplyScalar(0.35);
        g.add(glow);
        g.userData.glow = glow;
        g.userData.label = label;
        mainSystemGroup.add(g);
        return g;
      };

      bodyLimbParts.brainCap = buildCapNet(0, 1.98, 0.04, 0xf59e0b, 'Beyin Kılcal Ağı');
      bodyLimbParts.armCap = buildCapNet(1.06, 0.02, 0.08, 0xef4444, 'Kol Kasları Kılcalları');
      bodyLimbParts.legCap = buildCapNet(0.34, -1.78, 0.08, 0xef4444, 'Bacak Kasları Kılcalları');

      const capGroup = new THREE.Group();
      capGroup.add(bodyLimbParts.brainCap, bodyLimbParts.armCap, bodyLimbParts.legCap);
      mainSystemGroup.add(capGroup);
      viewer.registerOrgan('capillaries', capGroup, ORGANS_META['capillaries']);

      // Anatomik Ana Damar Yolları (CatmullRomCurve3)
      // 1) Küçük Dolaşım: Sağ Karıncık -> Akciğer Atardamarı (Mavi) -> Akciğerler -> Akciğer Toplardamarı (Kırmızı) -> Sol Kulakçık
      const pulmLeftPoints = [
        [-0.08, 0.44, 0.18],   // Sağ Karıncık çıkışı
        [-0.04, 0.72, 0.22],   // Akciğer atardamar gövdesi
        [-0.45, 0.85, 0.06],   // Sol akciğere giriş (ekranda sağ taraf hasta soludur; 3D'de x<0 sağ akciğer, x>0 sol)
        [-0.58, 0.74, -0.08],  // Sağ akciğer kılcal ağı
        [-0.36, 0.62, 0.04],   // Akciğer toplardamarı dönüşü
        [0.09, 0.60, 0.12]     // Sol Kulakçık
      ];
      const pulmRightPoints = [
        [-0.08, 0.44, 0.18],
        [-0.02, 0.72, 0.20],
        [0.44, 0.84, 0.06],
        [0.58, 0.72, -0.08],
        [0.36, 0.61, 0.04],
        [0.09, 0.60, 0.12]
      ];

      // Görsel boru parçaları (küçük dolaşım atardamar = mavi, dönüş toplardamar = kırmızı)
      const pArtL = makeCurveTube(pulmLeftPoints.slice(0, 4), 0.036, 0x2563eb, 0.88);
      const pVeinL = makeCurveTube(pulmLeftPoints.slice(3), 0.036, 0xdc2626, 0.88);
      const pArtR = makeCurveTube(pulmRightPoints.slice(0, 4), 0.036, 0x2563eb, 0.88);
      const pVeinR = makeCurveTube(pulmRightPoints.slice(3), 0.036, 0xdc2626, 0.88);

      const pulmVeinGroup = new THREE.Group();
      pulmVeinGroup.add(pVeinL.mesh, pVeinR.mesh);
      mainSystemGroup.add(pulmVeinGroup, pArtL.mesh, pArtR.mesh);
      viewer.registerOrgan('pulmonary-vein', pulmVeinGroup, ORGANS_META['pulmonary-vein']);

      // 2) Büyük Dolaşım Üst (Beyin/Kol)
      const sysUpperPoints = [
        [0.08, 0.48, 0.15],    // Sol Karıncık
        [0.05, 0.84, 0.12],    // Aort yayı
        [0.06, 1.48, 0.05],    // Şah damarı (Karotis)
        [0.12, 1.96, 0.04],    // Beyin kılcal giriş
        [-0.12, 1.96, 0.04],   // Beyin kılcal çıkış
        [-0.12, 1.45, 0.04],   // Jugular toplardamar
        [-0.15, 0.90, 0.08],   // Üst Ana Toplardamar (SVC)
        [-0.12, 0.62, 0.10]    // Sağ Kulakçık
      ];
      // 3) Büyük Dolaşım Alt (Vücut / Karaciğer / Böbrekler / Bacaklar)
      const sysLowerPoints = [
        [0.08, 0.48, 0.15],    // Sol Karıncık
        [0.04, 0.86, 0.10],    // Aort yayı
        [0.06, 0.20, -0.10],   // İnen Aort (göğüs/karın)
        [0.12, -0.55, -0.06],  // Karın Aortu
        [0.34, -1.75, 0.05],   // Sağ Bacak atardamarı -> kılcal
        [-0.34, -1.75, 0.05],  // Sol Bacak kılcal -> dönüş
        [-0.14, -0.55, -0.04], // Alt Ana Toplardamar (IVC)
        [-0.14, 0.25, -0.06],  // IVC yükseliş
        [-0.12, 0.60, 0.08]    // Sağ Kulakçık
      ];
      // 4) Kol Kası Döngüsü
      const sysArmPoints = [
        [0.08, 0.48, 0.15],
        [0.08, 0.86, 0.10],
        [0.55, 0.82, 0.06],
        [1.06, 0.02, 0.08],    // Kol kılcal ağı
        [0.62, 0.72, 0.00],
        [-0.15, 0.82, 0.06],
        [-0.12, 0.62, 0.10]
      ];

      const sysUpArt = makeCurveTube(sysUpperPoints.slice(0, 4), 0.034, 0xdc2626, 0.88);
      const sysUpVein = makeCurveTube(sysUpperPoints.slice(3), 0.034, 0x2563eb, 0.88);
      const sysLowArt = makeCurveTube(sysLowerPoints.slice(0, 5), 0.042, 0xdc2626, 0.88);
      const sysLowVein = makeCurveTube(sysLowerPoints.slice(4), 0.042, 0x2563eb, 0.88);
      const sysArmArt = makeCurveTube(sysArmPoints.slice(0, 4), 0.024, 0xdc2626, 0.82);
      const sysArmVein = makeCurveTube(sysArmPoints.slice(3), 0.024, 0x2563eb, 0.82);
      mainSystemGroup.add(sysUpArt.mesh, sysUpVein.mesh, sysLowArt.mesh, sysLowVein.mesh, sysArmArt.mesh, sysArmVein.mesh);

      // Kan akışı yönü okları (koniler)
      const createFlowArrows = (points, color, count, kind) => {
        const fullCurve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) / count;
          const pos = fullCurve.getPointAt(t);
          const tan = fullCurve.getTangentAt(t);
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(0.055, 0.13, 12),
            new THREE.MeshStandardMaterial({ color: t < 0.5 ? 0xfca5a5 : 0x93c5fd, emissive: color, emissiveIntensity: 0.35 })
          );
          cone.position.copy(pos);
          cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
          cone.userData.kind = kind;
          cone.userData.curve = fullCurve;
          cone.userData.baseT = t;
          mainSystemGroup.add(cone);
          arrowCones.push(cone);
        }
        return fullCurve;
      };

      const pulmCurveL = createFlowArrows(pulmLeftPoints, 0x0284c7, 6, 'pulm');
      const pulmCurveR = createFlowArrows(pulmRightPoints, 0x0284c7, 6, 'pulm');
      const sysUpCurve = createFlowArrows(sysUpperPoints, 0xef4444, 6, 'sys');
      const sysLowCurve = createFlowArrows(sysLowerPoints, 0xef4444, 8, 'sys');
      const sysArmCurve = createFlowArrows(sysArmPoints, 0xef4444, 5, 'sys');

      // Hareketli 3B Bikonkav Alyuvarlar (Kan Parçacıkları)
      const addRBCBatch = (curve, count, kind, isPulm) => {
        for (let i = 0; i < count; i++) {
          const rbc = makeBiconcaveDisc(0.044, isPulm ? 0x3b82f6 : 0xef4444);
          rbc.userData.rbcTag = {
            kind,
            isPulm,
            idx: i
          };
          mainSystemGroup.add(rbc);
          const agent = {
            mesh: rbc,
            curve,
            offset: i / count,
            speedMul: 0.16,
            kind,
            isPulm,
            t: i / count
          };
          rbcAgents.push(agent);
          if (kind === 'sys_lower' && i === 0) {
            heroRBC = rbc;
            // Altın takip halkası
            const halo = new THREE.Mesh(
              new THREE.TorusGeometry(0.068, 0.008, 8, 24),
              new THREE.MeshBasicMaterial({ color: 0xfacc15 })
            );
            rbc.add(halo);
          }
        }
      };

      addRBCBatch(pulmCurveL, 10, 'pulm', true);
      addRBCBatch(pulmCurveR, 10, 'pulm', true);
      addRBCBatch(sysUpCurve, 9, 'sys_upper', false);
      addRBCBatch(sysLowCurve, 14, 'sys_lower', false);
      addRBCBatch(sysArmCurve, 7, 'sys_arm', false);
    }

    // ------------------------------------------------------------------
    // 2. DENEY 4: 3B KESİT DAMAR MODELLERİ (Atardamar / Toplardamar / Kılcal)
    // ------------------------------------------------------------------
    function buildVesselCutaways() {
      // 1) Atardamar (Kalın kas + elastik tabaka, dar lumen)
      const artGroup = new THREE.Group();
      artGroup.position.set(-1.6, 0, 0);
      const artOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 2.2, 32, 1, false, 0, Math.PI * 1.45),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45, side: THREE.DoubleSide })
      );
      const artMuscle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.50, 0.50, 2.22, 32, 1, false, 0, Math.PI * 1.45),
        new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.5, side: THREE.DoubleSide })
      );
      const artLumen = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 2.24, 32, 1, false, 0, Math.PI * 1.45),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.3, side: THREE.DoubleSide })
      );
      artGroup.add(artOuter, artMuscle, artLumen);
      artGroup.rotation.z = Math.PI / 2;
      cutawayRefs.artery = artGroup;
      vesselCutawayGroup.add(artGroup);

      // 2) Toplardamar (İnce kas tabakası, geniş lumen + TEK YÖNLÜ KAPAKÇIKLAR!)
      const veinGroup = new THREE.Group();
      veinGroup.position.set(0, -0.9, 0);
      const veinOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 2.2, 32, 1, false, 0, Math.PI * 1.45),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, side: THREE.DoubleSide })
      );
      const veinInner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.54, 2.22, 32, 1, false, 0, Math.PI * 1.45),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35, side: THREE.DoubleSide })
      );
      // Venöz Tek Yönlü Kapakçık Yaprakçıkları
      [-0.45, 0.45].forEach((offsetY) => {
        for (const s of [-1, 1]) {
          const leaflet = new THREE.Mesh(
            new THREE.ConeGeometry(0.24, 0.38, 12, 1, false, 0, Math.PI),
            new THREE.MeshStandardMaterial({ color: 0xbfdbfe, roughness: 0.25, side: THREE.DoubleSide })
          );
          leaflet.position.set(s * 0.28, offsetY, 0);
          leaflet.rotation.z = s * 0.55;
          veinGroup.add(leaflet);
          cutawayRefs.valveLeaflets.push({ mesh: leaflet, sign: s });
        }
      });
      veinGroup.add(veinOuter, veinInner);
      veinGroup.rotation.z = Math.PI / 2;
      cutawayRefs.vein = veinGroup;
      vesselCutawayGroup.add(veinGroup);

      // 3) Kılcal Damar (Tek katlı çok ince epitel + gözenekli gaz alışverişi)
      const capGroup = new THREE.Group();
      capGroup.position.set(1.6, 0, 0);
      const capWall = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 2.2, 24, 1, false, 0, Math.PI * 1.5),
        new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.65, roughness: 0.2, side: THREE.DoubleSide })
      );
      capGroup.add(capWall);
      for (let i = -3; i <= 3; i++) {
        const rbcSmall = makeBiconcaveDisc(0.14, 0xdc2626);
        rbcSmall.position.set(0, i * 0.3, 0);
        capGroup.add(rbcSmall);
        const o2 = makeSphere(0.055, 0x38bdf8, 0.2);
        o2.position.set(0.32, i * 0.28, 0.15);
        capGroup.add(o2);
      }
      capGroup.rotation.z = Math.PI / 2;
      cutawayRefs.capillary = capGroup;
      vesselCutawayGroup.add(capGroup);
    }

    // ------------------------------------------------------------------
    // 3. DENEY 5: 3B KAN HÜCRELERİ MİKROSKOBU
    // ------------------------------------------------------------------
    function buildBloodMicroscope() {
      // Silindirik cam mikroskop damarı (Plazma dolu)
      const plasmaCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.45, 4.6, 36),
        new THREE.MeshPhysicalMaterial({
          color: 0xfef3c7,
          transparent: true,
          opacity: 0.26,
          roughness: 0.12,
          depthWrite: false
        })
      );
      plasmaCyl.rotation.z = Math.PI / 2;
      plasmaCyl.userData.bloodComp = 'plasma';
      bloodMicroGroup.add(plasmaCyl);

      // 24 Bikonkav Alyuvar (Kırmızı, oksijen taşıyıcı)
      for (let i = 0; i < 24; i++) {
        const rbc = makeBiconcaveDisc(0.20, 0xdc2626);
        rbc.userData.bloodComp = 'rbc';
        const px = -2.0 + (i / 24) * 4.0;
        const py = Math.sin(i * 1.7) * 0.85;
        const pz = Math.cos(i * 2.1) * 0.85;
        rbc.position.set(px, py, pz);
        rbc.rotation.set(i, i * 0.7, 0);
        bloodMicroGroup.add(rbc);
        bloodMicroAgents.push({ mesh: rbc, speed: 0.48 + (i % 4) * 0.08, baseY: py, baseZ: pz, rotSpd: 0.8 });
      }

      // 4 Akyuvar (Büyük, beyazımsı/mor çekirdekli bağışıklık hücresi)
      for (let i = 0; i < 4; i++) {
        const wbc = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.32, 2),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, metalness: 0.05 })
        );
        const nuc = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 14, 12),
          new THREE.MeshStandardMaterial({ color: 0x6366f1, roughness: 0.4 })
        );
        wbc.add(nuc);
        wbc.userData.bloodComp = 'wbc';
        nuc.userData.bloodComp = 'wbc';
        const px = -1.6 + i * 1.1;
        const py = (i % 2 === 0 ? 0.5 : -0.5);
        const pz = (i % 2 === 0 ? -0.4 : 0.45);
        wbc.position.set(px, py, pz);
        bloodMicroGroup.add(wbc);
        bloodMicroAgents.push({ mesh: wbc, speed: 0.25, baseY: py, baseZ: pz, rotSpd: 0.4 });
      }

      // 10 Kan Pulcuğu (Pıhtılaşma için küçük parçacıklar)
      for (let i = 0; i < 10; i++) {
        const plt = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.09, 0),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35 })
        );
        plt.userData.bloodComp = 'platelet';
        const px = -1.9 + i * 0.4;
        const py = Math.cos(i * 1.5) * 0.95;
        const pz = Math.sin(i * 1.9) * 0.95;
        plt.position.set(px, py, pz);
        bloodMicroGroup.add(plt);
        bloodMicroAgents.push({ mesh: plt, speed: 0.62, baseY: py, baseZ: pz, rotSpd: 1.4 });
      }
    }

    // ------------------------------------------------------------------
    // 4. DENEY 8: 3B BİLEK RADİAL NABIZ MODELİ
    // ------------------------------------------------------------------
    function buildWristPulse3D() {
      const armSkin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.68, 3.2, 28),
        new THREE.MeshPhysicalMaterial({ color: 0xfde68a, transparent: true, opacity: 0.45, roughness: 0.4, depthWrite: false })
      );
      armSkin.rotation.z = Math.PI / 2;
      wristPulseGroup.add(armSkin);

      const radialArt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 3.3, 18),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 })
      );
      radialArt.rotation.z = Math.PI / 2;
      radialArt.position.set(0, 0.14, 0.42);
      wristPulseGroup.add(radialArt);

      wristDotMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 20, 16),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.7 })
      );
      wristDotMesh.position.set(0.15, 0.14, 0.48);
      wristPulseGroup.add(wristDotMesh);
    }

    // ------------------------------------------------------------------
    // 5. GERÇEK ANATOMİK GLB MODELLERİNİ YÜKLEME
    // ------------------------------------------------------------------
    async function loadAllModels() {
      try {
        buildBodyAndCircuits();
        buildVesselCutaways();
        buildBloodMicroscope();
        buildWristPulse3D();

        if (cb.onProgress) cb.onProgress(15, 'Gerçek 3B kalp anatomisi yükleniyor...');

        // 1) GERÇEK KALP MODELİ (heart.glb — 11 alt yapı)
        const heartRoot = await viewer.loadGLB('../assets/models-3d/heart.glb', {
          targetSize: 0.74,
          roughness: 0.36,
          metalness: 0.06
        });
        heartRoot.position.set(0.02, 0.52, 0.14);
        mainSystemGroup.add(heartRoot);
        heartParts.wholeGroup = heartRoot;

        const subMap = {
          'right-atrium': [],
          'left-atrium': [],
          'right-ventricle': [],
          'left-ventricle': [],
          'aorta': [],
          'pulmonary-artery': [],
          'vena-cava': [],
          'coronaries': []
        };

        heartRoot.traverse((c) => {
          if (!c.isMesh) return;
          const n = (c.name || '').toLowerCase();
          if (n.includes('right-atrium')) {
            c.material.color.setHex(0x2563eb);
            subMap['right-atrium'].push(c);
            heartParts.rightSide.push(c);
          } else if (n.includes('left-atrium')) {
            c.material.color.setHex(0xdc2626);
            subMap['left-atrium'].push(c);
            heartParts.leftSide.push(c);
          } else if (n.includes('right-ventricle')) {
            c.material.color.setHex(0x3b82f6);
            subMap['right-ventricle'].push(c);
            heartParts.rightSide.push(c);
          } else if (n.includes('left-ventricle') || n.includes('ventricular-wall')) {
            c.material.color.setHex(0xb91c1c);
            subMap['left-ventricle'].push(c);
            heartParts.leftSide.push(c);
          } else if (n.includes('aort')) {
            c.material.color.setHex(0xef4444);
            subMap['aorta'].push(c);
          } else if (n.includes('pulmonary')) {
            c.material.color.setHex(0x1d4ed8);
            subMap['pulmonary-artery'].push(c);
          } else if (n.includes('vena-cava')) {
            c.material.color.setHex(0x1e40af);
            subMap['vena-cava'].push(c);
          } else if (n.includes('coronary')) {
            c.material.color.setHex(0xf87171);
            subMap['coronaries'].push(c);
          }
        });

        // Register clickable sub-structures from heart.glb!
        // Group wrapper references allow isolating/highlighting each part cleanly:
        Object.keys(subMap).forEach((key) => {
          const list = subMap[key];
          if (!list.length) return;
          const meta = ORGANS_META[key] || { title: key, role: 'Kalbin hayati anatomik bölümü.', explodeVec: [0, 0, 0.2] };
          // Register via a virtual array wrapper or parent sub-group: since registerOrgan takes a THREE.Object3D, create sub-group retaining world offsets!
          const subGroup = new THREE.Group();
          heartRoot.add(subGroup);
          list.forEach((m) => subGroup.attach(m));
          viewer.registerOrgan(key, subGroup, meta);
          heartParts.subMeshes[key] = subGroup;
        });

        // Kalp kapakçıkları (Triküspit, Mitral, Yarımay) 3B halkaları
        const valveGroup = new THREE.Group();
        heartRoot.add(valveGroup);
        const mkValve = (x, y, z) => {
          const v = new THREE.Mesh(
            new THREE.TorusGeometry(0.055, 0.016, 10, 20),
            new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.35 })
          );
          v.position.set(x, y, z);
          v.rotation.x = Math.PI / 2;
          valveGroup.add(v);
          heartParts.valves.push(v);
        };
        mkValve(-0.07, 0.03, 0.05);  // Triküspit
        mkValve(0.07, 0.03, 0.05);   // Mitral
        mkValve(0.00, 0.14, 0.04);   // Yarımay
        viewer.registerOrgan('valves', valveGroup, ORGANS_META['valves']);

        if (cb.onProgress) cb.onProgress(55, 'Akciğerler yükleniyor...');

        // 2) GERÇEK AKCİĞERLER MODELİ (lungs.glb)
        const lungsModel = await viewer.loadGLB('../assets/models-3d/lungs.glb', {
          targetSize: 1.56,
          color: 0xf4a5b8,
          roughness: 0.45,
          metalness: 0.02
        });
        lungsModel.position.set(0, 0.72, -0.06);
        lungsModel.traverse((m) => {
          if (m.isMesh && m.material) {
            m.material.transparent = true;
            m.material.opacity = 0.72;
          }
        });
        mainSystemGroup.add(lungsModel);
        viewer.registerOrgan('lungs', lungsModel, ORGANS_META['lungs']);

        if (cb.onProgress) cb.onProgress(82, 'Karaciğer ve böbrekler yerleştiriliyor...');

        // 3) KARACİĞER VE BÖBREKLER (Büyük Dolaşım Organları)
        const liverModel = await viewer.loadGLB('../assets/models-3d/liver.glb', {
          targetSize: 0.68,
          color: 0x993d32,
          roughness: 0.42
        });
        liverModel.position.set(-0.22, -0.10, -0.02);
        liverModel.traverse((m) => { if (m.isMesh && m.material) { m.material.transparent = true; m.material.opacity = 0.55; } });
        mainSystemGroup.add(liverModel);

        const kidneysModel = await viewer.loadGLB('../assets/models-3d/kidneys.glb', {
          targetSize: 0.62,
          color: 0xa13d3a,
          roughness: 0.45
        });
        kidneysModel.position.set(0, -0.45, -0.14);
        kidneysModel.traverse((m) => { if (m.isMesh && m.material) { m.material.transparent = true; m.material.opacity = 0.55; } });
        mainSystemGroup.add(kidneysModel);

        state.loaded = true;
        if (cb.onProgress) cb.onProgress(100, 'Hazır');
        if (cb.onLoaded) cb.onLoaded();
      } catch (err) {
        viewer.showErrorOverlay('3B Dolaşım modelleri yüklenirken hata oluştu: ' + (err && err.message ? err.message : String(err)), () => {
          loadAllModels();
        });
      }
    }

    // ------------------------------------------------------------------
    // 6. KARDİYAK SİKLUS & ANİMASYON DÖNGÜSÜ (60–140 BPM GERÇEK SENKRON)
    // ------------------------------------------------------------------
    viewer.startLoop(function (dt, rawDt) {
      if (!state.loaded) return;
      const step = state.isPlaying ? dt : 0;
      const period = 60 / state.bpm; // 60 BPM -> tam 1.000 saniye/atım!
      state.simClock += step;

      // Kalp atışı fazı (0..1)
      const cycleFloat = state.simClock / period;
      const cycleIdx = Math.floor(cycleFloat);
      const phase = cycleFloat - cycleIdx;
      state.beatPhase = phase;

      if (state.isPlaying && cycleIdx !== state.lastBeatCycle) {
        state.lastBeatCycle = cycleIdx;
        if (cb.onBeat) cb.onBeat();
      }

      // Sistol (0..0.38) ve Diyastol (0.38..1.0)
      if (heartParts.wholeGroup && mainSystemGroup.visible) {
        const systolePulse = phase < 0.35
          ? Math.sin((phase / 0.35) * Math.PI)
          : 0;
        const atrialKick = phase > 0.78
          ? Math.sin(((phase - 0.78) / 0.22) * Math.PI)
          : 0;

        // Karıncıklar sistolde kasılır (küçülür), gevşerken genişler
        const vScale = 1 - systolePulse * 0.13 + atrialKick * 0.04;
        const aScale = 1 - atrialKick * 0.11 + systolePulse * 0.05;

        if (heartParts.subMeshes['left-ventricle']) {
          heartParts.subMeshes['left-ventricle'].scale.setScalar(vScale);
        }
        if (heartParts.subMeshes['right-ventricle']) {
          heartParts.subMeshes['right-ventricle'].scale.setScalar(vScale);
        }
        if (heartParts.subMeshes['left-atrium']) {
          heartParts.subMeshes['left-atrium'].scale.setScalar(aScale);
        }
        if (heartParts.subMeshes['right-atrium']) {
          heartParts.subMeshes['right-atrium'].scale.setScalar(aScale);
        }
        // Kalp kapakçıkları açılıp kapanır
        heartParts.valves.forEach((v, idx) => {
          const openRatio = idx < 2 ? (1 - systolePulse * 0.65) : (0.4 + systolePulse * 0.6);
          v.scale.set(openRatio, openRatio, 1);
        });
      }

      // Alyuvarları damarlarda gerçek nabza göre ilerlet!
      if (mainSystemGroup.visible) {
        const flowRate = (state.bpm / 75) * 0.16;
        rbcAgents.forEach((ag) => {
          ag.t = (ag.t + step * flowRate) % 1;
          const pos = ag.curve.getPointAt(ag.t);
          const tan = ag.curve.getTangentAt(ag.t);
          ag.mesh.position.copy(pos);
          ag.mesh.lookAt(pos.clone().add(tan));

          // Kan renginin gaz alışverişine göre dönüşümü (mavi<->kırmızı)
          if (ag.isPulm) {
            // Küçük dolaşım: 0..0.48 oksijence fakir mavi -> 0.48..0.60 oksijenlenme -> 0.60..1 kırmızı
            const hex = ag.t < 0.48 ? 0x2563eb : (ag.t < 0.62 ? 0xa855f7 : 0xdc2626);
            ag.mesh.material.color.setHex(hex);
          } else {
            // Büyük dolaşım: 0..0.46 oksijence zengin kırmızı -> 0.46..0.58 doku alışverişi -> 0.58..1 mavi
            const hex = ag.t < 0.46 ? 0xdc2626 : (ag.t < 0.58 ? 0xa855f7 : 0x2563eb);
            ag.mesh.material.color.setHex(hex);
          }
        });

        // Akış yönü okları görünürlüğü ve nabız darbesi
        arrowCones.forEach((c) => {
          c.visible = state.arrowsOn;
        });

        // Egzersiz modunda uzuvların hafif hareket animasyonu
        if (state.mode === 'exercise' && bodyLimbParts.legL && bodyLimbParts.legR) {
          const exMul = state.exerciseAct === 'sprint' ? 10 : (state.exerciseAct === 'jog' ? 6 : (state.exerciseAct === 'walk' ? 2.5 : 0));
          const swing = Math.sin(state.simClock * exMul) * (exMul > 0 ? 0.25 : 0);
          bodyLimbParts.legL.rotation.x = swing;
          bodyLimbParts.legR.rotation.x = -swing;
          bodyLimbParts.armL.rotation.x = -swing * 0.85;
          bodyLimbParts.armR.rotation.x = swing * 0.85;
        } else if (bodyLimbParts.legL) {
          bodyLimbParts.legL.rotation.x = 0;
          bodyLimbParts.legR.rotation.x = 0;
          bodyLimbParts.armL.rotation.x = 0;
          bodyLimbParts.armR.rotation.x = 0;
        }
      }

      // Deney 4: Damar kesiti kapakçık aç-kapa animasyonu
      if (vesselCutawayGroup.visible) {
        const pulseV = Math.sin(state.simClock * 3.2);
        if (cutawayRefs.artery) {
          const s = 1 + pulseV * 0.04;
          cutawayRefs.artery.scale.set(s, 1, s);
        }
        cutawayRefs.valveLeaflets.forEach((item) => {
          const flap = 0.45 + Math.max(0, pulseV) * 0.45;
          item.mesh.rotation.z = item.sign * flap;
        });
      }

      // Deney 5: 3B Kan Hücreleri Mikroskobu akışı
      if (bloodMicroGroup.visible) {
        bloodMicroAgents.forEach((a) => {
          a.mesh.position.x += step * a.speed * (state.bpm / 76);
          if (a.mesh.position.x > 2.15) a.mesh.position.x = -2.15;
          a.mesh.rotation.x += step * a.rotSpd;
          a.mesh.rotation.y += step * a.rotSpd * 0.7;
        });
      }

      // Deney 8: Bilek radial nabız atışı
      if (wristPulseGroup.visible && wristDotMesh) {
        const wristScale = 1 + Math.max(0, Math.sin(phase * Math.PI * 2)) * 0.55;
        wristDotMesh.scale.setScalar(wristScale);
      }
    });

    // ------------------------------------------------------------------
    // 7. MOD GEÇİŞİ VE DIŞ API METOTLARI
    // ------------------------------------------------------------------
    function setMode(modeName) {
      state.mode = modeName;
      mainSystemGroup.visible = ['heart', 'small', 'large', 'exercise', 'oxygen', 'health'].includes(modeName);
      vesselCutawayGroup.visible = (modeName === 'vessels');
      bloodMicroGroup.visible = (modeName === 'blood');
      wristPulseGroup.visible = (modeName === 'pulse');

      if (!mainSystemGroup.visible) {
        viewer.setFollowTarget(null);
      }

      if (modeName === 'heart' || modeName === 'health') {
        viewer.isolateOrgan(null);
        viewer.setCameraPreset('front');
      } else if (modeName === 'small' || modeName === 'oxygen') {
        viewer.isolateOrgan(null);
        const cam = viewer.getCamera();
        const ctrl = viewer.getControls();
        cam.position.set(0.3, 0.78, 2.35);
        ctrl.target.set(0, 0.65, 0);
        ctrl.update();
      } else if (modeName === 'large') {
        viewer.isolateOrgan(null);
        focusLargeRegion(state.largeRegion);
      } else if (modeName === 'exercise') {
        viewer.isolateOrgan(null);
        const cam = viewer.getCamera();
        const ctrl = viewer.getControls();
        cam.position.set(1.2, 0.1, 4.3);
        ctrl.target.set(0, -0.1, 0);
        ctrl.update();
      } else if (modeName === 'vessels') {
        const cam = viewer.getCamera();
        const ctrl = viewer.getControls();
        cam.position.set(0, 1.35, 3.8);
        ctrl.target.set(0, -0.2, 0);
        ctrl.update();
      } else if (modeName === 'blood' || modeName === 'pulse') {
        const cam = viewer.getCamera();
        const ctrl = viewer.getControls();
        cam.position.set(0, 0.4, 3.9);
        ctrl.target.set(0, 0, 0);
        ctrl.update();
      }
    }

    function focusLargeRegion(region) {
      state.largeRegion = region;
      const cam = viewer.getCamera();
      const ctrl = viewer.getControls();
      if (region === 'brain') {
        cam.position.set(0.25, 1.85, 2.2);
        ctrl.target.set(0, 1.65, 0);
      } else if (region === 'arm') {
        cam.position.set(1.1, 0.35, 2.5);
        ctrl.target.set(0.75, 0.25, 0);
      } else if (region === 'leg') {
        cam.position.set(0.55, -1.1, 2.75);
        ctrl.target.set(0.1, -1.2, 0);
      } else {
        cam.position.set(0.35, 0.0, 3.5);
        ctrl.target.set(0, 0.1, 0);
      }
      ctrl.update();
    }

    function focusVessel(vType) {
      state.selectedVessel = vType;
      if (state.mode !== 'vessels') setMode('vessels');
      const cam = viewer.getCamera();
      const ctrl = viewer.getControls();
      if (vType === 'artery') {
        cam.position.set(-1.6, 0.85, 2.35);
        ctrl.target.set(-1.6, 0, 0);
      } else if (vType === 'vein') {
        cam.position.set(0, 0.0, 2.35);
        ctrl.target.set(0, -0.9, 0);
      } else {
        cam.position.set(1.6, 0.75, 2.1);
        ctrl.target.set(1.6, 0, 0);
      }
      ctrl.update();
    }

    function setFollowRBC(enabled) {
      state.followRBC = !!enabled;
      if (enabled && heroRBC && mainSystemGroup.visible) {
        viewer.setFollowTarget(heroRBC);
      } else {
        viewer.setFollowTarget(null);
      }
    }

    function stepForwardBeat() {
      // Adım adım ilerlet (1/4 kalp siklusu + akış sıçraması)
      const period = 60 / state.bpm;
      state.simClock += period * 0.28;
    }

    function stepBackwardBeat() {
      const period = 60 / state.bpm;
      state.simClock = Math.max(0, state.simClock - period * 0.28);
    }

    loadAllModels();

    return {
      viewer,
      setMode,
      setBPM(b) { state.bpm = Math.max(60, Math.min(140, Number(b) || 76)); },
      setPlaying(p) { state.isPlaying = !!p; viewer.setPlaying(!!p); },
      setSpeed(s) { state.speed = Number(s) || 1; viewer.setSpeed(state.speed); },
      setArrows(a) { state.arrowsOn = !!a; },
      setFollowRBC,
      focusLargeRegion,
      focusVessel,
      setExerciseAct(act) { state.exerciseAct = act; },
      setGasMode(m) { state.gasMode = m; },
      stepForwardBeat,
      stepBackwardBeat,
      reset() {
        state.simClock = 0;
        state.followRBC = false;
        viewer.setFollowTarget(null);
        viewer.isolateOrgan(null);
        viewer.setExplode(0);
        viewer.setCrossSection(false, 0);
        viewer.setBodyTransparency(0.24);
        setMode(state.mode);
      }
    };
  }

  global.createCirculatoryLab3D = createCirculatoryLab3D;
})(window);
