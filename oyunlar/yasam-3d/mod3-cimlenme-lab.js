/**
 * MODÜL 3: SANAL ÇİMLENME LABORATUVARI (FB.6.3.3)
 * 2–4 eşzamanlı 3B deney düzeneği (A, B, C, D) • 1–10 bireysel tohum • 0–14 gün
 * Temsili simülasyon verileri + Çoklu değişken uyarısı + Otomatik tablo/SVG grafik + Yazdırılabilir PDF Deney Raporu
 * Bilimsel kurallar: Karanlıkta çimlenme olur, toprak zorunlu değildir, aşırı su O2 erişimini azaltır, çimlenme ≠ fotosentez.
 */
(function (root) {
  'use strict';

  const C = () => root.YasamViewerCore;

  const PRESETS = {
    su: {
      label: 'Suyun Etkisi (A vs B)',
      question: 'Su miktarı fasulye tohumunun çimlenmesini nasıl etkiler?',
      hypothesis: 'Yeterli su verilen tohumlar çimlenirken, susuz tohumlar çimlenmez.',
      independent: 'Su miktarı',
      controlled: 'Tohum türü (fasulye) ve sayısı (10), sıcaklık (23 °C), oksijen, ışık (aydınlık), ortam (pamuk)',
      materials: '2 şeffaf kap, pamuk, 20 fasulye tohumu, su, damlalık, termometre, cetvel',
      setups: [
        { id: 'A', name: 'Düzenek A (Nemli)', seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' },
        { id: 'B', name: 'Düzenek B (Susuz)', seed: 'fasulye', count: 10, water: 'susuz', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' }
      ]
    },
    isik: {
      label: 'Işığın Etkisi (Aydınlık vs Karanlık)',
      question: 'Işık varlığı tohumun çimlenmesi için gerekli midir?',
      hypothesis: 'Tohumlar hem aydınlıkta hem karanlıkta çimlenebilir; ancak fotosentez için yaprak açılınca ışık gerekir.',
      independent: 'Işık varlığı',
      controlled: 'Tohum türü (fasulye) ve sayısı (10), su (yeterli), sıcaklık (23 °C), oksijen, ortam (pamuk)',
      materials: '2 şeffaf kap, pamuk, 20 fasulye tohumu, su, ışık geçirmeyen kutu/örtü, cetvel',
      setups: [
        { id: 'A', name: 'Düzenek A (Aydınlık)', seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' },
        { id: 'B', name: 'Düzenek B (Karanlık)', seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'karanlik', medium: 'pamuk' }
      ]
    },
    sicaklik: {
      label: 'Sıcaklığın Etkisi (4°C / 23°C / 45°C)',
      question: 'Ortam sıcaklığı tohumun çimlenme oranını nasıl etkiler?',
      hypothesis: 'Uygun sıcaklıkta çimlenme hızlı olur; düşük ve çok yüksek sıcaklıkta yavaşlar veya durur.',
      independent: 'Ortam sıcaklığı',
      controlled: 'Tohum türü (fasulye) ve sayısı (10), su (yeterli), oksijen, ışık (aydınlık), ortam (pamuk)',
      materials: '3 şeffaf kap, pamuk, 30 fasulye tohumu, su, termometre, cetvel',
      setups: [
        { id: 'A', name: 'Düzenek A (23 °C)', seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' },
        { id: 'B', name: 'Düzenek B (4 °C)', seed: 'fasulye', count: 10, water: 'yeterli', temp: 'dusuk', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' },
        { id: 'C', name: 'Düzenek C (45 °C)', seed: 'fasulye', count: 10, water: 'yeterli', temp: 'yuksek', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' }
      ]
    },
    asiri_su: {
      label: 'Aşırı Suyun Etkisi (Nemli vs Aşırı Su)',
      question: 'Aşırı su verilmesi tohumun çimlenmesini nasıl etkiler?',
      hypothesis: 'Aşırı su tohumun oksijen erişimini azaltacağından çimlenmeyi olumsuz etkiler.',
      independent: 'Su miktarı (nemli vs aşırı su)',
      controlled: 'Tohum türü (nohut) ve sayısı (10), sıcaklık (23 °C), oksijen, ışık (aydınlık), ortam (pamuk)',
      materials: '2 şeffaf kap, pamuk, 20 nohut tohumu, su, dereceli kap, cetvel',
      setups: [
        { id: 'A', name: 'Düzenek A (Yeterli Su)', seed: 'nohut', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' },
        { id: 'B', name: 'Düzenek B (Aşırı Su)', seed: 'nohut', count: 10, water: 'asiri', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' }
      ]
    },
    oksijen: {
      label: 'Oksijenin Etkisi (Sanal Koşul)',
      question: 'Oksijen varlığı tohumun çimlenmesi için gerekli midir?',
      hypothesis: 'Yetersiz oksijen (sanal koşul) durumunda tohum su emse bile çimlenme gerçekleşmez.',
      independent: 'Oksijen (sanal koşul)',
      controlled: 'Tohum türü (nohut) ve sayısı (10), su (yeterli), sıcaklık (23 °C), ışık (aydınlık), ortam (pamuk)',
      materials: 'Sanal laboratuvar düzeneği (2 kap), pamuk, 20 nohut tohumu, su, cetvel',
      setups: [
        { id: 'A', name: 'Düzenek A (Yeterli O₂)', seed: 'nohut', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' },
        { id: 'B', name: 'Düzenek B (Sanal Yetersiz O₂)', seed: 'nohut', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yetersiz', light: 'aydinlik', medium: 'pamuk' }
      ]
    },
    ortam: {
      label: 'Pamuk vs Toprak',
      question: 'Tohumun çimlenmesi için toprak zorunlu mudur?',
      hypothesis: 'Su, uygun sıcaklık ve oksijen sağlandığında tohum pamukta da çimlenebilir.',
      independent: 'Yetiştirme ortamı (pamuk / toprak)',
      controlled: 'Tohum türü (mercimek) ve sayısı (10), su (yeterli), sıcaklık (23 °C), oksijen, ışık (aydınlık)',
      materials: '2 şeffaf kap, pamuk, toprak, 20 mercimek tohumu, su, cetvel',
      setups: [
        { id: 'A', name: 'Düzenek A (Nemli Pamuk)', seed: 'mercimek', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' },
        { id: 'B', name: 'Düzenek B (Nemli Toprak)', seed: 'mercimek', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'toprak' }
      ]
    }
  };

  // Sabit deterministik tohum bireysel gecikmeleri (0..10 tohum için doğal farklılık)
  const SEED_OFFSETS = [0.0, 0.35, 0.7, 1.05, 1.35, 1.6, 2.05, 2.45, 2.9, 3.6];
  const SEED_COLORS = { fasulye: 0xfef3c7, nohut: 0xe7cba9, mercimek: 0xc2410c };
  const TEMP_LABEL = { dusuk: '4 °C', uygun: '23 °C', yuksek: '45 °C' };
  const WATER_LABEL = { susuz: 'Susuz', yeterli: 'Yeterli su', asiri: 'Aşırı su' };
  const LIGHT_LABEL = { aydinlik: 'Aydınlık', karanlik: 'Karanlık' };
  const OX_LABEL = { yeterli: 'Yeterli', yetersiz: 'Yetersiz' };
  const MED_LABEL = { pamuk: 'Pamuk', toprak: 'Toprak' };
  const SEED_LABEL = { fasulye: 'Fasulye', nohut: 'Nohut', mercimek: 'Mercimek' };

  const state = {
    activeCount: 2,
    day: 4,
    chartType: 'line',
    setups: [
      { id: 'A', name: 'Düzenek A', seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' },
      { id: 'B', name: 'Düzenek B', seed: 'fasulye', count: 10, water: 'susuz', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' },
      { id: 'C', name: 'Düzenek C', seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'karanlik', medium: 'pamuk' },
      { id: 'D', name: 'Düzenek D', seed: 'fasulye', count: 10, water: 'asiri', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'toprak' }
    ],
    report: {
      question: 'Su miktarı fasulye tohumunun çimlenmesini nasıl etkiler?',
      hypothesis: 'Yeterli su verilen fasulye tohumları çimlenir; susuz ortamda çimlenme gerçekleşmez.',
      materials: 'Şeffaf kap, pamuk, fasulye tohumu, su, damlalık, termometre, cetvel',
      independent: 'Su miktarı',
      dependent: 'Çimlenen tohum sayısı ve kök/sürgün uzunluğu',
      controlled: 'Tohum türü ve sayısı, sıcaklık (23 °C), oksijen, ışık, ortam',
      results: '',
      conclusion: '',
      hypStatus: 'Desteklendi'
    }
  };

  function getActiveSetups() {
    return state.setups.slice(0, state.activeCount);
  }

  function evaluateSeedDay(cfg, seedIdx, day) {
    // Bilimsel çimlenme modeli (temsili simülasyon verileri)
    if (cfg.water === 'susuz') {
      return { germinated: false, stage: 0, swell: 1.0, rootCm: 0, shootCm: 0, leafColor: 0x22c55e };
    }
    if (cfg.oxygen === 'yetersiz') {
      // Su varsa tohum fiziksel olarak su emip şişebilir (imbibisyon), ancak oksijen yetersizliği nedeniyle çimlenemez.
      const sw = Math.min(1.22, 1 + Math.max(0, day) * 0.06);
      return { germinated: false, stage: sw > 1.08 ? 1 : 0, swell: sw, rootCm: 0, shootCm: 0, leafColor: 0x22c55e };
    }
    let rate = 1.0;
    let maxGermFrac = 1.0;
    if (cfg.water === 'asiri') { rate *= 0.42; maxGermFrac = 0.25; } // Aşırı su O2 erişimini azaltır!
    if (cfg.temp === 'dusuk') { rate *= 0.22; maxGermFrac = 0.2; }
    if (cfg.temp === 'yuksek') { rate *= 0.15; maxGermFrac = 0.1; }
    if (cfg.seed === 'mercimek') rate *= 1.12;
    if (cfg.seed === 'nohut') rate *= 0.96;

    // 4. günde optimal koşullarda ~6/10 çimlenme, 7. günde ~9-10/10
    const startDay = 1.8 + SEED_OFFSETS[seedIdx % SEED_OFFSETS.length];
    const effectiveMaxCount = Math.max(0, Math.round(cfg.count * maxGermFrac));
    const canEverGerminate = seedIdx < effectiveMaxCount;
    const adjDay = day * rate;

    if (!canEverGerminate && cfg.water === 'asiri' && day >= 4) {
      return { germinated: false, stage: 1, swell: 1.24, rootCm: 0, shootCm: 0, leafColor: 0x78716c };
    }
    if (!canEverGerminate || adjDay < startDay * 0.45) {
      const sw = cfg.water === 'yeterli' || cfg.water === 'asiri' ? Math.min(1.22, 1 + Math.max(0, day) * 0.06) : 1.0;
      return { germinated: false, stage: sw > 1.08 ? 1 : 0, swell: sw, rootCm: 0, shootCm: 0, leafColor: 0x22c55e };
    }
    const elapsed = adjDay - startDay;
    if (elapsed < 0) {
      return { germinated: false, stage: 2, swell: 1.26, rootCm: 0, shootCm: 0, leafColor: 0x22c55e };
    }
    // Karanlıkta tohum ÇİMLENİR; yapraklar açıldıktan sonra klorofil az olduğu için sürgün daha uzun/soluk olur (etiolasyon)
    const etiolation = cfg.light === 'karanlik' ? 1.28 : 1.0;
    const rootCm = +Math.min(9.5, (0.45 + elapsed * 0.85)).toFixed(1);
    const shootCm = elapsed > 1.3 ? +Math.min(12.5, (elapsed - 1.3) * 0.95 * etiolation).toFixed(1) : 0;
    const stage = shootCm > 2.2 ? 6 : (shootCm > 0.3 ? 5 : (rootCm > 1.5 ? 4 : 3));
    const leafColor = cfg.light === 'karanlik' ? 0xfde047 : 0x16a34a;
    return { germinated: true, stage, swell: 1.28, rootCm, shootCm, leafColor };
  }

  function simulateSetupAtDay(cfg, day) {
    let germ = 0, rootSum = 0, shootSum = 0;
    const seeds = [];
    for (let i = 0; i < cfg.count; i++) {
      const s = evaluateSeedDay(cfg, i, day);
      seeds.push(s);
      if (s.germinated) { germ++; rootSum += s.rootCm; shootSum += s.shootCm; }
    }
    const pct = cfg.count > 0 ? Math.round((germ / cfg.count) * 100) : 0;
    const avgRoot = germ > 0 ? +(rootSum / germ).toFixed(1) : 0;
    const avgShoot = germ > 0 ? +(shootSum / germ).toFixed(1) : 0;
    let note = 'Uygun koşullarda çimlenme sürüyor.';
    if (cfg.water === 'susuz') note = 'Su olmadığından tohumlar şişemedi ve çimlenmedi.';
    else if (cfg.oxygen === 'yetersiz') note = 'Sanal koşul: Yetersiz oksijen nedeniyle çimlenme gerçekleşmedi.';
    else if (cfg.water === 'asiri') note = 'Aşırı su tohumların oksijen erişimini azalttı.';
    else if (cfg.temp === 'dusuk') note = 'Düşük sıcaklık (4 °C) çimlenmeyi büyük ölçüde yavaşlattı.';
    else if (cfg.temp === 'yuksek') note = 'Çok yüksek sıcaklık (45 °C) çimlenmeyi büyük ölçüde engelledi.';
    else if (cfg.light === 'karanlik' && germ > 0) note = 'Karanlıkta çimlenme GERÇEKLEŞTİ! (Çimlenme için ışık şart değil; yapraklar açıldıktan sonra fotosentez için ışık gerekir.)';
    else if (cfg.medium === 'pamuk' && germ > 0) note = 'Toprak olmadan nemli pamukta çimlenme gerçekleşti.';
    return { germ, pct, avgRoot, avgShoot, note, seeds };
  }

  function detectMultiVariableWarning() {
    const active = getActiveSetups();
    if (active.length < 2) return null;
    const a = active[0];
    const diffKeys = new Set();
    const labels = { seed: 'Tohum türü', count: 'Tohum sayısı', water: 'Su miktarı', temp: 'Sıcaklık', oxygen: 'Oksijen', light: 'Işık', medium: 'Ortam' };
    for (let i = 1; i < active.length; i++) {
      const b = active[i];
      Object.keys(labels).forEach((k) => {
        if (String(a[k]) !== String(b[k])) diffKeys.add(labels[k]);
      });
    }
    if (diffKeys.size > 1) {
      return `⚠️ Kontrollü Deney Uyarısı: Karşılaştırılan düzenekler arasında birden fazla bağımsız değişken (${Array.from(diffKeys).join(', ')}) değiştirildi. Tek bir faktörün etkisini belirlemek için yalnızca 1 değişkeni değiştirip diğerlerini sabit tutmalısınız!`;
    }
    return null;
  }

  function buildGerminationScene(viewer) {
    const active = getActiveSetups();
    const bench = new THREE.Mesh(new THREE.BoxGeometry(Math.max(5.8, active.length * 2.15 + 1.2), 0.22, 2.8), C().mat(0xf1f5f9, { roughness: 0.6 }));
    bench.position.y = -0.11;
    viewer.addToScene(bench);

    // 3B Cetvel
    const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.04), C().mat(0xfbbf24, { roughness: 0.45 }));
    ruler.position.set(-Math.max(2.6, active.length * 1.0), 0.95, 0.95);
    viewer.addToScene(ruler);

    const spacing = active.length === 4 ? 1.85 : (active.length === 3 ? 2.15 : 2.5);
    active.forEach((cfg, sIdx) => {
      const res = simulateSetupAtDay(cfg, state.day);
      const x = (sIdx - (active.length - 1) / 2) * spacing;
      const jarGrp = new THREE.Group();
      jarGrp.position.set(x, 0, 0);

      // Şeffaf deney kabı
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.45, 24, 1, true), C().mat(0xe0f2fe, { transparent: true, opacity: 0.3, roughness: 0.1, doubleSide: true }));
      glass.position.y = 0.725;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.03, 10, 28), C().mat(0xbae6fd));
      rim.rotation.x = Math.PI / 2; rim.position.y = 1.45;
      jarGrp.add(glass, rim);
      viewer.registerShell(glass, 0.32, true);

      // Ortam (Pamuk veya Toprak)
      const isSoil = cfg.medium === 'toprak';
      const medMat = new THREE.MeshStandardMaterial({
        map: isSoil ? C().getSoilTexture() : C().getCottonTexture(),
        color: cfg.water === 'susuz' ? (isSoil ? 0xa8a29e : 0xffffff) : (cfg.water === 'asiri' ? 0x3b82f6 : (isSoil ? 0x5c4033 : 0xdbeafe)),
        roughness: 0.9,
        transparent: true,
        opacity: isSoil ? 0.8 : 0.75
      });
      const medH = cfg.water === 'asiri' ? 0.75 : 0.48;
      const medium = new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.69, medH, 20), medMat);
      medium.position.y = medH / 2 + 0.02;
      jarGrp.add(medium);
      viewer.registerShell(medium, isSoil ? 0.82 : 0.76, true);

      // Aşırı su katmanı
      if (cfg.water === 'asiri') {
        const waterLayer = new THREE.Mesh(new THREE.CylinderGeometry(0.695, 0.695, 0.55, 20), C().mat(0x0ea5e9, { transparent: true, opacity: 0.38, roughness: 0.1 }));
        waterLayer.position.y = 0.68;
        jarGrp.add(waterLayer);
      }

      // Karanlık örtüsü (yarı saydam görsel gösterim)
      if (cfg.light === 'karanlik') {
        const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.85, 20, 1, true), C().mat(0x1e293b, { transparent: true, opacity: 0.32, doubleSide: true }));
        hood.position.y = 0.92;
        jarGrp.add(hood);
      }

      // Bireysel 3B Tohumlar (1..10)
      res.seeds.forEach((sd, i) => {
        const angle = (i / Math.max(cfg.count, 1)) * Math.PI * 2;
        const rad = cfg.count === 1 ? 0 : 0.36;
        const sx = Math.cos(angle) * rad, sz = Math.sin(angle) * rad;
        const sg = new THREE.Group();
        sg.position.set(sx, 0.48, sz);
        const seedMesh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), C().mat(SEED_COLORS[cfg.seed] || 0xfef3c7, { roughness: 0.55 }));
        seedMesh.scale.set(1.25 * sd.swell, 0.82 * sd.swell, 0.72 * sd.swell);
        sg.add(seedMesh);
        if (sd.germinated && sd.rootCm > 0) {
          const rLen = Math.min(0.42, sd.rootCm * 0.08);
          const rootM = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.008, rLen, 6), C().mat(0xf5f5f4));
          rootM.position.y = -rLen / 2;
          sg.add(rootM);
        }
        if (sd.germinated && sd.shootCm > 0) {
          const shLen = Math.min(1.15, sd.shootCm * 0.14);
          const shootM = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, shLen, 6), C().mat(sd.leafColor));
          shootM.position.y = shLen / 2 + 0.04;
          sg.add(shootM);
          if (sd.stage >= 6) {
            const lf1 = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), C().mat(sd.leafColor));
            lf1.scale.set(1.3, 0.18, 0.75); lf1.position.set(0.09, shLen + 0.05, 0);
            const lf2 = lf1.clone(); lf2.position.x = -0.09;
            sg.add(lf1, lf2);
          }
        }
        jarGrp.add(sg);
      });

      // Termometre
      const tColor = cfg.temp === 'dusuk' ? 0x38bdf8 : (cfg.temp === 'yuksek' ? 0xef4444 : 0x10b981);
      const therm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.0, 10), C().mat(0xf8fafc));
      therm.position.set(0.68, 1.25, 0.48);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), C().mat(tColor));
      bulb.position.set(0.68, 0.75, 0.48);
      jarGrp.add(therm, bulb);

      viewer.addToScene(jarGrp);
      viewer.registerPart('jar_' + cfg.id, jarGrp, {
        label: `${cfg.id}: ${res.germ}/${cfg.count} (%${res.pct})`,
        desc: `${cfg.name} · ${TEMP_LABEL[cfg.temp]} · ${MED_LABEL[cfg.medium]} · Su: ${WATER_LABEL[cfg.water]} · Işık: ${LIGHT_LABEL[cfg.light]} · O₂: ${OX_LABEL[cfg.oxygen]} (sanal) · ${res.note}`,
        pinOffset: new THREE.Vector3(0, 2.05, 0)
      });
    });

    viewer.setCameraView([0, 2.45, Math.max(5.9, active.length * 1.45 + 2.5)], [0, 0.75, 0]);
    viewer.setUpdateHandler(() => {});
  }

  function renderChartsSvg() {
    const active = getActiveSetups();
    const colors = ['#1e3a8a', '#dc2626', '#059669', '#d97706'];
    const w = 360, h = 155, pl = 34, pb = 24, pt = 14, pr = 12;
    const cw = w - pl - pr, ch = h - pt - pb;

    if (state.chartType === 'bar') {
      const bw = Math.min(48, cw / Math.max(active.length, 1) - 14);
      const bars = active.map((cfg, i) => {
        const res = simulateSetupAtDay(cfg, state.day);
        const bh = (res.pct / 100) * ch;
        const bx = pl + (i + 0.5) * (cw / active.length) - bw / 2;
        const by = pt + ch - bh;
        return `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="${colors[i % 4]}" /><text x="${bx + bw / 2}" y="${Math.max(12, by - 4)}" font-size="10" font-weight="800" text-anchor="middle" fill="${colors[i % 4]}">%${res.pct}</text><text x="${bx + bw / 2}" y="${h - 7}" font-size="10" font-weight="800" text-anchor="middle" fill="#334155">${cfg.id}</text>`;
      }).join('');
      return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;background:#fff;border:1px solid #cbd5e1;border-radius:10px;"><line x1="${pl}" y1="${pt}" x2="${pl}" y2="${pt + ch}" stroke="#64748b"/><line x1="${pl}" y1="${pt + ch}" x2="${w - pr}" y2="${pt + ch}" stroke="#64748b"/><text x="6" y="${pt + 8}" font-size="9" fill="#475569">100%</text><text x="12" y="${pt + ch}" font-size="9" fill="#475569">0%</text>${bars}</svg>`;
    }

    const lines = active.map((cfg, i) => {
      const pts = [];
      for (let d = 0; d <= 14; d++) {
        const res = simulateSetupAtDay(cfg, d);
        pts.push(`${pl + (d / 14) * cw},${pt + ch - (res.pct / 100) * ch}`);
      }
      return `<polyline fill="none" stroke="${colors[i % 4]}" stroke-width="2.5" points="${pts.join(' ')}" />`;
    }).join('');
    const dayX = pl + (state.day / 14) * cw;
    const diffKeys = ['water', 'temp', 'light', 'oxygen', 'medium', 'seed', 'count'].filter((k) => new Set(active.map((c) => String(c[k]))).size > 1);
    const fmtCond = (c) => {
      if (!diffKeys.length) return `${WATER_LABEL[c.water]}, ${TEMP_LABEL[c.temp]}`;
      return diffKeys.map((k) => {
        if (k === 'water') return WATER_LABEL[c.water];
        if (k === 'temp') return TEMP_LABEL[c.temp];
        if (k === 'light') return LIGHT_LABEL[c.light];
        if (k === 'oxygen') return `O₂: ${OX_LABEL[c.oxygen]}`;
        if (k === 'medium') return MED_LABEL[c.medium];
        if (k === 'seed') return SEED_LABEL[c.seed];
        return `${c.count} tohum`;
      }).join(', ');
    };
    const legend = active.map((c, i) => `<span style="color:${colors[i % 4]};font-weight:800;font-size:.68rem;margin-right:8px;">● ${c.id} (${fmtCond(c)})</span>`).join('');
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;background:#fff;border:1px solid #cbd5e1;border-radius:10px;"><line x1="${pl}" y1="${pt}" x2="${pl}" y2="${pt + ch}" stroke="#64748b"/><line x1="${pl}" y1="${pt + ch}" x2="${w - pr}" y2="${pt + ch}" stroke="#64748b"/><line x1="${dayX}" y1="${pt}" x2="${dayX}" y2="${pt + ch}" stroke="#94a3b8" stroke-dasharray="4 3"/><text x="6" y="${pt + 8}" font-size="9" fill="#475569">100%</text><text x="12" y="${pt + ch}" font-size="9" fill="#475569">0%</text><text x="${pl}" y="${h - 6}" font-size="9" fill="#475569">0. gün</text><text x="${w - pr - 28}" y="${h - 6}" font-size="9" fill="#475569">14. gün</text>${lines}</svg><div style="margin-top:4px;">${legend}</div>`;
  }

  function buildPrintableReportHtml() {
    const active = getActiveSetups();
    const rows = active.map((c) => {
      const r = simulateSetupAtDay(c, state.day);
      return `<tr><td>${c.name}</td><td>${SEED_LABEL[c.seed]} (${c.count})</td><td>${WATER_LABEL[c.water]} / ${TEMP_LABEL[c.temp]} / ${LIGHT_LABEL[c.light]} / O₂: ${OX_LABEL[c.oxygen]} / ${MED_LABEL[c.medium]}</td><td>${r.germ}/${c.count} (%${r.pct})</td><td>${r.avgRoot} cm</td><td>${r.avgShoot} cm</td><td>${r.note}</td></tr>`;
    }).join('');
    return `
      <h1>Rotalı Fenci · 6. Sınıf 3. Ünite Çimlenme Laboratuvarı Deney Raporu</h1>
      <p style="font-size:11px;color:#475569;"><b>Not:</b> Tablo ve grafik değerleri <b>Temsili Simülasyon Verileri</b>dir; gerçek laboratuvar ölçümü yerine geçmez. · Gün: <b>${state.day}. gün</b></p>
      <table>
        <tr><th>Araştırma Sorusu</th><td>${state.report.question}</td></tr>
        <tr><th>Hipotezim</th><td>${state.report.hypothesis}</td></tr>
        <tr><th>Malzemeler</th><td>${state.report.materials}</td></tr>
        <tr><th>Bağımsız Değişken</th><td>${state.report.independent}</td></tr>
        <tr><th>Bağımlı Değişken</th><td>${state.report.dependent}</td></tr>
        <tr><th>Kontrol Edilen Değişkenler</th><td>${state.report.controlled}</td></tr>
        <tr><th>Deney Sonuçlarım</th><td>${state.report.results || '(Öğrenci gözlemi eklenmedi)'}</td></tr>
        <tr><th>Bilimsel Çıkarımım</th><td>${state.report.conclusion || '(Öğrenci çıkarımı eklenmedi)'}</td></tr>
        <tr><th>Hipotez Durumu</th><td>${state.report.hypStatus}</td></tr>
      </table>
      <h3>Temsili Gözlem Tablosu (${state.day}. Gün)</h3>
      <table><tr><th>Düzenek</th><th>Tohum</th><th>Koşullar</th><th>Çimlenme</th><th>Ort. Kök</th><th>Ort. Sürgün</th><th>Gözlem Notu</th></tr>${rows}</table>
      ${renderChartsSvg()}
    `;
  }

  root.YasamViewerCore.registerModule('mod3', {
    id: 'mod3',
    num: 3,
    code: 'FB.6.3.3',
    title: 'Sanal Çimlenme Laboratuvarı',
    shortTitle: 'Çimlenme Lab',
    icon: 'fa-solid fa-flask-vial',
    color: 'linear-gradient(135deg,#d97706,#059669)',
    desc: '2–4 eşzamanlı 3B deney düzeneği, değişken kontrolü, çoklu değişken uyarısı, grafik ve yazdırılabilir deney raporu.',
    submodels: Object.entries(PRESETS).map(([id, p]) => ({ id, group: 'Hazır Deney', label: p.label, stages: ['0–14 Gün Simülasyonu'] })),
    defaultSubmodel: 'su',
    state,
    presets: PRESETS,
    simulateSetupAtDay,
    evaluateSeedDay,
    detectMultiVariableWarning,
    renderChartsSvg,
    buildPrintableReportHtml,
    applyPreset(presetId) {
      const p = PRESETS[presetId];
      if (!p) return;
      state.activeCount = p.setups.length;
      p.setups.forEach((s, i) => { state.setups[i] = { ...s }; });
      state.report.question = p.question;
      state.report.hypothesis = p.hypothesis;
      state.report.independent = p.independent;
      if (p.controlled) state.report.controlled = p.controlled;
      if (p.materials) state.report.materials = p.materials;
    },
    loadModel(viewer) {
      viewer.clearScene();
      buildGerminationScene(viewer);
    },
    getLearnHtml() {
      return `
        <div class="yl-box">
          <h4 class="yl-box-title"><i class="fa-solid fa-seedling"></i> Tohumun Çimlenmesine Etki Eden Faktörler (FB.6.3.3)</h4>
          <ul style="font-size:.74rem;line-height:1.48;margin:0;padding-left:16px;">
            <li><b>Temel Şartlar (SOS):</b> <b>S</b>u (nem), <b>O</b>ksijen ve uygun <b>S</b>ıcaklık.</li>
            <li><b>Işık ve Toprak:</b> Çimlenme için <b>şart değildir</b>! Fasulye tohumu karanlıkta ve nemli pamukta çimlenebilir.</li>
            <li><b>Çimlenme ≠ Fotosentez:</b> İlk yeşil yapraklar açıldıktan sonra besin üretimi (fotosentez) için ışık gerekir.</li>
            <li><b>Aşırı Su:</b> Toprak/pamuktaki hava boşluklarını doldurup oksijen erişimini azaltır.</li>
          </ul>
        </div>
        <div class="yl-alert yl-alert-info"><b>Güvenli Sanal Koşul Notu:</b> Oksijen faktörü bu simülasyonda yalnızca sanal deney koşulu olarak modellenir. Fiziksel deneylerde tehlikeli/yanıltıcı oksijensiz düzenek kurulmamalıdır.</div>
      `;
    }
  });
})(window);
