/**
 * MODÜL 4: HAYVANLARDA ÜREME, BÜYÜME VE GELİŞME (FB.6.3.4)
 * 6 canlı: Kurbağa (gölet, 7 aşama), Kelebek (6 aşama), Sivrisinek (4 aşama),
 * Tavuk (yumurta kesitiyle 5 aşama), Kedi (doğurarak çoğalma, 4 aşama), Kaplumbağa (4 aşama)
 * + 4.6 Hayvanlarda Gelişim Gözlem Simülasyonu (zarar teşvik etmeyen eğitsel model)
 * Sınır: İç/dış döllenme, iç/dış gelişme ve metagenez ayrıntılarına girilmez.
 */
(function (root) {
  'use strict';

  const C = () => root.YasamViewerCore;

  const SUBMODELS = [
    { id: 'frog', group: 'Başkalaşım', label: 'Kurbağa (Gölet)', stages: ['1. Yumurta', '2. İribaş', '3. Arka Bacaklar', '4. Ön Bacaklar', '5. Kuyruk Küçülür', '6. Genç Kurbağa', '7. Yetişkin Kurbağa'] },
    { id: 'butterfly', group: 'Başkalaşım', label: 'Kelebek', stages: ['1. Yaprakta Yumurta', '2. Tırtıl Çıkışı', '3. Tırtıl Büyür', '4. Pupa (Krizalit)', '5. Pupadan Çıkış', '6. Kanat Açılması'] },
    { id: 'mosquito', group: 'Başkalaşım', label: 'Sivrisinek', stages: ['1. Suda Yumurta', '2. Larva', '3. Pupa', '4. Yetişkin Sivrisinek'] },
    { id: 'chicken', group: 'Yumurtayla', label: 'Tavuk (Kesitli Yumurta)', stages: ['1. Yumurta', '2. Yumurta İçi Gelişim (Kesit)', '3. Civciv Çıkışı', '4. Genç Tavuk', '5. Yetişkin Tavuk'] },
    { id: 'cat', group: 'Doğurarak', label: 'Kedi', stages: ['1. Yeni Doğan Yavru', '2. Yavru Kedi', '3. Genç Kedi', '4. Yetişkin Kedi'] },
    { id: 'turtle', group: 'Yumurtayla', label: 'Deniz Kaplumbağası', stages: ['1. Kumsalda Yumurta', '2. Yumurtadan Çıkış', '3. Genç Kaplumbağa', '4. Yetişkin Kaplumbağa'] },
    { id: 'growth_sim', group: 'Gözlem', label: 'Gelişim Simülasyonu', stages: ['Yaşam Koşulları Gözlem Ortamı'] }
  ];

  const state = {
    nutrition: 'yeterli',
    water: 'yeterli',
    temp: 'uygun',
    habitat: 'temiz',
    pollution: 'yok',
    care: 'var'
  };

  function evaluateGrowth() {
    let score = 100;
    if (state.nutrition === 'yetersiz') score -= 24;
    if (state.water === 'yetersiz') score -= 20;
    if (state.temp === 'uygun_degil') score -= 18;
    if (state.habitat === 'dusuk') score -= 16;
    if (state.pollution === 'var') score -= 18;
    if (state.care === 'yok') score -= 14;
    score = Math.max(20, score);
    const label = score >= 85 ? 'Sağlıklı ve Dengeli Gelişim' : (score >= 60 ? 'Gelişim Hızı Azalmış' : 'Olumsuz Yaşam Koşulu (Eğitsel Gözlem)');
    return { score, label };
  }

  function buildFrogScene(viewer) {
    const pond = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.0, 0.3, 32), C().mat(0x0ea5e9, { transparent: true, opacity: 0.72, roughness: 0.15 }));
    pond.position.y = -0.35;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 24), C().mat(0x16a34a));
    pad.position.set(1.25, -0.18, 0.2);
    const bank = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 5.2), C().mat(0x65a30d, { roughness: 0.85 }));
    bank.position.set(2.35, -0.1, 0);
    viewer.addToScene(pond, pad, bank);

    // Yumurta kümesi
    const eggs = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), C().mat(0xe0f2fe, { transparent: true, opacity: 0.7 }));
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), C().mat(0x0f172a));
      e.add(core);
      e.position.set(-1.6 + (i % 4) * 0.22, -0.1, (Math.floor(i / 4) - 0.5) * 0.24);
      eggs.add(e);
    }

    // İribaş / Kurbağa
    const frog = new THREE.Group();
    const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), C().mat(0x22c55e, { bump: true }));
    fBody.scale.set(1.25, 0.82, 0.95);
    const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.05, 10), C().mat(0x15803d));
    fTail.rotation.z = Math.PI / 2; fTail.position.set(-0.78, 0, 0);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), C().mat(0xfacc15)); eyeL.position.set(0.32, 0.26, 0.22);
    const eyeR = eyeL.clone(); eyeR.position.z = -0.22;
    const hindL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.55, 8), C().mat(0x16a34a)); hindL.position.set(-0.28, -0.18, 0.42); hindL.rotation.x = 0.8;
    const hindR = hindL.clone(); hindR.position.z = -0.42; hindR.rotation.x = -0.8;
    const frontL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.42, 8), C().mat(0x16a34a)); frontL.position.set(0.24, -0.22, 0.36); frontL.rotation.x = 0.55;
    const frontR = frontL.clone(); frontR.position.z = -0.36; frontR.rotation.x = -0.55;
    frog.add(fBody, fTail, eyeL, eyeR, hindL, hindR, frontL, frontR);
    viewer.addToScene(eggs, frog);

    viewer.registerPart('frogEgg', eggs, { label: 'Kurbağa Yumurtaları', desc: 'Suda jel benzeri tabaka içinde korunur.', pinOffset: new THREE.Vector3(-1.3, 0.35, 0) });
    viewer.registerPart('frogMain', frog, { label: 'Kurbağa (Başkalaşım)', desc: 'İribaş solungaç solunumu yapar; arka/ön bacaklar oluşur, kuyruk küçülür ve akciğer/deri solunumu başlar.', pinOffset: new THREE.Vector3(0, 0.72, 0) });

    viewer.setCameraView([0, 2.8, 6.2], [0, 0, 0]);
    viewer.setDuration(12);
    viewer.setUpdateHandler((p) => {
      eggs.visible = p < 0.25;
      frog.visible = p >= 0.14;
      const stage = Math.min(6, Math.floor(p * 7));
      if (stage <= 1) {
        frog.position.set(-1.1 + p * 2.5, -0.05, Math.sin(p * 18) * 0.2);
        fBody.material.color.setHex(0x334155);
        fTail.visible = true; fTail.scale.set(1, 1.2, 1);
        hindL.visible = hindR.visible = false;
        frontL.visible = frontR.visible = false;
        eyeL.visible = eyeR.visible = false;
      } else {
        const t = (p - 0.28) / 0.72;
        fBody.material.color.setHex(0x22c55e);
        eyeL.visible = eyeR.visible = true;
        hindL.visible = hindR.visible = p > 0.3;
        frontL.visible = frontR.visible = p > 0.48;
        fTail.visible = p < 0.78;
        fTail.scale.setScalar(Math.max(0.05, 1 - Math.max(0, (p - 0.5) / 0.28)));
        frog.position.set(-0.2 + t * 1.45, -0.05 + (p > 0.78 ? 0.18 : 0), 0.15);
        frog.scale.setScalar(0.65 + t * 0.5);
      }
    });
  }

  function buildButterflyScene(viewer) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(2.0, 20, 10), C().mat(0x16a34a, { map: C().getLeafTexture(), doubleSide: true }));
    leaf.scale.set(1.4, 0.08, 0.85); leaf.position.y = -0.2;
    viewer.addToScene(leaf);

    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), C().mat(0xfef08a));
    egg.position.set(-1.2, 0.02, 0);
    const caterpillar = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), C().mat(i % 2 === 0 ? 0x65a30d : 0xa3e635));
      seg.position.set(i * 0.22 - 0.5, 0.08, 0); caterpillar.add(seg);
    }
    const pupa = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.78, 14), C().mat(0x78350f, { bump: true }));
    pupa.position.set(0.35, 0.55, 0); pupa.rotation.z = 0.25;

    const butterfly = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.9, 10), C().mat(0x0f172a));
    bBody.rotation.x = Math.PI / 2;
    const wingMat = C().mat(0xf97316, { doubleSide: true, roughness: 0.4 });
    const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.65, 16, 10), wingMat); wingL.scale.set(1.25, 0.05, 0.95); wingL.position.set(-0.68, 0, 0);
    const wingR = wingL.clone(); wingR.position.x = 0.68;
    const wLP = new THREE.Group(); wLP.add(wingL);
    const wRP = new THREE.Group(); wRP.add(wingR);
    butterfly.add(bBody, wLP, wRP);
    butterfly.position.set(0.8, 0.95, 0);
    viewer.addToScene(egg, caterpillar, pupa, butterfly);
    viewer.registerPart('bfStage', butterfly, { label: 'Kelebek Yaşam Döngüsü', desc: 'Yumurta → Tırtıl (larva) → Pupa (krizalit) → Yetişkin Kelebek. Başkalaşımın klasik örneğidir.', pinOffset: new THREE.Vector3(0, 0.75, 0) });

    viewer.setCameraView([0, 2.2, 5.8], [0, 0.35, 0]);
    viewer.setDuration(11);
    viewer.setUpdateHandler((p) => {
      egg.visible = p < 0.18;
      caterpillar.visible = p >= 0.16 && p < 0.5;
      caterpillar.scale.setScalar(0.6 + Math.min(1, (p - 0.16) / 0.25) * 0.55);
      pupa.visible = p >= 0.48 && p < 0.72;
      butterfly.visible = p >= 0.7;
      if (butterfly.visible) {
        const t = (p - 0.7) / 0.3;
        const flap = Math.sin(t * 28) * 0.55;
        wLP.rotation.z = flap; wRP.rotation.z = -flap;
        butterfly.position.set(0.35 + t * 1.1, 0.75 + Math.sin(t * Math.PI) * 0.7, 0);
      }
    });
  }

  function buildMosquitoScene(viewer) {
    const water = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.6, 2.8), C().mat(0x38bdf8, { transparent: true, opacity: 0.42 }));
    water.position.y = -0.3;
    const raft = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), C().mat(0x475569)); raft.scale.set(1.4, 0.35, 0.9); raft.position.set(-1.1, 0.02, 0);
    const larva = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.7, 8), C().mat(0x78350f)); larva.position.set(-0.2, -0.25, 0); larva.rotation.z = 0.5;
    const pupa = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), C().mat(0x52525b)); pupa.position.set(0.65, -0.1, 0);
    const adult = new THREE.Group();
    const aBody = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.72, 8), C().mat(0x1e293b)); aBody.rotation.x = Math.PI / 2;
    const awL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 6), C().mat(0xe2e8f0, { transparent: true, opacity: 0.7, doubleSide: true })); awL.scale.set(1.2, 0.05, 0.4); awL.position.x = -0.3;
    const awR = awL.clone(); awR.position.x = 0.3;
    adult.add(aBody, awL, awR); adult.position.set(1.2, 0.95, 0);
    viewer.addToScene(water, raft, larva, pupa, adult);
    viewer.registerPart('mosq', adult, { label: 'Sivrisinek (Başkalaşım)', desc: 'Suda yumurta → larva → pupa aşamalarından geçerek yetişkin sivrisineğe dönüşür.', pinOffset: new THREE.Vector3(0, 0.55, 0) });
    viewer.setCameraView([0, 1.8, 5.6], [0, 0.2, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      raft.visible = p < 0.3; larva.visible = p >= 0.25 && p < 0.58; pupa.visible = p >= 0.54 && p < 0.78; adult.visible = p >= 0.75;
      if (adult.visible) adult.position.y = 0.65 + Math.sin(p * 30) * 0.28;
    });
  }

  function buildChickenScene(viewer) {
    const nest = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.24, 12, 24), C().mat(0xd97706, { roughness: 0.9 }));
    nest.rotation.x = Math.PI / 2; nest.position.y = -0.35;
    const eggShell = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 20), C().mat(0xfef3c7, { roughness: 0.55, transparent: true, opacity: 0.85 }));
    eggShell.scale.set(0.88, 1.15, 0.88); eggShell.position.y = 0.35;
    const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 16), C().mat(0xf59e0b));
    yolk.position.y = 0.25;
    const embryo = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), C().mat(0xfb7185));
    embryo.position.set(0.12, 0.38, 0.12);
    const chick = new THREE.Group();
    const cBody = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), C().mat(0xfacc15));
    const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), C().mat(0xfacc15)); cHead.position.set(0.22, 0.45, 0);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 8), C().mat(0xea580c)); beak.rotation.z = -Math.PI / 2; beak.position.set(0.5, 0.44, 0);
    const comb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), C().mat(0xdc2626)); comb.position.set(0.22, 0.72, 0);
    chick.add(cBody, cHead, beak, comb);
    viewer.addToScene(nest, eggShell, yolk, embryo, chick);
    viewer.registerPart('eggCut', eggShell, { label: 'Yumurta Kesiti & Embriyo', desc: 'Tavuk yumurtayla çoğalır. "Kesit" düğmesiyle yumurta içindeki embriyonun gelişimini gözlemleyebilirsin.', pinOffset: new THREE.Vector3(0, 1.2, 0) });
    viewer.registerPart('chickenMain', chick, { label: 'Civciv → Yetişkin Tavuk', desc: 'Kuluçka sonunda civciv yumurtadan çıkar; büyüyerek genç ve yetişkin tavuğa dönüşür.', pinOffset: new THREE.Vector3(0, 0.95, 0) });
    viewer.setCameraView([0, 1.5, 5.4], [0, 0.35, 0]);
    viewer.setDuration(10);
    viewer.setUpdateHandler((p) => {
      if (p < 0.48) {
        eggShell.visible = true; yolk.visible = true; embryo.visible = true; chick.visible = false;
        const t = p / 0.48;
        embryo.scale.setScalar(0.5 + t * 1.45);
      } else {
        eggShell.visible = false; yolk.visible = false; embryo.visible = false; chick.visible = true;
        const t = (p - 0.48) / 0.52;
        chick.scale.setScalar(0.65 + t * 0.85);
        comb.visible = t > 0.45;
        cBody.material.color.setHex(t > 0.55 ? 0xf8fafc : 0xfacc15);
        cHead.material.color.setHex(t > 0.55 ? 0xf8fafc : 0xfacc15);
      }
    });
  }

  function buildCatScene(viewer) {
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.14, 30), C().mat(0xe2e8f0));
    floor.position.y = -0.3;
    const cat = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), C().mat(0xfb923c, { bump: true })); body.scale.set(1.45, 0.88, 0.9);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), C().mat(0xfb923c)); head.position.set(0.62, 0.32, 0);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.25, 8), C().mat(0xea580c)); earL.position.set(0.6, 0.66, 0.16);
    const earR = earL.clone(); earR.position.z = -0.16;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.95, 8), C().mat(0xea580c)); tail.position.set(-0.75, 0.35, 0); tail.rotation.z = 0.65;
    cat.add(body, head, earL, earR, tail);
    viewer.addToScene(floor, cat);
    viewer.registerPart('catMain', cat, { label: 'Kedi (Doğurarak Çoğalma)', desc: 'Kedi memeli bir canlıdır; yavrusunu doğurur ve anne sütüyle besleyip koruyarak büyütür.', pinOffset: new THREE.Vector3(0, 1.05, 0) });
    viewer.setCameraView([0, 1.6, 5.2], [0, 0.2, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      const sc = 0.45 + p * 0.85;
      cat.scale.setScalar(sc);
      cat.position.y = -0.23 + 0.38 * sc;
    });
  }

  function buildTurtleScene(viewer) {
    const sand = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.28, 3.0), C().mat(0xfde68a, { roughness: 0.9 }));
    sand.position.y = -0.18;
    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), C().mat(0xffffff)); egg.position.set(-1.3, 0.05, 0);
    const turtle = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), C().mat(0x166534, { bump: true })); shell.scale.set(1.25, 0.65, 1.0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), C().mat(0x4d7c0f)); head.position.set(0.76, 0.08, 0);
    turtle.add(shell, head);
    viewer.addToScene(sand, egg, turtle);
    viewer.registerPart('turtleMain', turtle, { label: 'Deniz Kaplumbağası (Yumurtayla)', desc: 'Deniz kaplumbağası kumsala yumurta bırakır; yavrular yumurtadan çıkarak gelişimini sürdürür.', pinOffset: new THREE.Vector3(0, 0.8, 0) });
    viewer.setCameraView([0, 1.9, 5.5], [0, 0.15, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      egg.visible = p < 0.25;
      turtle.visible = p >= 0.2;
      const t = (p - 0.2) / 0.8;
      turtle.position.set(-1.1 + t * 2.2, 0.1, 0);
      turtle.scale.setScalar(0.35 + t * 0.85);
    });
  }

  function buildGrowthSimScene(viewer) {
    const res = evaluateGrowth();
    const groundColor = state.pollution === 'var' ? 0x78716c : (state.habitat === 'dusuk' ? 0xa3a3a3 : 0x4ade80);
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.24, 30), C().mat(groundColor));
    ground.position.y = -0.15;
    const sc = 0.55 + (res.score / 100) * 0.72;
    const cat = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 16), C().mat(0xf59e0b)); body.scale.set(1.4, 0.9, 0.9);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), C().mat(0xf59e0b)); head.position.set(0.65, 0.35, 0);
    cat.add(body, head); cat.scale.setScalar(sc); cat.position.y = 0.35 * sc;
    viewer.addToScene(ground, cat);
    viewer.registerPart('gsAnimal', cat, { label: `${res.label} (${res.score}/100)`, desc: 'Beslenme, su, sıcaklık, temiz yaşam alanı ve yavru bakımı sağlıklı gelişimi destekler.', pinOffset: new THREE.Vector3(0, 1.0, 0) });
    viewer.setCameraView([0, 1.8, 5.4], [0, 0.25, 0]);
    viewer.setUpdateHandler(() => {});
  }

  root.YasamViewerCore.registerModule('mod4', {
    id: 'mod4',
    num: 4,
    code: 'FB.6.3.4',
    title: 'Hayvanlarda Üreme, Büyüme ve Gelişme',
    shortTitle: 'Hayvanlarda Gelişme',
    icon: 'fa-solid fa-frog',
    color: 'linear-gradient(135deg,#10b981,#0f766e)',
    desc: 'Kurbağa, kelebek, sivrisinek, tavuk (yumurta kesiti), kedi, kaplumbağa yaşam döngüleri ve gelişim gözlem simülasyonu.',
    submodels: SUBMODELS,
    defaultSubmodel: 'frog',
    state,
    evaluateGrowth,
    loadModel(viewer, subId) {
      viewer.clearScene();
      switch (subId) {
        case 'frog': buildFrogScene(viewer); break;
        case 'butterfly': buildButterflyScene(viewer); break;
        case 'mosquito': buildMosquitoScene(viewer); break;
        case 'chicken': buildChickenScene(viewer); break;
        case 'cat': buildCatScene(viewer); break;
        case 'turtle': buildTurtleScene(viewer); break;
        case 'growth_sim': buildGrowthSimScene(viewer); break;
        default: buildFrogScene(viewer);
      }
    },
    getLearnHtml() {
      return `
        <div class="yl-box">
          <h4 class="yl-box-title"><i class="fa-solid fa-frog"></i> Hayvanlarda Çoğalma ve Başkalaşım (FB.6.3.4)</h4>
          <ul style="font-size:.74rem;line-height:1.48;margin:0;padding-left:16px;">
            <li><b>Yumurtayla Çoğalma:</b> Kurbağa, kelebek, sivrisinek, tavuk, kaplumbağa.</li>
            <li><b>Doğurarak Çoğalma:</b> Kedi gibi memeli canlılar (yavru bakımı belirgindir).</li>
            <li><b>Başkalaşım:</b> Kurbağa, kelebek ve sivrisinek gibi canlıların yaşam döngüsünde geçirdiği köklü yapısal değişimdir. Tavuk, kedi ve kaplumbağa başkalaşım geçirmez.</li>
            <li><b>Gelişim Koşulları:</b> Beslenme, su, sıcaklık, temiz çevre ve yavru bakımı büyümeyi etkiler.</li>
          </ul>
        </div>
      `;
    }
  });
})(window);
