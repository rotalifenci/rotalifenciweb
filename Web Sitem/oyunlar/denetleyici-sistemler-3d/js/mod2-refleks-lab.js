/**
 * MODÜL 2: REFLEKS LABORATUVARI (FB.6.3.6)
 * 2.1–2.4: Sıcak yüzeyden el çekme (7 aşama), Diz kapağı refleksi (sanal çekici),
 * Göz bebeği refleksi (3 ışık seviyesi — beyin sapı!), Göz kırpma, Bebeklerde emme refleksi
 * 2.5: İstemli Tepki Süresi Oyunu (ms + ortalama + SVG grafik)
 */
(function (root) {
  'use strict';

  const C = () => root.DenetleyiciViewerCore;

  const SUBMODELS = [
    { id: 'hot_hand', label: 'Sıcak Yüzeyden El Çekme', stages: ['1. Temas', '2. Alıcılar Uyarılır', '3. Uyarı Omuriliğe Gider', '4. Omurilikte Bağlantı', '5. Kasa Sinyal İletilir', '6. El Çekilir', '7. Bilgi Beyne Ulaşır'] },
    { id: 'knee_jerk', label: 'Diz Kapağı Refleksi', stages: ['1. Hazırlık (Oturma)', '2. Sanal Çekiç Uyarısı', '3. Sinir → Omurilik', '4. Kasa Sinyal & Bacak Kalkar'] },
    { id: 'pupil', label: 'Göz Bebeği Refleksi', stages: ['Işık Seviyesini Değiştir'] },
    { id: 'blink', label: 'Göz Kırpma Refleksi', stages: ['1. Ani Uyaran', '2. Beyin Sapı Refleksi', '3. Göz Kapağı Kapanır'] },
    { id: 'suck', label: 'Bebeklerde Emme Refleksi', stages: ['1. Dudak Teması', '2. Beyin Sapı İletisi', '3. Emme Tepkisi'] }
  ];

  const state = {
    lightLevel: 'normal', // dark | normal | bright
    hammerSeq: 0,
    rtStatus: 'idle', // idle | wait | go
    rtStartMs: 0,
    rtTimer: null,
    rtTrials: []
  };

  function buildHotHandScene(viewer) {
    const grp = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.9), C().mat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.45 }));
    plate.position.set(-1.35, 0.25, 0);
    const arm = new THREE.Group();
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 14), C().mat(0xfdba74));
    forearm.rotation.z = Math.PI / 2; forearm.position.set(-0.68, 0.52, 0);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), C().mat(0xfdba74));
    hand.scale.set(1.25, 0.55, 0.9); hand.position.set(-1.36, 0.48, 0);
    arm.add(forearm, hand);

    // Schematic spinal cord cross-section + brain node
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.25, 20), C().mat(0xfacc15, { bump: true }));
    spine.position.set(1.25, 0.55, 0);
    const brain = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), C().mat(0xf43f5e, { gyri: true }));
    brain.scale.set(0.95, 0.85, 1.1); brain.position.set(1.25, 1.92, 0);

    const sensCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.3, 0.52, 0.12), new THREE.Vector3(0.0, 0.85, 0.12), new THREE.Vector3(1.18, 0.65, 0.12)]);
    const motCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(1.18, 0.45, -0.12), new THREE.Vector3(0.0, 0.28, -0.12), new THREE.Vector3(-0.75, 0.46, -0.12)]);
    const brainCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(1.25, 0.92, 0), new THREE.Vector3(1.25, 1.45, 0), new THREE.Vector3(1.25, 1.85, 0)]);

    grp.add(
      plate, arm, spine, brain,
      new THREE.Mesh(new THREE.TubeGeometry(sensCurve, 22, 0.032, 8, false), C().mat(0xf97316)),
      new THREE.Mesh(new THREE.TubeGeometry(motCurve, 22, 0.032, 8, false), C().mat(0x0284c7)),
      new THREE.Mesh(new THREE.TubeGeometry(brainCurve, 14, 0.028, 8, false), C().mat(0xa855f7))
    );
    viewer.addToScene(grp);

    const sPulse = C().createSignalPulses(sensCurve, 0xfef08a, 2, 0.065);
    const mPulse = C().createSignalPulses(motCurve, 0x38bdf8, 2, 0.065);
    const bPulse = C().createSignalPulses(brainCurve, 0xe879f9, 2, 0.06);
    viewer.addToScene(sPulse.group); viewer.addToScene(mPulse.group); viewer.addToScene(bPulse.group);

    viewer.registerPart('hhPlate', plate, { label: 'Sıcak Yüzey', role: 'Derideki sıcaklık/acı alıcılarını uyarır.', pinOffset: new THREE.Vector3(0, -0.35, 0.3) });
    viewer.registerPart('hhHand', hand, { label: 'El ve Kaslar', role: 'Omurilikten gelen hızlı komutla el sıcak yüzeyden çekilir.', pinOffset: new THREE.Vector3(0, 0.38, 0) });
    viewer.registerPart('hhSpine', spine, { label: 'Omurilik (Refleks Merkezi)', role: 'Elin sıcak yüzeyden çekilmesi refleksini yöneten sinirsel bağlantıları içerir.', note: 'Bütün refleksler omurilikte yönetilmez; göz bebeği gibi bazı reflekslerde beyin sapı görev alır.', pinOffset: new THREE.Vector3(0.45, 0.0, 0) });
    viewer.registerPart('hhBrain', brain, { label: 'Beyin (Algılama)', role: 'Uyarıya ilişkin bilgi beyne de ulaşır; sıcaklık ve acı hissi beyinde değerlendirilir.', pinOffset: new THREE.Vector3(0, 0.48, 0) });

    viewer.setCameraView([0, 1.4, 5.8], [0, 0.85, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      sPulse.group.visible = p >= 0.14 && p < 0.5;
      mPulse.group.visible = p >= 0.45 && p < 0.8;
      bPulse.group.visible = p >= 0.68;
      if (sPulse.group.visible) sPulse.update((p - 0.14) / 0.36, false);
      if (mPulse.group.visible) mPulse.update((p - 0.45) / 0.35, false);
      if (bPulse.group.visible) bPulse.update((p - 0.68) / 0.32, false);
      // Hand lifts cleanly after motor signal
      const lift = p < 0.62 ? 0 : Math.min(1, (p - 0.62) / 0.18);
      arm.position.y = lift * 0.72;
      arm.rotation.z = -lift * 0.25;
    });
  }

  function buildKneeJerkScene(viewer) {
    const chair = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.9), C().mat(0x64748b));
    chair.position.set(-0.35, -0.55, 0);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.25, 16), C().mat(0x93c5fd, { transparent: true, opacity: 0.45 }));
    torso.position.set(-0.4, 0.5, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 1.05, 14), C().mat(0xfdba74));
    thigh.rotation.z = Math.PI / 2; thigh.position.set(0.15, 0.0, 0);
    const shinPivot = new THREE.Group();
    shinPivot.position.set(0.66, 0.0, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.095, 1.05, 14), C().mat(0xfdba74));
    shin.position.set(0, -0.52, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.2), C().mat(0x1e3a8a));
    foot.position.set(0.1, -1.06, 0);
    shinPivot.add(shin, foot);

    const hammer = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), C().mat(0x334155));
    handle.position.set(0, 0.35, 0);
    const headH = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 10), C().mat(0xe11d48));
    headH.rotation.z = Math.PI / 2; headH.position.set(0, 0, 0);
    hammer.add(handle, headH);
    hammer.position.set(0.95, -0.08, 0);

    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.95, 14), C().mat(0xfacc15));
    spine.position.set(-0.62, 0.45, -0.1);
    const nerveCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.66, -0.1, 0), new THREE.Vector3(0.05, 0.08, 0.08), new THREE.Vector3(-0.62, 0.3, -0.05)]);
    viewer.addToScene(chair); viewer.addToScene(torso); viewer.addToScene(thigh); viewer.addToScene(shinPivot);
    viewer.addToScene(hammer); viewer.addToScene(spine);
    viewer.addToScene(new THREE.Mesh(new THREE.TubeGeometry(nerveCurve, 20, 0.026, 8, false), C().mat(0x0284c7)));
    const pulse = C().createSignalPulses(nerveCurve, 0xfacc15, 2, 0.055);
    viewer.addToScene(pulse.group);

    viewer.registerPart('kjSpine', spine, { label: 'Omurilik', role: 'Diz kapağı refleksinde uyarıyı değerlendirip kasa hızlı komut gönderir.', note: 'Güvenlik Notu: Bu yalnızca sanal bir gözlem etkinliğidir; gerçek kişilere vurarak deney yapmayınız.', pinOffset: new THREE.Vector3(-0.35, 0.4, 0) });
    viewer.registerPart('kjLeg', shin, { label: 'Alt Bacak Tepkisi', role: 'Uyluk kasının kasılmasıyla bacak öne doğru istemsiz hareket eder.', pinOffset: new THREE.Vector3(0.35, 0.0, 0) });

    viewer.setCameraView([0.2, 0.25, 4.9], [0.1, -0.1, 0]);
    viewer.setDuration(4.5);
    viewer.setUpdateHandler((p) => {
      // Tap at p ~ 0.2..0.3, nerve pulse 0.3..0.55, kick 0.52..0.85
      const tap = p > 0.15 && p < 0.32 ? Math.sin(((p - 0.15) / 0.17) * Math.PI) : 0;
      hammer.rotation.z = tap * 0.65;
      pulse.group.visible = p >= 0.28 && p <= 0.62;
      if (pulse.group.visible) pulse.update((p - 0.28) / 0.34, p > 0.45);
      const kick = p < 0.52 ? 0 : Math.sin(Math.min(1, (p - 0.52) / 0.38) * Math.PI);
      shinPivot.rotation.z = kick * 0.72;
    });
  }

  function buildPupilScene(viewer) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(1.15, 30, 24), C().mat(0xf8fafc, { roughness: 0.22 }));
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.54, 36), C().mat(0x0284c7, { doubleSide: true, roughness: 0.35 }));
    iris.position.z = 1.165;
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.24, 32), C().mat(0x090d16, { doubleSide: true, roughness: 0.15 }));
    pupil.position.z = 1.185;
    const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.68, 24, 18), C().mat(0xe0f2fe, { transparent: true, opacity: 0.22, depthWrite: false }));
    cornea.position.z = 0.72;

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), C().mat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 0.8 }));
    bulb.position.set(0.0, 0.25, 2.35);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.35, 20, 1, true), C().mat(0xfef08a, { transparent: true, opacity: 0.22, depthWrite: false, doubleSide: true }));
    beam.rotation.x = Math.PI / 2; beam.position.set(0, 0.12, 1.72);

    viewer.addToScene(sclera); viewer.addToScene(iris); viewer.addToScene(pupil); viewer.addToScene(cornea); viewer.addToScene(bulb); viewer.addToScene(beam);
    viewer.registerPart('eyePupil', pupil, {
      label: 'Göz Bebeği',
      location: 'İrisin ortasındaki açıklık',
      role: 'Işık arttığında küçülerek fazla ışıktan korur; karanlıkta büyüyerek daha fazla ışık girmesini sağlar.',
      note: 'DİKKAT: Göz bebeği refleksi OMURİLİK tarafından değil, BEYİN SAPI (orta beyin) düzeyinde yönetilir.',
      pinOffset: new THREE.Vector3(0.45, 0.45, 0.1)
    });
    viewer.setCameraView([1.45, 0.35, 4.35], [0, 0, 0.5]);
    viewer.setDuration(4);
    let curScale = 1.0;
    viewer.setUpdateHandler(() => {
      const target = state.lightLevel === 'dark' ? 1.65 : (state.lightLevel === 'bright' ? 0.55 : 1.0);
      curScale += (target - curScale) * 0.1;
      pupil.scale.setScalar(curScale);
      bulb.material.emissiveIntensity = state.lightLevel === 'dark' ? 0.05 : (state.lightLevel === 'bright' ? 1.5 : 0.6);
      beam.material.opacity = state.lightLevel === 'dark' ? 0.0 : (state.lightLevel === 'bright' ? 0.38 : 0.16);
    });
  }

  function buildBlinkScene(viewer) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1.0, 28, 22), C().mat(0xf8fafc, { roughness: 0.2 }));
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.44, 30), C().mat(0x059669, { doubleSide: true })); iris.position.z = 1.015;
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.19, 28), C().mat(0x090d16, { doubleSide: true })); pupil.position.z = 1.032;
    const lidTop = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), C().mat(0xfdba74, { doubleSide: true }));
    const lidBot = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), C().mat(0xfdba74, { doubleSide: true }));
    const speck = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), C().mat(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.4 }));
    viewer.addToScene(eye); viewer.addToScene(iris); viewer.addToScene(pupil); viewer.addToScene(lidTop); viewer.addToScene(lidBot); viewer.addToScene(speck);
    viewer.registerPart('blinkEye', eye, { label: 'Göz Kırpma Refleksi', role: 'Ani uyaranlarda göz kapağı hızla kapanarak gözü korur. Beyin sapı bu reflekste görev alır.', pinOffset: new THREE.Vector3(0, 1.25, 0) });
    viewer.setCameraView([0.9, 0.2, 4.1], [0, 0, 0.3]);
    viewer.setDuration(3.6);
    viewer.setUpdateHandler((p) => {
      speck.position.set(0, 0, 2.3 - p * 1.4);
      speck.visible = p < 0.72;
      const close = p > 0.42 && p < 0.78 ? Math.sin(((p - 0.42) / 0.36) * Math.PI) : 0;
      lidTop.rotation.x = -0.95 + close * 0.95;
      lidBot.rotation.x = 0.95 - close * 0.95;
    });
  }

  function buildSuckScene(viewer) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.95, 26, 20), C().mat(0xfed7aa, { roughness: 0.6 }));
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 10, 20), C().mat(0xf43f5e));
    mouth.position.set(0, -0.32, 0.88);
    const pacifier = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), C().mat(0x38bdf8));
    const brainStem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.55, 12), C().mat(0xa855f7, { transparent: true, opacity: 0.85 }));
    brainStem.position.set(0, 0.15, -0.1);
    viewer.addToScene(head); viewer.addToScene(mouth); viewer.addToScene(pacifier); viewer.addToScene(brainStem);
    viewer.registerPart('suckReflex', mouth, { label: 'Bebeklerde Emme Refleksi', role: 'Doğuştan gelen, beslenmeyi destekleyen ve beyin sapı tarafından yönetilen kalıtsal reflekstir.', pinOffset: new THREE.Vector3(0.45, -0.1, 0.4) });
    viewer.setCameraView([1.4, 0.25, 3.6], [0, -0.1, 0.2]);
    viewer.setDuration(4);
    viewer.setUpdateHandler((p) => {
      pacifier.position.set(0, -0.32, 1.35 - Math.min(1, p * 2.2) * 0.36);
      const sq = 1 + Math.sin(p * Math.PI * 6) * 0.16;
      mouth.scale.set(sq, 1 / sq, 1);
    });
  }

  function renderReactionChartSvg() {
    if (!state.rtTrials.length) return '';
    const w = 320, h = 115, pl = 32, pb = 22, pt = 14, pr = 10;
    const cw = w - pl - pr, ch = h - pt - pb;
    const maxV = Math.max(500, ...state.rtTrials);
    const bw = Math.min(34, cw / Math.max(state.rtTrials.length, 1) - 6);
    const bars = state.rtTrials.map((ms, i) => {
      const bh = (ms / maxV) * ch;
      const bx = pl + (i + 0.5) * (cw / state.rtTrials.length) - bw / 2;
      const by = pt + ch - bh;
      return `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="#0284c7"/><text x="${bx + bw / 2}" y="${Math.max(10, by - 3)}" font-size="8.5" font-weight="800" text-anchor="middle" fill="#0f2a5c">${ms}</text><text x="${bx + bw / 2}" y="${h - 6}" font-size="8.5" text-anchor="middle" fill="#475569">${i + 1}</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;background:#fff;border:1px solid #cbd5e1;border-radius:10px;"><line x1="${pl}" y1="${pt}" x2="${pl}" y2="${pt + ch}" stroke="#64748b"/><line x1="${pl}" y1="${pt + ch}" x2="${w - pr}" y2="${pt + ch}" stroke="#64748b"/><text x="4" y="${pt + 8}" font-size="8" fill="#475569">${maxV}ms</text><text x="8" y="${pt + ch}" font-size="8" fill="#475569">0</text>${bars}</svg>`;
  }

  root.DenetleyiciViewerCore.registerModule('mod2', {
    id: 'mod2',
    num: 2,
    code: 'FB.6.3.6',
    title: 'Refleks Laboratuvarı',
    shortTitle: 'Refleks Lab',
    icon: 'fa-solid fa-bolt',
    submodels: SUBMODELS,
    defaultSubmodel: 'hot_hand',
    state,
    loadModel(viewer, subId) {
      viewer.clearScene();
      switch (subId) {
        case 'knee_jerk': buildKneeJerkScene(viewer); break;
        case 'pupil': buildPupilScene(viewer); break;
        case 'blink': buildBlinkScene(viewer); break;
        case 'suck': buildSuckScene(viewer); break;
        default: buildHotHandScene(viewer);
      }
    },
    renderControlsHtml(subId) {
      let extra = '';
      if (subId === 'pupil') {
        extra = `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-sun"></i> Işık Seviyesi Kontrolü</h4><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;"><button type="button" class="dl-opt-btn ${state.lightLevel === 'dark' ? 'active' : ''}" data-m2l="dark">Karanlık</button><button type="button" class="dl-opt-btn ${state.lightLevel === 'normal' ? 'active' : ''}" data-m2l="normal">Normal</button><button type="button" class="dl-opt-btn ${state.lightLevel === 'bright' ? 'active' : ''}" data-m2l="bright">Parlak</button></div><div class="dl-alert dl-alert-warn" style="margin-top:6px;"><b>Önemli:</b> Göz bebeği refleksi <b>omurilik değil, beyin sapı</b> düzeyinde yönetilir.</div></div>`;
      } else if (subId === 'knee_jerk') {
        extra = `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-hammer"></i> Sanal Refleks Çekici</h4><button type="button" class="dl-ctrl-btn primary" id="dl-m2-hammer" style="width:100%;justify-content:center;padding:8px;">Refleks Çekici Uygula (Sanal)</button><div class="dl-alert dl-alert-warn" style="margin-top:6px;">Güvenlik Notu: Gerçek kişilere vurarak deney yapmayınız; bu etkinlik yalnızca sanal ortamda gözlemlenir.</div></div>`;
      } else if (subId === 'hot_hand') {
        extra = `<div class="dl-alert dl-alert-warn"><b>Bilimsel Not:</b> Bütün refleksler omurilik tarafından yönetilmez. Göz bebeği ve göz kırpma gibi bazı reflekslerde beyin sapı görev alır.</div>`;
      }
      const avg = state.rtTrials.length ? Math.round(state.rtTrials.reduce((a, b) => a + b, 0) / state.rtTrials.length) : null;
      const padClass = state.rtStatus === 'wait' ? 'dl-rt-wait' : (state.rtStatus === 'go' ? 'dl-rt-go' : 'dl-rt-idle');
      const padText = state.rtStatus === 'wait' ? 'Bekle… Yeşil olunca hemen tıkla!' : (state.rtStatus === 'go' ? 'ŞİMDİ TIKLA!' : 'Tepki Süresi Oyunu — Başlat');
      return `${extra}
        <div class="dl-box">
          <h4 class="dl-box-title"><i class="fa-solid fa-stopwatch"></i> İstemli Tepki Süresi Oyunu (ms)</h4>
          <button type="button" class="dl-rt-pad ${padClass}" id="dl-rt-btn">${padText}</button>
          <div style="margin-top:6px;display:flex;justify-content:space-between;font-size:.73rem;font-weight:800;">
            <span>Deneme: ${state.rtTrials.length}</span>
            <span>Ortalama: ${avg !== null ? avg + ' ms' : '—'}</span>
            <button type="button" class="dl-ctrl-btn" id="dl-rt-reset" style="padding:2px 6px;font-size:.66rem;">Sıfırla</button>
          </div>
          <div style="margin-top:6px;">${renderReactionChartSvg()}</div>
          <div class="dl-alert dl-alert-info" style="margin-top:6px;"><b>Kavram Uyarısı:</b> Bu etkinlik <b>omurilik refleksini DEĞİL, istemli tepki süresini</b> ölçer (Göz → Beyin değerlendirme → Omurilik → El kasları).</div>
        </div>`;
    },
    bindControls(container, reload, viewer) {
      container.querySelectorAll('[data-m2l]').forEach((b) => { b.onclick = () => { state.lightLevel = b.getAttribute('data-m2l'); reload(true); }; });
      const hm = container.querySelector('#dl-m2-hammer');
      if (hm) hm.onclick = () => { if (viewer) { viewer.setProgress(0.14); viewer.setPlaying(true); } };
      const rt = container.querySelector('#dl-rt-btn');
      if (rt) {
        rt.onclick = () => {
          if (state.rtStatus === 'idle') {
            state.rtStatus = 'wait'; reload(true);
            clearTimeout(state.rtTimer);
            state.rtTimer = setTimeout(() => {
              state.rtStatus = 'go'; state.rtStartMs = performance.now(); reload(true);
            }, 1200 + Math.random() * 2100);
          } else if (state.rtStatus === 'wait') {
            clearTimeout(state.rtTimer); state.rtStatus = 'idle'; reload(true);
            const btn = container.querySelector('#dl-rt-btn');
            if (btn) btn.textContent = 'Çok erken! Tekrar Başlat';
          } else if (state.rtStatus === 'go') {
            const ms = Math.max(50, Math.round(performance.now() - state.rtStartMs));
            state.rtTrials.push(ms); if (state.rtTrials.length > 8) state.rtTrials.shift();
            state.rtStatus = 'idle'; reload(true);
          }
        };
      }
      const rs = container.querySelector('#dl-rt-reset');
      if (rs) rs.onclick = () => { clearTimeout(state.rtTimer); state.rtStatus = 'idle'; state.rtTrials = []; reload(true); };
    }
  });
})(window);
