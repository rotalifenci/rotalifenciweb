/**
 * MODÜL 3: İÇ SALGI BEZLERİ (FB.6.3.7)
 * 3.1 Bütün Vücut İç Salgı Bezleri (Dişi / Erkek anatomik geçiş)
 * 3.2 Hipofiz Bezi • 3.3 Tiroit Bezi • 3.4 Böbrek Üstü Bezleri (böbreklerden ayrı!)
 * 3.5 Pankreas (midenin arkasında, karaciğer/damar/hücre ilişkisi) • 3.6 Eşeysel Bezler
 */
(function (root) {
  'use strict';

  const C = () => root.DenetleyiciViewerCore;

  const SUBMODELS = [
    { id: 'full_endocrine', label: '3.1 Bütün Vücut İç Salgı Bezleri', stages: ['1. Bezler İncelenir', '2. Hormon Kana Verilir', '3. Hedef Dokuya Ulaşır'] },
    { id: 'pituitary', label: '3.2 Hipofiz Bezi', stages: ['1. Salgı Uyarısı', '2. Büyüme Hormonu Kana Verilir', '3. Kemik/Doku Desteği'] },
    { id: 'thyroid', label: '3.3 Tiroit Bezi', stages: ['1. Tiroksin Salgılanır', '2. Kanla Taşınır', '3. Hücre Enerji Uyumu'] },
    { id: 'adrenal', label: '3.4 Böbrek Üstü Bezleri', stages: ['1. Uyarı Gelir', '2. Adrenalin Salgılanır', '3. Vücut Hazırlanır'] },
    { id: 'pancreas', label: '3.5 Pankreas', stages: ['1. Kan Şekeri Değişir', '2. İnsülin / Glukagon', '3. Dengeye Yaklaşır'] },
    { id: 'gonads', label: '3.6 Eşeysel Bezler', stages: ['1. Hipofiz Desteği', '2. Hormon Salgısı', '3. Ergenlik & Gelişim'] }
  ];

  const state = {
    sex: 'female' // female | male
  };

  function createEndocrineOrgans(sex) {
    const pituitary = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 14), C().mat(0x9333ea, { emissive: 0x7c3aed, emissiveIntensity: 0.35 }));
    pituitary.position.set(0, 2.27, 0.04);

    // Butterfly-shaped thyroid at front of neck
    const thyroid = new THREE.Group();
    const tL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), C().mat(0xf97316, { bump: true }));
    tL.scale.set(0.75, 1.35, 0.65); tL.position.set(-0.08, 0, 0);
    const tR = tL.clone(); tR.position.x = 0.08;
    const isth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.06), C().mat(0xf97316));
    thyroid.add(tL, tR, isth);
    thyroid.position.set(0, 1.78, 0.14);

    // Kidneys (SEPARATE visual reference organs) + Adrenal glands on top
    const kidneys = new THREE.Group();
    const kMat = C().mat(0x991b1b, { transparent: true, opacity: 0.65, bump: true });
    [-0.22, 0.22].forEach((x) => {
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), kMat);
      k.scale.set(0.78, 1.32, 0.65); k.position.set(x, 0.36, -0.05);
      kidneys.add(k);
    });

    const adrenals = new THREE.Group();
    [-0.22, 0.22].forEach((x) => {
      const ad = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.1, 12), C().mat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.3 }));
      ad.position.set(x, 0.54, -0.04);
      adrenals.add(ad);
    });

    // Pancreas (behind semi-transparent stomach)
    const stomach = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), C().mat(0xfca5a5, { transparent: true, opacity: 0.32, depthWrite: false }));
    stomach.scale.set(1.1, 0.9, 0.72); stomach.position.set(0.14, 0.62, 0.12);

    const pancreas = new THREE.Group();
    const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), C().mat(0xfacc15, { bump: true }));
    pHead.scale.set(1.1, 0.9, 0.75); pHead.position.set(-0.08, 0, 0);
    const pBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 0.34, 12), C().mat(0xfacc15, { bump: true }));
    pBody.rotation.z = Math.PI / 2.2; pBody.position.set(0.09, 0.03, 0);
    pancreas.add(pHead, pBody);
    pancreas.position.set(0.02, 0.56, -0.02);

    // Gonads (Female: ovaries / Male: testes — respectful schematic models)
    const gonads = new THREE.Group();
    const gMat = C().mat(0x10b981, { emissive: 0x059669, emissiveIntensity: 0.28 });
    if (sex === 'female') {
      [-0.22, 0.22].forEach((x) => {
        const ov = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), gMat);
        ov.scale.set(1.15, 0.82, 0.75); ov.position.set(x, -0.1, 0.04);
        gonads.add(ov);
      });
    } else {
      [-0.1, 0.1].forEach((x) => {
        const ts = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), gMat);
        ts.scale.set(0.88, 1.18, 0.82); ts.position.set(x, -0.34, 0.08);
        gonads.add(ts);
      });
    }

    return { pituitary, thyroid, kidneys, adrenals, stomach, pancreas, gonads };
  }

  function registerAllGlands(viewer, g, sex) {
    viewer.registerPart('pituitary', g.pituitary, {
      label: 'Hipofiz Bezi',
      location: 'Beynin alt kısmı',
      hormone: 'Büyüme hormonu (ve diğer düzenleyici hormonlar)',
      role: 'Büyüme ve gelişmeyi destekler; bazı iç salgı bezlerinin çalışmalarını düzenler ve sinir sistemiyle hormonal düzenleme arasında bağlantı görevini üstlenir.',
      example: 'Çocukluktan yetişkinliğe boy ve kemik gelişimine katkı',
      note: 'Büyüme birkaç saniyede gerçekleşmez ve yalnızca büyüme hormonuna bağlı değildir.',
      pinOffset: new THREE.Vector3(0.45, 0.2, 0.08)
    });
    viewer.registerPart('thyroid', g.thyroid, {
      label: 'Tiroit Bezi',
      location: 'Boynun ön bölümü',
      hormone: 'Tiroksin',
      role: 'Enerji kullanımının ve metabolizmanın düzenlenmesine katkı sağlar; büyüme ve gelişmeyi destekler.',
      example: 'Hücrelerin enerji kullanım hızının dengede tutulması',
      pinOffset: new THREE.Vector3(-0.48, 0.05, 0.15)
    });
    viewer.registerPart('adrenals', g.adrenals, {
      label: 'Böbrek Üstü Bezleri',
      location: 'Her iki böbreğin üst kısmı',
      hormone: 'Adrenalin',
      role: 'Ani korku ve heyecana uyum sağlar; vücudu tepki vermeye hazırlar, kalp atışı ve solunumun hızlanmasına katkı sağlar.',
      example: 'Ani bir seste irkilme veya spor yarışında heyecanlanma',
      note: 'Böbrek üstü bezleri ile böbrekler aynı organ değildir! Böbrek üstünde yer alan ayrı bezlerdir.',
      pinOffset: new THREE.Vector3(0.5, 0.15, 0.08)
    });
    viewer.registerPart('pancreas', g.pancreas, {
      label: 'Pankreas',
      location: 'Midenin arka kısmı',
      hormone: 'İnsülin ve Glukagon',
      role: 'İnsülin kan şekerini azaltmaya, glukagon ise yükseltmeye katkı sağlar.',
      example: 'Yemek sonrası ve öğünler arası kan şekeri dengesi',
      pinOffset: new THREE.Vector3(-0.46, -0.04, 0.15)
    });
    viewer.registerPart('gonads', g.gonads, {
      label: sex === 'female' ? 'Yumurtalıklar (Dişi)' : 'Testisler (Erkek)',
      location: sex === 'female' ? 'Karın alt boşluğu (iki adet)' : 'Alt karın / leğen bölgesi (iki adet, şematik)',
      hormone: sex === 'female' ? 'Östrojen' : 'Testosteron',
      role: 'Ergenlik dönemindeki bedensel değişimlere katkı sağlar; üreme sisteminin gelişimini düzenler ve destekler.',
      example: 'Ergenlikte ses, boy ve vücut yapısındaki doğal değişimler',
      note: 'Bilimsel, eğitim amaçlı ve mahremiyete saygılı şematik modeldir.',
      pinOffset: new THREE.Vector3(0.45, -0.08, 0.12)
    });
  }

  function buildFullEndocrineScene(viewer) {
    const body = C().createHumanBodyShell({ opacity: 0.24 });
    viewer.addToScene(body);
    viewer.registerShell(body, 0.26);

    const g = createEndocrineOrgans(state.sex);
    viewer.addToScene(g.pituitary); viewer.addToScene(g.thyroid);
    viewer.addToScene(g.kidneys); viewer.addToScene(g.adrenals);
    viewer.addToScene(g.stomach); viewer.addToScene(g.pancreas);
    viewer.addToScene(g.gonads);
    registerAllGlands(viewer, g, state.sex);

    // Subtle blood vessel carrying hormones
    const vesselCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.25, 0.02), new THREE.Vector3(0.05, 1.5, 0.05), new THREE.Vector3(0.02, 0.55, 0.02), new THREE.Vector3(0, -0.25, 0.04)]);
    viewer.addToScene(new THREE.Mesh(new THREE.TubeGeometry(vesselCurve, 24, 0.022, 8, false), C().mat(0xfb7185, { transparent: true, opacity: 0.45 })));
    const p1 = C().createSignalPulses(vesselCurve, 0x9333ea, 2, 0.036);
    const p2 = C().createSignalPulses(vesselCurve, 0x0ea5e9, 2, 0.032);
    viewer.addToScene(p1.group); viewer.addToScene(p2.group);

    viewer.setCameraView([0, 0.85, 6.2], [0, 0.8, 0]);
    viewer.setDuration(7);
    viewer.setUpdateHandler((p) => { p1.update(p, false); p2.update(p + 0.35, true); });
  }

  function buildPituitaryFocus(viewer) {
    const body = C().createHumanBodyShell({ opacity: 0.2 });
    const g = createEndocrineOrgans(state.sex);
    const brainHint = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), C().mat(0xfda4af, { transparent: true, opacity: 0.45, gyri: true }));
    brainHint.scale.set(0.88, 0.85, 1.15); brainHint.position.set(0, 2.46, 0);
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 12), C().mat(0xf3efe4, { map: C().getBoneTexture() }));
    bone.position.set(-0.26, -0.95, 0);
    const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.25, 0.04), new THREE.Vector3(-0.08, 1.15, 0.06), new THREE.Vector3(-0.26, -0.5, 0.04)]);
    const vessel = new THREE.Mesh(new THREE.TubeGeometry(cv, 22, 0.025, 8, false), C().mat(0xf43f5e, { transparent: true, opacity: 0.5 }));
    const pulse = C().createSignalPulses(cv, 0x9333ea, 4, 0.052);
    // Scale a shared rig so head/brain/pituitary/bone stay aligned while only skin shell fades
    const rig = new THREE.Group();
    rig.add(body, g.pituitary, brainHint, bone, vessel, pulse.group);
    viewer.addToScene(rig); viewer.registerShell(body, 0.22);
    registerAllGlands(viewer, { pituitary: g.pituitary, thyroid: new THREE.Group(), adrenals: new THREE.Group(), pancreas: new THREE.Group(), gonads: new THREE.Group() }, state.sex);
    viewer.setCameraView([0.6, 0.8, 6.2], [0, 0.55, 0]);
    viewer.setDuration(7);
    viewer.setUpdateHandler((p) => {
      pulse.update(p, false);
      const sc = 0.82 + p * 0.24;
      rig.scale.setScalar(sc);
      rig.position.y = -(1 - sc) * 1.4;
    });
  }

  function buildThyroidFocus(viewer) {
    const g = createEndocrineOrgans(state.sex);
    g.thyroid.position.set(-0.9, 0.15, 0); g.thyroid.scale.setScalar(3.2);
    const cellGrp = new THREE.Group();
    const cells = [];
    for (let i = 0; i < 4; i++) {
      const cell = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), C().mat(0x38bdf8, { emissive: 0xf97316, emissiveIntensity: 0.15 }));
      cell.position.set(1.25 + (i % 2) * 0.65, -0.15 + Math.floor(i / 2) * 0.68, 0);
      cellGrp.add(cell); cells.push(cell);
    }
    const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.6, 0.15, 0), new THREE.Vector3(0.3, 0.25, 0.1), new THREE.Vector3(1.4, 0.18, 0)]);
    viewer.addToScene(g.thyroid); viewer.addToScene(cellGrp);
    viewer.addToScene(new THREE.Mesh(new THREE.TubeGeometry(cv, 20, 0.08, 10, false), C().mat(0xfb7185, { transparent: true, opacity: 0.4 })));
    const pulse = C().createSignalPulses(cv, 0xf97316, 4, 0.068);
    viewer.addToScene(pulse.group);
    viewer.registerPart('thyroidBig', g.thyroid, { label: 'Tiroit Bezi (Tiroksin)', location: 'Boynun ön bölümü', role: 'Enerji kullanımı ve metabolizmanın düzenlenmesine katkı sağlar; büyüme ve gelişmeyi destekler.', pinOffset: new THREE.Vector3(0, 0.72, 0) });
    viewer.registerPart('thyCells', cellGrp, { label: 'Hedef Hücreler (Enerji)', role: 'Tiroksin kan yoluyla hedef hücrelere ulaşarak enerji kullanım düzenlemesine katkı sağlar.', pinOffset: new THREE.Vector3(0, 0.75, 0) });
    viewer.setCameraView([0.3, 0.4, 4.9], [0.25, 0.15, 0]);
    viewer.setDuration(5.5);
    viewer.setUpdateHandler((p) => {
      pulse.update(p, false);
      const act = 0.2 + Math.abs(Math.sin(p * Math.PI * 3)) * 0.45;
      cells.forEach((cl) => { cl.material.emissiveIntensity = act; });
    });
  }

  function buildAdrenalFocus(viewer) {
    const g = createEndocrineOrgans(state.sex);
    g.kidneys.position.set(0, -0.35, 0); g.kidneys.scale.setScalar(2.4);
    g.adrenals.position.set(0, -0.35, 0); g.adrenals.scale.setScalar(2.4);
    viewer.addToScene(g.kidneys); viewer.addToScene(g.adrenals);
    viewer.registerPart('kidRef', g.kidneys, { label: 'Böbrekler (Ayrı Organ)', role: 'Boşaltım sistemi organıdır; böbrek üstü bezleriyle AYNI organ değildir.', pinOffset: new THREE.Vector3(-0.9, -0.1, 0) });
    viewer.registerPart('adBig', g.adrenals, { label: 'Böbrek Üstü Bezleri (Adrenalin)', location: 'Her iki böbreğin üst kısmı', role: 'Ani korku ve heyecana uyum; kalp atışı ve solunumun hızlanmasına katkı.', pinOffset: new THREE.Vector3(0.95, 0.55, 0) });
    viewer.setCameraView([0, 0.55, 4.1], [0, 0.45, 0]);
    viewer.setDuration(4.5);
    viewer.setUpdateHandler((p) => {
      const s = 1 + Math.sin(p * Math.PI * 4) * 0.06;
      g.adrenals.children.forEach((a) => a.scale.setScalar(s));
    });
  }

  function buildPancreasFocus(viewer) {
    const g = createEndocrineOrgans(state.sex);
    g.stomach.position.set(0.28, 0.22, 0.45); g.stomach.scale.set(2.4, 2.0, 1.5);
    g.pancreas.position.set(-0.2, 0.02, -0.08); g.pancreas.scale.setScalar(2.6);
    const liver = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), C().mat(0x7c2d12, { bump: true }));
    liver.scale.set(1.35, 0.72, 0.8); liver.position.set(-0.95, 0.65, 0.1);
    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.7, 14), C().mat(0xdc2626, { transparent: true, opacity: 0.45 }));
    vessel.rotation.z = Math.PI / 2; vessel.position.set(0.15, -0.68, 0.1);
    viewer.addToScene(g.stomach); viewer.addToScene(g.pancreas); viewer.addToScene(liver); viewer.addToScene(vessel);
    viewer.registerPart('pancBig', g.pancreas, { label: 'Pankreas (İnsülin & Glukagon)', location: 'Midenin arka kısmı', role: 'İnsülin kan şekerini azaltmaya, glukagon yükseltmeye katkı sağlar.', pinOffset: new THREE.Vector3(0, -0.4, 0.15) });
    viewer.registerPart('liverRef', liver, { label: 'Karaciğer', role: 'Fazla glikozun depolanması ve kana glikoz verme sürecinde pankreas hormonlarıyla birlikte çalışır.', pinOffset: new THREE.Vector3(-0.35, 0.45, 0) });
    viewer.registerPart('stomRef', g.stomach, { label: 'Mide (Önünde, Saydam)', role: 'Pankreas midenin arkasında bulunur.', pinOffset: new THREE.Vector3(0.4, 0.55, 0.25) });
    viewer.setCameraView([0, 0.45, 4.4], [0, 0.05, 0]);
    viewer.setDuration(6);
    viewer.setUpdateHandler(() => {});
  }

  function buildGonadsFocus(viewer) {
    const body = C().createHumanBodyShell({ opacity: 0.24 });
    viewer.addToScene(body); viewer.registerShell(body, 0.26);
    const g = createEndocrineOrgans(state.sex);
    viewer.addToScene(g.pituitary); viewer.addToScene(g.gonads);
    const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.25, 0.04), new THREE.Vector3(0, 1.0, 0.04), new THREE.Vector3(0, state.sex === 'female' ? -0.1 : -0.34, 0.06)]);
    viewer.addToScene(new THREE.Mesh(new THREE.TubeGeometry(cv, 20, 0.02, 8, false), C().mat(0x10b981, { transparent: true, opacity: 0.45 })));
    const p = C().createSignalPulses(cv, 0x10b981, 3, 0.045);
    viewer.addToScene(p.group);
    registerAllGlands(viewer, { pituitary: g.pituitary, thyroid: new THREE.Group(), adrenals: new THREE.Group(), pancreas: new THREE.Group(), gonads: g.gonads }, state.sex);
    viewer.setCameraView([0, 0.2, 5.4], [0, 0.25, 0]);
    viewer.setDuration(5);
    viewer.setUpdateHandler((t) => p.update(t, false));
  }

  root.DenetleyiciViewerCore.registerModule('mod3', {
    id: 'mod3',
    num: 3,
    code: 'FB.6.3.7',
    title: 'İç Salgı Bezleri',
    shortTitle: 'İç Salgı Bezleri',
    icon: 'fa-solid fa-dna',
    submodels: SUBMODELS,
    defaultSubmodel: 'full_endocrine',
    state,
    loadModel(viewer, subId) {
      viewer.clearScene();
      switch (subId) {
        case 'pituitary': buildPituitaryFocus(viewer); break;
        case 'thyroid': buildThyroidFocus(viewer); break;
        case 'adrenal': buildAdrenalFocus(viewer); break;
        case 'pancreas': buildPancreasFocus(viewer); break;
        case 'gonads': buildGonadsFocus(viewer); break;
        default: buildFullEndocrineScene(viewer);
      }
    },
    renderControlsHtml() {
      return `
        <div class="dl-box">
          <h4 class="dl-box-title"><i class="fa-solid fa-venus-mars"></i> Anatomik Model Seçimi</h4>
          <div class="dl-opt-grid">
            <button type="button" class="dl-opt-btn ${state.sex === 'female' ? 'active' : ''}" data-m3sex="female">Dişi Model (Yumurtalık)</button>
            <button type="button" class="dl-opt-btn ${state.sex === 'male' ? 'active' : ''}" data-m3sex="male">Erkek Model (Testis)</button>
          </div>
          <div class="dl-alert dl-alert-info" style="margin-top:6px;">Bezin üzerine tıklayarak <b>adı, konumu, hormonu, görevi ve günlük yaşam örneğini</b> Bilgi Kartı'nda görebilirsin.</div>
        </div>
        <div class="dl-box">
          <h4 class="dl-box-title"><i class="fa-solid fa-list"></i> Temel İç Salgı Bezleri</h4>
          <div class="dl-table-wrap"><table class="dl-table"><tr><th>Bez</th><th>Hormon</th></tr>
            <tr><td>Hipofiz</td><td>Büyüme hormonu</td></tr>
            <tr><td>Tiroit</td><td>Tiroksin</td></tr>
            <tr><td>Böbrek üstü</td><td>Adrenalin</td></tr>
            <tr><td>Pankreas</td><td>İnsülin, Glukagon</td></tr>
            <tr><td>${state.sex === 'female' ? 'Yumurtalıklar' : 'Testisler'}</td><td>${state.sex === 'female' ? 'Östrojen' : 'Testosteron'}</td></tr>
          </table></div>
        </div>`;
    },
    bindControls(container, reload) {
      container.querySelectorAll('[data-m3sex]').forEach((b) => { b.onclick = () => { state.sex = b.getAttribute('data-m3sex'); reload(); }; });
    }
  });
})(window);
