/**
 * 7. Sınıf Fen Bilimleri - Boşaltım Sistemi 3D Sanal Laboratuvarı
 * Anatomik 3B Böbrekler, Damarlar, Üreterler, Dolup Boşalabilen Mesane, Üretra,
 * 3B Böbrek Kesiti (Kabuk, Öz, Havuzcuk, Süzülme/Geri Emilim) ve 3B Nefron Tüpçüğü
 *
 * Modeller:
 *  - BodyParts3D (CC BY-SA 2.1 JP): kidneys.glb
 *  - NIH HuBMAP CCF (CC BY 4.0): ureter_l.glb, ureter_r.glb, bladder.glb, urethra.glb
 */
(function (global) {
  'use strict';

  const ORGANS_META = {
    sagbobrek: {
      title: '1. Sağ Böbrek',
      role: 'Karın boşluğunun arkasında yer alır (üstündeki karaciğer nedeniyle sol böbreğe göre hafifçe daha aşağıdadır). Kanı süzer, atık maddeleri ayırır ve su-tuz dengesine katkı sağlar.',
      explodeVec: [-0.35, 0.05, 0.18]
    },
    solbobrek: {
      title: '2. Sol Böbrek',
      role: 'Kanı süzerek üre gibi atık maddeleri, fazla suyu ve bazı tuzları idrar olarak ayırır; yararlı maddelerin ve suyun bir kısmını geri emer.',
      explodeVec: [0.35, 0.08, 0.18]
    },
    atardamar: {
      title: '3. Böbreğe Kan Taşıyan Damar (Böbrek Atardamarı)',
      role: 'Vücuttan gelen ve içinde üre gibi atık maddeler de bulunan kanı süzülmek üzere böbreklere ulaştırır.',
      explodeVec: [0, 0.22, 0.28]
    },
    toplardamar: {
      title: '4. Böbrekten Kanı Uzaklaştıran Damar (Böbrek Toplardamarı)',
      role: 'Süzülmüş ve üre miktarı azalmış temiz kanı böbreklerden alarak tekrar ana dolaşıma kazandırır.',
      explodeVec: [0, -0.15, 0.28]
    },
    ureter: {
      title: '5. Üreterler (İdrar Boruları)',
      role: 'Böbreklerde oluşan idrarı aşağı doğru peristaltik hareketlerle mesaneye (idrar kesesine) taşır.',
      explodeVec: [0, -0.05, 0.32]
    },
    mesane: {
      title: '6. Mesane (İdrar Kesesi)',
      role: 'Üreterlerle gelen idrarı vücut dışına atılmadan önce geçici olarak depolayan kaslı ve esnek kesedir. Doldukça hacmi büyür.',
      explodeVec: [0, -0.35, 0.35]
    },
    uretra: {
      title: '7. Üretra (İdrar Kanalı)',
      role: 'Mesanede biriken idrarın vücut dışına atılmasını sağlayan kanaldır.',
      explodeVec: [0, -0.50, 0.32]
    }
  };

  function makeCurveTube(points, radius, color, matOpts) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const geom = new THREE.TubeGeometry(curve, 36, radius, 12, false);
    const mat = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.4, metalness: 0.05 }, matOpts || {}));
    return { curve, mesh: new THREE.Mesh(geom, mat) };
  }

  function createExcretoryLab3D(container, callbacks) {
    const cb = callbacks || {};
    const viewer = global.AnatomyViewerCore.createViewer(container, {
      onSelectOrgan(id, info) {
        if (cb.onSelectOrgan) cb.onSelectOrgan(id, info);
      },
      onPointerDownMesh(mesh) {
        let p = mesh;
        while (p) {
          if (p.userData && p.userData.nephronTrack && cb.onTrackNephron) {
            cb.onTrackNephron(p.userData.nephronTrack);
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
    const filtration3DGroup = new THREE.Group();
    const nephron3DGroup = new THREE.Group();
    filtration3DGroup.visible = false;
    nephron3DGroup.visible = false;

    scene.add(mainSystemGroup);
    scene.add(filtration3DGroup);
    scene.add(nephron3DGroup);

    const state = {
      mode: 'exp2',        // 'exp2'|'exp1'|'exp3'|'exp4'|'exp5'|'exp6'|'exp7'|'exp8'|'health'
      isPlaying: true,
      speed: 1,
      bladderPct: 30,
      sweatScore: 15,
      reabsScore: 60,
      urineSpeed: 1,
      nephronStage: 'suzme',
      highlightedTrack: null,
      simClock: 0,
      loaded: false
    };

    const refs = {
      bladderGroup: null,
      bladderFillSphere: null,
      urineDroplets: [],
      bloodDotsMain: [],
      sweatDrops: [],
      filtParticles: [],
      nephronSuSphere: null,
      nephronUreSphere: null,
      nephronSuCurve: null,
      nephronUreCurve: null,
      nephronSuT: 0,
      nephronUreT: 0,
      kidneyScalePulse: { right: null, left: null }
    };

    // ------------------------------------------------------------------
    // 1. İNSAN VÜCUDU + ANA DAMARLAR + MESANE DOLUŞU + TERLEME
    // ------------------------------------------------------------------
    function buildMainUrinaryScaffold() {
      const torsoFrame = viewer.createHumanTorsoFrame();
      torsoFrame.position.set(0, 0.05, -0.04);
      mainSystemGroup.add(torsoFrame);

      // Abdominal Aort + Sol/Sağ Böbrek Atardamarları
      const aorta = makeCurveTube([[0.05, 0.85, -0.06], [0.05, 0.15, -0.08], [0.05, -0.65, -0.08]], 0.048, 0xdc2626);
      const rArt = makeCurveTube([[0.05, -0.18, -0.08], [-0.36, -0.22, -0.06]], 0.030, 0xdc2626);
      const lArt = makeCurveTube([[0.05, -0.14, -0.08], [0.36, -0.16, -0.06]], 0.030, 0xdc2626);
      const artGroup = new THREE.Group();
      artGroup.add(aorta.mesh, rArt.mesh, lArt.mesh);
      mainSystemGroup.add(artGroup);
      viewer.registerOrgan('atardamar', artGroup, ORGANS_META.atardamar);

      // Alt Ana Toplardamar + Sol/Sağ Böbrek Toplardamarları
      const ivc = makeCurveTube([[-0.06, -0.65, -0.05], [-0.06, 0.15, -0.05], [-0.06, 0.85, -0.04]], 0.050, 0x2563eb);
      const rVein = makeCurveTube([[-0.36, -0.25, -0.04], [-0.06, -0.20, -0.05]], 0.030, 0x2563eb);
      const lVein = makeCurveTube([[0.36, -0.19, -0.04], [-0.06, -0.16, -0.05]], 0.030, 0x2563eb);
      const veinGroup = new THREE.Group();
      veinGroup.add(ivc.mesh, rVein.mesh, lVein.mesh);
      mainSystemGroup.add(veinGroup);
      viewer.registerOrgan('toplardamar', veinGroup, ORGANS_META.toplardamar);

      // Akan kan küreleri (Atardamarla böbreğe -> Toplardamarla dönüş)
      for (let i = 0; i < 6; i++) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.032, 10, 8),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xef4444 : 0x3b82f6 })
        );
        mainSystemGroup.add(dot);
        const curve = i % 2 === 0 ? (i < 3 ? rArt.curve : lArt.curve) : (i < 4 ? rVein.curve : lVein.curve);
        refs.bloodDotsMain.push({ mesh: dot, curve, t: (i % 3) / 3 });
      }

      // Üreterler (İdrar Boruları) boyunca mesaneye inen amber idrar damlacıkları
      const uCurveR = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.34, -0.26, -0.04),
        new THREE.Vector3(-0.26, -0.60, 0.02),
        new THREE.Vector3(-0.14, -0.92, 0.10)
      ]);
      const uCurveL = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.34, -0.20, -0.04),
        new THREE.Vector3(0.26, -0.58, 0.02),
        new THREE.Vector3(0.14, -0.92, 0.10)
      ]);
      for (let i = 0; i < 8; i++) {
        const drop = new THREE.Mesh(
          new THREE.SphereGeometry(0.028, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.45 })
        );
        mainSystemGroup.add(drop);
        refs.urineDroplets.push({ mesh: drop, curve: i % 2 === 0 ? uCurveR : uCurveL, t: (i % 4) / 4 });
      }

      // 3B Terleme damlacıkları (Deney 6 ve Deney 8'de sıcaklık/hareket arttığında görünür)
      const sweatCoords = [
        [-0.58, 1.05, 0.25], [0.58, 1.05, 0.25],
        [-0.72, 0.55, 0.30], [0.72, 0.55, 0.30],
        [-0.65, -0.10, 0.34], [0.65, -0.10, 0.34],
        [-0.22, 2.02, 0.24], [0.22, 2.02, 0.24]
      ];
      sweatCoords.forEach((pt, idx) => {
        const sw = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 10, 8),
          new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, roughness: 0.1 })
        );
        sw.position.set(pt[0], pt[1], pt[2]);
        sw.scale.set(0.85, 1.35, 0.85);
        sw.visible = false;
        mainSystemGroup.add(sw);
        refs.sweatDrops.push({ mesh: sw, baseY: pt[1], phase: idx * 0.7 });
      });
    }

    // ------------------------------------------------------------------
    // 2. DENEY 2: GERÇEK 3B BÖBREK KESİTİ & SÜZÜLME / GERİ EMİLİM
    // ------------------------------------------------------------------
    function buildKidneyCrossSection3D() {
      // Dış Böbrek Kabuğu (Cortex — Yarım fasulye kesit gövde)
      const outer = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 32, 24, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.42, side: THREE.DoubleSide })
      );
      outer.scale.set(0.95, 1.45, 0.65);
      outer.position.set(0.15, 0, -0.12);
      filtration3DGroup.add(outer);

      // İç Kesit Düzlemi (Açık kırmızı-bordo kabuk & öz yüzeyi)
      const cutFace = new THREE.Mesh(
        new THREE.CircleGeometry(1.40, 32),
        new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.55, side: THREE.DoubleSide })
      );
      cutFace.scale.set(0.92, 1.40, 1);
      cutFace.position.set(0.15, 0, -0.10);
      filtration3DGroup.add(cutFace);

      // Böbrek Piramitleri (Öz bölgesi - 6 adet konik piramit)
      for (let i = 0; i < 6; i++) {
        const ang = -1.1 + (i / 5) * 2.2;
        const pyr = new THREE.Mesh(
          new THREE.ConeGeometry(0.24, 0.68, 12),
          new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 })
        );
        pyr.position.set(0.15 + Math.cos(ang) * 0.52, Math.sin(ang) * 0.85, -0.02);
        pyr.rotation.z = ang + Math.PI * 0.5;
        filtration3DGroup.add(pyr);
      }

      // Havuzcuk (Renal Pelvis — İdrarın toplandığı sarımsı huni)
      const pelvis = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 20, 16),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35 })
      );
      pelvis.scale.set(0.9, 1.25, 0.5);
      pelvis.position.set(-0.35, 0, 0.04);
      filtration3DGroup.add(pelvis);

      // Üreter çıkışı
      const urOut = makeCurveTube([[-0.35, -0.15, 0.05], [-0.75, -1.0, 0.12], [-0.85, -1.75, 0.12]], 0.14, 0xf59e0b);
      filtration3DGroup.add(urOut.mesh);

      // Böbrek Atardamarı (Gelen Kirli/Atıklı Kan - Kırmızı) & Toplardamarı (Çıkan Temiz Kan - Mavi)
      const inArt = makeCurveTube([[-1.85, 0.45, 0.15], [-0.45, 0.35, 0.15], [0.45, 0.65, 0.12]], 0.11, 0xdc2626);
      const outVein = makeCurveTube([[0.45, -0.55, 0.12], [-0.45, -0.25, 0.15], [-1.85, -0.35, 0.15]], 0.11, 0x2563eb);
      filtration3DGroup.add(inArt.mesh, outVein.mesh);

      // Hareketli Süzülme Parçacıkları:
      // red (kan hücresi - geçmez!), blue (su - geri emilir), green (yararlı besin - geri emilir), orange (üre - idrara gider), purple (tuz)
      const pTypes = [
        { type: 'rbc', color: 0xef4444, r: 0.085, curve: new THREE.CatmullRomCurve3([new THREE.Vector3(-1.8, 0.45, 0.2), new THREE.Vector3(0.35, 0.55, 0.15), new THREE.Vector3(0.35, -0.5, 0.15), new THREE.Vector3(-1.8, -0.35, 0.2)]) },
        { type: 'ure', color: 0xf97316, r: 0.068, curve: new THREE.CatmullRomCurve3([new THREE.Vector3(-1.8, 0.42, 0.2), new THREE.Vector3(0.42, 0.40, 0.12), new THREE.Vector3(-0.30, 0.0, 0.12), new THREE.Vector3(-0.85, -1.7, 0.15)]) },
        { type: 'su', color: 0x0284c7, r: 0.062, curve: new THREE.CatmullRomCurve3([new THREE.Vector3(-1.8, 0.48, 0.2), new THREE.Vector3(0.55, 0.25, 0.12), new THREE.Vector3(0.35, -0.55, 0.15), new THREE.Vector3(-1.8, -0.32, 0.2)]) },
        { type: 'besin', color: 0x16a34a, r: 0.062, curve: new THREE.CatmullRomCurve3([new THREE.Vector3(-1.8, 0.44, 0.2), new THREE.Vector3(0.50, 0.15, 0.12), new THREE.Vector3(0.30, -0.52, 0.15), new THREE.Vector3(-1.8, -0.38, 0.2)]) },
        { type: 'tuz', color: 0x9333ea, r: 0.055, curve: new THREE.CatmullRomCurve3([new THREE.Vector3(-1.8, 0.46, 0.2), new THREE.Vector3(0.30, 0.20, 0.12), new THREE.Vector3(-0.32, -0.05, 0.12), new THREE.Vector3(-0.85, -1.7, 0.15)]) }
      ];
      for (let batch = 0; batch < 3; batch++) {
        pTypes.forEach((pt, idx) => {
          const m = new THREE.Mesh(
            new THREE.SphereGeometry(pt.r, 12, 10),
            new THREE.MeshStandardMaterial({ color: pt.color, emissive: pt.color, emissiveIntensity: 0.35 })
          );
          filtration3DGroup.add(m);
          refs.filtParticles.push({ mesh: m, type: pt.type, curve: pt.curve, t: (batch / 3 + idx * 0.07) % 1 });
        });
      }
    }

    // ------------------------------------------------------------------
    // 3. DENEY 3: YAKINLAŞTIRILMIŞ 3B NEFRON KEŞİF MODELİ
    // ------------------------------------------------------------------
    function buildNephron3D() {
      // Bowman Kapsülü + Glomerulus Yumağı
      const bowman = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 24, 18),
        new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.55, roughness: 0.2, side: THREE.DoubleSide })
      );
      bowman.position.set(-1.35, 0.45, 0);
      nephron3DGroup.add(bowman);

      const glom = makeCurveTube([
        [-1.65, 0.45, 0], [-1.35, 0.65, 0.15], [-1.15, 0.42, -0.15], [-1.45, 0.25, 0.10], [-1.25, 0.55, 0]
      ], 0.075, 0xdc2626);
      nephron3DGroup.add(glom.mesh);

      // Nefron Tüpçüğü (Süzüntü kanalı: U-şekilli Henle + Toplama kanalı)
      const tubulePoints = [
        [-0.85, 0.45, 0],
        [-0.15, 0.55, 0.08],
        [0.25, -0.65, 0.05],
        [0.75, -0.65, -0.05],
        [1.05, 0.35, 0],
        [1.65, -0.45, 0]
      ];
      const tubule = makeCurveTube(tubulePoints, 0.12, 0xfbbf24, { transparent: true, opacity: 0.72 });
      nephron3DGroup.add(tubule.mesh);

      // Çevreleyen Kılcal Kan Damarı (Geri emilimin döndüğü damar)
      const bloodCapPoints = [
        [-1.35, 0.85, 0.2],
        [-0.15, 0.92, 0.22],
        [0.65, 0.65, 0.22],
        [1.45, 0.75, 0.20]
      ];
      const bloodCap = makeCurveTube(bloodCapPoints, 0.09, 0x2563eb, { transparent: true, opacity: 0.72 });
      nephron3DGroup.add(bloodCap.mesh);

      // Tıklanabilir Su ve Üre takip küreleri
      const suMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 18, 16),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x38bdf8, emissiveIntensity: 0.5 })
      );
      suMesh.userData.nephronTrack = 'su';
      nephron3DGroup.add(suMesh);
      refs.nephronSuSphere = suMesh;
      refs.nephronSuCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.35, 0.45, 0),
        new THREE.Vector3(-0.35, 0.50, 0.08),
        new THREE.Vector3(-0.15, 0.90, 0.22), // Geri emilim! Kana dönüş
        new THREE.Vector3(1.45, 0.75, 0.20)
      ]);

      const ureMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 18, 16),
        new THREE.MeshStandardMaterial({ color: 0xea580c, emissive: 0xf97316, emissiveIntensity: 0.5 })
      );
      ureMesh.userData.nephronTrack = 'ure';
      nephron3DGroup.add(ureMesh);
      refs.nephronUreSphere = ureMesh;
      refs.nephronUreCurve = tubule.curve;
    }

    // ------------------------------------------------------------------
    // 4. GERÇEK ANATOMİK GLB MODELLERİNİ YÜKLEME
    // ------------------------------------------------------------------
    async function loadAllModels() {
      try {
        buildMainUrinaryScaffold();
        buildKidneyCrossSection3D();
        buildNephron3D();

        if (cb.onProgress) cb.onProgress(20, 'Böbrekler 3B modeli yükleniyor...');

        const kidneysRoot = await viewer.loadGLB('../assets/models-3d/kidneys.glb', { targetSize: 1.05, roughness: 0.42 });
        kidneysRoot.position.set(0, -0.18, -0.06);
        mainSystemGroup.add(kidneysRoot);

        const rMeshes = [];
        const lMeshes = [];
        kidneysRoot.traverse((c) => {
          if (!c.isMesh) return;
          const n = (c.name || '').toLowerCase();
          if (n.includes('right-kidney')) {
            c.material.color.setHex(0x991b1b);
            rMeshes.push(c);
          } else if (n.includes('left-kidney')) {
            c.material.color.setHex(0xb91c1c);
            lMeshes.push(c);
          } else if (n.includes('artery')) {
            c.material.color.setHex(0xdc2626);
          } else if (n.includes('ureter')) {
            c.material.color.setHex(0xf59e0b);
          }
        });

        if (rMeshes.length) {
          const rGrp = new THREE.Group();
          kidneysRoot.add(rGrp);
          rMeshes.forEach((m) => rGrp.attach(m));
          refs.kidneyScalePulse.right = rGrp;
          viewer.registerOrgan('sagbobrek', rGrp, ORGANS_META.sagbobrek);
        }
        if (lMeshes.length) {
          const lGrp = new THREE.Group();
          kidneysRoot.add(lGrp);
          lMeshes.forEach((m) => lGrp.attach(m));
          refs.kidneyScalePulse.left = lGrp;
          viewer.registerOrgan('solbobrek', lGrp, ORGANS_META.solbobrek);
        }

        if (cb.onProgress) cb.onProgress(55, 'Üreterler yükleniyor...');

        const ureterL = await viewer.loadGLB('../assets/models-3d/ureter_l.glb', { targetSize: 0.72, color: 0xf59e0b, roughness: 0.4 });
        ureterL.position.set(0.24, -0.58, 0.02);
        const ureterR = await viewer.loadGLB('../assets/models-3d/ureter_r.glb', { targetSize: 0.72, color: 0xf59e0b, roughness: 0.4 });
        ureterR.position.set(-0.24, -0.60, 0.02);
        const uretersGrp = new THREE.Group();
        uretersGrp.add(ureterL, ureterR);
        mainSystemGroup.add(uretersGrp);
        viewer.registerOrgan('ureter', uretersGrp, ORGANS_META.ureter);

        if (cb.onProgress) cb.onProgress(82, 'Mesane ve üretra yükleniyor...');

        const bladderModel = await viewer.loadGLB('../assets/models-3d/bladder.glb', { targetSize: 0.34, color: 0xf43f5e, roughness: 0.35 });
        bladderModel.traverse((m) => {
          if (m.isMesh && m.material) {
            m.material.transparent = true;
            m.material.opacity = 0.65;
          }
        });
        const bladderGrp = new THREE.Group();
        bladderGrp.position.set(0, -1.04, 0.14);
        bladderGrp.add(bladderModel);

        // Mesane içindeki idrar sıvı küresi (Doluluk oranıyla büyür/küçülür)
        const fillSp = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 18, 16),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.35 })
        );
        bladderGrp.add(fillSp);
        refs.bladderGroup = bladderGrp;
        refs.bladderFillSphere = fillSp;
        mainSystemGroup.add(bladderGrp);
        viewer.registerOrgan('mesane', bladderGrp, ORGANS_META.mesane);

        const urethra = await viewer.loadGLB('../assets/models-3d/urethra.glb', { targetSize: 0.24, color: 0xfdba74, roughness: 0.45 });
        urethra.position.set(0, -1.26, 0.14);
        mainSystemGroup.add(urethra);
        viewer.registerOrgan('uretra', urethra, ORGANS_META.uretra);

        state.loaded = true;
        updateBladderScale();
        if (cb.onProgress) cb.onProgress(100, 'Hazır');
        if (cb.onLoaded) cb.onLoaded();
      } catch (err) {
        viewer.showErrorOverlay('3B Boşaltım modelleri yüklenirken hata: ' + (err && err.message ? err.message : String(err)), loadAllModels);
      }
    }

    function updateBladderScale() {
      const f = Math.max(0.05, Math.min(1, state.bladderPct / 100));
      if (refs.bladderGroup) {
        const s = 0.88 + f * 0.48;
        refs.bladderGroup.scale.set(s, s * 0.95, s);
      }
      if (refs.bladderFillSphere) {
        refs.bladderFillSphere.scale.setScalar(0.25 + f * 0.90);
      }
    }

    // ------------------------------------------------------------------
    // 5. SÜREKLİ SİMÜLASYON ANİMASYONU
    // ------------------------------------------------------------------
    viewer.startLoop(function (dt) {
      if (!state.loaded) return;
      const step = state.isPlaying ? dt : 0;
      state.simClock += step;

      if (mainSystemGroup.visible) {
        const spd = 0.24 * state.urineSpeed;
        refs.bloodDotsMain.forEach((b) => {
          b.t = (b.t + step * 0.45) % 1;
          b.mesh.position.copy(b.curve.getPointAt(b.t));
        });
        refs.urineDroplets.forEach((d) => {
          d.t = (d.t + step * spd) % 1;
          d.mesh.position.copy(d.curve.getPointAt(d.t));
        });

        // Terleme animasyonu
        const dropCount = state.sweatScore >= 48 ? 8 : (state.sweatScore >= 24 ? 4 : 0);
        refs.sweatDrops.forEach((sw, idx) => {
          sw.mesh.visible = idx < dropCount;
          if (sw.mesh.visible) {
            sw.mesh.position.y = sw.baseY - ((state.simClock * 0.18 + sw.phase) % 0.12);
          }
        });
      }

      if (filtration3DGroup.visible) {
        refs.filtParticles.forEach((fp) => {
          fp.t = (fp.t + step * 0.18) % 1;
          fp.mesh.position.copy(fp.curve.getPointAt(fp.t));
        });
      }

      if (nephron3DGroup.visible) {
        refs.nephronSuT = (refs.nephronSuT + step * 0.20) % 1;
        refs.nephronUreT = (refs.nephronUreT + step * 0.20) % 1;
        if (refs.nephronSuSphere && refs.nephronSuCurve) {
          refs.nephronSuSphere.position.copy(refs.nephronSuCurve.getPointAt(refs.nephronSuT));
        }
        if (refs.nephronUreSphere && refs.nephronUreCurve) {
          refs.nephronUreSphere.position.copy(refs.nephronUreCurve.getPointAt(refs.nephronUreT));
        }
      }
    });

    function setMode(tabId) {
      state.mode = tabId;
      filtration3DGroup.visible = (tabId === 'exp2');
      nephron3DGroup.visible = (tabId === 'exp3');
      mainSystemGroup.visible = !filtration3DGroup.visible && !nephron3DGroup.visible;

      const cam = viewer.getCamera();
      const ctrl = viewer.getControls();
      if (tabId === 'exp2' || tabId === 'exp3') {
        cam.position.set(0.15, 0.25, 3.85);
        ctrl.target.set(0, 0, 0);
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
      setPlaying(p) { state.isPlaying = !!p; viewer.setPlaying(!!p); },
      setSpeed(s) { state.speed = Number(s) || 1; viewer.setSpeed(state.speed); },
      setBladderPct(pct) { state.bladderPct = Math.max(0, Math.min(100, pct)); updateBladderScale(); },
      setMetrics({ sweatScore, reabsScore, urineScore }) {
        if (sweatScore != null) state.sweatScore = sweatScore;
        if (reabsScore != null) state.reabsScore = reabsScore;
        if (urineScore != null) state.urineSpeed = 0.5 + (urineScore / 100) * 1.4;
      },
      focusTrack(type) {
        state.highlightedTrack = type;
        if (type === 'su' && refs.nephronSuSphere) refs.nephronSuSphere.scale.setScalar(1.45);
        if (type === 'ure' && refs.nephronUreSphere) refs.nephronUreSphere.scale.setScalar(1.45);
      },
      reset() {
        state.isPlaying = true;
        state.bladderPct = 30;
        updateBladderScale();
        viewer.isolateOrgan(null);
        viewer.setExplode(0);
        viewer.setCrossSection(false, 0);
        viewer.setBodyTransparency(0.24);
        setMode(state.mode);
      }
    };
  }

  global.createExcretoryLab3D = createExcretoryLab3D;
})(window);
