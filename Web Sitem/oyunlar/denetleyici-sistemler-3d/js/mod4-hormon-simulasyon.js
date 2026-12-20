/**
 * MODÜL 4: HORMON SİMÜLASYON LABORATUVARI (FB.6.3.7)
 * 4.1 Hormonların Kan Yoluyla Taşınması (6 renkli/şekilli hormon + hedef hücre seçiciliği)
 * 4.2 İnsülin ve Glukagon Simülasyonu (3 senaryo + eşzamanlı 3 değişkenli SVG grafik)
 * 4.3 Adrenalin Simülasyonu (4 senaryo: sinir sistemi + adrenalin + kalp + akciğer)
 * 4.4 Büyüme ve Gelişme Simülasyonu (Çocukluk → Ergenlik → Yetişkinlik)
 */
(function (root) {
  'use strict';

  const C = () => root.DenetleyiciViewerCore;

  const HORMONE_LIST = [
    { id: 'gh', label: 'Büyüme hormonu', color: '#9333ea', hex: 0x9333ea, shape: 'Küre' },
    { id: 'thy', label: 'Tiroksin', color: '#f97316', hex: 0xf97316, shape: 'Küp' },
    { id: 'adr', label: 'Adrenalin', color: '#ef4444', hex: 0xef4444, shape: 'Piramit' },
    { id: 'ins', label: 'İnsülin', color: '#0284c7', hex: 0x0284c7, shape: 'Sekizyüzlü' },
    { id: 'glu', label: 'Glukagon', color: '#eab308', hex: 0xeab308, shape: 'Silindir' },
    { id: 'sex', label: 'Eşeysel hormonlar', color: '#10b981', hex: 0x10b981, shape: 'Elmas' }
  ];

  const SUBMODELS = [
    { id: 'transport', label: '4.1 Kan Yoluyla Taşınma', stages: ['1. Salgılanma', '2. Kan Damarında Taşınma', '3. Uygun Hedef Hücreye Bağlanma'] },
    { id: 'glucose', label: '4.2 İnsülin & Glukagon', stages: ['1. Başlangıç', '2. Pankreas Yanıtı', '3. Kan Yoluyla Etki', '4. Dengeye Yaklaşma'] },
    { id: 'adrenaline', label: '4.3 Adrenalin Simülasyonu', stages: ['1. Uyaran', '2. Sinir + Böbrek Üstü', '3. Kalp & Solunum Uyumu'] },
    { id: 'growth', label: '4.4 Büyüme ve Gelişme', stages: ['Çocukluk', 'Ergenlik', 'Yetişkinlik'] }
  ];

  const state = {
    selectedHormone: 'ins',
    glucoseScenario: 'after_meal', // after_meal | between_meals | balanced
    adrenalineScenario: 'rest', // rest | excitement | fear | sport
    growthAge: 0.35 // 0..1 (çocukluk -> yetişkinlik)
  };

  /** Temsili simülasyon verileri (eğitim amaçlıdır; klinik değer içermez) */
  function computeGlucoseSeries(scenario, progress = 1) {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      let sugar = 50, ins = 22, glu = 22;
      if (scenario === 'after_meal') {
        sugar = 50 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 38 * (1 - t * 0.25);
        ins = 20 + Math.sin(Math.max(0, Math.min(1, (t - 0.08) * 1.12)) * Math.PI) * 65;
        glu = Math.max(10, 22 - ins * 0.14);
      } else if (scenario === 'between_meals') {
        sugar = 50 - Math.sin(Math.min(1, t * 1.15) * Math.PI) * 30 * (1 - t * 0.2);
        glu = 20 + Math.sin(Math.max(0, Math.min(1, (t - 0.08) * 1.12)) * Math.PI) * 62;
        ins = Math.max(10, 22 - glu * 0.14);
      } else {
        sugar = 50 + Math.sin(t * Math.PI * 2) * 3;
        ins = 24 + Math.cos(t * Math.PI * 2) * 2;
        glu = 24 - Math.cos(t * Math.PI * 2) * 2;
      }
      pts.push({ t, sugar: +sugar.toFixed(1), ins: +ins.toFixed(1), glu: +glu.toFixed(1) });
    }
    const idx = Math.max(0, Math.min(20, Math.round(progress * 20)));
    return { pts, current: pts[idx] };
  }

  function renderGlucoseChartSvg(scenario, progress = 0.5) {
    const { pts, current } = computeGlucoseSeries(scenario, progress);
    const w = 360, h = 152, pl = 32, pb = 22, pt = 14, pr = 10;
    const cw = w - pl - pr, ch = h - pt - pb;
    const toPath = (key) => pts.map((p) => `${(pl + p.t * cw).toFixed(1)},${(pt + ch - (p[key] / 100) * ch).toFixed(1)}`).join(' ');
    const curX = pl + current.t * cw;
    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;background:#fff;border:1px solid #cbd5e1;border-radius:10px;">
        <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${pt + ch}" stroke="#64748b"/>
        <line x1="${pl}" y1="${pt + ch}" x2="${w - pr}" y2="${pt + ch}" stroke="#64748b"/>
        <line x1="${pl}" y1="${pt + ch / 2}" x2="${w - pr}" y2="${pt + ch / 2}" stroke="#cbd5e1" stroke-dasharray="4 3"/>
        <polyline fill="none" stroke="#dc2626" stroke-width="2.5" points="${toPath('sugar')}"/>
        <polyline fill="none" stroke="#0284c7" stroke-width="2.4" points="${toPath('ins')}"/>
        <polyline fill="none" stroke="#eab308" stroke-width="2.4" points="${toPath('glu')}"/>
        <line x1="${curX}" y1="${pt}" x2="${curX}" y2="${pt + ch}" stroke="#0f2a5c" stroke-width="1.5" stroke-dasharray="3 2"/>
        <text x="4" y="${pt + 8}" font-size="8" fill="#475569">Yüksek</text>
        <text x="6" y="${pt + ch / 2 + 3}" font-size="8" fill="#475569">Denge</text>
        <text x="6" y="${pt + ch}" font-size="8" fill="#475569">Düşük</text>
        <text x="${pl}" y="${h - 6}" font-size="8" fill="#475569">Başlangıç</text>
        <text x="${w - pr - 48}" y="${h - 6}" font-size="8" fill="#475569">Zaman →</text>
      </svg>
      <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:.67rem;font-weight:800;margin-top:4px;">
        <span style="color:#dc2626;">● Kan Şekeri: ${Math.round(current.sugar)} br</span>
        <span style="color:#0284c7;">● İnsülin: ${Math.round(current.ins)} br</span>
        <span style="color:#ca8a04;">● Glukagon: ${Math.round(current.glu)} br</span>
        <span style="color:#64748b;">(br = temsili birim)</span>
      </div>`;
  }

  function buildHormoneShape(h) {
    const m = C().mat(h.hex, { emissive: h.hex, emissiveIntensity: 0.45, roughness: 0.25 });
    if (h.id === 'gh') return new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), m);
    if (h.id === 'thy') return new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), m);
    if (h.id === 'adr') return new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 4), m);
    if (h.id === 'ins') return new THREE.Mesh(new THREE.OctahedronGeometry(0.095), m);
    if (h.id === 'glu') return new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), m);
    return new THREE.Mesh(new THREE.DodecahedronGeometry(0.09), m);
  }

  function buildTransportScene(viewer) {
    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 4.6, 22, 1, true), C().mat(0xfca5a5, { transparent: true, opacity: 0.28, doubleSide: true, depthWrite: false }));
    vessel.rotation.z = Math.PI / 2;
    viewer.addToScene(vessel);

    // RBCs flowing inside vessel
    const rbcs = [];
    for (let i = 0; i < 10; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.055, 8, 14), C().mat(0xb91c1c, { roughness: 0.4 }));
      r.position.set(-2 + i * 0.42, (i % 3 - 1) * 0.16, ((i * 2) % 3 - 1) * 0.15);
      r.rotation.y = Math.PI / 2;
      viewer.addToScene(r); rbcs.push(r);
    }

    // Matching target cell vs non-target cell
    const selH = HORMONE_LIST.find((x) => x.id === state.selectedHormone) || HORMONE_LIST[0];
    const targetCell = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), C().mat(selH.hex, { transparent: true, opacity: 0.72 }));
    targetCell.position.set(1.2, 1.15, 0);
    const otherCell = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 14), C().mat(0x94a3b8, { transparent: true, opacity: 0.58 }));
    otherCell.position.set(-0.9, 1.15, 0);
    viewer.addToScene(targetCell); viewer.addToScene(otherCell);
    viewer.registerPart('tCell', targetCell, { label: `Hedef Hücre (${selH.label})`, role: `${selH.label} yalnızca uygun alıcılara sahip hedef hücrelere bağlanarak etki gösterir.`, pinOffset: new THREE.Vector3(0, 0.55, 0) });
    viewer.registerPart('oCell', otherCell, { label: 'Diğer Hücre (Etkilenmez)', role: 'Hormonlar bütün hücreleri aynı şekilde etkilemez; uygun hedefi olmayan hücrelerin yanından geçer.', pinOffset: new THREE.Vector3(0, 0.52, 0) });

    // All 6 colored hormone particles flowing
    const hMeshes = [];
    HORMONE_LIST.forEach((h, idx) => {
      const m = buildHormoneShape(h);
      m.position.set(-2.1 + idx * 0.7, (idx % 2 === 0 ? 0.15 : -0.15), 0);
      viewer.addToScene(m);
      hMeshes.push({ mesh: m, h, offset: idx / HORMONE_LIST.length });
    });

    viewer.setCameraView([0, 0.7, 5.2], [0, 0.35, 0]);
    viewer.setDuration(6);
    viewer.setUpdateHandler((p) => {
      rbcs.forEach((r, i) => {
        const u = (p + i * 0.1) % 1;
        r.position.x = -2.2 + u * 4.4;
      });
      hMeshes.forEach((hm) => {
        const u = (p + hm.offset) % 1;
        if (hm.h.id === selH.id && u > 0.65) {
          const k = (u - 0.65) / 0.35;
          const startX = -2.2 + 0.65 * 4.4;
          hm.mesh.position.set(startX + (1.2 - startX) * k, 0.18 + (1.02 - 0.18) * k, 0.12 * (1 - k));
        } else {
          hm.mesh.position.set(-2.2 + u * 4.4, hm.h.id === selH.id ? 0.18 : -0.18, 0.12);
        }
      });
    });
  }

  function buildGlucoseScene(viewer) {
    const pancreas = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.32), C().mat(0xfacc15, { bump: true }));
    pancreas.position.set(-1.65, 0.15, 0);
    const liver = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), C().mat(0x7c2d12, { bump: true }));
    liver.scale.set(1.3, 0.72, 0.78); liver.position.set(1.45, 0.88, 0);
    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.8, 18, 1, true), C().mat(0xfca5a5, { transparent: true, opacity: 0.32, doubleSide: true, depthWrite: false }));
    vessel.rotation.z = Math.PI / 2; vessel.position.set(0, -0.32, 0);
    const tissue = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.55), C().mat(0x38bdf8, { transparent: true, opacity: 0.78 }));
    tissue.position.set(1.45, -1.05, 0);
    viewer.addToScene(pancreas); viewer.addToScene(liver); viewer.addToScene(vessel); viewer.addToScene(tissue);

    const hColor = state.glucoseScenario === 'between_meals' ? 0xeab308 : (state.glucoseScenario === 'after_meal' ? 0x0284c7 : 0x10b981);
    const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.3, 0.05, 0), new THREE.Vector3(0, -0.32, 0), new THREE.Vector3(1.4, state.glucoseScenario === 'between_meals' ? 0.65 : -0.85, 0)]);
    const pulse = C().createSignalPulses(cv, hColor, 5, 0.085);
    viewer.addToScene(pulse.group);

    viewer.registerPart('gPanc', pancreas, { label: 'Pankreas', role: state.glucoseScenario === 'after_meal' ? 'Kan şekeri yükselince insülin salgılar.' : (state.glucoseScenario === 'between_meals' ? 'Kan şekeri düşebildiğinde glukagon salgılar.' : 'Denge durumunda salgılar uyumlu sürer.'), pinOffset: new THREE.Vector3(0, 0.45, 0) });
    viewer.registerPart('gLiver', liver, { label: 'Karaciğer', role: 'Glikoz depolama ve kana glikoz verme süreçlerine katkı sağlar.', pinOffset: new THREE.Vector3(0, 0.58, 0) });
    viewer.registerPart('gTissue', tissue, { label: 'İlgili Vücut Hücreleri', role: 'İnsülin glikozun belirli hücrelere alınmasını destekler.', pinOffset: new THREE.Vector3(0, -0.52, 0) });

    viewer.setCameraView([0, 0.35, 5.2], [0, 0, 0]);
    viewer.setDuration(7);
    viewer.setUpdateHandler((p) => {
      pulse.update(p, false);
      const cb = root._dlGlucoseChartUpdate;
      if (typeof cb === 'function') cb(p);
    });
  }

  function buildAdrenalineScene(viewer) {
    const body = C().createHumanBodyShell({ opacity: 0.22 });
    viewer.addToScene(body); viewer.registerShell(body, 0.24);
    const cns = C().createCNSOrgans();
    viewer.addToScene(cns.brain); viewer.addToScene(cns.spinalCord);
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), C().mat(0xdc2626));
    heart.scale.set(0.95, 1.15, 0.85); heart.position.set(0.08, 1.05, 0.14);
    const lungL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), C().mat(0xfb7185, { transparent: true, opacity: 0.55 }));
    lungL.scale.set(0.75, 1.32, 0.7); lungL.position.set(-0.24, 1.12, 0.06);
    const lungR = lungL.clone(); lungR.position.x = 0.24;
    const adrenals = new THREE.Group();
    [-0.22, 0.22].forEach((x) => { const a = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.12, 10), C().mat(0xef4444)); a.position.set(x, 0.52, -0.02); adrenals.add(a); });
    viewer.addToScene(heart); viewer.addToScene(lungL); viewer.addToScene(lungR); viewer.addToScene(adrenals);

    viewer.registerPart('adrHeart', heart, { label: 'Kalp', role: 'Sinir sistemi ve adrenalinin birlikte etkisiyle kalp atış hızı artabilir.', pinOffset: new THREE.Vector3(0.45, 0.1, 0.12) });
    viewer.registerPart('adrLungs', lungL, { label: 'Akciğerler', role: 'Solunum hızı vücudun artan ihtiyacına uyum sağlar.', pinOffset: new THREE.Vector3(-0.48, 0.12, 0.08) });
    viewer.registerPart('adrGland', adrenals, { label: 'Böbrek Üstü Bezleri', role: 'Adrenalin salgılayarak vücudun korku, heyecan ve spora uyumunu destekler.', note: 'Bu değişimler yalnızca adrenalinin etkisi değildir; sinir sistemi ve hormonal düzenleme birlikte çalışır.', pinOffset: new THREE.Vector3(0.45, -0.1, 0) });

    const rate = state.adrenalineScenario === 'rest' ? 1.0 : (state.adrenalineScenario === 'excitement' ? 1.7 : (state.adrenalineScenario === 'fear' ? 2.2 : 2.5));
    const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(0.22, 0.52, 0), new THREE.Vector3(0.14, 0.85, 0.1), new THREE.Vector3(0.08, 1.05, 0.14)]);
    const pulse = C().createSignalPulses(cv, 0xef4444, 3, 0.045);
    viewer.addToScene(pulse.group);

    viewer.setCameraView([0, 0.8, 4.9], [0, 0.9, 0]);
    viewer.setDuration(4);
    viewer.setUpdateHandler((p) => {
      pulse.group.visible = state.adrenalineScenario !== 'rest';
      pulse.update(p * rate, false);
      const b = 1 + Math.abs(Math.sin(p * Math.PI * 4 * rate)) * 0.16;
      heart.scale.set(0.95 * b, 1.15 * b, 0.85 * b);
      const br = 1 + Math.sin(p * Math.PI * 2 * rate) * 0.12;
      lungL.scale.set(0.75 * br, 1.32 * br, 0.7 * br); lungR.scale.set(0.75 * br, 1.32 * br, 0.7 * br);
    });
  }

  function buildGrowthScene(viewer) {
    const body = C().createHumanBodyShell({ opacity: 0.34 });
    viewer.addToScene(body); viewer.registerShell(body, 0.36);
    const pit = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), C().mat(0x9333ea, { emissive: 0x7c3aed, emissiveIntensity: 0.45 }));
    pit.position.set(0, 2.27, 0.05);
    const thy = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), C().mat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 0.35 }));
    thy.position.set(0, 1.78, 0.14);
    body.add(pit, thy);
    viewer.registerPart('grPit', pit, { label: 'Hipofiz (Büyüme Hormonu)', role: 'Büyüme ve gelişmeyi destekler.', pinOffset: new THREE.Vector3(0.42, 0.15, 0.1) });
    viewer.registerPart('grThy', thy, { label: 'Tiroit (Tiroksin)', role: 'Enerji kullanımı ve büyümeyi destekler.', pinOffset: new THREE.Vector3(-0.42, 0.05, 0.1) });
    viewer.setCameraView([0, 0.25, 7.2], [0, 0.0, 0]);
    viewer.setDuration(6);
    viewer.setUpdateHandler(() => {
      const sc = 0.56 + state.growthAge * 0.48;
      body.scale.setScalar(sc);
      body.position.y = -(1 - sc) * 1.4;
    });
  }

  root.DenetleyiciViewerCore.registerModule('mod4', {
    id: 'mod4',
    num: 4,
    code: 'FB.6.3.7',
    title: 'Hormon Simülasyon Laboratuvarı',
    shortTitle: 'Hormon Simülasyonu',
    icon: 'fa-solid fa-flask-vial',
    submodels: SUBMODELS,
    defaultSubmodel: 'glucose',
    state,
    hormoneList: HORMONE_LIST,
    computeGlucoseSeries,
    renderGlucoseChartSvg,
    loadModel(viewer, subId) {
      root._dlGlucoseChartUpdate = null;
      viewer.clearScene();
      switch (subId) {
        case 'transport': buildTransportScene(viewer); break;
        case 'adrenaline': buildAdrenalineScene(viewer); break;
        case 'growth': buildGrowthScene(viewer); break;
        default: buildGlucoseScene(viewer);
      }
    },
    renderControlsHtml(subId) {
      const legendHtml = `<div class="dl-hormone-legend">${HORMONE_LIST.map((h) => `<span class="dl-h-chip"><span class="dl-h-dot" style="background:${h.color};"></span>${h.label}</span>`).join('')}</div>`;
      if (subId === 'transport') {
        return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-droplet"></i> Hormon Seç ve Hedef Hücreyi İzle</h4><div class="dl-opt-grid" style="margin-bottom:7px;">${HORMONE_LIST.map((h) => `<button type="button" class="dl-opt-btn ${state.selectedHormone === h.id ? 'active' : ''}" data-m4h="${h.id}">${h.label}</button>`).join('')}</div>${legendHtml}<div class="dl-alert dl-alert-info" style="margin-top:6px;"><b>Not:</b> Renkler gerçek hormon rengi değildir; yalnızca görsel ayırt etme amaçlıdır. Hormonlar bütün hücreleri aynı şekilde etkilemez.</div></div>`;
      }
      if (subId === 'glucose') {
        return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-chart-line"></i> İnsülin ve Glukagon Simülasyonu</h4><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-bottom:7px;"><button type="button" class="dl-opt-btn ${state.glucoseScenario === 'after_meal' ? 'active' : ''}" data-m4g="after_meal">Yemek Sonrası</button><button type="button" class="dl-opt-btn ${state.glucoseScenario === 'between_meals' ? 'active' : ''}" data-m4g="between_meals">Öğünler Arası</button><button type="button" class="dl-opt-btn ${state.glucoseScenario === 'balanced' ? 'active' : ''}" data-m4g="balanced">Denge</button></div><div id="dl-gluc-chart">${renderGlucoseChartSvg(state.glucoseScenario, 0.4)}</div><div class="dl-alert dl-alert-warn" style="margin-top:6px;"><b>Temsili Simülasyon Verileri:</b> Gerçek klinik eşik değerleri veya tıbbi tavsiye içermez.</div></div>`;
      }
      if (subId === 'adrenaline') {
        return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-heart-pulse"></i> Adrenalin ve Günlük Senaryolar</h4><div class="dl-opt-grid" style="margin-bottom:6px;"><button type="button" class="dl-opt-btn ${state.adrenalineScenario === 'rest' ? 'active' : ''}" data-m4a="rest">Dinlenme</button><button type="button" class="dl-opt-btn ${state.adrenalineScenario === 'excitement' ? 'active' : ''}" data-m4a="excitement">Ani Heyecan</button><button type="button" class="dl-opt-btn ${state.adrenalineScenario === 'fear' ? 'active' : ''}" data-m4a="fear">Korku</button><button type="button" class="dl-opt-btn ${state.adrenalineScenario === 'sport' ? 'active' : ''}" data-m4a="sport">Spor Etkinliği</button></div><div class="dl-alert dl-alert-warn">Bu değişimler yalnızca adrenalinin etkisi değildir; <b>sinir sistemi ve hormonal düzenleme birlikte</b> çalışır.</div></div>`;
      }
      const stageTxt = state.growthAge < 0.34 ? 'Çocukluk' : (state.growthAge < 0.72 ? 'Ergenlik' : 'Yetişkinlik');
      return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-child-reaching"></i> Büyüme ve Gelişme: ${stageTxt}</h4><input type="range" id="dl-m4-age" min="0" max="100" value="${Math.round(state.growthAge * 100)}" style="width:100%;accent-color:#9333ea;" /><div class="dl-alert dl-alert-info" style="margin-top:6px;">Büyüme; <b>kalıtsal özellikler, hormonlar (hipofiz ve tiroit) ve çevresel faktörlerin</b> birlikte etkisiyle gerçekleşir. Büyüme yıllara yayılan bir süreçtir; birkaç saniyede gerçekleşmez.</div></div>`;
    },
    bindControls(container, reload) {
      container.querySelectorAll('[data-m4h]').forEach((b) => { b.onclick = () => { state.selectedHormone = b.getAttribute('data-m4h'); reload(); }; });
      container.querySelectorAll('[data-m4g]').forEach((b) => { b.onclick = () => { state.glucoseScenario = b.getAttribute('data-m4g'); reload(); }; });
      container.querySelectorAll('[data-m4a]').forEach((b) => { b.onclick = () => { state.adrenalineScenario = b.getAttribute('data-m4a'); reload(); }; });
      const age = container.querySelector('#dl-m4-age');
      if (age) age.oninput = (e) => { state.growthAge = Number(e.target.value) / 100; reload(true); };
      const chartBox = container.querySelector('#dl-gluc-chart');
      if (chartBox) {
        let lastBucket = -1;
        root._dlGlucoseChartUpdate = (p) => {
          const b = Math.round(p * 20);
          if (b !== lastBucket) { lastBucket = b; chartBox.innerHTML = renderGlucoseChartSvg(state.glucoseScenario, p); }
        };
      }
    }
  });
})(window);
