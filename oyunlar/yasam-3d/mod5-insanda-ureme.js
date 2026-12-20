/**
 * MODÜL 5: İNSANDA ÜREME (FB.6.3.5)
 * Bilimsel, anatomik, yaş düzeyine uygun ve mahremiyete saygılı 3B şematik eğitim modelleri
 * 5.1 Dişi Üreme Sistemi • 5.2 Erkek Üreme Sistemi • 5.3 Âdet Döngüsü • 5.4 Döllenme ve Bebeğin Oluşumu (10 aşama)
 */
(function (root) {
  'use strict';

  const C = () => root.YasamViewerCore;

  const SUBMODELS = [
    { id: 'female', group: 'Sistemler', label: 'Dişi Üreme Sistemi', stages: ['Yumurtalık → Yumurta Kanalı → Döl Yatağı → Vajina'] },
    { id: 'male', group: 'Sistemler', label: 'Erkek Üreme Sistemi', stages: ['Testis → Sperm Kanalı → Salgı Bezleri → Penis'] },
    { id: 'cycle', group: 'Döngü', label: 'Âdet Döngüsü', stages: ['1. Yumurta Olgunlaşır', '2. Yumurtlama', '3. İç Tabaka Kalınlaşır', '4. Gebelik Yoksa Uzaklaşır'] },
    { id: 'development', group: 'Gelişim', label: 'Döllenme & Bebek (10 Aşama)', stages: ['1. Yumurtalıktan Ayrılma', '2. Yumurta Kanalına Geçiş', '3. Sperm-Yumurta Birleşmesi (Döllenme)', '4. Zigot Oluşumu', '5. Hücre Bölünmeleri', '6. Rahme İlerleme', '7. Rahim Duvarına Yerleşme', '8. Embriyo Gelişimi', '9. Fetüs Gelişimi', '10. Doğum ve Bebek'] }
  ];

  function buildFemaleSystem(viewer, showCycle = false) {
    const grp = new THREE.Group();
    const uterusMat = C().mat(0xfb7185, { roughness: 0.45, bump: true, transparent: true, opacity: 0.68, doubleSide: true });
    const uterus = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 22), uterusMat);
    uterus.scale.set(1.05, 1.25, 0.72); uterus.position.y = 0.25;
    const lining = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 18), C().mat(0xbe123c, { transparent: true, opacity: 0.65, doubleSide: true }));
    lining.scale.set(0.92, 1.05, 0.58); lining.position.y = 0.22;

    const vagina = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.35, 18), C().mat(0xfda4af, { roughness: 0.5, transparent: true, opacity: 0.78 }));
    vagina.position.y = -1.3;

    const tubeCurveL = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.72, 0.92, 0), new THREE.Vector3(-1.45, 1.25, 0), new THREE.Vector3(-2.1, 0.9, 0.08), new THREE.Vector3(-2.15, 0.45, 0.1)]);
    const tubeCurveR = new THREE.CatmullRomCurve3([new THREE.Vector3(0.72, 0.92, 0), new THREE.Vector3(1.45, 1.25, 0), new THREE.Vector3(2.1, 0.9, 0.08), new THREE.Vector3(2.15, 0.45, 0.1)]);
    const tubeMat = C().mat(0xf43f5e, { transparent: true, opacity: 0.75 });
    const tubeL = new THREE.Mesh(new THREE.TubeGeometry(tubeCurveL, 28, 0.14, 12, false), tubeMat);
    const tubeR = new THREE.Mesh(new THREE.TubeGeometry(tubeCurveR, 28, 0.14, 12, false), tubeMat);
    const tubes = new THREE.Group(); tubes.add(tubeL, tubeR);

    const ovL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 18), C().mat(0xfef08a, { bump: true })); ovL.scale.set(1.25, 0.82, 0.82); ovL.position.set(-2.05, 0.18, 0.12);
    const ovR = ovL.clone(); ovR.position.set(2.05, 0.18, 0.12);
    const ovaries = new THREE.Group(); ovaries.add(ovL, ovR);

    const eggDot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), C().mat(0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 0.5 }));
    grp.add(uterus, lining, vagina, tubes, ovaries, eggDot);
    viewer.addToScene(grp);

    viewer.registerPart('ovary', ovaries, { label: 'Yumurtalık', desc: 'Dişi üreme hücresi olan yumurtanın üretildiği yapıdır (sağ ve sol olmak üzere iki adettir).', pinOffset: new THREE.Vector3(-2.05, 0.45, 0) });
    viewer.registerPart('oviduct', tubes, { label: 'Yumurta Kanalı', desc: 'Yumurtayı döl yatağına taşır. Sperm ile yumurtanın birleşmesi (döllenme) genellikle burada gerçekleşir.', pinOffset: new THREE.Vector3(1.5, 1.45, 0) });
    viewer.registerPart('uterus', uterus, { label: 'Döl Yatağı (Rahim)', desc: 'Zigotun bölünerek yerleştiği, embriyo ve fetüsün doğum öncesine kadar geliştiği organdır.', pinOffset: new THREE.Vector3(0, 1.4, 0) });
    viewer.registerPart('vagina', vagina, { label: 'Vajina', desc: 'Döl yatağı ile dış ortam arasındaki bağlantıyı sağlayan esnek kanaldır.', pinOffset: new THREE.Vector3(0.45, -0.1, 0) });

    viewer.setCameraView([0, 0.6, 6.4], [0, 0.15, 0]);
    viewer.setDuration(showCycle ? 12 : 9);
    viewer.setUpdateHandler((p) => {
      if (!showCycle) {
        const pt = tubeCurveL.getPoint(Math.min(0.99, Math.max(0.01, 1 - p)));
        eggDot.position.copy(pt);
        lining.scale.set(0.92, 1.05, 0.58);
      } else {
        if (p < 0.25) {
          lining.scale.set(0.76, 0.88, 0.42);
          lining.material.color.setHex(0xfb7185);
          eggDot.visible = true; eggDot.position.set(-2.05, 0.18, 0.22);
          eggDot.scale.setScalar(0.6 + (p / 0.25) * 0.6);
        } else if (p < 0.5) {
          const t = (p - 0.25) / 0.25;
          const pt = tubeCurveL.getPoint(Math.min(0.99, 1 - t));
          eggDot.position.copy(pt);
          lining.scale.set(0.84 + t * 0.1, 0.96 + t * 0.1, 0.5 + t * 0.1);
        } else if (p < 0.75) {
          const t = (p - 0.5) / 0.25;
          eggDot.position.set(0, 0.75 - t * 0.5, 0.15);
          lining.scale.set(0.95, 1.12, 0.66);
          lining.material.color.setHex(0x9f1239);
        } else {
          const t = (p - 0.75) / 0.25;
          eggDot.visible = t < 0.4;
          eggDot.position.set(0, -0.2 - t * 1.4, 0.15);
          lining.scale.set(0.95 - t * 0.2, 1.12 - t * 0.24, 0.66 - t * 0.24);
          lining.material.color.setHex(0xe11d48);
        }
      }
    });
  }

  function buildMaleSystem(viewer) {
    const grp = new THREE.Group();
    const testisL = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 18), C().mat(0x38bdf8, { bump: true })); testisL.scale.set(0.85, 1.15, 0.85); testisL.position.set(-0.78, -1.25, 0.1);
    const testisR = testisL.clone(); testisR.position.x = 0.78;
    const testes = new THREE.Group(); testes.add(testisL, testisR);

    const curveL = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.78, -0.95, 0.1), new THREE.Vector3(-1.05, 0.45, 0), new THREE.Vector3(-0.48, 1.25, -0.25), new THREE.Vector3(0, 0.65, -0.2)]);
    const curveR = new THREE.CatmullRomCurve3([new THREE.Vector3(0.78, -0.95, 0.1), new THREE.Vector3(1.05, 0.45, 0), new THREE.Vector3(0.48, 1.25, -0.25), new THREE.Vector3(0, 0.65, -0.2)]);
    const vasMat = C().mat(0x0284c7, { transparent: true, opacity: 0.75 });
    const vasGrp = new THREE.Group();
    vasGrp.add(new THREE.Mesh(new THREE.TubeGeometry(curveL, 28, 0.085, 10, false), vasMat), new THREE.Mesh(new THREE.TubeGeometry(curveR, 28, 0.085, 10, false), vasMat));

    const glands = new THREE.Group();
    const glMat = C().mat(0x8b5cf6, { bump: true });
    const g1 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), glMat); g1.position.set(0, 0.58, -0.22);
    const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), glMat); g2.position.set(-0.38, 0.78, -0.35);
    const g3 = g2.clone(); g3.position.x = 0.38;
    glands.add(g1, g2, g3);

    const penis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.35, 16), C().mat(0x94a3b8, { transparent: true, opacity: 0.78 }));
    penis.position.set(0, -0.25, 0.18);

    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), C().mat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.6 }));
    grp.add(testes, vasGrp, glands, penis, dot);
    viewer.addToScene(grp);

    viewer.registerPart('testis', testes, { label: 'Testis', desc: 'Erkek üreme hücresi olan spermlerin üretildiği yapıdır (sağ ve sol iki adettir).', pinOffset: new THREE.Vector3(-0.9, 0.35, 0) });
    viewer.registerPart('vas', vasGrp, { label: 'Sperm Kanalı', desc: 'Spermleri testislerden salgı bezlerine ve dışa açılan kanala taşır.', pinOffset: new THREE.Vector3(-1.15, 0.8, 0) });
    viewer.registerPart('glands', glands, { label: 'Salgı Bezleri', desc: 'Spermlerin hareketini kolaylaştıran ve onları koruyan sıvıları salgılar.', pinOffset: new THREE.Vector3(0.6, 0.9, 0) });
    viewer.registerPart('penis', penis, { label: 'Penis', desc: 'Spermlerin ve idrarın (farklı zamanlarda, ortak kanal aracılığıyla) vücut dışına atılmasını sağlar.', pinOffset: new THREE.Vector3(0.45, -0.2, 0) });

    viewer.setCameraView([0, 0.4, 5.8], [0, 0, 0]);
    viewer.setDuration(9);
    viewer.setUpdateHandler((p) => {
      if (p < 0.7) dot.position.copy(curveL.getPoint(p / 0.7));
      else dot.position.set(0, 0.5 - ((p - 0.7) / 0.3) * 1.35, 0.18);
    });
  }

  function buildDevelopment10Stages(viewer) {
    const grp = new THREE.Group();
    const uterus = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 20), C().mat(0xfb7185, { transparent: true, opacity: 0.38, doubleSide: true }));
    uterus.scale.set(1.15, 1.35, 0.72); uterus.position.set(0.8, -0.1, 0);
    const tubeCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.3, 0.75, 0), new THREE.Vector3(-1.5, 1.35, 0), new THREE.Vector3(-0.35, 1.25, 0), new THREE.Vector3(0.45, 0.45, 0), new THREE.Vector3(0.85, -0.05, 0)]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(tubeCurve, 30, 0.22, 12, false), C().mat(0xf43f5e, { transparent: true, opacity: 0.4, doubleSide: true }));
    const ovary = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), C().mat(0xfef08a)); ovary.position.set(-2.35, 0.45, 0);
    const entity = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 18), C().mat(0xfacc15, { bump: true }));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), C().mat(0xfdba74)); head.position.set(0, 0.26, 0); head.visible = false;
    entity.add(core, head);
    const sperm = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), C().mat(0x0284c7));
    grp.add(uterus, tube, ovary, entity, sperm);
    viewer.addToScene(grp);

    viewer.registerPart('devEntity', entity, { label: 'Zigot → Embriyo → Fetüs → Bebek', desc: 'Döllenme yumurta kanalında gerçekleşir ve zigot oluşur. Bölünerek oluşan hücre topluluğu rahme ilerler, rahim duvarına yerleşir (yerleşme döllenmeden ayrı bir süreçtir!). İlk haftalarda embriyo, sonraki dönemde fetüs adını alır.', pinOffset: new THREE.Vector3(0, 0.75, 0) });

    viewer.setCameraView([0, 0.85, 6.2], [-0.2, 0.35, 0]);
    viewer.setDuration(15);
    viewer.setUpdateHandler((p) => {
      const stage = Math.min(9, Math.floor(p * 10));
      if (stage <= 1) {
        entity.position.copy(tubeCurve.getPoint(stage === 0 ? 0.02 : 0.25));
        core.scale.setScalar(0.8); core.material.color.setHex(0xfde047); head.visible = false;
        sperm.visible = stage === 1; sperm.position.copy(tubeCurve.getPoint(0.55));
      } else if (stage === 2) {
        const pt = tubeCurve.getPoint(0.42); entity.position.copy(pt);
        sperm.visible = true; sperm.position.set(pt.x + 0.22, pt.y, 0.08);
        core.material.color.setHex(0xf59e0b); head.visible = false;
      } else if (stage <= 5) {
        const t = 0.42 + ((stage - 2) / 3) * 0.56;
        entity.position.copy(tubeCurve.getPoint(Math.min(0.99, t)));
        sperm.visible = false; head.visible = false;
        core.material.color.setHex(stage === 3 ? 0xc084fc : 0xa855f7);
        core.scale.setScalar(0.9 + (stage - 3) * 0.14);
      } else if (stage === 6) {
        entity.position.set(0.85, -0.05, 0.15); sperm.visible = false; head.visible = false;
        core.material.color.setHex(0xec4899); core.scale.setScalar(1.25);
      } else if (stage === 7) {
        entity.position.set(0.85, -0.05, 0.15); sperm.visible = false;
        core.material.color.setHex(0xfb7185); core.scale.setScalar(1.45); head.visible = true; head.scale.setScalar(0.9);
      } else if (stage === 8) {
        entity.position.set(0.85, -0.05, 0.15); sperm.visible = false;
        core.material.color.setHex(0xfdba74); core.scale.setScalar(1.85); head.visible = true; head.scale.setScalar(1.35); head.position.y = 0.48;
      } else {
        entity.position.set(0.85, -1.65, 0.18); sperm.visible = false;
        core.material.color.setHex(0xfdba74); core.scale.setScalar(1.9); head.visible = true; head.scale.setScalar(1.4); head.position.y = 0.5;
      }
    });
  }

  root.YasamViewerCore.registerModule('mod5', {
    id: 'mod5',
    num: 5,
    code: 'FB.6.3.5',
    title: 'İnsanda Üreme',
    shortTitle: 'İnsanda Üreme',
    icon: 'fa-solid fa-heart-pulse',
    color: 'linear-gradient(135deg,#e11d48,#7c3aed)',
    desc: 'Dişi ve erkek üreme sistemleri, sadeleştirilmiş âdet döngüsü ve 10 aşamalı döllenme–bebek gelişim modeli.',
    submodels: SUBMODELS,
    defaultSubmodel: 'female',
    loadModel(viewer, subId) {
      viewer.clearScene();
      switch (subId) {
        case 'female': buildFemaleSystem(viewer, false); break;
        case 'male': buildMaleSystem(viewer); break;
        case 'cycle': buildFemaleSystem(viewer, true); break;
        case 'development': buildDevelopment10Stages(viewer); break;
        default: buildFemaleSystem(viewer, false);
      }
    },
    getLearnHtml() {
      return `
        <div class="yl-box">
          <h4 class="yl-box-title"><i class="fa-solid fa-heart-pulse"></i> İnsanda Üreme Yapı ve Süreçleri (FB.6.3.5)</h4>
          <ul style="font-size:.74rem;line-height:1.48;margin:0;padding-left:16px;">
            <li><b>Dişi Sistem:</b> Yumurtalık (yumurta üretir) → Yumurta kanalı (döllenmenin genellikle gerçekleştiği yer) → Döl yatağı/rahim (gelişim alanı) → Vajina.</li>
            <li><b>Erkek Sistem:</b> Testis (sperm üretir) → Sperm kanalı → Salgı bezleri → Penis.</li>
            <li><b>Süreç Sırası:</b> Döllenme → <b>Zigot</b> → <b>Embriyo</b> → <b>Fetüs</b> → Bebek.</li>
          </ul>
        </div>
        <div class="yl-alert yl-alert-info"><b>Önemli Not:</b> Âdet döngüsünün süresi kişiden kişiye değişebilir. Döllenme ile rahim duvarına yerleşme birbirinden farklı süreçlerdir.</div>
      `;
    }
  });
})(window);
