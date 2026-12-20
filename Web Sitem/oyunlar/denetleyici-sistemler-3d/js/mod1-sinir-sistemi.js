/**
 * MODÜL 1: SİNİR SİSTEMİ (FB.6.3.6)
 * 1.1 Bütün Vücut Sinir Sistemi (CNS vs PNS + İskelet + Saydamlık)
 * 1.2 Merkezî Sinir Sistemi (Beyin, Beyincik, Omurilik Soğanı, Omurilik + Ayrı Omurga)
 * 1.3 Çevresel Sinir Sistemi (Çift yönlü ileti + Bölge seçimi)
 * 1.4 Duyu Organları ve Sinirsel İletim (Işık, Ses, Dokunma, Koku, Tat)
 */
(function (root) {
  'use strict';

  const C = () => root.DenetleyiciViewerCore;

  const CNS_COLOR = 0xe11d48;
  const PNS_COLOR = 0x0284c7;

  const SUBMODELS = [
    { id: 'full_body', label: '1.1 Bütün Vücut Sinir Sistemi', stages: ['1. Merkezî Sinir Sistemi', '2. Çevresel Sinir Ağı', '3. Uyarı İletimi (Vücut → Merkez)', '4. Komut İletimi (Merkez → Kas)'] },
    { id: 'brain', label: 'Beyin (6 Senaryo)', stages: ['1. Duyu/İstem Başlar', '2. Beyinde Değerlendirme', '3. Karar & Tepki'] },
    { id: 'cerebellum', label: 'Beyincik (Denge)', stages: ['1. Duruş/Hareket Başlar', '2. Kaslar Arası Koordinasyon', '3. Dengeli Hareket'] },
    { id: 'medulla', label: 'Omurilik Soğanı', stages: ['1. İç Ortam Bilgilendirmesi', '2. Kalp ve Solunum Uyumu', '3. İstemsiz Koruyucu Tepkiler'] },
    { id: 'spinal', label: 'Omurilik ve Omurga', stages: ['1. Omurga Koruması', '2. Beyin–Vücut İletişimi', '3. Bazı Refleksler'] },
    { id: 'pns', label: '1.3 Çevresel Sinir Ağı', stages: ['1. Bölge Alıcısı Uyarılır', '2. Uyarı Merkeze Gider', '3. Komut Kasa Döner'] },
    { id: 'senses', label: '1.4 Duyu & Sinirsel İletim', stages: ['1. Dış Uyarı Alınır', '2. Sinirsel İleti Oluşur', '3. Beyinde Değerlendirilir'] }
  ];

  const BRAIN_SCENARIOS = [
    { id: 'read', label: 'Kitap okuma', desc: 'Gözlerden gelen görsel bilgiler beyinde değerlendirilir, harfler anlamlandırılır ve öğrenme gerçekleşir.' },
    { id: 'math', label: 'Matematik problemi çözme', desc: 'Beyin hafızadaki bilgileri kullanır, düşünür ve karar vererek çözümü oluşturur.' },
    { id: 'hear', label: 'Bir sesi duyma', desc: 'Kulağa gelen ses uyarıları beyne ulaşır ve sesin kaynağı ile anlamı değerlendirilir.' },
    { id: 'see', label: 'Bir nesneyi görme', desc: 'Işığın oluşturduğu görsel bilgiler beyne iletilir; nesnenin şekli ve rengi algılanır.' },
    { id: 'raise_hand', label: 'Elini kaldırma', desc: 'İstemli hareket kararı beyinde alınır; komut omurilik ve kol sinirleri üzerinden kol kaslarına iletilir ve el kalkar.' },
    { id: 'speak', label: 'Konuşma', desc: 'Beyin söylemek istediğimiz sözcükleri düzenler ve konuşmayla ilgili kaslara komut gönderir.' }
  ];

  const CEREBELLUM_SCENARIOS = [
    { id: 'one_leg', label: 'Tek ayak üzerinde durma', desc: 'Beyincik, kaslar arasındaki koordinasyona yardımcı olarak tek ayak üzerinde dengeyi korumamızı destekler.' },
    { id: 'bike', label: 'Bisiklet sürme', desc: 'Pedal çevirme, direksiyon tutma ve denge koruma hareketleri beyinciğin katkısıyla uyumlu yürütülür.' },
    { id: 'kick', label: 'Topa vurma', desc: 'Gövde ve bacak kaslarının zamanlaması uyumlu hâle getirilerek düzgün vuruş desteklenir.' },
    { id: 'line_walk', label: 'Düz çizgi üzerinde yürüme', desc: 'Adımların düzenli ve dengeli atılmasına katkı sağlar.' },
    { id: 'balance_board', label: 'Denge tahtasında durma', desc: 'Vücut dengesi değiştiğinde kas uyumunun hızla ayarlanmasına yardımcı olur.' }
  ];

  const MEDULLA_SCENARIOS = [
    { id: 'breath', label: 'Solunum düzenleme', desc: 'Omurilik soğanı, nefes alıp verme hızının vücudun ihtiyacına göre düzenlenmesine katkı sağlar.' },
    { id: 'heart', label: 'Kalp atışı & kan basıncı', desc: 'Kalp kendi ritmini oluşturabilir; omurilik soğanı kalp atış hızının ve kan basıncının düzenlenmesine katkı sağlar.' },
    { id: 'swallow', label: 'Yutma', desc: 'Yutma refleksinin koordineli ve güvenli gerçekleşmesine katkıda bulunur.' },
    { id: 'cough', label: 'Öksürme / Hapşırma', desc: 'Solunum yollarını korumaya yönelik öksürme ve hapşırma gibi istemsiz tepkileri yönetir.' },
    { id: 'vomit', label: 'Kusma', desc: 'Sindirim sistemini koruyan istemsiz kusma tepkisinin oluşumunda görev alır.' }
  ];

  const PNS_REGIONS = [
    { id: 'r_arm', label: 'Sağ Kol ve El', pts: [new THREE.Vector3(0, 1.55, -0.08), new THREE.Vector3(-0.68, 1.5, 0), new THREE.Vector3(-0.88, 0.85, 0.02), new THREE.Vector3(-0.95, -0.15, 0.06)] },
    { id: 'l_arm', label: 'Sol Kol ve El', pts: [new THREE.Vector3(0, 1.55, -0.08), new THREE.Vector3(0.68, 1.5, 0), new THREE.Vector3(0.88, 0.85, 0.02), new THREE.Vector3(0.95, -0.15, 0.06)] },
    { id: 'torso', label: 'Gövde', pts: [new THREE.Vector3(0, 1.15, -0.1), new THREE.Vector3(0.32, 0.9, 0.14), new THREE.Vector3(0.28, 0.35, 0.2)] },
    { id: 'r_leg', label: 'Sağ Bacak ve Ayak', pts: [new THREE.Vector3(0, 0.0, -0.1), new THREE.Vector3(-0.24, -0.45, 0), new THREE.Vector3(-0.28, -1.35, 0.02), new THREE.Vector3(-0.3, -2.45, 0.08)] },
    { id: 'l_leg', label: 'Sol Bacak ve Ayak', pts: [new THREE.Vector3(0, 0.0, -0.1), new THREE.Vector3(0.24, -0.45, 0), new THREE.Vector3(0.28, -1.35, 0.02), new THREE.Vector3(0.3, -2.45, 0.08)] }
  ];

  const SENSE_SCENARIOS = [
    { id: 'light', label: 'Işık (Görmek)', organ: 'Göz', color: 0xfacc15, path: 'Işık → Gözdeki alıcılar → Görme siniri → Beyin', desc: 'Nesnelerden gelen ışık gözde algılanır; oluşan görsel bilgi sinirlerle beyne iletilerek değerlendirilir.' },
    { id: 'sound', label: 'Ses (Duymak)', organ: 'Kulak', color: 0x38bdf8, path: 'Ses → Kulaktaki alıcılar → İşitme siniri → Beyin', desc: 'Ses dalgaları kulakta uyarıya dönüşür; işitme siniriyle beyne taşınarak anlamlandırılır.' },
    { id: 'touch', label: 'Dokunma', organ: 'Deri', color: 0xf97316, path: 'Temas → Derideki alıcılar → Sinirler → Omurilik → Beyin', desc: 'Sıcaklık, basınç ve dokunma bilgisi deriden sinirler ve omurilik üzerinden beyne iletilir.' },
    { id: 'smell', label: 'Koku', organ: 'Burun', color: 0x10b981, path: 'Koku tanecikleri → Burun alıcıları → Koku siniri → Beyin', desc: 'Havada yayılan koku tanecikleri burundaki alıcıları uyarır ve bilgi beyinde değerlendirilir.' },
    { id: 'taste', label: 'Tat', organ: 'Dil', color: 0xec4899, path: 'Tatlı/ekşi maddeler → Dil alıcıları → Sinirler → Beyin', desc: 'Sıvıdaki tat maddeleri dildeki alıcıları uyarır; oluşan bilgi sinirlerle beyne ulaştırılır.' }
  ];

  const state = {
    viewFilter: 'all', // all | cns | pns
    showSkeleton: false,
    hideVertebrae: false,
    brainScenario: 'raise_hand',
    cerebScenario: 'one_leg',
    medullaScenario: 'heart',
    pnsDirection: 'both', // afferent | efferent | both
    pnsRegion: 'r_arm',
    senseScenario: 'light'
  };

  function buildPnsCurves() {
    const curves = [];
    // Arms
    curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.56, -0.08), new THREE.Vector3(-0.62, 1.5, 0), new THREE.Vector3(-0.84, 0.92, 0.02), new THREE.Vector3(-0.96, -0.22, 0.06)]));
    curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.56, -0.08), new THREE.Vector3(0.62, 1.5, 0), new THREE.Vector3(0.84, 0.92, 0.02), new THREE.Vector3(0.96, -0.22, 0.06)]));
    // Secondary arm branches
    curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.78, 1.15, 0), new THREE.Vector3(-0.92, 0.85, 0.09), new THREE.Vector3(-0.99, 0.15, 0.12)]));
    curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(0.78, 1.15, 0), new THREE.Vector3(0.92, 0.85, 0.09), new THREE.Vector3(0.99, 0.15, 0.12)]));
    // Torso ribs nerves
    for (let i = 0; i < 4; i++) {
      const y = 1.32 - i * 0.28;
      curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(0, y, -0.1), new THREE.Vector3(-0.34, y - 0.04, 0.04), new THREE.Vector3(-0.3, y - 0.08, 0.22)]));
      curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(0, y, -0.1), new THREE.Vector3(0.34, y - 0.04, 0.04), new THREE.Vector3(0.3, y - 0.08, 0.22)]));
    }
    // Legs
    curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.0, -0.11), new THREE.Vector3(-0.24, -0.45, 0), new THREE.Vector3(-0.28, -1.45, 0.02), new THREE.Vector3(-0.3, -2.55, 0.08)]));
    curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.0, -0.11), new THREE.Vector3(0.24, -0.45, 0), new THREE.Vector3(0.28, -1.45, 0.02), new THREE.Vector3(0.3, -2.55, 0.08)]));
    curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.26, -1.05, 0), new THREE.Vector3(-0.35, -1.55, 0.07), new THREE.Vector3(-0.32, -2.2, 0.05)]));
    curves.push(new THREE.CatmullRomCurve3([new THREE.Vector3(0.26, -1.05, 0), new THREE.Vector3(0.35, -1.55, 0.07), new THREE.Vector3(0.32, -2.2, 0.05)]));
    return curves;
  }

  function registerCnsParts(viewer, cns) {
    viewer.registerPart('brain', cns.brain, {
      label: 'Beyin',
      location: 'Kafatası içi (üst bölüm)',
      role: 'Öğrenme, düşünme, hafıza, karar verme, konuşma, duyulardan gelen bilgilerin değerlendirilmesi ve istemli hareketlerin yönetilmesi.',
      extra: 'Açlık, susuzluk ve vücut sıcaklığının düzenlenmesine de katkı sağlar. (6. sınıf kapsamında lob ayrıntılarına girilmez.)',
      example: 'Kitap okuma, problem çözme, elini kaldırma',
      note: 'Renk yalnızca eğitim amacıyla ayırt etmek için kullanılmıştır.',
      pinOffset: new THREE.Vector3(0, 0.34, 0)
    });
    viewer.registerPart('cerebellum', cns.cerebellum, {
      label: 'Beyincik',
      location: 'Beynin arka-alt bölümü',
      role: 'Dengeye katkı sağlama, kaslar arasındaki koordinasyonu düzenleme ve hareketlerin düzgün/uyumlu gerçekleşmesine yardımcı olma.',
      example: 'Tek ayak üzerinde durma, bisiklet sürme, topa vurma',
      note: 'Beyincik hareketleri tek başına başlatmaz; uyumlu ve dengeli gerçekleşmesine yardımcı olur.',
      pinOffset: new THREE.Vector3(-0.38, -0.05, -0.15)
    });
    viewer.registerPart('medulla', cns.medulla, {
      label: 'Omurilik Soğanı',
      location: 'Beyin sapının alt bölümü',
      role: 'Solunumun, kalp atışının ve kan basıncının düzenlenmesine katkı; yutma, öksürme, hapşırma, kusma gibi istemsiz tepkiler.',
      example: 'Öksürme, yutma, solunum hızının uyumu',
      note: 'Kalbin kendi ritim oluşturma özelliği vardır; omurilik soğanı kalbin her atışını doğrudan başlatmaz.',
      pinOffset: new THREE.Vector3(0.35, -0.05, -0.02)
    });
    viewer.registerPart('spinalCord', cns.spinalCord, {
      label: 'Omurilik',
      location: 'Omurga kanalının içi',
      role: 'Beyin ile vücudun diğer bölümleri arasındaki iletişim ve bazı reflekslerin gerçekleşmesi.',
      example: 'Sıcak nesneden elin çekilmesi, diz kapağı refleksi',
      note: 'Omurilik ile omurga aynı yapı değildir! Omurga kemikten yapılmış koruyucu sütundur.',
      pinOffset: new THREE.Vector3(0.3, 0.25, -0.08)
    });
  }

  function buildFullBodyScene(viewer) {
    const body = C().createHumanBodyShell({ opacity: 0.25 });
    viewer.addToScene(body);
    viewer.registerShell(body, 0.28);

    const sk = C().createSkeletonGroup();
    sk.visible = state.showSkeleton;
    viewer.addToScene(sk);

    const cns = C().createCNSOrgans({ brainColor: 0xf43f5e, cerebColor: 0xf59e0b, medullaColor: 0xa855f7, cordColor: CNS_COLOR });
    const cnsGrp = new THREE.Group();
    cnsGrp.add(cns.brain, cns.cerebellum, cns.medulla, cns.spinalCord);
    viewer.addToScene(cnsGrp);
    registerCnsParts(viewer, cns);

    const pnsGrp = new THREE.Group();
    const pnsMat = C().mat(PNS_COLOR, { roughness: 0.35, emissive: PNS_COLOR, emissiveIntensity: 0.16 });
    const curves = buildPnsCurves();
    curves.forEach((cv, idx) => {
      pnsGrp.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 20, idx < 2 || idx > 11 ? 0.026 : 0.015, 7, false), pnsMat));
    });
    viewer.addToScene(pnsGrp);
    viewer.registerPart('pnsNetwork', pnsGrp, {
      label: 'Çevresel Sinirler',
      location: 'Kollar, eller, bacaklar, ayaklar ve gövde',
      role: 'Vücuttan gelen uyarıları merkezî sinir sistemine, merkezden gelen komutları ise kaslara ve ilgili yapılara taşır.',
      example: 'El kaslarına hareket komutunun iletilmesi',
      note: 'Merkezî ve çevresel sinir sistemi renkleri yalnızca eğitim amacıyla ayırt etmek için kullanılmıştır.',
      pinOffset: new THREE.Vector3(-0.98, 0.55, 0.1)
    });

    const cnsVisible = state.viewFilter !== 'pns';
    const pnsVisible = state.viewFilter !== 'cns';
    ['brain', 'cerebellum', 'medulla', 'spinalCord'].forEach((id) => viewer.setPartVisible(id, cnsVisible));
    viewer.setPartVisible('pnsNetwork', pnsVisible);

    const upPulse = C().createSignalPulses(curves[0], 0xfacc15, 3, 0.048);
    const dnPulse = C().createSignalPulses(curves[1], 0x22d3ee, 3, 0.048);
    const spinePulse = C().createSignalPulses(cns.cordCurve, 0xfef08a, 3, 0.05);
    viewer.addToScene(upPulse.group);
    viewer.addToScene(dnPulse.group);
    viewer.addToScene(spinePulse.group);

    viewer.setCameraView([0, 0.3, 7.6], [0, -0.05, 0]);
    viewer.setDuration(8);
    viewer.setUpdateHandler((p) => {
      upPulse.group.visible = pnsVisible;
      dnPulse.group.visible = pnsVisible;
      spinePulse.group.visible = cnsVisible;
      upPulse.update(p, true);
      dnPulse.update(p, false);
      spinePulse.update(p, false);
    });
  }

  function buildBrainScene(viewer) {
    const sc = BRAIN_SCENARIOS.find((x) => x.id === state.brainScenario) || BRAIN_SCENARIOS[0];
    const body = C().createHumanBodyShell({ opacity: 0.24 });
    viewer.addToScene(body);
    viewer.registerShell(body, 0.26);

    const cns = C().createCNSOrgans({ brainColor: 0xf43f5e, cerebColor: 0xfdba74, medullaColor: 0xd8b4fe, cordColor: 0xfde047 });
    viewer.addToScene(cns.brain); viewer.addToScene(cns.cerebellum); viewer.addToScene(cns.medulla); viewer.addToScene(cns.spinalCord);
    registerCnsParts(viewer, cns);

    const rArmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 2.42, 0.02),
      new THREE.Vector3(0, 1.98, -0.06),
      new THREE.Vector3(0, 1.56, -0.08),
      new THREE.Vector3(-0.68, 1.5, 0),
      new THREE.Vector3(-0.88, 0.72, 0.04)
    ]);
    const rArmNerve = new THREE.Mesh(new THREE.TubeGeometry(rArmCurve, 26, 0.024, 8, false), C().mat(PNS_COLOR));
    viewer.addToScene(rArmNerve);
    const pulse = C().createSignalPulses(rArmCurve, 0xfacc15, 4, 0.052);
    viewer.addToScene(pulse.group);

    // Optional visual cue icon sphere near eye/ear/book
    const cue = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 14),
      C().mat(state.brainScenario === 'hear' ? 0x38bdf8 : (state.brainScenario === 'see' || state.brainScenario === 'read' ? 0xfacc15 : 0x10b981), { emissive: 0x0ea5e9, emissiveIntensity: 0.45 })
    );
    cue.position.set(0.55, 2.48, 0.42);
    cue.visible = state.brainScenario !== 'raise_hand';
    viewer.addToScene(cue);

    const rightArm = body.userData.rightArm;
    viewer.setCameraView(state.brainScenario === 'raise_hand' ? [-0.2, 1.45, 5.2] : [0.55, 2.45, 2.25], state.brainScenario === 'raise_hand' ? [-0.15, 1.3, 0] : [0, 2.38, 0]);
    viewer.setDuration(6.5);
    viewer.setUpdateHandler((p) => {
      if (state.brainScenario === 'raise_hand') {
        pulse.group.visible = true;
        pulse.update(p, false);
        const lift = p < 0.35 ? 0 : (p < 0.7 ? (p - 0.35) / 0.35 : 1 - (p - 0.7) / 0.3);
        rightArm.rotation.z = -lift * 2.15;
      } else {
        pulse.group.visible = false;
        rightArm.rotation.z = 0;
        cue.scale.setScalar(0.85 + Math.sin(p * Math.PI * 4) * 0.18);
      }
    });
    setTimeout(() => viewer.selectPart('brain', false), 60);
    return sc;
  }

  function buildCerebellumScene(viewer) {
    const body = C().createHumanBodyShell({ opacity: 0.32 });
    viewer.addToScene(body);
    viewer.registerShell(body, 0.34);
    const cns = C().createCNSOrgans({ brainColor: 0xfda4af, cerebColor: 0xf59e0b, medullaColor: 0xc084fc, cordColor: 0xfde047 });
    viewer.addToScene(cns.brain); viewer.addToScene(cns.cerebellum); viewer.addToScene(cns.medulla); viewer.addToScene(cns.spinalCord);
    registerCnsParts(viewer, cns);

    const propGrp = new THREE.Group();
    if (state.cerebScenario === 'bike') {
      const w1 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 22), C().mat(0x1e293b));
      w1.position.set(0, -2.55, 0.75); w1.rotation.y = Math.PI / 2;
      const w2 = w1.clone(); w2.position.z = -0.65;
      propGrp.add(w1, w2);
    } else if (state.cerebScenario === 'kick') {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), C().mat(0xffffff));
      ball.position.set(0.32, -2.6, 0.55); propGrp.add(ball); propGrp.userData.ball = ball;
    } else if (state.cerebScenario === 'line_walk') {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 3.8), C().mat(0xf59e0b));
      line.position.set(0, -2.84, 0); propGrp.add(line);
    } else if (state.cerebScenario === 'balance_board') {
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.65), C().mat(0x92400e));
      board.position.set(0, -2.72, 0); propGrp.add(board); propGrp.userData.board = board;
    }
    viewer.addToScene(propGrp);

    const { leftLeg, rightLeg, rightArm, leftArm } = body.userData;
    viewer.setCameraView([2.6, 0.5, 6.2], [0, -0.1, 0]);
    viewer.setDuration(5.5);
    viewer.setUpdateHandler((p) => {
      const w = Math.sin(p * Math.PI * 2);
      if (state.cerebScenario === 'one_leg') {
        leftLeg.rotation.x = -0.65 - w * 0.08;
        rightArm.rotation.z = -1.1 + w * 0.12;
        leftArm.rotation.z = 1.1 + w * 0.12;
      } else if (state.cerebScenario === 'bike') {
        leftLeg.rotation.x = w * 0.48; rightLeg.rotation.x = -w * 0.48;
      } else if (state.cerebScenario === 'kick') {
        const k = Math.max(0, Math.sin(p * Math.PI * 2));
        leftLeg.rotation.x = -k * 0.9;
        if (propGrp.userData.ball) propGrp.userData.ball.position.z = 0.55 + (p > 0.25 ? (p - 0.25) * 3.2 : 0);
      } else if (state.cerebScenario === 'line_walk') {
        leftLeg.rotation.x = w * 0.25; rightLeg.rotation.x = -w * 0.25;
        rightArm.rotation.z = -0.95; leftArm.rotation.z = 0.95;
      } else if (state.cerebScenario === 'balance_board') {
        body.rotation.z = w * 0.08;
        if (propGrp.userData.board) propGrp.userData.board.rotation.z = w * 0.12;
      }
    });
    setTimeout(() => viewer.selectPart('cerebellum', false), 60);
  }

  function buildMedullaScene(viewer) {
    const body = C().createHumanBodyShell({ opacity: 0.2 });
    viewer.addToScene(body);
    viewer.registerShell(body, 0.22);
    const cns = C().createCNSOrgans({ brainColor: 0xfecdd3, cerebColor: 0xfde68a, medullaColor: 0xa855f7, cordColor: 0xfef08a });
    viewer.addToScene(cns.brain); viewer.addToScene(cns.cerebellum); viewer.addToScene(cns.medulla); viewer.addToScene(cns.spinalCord);
    registerCnsParts(viewer, cns);

    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 16), C().mat(0xdc2626, { bump: true }));
    heart.scale.set(0.95, 1.18, 0.85); heart.position.set(0.1, 1.05, 0.14);
    const lungL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), C().mat(0xfb7185, { transparent: true, opacity: 0.6 }));
    lungL.scale.set(0.75, 1.38, 0.72); lungL.position.set(-0.24, 1.12, 0.06);
    const lungR = lungL.clone(); lungR.position.x = 0.24;
    viewer.addToScene(heart); viewer.addToScene(lungL); viewer.addToScene(lungR);

    viewer.registerPart('heartLink', heart, { label: 'Kalp (Kendi Ritmine Sahip)', location: 'Göğüs boşluğu', role: 'Kalp kendi ritmini oluşturabilir. Omurilik soğanı, kalp atış hızının düzenlenmesine katkı sağlar.', pinOffset: new THREE.Vector3(0.28, -0.05, 0.18) });
    viewer.registerPart('lungsLink', lungL, { label: 'Akciğerler (Solunum)', location: 'Göğüs kafesi', role: 'Omurilik soğanı solunum hızının düzenlenmesine katkı sağlar.', pinOffset: new THREE.Vector3(-0.36, 0.12, 0.1) });

    const linkCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.04, -0.04), new THREE.Vector3(0.06, 1.58, 0.05), new THREE.Vector3(0.1, 1.12, 0.12)]);
    viewer.addToScene(new THREE.Mesh(new THREE.TubeGeometry(linkCurve, 18, 0.018, 8, false), C().mat(0xc084fc)));
    const pulse = C().createSignalPulses(linkCurve, 0xe879f9, 3, 0.04);
    viewer.addToScene(pulse.group);

    viewer.setCameraView([0.9, 1.65, 3.65], [0, 1.58, 0]);
    viewer.setDuration(5);
    viewer.setUpdateHandler((p) => {
      pulse.update(p, false);
      const beat = 1 + Math.abs(Math.sin(p * Math.PI * 8)) * 0.14;
      heart.scale.set(0.95 * beat, 1.18 * beat, 0.85 * beat);
      const br = 1 + Math.sin(p * Math.PI * 2) * 0.12;
      lungL.scale.set(0.75 * br, 1.38 * br, 0.72 * br);
      lungR.scale.set(0.75 * br, 1.38 * br, 0.72 * br);
    });
    setTimeout(() => viewer.selectPart('medulla', false), 60);
  }

  function buildSpinalScene(viewer) {
    const grp = new THREE.Group();
    const sk = C().createSkeletonGroup();
    const vertebrae = sk.userData.vertebrae;
    vertebrae.visible = !state.hideVertebrae;
    grp.add(vertebrae);

    const cordCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.85, -0.14), new THREE.Vector3(0, 1.1, -0.15), new THREE.Vector3(0, 0.4, -0.13), new THREE.Vector3(0, -0.25, -0.14)]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 26, 0.052, 12, false), C().mat(0xfacc15, { bump: true }));
    grp.add(cord);

    // Exiting spinal nerves (pairs)
    const nMat = C().mat(PNS_COLOR);
    for (let i = 0; i < 9; i++) {
      const y = -0.1 + i * 0.22;
      [-1, 1].forEach((s) => {
        const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(0, y, -0.14), new THREE.Vector3(s * 0.22, y - 0.04, -0.05), new THREE.Vector3(s * 0.52, y - 0.12, 0.08)]);
        grp.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 10, 0.016, 6, false), nMat));
      });
    }
    grp.position.set(0, -0.78, 0.14);
    viewer.addToScene(grp);

    viewer.registerPart('omurilik', cord, {
      label: 'Omurilik (Sinir Organı)',
      location: 'Omurga kanalının içinde',
      role: 'Beyin ile vücudun diğer bölümleri arasındaki iletişimi sağlar ve bazı refleksleri yönetir.',
      note: 'Omurilik ile omurga AYNI YAPI DEĞİLDİR. Omurga kemik yapıdır; omurilik onun içindeki sinir yapısıdır.',
      pinOffset: new THREE.Vector3(0.32, 0.2, 0.1)
    });
    viewer.registerPart('omurga', vertebrae, {
      label: 'Omurga (Kemik Sütun)',
      location: 'Sırt bölgesinde',
      role: 'Üst üste dizilmiş omur kemiklerinden oluşur ve omuriliği dış darbelerden korur.',
      note: 'Yan panelden "Omurga Kemiklerini Gizle/Göster" ile omuriliği açıkça görebilirsin.',
      pinOffset: new THREE.Vector3(-0.36, 0.55, 0.05)
    });

    const pulse = C().createSignalPulses(cordCurve, 0x38bdf8, 4, 0.048);
    pulse.group.position.set(0, -0.78, 0.14);
    viewer.addToScene(pulse.group);

    viewer.setCameraView([1.3, 0.1, 3.3], [0, 0, 0]);
    viewer.setDuration(4.5);
    viewer.setUpdateHandler((p) => { pulse.update(p, false); });
  }

  function buildPnsScene(viewer) {
    const body = C().createHumanBodyShell({ opacity: 0.24 });
    viewer.addToScene(body);
    viewer.registerShell(body, 0.26);
    const cns = C().createCNSOrgans({ brainColor: 0xf43f5e, cerebColor: 0xf59e0b, medullaColor: 0xa855f7, cordColor: CNS_COLOR });
    viewer.addToScene(cns.brain); viewer.addToScene(cns.cerebellum); viewer.addToScene(cns.medulla); viewer.addToScene(cns.spinalCord);
    registerCnsParts(viewer, cns);

    const curves = buildPnsCurves();
    curves.forEach((cv) => {
      viewer.addToScene(new THREE.Mesh(new THREE.TubeGeometry(cv, 16, 0.015, 6, false), C().mat(0x94a3b8, { transparent: true, opacity: 0.45 })));
    });

    const reg = PNS_REGIONS.find((r) => r.id === state.pnsRegion) || PNS_REGIONS[0];
    const regCurve = new THREE.CatmullRomCurve3(reg.pts);
    const regMesh = new THREE.Mesh(new THREE.TubeGeometry(regCurve, 26, 0.042, 10, false), C().mat(PNS_COLOR, { emissive: PNS_COLOR, emissiveIntensity: 0.35 }));
    viewer.addToScene(regMesh);
    viewer.registerPart('selRegion', regMesh, { label: `Seçili Yol: ${reg.label}`, location: reg.label, role: 'Sarı ışıklar vücuttan merkeze gelen uyarıları; mavi/camgöbeği ışıklar merkezden kasa giden komutları temsil eder.', pinOffset: new THREE.Vector3(0, 0.35, 0.15) });

    const aff = C().createSignalPulses(regCurve, 0xfacc15, 3, 0.055);
    const eff = C().createSignalPulses(regCurve, 0x22d3ee, 3, 0.055);
    viewer.addToScene(aff.group); viewer.addToScene(eff.group);

    viewer.setCameraView([0, 0.1, 7.2], [0, -0.1, 0]);
    viewer.setDuration(4.8);
    viewer.setUpdateHandler((p) => {
      aff.group.visible = state.pnsDirection === 'afferent' || state.pnsDirection === 'both';
      eff.group.visible = state.pnsDirection === 'efferent' || state.pnsDirection === 'both';
      aff.update(p, true); // Vücuttan merkeze
      eff.update(p + 0.5, false); // Merkezden kasa
    });
  }

  function buildSensesScene(viewer) {
    const s = SENSE_SCENARIOS.find((x) => x.id === state.senseScenario) || SENSE_SCENARIOS[0];
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.1, 28, 22), C().mat(0x93c5fd, { transparent: true, opacity: 0.25, depthWrite: false }));
    head.scale.set(0.9, 1.05, 1.0);
    viewer.addToScene(head);
    viewer.registerShell(head, 0.26);

    const brain = new THREE.Group();
    const hL = new THREE.Mesh(new THREE.SphereGeometry(0.54, 24, 18), C().mat(0xf43f5e, { gyri: true }));
    hL.scale.set(0.72, 0.85, 1.15); hL.position.set(-0.22, 0.26, -0.05);
    const hR = hL.clone(); hR.position.x = 0.22;
    brain.add(hL, hR);
    viewer.addToScene(brain);

    const startMap = {
      light: new THREE.Vector3(-0.32, 0.08, 0.98),
      sound: new THREE.Vector3(0.98, 0.0, 0.0),
      touch: new THREE.Vector3(0.45, -1.25, 0.3),
      smell: new THREE.Vector3(0, -0.08, 1.08),
      taste: new THREE.Vector3(0, -0.45, 0.92)
    };
    const st = startMap[s.id] || startMap.light;
    const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), C().mat(s.color, { emissive: s.color, emissiveIntensity: 0.45 }));
    sensor.position.copy(st);
    viewer.addToScene(sensor);

    const pathCurve = new THREE.CatmullRomCurve3([st, new THREE.Vector3(st.x * 0.45, (st.y + 0.25) * 0.5, st.z * 0.35), new THREE.Vector3(0, 0.25, -0.05)]);
    viewer.addToScene(new THREE.Mesh(new THREE.TubeGeometry(pathCurve, 24, 0.036, 8, false), C().mat(s.color)));
    const pulse = C().createSignalPulses(pathCurve, 0xffffff, 4, 0.055);
    viewer.addToScene(pulse.group);

    viewer.registerPart('senseOrgan', sensor, { label: s.organ, location: s.organ, role: s.desc, pinOffset: new THREE.Vector3(0, 0.28, 0.1) });
    viewer.registerPart('senseBrain', brain, { label: 'Beyin (Değerlendirme)', location: 'Kafatası içi', role: s.path, pinOffset: new THREE.Vector3(0, 0.72, 0) });

    viewer.setCameraView([1.8, 0.4, 3.8], [0, 0.05, 0.1]);
    viewer.setDuration(4);
    viewer.setUpdateHandler((p) => { pulse.update(p, false); });
  }

  root.DenetleyiciViewerCore.registerModule('mod1', {
    id: 'mod1',
    num: 1,
    code: 'FB.6.3.6',
    title: 'Sinir Sistemi',
    shortTitle: 'Sinir Sistemi',
    icon: 'fa-solid fa-brain',
    submodels: SUBMODELS,
    defaultSubmodel: 'full_body',
    state,
    brainScenarios: BRAIN_SCENARIOS,
    cerebellumScenarios: CEREBELLUM_SCENARIOS,
    medullaScenarios: MEDULLA_SCENARIOS,
    pnsRegions: PNS_REGIONS,
    senseScenarios: SENSE_SCENARIOS,
    loadModel(viewer, subId) {
      viewer.clearScene();
      switch (subId) {
        case 'brain': buildBrainScene(viewer); break;
        case 'cerebellum': buildCerebellumScene(viewer); break;
        case 'medulla': buildMedullaScene(viewer); break;
        case 'spinal': buildSpinalScene(viewer); break;
        case 'pns': buildPnsScene(viewer); break;
        case 'senses': buildSensesScene(viewer); break;
        default: buildFullBodyScene(viewer);
      }
    },
    renderControlsHtml(subId) {
      if (subId === 'full_body') {
        return `
          <div class="dl-box">
            <h4 class="dl-box-title"><i class="fa-solid fa-sliders"></i> Görüntüleme Filtreleri</h4>
            <div class="dl-opt-grid" style="margin-bottom:6px;">
              <button type="button" class="dl-opt-btn ${state.viewFilter === 'all' ? 'active' : ''}" data-m1f="all">Bütün Sinir Sistemi</button>
              <button type="button" class="dl-opt-btn ${state.viewFilter === 'cns' ? 'active' : ''}" data-m1f="cns">Merkezî Sinir Sistemi</button>
              <button type="button" class="dl-opt-btn ${state.viewFilter === 'pns' ? 'active' : ''}" data-m1f="pns">Çevresel Sinir Sistemi</button>
              <button type="button" class="dl-opt-btn ${state.showSkeleton ? 'active' : ''}" id="dl-m1-skel">İskelet ile Görünüm</button>
            </div>
            <div class="dl-alert dl-alert-info">Merkezî (pembe/turuncu/mor/kırmızı-pembe) ve çevresel (mavi) sinir sistemi renkleri <b>yalnızca eğitim amacıyla</b> ayırt etmek için kullanılmıştır.</div>
          </div>`;
      }
      if (subId === 'brain') {
        const cur = BRAIN_SCENARIOS.find((x) => x.id === state.brainScenario) || BRAIN_SCENARIOS[0];
        return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-brain"></i> Beyin Günlük Yaşam Senaryoları</h4><div class="dl-opt-grid">${BRAIN_SCENARIOS.map((s) => `<button type="button" class="dl-opt-btn ${state.brainScenario === s.id ? 'active' : ''}" data-m1b="${s.id}">${s.label}</button>`).join('')}</div><div class="dl-alert dl-alert-info" style="margin-top:7px;">${cur.desc}</div></div>`;
      }
      if (subId === 'cerebellum') {
        const cur = CEREBELLUM_SCENARIOS.find((x) => x.id === state.cerebScenario) || CEREBELLUM_SCENARIOS[0];
        return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-person-biking"></i> Beyincik Senaryoları</h4><div class="dl-opt-grid">${CEREBELLUM_SCENARIOS.map((s) => `<button type="button" class="dl-opt-btn ${state.cerebScenario === s.id ? 'active' : ''}" data-m1c="${s.id}">${s.label}</button>`).join('')}</div><div class="dl-alert dl-alert-warn" style="margin-top:7px;">${cur.desc} <b>Not:</b> Beyincik hareketleri tek başına başlatmaz.</div></div>`;
      }
      if (subId === 'medulla') {
        const cur = MEDULLA_SCENARIOS.find((x) => x.id === state.medullaScenario) || MEDULLA_SCENARIOS[0];
        return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-heart-pulse"></i> Omurilik Soğanı Görevleri</h4><div class="dl-opt-grid">${MEDULLA_SCENARIOS.map((s) => `<button type="button" class="dl-opt-btn ${state.medullaScenario === s.id ? 'active' : ''}" data-m1m="${s.id}">${s.label}</button>`).join('')}</div><div class="dl-alert dl-alert-warn" style="margin-top:7px;">${cur.desc}</div></div>`;
      }
      if (subId === 'spinal') {
        return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-bone"></i> Omurilik ve Omurga Ayrımı</h4><button type="button" class="dl-ctrl-btn ${state.hideVertebrae ? 'active' : ''}" id="dl-m1-vert" style="width:100%;justify-content:center;padding:8px;">${state.hideVertebrae ? 'Omurga Kemiklerini Göster' : 'Omurga Kemiklerini Gizle'}</button><div class="dl-alert dl-alert-warn" style="margin-top:7px;"><b>Önemli:</b> Omurilik ve omurga aynı yapı değildir. Omurga kemik sütundur; omurilik onun içindeki sinir sistemi organıdır.</div></div>`;
      }
      if (subId === 'pns') {
        return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-route"></i> Vücut Bölgesi &amp; İleti Yönü</h4><div class="dl-opt-grid" style="margin-bottom:6px;">${PNS_REGIONS.map((r) => `<button type="button" class="dl-opt-btn ${state.pnsRegion === r.id ? 'active' : ''}" data-m1r="${r.id}">${r.label}</button>`).join('')}</div><div style="display:flex;gap:5px;flex-wrap:wrap;"><button type="button" class="dl-ctrl-btn ${state.pnsDirection === 'afferent' ? 'active' : ''}" data-m1d="afferent">Vücut → Merkez</button><button type="button" class="dl-ctrl-btn ${state.pnsDirection === 'efferent' ? 'active' : ''}" data-m1d="efferent">Merkez → Kas</button><button type="button" class="dl-ctrl-btn ${state.pnsDirection === 'both' ? 'active' : ''}" data-m1d="both">İki Yön</button></div><div class="dl-alert dl-alert-info" style="margin-top:6px;"><b>Renk Kodu:</b> Sarı = Vücuttan merkeze uyarı · Mavi = Merkezden kasa komut (eğitim amaçlıdır).</div></div>`;
      }
      if (subId === 'senses') {
        const cur = SENSE_SCENARIOS.find((x) => x.id === state.senseScenario) || SENSE_SCENARIOS[0];
        return `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-eye"></i> Duyu Organları ve Sinirsel İletim</h4><div class="dl-opt-grid">${SENSE_SCENARIOS.map((s) => `<button type="button" class="dl-opt-btn ${state.senseScenario === s.id ? 'active' : ''}" data-m1s="${s.id}">${s.label}</button>`).join('')}</div><div class="dl-alert dl-alert-info" style="margin-top:7px;"><b>Yol:</b> ${cur.path}<br/>${cur.desc}</div></div>`;
      }
      return '';
    },
    bindControls(container, reload) {
      container.querySelectorAll('[data-m1f]').forEach((b) => { b.onclick = () => { state.viewFilter = b.getAttribute('data-m1f'); reload(); }; });
      const sk = container.querySelector('#dl-m1-skel');
      if (sk) sk.onclick = () => { state.showSkeleton = !state.showSkeleton; reload(); };
      container.querySelectorAll('[data-m1b]').forEach((b) => { b.onclick = () => { state.brainScenario = b.getAttribute('data-m1b'); reload(); }; });
      container.querySelectorAll('[data-m1c]').forEach((b) => { b.onclick = () => { state.cerebScenario = b.getAttribute('data-m1c'); reload(); }; });
      container.querySelectorAll('[data-m1m]').forEach((b) => { b.onclick = () => { state.medullaScenario = b.getAttribute('data-m1m'); reload(); }; });
      const vt = container.querySelector('#dl-m1-vert');
      if (vt) vt.onclick = () => { state.hideVertebrae = !state.hideVertebrae; reload(); };
      container.querySelectorAll('[data-m1r]').forEach((b) => { b.onclick = () => { state.pnsRegion = b.getAttribute('data-m1r'); reload(); }; });
      container.querySelectorAll('[data-m1d]').forEach((b) => { b.onclick = () => { state.pnsDirection = b.getAttribute('data-m1d'); reload(); }; });
      container.querySelectorAll('[data-m1s]').forEach((b) => { b.onclick = () => { state.senseScenario = b.getAttribute('data-m1s'); reload(); }; });
    }
  });
})(window);
