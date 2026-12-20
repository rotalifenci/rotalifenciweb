/**
 * MODÜL 5: SİSTEMLERİN BİRLİKTE ÇALIŞMASI (FB.6.3.6 + FB.6.3.7)
 * 6 günlük yaşam senaryosunda sinir sistemi ve iç salgı bezlerinin birlikte çalışması
 * + Karşılaştırma etkinliği (hız ve etki süresi mutlak kural değildir!)
 */
(function (root) {
  'use strict';

  const C = () => root.DenetleyiciViewerCore;

  const SCENARIOS = [
    {
      id: 'bike',
      label: 'Bisiklet Sürme',
      active: ['brain', 'cerebellum', 'spinalCord', 'nerves'],
      desc: 'Beyin yön ve kararları yönetir; beyincik denge ve kas koordinasyonuna yardımcı olur; omurilik ve çevresel sinirler komutları bacak ve kol kaslarına taşır.'
    },
    {
      id: 'hot',
      label: 'Sıcak Nesneye Dokunma',
      active: ['spinalCord', 'nerves', 'brain'],
      desc: 'Uyarı çevresel sinirlerle omuriliğe ulaşır; el hızla çekilir. Bilgi aynı süreçte beyne de iletilerek sıcaklık/acı algılanır.'
    },
    {
      id: 'fear',
      label: 'Ani Korku',
      active: ['brain', 'spinalCord', 'adrenals', 'heart', 'lungs'],
      desc: 'Sinir sistemi tehlikeyi algılar ve böbrek üstü bezlerinden adrenalin salgısı artar; kalp atışı ve solunum hızlanarak vücut tepkiye hazırlanır.'
    },
    {
      id: 'meal',
      label: 'Yemek Sonrası',
      active: ['pancreas', 'liver', 'vessel', 'cells'],
      desc: 'Kandaki glikoz yükselince pankreastan insülin salgılanır; kan yoluyla taşınarak glikozun karaciğer ve ilgili hücrelere alınmasını destekler.'
    },
    {
      id: 'growth',
      label: 'Büyüme',
      active: ['pituitary', 'thyroid', 'bones'],
      desc: 'Hipofiz (büyüme hormonu) ve tiroit (tiroksin) bezleri; kalıtsal özellikler ve çevresel faktörlerle birlikte kemik ve doku gelişimini destekler.'
    },
    {
      id: 'puberty',
      label: 'Ergenliğe Geçiş',
      active: ['pituitary', 'gonads'],
      desc: 'Hipofiz bezinin düzenleyici etkisiyle eşeysel bezler hormon salgılar; ergenlikteki bedensel değişimlere ve üreme gelişimine katkı sağlar.'
    }
  ];

  const COMPARE_ITEMS = [
    { id: 'c1', text: 'Sinirsel iletilerle haberleşir.', ans: 'nervous', exp: 'Sinir sistemi elektriksel/sinirsel iletilerle hızlı haberleşme sağlar.' },
    { id: 'c2', text: 'Hormonlardan yararlanır.', ans: 'endocrine', exp: 'İç salgı bezleri salgıladıkları hormonlarla haberleşme sağlar.' },
    { id: 'c3', text: 'Mesajlar kan yoluyla taşınır.', ans: 'endocrine', exp: 'Hormonlar doğrudan kana verilerek ilgili hedef organlara taşınır.' },
    { id: 'c4', text: 'Tepkileri genellikle hızlıdır.', ans: 'nervous', exp: 'Sinirsel tepkiler genellikle hızlı oluşur (ancak bu mutlak bir kural değildir).' },
    { id: 'c5', text: 'Etkileri genellikle daha uzun sürer.', ans: 'endocrine', exp: 'Hormonal düzenlemenin etkileri genellikle daha uzun sürer.' },
    { id: 'c6', text: 'Vücudun uyumlu çalışmasına katkı sağlar.', ans: 'both', exp: 'Her iki sistem de vücudumuzun dengeli ve uyumlu çalışmasını destekler.' }
  ];

  const state = {
    scenario: 'bike',
    placements: {},
    selectedChip: null
  };

  function buildIntegratedScene(viewer) {
    const sc = SCENARIOS.find((x) => x.id === state.scenario) || SCENARIOS[0];
    const body = C().createHumanBodyShell({ opacity: 0.22 });
    viewer.addToScene(body); viewer.registerShell(body, 0.24);

    const cns = C().createCNSOrgans();
    const nerves = new THREE.Group();
    const armL = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.56, -0.06), new THREE.Vector3(0.68, 1.5, 0), new THREE.Vector3(0.95, 0.1, 0.05)]);
    const armR = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.56, -0.06), new THREE.Vector3(-0.68, 1.5, 0), new THREE.Vector3(-0.95, 0.1, 0.05)]);
    const legL = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, -0.08), new THREE.Vector3(0.24, -0.9, 0), new THREE.Vector3(0.28, -2.3, 0.06)]);
    const legR = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, -0.08), new THREE.Vector3(-0.24, -0.9, 0), new THREE.Vector3(-0.28, -2.3, 0.06)]);
    [armL, armR, legL, legR].forEach((cv) => nerves.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 16, 0.022, 6, false), C().mat(0x0284c7))));

    const pituitary = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), C().mat(0x9333ea)); pituitary.position.set(0, 2.27, 0.05);
    const thyroid = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), C().mat(0xf97316)); thyroid.scale.set(1.4, 0.85, 0.65); thyroid.position.set(0, 1.78, 0.14);
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), C().mat(0xdc2626)); heart.position.set(0.08, 1.08, 0.14);
    const lungs = new THREE.Group();
    [-0.24, 0.24].forEach((x) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), C().mat(0xfb7185, { transparent: true, opacity: 0.55 })); l.scale.set(0.72, 1.3, 0.65); l.position.set(x, 1.12, 0.06); lungs.add(l); });
    const adrenals = new THREE.Group();
    [-0.22, 0.22].forEach((x) => { const a = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.11, 10), C().mat(0xef4444)); a.position.set(x, 0.54, -0.02); adrenals.add(a); });
    const pancreas = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.1), C().mat(0xfacc15)); pancreas.position.set(0.04, 0.58, 0.02);
    const liver = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), C().mat(0x7c2d12)); liver.scale.set(1.3, 0.72, 0.75); liver.position.set(-0.2, 0.72, 0.08);
    const gonads = new THREE.Group();
    [-0.18, 0.18].forEach((x) => { const g = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), C().mat(0x10b981)); g.position.set(x, -0.14, 0.06); gonads.add(g); });
    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.5, 10), C().mat(0xe11d48, { transparent: true, opacity: 0.5 })); vessel.position.set(0, 1.0, 0.04);
    const cells = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), C().mat(0x38bdf8)); cells.position.set(0.28, 0.2, 0.16);
    const bones = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 1.15, 8), C().mat(0xf3efe4)); bones.position.set(-0.26, -1.0, 0);

    const mapObj = {
      brain: [cns.brain, 'Beyin'],
      cerebellum: [cns.cerebellum, 'Beyincik'],
      spinalCord: [cns.spinalCord, 'Omurilik'],
      nerves: [nerves, 'Çevresel Sinirler'],
      pituitary: [pituitary, 'Hipofiz Bezi'],
      thyroid: [thyroid, 'Tiroit Bezi'],
      heart: [heart, 'Kalp'],
      lungs: [lungs, 'Akciğerler'],
      adrenals: [adrenals, 'Böbrek Üstü Bezleri'],
      pancreas: [pancreas, 'Pankreas'],
      liver: [liver, 'Karaciğer'],
      gonads: [gonads, 'Eşeysel Bezler'],
      vessel: [vessel, 'Kan Dolaşımı'],
      cells: [cells, 'Hedef Hücreler'],
      bones: [bones, 'Kemik ve Dokular']
    };
    viewer.addToScene(cns.medulla);
    Object.entries(mapObj).forEach(([k, [obj, label]]) => {
      const isAct = sc.active.includes(k);
      obj.traverse((m) => {
        if (m.isMesh && m.material) {
          m.material.transparent = !isAct;
          m.material.opacity = isAct ? 1.0 : 0.18;
          if (isAct && m.material.emissive) {
            m.material.emissiveIntensity = 0.45;
          }
        }
      });
      viewer.addToScene(obj);
      if (isAct) {
        viewer.registerPart('m5_' + k, obj, { label, role: sc.desc, keepOpaque: true, pinOffset: new THREE.Vector3(k === 'cerebellum' ? -0.35 : (k === 'thyroid' || k === 'liver' ? -0.35 : 0.35), 0.16, 0.1) });
      }
    });

    const pulseCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.35, 0.05), new THREE.Vector3(0.05, 1.35, 0.08), new THREE.Vector3(0.02, 0.55, 0.05), new THREE.Vector3(0, -0.25, 0.05)]);
    const pulse = C().createSignalPulses(pulseCurve, sc.id === 'meal' ? 0x0284c7 : (sc.id === 'fear' ? 0xef4444 : 0xfacc15), 4, 0.055);
    viewer.addToScene(pulse.group);

    viewer.setCameraView([0, 0.5, 6.8], [0, 0.35, 0]);
    viewer.setDuration(5.5);
    viewer.setUpdateHandler((p) => {
      pulse.update(p, false);
      if (sc.id === 'fear') {
        const b = 1 + Math.abs(Math.sin(p * Math.PI * 10)) * 0.2;
        heart.scale.setScalar(b);
      }
    });
  }

  root.DenetleyiciViewerCore.registerModule('mod5', {
    id: 'mod5',
    num: 5,
    code: 'FB.6.3.6–7',
    title: 'Sistemlerin Birlikte Çalışması',
    shortTitle: 'Sistemler Birlikte',
    icon: 'fa-solid fa-people-arrows',
    submodels: SCENARIOS.map((s) => ({ id: s.id, label: s.label, stages: ['Görev Alan Yapılar', 'Birlikte Çalışma Süreci'] })),
    defaultSubmodel: 'bike',
    state,
    scenarios: SCENARIOS,
    compareItems: COMPARE_ITEMS,
    loadModel(viewer, subId) {
      state.scenario = subId || state.scenario;
      viewer.clearScene();
      buildIntegratedScene(viewer);
    },
    renderControlsHtml() {
      const sc = SCENARIOS.find((x) => x.id === state.scenario) || SCENARIOS[0];
      return `
        <div class="dl-box">
          <h4 class="dl-box-title"><i class="fa-solid fa-diagram-project"></i> ${sc.label} — Birlikte Çalışma</h4>
          <p style="font-size:.75rem;line-height:1.45;margin:0 0 6px;">${sc.desc}</p>
          <div class="dl-alert dl-alert-info"><b>Karşılaştırma Notu:</b> Sinirsel tepkiler <b>genellikle</b> hızlı, hormonal etkiler <b>genellikle</b> daha uzun sürer. Hız ve etki süresi <b>mutlak kurallar değildir</b>.</div>
        </div>`;
    },
    bindControls() {}
  });
})(window);
