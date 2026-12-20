/**
 * MODÜL 1: EŞEYLİ VE EŞEYSİZ ÜREME (FB.6.3.1)
 * 6. Sınıf Fen Bilimleri • 3. Ünite • Türkiye Yüzyılı Maarif Modeli
 * 1.1 Eşeyli Üreme • 1.2 Bölünerek (Amip, Öglena, Paramesyum, Bakteri - çekirdeksiz!)
 * 1.3 Tomurcuklanarak (Hidra, Bira Mayası) • 1.4 Rejenerasyon (Planarya, Denizyıldızı + Kertenkele karşılaştırması)
 * 1.5 Vejetatif (Çilek, Patates, Soğan, Gül, Afrika Menekşesi, Zencefil) • 1.6 Venn Şeması
 */
(function (root) {
  'use strict';

  const C = () => root.YasamViewerCore;

  const SUBMODELS = [
    { id: 'sexual', group: 'Eşeyli', label: 'Eşeyli Üreme', stages: ['1. Sperm ve Yumurta', '2. Üreme Hücreleri Yaklaşır', '3. Döllenme', '4. Zigot Oluşumu', '5. Hücre Bölünmeleri (2→16)'] },
    { id: 'amoeba', group: 'Bölünme', label: 'Amip', stages: ['1. Başlangıç Amibi', '2. Kalıtsal Madde Kopyalanır', '3. Sitoplazma Boğumlanır', '4. İki Yeni Amip'] },
    { id: 'euglena', group: 'Bölünme', label: 'Öglena', stages: ['1. Başlangıç Öglenası', '2. Kalıtsal Madde Kopyalanır', '3. Boyuna Bölünme', '4. İki Yeni Öglena'] },
    { id: 'paramecium', group: 'Bölünme', label: 'Paramesyum', stages: ['1. Başlangıç Paramesyumu', '2. Kalıtsal Madde Kopyalanır', '3. Enine Bölünme', '4. İki Yeni Paramesyum'] },
    { id: 'bacteria', group: 'Bölünme', label: 'Bakteri (Çekirdeksiz)', stages: ['1. Başlangıç Bakterisi', '2. Kalıtsal Madde (DNA) Kopyalanır', '3. Hücre Uzayıp Bölünür', '4. İki Yeni Bakteri'] },
    { id: 'hydra', group: 'Tomurcuklanma', label: 'Hidra', stages: ['1. Ata Hidra', '2. Tomurcuk Çıkıntısı', '3. Tomurcuğun Büyümesi', '4. Yeni Birey Ayrılır'] },
    { id: 'yeast', group: 'Tomurcuklanma', label: 'Bira Mayası', stages: ['1. Ata Maya Hücresi', '2. Küçük Tomurcuk Oluşur', '3. Tomurcuk Büyür', '4. Yeni Maya Bireyi'] },
    { id: 'planaria', group: 'Rejenerasyon', label: 'Planarya', stages: ['1. Bütün Planarya', '2. İkiye Bölünmüş Parçalar', '3. Eksik Kısımlar Tamamlanır', '4. İki Yeni Planarya'] },
    { id: 'starfish', group: 'Rejenerasyon', label: 'Denizyıldızı', stages: ['1. Bütün Denizyıldızı', '2. Diskli ve Disksiz Kol', '3. Merkez Diskli Parça Gelişir', '4. Yeni Birey + İyileşme'] },
    { id: 'lizard', group: 'Karşılaştırma', label: 'Kertenkele (Onarım)', stages: ['1. Sağlam Kertenkele', '2. Kuyruk Kopması', '3. Kuyruk Yenilenir', '4. Üreme DEĞİL! (Tek Birey)'] },
    { id: 'strawberry', group: 'Vejetatif', label: 'Çilek (Sürünücü)', stages: ['1. Ana Çilek Bitkisi', '2. Sürünücü Gövde Uzar', '3. Toprağa Kök Salma', '4. Yavru Çilek Bitkisi'] },
    { id: 'potato', group: 'Vejetatif', label: 'Patates (Yumru)', stages: ['1. Yumru Gövde ve Gözler', '2. Gözlerden Sürgün Çıkışı', '3. Kök ve Yaprak Gelişimi', '4. Yeni Patates Bitkisi'] },
    { id: 'onion', group: 'Vejetatif', label: 'Soğan', stages: ['1. Toprak Altı Soğan', '2. Köklerin Uzaması', '3. Yeşil Sürgünler', '4. Yeni Soğan Bitkisi'] },
    { id: 'rose', group: 'Vejetatif', label: 'Gül (Gövde Çeliği)', stages: ['1. Kesilen Gül Dalı', '2. Nemli Toprağa Dikim', '3. Köklenme Başlar', '4. Yeni Gül Bitkisi'] },
    { id: 'violet', group: 'Vejetatif', label: 'Afrika Menekşesi', stages: ['1. Koparılan Yaprak', '2. Sap Kısmından Köklenme', '3. Minik Yaprak Tomurcuğu', '4. Yavru Menekşe'] },
    { id: 'ginger', group: 'Vejetatif', label: 'Zencefil (Rizom)', stages: ['1. Toprak Altı Gövde', '2. Sürgün Noktaları', '3. Kök ve Gövde Uzar', '4. Yeni Zencefil Bitkisi'] }
  ];

  const VENN_ITEMS = [
    { id: 'v1', text: 'Döllenme gerçekleşir.', ans: 'sexual', exp: 'Sperm ve yumurta hücresinin birleşmesi (döllenme) yalnızca eşeyli üremede görülür.' },
    { id: 'v2', text: 'Zigot oluşur.', ans: 'sexual', exp: 'Döllenme sonucu oluşan ilk hücre olan zigot yalnızca eşeyli üremeye özgüdür.' },
    { id: 'v3', text: 'Kalıtsal çeşitlilik meydana gelir.', ans: 'sexual', exp: 'İki farklı ata bireyden gelen özellikler birleştiği için eşeyli üremede kalıtsal çeşitlilik oluşur.' },
    { id: 'v4', text: 'Tek ata canlı yeterlidir.', ans: 'asexual', exp: 'Eşeysiz üremede yeni birey tek bir ata canlıdan oluşur.' },
    { id: 'v5', text: 'Üreme hücrelerinin birleşmesi gerçekleşmez.', ans: 'asexual', exp: 'Eşeysiz üreme döllenme olmadan (bölünme, tomurcuklanma, rejenerasyon, vejetatif) gerçekleşir.' },
    { id: 'v6', text: 'Yeni birey meydana gelir.', ans: 'both', exp: 'Hem eşeyli hem de eşeysiz üremenin temel sonucu yeni bir birey oluşturmaktır.' },
    { id: 'v7', text: 'Türün devamlılığını sağlar.', ans: 'both', exp: 'Her iki üreme biçimi de canlı türünün neslinin devam etmesini sağlar.' }
  ];

  function buildSexualScene(viewer) {
    const grp = new THREE.Group();
    const eggMat = C().mat(0xfda4af, { roughness: 0.42, bump: true, transparent: true, opacity: 0.88 });
    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 32), eggMat);
    const eggNuc = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), C().mat(0xbe123c, { roughness: 0.35 }));
    const eggGroup = new THREE.Group();
    eggGroup.add(egg, eggNuc);
    eggGroup.position.set(1.1, 0, 0);
    grp.add(eggGroup);
    viewer.registerPart('egg', eggGroup, { label: 'Yumurta Hücresi', desc: 'Dişi üreme hücresidir. Büyük ve hareketsizdir; besin bakımından zengindir.', pinOffset: new THREE.Vector3(0, 1.15, 0) }, new THREE.Vector3(0.4, 0.2, 0));

    const spermGroup = new THREE.Group();
    const spermHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), C().mat(0x0284c7, { roughness: 0.3 }));
    spermHead.scale.set(1.3, 0.9, 0.9);
    const spermNuc = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), C().mat(0x1e3a8a));
    const tailPts = [];
    for (let i = 0; i <= 12; i++) tailPts.push(new THREE.Vector3(-0.24 - i * 0.11, Math.sin(i * 0.8) * 0.08, 0));
    const tailGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailPts), 24, 0.032, 8, false);
    const tail = new THREE.Mesh(tailGeo, C().mat(0x38bdf8));
    spermGroup.add(spermHead, spermNuc, tail);
    spermGroup.position.set(-2.3, 0, 0);
    grp.add(spermGroup);
    viewer.registerPart('sperm', spermGroup, { label: 'Sperm Hücresi', desc: 'Erkek üreme hücresidir. Küçük ve kuyruğu sayesinde hareketlidir.', pinOffset: new THREE.Vector3(0, 0.45, 0) }, new THREE.Vector3(-0.4, 0.2, 0));

    const cellCluster = new THREE.Group();
    const clusterMatA = C().mat(0xa855f7, { bump: true, roughness: 0.4 });
    const clusterMatB = C().mat(0x3b82f6, { bump: true, roughness: 0.4 });
    const clusterMatC = C().mat(0xec4899, { bump: true, roughness: 0.4 });
    const cells = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 20), i % 3 === 0 ? clusterMatA : (i % 3 === 1 ? clusterMatB : clusterMatC));
      const phi = Math.acos(1 - 2 * (i + 0.5) / 16);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      m.position.set(Math.sin(phi) * Math.cos(theta) * 0.45, Math.cos(phi) * 0.45, Math.sin(phi) * Math.sin(theta) * 0.45);
      cells.push(m);
      cellCluster.add(m);
    }
    cellCluster.visible = false;
    grp.add(cellCluster);
    viewer.registerPart('zygote', cellCluster, { label: 'Zigot ve Hücre Bölünmesi', desc: 'Döllenme sonrası sperm ve yumurta birleşerek zigotu oluşturur. Zigot hızla bölünerek büyür; yeni birey hem anne hem babadan gelen kalıtsal özelliklerle çeşitlilik taşır.', pinOffset: new THREE.Vector3(0, 1.05, 0) });

    viewer.addToScene(grp);
    viewer.setCameraView([0, 1.2, 6.2], [0, 0, 0]);
    viewer.setDuration(12);
    viewer.setUpdateHandler((p) => {
      if (p < 0.45) {
        const t = p / 0.45;
        spermGroup.visible = true; eggGroup.visible = true; cellCluster.visible = false;
        spermGroup.position.set(-2.3 + t * 2.55, Math.sin(t * 14) * 0.06, 0);
        eggGroup.position.set(1.1 - t * 1.1, 0, 0);
        tail.rotation.z = Math.sin(p * 40) * 0.14;
      } else if (p < 0.62) {
        const t = (p - 0.45) / 0.17;
        spermGroup.visible = t < 0.65;
        spermGroup.position.set(0.25 - t * 0.25, 0, 0);
        eggGroup.visible = true;
        eggGroup.position.set(0, 0, 0);
        eggMat.color.setHex(t > 0.4 ? 0xc084fc : 0xfda4af);
        cellCluster.visible = false;
      } else {
        const t = (p - 0.62) / 0.38;
        spermGroup.visible = false;
        eggGroup.visible = false;
        cellCluster.visible = true;
        const count = t < 0.25 ? 1 : (t < 0.45 ? 2 : (t < 0.65 ? 4 : (t < 0.85 ? 8 : 16)));
        cells.forEach((c, i) => {
          c.visible = i < count;
          const sc = count === 1 ? 2.8 : (count === 2 ? 1.85 : (count === 4 ? 1.35 : (count === 8 ? 1.05 : 0.85)));
          c.scale.setScalar(sc);
          const spread = count === 1 ? 0 : (count === 2 ? 0.85 : (count === 4 ? 0.95 : 1.15));
          const phi = Math.acos(1 - 2 * (i + 0.5) / Math.max(count, 1));
          const theta = Math.PI * (1 + Math.sqrt(5)) * i;
          c.position.set(
            count === 1 ? 0 : (count === 2 ? (i === 0 ? -0.42 : 0.42) : Math.sin(phi) * Math.cos(theta) * 0.52 * spread),
            count <= 2 ? 0 : Math.cos(phi) * 0.52 * spread,
            count <= 2 ? 0 : Math.sin(phi) * Math.sin(theta) * 0.52 * spread
          );
        });
        cellCluster.rotation.y = t * Math.PI * 1.4;
      }
    });
  }

  function buildAmoebaScene(viewer) {
    const grp = new THREE.Group();
    const cellA = new THREE.Group();
    const baseGeo = new THREE.SphereGeometry(0.95, 28, 24);
    const origPos = baseGeo.attributes.position.array.slice();
    const bodyMat = C().mat(0x38bdf8, { transparent: true, opacity: 0.72, roughness: 0.35, bump: true });
    const bodyA = new THREE.Mesh(baseGeo, bodyMat);
    const nucA = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 20), C().mat(0x1e3a8a));
    cellA.add(bodyA, nucA);

    const cellB = new THREE.Group();
    const bodyB = new THREE.Mesh(baseGeo.clone(), bodyMat.clone());
    const nucB = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 20), C().mat(0x1e3a8a));
    cellB.add(bodyB, nucB);

    grp.add(cellA, cellB);
    viewer.registerPart('amoebaA', cellA, { label: 'Amip Hücresi ve Çekirdek', desc: 'Amip tek hücreli canlıdır; yalancı ayaklarıyla şekil değiştirir ve bölünerek ürer.', pinOffset: new THREE.Vector3(0, 1.15, 0) });
    viewer.registerPart('amoebaB', cellB, { label: 'Oluşan Yavru Amip', desc: 'Kalıtsal madde kopyalandıktan sonra sitoplazma bölünür ve genetik yapısı aynı iki yeni amip oluşur.', pinOffset: new THREE.Vector3(0, 1.15, 0) });

    viewer.addToScene(grp);
    viewer.setCameraView([0, 0.8, 6.2], [0, 0, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      const posArr = baseGeo.attributes.position.array;
      for (let i = 0; i < posArr.length; i += 3) {
        const ox = origPos[i], oy = origPos[i + 1], oz = origPos[i + 2];
        const wobble = 1 + 0.16 * Math.sin(ox * 3.2 + p * Math.PI * 4) * Math.cos(oy * 2.8 - p * Math.PI * 2);
        posArr[i] = ox * wobble; posArr[i + 1] = oy * wobble; posArr[i + 2] = oz * wobble;
      }
      baseGeo.attributes.position.needsUpdate = true;
      baseGeo.computeVertexNormals();

      if (p < 0.3) {
        cellA.position.set(0, 0, 0); cellA.scale.setScalar(1);
        cellB.visible = false; nucA.position.set(0, 0, 0);
      } else if (p < 0.65) {
        const t = (p - 0.3) / 0.35;
        cellB.visible = true;
        cellA.position.set(-t * 0.85, 0, 0);
        cellB.position.set(t * 0.85, 0, 0);
        cellA.scale.set(1 + (1 - t) * 0.12, 0.92, 0.95);
        cellB.scale.set(0.8 + t * 0.2, 0.85 + t * 0.1, 0.9);
      } else {
        const t = (p - 0.65) / 0.35;
        cellB.visible = true;
        cellA.position.set(-0.85 - t * 0.85, Math.sin(t * 3) * 0.1, 0);
        cellB.position.set(0.85 + t * 0.85, -Math.sin(t * 3) * 0.1, 0);
        cellA.scale.setScalar(0.95); cellB.scale.setScalar(0.95);
      }
    });
  }

  function makeEuglenaMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 20), C().mat(0x22c55e, { transparent: true, opacity: 0.85, roughness: 0.38 }));
    body.scale.set(0.9, 2.2, 0.9);
    const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), C().mat(0x166534));
    const eyeSpot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), C().mat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.4 }));
    eyeSpot.position.set(0.16, 0.52, 0.2);
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(Math.sin(i * 0.7) * 0.12, 0.85 + i * 0.12, 0));
    const flag = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.025, 8, false), C().mat(0x065f46));
    g.add(body, nuc, eyeSpot, flag);
    return g;
  }

  function buildEuglenaScene(viewer) {
    const e1 = makeEuglenaMesh();
    const e2 = makeEuglenaMesh();
    const grp = new THREE.Group(); grp.add(e1, e2);
    viewer.registerPart('euglena1', e1, { label: 'Öglena (Boyuna Bölünme)', desc: 'Öglena kamçılı, kloroplastlı tek hücreli bir canlıdır. Boyuna (uzunlamasına) bölünerek çoğalır.', pinOffset: new THREE.Vector3(0, 1.5, 0) });
    viewer.registerPart('euglena2', e2, { label: 'Yeni Öglena Bireyi', desc: 'Kalıtsal madde kopyalanıp boyuna bölünme tamamlanınca iki yeni öglena oluşur.', pinOffset: new THREE.Vector3(0, 1.5, 0) });
    viewer.addToScene(grp);
    viewer.setCameraView([0, 0.6, 6.2], [0, 0.3, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      if (p < 0.28) { e1.position.set(0, 0, 0); e2.visible = false; }
      else {
        const t = (p - 0.28) / 0.72;
        e2.visible = true;
        e1.position.set(-t * 1.45, Math.sin(p * 12) * 0.06, 0);
        e2.position.set(t * 1.45, -Math.sin(p * 12) * 0.06, 0);
      }
      e1.rotation.z = Math.sin(p * 16) * 0.06;
      e2.rotation.z = -Math.sin(p * 16) * 0.06;
    });
  }

  function makeParameciumMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.42, 1.15, 10, 20) : new THREE.CylinderGeometry(0.4, 0.34, 1.6, 20), C().mat(0xf59e0b, { transparent: true, opacity: 0.78, bump: true }));
    if (!THREE.CapsuleGeometry) body.scale.set(1.0, 1.0, 0.75);
    const macro = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), C().mat(0x9a3412));
    macro.position.set(0, 0.12, 0.06);
    const micro = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), C().mat(0x7c2d12));
    micro.position.set(0.18, -0.05, 0.08);
    // Siller (temsili kısa çizgi-silindirler)
    const ciliaMat = C().mat(0xfef08a);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.22, 6), ciliaMat);
      c.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.72, 0);
      c.rotation.z = a - Math.PI / 2;
      g.add(c);
    }
    g.add(body, macro, micro);
    return g;
  }

  function buildParameciumScene(viewer) {
    const p1 = makeParameciumMesh();
    const p2 = makeParameciumMesh();
    p1.rotation.z = Math.PI / 2;
    p2.rotation.z = Math.PI / 2;
    const grp = new THREE.Group(); grp.add(p1, p2);
    viewer.registerPart('param1', p1, { label: 'Paramesyum (Enine Bölünme)', desc: 'Silleriyle hareket eden tek hücreli bir canlıdır (yaygın adıyla terliksi hayvan). Enine bölünerek iki yeni birey oluşturur.', pinOffset: new THREE.Vector3(0, 0.9, 0) });
    viewer.registerPart('param2', p2, { label: 'Oluşan Paramesyum', desc: 'Çekirdek ve organeller paylaşıldıktan sonra enine boğumlanma tamamlanır.', pinOffset: new THREE.Vector3(0, 0.9, 0) });
    viewer.addToScene(grp);
    viewer.setCameraView([0, 0.5, 6.2], [0, 0, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      if (p < 0.3) { p1.position.set(0, 0, 0); p2.visible = false; }
      else {
        const t = (p - 0.3) / 0.7;
        p2.visible = true;
        p1.position.set(0, t * 1.15, 0);
        p2.position.set(0, -t * 1.15, 0);
      }
    });
  }

  function makeBacteriaMesh() {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.3, 20), C().mat(0x14b8a6, { roughness: 0.4, transparent: true, opacity: 0.85 }));
    const cap1 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14), C().mat(0x14b8a6, { roughness: 0.4, transparent: true, opacity: 0.85 }));
    cap1.position.y = 0.65;
    const cap2 = cap1.clone(); cap2.position.y = -0.65;
    // ÇEKİRDEK YOK! Sadece sitoplazmada serbest dairesel DNA (nükleoid)
    const dnaPts = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      dnaPts.push(new THREE.Vector3(Math.cos(a) * 0.14, Math.sin(a) * 0.28 + Math.sin(a * 3) * 0.06, Math.cos(a * 2) * 0.08));
    }
    const dna = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dnaPts, true), 36, 0.028, 8, true), C().mat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.35 }));
    const flag = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1.0, 0), new THREE.Vector3(0.2, -1.35, 0), new THREE.Vector3(-0.18, -1.7, 0), new THREE.Vector3(0.14, -2.0, 0)]), 20, 0.022, 8, false), C().mat(0x0f766e));
    g.add(wall, cap1, cap2, dna, flag);
    g.rotation.z = Math.PI / 2;
    return g;
  }

  function buildBacteriaScene(viewer) {
    const b1 = makeBacteriaMesh();
    const b2 = makeBacteriaMesh();
    const grp = new THREE.Group(); grp.add(b1, b2);
    viewer.registerPart('bact1', b1, { label: 'Bakteri (Çekirdek BULUNMAZ!)', desc: 'Bakterilerde çekirdek yoktur; kalıtsal madde sitoplazmada serbest bulunur (ek bilgi: prokaryot canlı). Kopyalanıp bölünerek iki yeni bakteri oluşturur.', pinOffset: new THREE.Vector3(0, 0.85, 0) });
    viewer.registerPart('bact2', b2, { label: 'Yavru Bakteri', desc: 'Aynı kalıtsal bilgiye sahip yeni bir bakteri hücresidir. Çekirdek zarı yoktur.', pinOffset: new THREE.Vector3(0, 0.85, 0) });
    viewer.addToScene(grp);
    viewer.setCameraView([0, 0.8, 6.2], [0, 0, 0]);
    viewer.setDuration(8);
    viewer.setUpdateHandler((p) => {
      if (p < 0.3) { b1.position.set(0, 0, 0); b2.visible = false; }
      else {
        const t = (p - 0.3) / 0.7;
        b2.visible = true;
        b1.position.set(-t * 1.45, 0.12, 0);
        b2.position.set(t * 1.45, -0.12, 0);
      }
    });
  }

  function makeHydraMesh(scale = 1) {
    const g = new THREE.Group();
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.8, 16), C().mat(0x10b981, { bump: true, roughness: 0.5 }));
    stalk.position.y = 0.9;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), C().mat(0x059669));
    head.position.y = 1.82;
    g.add(stalk, head);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pts = [new THREE.Vector3(Math.cos(a) * 0.14, 1.88, Math.sin(a) * 0.14), new THREE.Vector3(Math.cos(a) * 0.48, 2.25, Math.sin(a) * 0.48), new THREE.Vector3(Math.cos(a) * 0.78, 2.02, Math.sin(a) * 0.78)];
      const tent = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.035, 8, false), C().mat(0x34d399));
      g.add(tent);
    }
    g.scale.setScalar(scale);
    return g;
  }

  function buildHydraScene(viewer) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.35, 32), C().mat(0x475569, { roughness: 0.85 }));
    base.position.y = -1.2;
    const parent = makeHydraMesh(1); parent.position.set(-0.5, -1.02, 0);
    const bud = makeHydraMesh(0.2); bud.position.set(-0.22, -0.3, 0); bud.rotation.z = -0.65;
    const grp = new THREE.Group(); grp.add(base, parent, bud);
    viewer.registerPart('hydraP', parent, { label: 'Ata Hidra', desc: 'Tatlı sularda yaşayan hidranın gövdesinden dışa doğru çıkıntı (tomurcuk) oluşur.', pinOffset: new THREE.Vector3(0, 2.5, 0) });
    viewer.registerPart('hydraB', bud, { label: 'Tomurcuk → Yeni Hidra', desc: 'Tomurcuk gelişip dokunaçlarını oluşturur; ardından ata canlıdan ayrılarak bağımsız birey olur.', pinOffset: new THREE.Vector3(0.2, 1.2, 0) });
    viewer.addToScene(grp);
    viewer.setCameraView([0, 1.4, 6.2], [0, 0.2, 0]);
    viewer.setDuration(10);
    viewer.setUpdateHandler((p) => {
      if (p < 0.2) { bud.visible = false; }
      else if (p < 0.7) {
        const t = (p - 0.2) / 0.5;
        bud.visible = true;
        bud.scale.setScalar(0.18 + t * 0.65);
        bud.position.set(-0.26 + t * 0.35, -0.35 - t * 0.1, 0);
        bud.rotation.z = -0.75 + t * 0.5;
      } else {
        const t = (p - 0.7) / 0.3;
        bud.visible = true;
        bud.scale.setScalar(0.83);
        bud.position.set(0.09 + t * 1.15, -0.45 - t * 0.57, 0);
        bud.rotation.z = -0.25 + t * 0.25;
      }
    });
  }

  function buildYeastScene(viewer) {
    const parent = new THREE.Mesh(new THREE.SphereGeometry(0.95, 28, 28), C().mat(0xfbbf24, { bump: true, roughness: 0.48 }));
    parent.position.set(-0.4, 0, 0);
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 24), C().mat(0xf59e0b, { bump: true, roughness: 0.48 }));
    const grp = new THREE.Group(); grp.add(parent, bud);
    viewer.registerPart('yeastP', parent, { label: 'Ata Bira Mayası', desc: 'Tek hücreli bira mayasında yüzeyde küçük bir çıkıntı (tomurcuk) oluşur.', pinOffset: new THREE.Vector3(0, 1.15, 0) });
    viewer.registerPart('yeastB', bud, { label: 'Tomurcuk Birey', desc: 'Büyüyen tomurcuk ayrılarak veya koloni oluşturarak yaşamını sürdürür.', pinOffset: new THREE.Vector3(0, 0.85, 0) });
    viewer.addToScene(grp);
    viewer.setCameraView([0, 0.6, 5.5], [0, 0, 0]);
    viewer.setDuration(8);
    viewer.setUpdateHandler((p) => {
      if (p < 0.18) { bud.visible = false; }
      else if (p < 0.72) {
        const t = (p - 0.18) / 0.54;
        bud.visible = true;
        bud.scale.setScalar(0.2 + t * 0.78);
        bud.position.set(0.45 + t * 0.62, 0.25 * (1 - t), 0);
      } else {
        const t = (p - 0.72) / 0.28;
        bud.visible = true;
        bud.scale.setScalar(0.98);
        bud.position.set(1.07 + t * 0.85, -t * 0.12, 0);
      }
    });
  }

  function makePlanariaHalf(isHead) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 1.1), C().mat(0x92400e, { bump: true, roughness: 0.6 }));
    g.add(body);
    if (isHead) {
      const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), C().mat(0xffffff)); e1.position.set(-0.18, 0.12, 0.25);
      const e2 = e1.clone(); e2.position.x = 0.18;
      const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), C().mat(0x0f172a)); p1.position.set(-0.18, 0.16, 0.27);
      const p2 = p1.clone(); p2.position.x = 0.18;
      g.add(e1, e2, p1, p2);
    }
    return g;
  }

  function buildPlanariaScene(viewer) {
    const headPart = makePlanariaHalf(true);
    const regTail = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 1.05), C().mat(0xd97706, { roughness: 0.55 }));
    regTail.position.set(0, 0, -1.0);
    headPart.add(regTail);

    const tailPart = makePlanariaHalf(false);
    const regHead = makePlanariaHalf(true);
    regHead.position.set(0, 0, 1.0);
    tailPart.add(regHead);

    const grp = new THREE.Group(); grp.add(headPart, tailPart);
    viewer.registerPart('planA', headPart, { label: 'Baş Parçası → Yeni Kuyruk', desc: 'Planarya bölündüğünde baş parçası eksik kuyruk bölümünü tamamlar.', pinOffset: new THREE.Vector3(0, 0.5, 0) });
    viewer.registerPart('planB', tailPart, { label: 'Kuyruk Parçası → Yeni Baş', desc: 'Kuyruk parçası da eksik baş bölümünü tamamlayarak ikinci bireyi oluşturur.', pinOffset: new THREE.Vector3(0, 0.5, 0) });
    viewer.addToScene(grp);
    viewer.setCameraView([0, 4.4, 4.5], [0, 0, 0]);
    viewer.setDuration(10);
    viewer.setUpdateHandler((p) => {
      if (p < 0.25) {
        headPart.position.set(0, 0, 0.55); tailPart.position.set(0, 0, -0.55);
        regTail.visible = false; regHead.visible = false;
      } else if (p < 0.5) {
        const t = (p - 0.25) / 0.25;
        headPart.position.set(-t * 1.15, 0, 0.55); tailPart.position.set(t * 1.15, 0, -0.55);
        regTail.visible = false; regHead.visible = false;
      } else {
        const t = (p - 0.5) / 0.5;
        headPart.position.set(-1.15, 0, 0.55); tailPart.position.set(1.15, 0, -0.55);
        regTail.visible = true; regHead.visible = true;
        regTail.scale.set(0.6 + t * 0.4, 1, Math.max(0.1, t));
        regHead.scale.set(0.6 + t * 0.4, 1, Math.max(0.1, t));
      }
    });
  }

  function makeStarfishArm(angle, color = 0xf97316, len = 1.15) {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, len, 12), C().mat(color, { bump: true, roughness: 0.6 }));
    cone.rotation.z = -Math.PI / 2;
    cone.position.x = len / 2;
    g.add(cone);
    g.rotation.y = angle;
    return g;
  }

  function buildStarfishScene(viewer) {
    const main = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.28, 20), C().mat(0xea580c, { bump: true }));
    main.add(disc);
    for (let i = 0; i < 4; i++) main.add(makeStarfishArm((i * Math.PI * 2) / 5));

    // Merkez disk parçası içeren kopan kol (YENİ BİREY OLUŞTURUR)
    const armWithDisc = new THREE.Group();
    const discSlice = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.24, 12, 1, false, 0, Math.PI), C().mat(0xc2410c));
    armWithDisc.add(discSlice, makeStarfishArm(0));
    const newArms = [];
    for (let i = 1; i < 5; i++) {
      const a = makeStarfishArm((i * Math.PI * 2) / 5, 0xfb923c, 1.0);
      armWithDisc.add(a);
      newArms.push(a);
    }

    // Merkez disk parçası İÇERMEYEN kol (YENİ BİREY OLUŞTURMAZ!)
    const armNoDisc = makeStarfishArm(0, 0x94a3b8, 1.05);

    const grp = new THREE.Group(); grp.add(main, armWithDisc, armNoDisc);
    viewer.registerPart('sfMain', main, { label: 'Ata Denizyıldızı (Merkez Diskli)', desc: 'Denizyıldızında üreme için kopan parçanın merkez diskten doku içermesi gerekir.', pinOffset: new THREE.Vector3(0, 0.7, 0) });
    viewer.registerPart('sfDisc', armWithDisc, { label: 'Merkez Diskli Kol → Yeni Birey', desc: 'Merkez disk parçası taşıdığı için eksik kolları tamamlayarak yeni denizyıldızı oluşturabilir.', pinOffset: new THREE.Vector3(0, 0.7, 0) });
    viewer.registerPart('sfNoDisc', armNoDisc, { label: 'Disksiz Kol → Yeni Birey Oluşturmaz', desc: 'DİKKAT! Her kopan kol yeni birey oluşturmaz. Merkez disk içermeyen kol yeni denizyıldızı yapamaz; eksik kolun yenilenmesi merkez diskli ata gövdede gerçekleşir.', pinOffset: new THREE.Vector3(0.4, 0.65, 0) });

    viewer.addToScene(grp);
    viewer.setCameraView([0, 4.8, 4.6], [0, 0, 0]);
    viewer.setDuration(10);
    viewer.setUpdateHandler((p) => {
      main.position.set(-1.7, 0, 0.2);
      if (p < 0.35) {
        armWithDisc.position.set(0.3, 0, 0.4);
        newArms.forEach(a => a.visible = false);
        armNoDisc.position.set(1.6, 0, -1.2);
        armNoDisc.scale.setScalar(1);
      } else {
        const t = (p - 0.35) / 0.65;
        armWithDisc.position.set(0.6 + t * 0.4, 0, 0.4);
        newArms.forEach(a => { a.visible = true; a.scale.setScalar(Math.max(0.08, t)); });
        armNoDisc.position.set(1.8, 0, -1.35);
        armNoDisc.scale.setScalar(1 - t * 0.12);
      }
    });
  }

  function buildLizardScene(viewer) {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 0.7), C().mat(0x16a34a, { bump: true }));
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 10), C().mat(0x15803d));
    head.rotation.z = -Math.PI / 2; head.position.set(1.22, 0.05, 0);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.55, 10), C().mat(0x4ade80));
    tail.rotation.z = Math.PI / 2; tail.position.set(-1.62, 0, 0);
    const legGeo = new THREE.CylinderGeometry(0.08, 0.06, 0.48, 8);
    const legMat = C().mat(0x15803d);
    [[-0.55, 0.42], [-0.55, -0.42], [0.55, 0.42], [0.55, -0.42]].forEach(([x, z]) => {
      const l = new THREE.Mesh(legGeo, legMat); l.position.set(x, -0.18, z); l.rotation.x = z > 0 ? 0.65 : -0.65; grp.add(l);
    });
    const droppedTail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.2, 10), C().mat(0x64748b));
    droppedTail.rotation.z = Math.PI / 2; droppedTail.position.set(-2.3, -0.2, 1.0);
    grp.add(body, head, tail, droppedTail);
    viewer.registerPart('lizBody', body, { label: 'Kertenkele (Tek Birey!)', desc: 'Kertenkelenin kopan kuyruğunu yenilemesi DOKU/ORGAN ONARIMIDIR; birey sayısı artmadığı için ÜREME DEĞİLDİR.', pinOffset: new THREE.Vector3(0, 0.85, 0) });
    viewer.registerPart('lizDrop', droppedTail, { label: 'Kopan Kuyruk (Yeni Canlı Oluşmaz)', desc: 'Kopan kuyruk parçası yeni bir kertenkeleye dönüşmez.', pinOffset: new THREE.Vector3(0, 0.55, 0) });
    viewer.addToScene(grp);
    viewer.setCameraView([0, 2.5, 5.8], [0, 0, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      if (p < 0.28) {
        tail.visible = true; tail.scale.setScalar(1); tail.position.x = -1.62;
        droppedTail.visible = false;
      } else if (p < 0.48) {
        tail.visible = false; droppedTail.visible = true;
        droppedTail.position.set(-2.2, -0.15, 0.9);
      } else {
        const t = (p - 0.48) / 0.52;
        tail.visible = true; tail.scale.set(0.35 + t * 0.65, 0.35 + t * 0.65, 0.35 + t * 0.65);
        tail.position.x = -0.9 - (0.35 + t * 0.65) * 0.72;
        droppedTail.visible = true;
      }
    });
  }

  function buildVegetativeScene(viewer, type) {
    const soil = C().createSoilBlock(5.0, 1.5, 2.8);
    viewer.addToScene(soil);
    viewer.registerShell(soil, 0.88, true);

    const plantGrp = new THREE.Group();
    const leafMat = C().mat(0x16a34a, { map: C().getLeafTexture(), doubleSide: true });
    const stemMat = C().mat(0x15803d);
    const rootMat = C().mat(0xd6d3d1);

    function addRoots(parent, x, depth = 0.95) {
      const rg = new THREE.Group();
      for (let i = -2; i <= 2; i++) {
        const pts = [new THREE.Vector3(x, 0.05, 0), new THREE.Vector3(x + i * 0.14, -depth * 0.5, (i % 2) * 0.12), new THREE.Vector3(x + i * 0.28, -depth, -(i % 2) * 0.1)];
        rg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.025, 6, false), rootMat));
      }
      parent.add(rg);
      return rg;
    }

    function addLeaves(parent, x, y, sc = 1, color = 0x16a34a) {
      const lg = new THREE.Group();
      const lm = C().mat(color, { doubleSide: true });
      for (let i = 0; i < 4; i++) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.32 * sc, 12, 8), lm);
        l.scale.set(1.3, 0.18, 0.75);
        const a = (i / 4) * Math.PI * 2;
        l.position.set(Math.cos(a) * 0.28 * sc, 0.18 * sc, Math.sin(a) * 0.28 * sc);
        l.rotation.z = -Math.cos(a) * 0.45;
        lg.add(l);
      }
      lg.position.set(x, y, 0);
      parent.add(lg);
      return lg;
    }

    let animUpdate = () => {};

    if (type === 'strawberry') {
      const mother = new THREE.Group();
      addRoots(mother, -1.25, 0.95);
      addLeaves(mother, -1.25, 0.25, 1.15);
      const berry = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 12), C().mat(0xdc2626));
      berry.rotation.x = Math.PI; berry.position.set(-0.98, 0.34, 0.22); mother.add(berry);
      const runnerPts = [new THREE.Vector3(-1.1, 0.22, 0), new THREE.Vector3(0, 0.48, 0), new THREE.Vector3(1.15, 0.18, 0)];
      const runner = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(runnerPts), 24, 0.04, 8, false), stemMat);
      const baby = new THREE.Group();
      const babyRoots = addRoots(baby, 1.15, 0.9);
      const babyLeaves = addLeaves(baby, 1.15, 0.22, 0.95);
      plantGrp.add(mother, runner, baby);
      viewer.registerPart('vegMain', mother, { label: 'Ana Çilek & Sürünücü Gövde', desc: 'Çilek toprak yüzeyinde uzayan sürünücü gövdesiyle (stolon) yeni yavru bitki oluşturur.', pinOffset: new THREE.Vector3(-1.2, 0.95, 0) });
      viewer.registerPart('vegNew', baby, { label: 'Yavru Çilek Bitkisi', desc: 'Sürünücü gövdenin toprağa değdiği yerde kök ve yaprak oluşarak yeni bitki gelişir.', pinOffset: new THREE.Vector3(1.15, 0.9, 0) });
      animUpdate = (p) => {
        runner.visible = p > 0.15;
        baby.visible = p > 0.35;
        const t = Math.max(0, Math.min(1, (p - 0.35) / 0.65));
        babyLeaves.scale.setScalar(0.2 + t * 0.8);
        babyRoots.scale.set(1, 0.1 + t * 0.9, 1);
      };
    } else if (type === 'potato') {
      const tuber = new THREE.Mesh(new THREE.SphereGeometry(0.65, 20, 16), C().mat(0xc29b61, { bump: true, roughness: 0.82 }));
      tuber.scale.set(1.35, 0.85, 0.95); tuber.position.set(0, -0.62, 0);
      const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), C().mat(0x65a30d)); eye1.position.set(0.32, -0.18, 0.2);
      const shoot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 10), stemMat); shoot.position.set(0.32, 0.55, 0.1);
      const leaves = addLeaves(plantGrp, 0.32, 1.3, 1.15);
      const roots = addRoots(plantGrp, 0.0, 1.25);
      plantGrp.add(tuber, eye1, shoot);
      viewer.registerPart('vegMain', tuber, { label: 'Patates Yumru Gövdesi', desc: 'Patates bir yumru gövdedir. Üzerindeki gözlerden yeni sürgünler ve kökler gelişir.', pinOffset: new THREE.Vector3(-0.3, 0.2, 0) });
      viewer.registerPart('vegNew', shoot, { label: 'Sürgün ve Yeni Bitki', desc: 'Toprak altındaki gözden çıkan sürgün büyüyerek yeni patates bitkisini oluşturur.', pinOffset: new THREE.Vector3(0, 0.85, 0) });
      animUpdate = (p) => {
        const t = Math.max(0.1, p);
        shoot.scale.set(1, t, 1); shoot.position.y = -0.12 + t * 0.72;
        leaves.visible = p > 0.45; leaves.position.y = -0.1 + t * 1.45;
        roots.scale.set(1, t, 1);
      };
    } else if (type === 'onion') {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 22, 18), C().mat(0xd97706, { bump: true, roughness: 0.6 }));
      bulb.scale.set(1.05, 0.9, 1.05); bulb.position.set(0, -0.45, 0);
      const shoots = new THREE.Group();
      for (let i = -1; i <= 1; i++) {
        const s = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.8, 10), C().mat(0x16a34a));
        s.position.set(i * 0.14, 0.9, 0); s.rotation.z = -i * 0.12; shoots.add(s);
      }
      const roots = addRoots(plantGrp, 0, 1.25);
      plantGrp.add(bulb, shoots);
      viewer.registerPart('vegMain', bulb, { label: 'Soğan (Toprak Altı Yapı)', desc: 'Soğan, besin depolayan yaprak ve gövdeden oluşan yapıyla yeni bitki geliştirir.', pinOffset: new THREE.Vector3(-0.3, 0.25, 0) });
      viewer.registerPart('vegNew', shoots, { label: 'Yeni Yeşil Sürgünler', desc: 'Soğanın altından kökler, üstünden yeşil yapraklar çıkar.', pinOffset: new THREE.Vector3(0, 1.65, 0) });
      animUpdate = (p) => {
        const t = Math.max(0.12, p);
        shoots.scale.set(1, t, 1); shoots.position.y = -0.05;
        roots.scale.set(1, t, 1);
      };
    } else if (type === 'rose') {
      const cutting = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.9, 12), C().mat(0x166534));
      cutting.position.set(0, 0.6, 0);
      const flower = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), C().mat(0xe11d48, { roughness: 0.45 }));
      flower.position.set(0, 1.62, 0);
      const leaves = addLeaves(plantGrp, 0, 0.95, 0.9);
      const roots = addRoots(plantGrp, 0, 1.15);
      plantGrp.add(cutting, flower);
      viewer.registerPart('vegMain', cutting, { label: 'Gül Gövde Çeliği', desc: 'Gül dalından alınan gövde parçası (çelik) uygun toprakta köklenerek yeni bitki oluşturur.', pinOffset: new THREE.Vector3(0.15, 0.55, 0) });
      viewer.registerPart('vegNew', roots, { label: 'Oluşan Kök Sistemi', desc: 'Çeliğin toprak altındaki ucundan yeni kökler uzar.', pinOffset: new THREE.Vector3(0, -0.5, 0) });
      animUpdate = (p) => {
        roots.scale.set(1, Math.max(0.05, p), 1);
        leaves.visible = p > 0.35;
        flower.visible = p > 0.65;
        flower.scale.setScalar(Math.max(0.2, (p - 0.65) / 0.35));
      };
    } else if (type === 'violet') {
      const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 10), stemMat);
      petiole.position.set(0, 0.35, 0); petiole.rotation.z = 0.28;
      const bigLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), leafMat);
      bigLeaf.scale.set(1.15, 0.14, 1.0); bigLeaf.position.set(-0.22, 0.85, 0);
      const baby = addLeaves(plantGrp, 0.45, 0.22, 0.72, 0x22c55e);
      const violetFlower = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), C().mat(0x7c3aed));
      violetFlower.position.set(0.45, 0.58, 0);
      const roots = addRoots(plantGrp, 0.15, 0.95);
      plantGrp.add(petiole, bigLeaf, violetFlower);
      viewer.registerPart('vegMain', bigLeaf, { label: 'Afrika Menekşesi Yaprak Çeliği', desc: 'Koparılan bir yaprak uygun ortama dikildiğinde sap kısmından kök ve yeni yavru bitki üretir.', pinOffset: new THREE.Vector3(0, 0.45, 0) });
      viewer.registerPart('vegNew', baby, { label: 'Yeni Yavru Menekşe', desc: 'Yaprak çeliğinin tabanında filizlenen yeni bitki genetik olarak ana bitkiyle aynıdır.', pinOffset: new THREE.Vector3(0, 0.65, 0) });
      animUpdate = (p) => {
        roots.scale.set(1, Math.max(0.08, p), 1);
        baby.visible = p > 0.38; baby.scale.setScalar(Math.max(0.2, (p - 0.38) / 0.62));
        violetFlower.visible = p > 0.72;
      };
    } else {
      // Zencefil (rizom)
      const rhizome = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-1.3, -0.5, 0), new THREE.Vector3(-0.3, -0.45, 0.2), new THREE.Vector3(0.8, -0.55, -0.1), new THREE.Vector3(1.5, -0.48, 0)]), 20, 0.26, 12, false), C().mat(0xd4a373, { bump: true }));
      const shoots = new THREE.Group();
      [-0.8, 0.6, 1.3].forEach((x, idx) => {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.55, 8), stemMat);
        s.position.set(x, 0.52, idx === 1 ? -0.1 : 0); shoots.add(s);
        addLeaves(shoots, x, 1.25, 0.72);
      });
      const roots = addRoots(plantGrp, -0.2, 1.15);
      plantGrp.add(rhizome, shoots);
      viewer.registerPart('vegMain', rhizome, { label: 'Zencefil Toprak Altı Gövdesi (Rizom)', desc: 'Zencefilin yatay uzanan toprak altı gövdesinden yeni sürgünler çıkarak yeni bitkiler oluşur.', pinOffset: new THREE.Vector3(0, 0.35, 0) });
      viewer.registerPart('vegNew', shoots, { label: 'Yeni Sürgünler', desc: 'Toprağı saydamlaştırarak kök ve toprak altı gövdesini net görebilirsin.', pinOffset: new THREE.Vector3(0.6, 1.6, 0) });
      animUpdate = (p) => {
        shoots.scale.set(1, Math.max(0.1, p), 1);
        roots.scale.set(1, Math.max(0.1, p), 1);
      };
    }

    viewer.addToScene(plantGrp);
    viewer.setCameraView([0, 1.9, 6.4], [0, 0.15, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler(animUpdate);
  }

  root.YasamViewerCore.registerModule('mod1', {
    id: 'mod1',
    num: 1,
    code: 'FB.6.3.1',
    title: 'Eşeyli ve Eşeysiz Üreme',
    shortTitle: 'Üreme Çeşitleri',
    icon: 'fa-solid fa-dna',
    color: 'linear-gradient(135deg,#0284c7,#1e3a8a)',
    desc: 'Eşeyli üreme, bölünme, tomurcuklanma, rejenerasyon (kertenkele karşılaştırmalı) ve 6 vejetatif üreme 3B modeli.',
    submodels: SUBMODELS,
    vennItems: VENN_ITEMS,
    defaultSubmodel: 'sexual',
    loadModel(viewer, subId) {
      viewer.clearScene();
      switch (subId) {
        case 'sexual': buildSexualScene(viewer); break;
        case 'amoeba': buildAmoebaScene(viewer); break;
        case 'euglena': buildEuglenaScene(viewer); break;
        case 'paramecium': buildParameciumScene(viewer); break;
        case 'bacteria': buildBacteriaScene(viewer); break;
        case 'hydra': buildHydraScene(viewer); break;
        case 'yeast': buildYeastScene(viewer); break;
        case 'planaria': buildPlanariaScene(viewer); break;
        case 'starfish': buildStarfishScene(viewer); break;
        case 'lizard': buildLizardScene(viewer); break;
        case 'strawberry':
        case 'potato':
        case 'onion':
        case 'rose':
        case 'violet':
        case 'ginger':
          buildVegetativeScene(viewer, subId); break;
        default: buildSexualScene(viewer);
      }
    },
    getLearnHtml() {
      return `
        <div class="yl-box">
          <h4 class="yl-box-title"><i class="fa-solid fa-book-open"></i> Eşeyli ve Eşeysiz Üreme (FB.6.3.1)</h4>
          <p style="font-size:.76rem;line-height:1.5;margin:0 0 6px;">Canlıların nesillerini devam ettirmek için kendilerine benzer yeni bireyler oluşturmasına <b>üreme</b> denir.</p>
          <ul style="font-size:.74rem;line-height:1.48;margin:0;padding-left:16px;">
            <li><b>Eşeyli Üreme:</b> Sperm ve yumurta hücrelerinin birleşmesi (döllenme) sonucu zigot oluşur; <b>kalıtsal çeşitlilik</b> meydana gelir.</li>
            <li><b>Eşeysiz Üreme:</b> Tek ata canlı yeterlidir, döllenme olmaz. Bölünme (amip, öglena, paramesyum, <b>çekirdeksiz bakteri</b>), tomurcuklanma (hidra, bira mayası), rejenerasyon (planarya, merkez diskli denizyıldızı) ve vejetatif üreme (çilek, patates, soğan, gül, Afrika menekşesi, zencefil).</li>
          </ul>
        </div>
        <div class="yl-alert yl-alert-warn">⚠️ <b>Kavram Yanılgısı Uyarısı:</b> Bakteride çekirdek yoktur! Kertenkelenin kopan kuyruğunu yenilemesi <b>onarım</b>dır, üreme değildir. Denizyıldızında ise yalnızca merkez disk parçası içeren kopan koldan yeni birey oluşabilir.</div>
      `;
    }
  });
})(window);
