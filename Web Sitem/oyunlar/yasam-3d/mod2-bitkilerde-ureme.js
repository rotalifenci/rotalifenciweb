/**
 * MODÜL 2: BİTKİLERDE ÜREME, BÜYÜME VE GELİŞME (FB.6.3.2)
 * 2.1 Çiçekli Bitki (Kök, Gövde, Yaprak, Çiçek, Meyve, Tohum)
 * 2.2 Parçalarına Ayrılabilen 3B Çiçek (10 yapı, 7 görüntüleme modu)
 * 2.3 Tozlaşma Simülasyonu (Arı, Rüzgâr, Kendi/Aynı Bitki - Tozlaşma ≠ Döllenme)
 * 2.4 Döllenme, Tohum ve Meyve Oluşumu
 * 2.5 Bitkinin Yaşam Döngüsü (9 aşama)
 * 2.6 Sanal Sera (3 bitki karşılaştırmalı: Su, Işık, Sıcaklık, Mineral, CO2, Toprak)
 */
(function (root) {
  'use strict';

  const C = () => root.YasamViewerCore;

  const SUBMODELS = [
    { id: 'plant', group: 'Yapı', label: 'Çiçekli Bitki', stages: ['Kök–Gövde–Yaprak–Çiçek–Meyve–Tohum İnceleme'] },
    { id: 'flower', group: 'Yapı', label: '3B Çiçek (10 Parça)', stages: ['Bütün', 'Parçalarına Ayrılmış', 'Boyuna Kesit', 'Erkek Organ', 'Dişi Organ'] },
    { id: 'pollination_bee', group: 'Tozlaşma', label: 'Arıyla Tozlaşma', stages: ['1. Arı Çiçeğe Konar', '2. Polen Yapışır', '3. Diğer Çiçeğe Uçar', '4. Tepeciğe Taşınır'] },
    { id: 'pollination_wind', group: 'Tozlaşma', label: 'Rüzgârla Tozlaşma', stages: ['1. Polenler Salınır', '2. Rüzgârla Taşınır', '3. Tepeciğe Ulaşır'] },
    { id: 'pollination_self', group: 'Tozlaşma', label: 'Aynı Çiçek/Bitki', stages: ['1. Başçıktan Polen', '2. Aynı Çiçeğin Tepeciği', '3. Tozlaşma Tamam'] },
    { id: 'fertilization', group: 'Süreç', label: 'Döllenme & Meyve', stages: ['1. Polen Tepecikte', '2. Polen Tüpü Uzar', '3. Yumurtalığa İlerler', '4. Döllenme', '5. Tohum Taslağı→Tohum', '6. Yumurtalık→Meyve'] },
    { id: 'lifecycle', group: 'Döngü', label: 'Yaşam Döngüsü', stages: ['1. Tohum', '2. Çimlenme', '3. Fide', '4. Genç Bitki', '5. Olgun Bitki', '6. Çiçeklenme', '7. Tozlaşma', '8. Döllenme', '9. Meyve ve Tohum'] },
    { id: 'greenhouse', group: 'Deney', label: 'Sanal Sera (3 Bitki)', stages: ['Karşılaştırmalı Yetiştirme Ortamı'] }
  ];

  const FLOWER_MODES = [
    { id: 'whole', label: 'Bütün Çiçek' },
    { id: 'exploded', label: 'Parçalarına Ayrılmış' },
    { id: 'cutaway', label: 'Boyuna Kesit' },
    { id: 'stamen', label: 'Erkek Organ İnceleme' },
    { id: 'pistil', label: 'Dişi Organ İnceleme' },
    { id: 'labeled', label: 'Etiketli Görünüm' },
    { id: 'unlabeled', label: 'Etiketsiz Görünüm' }
  ];

  const state = {
    windSpeed: 1.0,
    windDir: 1,
    beeSent: false,
    flowerMode: 'whole',
    greenhouseDay: 14,
    plants: [
      { id: 0, name: 'Bitki A (Kontrol)', water: 'yeterli', light: 'yeterli', temp: 'uygun', mineral: 'yeterli', co2: 'normal', soil: 'verimli' },
      { id: 1, name: 'Bitki B (Kısıtlı Su)', water: 'az', light: 'yeterli', temp: 'uygun', mineral: 'yeterli', co2: 'normal', soil: 'verimli' },
      { id: 2, name: 'Bitki C (Az Işık)', water: 'yeterli', light: 'az', temp: 'uygun', mineral: 'yeterli', co2: 'normal', soil: 'verimli' }
    ]
  };

  function computePlantHealth(cfg, day) {
    const t = Math.max(0, Math.min(1, day / 21));
    let w = cfg.water === 'yeterli' ? 1 : (cfg.water === 'az' ? 0.35 : 0.55);
    let l = cfg.light === 'yeterli' ? 1 : (cfg.light === 'az' ? 0.42 : 0.72);
    let tp = cfg.temp === 'uygun' ? 1 : (cfg.temp === 'dusuk' ? 0.4 : 0.48);
    let mn = cfg.mineral === 'yeterli' ? 1 : 0.55;
    let c2 = cfg.co2 === 'normal' ? 0.92 : (cfg.co2 === 'yuksek' ? 1.08 : 0.5);
    let sl = cfg.soil === 'verimli' ? 1 : 0.6;
    const score = Math.min(1, Math.max(0.12, w * l * tp * mn * c2 * sl));
    const heightCm = +(2 + t * 28 * score * (cfg.light === 'az' ? 1.15 : 1)).toFixed(1);
    const leaves = Math.max(2, Math.round(2 + t * 10 * score));
    const hasFlower = score > 0.62 && day >= 12;
    const hasFruit = score > 0.72 && day >= 18;
    const color = cfg.light === 'az' ? 0xa3e635 : (cfg.mineral === 'eksik' ? 0xfacc15 : (cfg.water === 'az' ? 0x84cc16 : 0x16a34a));
    const droop = cfg.water === 'az' ? 0.55 : (cfg.water === 'asiri' ? 0.35 : 0.05);
    return { score, heightCm, leaves, hasFlower, hasFruit, color, droop };
  }

  function buildPlantModel(viewer) {
    const soil = C().createSoilBlock(4.4, 1.5, 2.8);
    viewer.addToScene(soil);
    viewer.registerShell(soil, 0.85, true);

    const rootGrp = new THREE.Group();
    const rMat = C().mat(0xd6d3d1);
    for (let i = -3; i <= 3; i++) {
      const pts = [new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(i * 0.22, -0.55, (i % 2) * 0.16), new THREE.Vector3(i * 0.42, -1.15, -(i % 2) * 0.18)];
      rootGrp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, i === 0 ? 0.055 : 0.025, 8, false), rMat));
    }
    viewer.addToScene(rootGrp);
    viewer.registerPart('root', rootGrp, { label: 'Kök', desc: 'Bitkiyi toprağa bağlar; topraktan su ve mineralleri emer.', pinOffset: new THREE.Vector3(0, -0.6, 0) });

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.7, 14), C().mat(0x15803d, { bump: true }));
    stem.position.set(0, 1.35, 0);
    viewer.addToScene(stem);
    viewer.registerPart('stem', stem, { label: 'Gövde', desc: 'Bitkinin dik durmasını sağlar; kök ve yapraklar arasında su, mineral ve besin taşır.', pinOffset: new THREE.Vector3(0.15, 0.1, 0) });

    const leaves = new THREE.Group();
    const lm = C().mat(0x16a34a, { map: C().getLeafTexture(), doubleSide: true });
    [[-0.58, 1.15, 0.4], [0.58, 1.5, -0.4], [-0.52, 1.9, 0.35], [0.5, 2.15, -0.35]].forEach(([x, y, rz]) => {
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), lm);
      lf.scale.set(1.25, 0.12, 0.65); lf.position.set(x, y, 0); lf.rotation.z = rz;
      leaves.add(lf);
    });
    viewer.addToScene(leaves);
    viewer.registerPart('leaf', leaves, { label: 'Yaprak', desc: 'Fotosentezle besin üretir, solunum ve terleme yapar.', pinOffset: new THREE.Vector3(-0.65, 1.9, 0) });

    const flower = buildDetailedFlowerMesh(viewer, false, 0.42);
    flower.position.set(0, 2.72, 0);
    viewer.addToScene(flower);
    viewer.registerPart('flower', flower, { label: 'Çiçek', desc: 'Çiçekli bitkilerin üreme organıdır; tozlaşma ve döllenme burada gerçekleşir.', pinOffset: new THREE.Vector3(0, 0.65, 0) });

    const fruitGrp = new THREE.Group();
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), C().mat(0xef4444, { roughness: 0.38 }));
    fruitGrp.add(fruit);
    fruitGrp.position.set(0.62, 1.95, 0.35);
    viewer.addToScene(fruitGrp);
    viewer.registerPart('fruit', fruitGrp, { label: 'Meyve', desc: 'Döllenmeden sonra yumurtalığın gelişmesiyle oluşur; tohumu korur ve yayılmasını sağlar.', pinOffset: new THREE.Vector3(0, 0.45, 0) });

    const seedGrp = new THREE.Group();
    const seed = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), C().mat(0x92400e));
    seed.scale.set(1.2, 0.8, 0.7);
    seedGrp.add(seed);
    seedGrp.position.set(0.62, 1.95, 0.72);
    viewer.addToScene(seedGrp);
    viewer.registerPart('seed', seedGrp, { label: 'Tohum', desc: 'Tohum taslağının gelişmesiyle oluşur; içinde embriyo ve çimlenme için besin deposu vardır.', pinOffset: new THREE.Vector3(0, 0.25, 0) });

    viewer.setCameraView([0, 2.0, 6.8], [0, 1.0, 0]);
    viewer.setDuration(10);
    viewer.setUpdateHandler(() => {});
  }

  function buildDetailedFlowerMesh(viewer, registerParts = true, scale = 1.0) {
    const rootG = new THREE.Group();
    rootG.scale.setScalar(scale);

    const pedicel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.35, 16), C().mat(0x166534));
    pedicel.position.y = -0.95;
    rootG.add(pedicel);

    const receptacle = new THREE.Mesh(new THREE.SphereGeometry(0.45, 22, 16), C().mat(0x15803d));
    receptacle.scale.set(1.3, 0.55, 1.3);
    receptacle.position.y = -0.25;
    rootG.add(receptacle);

    // Çanak yapraklar
    const sepals = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 8), C().mat(0x16a34a, { doubleSide: true }));
      s.scale.set(1, 1, 0.25);
      s.position.set(Math.cos(a) * 0.72, -0.22, Math.sin(a) * 0.72);
      s.rotation.z = Math.cos(a) * 1.15;
      s.rotation.x = -Math.sin(a) * 1.15;
      sepals.add(s);
    }
    rootG.add(sepals);

    // Taç yapraklar
    const petals = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pt = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 12), C().mat(0xf43f5e, { roughness: 0.42, doubleSide: true }));
      pt.scale.set(1.35, 0.12, 0.68);
      pt.position.set(Math.cos(a) * 1.12, 0.35, Math.sin(a) * 1.12);
      pt.rotation.y = -a;
      pt.rotation.z = 0.55;
      petals.add(pt);
    }
    rootG.add(petals);

    // Dişi organ (Yumurtalık + Dişicik borusu + Tepecik)
    const ovary = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 20), C().mat(0x22c55e, { transparent: true, opacity: 0.85 }));
    ovary.scale.set(1.0, 1.25, 1.0); ovary.position.y = 0.35;
    const ovules = new THREE.Group();
    [[-0.14, 0.22, 0.05], [0.14, 0.22, -0.05], [0, 0.44, 0.08]].forEach(([x, y, z]) => {
      const ov = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), C().mat(0xfef08a));
      ov.position.set(x, y, z); ovules.add(ov);
    });
    const style = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.05, 16), C().mat(0x4ade80));
    style.position.y = 1.22;
    const stigma = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), C().mat(0xfacc15, { bump: true }));
    stigma.scale.set(1.35, 0.72, 1.35); stigma.position.y = 1.78;
    rootG.add(ovary, ovules, style, stigma);

    // Erkek organlar (Sapçık + Başçık)
    const filaments = new THREE.Group();
    const anthers = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      const fx = Math.cos(a) * 0.62, fz = Math.sin(a) * 0.62;
      const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.15, 8), C().mat(0xfde68a));
      fil.position.set(fx, 0.78, fz); fil.rotation.z = -Math.cos(a) * 0.22; fil.rotation.x = Math.sin(a) * 0.22;
      filaments.add(fil);
      const ant = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), C().mat(0xd97706, { bump: true }));
      ant.scale.set(1.35, 0.75, 0.85);
      ant.position.set(Math.cos(a) * 0.75, 1.35, Math.sin(a) * 0.75);
      anthers.add(ant);
    }
    rootG.add(filaments, anthers);

    if (registerParts && viewer) {
      viewer.registerPart('pedicel', pedicel, { label: 'Çiçek Sapı', desc: 'Çiçeği bitki gövdesine bağlar.', pinOffset: new THREE.Vector3(0.2, -0.3, 0) }, new THREE.Vector3(0, -1.0, 0));
      viewer.registerPart('receptacle', receptacle, { label: 'Çiçek Tablası', desc: 'Çiçeğin diğer bölümlerini üzerinde taşır.', pinOffset: new THREE.Vector3(0.55, 0, 0) }, new THREE.Vector3(0, -0.5, 0));
      viewer.registerPart('sepals', sepals, { label: 'Çanak Yaprak', desc: 'Yeşil renkli yapraklardır; tomurcuk hâlindeki çiçeği korur ve fotosentez yapar.', pinOffset: new THREE.Vector3(-0.9, -0.1, 0) }, new THREE.Vector3(0, -0.75, 0.4));
      viewer.registerPart('petals', petals, { label: 'Taç Yaprak', desc: 'Renkli ve kokulu yapısıyla böcekleri çekerek tozlaşmaya yardımcı olur.', pinOffset: new THREE.Vector3(1.15, 0.5, 0) }, new THREE.Vector3(0, 0.35, 1.1));
      viewer.registerPart('filaments', filaments, { label: 'Sapçık (Erkek Organ)', desc: 'Başçığı taşır ve çiçeğin merkezine göre uygun konumda tutar.', pinOffset: new THREE.Vector3(-0.75, 0.8, 0) }, new THREE.Vector3(-1.05, 0.3, 0));
      viewer.registerPart('anthers', anthers, { label: 'Başçık (Erkek Organ)', desc: 'İçinde çiçek tozları (polenler) üretilir.', pinOffset: new THREE.Vector3(0.8, 1.45, 0) }, new THREE.Vector3(1.15, 0.75, 0));
      viewer.registerPart('ovary', ovary, { label: 'Yumurtalık (Dişi Organ)', desc: 'Tohum taslağını taşır; döllenmeden sonra çoğunlukla meyveye dönüşür.', pinOffset: new THREE.Vector3(-0.6, 0.35, 0) }, new THREE.Vector3(0, 0, -0.4));
      viewer.registerPart('ovules', ovules, { label: 'Tohum Taslağı', desc: 'İçinde yumurta hücresi bulunur; döllenmeden sonra tohuma dönüşür.', pinOffset: new THREE.Vector3(0.3, 0.35, 0) }, new THREE.Vector3(0, 0.1, -0.8));
      viewer.registerPart('style', style, { label: 'Dişicik Borusu', desc: 'Polen tüpünün uzayarak polen içindeki erkek üreme hücresini yumurtalığa ulaştırmasını sağlayan kanal yapısıdır. (Polen tanesi tepecikte kalır.)', pinOffset: new THREE.Vector3(-0.2, 1.25, 0) }, new THREE.Vector3(0, 0.65, -0.25));
      viewer.registerPart('stigma', stigma, { label: 'Tepecik (Dişi Organ)', desc: 'Yapışkan yüzeyiyle polenleri yakalar.', pinOffset: new THREE.Vector3(0, 2.05, 0) }, new THREE.Vector3(0, 1.25, 0));
    }
    return rootG;
  }

  function buildPollinationScene(viewer, kind) {
    const f1 = buildDetailedFlowerMesh(viewer, false, 0.68); f1.position.set(-1.6, -0.35, 0);
    const f2 = buildDetailedFlowerMesh(viewer, false, 0.68); f2.position.set(kind === 'self' ? 0 : 1.6, -0.35, 0);
    if (kind === 'self') { f1.visible = false; }
    viewer.addToScene(f1, f2);

    const pollens = [];
    const pMat = C().mat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.45 });
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), pMat);
      viewer.addToScene(sp);
      pollens.push(sp);
    }

    const bee = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), C().mat(0xfacc15));
    bBody.scale.set(1.4, 0.9, 0.9);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12), C().mat(0x0f172a));
    stripe.rotation.z = Math.PI / 2;
    const w1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 6), C().mat(0xe0f2fe, { transparent: true, opacity: 0.72 }));
    w1.scale.set(1.1, 0.08, 1.6); w1.position.set(0, 0.18, 0.14);
    const w2 = w1.clone(); w2.position.z = -0.14;
    bee.add(bBody, stripe, w1, w2);
    bee.visible = kind === 'bee';
    viewer.addToScene(bee);

    viewer.registerPart('sourceAnther', f2, { label: 'Polen → Tepeciğe Taşınma', desc: 'Tozlaşma yalnızca polenlerin başçıktan tepeciğe taşınmasıdır. Döllenme ile aynı olay DEĞİLDİR!', pinOffset: new THREE.Vector3(0, 1.65, 0) });

    viewer.setCameraView([0, 2.1, 6.2], [0, 0.35, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      if (kind === 'bee') {
        const t = state.beeSent ? ((p + 0.15) % 1) : p;
        const bx = -1.6 + Math.sin(t * Math.PI) * 3.2;
        const by = 0.7 + Math.sin(t * Math.PI * 2) * 0.45;
        bee.position.set(bx, by, Math.cos(t * Math.PI) * 0.25);
        bee.rotation.y = t < 0.5 ? 0 : Math.PI;
        w1.rotation.x = Math.sin(t * 90) * 0.45;
        w2.rotation.x = -Math.sin(t * 90) * 0.45;
        pollens.forEach((sp, i) => {
          sp.visible = i < 6;
          sp.position.set(bx + (i - 2.5) * 0.05, by - 0.12, (i % 2) * 0.06);
        });
      } else if (kind === 'wind') {
        const wv = state.windSpeed * state.windDir;
        pollens.forEach((sp, i) => {
          sp.visible = true;
          const u = (p * Math.abs(wv) + i / 16) % 1;
          sp.position.set((-1.5 + u * 3.1) * (wv >= 0 ? 1 : -1), 0.72 + Math.sin(u * Math.PI + i) * 0.45, Math.cos(i * 1.4) * 0.3);
        });
      } else {
        pollens.forEach((sp, i) => {
          sp.visible = i < 6;
          const u = (p + i * 0.08) % 1;
          sp.position.set(0.45 * (1 - u), 0.55 + Math.sin(u * Math.PI) * 0.55 + u * 0.3, 0);
        });
      }
    });
  }

  function buildFertilizationScene(viewer) {
    const ovary = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 20), C().mat(0x22c55e, { transparent: true, opacity: 0.45, doubleSide: true }));
    ovary.scale.set(1.05, 1.2, 0.7); ovary.position.y = -0.35;
    const style = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.55, 16), C().mat(0x4ade80, { transparent: true, opacity: 0.45, doubleSide: true }));
    style.position.y = 1.1;
    const stigma = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), C().mat(0xfacc15));
    stigma.scale.set(1.3, 0.6, 0.9); stigma.position.y = 1.9;
    const ovule = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), C().mat(0xfef08a));
    ovule.position.set(0, -0.42, 0);
    const pollen = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), C().mat(0xf59e0b));
    pollen.position.set(0, 2.22, 0);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.5, 10), C().mat(0xf97316));
    tube.position.set(0, 0.9, 0);
    viewer.addToScene(ovary, style, stigma, ovule, pollen, tube);
    viewer.registerPart('ferStigma', stigma, { label: 'Tepecik ve Polen', desc: 'Polen tepeciğe ulaştıktan sonra polen tüpünü oluşturur.', pinOffset: new THREE.Vector3(0, 0.55, 0) });
    viewer.registerPart('ferOvule', ovule, { label: 'Tohum Taslağı → Tohum', desc: 'Döllenme sonrası tohum taslağı tohuma, yumurtalık ise çoğunlukla meyveye dönüşür.', pinOffset: new THREE.Vector3(0.55, 0, 0) });
    viewer.setCameraView([0, 0.9, 5.8], [0, 0.4, 0]);
    viewer.setDuration(11);
    viewer.setUpdateHandler((p) => {
      if (p < 0.45) {
        const t = p / 0.45;
        tube.visible = true;
        tube.scale.set(1, Math.max(0.05, t), 1);
        tube.position.y = 2.0 - t * 1.25;
        ovule.material.color.setHex(0xfef08a);
        ovary.scale.set(1.05, 1.2, 0.7);
        ovary.material.color.setHex(0x22c55e);
      } else {
        const t = (p - 0.45) / 0.55;
        tube.scale.set(1, 1, 1); tube.position.y = 0.75;
        ovule.material.color.setHex(t > 0.25 ? 0x92400e : 0xfacc15);
        ovule.scale.setScalar(1 + t * 0.45);
        ovary.material.color.setHex(t > 0.45 ? 0xef4444 : 0x22c55e);
        ovary.scale.set(1.05 + t * 0.55, 1.2 + t * 0.35, 0.7 + t * 0.5);
      }
    });
  }

  function buildLifecycleScene(viewer) {
    const soil = C().createSoilBlock(4.2, 1.2, 2.6);
    viewer.addToScene(soil);
    viewer.registerShell(soil, 0.85, true);

    const seed = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), C().mat(0x92400e));
    seed.position.set(0, -0.35, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.5, 12), C().mat(0x15803d));
    stem.position.set(0, 0.8, 0);
    const crown = new THREE.Group();
    const lm = C().mat(0x16a34a, { doubleSide: true });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lm);
      lf.scale.set(1.2, 0.14, 0.65); lf.position.set(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35);
      crown.add(lf);
    }
    const fl = buildDetailedFlowerMesh(viewer, false, 0.38); fl.position.set(0, 2.25, 0);
    const fr = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), C().mat(0xef4444)); fr.position.set(0, 2.25, 0);
    viewer.addToScene(seed, stem, crown, fl, fr);
    viewer.registerPart('lcPlant', stem, { label: 'Bitkinin Yaşam Döngüsü', desc: 'Tohum → Çimlenme → Fide → Genç bitki → Olgun bitki → Çiçeklenme → Tozlaşma → Döllenme → Meyve ve tohum.', pinOffset: new THREE.Vector3(0, 1.5, 0) });

    viewer.setCameraView([0, 2.0, 6.2], [0, 0.65, 0]);
    viewer.setDuration(14);
    viewer.setUpdateHandler((p) => {
      seed.visible = p < 0.3;
      const gt = Math.max(0.01, Math.min(1, (p - 0.1) / 0.5));
      stem.visible = p >= 0.1; stem.scale.set(1, gt, 1); stem.position.y = gt * 1.1;
      crown.visible = p >= 0.22; crown.position.y = gt * 1.95; crown.scale.setScalar(0.35 + gt * 0.8);
      fl.visible = p >= 0.55 && p < 0.84;
      fr.visible = p >= 0.84; fr.scale.setScalar(0.5 + ((p - 0.84) / 0.16) * 0.8);
    });
  }

  function buildGreenhouseScene(viewer) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.25, 2.4), C().mat(0xe2e8f0, { roughness: 0.7 }));
    bench.position.y = -0.12;
    viewer.addToScene(bench);

    state.plants.forEach((cfg, idx) => {
      const h = computePlantHealth(cfg, state.greenhouseDay);
      const x = (idx - 1) * 2.1;
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.44, 0.82, 18), C().mat(0xb45309, { roughness: 0.8 }));
      pot.position.set(x, 0.41, 0);
      const dirt = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.08, 16), C().mat(cfg.soil === 'verimli' ? 0x451a03 : 0xa8a29e));
      dirt.position.set(x, 0.82, 0);
      const pGrp = new THREE.Group();
      const stemH = Math.max(0.25, h.heightCm * 0.075);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, stemH, 10), C().mat(0x15803d));
      stem.position.y = stemH / 2;
      pGrp.add(stem);
      const lm = C().mat(h.color, { doubleSide: true });
      for (let i = 0; i < h.leaves; i++) {
        const a = (i / Math.max(h.leaves, 1)) * Math.PI * 2;
        const lf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lm);
        lf.scale.set(1.3, 0.15, 0.65);
        const ly = 0.25 + (i / h.leaves) * stemH * 0.85;
        lf.position.set(Math.cos(a) * 0.24, ly, Math.sin(a) * 0.24);
        lf.rotation.y = -a;
        lf.rotation.z = -h.droop;
        pGrp.add(lf);
      }
      if (h.hasFlower) {
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), C().mat(0xf43f5e));
        fl.position.set(0, stemH + 0.08, 0); pGrp.add(fl);
      }
      if (h.hasFruit) {
        const fr = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), C().mat(0xdc2626));
        fr.position.set(0.2, stemH * 0.72, 0.18); pGrp.add(fr);
      }
      pGrp.position.set(x, 0.82, 0);
      viewer.addToScene(pot, dirt, pGrp);
      const trVal = (v) => ({ az: 'Az', yeterli: 'Yeterli', asiri: 'Aşırı', dusuk: 'Düşük', uygun: 'Uygun', yuksek: 'Yüksek', eksik: 'Eksik', normal: 'Normal', fakir: 'Fakir', verimli: 'Verimli' }[v] || v);
      viewer.registerPart('gh' + idx, pGrp, { label: `${cfg.name} (${h.heightCm} cm)`, desc: `Su: ${trVal(cfg.water)}, Işık: ${trVal(cfg.light)}, Sıcaklık: ${trVal(cfg.temp)}, Mineral: ${trVal(cfg.mineral)}, CO₂ (ek): ${trVal(cfg.co2)}, Toprak: ${trVal(cfg.soil)}`, pinOffset: new THREE.Vector3(0, stemH + 0.35, 0) });
    });
    viewer.setCameraView([0, 2.3, 6.8], [0, 1.0, 0]);
    viewer.setUpdateHandler(() => {});
  }

  root.YasamViewerCore.registerModule('mod2', {
    id: 'mod2',
    num: 2,
    code: 'FB.6.3.2',
    title: 'Bitkilerde Üreme, Büyüme ve Gelişme',
    shortTitle: 'Bitkilerde Üreme',
    icon: 'fa-solid fa-seedling',
    color: 'linear-gradient(135deg,#059669,#0284c7)',
    desc: 'Çiçekli bitki, 10 parçalı ayrılabilir 3B çiçek, tozlaşma (arı/rüzgâr), döllenme, yaşam döngüsü ve sanal sera.',
    submodels: SUBMODELS,
    flowerModes: FLOWER_MODES,
    state,
    computePlantHealth,
    defaultSubmodel: 'flower',
    loadModel(viewer, subId) {
      viewer.clearScene();
      switch (subId) {
        case 'plant': buildPlantModel(viewer); break;
        case 'flower':
          viewer.addToScene(buildDetailedFlowerMesh(viewer, true, 1.05));
          viewer.setCameraView([0, 2.2, 6.2], [0, 0.4, 0]);
          this.applyFlowerMode(viewer, state.flowerMode);
          break;
        case 'pollination_bee': buildPollinationScene(viewer, 'bee'); break;
        case 'pollination_wind': buildPollinationScene(viewer, 'wind'); break;
        case 'pollination_self': buildPollinationScene(viewer, 'self'); break;
        case 'fertilization': buildFertilizationScene(viewer); break;
        case 'lifecycle': buildLifecycleScene(viewer); break;
        case 'greenhouse': buildGreenhouseScene(viewer); break;
        default: buildPlantModel(viewer);
      }
    },
    applyFlowerMode(viewer, mode) {
      state.flowerMode = mode;
      if (mode === 'whole') { viewer.setExplode(0); viewer.setClipping(false, 5); viewer.selectPart(null, false); }
      else if (mode === 'exploded') { viewer.setExplode(1); viewer.setClipping(false, 5); }
      else if (mode === 'cutaway') { viewer.setExplode(0); viewer.setClipping(true, 0.05); }
      else if (mode === 'stamen') { viewer.setExplode(0.65); viewer.setClipping(false, 5); viewer.selectPart('anthers', true); }
      else if (mode === 'pistil') { viewer.setExplode(0.45); viewer.setClipping(true, 0.25); viewer.selectPart('ovary', true); }
      else if (mode === 'labeled') { viewer.setLabelsVisible(true); }
      else if (mode === 'unlabeled') { viewer.setLabelsVisible(false); }
    },
    getLearnHtml() {
      return `
        <div class="yl-box">
          <h4 class="yl-box-title"><i class="fa-solid fa-seedling"></i> Çiçekli Bitkilerde Üreme (FB.6.3.2)</h4>
          <ul style="font-size:.74rem;line-height:1.48;margin:0;padding-left:16px;">
            <li><b>Erkek organ:</b> Başçık (polen üretir) ve sapçık.</li>
            <li><b>Dişi organ:</b> Tepecik (polen yakalar), dişicik borusu ve yumurtalık (tohum taslağını taşır).</li>
            <li><b>Tozlaşma:</b> Polenlerin başçıktan tepeciğe taşınmasıdır (böcek, rüzgâr, su vb.).</li>
            <li><b>Döllenme sonrası:</b> Tohum taslağı → <b>Tohum</b>, yumurtalık → çoğunlukla <b>Meyve</b>.</li>
          </ul>
        </div>
        <div class="yl-alert yl-alert-info"><b>Önemli Ayrım:</b> Tozlaşma ile döllenme aynı olay değildir! Tozlaşma taşıma, döllenme ise polen içindeki üreme hücresi ile yumurtanın birleşmesidir.</div>
      `;
    }
  });
})(window);
