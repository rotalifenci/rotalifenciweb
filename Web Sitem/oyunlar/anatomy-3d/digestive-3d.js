/**
 * ROTALI FENCİ – 7. SINIF SİNDİRİM SİSTEMİ 3B SAHNE DENETLEYİCİSİ
 * Real GLB Models (BodyParts3D / HuBMAP CC-BY) + 3B Besinler + 7 Etkileşimli Deney Modu
 */
(function (root) {
  'use strict';

  function createDigestiveScene(containerEl, opts) {
    const viewer = window.AnatomyViewerCore.createViewer(containerEl, opts);
    if (!viewer.init()) return null;

    const scene = viewer.getScene();
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const MODE_GROUPS = {
      main: new THREE.Group(),
      chew: new THREE.Group(),
      physChem: new THREE.Group(),
      bile: new THREE.Group(),
      villus: new THREE.Group()
    };
    Object.values(MODE_GROUPS).forEach((g) => worldGroup.add(g));

    // Dahili durum
    let activeMode = 'journey';
    let foodProgress = 0; // 0..1 sindirim kanalı boyunca kesintisiz ilerleme
    let targetFoodProgress = 0;
    let timeAcc = 0;
    let selectedFood = 'apple';
    let chewCount = 10;
    let stomachChurn = true;
    let bileOn = false;
    let pcEnzymeOn = true;
    let pcAfter = false;
    let villusNutrient = 'glucose';
    let villusPlaying = true;
    let colonPlaying = true;

    const refs = {
      foodBolus: null,
      canalCurve: null,
      stomachGroup: null,
      peristalticRing: null,
      jawUpper: null,
      jawLower: null,
      chewPieces: [],
      bileDroplets: [],
      villusParticles: [],
      colonWaterDrops: [],
      chemBondGroup: null
    };

    const GLB_BASE = '../assets/models-3d/';
    const ORGANS_META = {
      mouth: { title: 'Ağız', role: 'Besinleri dişlerle parçalar, tükürükle ıslatır; nişastanın kimyasal sindirimini başlatır.', explodeVec: new THREE.Vector3(0, 0.4, 0.9) },
      teeth: { title: 'Dişler', role: 'Kesici, köpek ve azı dişleriyle besinleri mekanik (fiziksel) olarak parçalar.', explodeVec: new THREE.Vector3(0.45, 0.35, 1.0) },
      tongue: { title: 'Dil', role: 'Besinleri çevirir, tükürükle karıştırır ve yutağa doğru iter; tat almayı sağlar.', explodeVec: new THREE.Vector3(-0.45, 0.3, 1.0) },
      salivary: { title: 'Tükürük Bezleri', role: 'Ürettiği tükürük salgısıyla karbonhidratların kimyasal sindirimini ağızda başlatır.', explodeVec: new THREE.Vector3(0.75, 0.25, 0.45) },
      pharynx: { title: 'Yutak', role: 'Çiğnenmiş lokmayı soluk borusuna kaçmadan yemek borusuna iletir.', explodeVec: new THREE.Vector3(0, 0.25, -0.5) },
      esophagus: { title: 'Yemek Borusu', role: 'Kaslı duvarının peristaltik (dalga) hareketiyle besini mideye taşır.', explodeVec: new THREE.Vector3(0, 0.1, -0.8) },
      liver: { title: 'Karaciğer (Yardımcı)', role: 'Safra salgısını üretir; yağların fiziksel sindirimine yardım eder. Besin içinden geçmez!', explodeVec: new THREE.Vector3(-1.1, 0.1, 0.35) },
      gallbladder: { title: 'Safra Kesesi', role: 'Karaciğerin ürettiği safrayı depolar ve ince bağırsağa gönderir.', explodeVec: new THREE.Vector3(-0.9, -0.1, 0.65) },
      stomach: { title: 'Mide', role: 'Güçlü kaslarıyla besini çalkalar (fiziksel) ve proteinlerin kimyasal sindirimini başlatır.', explodeVec: new THREE.Vector3(0.95, 0.05, 0.45) },
      pancreas: { title: 'Pankreas (Yardımcı)', role: 'Karbonhidrat, protein ve yağları sindiren enzimler üretip ince bağırsağa gönderir.', explodeVec: new THREE.Vector3(0.7, -0.25, -0.6) },
      smallIntestine: { title: 'İnce Bağırsak', role: 'Tüm besin gruplarının kimyasal sindiriminin tamamlandığı ve villuslarla emildiği yerdir.', explodeVec: new THREE.Vector3(0, -0.45, 0.85) },
      colon: { title: 'Kalın Bağırsak', role: 'Sindirim yapmaz; su ve minerallerin kana geri emilimini sağlar.', explodeVec: new THREE.Vector3(-0.85, -0.55, 0.55) },
      rectum: { title: 'Rektum', role: 'Suyu emilen besin artıklarını atılmadan önce geçici olarak depolar.', explodeVec: new THREE.Vector3(0.45, -0.85, 0.3) },
      anus: { title: 'Anüs', role: 'Sindirilemeyen besin artıklarının vücut dışına atıldığı çıkış açıklığıdır.', explodeVec: new THREE.Vector3(0, -1.05, 0.5) }
    };

    function buildFood3DMesh(foodId) {
      const g = new THREE.Group();
      const bump = viewer.sharedBumpTex();
      if (foodId === 'apple') {
        const skin = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 18), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, bumpMap: bump, bumpScale: 0.005 }));
        skin.scale.set(1, 0.9, 1);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.07, 8), new THREE.MeshStandardMaterial({ color: '#78350f' }));
        stem.position.y = 0.11;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshStandardMaterial({ color: '#16a34a' }));
        leaf.scale.set(1.4, 0.3, 0.7); leaf.position.set(0.035, 0.12, 0);
        g.add(skin, stem, leaf);
      } else if (foodId === 'bread') {
        const loaf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.13), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.85, bumpMap: bump, bumpScale: 0.015 }));
        const crumb = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.11), new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.9 }));
        crumb.position.y = -0.01;
        g.add(loaf, crumb);
      } else if (foodId === 'egg') {
        const egg = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 18), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 }));
        egg.scale.set(0.85, 1.25, 0.85);
        g.add(egg);
      } else if (foodId === 'cheese') {
        const s = new THREE.Shape();
        s.moveTo(-0.1, -0.06); s.lineTo(0.11, -0.04); s.lineTo(0.03, 0.09); s.closePath();
        const ch = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01 }), new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.55 }));
        ch.position.z = -0.045;
        g.add(ch);
      } else if (foodId === 'meat') {
        const steak = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.065, 18), new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.6, bumpMap: bump, bumpScale: 0.015 }));
        steak.scale.set(1.25, 1, 0.85);
        g.add(steak);
      } else if (foodId === 'potato') {
        const pot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 16), new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.85, bumpMap: bump, bumpScale: 0.018 }));
        pot.scale.set(1.3, 0.85, 0.9);
        g.add(pot);
      } else if (foodId === 'milk') {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 18), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18 }));
        const ring = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.18 }));
        ring.position.set(0.05, 0.05, 0);
        g.add(drop, ring);
      } else {
        // oliveOil
        const oil = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 20), new THREE.MeshPhysicalMaterial({ color: '#eab308', roughness: 0.1, transmission: 0.35 }));
        g.add(oil);
      }
      return g;
    }

    function buildSculptedDigestiveStructures(parent) {
      const bump = viewer.sharedBumpTex();
      const mucosa = new THREE.MeshStandardMaterial({ color: '#e17070', roughness: 0.42, bumpMap: bump, bumpScale: 0.01 });
      const toothMat = new THREE.MeshStandardMaterial({ color: '#fffbeb', roughness: 0.25 });
      const salMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.5, bumpMap: bump, bumpScale: 0.015 });

      // Ağız boşluğu
      const mouthGrp = new THREE.Group();
      const palate = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), mucosa);
      palate.position.set(0, 1.78, 0.24);
      mouthGrp.add(palate);
      parent.add(mouthGrp);
      viewer.registerOrgan('mouth', mouthGrp, ORGANS_META.mouth);

      // Dişler
      const teethGrp = new THREE.Group();
      for (let i = -3; i <= 3; i++) {
        const ang = i * 0.24;
        const tu = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.045, 0.03), toothMat);
        tu.position.set(Math.sin(ang) * 0.13, 1.75, 0.24 + Math.cos(ang) * 0.13);
        const tl = tu.clone();
        tl.position.y = 1.68;
        teethGrp.add(tu, tl);
      }
      parent.add(teethGrp);
      viewer.registerOrgan('teeth', teethGrp, ORGANS_META.teeth);

      // Dil
      const tongueGrp = new THREE.Group();
      const tMesh = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), new THREE.MeshStandardMaterial({ color: '#f43f5e', roughness: 0.5, bumpMap: bump, bumpScale: 0.015 }));
      tMesh.scale.set(0.85, 0.42, 1.55);
      tMesh.position.set(0, 1.69, 0.25);
      tongueGrp.add(tMesh);
      parent.add(tongueGrp);
      viewer.registerOrgan('tongue', tongueGrp, ORGANS_META.tongue);

      // Tükürük bezleri (çift)
      const salGrp = new THREE.Group();
      [-0.24, 0.24].forEach((sx) => {
        const g = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 14), salMat);
        g.scale.set(0.8, 1.25, 0.9);
        g.position.set(sx, 1.72, 0.12);
        salGrp.add(g);
      });
      parent.add(salGrp);
      viewer.registerOrgan('salivary', salGrp, ORGANS_META.salivary);

      // Yutak
      const pharGrp = new THREE.Group();
      const phar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.26, 16), mucosa);
      phar.position.set(0, 1.54, 0.08);
      pharGrp.add(phar);
      parent.add(pharGrp);
      viewer.registerOrgan('pharynx', pharGrp, ORGANS_META.pharynx);

      // Yemek borusu (kavisli tüp)
      const esoCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.42, 0.05),
        new THREE.Vector3(0.01, 1.05, -0.02),
        new THREE.Vector3(0.05, 0.65, 0.02),
        new THREE.Vector3(0.14, 0.44, 0.08)
      ]);
      const esoGrp = new THREE.Group();
      const esoTube = new THREE.Mesh(new THREE.TubeGeometry(esoCurve, 24, 0.058, 14, false), mucosa);
      esoGrp.add(esoTube);
      parent.add(esoGrp);
      viewer.registerOrgan('esophagus', esoGrp, ORGANS_META.esophagus);

      // Peristaltik dalga halkası
      const pRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.072, 0.018, 10, 20),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 0.45 })
      );
      pRing.rotation.x = Math.PI / 2;
      pRing.visible = false;
      parent.add(pRing);
      refs.peristalticRing = pRing;

      // Rektum & Anüs
      const recGrp = new THREE.Group();
      const recTube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.34, 16), new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.5 }));
      recTube.position.set(0, -1.08, 0.04);
      recGrp.add(recTube);
      parent.add(recGrp);
      viewer.registerOrgan('rectum', recGrp, ORGANS_META.rectum);

      const anusGrp = new THREE.Group();
      const anusRing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.024, 12, 20), new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.6 }));
      anusRing.rotation.x = Math.PI / 2;
      anusRing.position.set(0, -1.26, 0.04);
      anusGrp.add(anusRing);
      parent.add(anusGrp);
      viewer.registerOrgan('anus', anusGrp, ORGANS_META.anus);
    }

    function buildChewStage(parent) {
      const toothMat = new THREE.MeshStandardMaterial({ color: '#fffbeb', roughness: 0.22 });
      const gumMat = new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.45 });
      const tongueMat = new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.5 });

      const upper = new THREE.Group();
      upper.position.set(0, 0.45, 0);
      const uGum = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.14, 14, 28, Math.PI), gumMat);
      uGum.rotation.x = Math.PI / 2;
      upper.add(uGum);
      for (let i = 0; i <= 10; i++) {
        const ang = (i / 10) * Math.PI;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.1), toothMat);
        tooth.position.set(Math.cos(ang) * 0.64, -0.14, Math.sin(ang) * 0.64);
        upper.add(tooth);
      }

      const lower = new THREE.Group();
      lower.position.set(0, -0.35, 0);
      const lGum = uGum.clone();
      lower.add(lGum);
      for (let i = 0; i <= 10; i++) {
        const ang = (i / 10) * Math.PI;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.1), toothMat);
        tooth.position.set(Math.cos(ang) * 0.64, 0.14, Math.sin(ang) * 0.64);
        lower.add(tooth);
      }
      const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), tongueMat);
      tongue.scale.set(1.0, 0.35, 1.35);
      tongue.position.set(0, 0.08, 0.15);
      lower.add(tongue);

      parent.add(upper, lower);
      refs.jawUpper = upper;
      refs.jawLower = lower;

      refs.chewPieces = [];
      for (let i = 0; i < 24; i++) {
        const pc = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.6 }));
        pc.position.set(((i % 5) - 2) * 0.12, 0.05 + ((i % 3) - 1) * 0.08, 0.25 + (Math.floor(i / 5) - 2) * 0.08);
        parent.add(pc);
        refs.chewPieces.push(pc);
      }
    }

    function buildPhysChemStage(parent) {
      const grp = new THREE.Group();
      parent.add(grp);
      refs.chemBondGroup = grp;
      rebuildPhysChemMeshes();
    }

    function rebuildPhysChemMeshes() {
      const grp = refs.chemBondGroup;
      if (!grp) return;
      while (grp.children.length > 0) grp.remove(grp.children[0]);

      const spread = pcAfter ? 0.42 : 0.08;
      // Sol yarı: Fiziksel parçalanma
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.6 }));
        m.position.set(-1.1 + ((i % 3) - 1) * spread * 1.4, (Math.floor(i / 3) - 0.5) * spread * 1.4, 0);
        grp.add(m);
      }

      // Sağ yarı: Enzimlerle kimyasal bağ kopması
      const splitUnits = pcAfter && pcEnzymeOn;
      for (let i = 0; i < 6; i++) {
        const dx = splitUnits ? (i - 2.5) * 0.34 : (i - 2.5) * 0.19;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 18), new THREE.MeshStandardMaterial({ color: splitUnits ? '#10b981' : '#0284c7', roughness: 0.3 }));
        orb.position.set(1.0 + dx, 0, 0);
        grp.add(orb);
        if (!splitUnits && i < 5) {
          const bond = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.19, 8), new THREE.MeshStandardMaterial({ color: '#334155' }));
          bond.rotation.z = Math.PI / 2;
          bond.position.set(1.0 + dx + 0.095, 0, 0);
          grp.add(bond);
        }
      }
    }

    function buildBileBeakersStage(parent) {
      const glassMat = new THREE.MeshPhysicalMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.34, roughness: 0.08, side: THREE.DoubleSide });
      const waterMat = new THREE.MeshPhysicalMaterial({ color: '#38bdf8', transparent: true, opacity: 0.42, roughness: 0.12 });

      [-1.05, 1.05].forEach((bx, idx) => {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.5, 28, 1, true), glassMat);
        cyl.position.set(bx, 0, 0);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 28), glassMat);
        base.position.set(bx, -0.75, 0);
        const water = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.05, 24), waterMat);
        water.position.set(bx, -0.2, 0);
        parent.add(cyl, base, water);

        const dropletGroup = new THREE.Group();
        dropletGroup.position.set(bx, 0, 0);
        parent.add(dropletGroup);
        refs.bileDroplets[idx] = dropletGroup;
      });
      refreshBileDroplets();
    }

    function refreshBileDroplets() {
      if (!refs.bileDroplets[0] || !refs.bileDroplets[1]) return;
      [0, 1].forEach((idx) => {
        const g = refs.bileDroplets[idx];
        while (g.children.length > 0) g.remove(g.children[0]);
        const emul = idx === 1 && bileOn;
        const count = emul ? 28 : 4;
        const radius = emul ? 0.065 : 0.22;
        const mat = new THREE.MeshStandardMaterial({ color: emul ? '#84cc16' : '#facc15', roughness: 0.25 });
        for (let i = 0; i < count; i++) {
          const sp = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 14), mat);
          const ang = i * 1.4;
          const rr = emul ? (0.1 + (i % 4) * 0.12) : (0.18 * (i % 2 === 0 ? 1 : -1));
          sp.position.set(Math.cos(ang) * rr, emul ? (-0.5 + (i / count) * 0.85) : (0.34 - (i % 2) * 0.08), Math.sin(ang) * rr);
          g.add(sp);
        }
      });
    }

    function buildVillusStage(parent) {
      const villusMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.55 });
      const capMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3 });
      const lymphMat = new THREE.MeshStandardMaterial({ color: '#84cc16', roughness: 0.35 });

      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 1.4), villusMat);
      base.position.set(0, -0.85, 0);
      parent.add(base);

      for (let vx = -1.1; vx <= 1.1; vx += 0.55) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.18, 0.85, 10, 16) : new THREE.CylinderGeometry(0.18, 0.18, 1.0, 16), villusMat);
        finger.position.set(vx, -0.25, 0);
        parent.add(finger);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 10), capMat);
        cap.position.set(vx - 0.04, -0.28, 0.16);
        parent.add(cap);

        const lym = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 10), lymphMat);
        lym.position.set(vx + 0.04, -0.3, 0.16);
        parent.add(lym);
      }

      refs.villusParticles = [];
      for (let i = 0; i < 16; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#059669', emissiveIntensity: 0.25 }));
        p.position.set(((i % 4) - 1.5) * 0.65, 0.7 - (i % 4) * 0.2, 0.2);
        parent.add(p);
        refs.villusParticles.push(p);
      }
    }

    async function loadAllModels(onProgress) {
      try {
        if (onProgress) onProgress(8, 'İnsan gövde referansı hazırlanıyor...');
        const torso = viewer.createHumanTorsoFrame();
        MODE_GROUPS.main.add(torso);

        buildSculptedDigestiveStructures(MODE_GROUPS.main);

        const items = [
          { id: 'liver', file: 'liver.glb', targetSize: 1.02, pos: new THREE.Vector3(-0.24, 0.36, 0.12), tint: '#8b2626', onP: 22 },
          { id: 'gallbladder', file: 'gallbladder.glb', targetSize: 0.22, pos: new THREE.Vector3(-0.18, 0.21, 0.22), tint: '#15803d', onP: 34 },
          { id: 'stomach', file: 'stomach.glb', targetSize: 0.82, pos: new THREE.Vector3(0.24, 0.26, 0.12), tint: '#d96b6b', onP: 50 },
          { id: 'pancreas', file: 'pancreas.glb', targetSize: 0.56, pos: new THREE.Vector3(0.10, 0.05, 0.02), tint: '#eab308', onP: 65 },
          { id: 'intestines', file: 'intestines.glb', targetSize: 1.38, pos: new THREE.Vector3(0.0, -0.52, 0.08), tint: '#d98a7c', onP: 85 }
        ];

        for (const it of items) {
          const meta = ORGANS_META[it.id] || ORGANS_META.smallIntestine;
          if (onProgress) onProgress(it.onP, meta.title + ' yükleniyor...');
          const mesh = await viewer.loadGLB(GLB_BASE + it.file, { targetSize: it.targetSize, tintColor: it.tint, roughness: 0.38 });
          mesh.position.copy(it.pos);
          MODE_GROUPS.main.add(mesh);
          if (it.id !== 'intestines') {
            viewer.registerOrgan(it.id, mesh, meta);
          }
          if (it.id === 'stomach') refs.stomachGroup = mesh;
          if (it.id === 'intestines') {
            // İnce ve kalın bağırsak birlikte seçilebilir bölge ekleri
            viewer.registerOrgan('smallIntestine', mesh, ORGANS_META.smallIntestine);
            const colonRing = new THREE.Mesh(
              new THREE.TorusGeometry(0.46, 0.045, 10, 28, Math.PI * 1.45),
              new THREE.MeshStandardMaterial({ color: '#c26b63', transparent: true, opacity: 0.01 })
            );
            colonRing.position.set(0, -0.46, 0.14);
            colonRing.rotation.z = -0.25;
            MODE_GROUPS.main.add(colonRing);
            viewer.registerOrgan('colon', colonRing, ORGANS_META.colon);
          }
        }

        // Kalın bağırsak H₂O emilim parçacıkları
        refs.colonWaterDrops = [];
        for (let i = 0; i < 12; i++) {
          const drop = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.4 }));
          drop.visible = false;
          MODE_GROUPS.main.add(drop);
          refs.colonWaterDrops.push(drop);
        }

        // Sindirim kanalı dahili yolu (Ağız -> Yutak -> Y.Borusu -> Mide -> İnce Bağırsak -> Kalın Bağırsak -> Rektum -> Anüs)
        refs.canalCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 1.72, 0.25),   // Ağız (t ~ 0.00)
          new THREE.Vector3(0, 1.50, 0.08),   // Yutak (t ~ 0.14)
          new THREE.Vector3(0.02, 1.02, 0.0), // Yemek Borusu (t ~ 0.28)
          new THREE.Vector3(0.22, 0.28, 0.12),// Mide (t ~ 0.46)
          new THREE.Vector3(0.0, -0.45, 0.14),// İnce Bağırsak (t ~ 0.66)
          new THREE.Vector3(-0.32, -0.58, 0.1),// Kalın Bağırsak (t ~ 0.84)
          new THREE.Vector3(0, -1.08, 0.04),  // Rektum
          new THREE.Vector3(0, -1.26, 0.04)   // Anüs (t ~ 1.00)
        ]);

        refs.foodBolus = buildFood3DMesh(selectedFood);
        refs.foodBolus.visible = false;
        MODE_GROUPS.main.add(refs.foodBolus);

        // Diğer özel deney sahneleri
        buildChewStage(MODE_GROUPS.chew);
        buildPhysChemStage(MODE_GROUPS.physChem);
        buildBileBeakersStage(MODE_GROUPS.bile);
        buildVillusStage(MODE_GROUPS.villus);

        setMode('journey');
        if (onProgress) onProgress(100, '3B Sindirim Laboratuvarı Hazır');

        viewer.startLoop((dt) => {
          timeAcc += dt;

          // Besin yolu enterpolasyonu (ışınlanma yok!)
          if (refs.foodBolus && refs.canalCurve && activeMode === 'journey') {
            foodProgress += (targetFoodProgress - foodProgress) * Math.min(1, dt * 3.5);
            const t = Math.max(0, Math.min(1, foodProgress));
            const pt = refs.canalCurve.getPointAt(t);
            refs.foodBolus.position.copy(pt);
            const scaleByDigestion = Math.max(0.32, 1.0 - t * 0.65);
            refs.foodBolus.scale.setScalar(scaleByDigestion);
            refs.foodBolus.rotation.y += dt * 1.4;

            if (refs.peristalticRing) {
              const inEso = t >= 0.16 && t <= 0.42;
              refs.peristalticRing.visible = inEso;
              if (inEso) refs.peristalticRing.position.copy(pt);
            }
          }

          // Mide çalkalama hareketi
          if (refs.stomachGroup && (activeMode === 'stomach' || (activeMode === 'journey' && foodProgress > 0.35 && foodProgress < 0.6))) {
            const amp = stomachChurn ? 0.055 : 0;
            const s = 1 + Math.sin(timeAcc * 4.2) * amp;
            refs.stomachGroup.scale.set(refs.stomachGroup.scale.x, refs.stomachGroup.scale.y, refs.stomachGroup.scale.z);
            refs.stomachGroup.rotation.z = Math.sin(timeAcc * 2.8) * amp * 1.3;
            refs.stomachGroup.position.y = 0.26 + Math.sin(timeAcc * 4.2) * amp * 0.15 * s;
          }

          // Çiğneme modu
          if (activeMode === 'chew' && refs.jawLower) {
            const bite = Math.abs(Math.sin(timeAcc * (2.5 + chewCount * 0.25)));
            refs.jawLower.position.y = -0.35 - bite * 0.22;
            refs.chewPieces.forEach((pc, idx) => {
              const visibleCount = Math.min(24, Math.max(2, Math.round(chewCount * 0.8)));
              pc.visible = idx < visibleCount;
              const pScale = Math.max(0.28, 1.05 - chewCount * 0.025);
              pc.scale.setScalar(pScale);
              pc.rotation.x += dt * 1.2;
            });
          }

          // Villus emilim parçacıkları
          if (activeMode === 'villus' && refs.villusParticles.length) {
            const col = villusNutrient === 'fat' ? '#84cc16' : (villusNutrient === 'amino' ? '#0ea5e9' : '#f59e0b');
            refs.villusParticles.forEach((p, idx) => {
              p.material.color.set(col);
              if (villusPlaying) {
                p.position.y -= dt * (0.45 + (idx % 3) * 0.12);
                if (p.position.y < -0.82) p.position.y = 0.72;
              }
            });
          }

          // Kalın bağırsak su emilimi
          if (activeMode === 'colon') {
            refs.colonWaterDrops.forEach((d, idx) => {
              d.visible = colonPlaying;
              if (colonPlaying) {
                const ang = idx * 0.52 + timeAcc * 0.9;
                const r = 0.45 + ((timeAcc * 0.4 + idx * 0.12) % 0.35);
                d.position.set(Math.cos(ang) * r, -0.5 + Math.sin(ang * 0.5) * 0.25, 0.25);
              }
            });
          } else {
            refs.colonWaterDrops.forEach((d) => { d.visible = false; });
          }
        });
      } catch (err) {
        viewer.showErrorOverlay('3B model dosyaları yüklenirken hata oluştu: ' + (err && err.message || err), () => loadAllModels(onProgress));
      }
    }

    function setMode(tabId) {
      activeMode = tabId;
      MODE_GROUPS.main.visible = ['journey', 'stomach', 'colon', 'explore', 'notebook', 'missions'].includes(tabId);
      MODE_GROUPS.chew.visible = tabId === 'chew';
      MODE_GROUPS.physChem.visible = tabId === 'physChem';
      MODE_GROUPS.bile.visible = tabId === 'bile';
      MODE_GROUPS.villus.visible = tabId === 'villus';

      if (refs.foodBolus) refs.foodBolus.visible = tabId === 'journey' && targetFoodProgress >= 0;

      if (tabId === 'stomach') viewer.focusOnOrgan('stomach');
      else if (tabId === 'colon') viewer.focusOnOrgan('colon');
      else if (tabId === 'chew') { viewer.setCameraPreset('front'); viewer.getControls()?.target.set(0, 0, 0); }
      else viewer.setCameraPreset('front');
    }

    function setJourneyStageIndex(idx, totalSteps) {
      if (idx < 0) {
        targetFoodProgress = 0;
        foodProgress = 0;
        if (refs.foodBolus) refs.foodBolus.visible = false;
        return;
      }
      if (refs.foodBolus) refs.foodBolus.visible = activeMode === 'journey';
      targetFoodProgress = Math.min(1, Math.max(0, idx / Math.max(1, totalSteps - 1)));
    }

    function setFoodModel(foodId) {
      selectedFood = foodId;
      if (refs.foodBolus) {
        const pos = refs.foodBolus.position.clone();
        const vis = refs.foodBolus.visible;
        MODE_GROUPS.main.remove(refs.foodBolus);
        refs.foodBolus = buildFood3DMesh(foodId);
        refs.foodBolus.position.copy(pos);
        refs.foodBolus.visible = vis;
        MODE_GROUPS.main.add(refs.foodBolus);
      }
    }

    return {
      viewer,
      loadAllModels,
      setMode,
      setJourneyStageIndex,
      setFoodModel,
      setChewCount: (n) => { chewCount = Number(n) || 10; },
      setPhysChemState: (enzymeOn, after) => { pcEnzymeOn = enzymeOn; pcAfter = after; rebuildPhysChemMeshes(); },
      setStomachChurn: (v) => { stomachChurn = Boolean(v); },
      setBileState: (b) => { bileOn = Boolean(b); refreshBileDroplets(); },
      setVillusState: (nutrient, playing) => { villusNutrient = nutrient; villusPlaying = playing; },
      setColonPlaying: (playing) => { colonPlaying = playing; }
    };
  }

  root.Digestive3D = { createDigestiveScene };
}(typeof self !== 'undefined' ? self : this));
