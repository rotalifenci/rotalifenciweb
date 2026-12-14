/**
 * ROTALI FENCİ – SÜRTÜNME KUVVETİ SANAL LABORATUVARI
 * Ana Uygulama Denetleyicisi: 11 Bölüm, 22 Deney, 24 Günlük Yaşam, 1453 Tarihi Bilim,
 * 5 STEM Görevi, 10 Canlı Grafik Türü, Deney Defteri, 64 Soruluk Sınav ve Öğretmen Modu
 */
(function () {
  'use strict';

  const P = window.FrictionPhysics;
  const C = window.FrictionContent;
  const S3D = window.FrictionScene3D;
  const STORAGE_KEY = 'rotalifenci_surtunme_lab_v1';

  // Kalıcı öğrenci ilerleme durumu
  let store = loadStore();
  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      completedExps: [],
      completedScenarios: [],
      completedStem: [],
      historyTested: [],
      badges: [],
      points: 0,
      notebook: [],
      quizBestScore: 0
    };
  }
  function saveStore() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) {}
    updateHud();
  }

  function addPoints(pts) {
    store.points = (store.points || 0) + pts;
    evaluateBadges();
    saveStore();
  }

  function unlockBadge(badgeId) {
    if (!store.badges.includes(badgeId)) {
      store.badges.push(badgeId);
    }
  }

  function evaluateBadges() {
    const done = new Set(store.completedExps || []);
    if (done.has('exp-1')) unlockBadge('badge-dedektif');
    if (done.has('exp-2') || done.has('exp-5') || done.has('exp-22')) unlockBadge('badge-yuzey');
    if (done.has('exp-3') || done.has('exp-4') || done.has('exp-20')) unlockBadge('badge-dinamometre');
    if (done.has('exp-6') || done.has('exp-7') || done.has('exp-8') || done.has('exp-9')) unlockBadge('badge-su');
    if (done.has('exp-10') || done.has('exp-11') || done.has('exp-12') || done.has('exp-13') || done.has('exp-14')) unlockBadge('badge-hava');
    if (done.has('exp-15') || done.has('exp-16') || done.has('exp-17') || done.has('exp-19') || done.has('exp-21')) unlockBadge('badge-ulasim');
    if ((store.completedStem || []).length >= 1) unlockBadge('badge-muhendis');
    if ((store.notebook || []).length >= 1) unlockBadge('badge-arastirmaci');
    if ((store.quizBestScore || 0) >= 80) unlockBadge('badge-profesor');
  }

  // Aktif oturum durumu
  const state = {
    view: 'menu', // 'menu' | 'section' | 'experiment'
    activeSectionId: 'sec-1',
    activeExpId: 'exp-1',
    expTab: 'control', // 'predict' | 'control' | 'chart' | 'variables'
    isRunning: false,
    isPaused: false,
    slowMo: false,
    showArrows: true,
    showStreamlines: true,
    teacherMode: false,
    teacherLockVars: false,
    teacherShowKey: false,
    panelHidden: false,
    stepper: P.createStepper(P.FIXED_DT),

    // Deney parametreleri
    params: {
      appliedForce: 14,
      direction: 1,
      pushDuration: 0.6,
      surface: 'ahsap',
      compareLanes: ['buz', 'ahsap', 'zimpara'],
      objectType: 'ahsap_blok',
      initialVelocity: 5.0,
      mass: 1.0,
      transportMode: 'surukleme',
      fluidShape: 'damla',
      fluidMode: 'constant_speed',
      targetSpeed: 2.0,
      driveForce: 28,
      shipType: 'hiz_teknesi',
      hullBow: 'sivri',
      swimmerPose: 'akici',
      dropHeight: 10,
      parachuteSize: 'orta',
      parachuteShape: 'kubbe',
      parachuteVent: 1.0,
      compareThreeParachutes: false,
      vehicleType: 'spor_otomobil',
      windSpeed: 20,
      equalFrontalArea: false,
      cyclistPose: 'egik',
      shoeType: 'spor',
      surfaceShoe: 'kuru_asfalt',
      tireType: 'yaz',
      compareTireType: '',
      roadCondition: 'kuru_asfalt',
      speedKmh: 60,
      brakeLever: 15,
      paperType: 'puruzlu',
      pencilType: 'kursun',
      penPressure: 65,
      eraserMode: false,
      lubricated: false,
      gearLoad: 20,
      wardrobeMethod: 'surukleme',
      hasBearing: true,
      explodeBearing: false,
      sledBase: 'cilali',
      slopeDeg: 22
    },

    // Fizik durumları
    sim: {},
    recordedTrials: [],
    seriesPoints: [],
    predictions: {},
    varAnswers: {},

    // Günlük Yaşam
    scenarioFilter: 'all',
    activeScenarioId: 'sc-1',
    scenarioResultMsg: '',
    scenarioWhyOpen: false,

    // 1453 Tarihi
    historyMethod: 'silindir_kutuk',
    historySimState: P.createDynamometerState(),

    // STEM
    activeStemId: 'stem-1',
    stemStep: 1,
    stemSelections: {
      'stem-1': { body: 'akici', wheelType: 'sert_plastik', wheelSize: 'orta', mass: '0.8', axle: 'yagli_mil' },
      'stem-2': { tire: 'yaz', brakePad: 'cift_disk', road: 'islak_asfalt' },
      'stem-3': { bow: 'yuvarlak', width: 'orta', length: 'kisa', lockMotor: 'locked' },
      'stem-4': { size: 'orta', shape: 'kubbe', material: 'kagit' },
      'stem-5': { nose: 'yuvarlak', roof: 'yuksek_kutu', rear: 'kut_arka' }
    },
    stemHistory: {},

    // Sınav
    quizQuestions: [],
    quizIdx: 0,
    quizAnswers: {},
    quizChecked: {},
    quizFinished: false,
    quizInteractiveSim: null
  };

  const sceneMgr = S3D.createSceneManager(document.getElementById('webgl-container'));
  const panelBody = document.getElementById('panel-body');
  const telemetryEl = document.getElementById('live-telemetry');
  const sectionJump = document.getElementById('section-jump-select');

  function escHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function updateHud() {
    const totalItems = C.EXPERIMENTS.length + C.STEM_TASKS.length + 1;
    const doneCount = (store.completedExps || []).length + (store.completedStem || []).length + ((store.historyTested || []).length > 0 ? 1 : 0);
    const pct = Math.min(100, Math.round((doneCount / totalItems) * 100));
    document.getElementById('hud-progress-pct').textContent = '%' + pct;
    document.getElementById('hud-points').textContent = String(store.points || 0);
    document.getElementById('hud-badge-count').textContent = String((store.badges || []).length);
  }

  function populateSectionDropdown() {
    let html = '<option value="menu">🏠 Ana Menü – 11 Bölüm</option>';
    C.SECTIONS.forEach(function (sec) {
      html += '<option value="' + sec.id + '">' + sec.num + '. ' + escHtml(sec.title) + '</option>';
    });
    sectionJump.innerHTML = html;
  }

  function getActiveExp() {
    return C.EXPERIMENTS.find(function (e) { return e.id === state.activeExpId; }) || C.EXPERIMENTS[0];
  }

  // =========================================================
  // FİZİK DURUMU BAŞLATMA VE ADIMLAMA
  // =========================================================
  function resetSimulationState() {
    state.isRunning = false;
    state.isPaused = false;
    state.stepper.reset();
    state.seriesPoints = [];
    const exp = getActiveExp();

    if (state.view === 'section' && state.activeSectionId === 'sec-8') {
      state.historySimState = P.createDynamometerState();
      sceneMgr.loadScene('history_1453', { historyMethod: state.historyMethod });
      renderTelemetry();
      return;
    }

    if (state.view === 'section' && state.activeSectionId === 'sec-7') {
      const sc = C.DAILY_SCENARIOS.find(function (x) { return x.id === state.activeScenarioId; }) || C.DAILY_SCENARIOS[0];
      sceneMgr.loadScene('daily_3d', { modelKey: sc.modelKey, surface: sc.category === 'useful' ? 'ahsap' : 'buz' });
      state.sim = { x: 0 };
      renderTelemetry();
      return;
    }

    if (state.view === 'section' && state.activeSectionId === 'sec-9') {
      const task = C.STEM_TASKS.find(function (t) { return t.id === state.activeStemId; }) || C.STEM_TASKS[0];
      const sel = state.stemSelections[task.id] || {};
      if (task.id === 'stem-1') {
        state.sim = { kind: 'stem1', cars: [P.createSolidState({ initialVelocity: 8, surface: 'ahsap' })] };
        sceneMgr.loadScene('stem1_car', { roadCondition: 'ahsap' });
      } else if (task.id === 'stem-2') {
        state.sim = { kind: 'stem2', cars: [P.createBrakingState(72)] };
        sceneMgr.loadScene('stem2_brake', { roadCondition: sel.road || 'islak_asfalt', tireType: sel.tire });
      } else if (task.id === 'stem-3') {
        state.sim = { kind: 'stem3', fluid: P.createFluidState() };
        sceneMgr.loadScene('stem3_boat', { hullBow: sel.bow });
      } else if (task.id === 'stem-4') {
        state.sim = { kind: 'stem4', drops: [P.createDropState(10)] };
        sceneMgr.loadScene('stem4_parachute', { parachuteSize: sel.size, parachuteShape: sel.shape, dropHeight: 10 });
      } else {
        state.sim = { kind: 'stem5', fluid: P.createFluidState() };
        sceneMgr.loadScene('stem5_car', { customParts: { nose: sel.nose, roof: sel.roof, rear: sel.rear } });
      }
      renderTelemetry();
      return;
    }

    if (state.view !== 'experiment') {
      sceneMgr.loadScene('main_lab');
      renderTelemetry();
      return;
    }

    const p = state.params;
    if (exp.id === 'exp-1') {
      state.sim = { kind: 'solid', solid: P.createSolidState({ initialVelocity: 0, direction: p.direction }) };
      sceneMgr.loadScene('exp1_push', { surface: p.surface, objectType: p.objectType });
    } else if (exp.id === 'exp-2') {
      const lanes = p.compareLanes.slice(0, 3);
      state.sim = {
        kind: 'lanes',
        laneIds: lanes,
        lanes: lanes.map(function () { return P.createSolidState({ initialVelocity: p.initialVelocity }); })
      };
      sceneMgr.loadScene('exp2_surfaces', { lanes: lanes, objectType: p.objectType });
    } else if (exp.id === 'exp-3' || exp.id === 'exp-4' || exp.id === 'exp-5' || exp.id === 'exp-20') {
      state.sim = { kind: 'dyna', dyna: P.createDynamometerState() };
      const sk = exp.id === 'exp-3' ? 'exp3_dynamometer' : (exp.id === 'exp-4' ? 'exp4_mass' : (exp.id === 'exp-5' ? 'exp5_rolling' : 'exp20_wardrobe'));
      const mVal = exp.id === 'exp-20' ? 40 : p.mass;
      const tr = exp.id === 'exp-5' ? p.transportMode : (exp.id === 'exp-20' ? p.wardrobeMethod : 'surukleme');
      sceneMgr.loadScene(sk, { surface: p.surface, objectType: p.objectType, mass: mVal, transportMode: tr });
    } else if (exp.id === 'exp-6' || exp.id === 'exp-7' || exp.id === 'exp-9') {
      state.sim = { kind: 'fluid', fluid: P.createFluidState() };
      const sk = exp.id === 'exp-6' ? 'exp6_water_shapes' : (exp.id === 'exp-7' ? 'exp7_ships' : 'exp9_swimmer');
      sceneMgr.loadScene(sk, { fluidShape: p.fluidShape, shipType: p.shipType, hullBow: p.hullBow, swimmerPose: p.swimmerPose, showStreamlines: state.showStreamlines });
    } else if (exp.id === 'exp-8') {
      state.sim = { kind: 'air_water', split: [P.createFluidState(), P.createFluidState()] };
      sceneMgr.loadScene('exp8_air_vs_water', { fluidShape: p.fluidShape, showStreamlines: state.showStreamlines });
    } else if (exp.id === 'exp-10') {
      state.sim = { kind: 'drops', labels: ['Düz Kâğıt', 'Buruşturulmuş Kâğıt'], drops: [P.createDropState(p.dropHeight), P.createDropState(p.dropHeight)] };
      sceneMgr.loadScene('exp10_paper', { dropHeight: p.dropHeight });
    } else if (exp.id === 'exp-11') {
      if (p.compareThreeParachutes) {
        state.sim = { kind: 'drops', labels: ['Küçük (0.5 m²)', 'Orta (1.1 m²)', 'Büyük (2.0 m²)'], drops: [P.createDropState(p.dropHeight), P.createDropState(p.dropHeight), P.createDropState(p.dropHeight)] };
      } else {
        state.sim = { kind: 'drops', labels: ['Seçilen Paraşüt'], drops: [P.createDropState(p.dropHeight)] };
      }
      sceneMgr.loadScene('exp11_parachute', { dropHeight: p.dropHeight, parachuteSize: p.parachuteSize, parachuteShape: p.parachuteShape, compareThree: p.compareThreeParachutes });
    } else if (exp.id === 'exp-12' || exp.id === 'exp-13') {
      state.sim = { kind: 'wind', fluid: P.createFluidState() };
      sceneMgr.loadScene(exp.id === 'exp-12' ? 'exp12_wind_tunnel' : 'exp13_cyclist', { vehicleType: p.vehicleType, cyclistPose: p.cyclistPose, showStreamlines: state.showStreamlines });
    } else if (exp.id === 'exp-14') {
      state.sim = {
        kind: 'drops',
        labels: ['Hava: Metal Bilye', 'Hava: Kuş Tüyü', 'Vakum: Metal Bilye', 'Vakum: Kuş Tüyü'],
        drops: [P.createDropState(p.dropHeight), P.createDropState(p.dropHeight), P.createDropState(p.dropHeight), P.createDropState(p.dropHeight)]
      };
      sceneMgr.loadScene('exp14_vacuum', { dropHeight: p.dropHeight });
    } else if (exp.id === 'exp-15') {
      const info = P.evaluateShoeGrip(p.shoeType, p.surfaceShoe, 40);
      state.sim = { kind: 'shoe', shoeInfo: info, x: 0, springForce: 0 };
      sceneMgr.loadScene('exp15_shoes', { shoeType: p.shoeType, surfaceShoe: p.surfaceShoe });
    } else if (exp.id === 'exp-16') {
      const cars = [P.createBrakingState(p.speedKmh)];
      if (p.compareTireType) cars.push(P.createBrakingState(p.speedKmh));
      state.sim = { kind: 'braking', cars: cars };
      sceneMgr.loadScene('exp16_tires', { roadCondition: p.roadCondition, tireType: p.tireType, compareTire: p.compareTireType });
    } else if (exp.id === 'exp-17') {
      state.sim = { kind: 'bike', bike: { angle: 0, omega: 16, heatLevel: 20, time: 0 } };
      sceneMgr.loadScene('exp17_bike_brake');
    } else if (exp.id === 'exp-18') {
      state.sim = { kind: 'pencil', strokes: 0 };
      sceneMgr.loadScene('exp18_pencil', { paperType: p.paperType });
    } else if (exp.id === 'exp-19') {
      state.sim = { kind: 'gears', gears: { angle: 0, lossWatts: 0, requiredPowerWatts: 0, energyLostJ: 0, tempC: 24, time: 0 } };
      sceneMgr.loadScene('exp19_gears');
    } else if (exp.id === 'exp-21') {
      state.sim = { kind: 'bearing', bearing: { angle: 0, omega: 24, time: 0 } };
      sceneMgr.loadScene('exp21_bearing');
    } else if (exp.id === 'exp-22') {
      state.sim = { kind: 'sled', sled: { v: 0, a: 0, distance: 0, time: 0, finished: false } };
      sceneMgr.loadScene('exp22_sled', { sledBase: p.sledBase });
    }
    renderTelemetry();
  }

  function stepActiveSimulation(dt) {
    const p = state.params;

    if (state.view === 'section' && state.activeSectionId === 'sec-8') {
      P.stepDynamometerPull(state.historySimState, { mass: 120, surface: state.historyMethod === 'surukleme' ? 'toprak' : 'ahsap', transportMode: state.historyMethod, constantVelocityMode: true }, dt);
      if (state.historySimState.time >= 4.0) {
        state.isRunning = false;
        if (!store.historyTested.includes(state.historyMethod)) store.historyTested.push(state.historyMethod);
        addPoints(15);
      }
      return;
    }

    if (state.view === 'section' && state.activeSectionId === 'sec-9') {
      const task = C.STEM_TASKS.find(function (t) { return t.id === state.activeStemId; });
      const sel = state.stemSelections[task.id] || {};
      if (state.sim.kind === 'stem1') {
        const car = state.sim.cars[0];
        const wType = task.params[1].options.find(function (o) { return o.id === sel.wheelType; }) || task.params[1].options[0];
        const wSize = task.params[2].options.find(function (o) { return o.id === sel.wheelSize; }) || task.params[2].options[0];
        const ax = task.params[4].options.find(function (o) { return o.id === sel.axle; }) || task.params[4].options[0];
        const bodyOpt = task.params[0].options.find(function (o) { return o.id === sel.body; }) || task.params[0].options[0];
        const effMu = wType.rollMu * wSize.sizeMult * ax.axleMult * bodyOpt.aeroMult;
        // Özel yuvarlanma yavaşlaması
        const a = -effMu * P.G;
        const vNext = Math.max(0, car.v + a * dt);
        const dx = 0.5 * (car.v + vNext) * dt;
        car.x += dx; car.distance += dx; car.v = vNext; car.time += dt;
        if (car.v <= 0.001) {
          car.stopped = true; state.isRunning = false;
          recordStemIteration(task.id, sel, Number(car.distance.toFixed(2)), 'm', car.distance >= 45);
        }
      } else if (state.sim.kind === 'stem2') {
        const car = state.sim.cars[0];
        const pad = task.params[1].options.find(function (o) { return o.id === sel.brakePad; }) || task.params[1].options[1];
        P.stepBraking(car, { road: sel.road || 'islak_asfalt', tire: sel.tire || 'yaz', speedKmh: 72, brakeEfficiency: pad.eff }, dt);
        if (car.stopped) {
          state.isRunning = false;
          recordStemIteration(task.id, sel, Number(car.distance.toFixed(2)), 'm', car.distance <= 32);
        }
      } else if (state.sim.kind === 'stem3') {
        const bow = task.params[0].options.find(function (o) { return o.id === sel.bow; }) || task.params[0].options[1];
        const w = task.params[1].options.find(function (o) { return o.id === sel.width; }) || task.params[1].options[1];
        const len = task.params[2].options.find(function (o) { return o.id === sel.length; }) || task.params[2].options[0];
        const spd = sel.lockMotor === 'free' ? 3.5 : 2.5;
        P.stepFluidHorizontal(state.sim.fluid, { medium: 'water', mode: 'constant_speed', targetSpeed: spd, cd: bow.cd * len.lenMult, area: w.area }, dt);
        if (state.sim.fluid.time >= 3.5) {
          state.isRunning = false;
          recordStemIteration(task.id, sel, Number(state.sim.fluid.fDrag.toFixed(1)), 'N', state.sim.fluid.fDrag <= 45);
        }
      } else if (state.sim.kind === 'stem4') {
        const sz = task.params[0].options.find(function (o) { return o.id === sel.size; }) || task.params[0].options[1];
        const sh = task.params[1].options.find(function (o) { return o.id === sel.shape; }) || task.params[1].options[1];
        const mat = task.params[2].options.find(function (o) { return o.id === sel.material; }) || task.params[2].options[1];
        const d = state.sim.drops[0];
        P.stepVerticalDrop(d, { mass: 2.0, medium: 'air', area: sz.area, cd: sh.cd, ventFactor: mat.vent, deployTime: 0.8 }, dt);
        if (d.landed) {
          state.isRunning = false;
          recordStemIteration(task.id, sel, Number(d.landingVelocity.toFixed(2)), 'm/s', d.landingVelocity <= 4.5);
        }
      } else if (state.sim.kind === 'stem5') {
        const nose = task.params[0].options.find(function (o) { return o.id === sel.nose; }) || task.params[0].options[1];
        const roof = task.params[1].options.find(function (o) { return o.id === sel.roof; }) || task.params[1].options[0];
        const rear = task.params[2].options.find(function (o) { return o.id === sel.rear; }) || task.params[2].options[0];
        const cdTotal = nose.cdDelta + roof.cdDelta + rear.cdDelta;
        P.stepFluidHorizontal(state.sim.fluid, { medium: 'air', mode: 'constant_speed', targetSpeed: 25, cd: cdTotal, area: 2.0 }, dt);
        if (state.sim.fluid.time >= 2.5) {
          state.isRunning = false;
          recordStemIteration(task.id, sel, Number(state.sim.fluid.fDrag.toFixed(1)), 'N', state.sim.fluid.fDrag <= 220);
        }
      }
      return;
    }

    if (state.view === 'section' && state.activeSectionId === 'sec-11' && state.quizInteractiveSim) {
      const qs = state.quizInteractiveSim;
      if (qs.kind === 'parachute_compare') {
        const areas = [0.5, 1.1, 2.0];
        qs.drops.forEach(function (dr, i) { P.stepVerticalDrop(dr, { mass: 1.0, medium: 'air', area: areas[i], cd: 1.4, deployTime: 0.6 }, dt); });
        if (qs.drops.every(function (d) { return d.landed; })) state.isRunning = false;
      } else if (qs.kind === 'surface_compare') {
        ['buz', 'ahsap', 'zimpara'].forEach(function (sf, i) {
          P.stepSolidMotion(qs.lanes[i], { surface: sf, mass: 1.0, objectType: 'ahsap_blok', pushDuration: 0 }, dt);
        });
        if (qs.lanes.every(function (l) { return l.stopped; })) state.isRunning = false;
      } else if (qs.kind === 'vacuum_compare') {
        P.stepVerticalDrop(qs.drops[0], { mass: 0.1, medium: 'air', area: 0.002, cd: 0.47 }, dt);
        P.stepVerticalDrop(qs.drops[1], { mass: 0.003, medium: 'air', area: 0.03, cd: 1.4 }, dt);
        P.stepVerticalDrop(qs.drops[2], { mass: 0.1, medium: 'vacuum', area: 0.002, cd: 0.47 }, dt);
        P.stepVerticalDrop(qs.drops[3], { mass: 0.003, medium: 'vacuum', area: 0.03, cd: 1.4 }, dt);
        if (qs.drops.every(function (d) { return d.landed; })) state.isRunning = false;
      } else if (qs.kind === 'ship_compare') {
        P.stepFluidHorizontal(qs.split[0], { medium: 'water', mode: 'constant_force', driveForce: 150, cd: 0.92, area: 0.22, mass: 30 }, dt);
        P.stepFluidHorizontal(qs.split[1], { medium: 'water', mode: 'constant_force', driveForce: 150, cd: 0.14, area: 0.22, mass: 30 }, dt);
        if (qs.split[1].time >= 4.0) state.isRunning = false;
      }
      return;
    }

    const exp = getActiveExp();
    const sim = state.sim;
    if (!sim || !sim.kind) return;

    if (sim.kind === 'solid') {
      P.stepSolidMotion(sim.solid, {
        surface: p.surface, objectType: p.objectType, mass: p.mass,
        appliedForce: p.appliedForce, direction: p.direction, pushDuration: p.pushDuration
      }, dt);
      if (state.seriesPoints.length < 180 && Math.round(sim.solid.time * 120) % 12 === 0) {
        state.seriesPoints.push({ t: Number(sim.solid.time.toFixed(2)), v: Number(Math.abs(sim.solid.v).toFixed(2)), d: Number(sim.solid.distance.toFixed(2)) });
      }
      if ((sim.solid.stopped && sim.solid.time >= p.pushDuration) || (p.surface === 'surtnmesiz' && sim.solid.time >= 6.0) || sim.solid.time >= 12.0) {
        finishExperimentRun();
      }
    } else if (sim.kind === 'lanes') {
      sim.lanes.forEach(function (st, idx) {
        P.stepSolidMotion(st, { surface: sim.laneIds[idx], objectType: p.objectType, mass: p.mass, pushDuration: 0 }, dt);
      });
      if (sim.lanes.every(function (st) { return st.stopped || st.time >= 12; })) {
        finishExperimentRun();
      }
    } else if (sim.kind === 'dyna') {
      const mVal = exp.id === 'exp-20' ? 40 : p.mass;
      const tr = exp.id === 'exp-5' ? p.transportMode : (exp.id === 'exp-20' ? p.wardrobeMethod : 'surukleme');
      P.stepDynamometerPull(sim.dyna, {
        surface: p.surface, objectType: p.objectType, mass: mVal, transportMode: tr,
        constantVelocityMode: exp.id === 'exp-3' ? p.constantSpeedPull !== false : true
      }, dt);
      if (sim.dyna.time >= 4.5) finishExperimentRun();
    } else if (sim.kind === 'fluid') {
      let cd = 0.47, area = 0.04, mass = 2.0;
      if (exp.id === 'exp-6') {
        const sh = P.FLUID_SHAPES[p.fluidShape] || P.FLUID_SHAPES.damla;
        cd = sh.cd; area = sh.area;
      } else if (exp.id === 'exp-7') {
        const sp = P.SHIPS[p.shipType] || P.SHIPS.hiz_teknesi;
        const bow = P.HULL_BOWS[p.hullBow] || P.HULL_BOWS.sivri;
        cd = (sp.cd + bow.cd) * 0.5; area = bow.area; mass = sp.mass;
      } else if (exp.id === 'exp-9') {
        cd = p.swimmerPose === 'akici' ? 0.24 : 0.85;
        area = p.swimmerPose === 'akici' ? 0.14 : 0.36;
        mass = 65;
      }
      P.stepFluidHorizontal(sim.fluid, {
        medium: 'water', mode: p.fluidMode, targetSpeed: p.targetSpeed, driveForce: p.driveForce, cd: cd, area: area, mass: mass
      }, dt);
      if (sim.fluid.time >= 4.0) finishExperimentRun();
    } else if (sim.kind === 'air_water') {
      const sh = P.FLUID_SHAPES[p.fluidShape] || P.FLUID_SHAPES.kure;
      P.stepFluidHorizontal(sim.split[0], { medium: 'air', mode: 'constant_speed', targetSpeed: p.targetSpeed, cd: sh.cd, area: sh.area }, dt);
      P.stepFluidHorizontal(sim.split[1], { medium: 'water', mode: 'constant_speed', targetSpeed: p.targetSpeed, cd: sh.cd, area: sh.area }, dt);
      if (sim.split[1].time >= 3.5) finishExperimentRun();
    } else if (sim.kind === 'drops') {
      if (exp.id === 'exp-10') {
        P.stepVerticalDrop(sim.drops[0], { mass: 0.005, medium: 'air', area: 0.062, cd: 1.28 }, dt);
        P.stepVerticalDrop(sim.drops[1], { mass: 0.005, medium: 'air', area: 0.0035, cd: 0.52 }, dt);
      } else if (exp.id === 'exp-11') {
        const areaMap = { kucuk: 0.45, orta: 1.1, buyuk: 2.0 };
        const shapeCd = { duz: 1.15, kubbe: 1.48, konik: 0.95 };
        if (sim.drops.length === 3) {
          ['kucuk', 'orta', 'buyuk'].forEach(function (sz, i) {
            P.stepVerticalDrop(sim.drops[i], { mass: 1.0, medium: 'air', area: areaMap[sz], cd: shapeCd[p.parachuteShape] || 1.4, ventFactor: p.parachuteVent, deployTime: 0.7 }, dt);
          });
        } else {
          P.stepVerticalDrop(sim.drops[0], { mass: 1.0, medium: 'air', area: areaMap[p.parachuteSize] || 1.1, cd: shapeCd[p.parachuteShape] || 1.4, ventFactor: p.parachuteVent, deployTime: 0.7 }, dt);
        }
      } else if (exp.id === 'exp-14') {
        P.stepVerticalDrop(sim.drops[0], { mass: 0.1, medium: 'air', area: 0.002, cd: 0.47 }, dt);
        P.stepVerticalDrop(sim.drops[1], { mass: 0.003, medium: 'air', area: 0.028, cd: 1.4 }, dt);
        P.stepVerticalDrop(sim.drops[2], { mass: 0.1, medium: 'vacuum', area: 0.002, cd: 0.47 }, dt);
        P.stepVerticalDrop(sim.drops[3], { mass: 0.003, medium: 'vacuum', area: 0.028, cd: 1.4 }, dt);
      }
      if (sim.drops.every(function (d) { return d.landed || d.time >= 16; })) finishExperimentRun();
    } else if (sim.kind === 'wind') {
      let cd = 0.30, area = 2.0;
      if (exp.id === 'exp-12') {
        const vh = P.VEHICLES[p.vehicleType] || P.VEHICLES.spor_otomobil;
        cd = vh.cd; area = p.equalFrontalArea ? vh.equalArea : vh.area;
      } else {
        cd = p.cyclistPose === 'egik' ? 0.55 : 1.05;
        area = p.cyclistPose === 'egik' ? 0.34 : 0.62;
      }
      P.stepFluidHorizontal(sim.fluid, { medium: 'air', mode: 'constant_speed', targetSpeed: p.windSpeed, cd: cd, area: area }, dt);
      if (sim.fluid.time >= 3.0) finishExperimentRun();
    } else if (sim.kind === 'shoe') {
      sim.x = Math.min(2.5, sim.x + 1.2 * dt);
      sim.springForce = sim.shoeInfo.requiredForceToSlip;
      if (sim.x >= 2.5) finishExperimentRun();
    } else if (sim.kind === 'braking') {
      P.stepBraking(sim.cars[0], { road: p.roadCondition, tire: p.tireType }, dt);
      if (sim.cars[1]) P.stepBraking(sim.cars[1], { road: p.roadCondition, tire: p.compareTireType }, dt);
      if (sim.cars.every(function (c) { return c.stopped || c.time >= 14; })) finishExperimentRun();
    } else if (sim.kind === 'bike') {
      P.stepBikeBrake(sim.bike, { leverForce: p.brakeLever }, dt);
      if (sim.bike.omega <= 0.02 || sim.bike.time >= 10) finishExperimentRun();
    } else if (sim.kind === 'gears') {
      P.stepGearSystem(sim.gears, { lubricated: p.lubricated, load: p.gearLoad }, dt);
      if (sim.gears.time >= 4.0) finishExperimentRun();
    } else if (sim.kind === 'bearing') {
      P.stepBearingSpin(sim.bearing, { hasBalls: p.hasBearing }, dt);
      if (sim.bearing.omega <= 0.05 || sim.bearing.time >= 10) finishExperimentRun();
    } else if (sim.kind === 'sled') {
      const muMap = { cilali: 0.05, plastik: 0.14, puruzlu: 0.28 };
      P.stepSledSlope(sim.sled, { slopeDeg: p.slopeDeg, baseMu: muMap[p.sledBase] || 0.08, trackLen: 24 }, dt);
      if (state.seriesPoints.length < 180 && Math.round(sim.sled.time * 120) % 12 === 0) {
        state.seriesPoints.push({ t: Number(sim.sled.time.toFixed(2)), v: Number(sim.sled.v.toFixed(2)), d: Number(sim.sled.distance.toFixed(2)) });
      }
      if (sim.sled.finished || sim.sled.time >= 12) finishExperimentRun();
    }
  }

  function finishExperimentRun() {
    state.isRunning = false;
    const exp = getActiveExp();
    const p = state.params;
    const sim = state.sim;
    let label = exp.title;
    let metricValue = 0;
    let unit = '';
    let extra = '';

    if (sim.kind === 'solid') {
      label = (P.SURFACES[p.surface] || P.SURFACES.ahsap).name;
      metricValue = Number(sim.solid.distance.toFixed(2)); unit = 'm';
      extra = 'Sürtünme: ' + Math.abs(sim.solid.fFriction).toFixed(1) + ' N • Süre: ' + sim.solid.time.toFixed(2) + ' s';
    } else if (sim.kind === 'lanes') {
      sim.lanes.forEach(function (st, i) {
        const sName = (P.SURFACES[sim.laneIds[i]] || {}).name || sim.laneIds[i];
        state.recordedTrials.push({
          expId: exp.id, label: sName, value: Number(st.distance.toFixed(2)), unit: 'm',
          detail: 'Süre: ' + st.time.toFixed(2) + ' s • İlk Hız: ' + p.initialVelocity + ' m/s'
        });
      });
      markExpCompleted(exp.id);
      renderExperimentPanel();
      return;
    } else if (sim.kind === 'dyna') {
      const tr = exp.id === 'exp-5' ? p.transportMode : (exp.id === 'exp-20' ? p.wardrobeMethod : 'surukleme');
      label = exp.id === 'exp-4' ? (p.mass + ' kg') : (exp.id === 'exp-3' ? (P.SURFACES[p.surface] || {}).name : (P.TRANSPORT_MODES[tr] || {}).name);
      metricValue = Number(sim.dyna.kineticForce.toFixed(2)); unit = 'N';
      extra = 'Statik Eşik: ' + sim.dyna.staticPeak.toFixed(2) + ' N';
    } else if (sim.kind === 'fluid') {
      label = exp.id === 'exp-6' ? (P.FLUID_SHAPES[p.fluidShape] || {}).name : (exp.id === 'exp-7' ? (P.HULL_BOWS[p.hullBow] || {}).name : (p.swimmerPose === 'akici' ? 'Akıcı Duruş' : 'Geniş Duruş'));
      metricValue = Number(sim.fluid.fDrag.toFixed(1)); unit = 'N';
      extra = 'Hız: ' + sim.fluid.v.toFixed(2) + ' m/s';
    } else if (sim.kind === 'air_water') {
      state.recordedTrials.push({ expId: exp.id, label: 'Hava Ortamı', value: Number(sim.split[0].fDrag.toFixed(2)), unit: 'N', detail: p.targetSpeed + ' m/s' });
      state.recordedTrials.push({ expId: exp.id, label: 'Su Ortamı', value: Number(sim.split[1].fDrag.toFixed(2)), unit: 'N', detail: p.targetSpeed + ' m/s' });
      markExpCompleted(exp.id);
      renderExperimentPanel();
      return;
    } else if (sim.kind === 'drops') {
      sim.drops.forEach(function (dr, i) {
        state.recordedTrials.push({ expId: exp.id, label: sim.labels[i] || ('Cisim ' + (i + 1)), value: Number(dr.time.toFixed(2)), unit: 's', detail: 'İniş Hızı: ' + dr.landingVelocity.toFixed(2) + ' m/s' });
      });
      markExpCompleted(exp.id);
      renderExperimentPanel();
      return;
    } else if (sim.kind === 'wind') {
      label = exp.id === 'exp-12' ? (P.VEHICLES[p.vehicleType] || {}).name : (p.cyclistPose === 'egik' ? 'Öne Eğik Bisikletçi' : 'Dik Bisikletçi');
      metricValue = Number(sim.fluid.fDrag.toFixed(1)); unit = 'N';
      extra = 'Rüzgâr: ' + p.windSpeed + ' m/s';
    } else if (sim.kind === 'shoe') {
      label = sim.shoeInfo.shoeName + ' (' + sim.shoeInfo.surfaceName + ')';
      metricValue = sim.shoeInfo.requiredForceToSlip; unit = 'N';
      extra = sim.shoeInfo.riskLevel;
    } else if (sim.kind === 'braking') {
      label = (P.TIRES[p.tireType] || {}).name + ' / ' + (P.SURFACES[p.roadCondition] || {}).name;
      metricValue = Number(sim.cars[0].distance.toFixed(1)); unit = 'm';
      extra = p.speedKmh + ' km/sa • ' + sim.cars[0].time.toFixed(2) + ' s';
      if (sim.cars[1]) {
        state.recordedTrials.push({ expId: exp.id, label: (P.TIRES[p.compareTireType] || {}).name + ' (Karşılaştırma)', value: Number(sim.cars[1].distance.toFixed(1)), unit: 'm', detail: p.speedKmh + ' km/sa' });
      }
    } else if (sim.kind === 'bike') {
      label = 'Fren Kuvveti ' + p.brakeLever + ' N';
      metricValue = Number(sim.bike.time.toFixed(2)); unit = 's';
      extra = 'Isı eğilimi: ' + Math.round(sim.bike.heatLevel) + ' °C (model)';
    } else if (sim.kind === 'gears') {
      label = p.lubricated ? 'Yağlanmış Sistem' : 'Yağlanmamış Sistem';
      metricValue = Number(sim.gears.lossWatts.toFixed(1)); unit = 'W';
      extra = 'Sıcaklık: ' + sim.gears.tempC.toFixed(1) + ' °C';
    } else if (sim.kind === 'bearing') {
      label = p.hasBearing ? 'Rulmanlı Mil' : 'Rulmansız Mil';
      metricValue = Number(sim.bearing.time.toFixed(2)); unit = 's';
      extra = 'Dönme süresi';
    } else if (sim.kind === 'sled') {
      label = p.sledBase === 'cilali' ? 'Cilalı Taban' : (p.sledBase === 'plastik' ? 'Plastik Taban' : 'Pürüzlü Tahta');
      metricValue = Number(sim.sled.time.toFixed(2)); unit = 's';
      extra = 'Alınan yol: ' + sim.sled.distance.toFixed(1) + ' m';
    }

    state.recordedTrials.push({ expId: exp.id, label: label, value: metricValue, unit: unit, detail: extra });
    markExpCompleted(exp.id);
    renderExperimentPanel();
  }

  function markExpCompleted(expId) {
    if (!store.completedExps.includes(expId)) {
      store.completedExps.push(expId);
      addPoints(25);
    }
  }

  function recordStemIteration(taskId, sel, val, unit, passed) {
    if (!state.stemHistory[taskId]) state.stemHistory[taskId] = [];
    state.stemHistory[taskId].push({ selection: Object.assign({}, sel), value: val, unit: unit, passed: passed, time: new Date().toLocaleTimeString('tr-TR') });
    if (passed && !store.completedStem.includes(taskId)) {
      store.completedStem.push(taskId);
      addPoints(40);
    }
    renderSectionPanel();
  }

  // =========================================================
  // CANLI TELEMETRİ ŞERİDİ
  // =========================================================
  function renderTelemetry() {
    let cards = [];
    const sim = state.sim || {};
    if (state.view === 'section' && state.activeSectionId === 'sec-8') {
      const hs = state.historySimState;
      cards = [
        ['Seçilen Yöntem', (P.TRANSPORT_MODES[state.historyMethod] || {}).name || '-'],
        ['Çekme Kuvveti', hs.kineticForce.toFixed(1) + ' N'],
        ['Alınan Yol', hs.x.toFixed(2) + ' m'],
        ['Geçen Süre', hs.time.toFixed(2) + ' s']
      ];
    } else if (state.view === 'section' && state.activeSectionId === 'sec-9') {
      const hist = state.stemHistory[state.activeStemId] || [];
      const last = hist[hist.length - 1];
      cards = [
        ['STEM Görevi', state.activeStemId.toUpperCase()],
        ['Tasarım Adımı', state.stemStep + ' / 7'],
        ['Test Sayısı', String(hist.length)],
        ['Son Sonuç', last ? (last.value + ' ' + last.unit + (last.passed ? ' (Başarılı)' : ' (Geliştirilebilir)')) : 'Test Bekleniyor']
      ];
    } else if (sim.kind === 'solid') {
      cards = [
        ['Anlık Hız', Math.abs(sim.solid.v).toFixed(2) + ' m/s'],
        ['Alınan Yol', sim.solid.distance.toFixed(2) + ' m'],
        ['Sürtünme Kuvveti', Math.abs(sim.solid.fFriction).toFixed(1) + ' N'],
        ['Uygulanan Kuvvet', Math.abs(sim.solid.fApplied).toFixed(1) + ' N'],
        ['Geçen Süre', sim.solid.time.toFixed(2) + ' s']
      ];
    } else if (sim.kind === 'lanes') {
      cards = sim.lanes.map(function (st, i) {
        const nm = (P.SURFACES[sim.laneIds[i]] || {}).name || '';
        return [nm + ' (Yol / Süre)', st.distance.toFixed(2) + ' m • ' + st.time.toFixed(2) + ' s'];
      });
    } else if (sim.kind === 'dyna') {
      cards = [
        ['Dinamometre Okuması', sim.dyna.springForce.toFixed(2) + ' N'],
        ['Kinetik Sürtünme', sim.dyna.kineticForce.toFixed(2) + ' N'],
        ['Statik Eşik (Max)', sim.dyna.staticPeak.toFixed(2) + ' N'],
        ['Alınan Yol', sim.dyna.x.toFixed(2) + ' m']
      ];
    } else if (sim.kind === 'fluid' || sim.kind === 'wind') {
      const f = sim.fluid;
      cards = [
        ['Anlık Hız', f.v.toFixed(2) + ' m/s'],
        ['Akışkan Direnci', f.fDrag.toFixed(2) + ' N'],
        ['İtme / Çekme', f.fPull.toFixed(2) + ' N'],
        ['Alınan Yol', f.x.toFixed(2) + ' m'],
        ['Geçen Süre', f.time.toFixed(2) + ' s']
      ];
    } else if (sim.kind === 'air_water') {
      cards = [
        ['Hava Direnci', sim.split[0].fDrag.toFixed(3) + ' N'],
        ['Su Direnci', sim.split[1].fDrag.toFixed(2) + ' N'],
        ['Hız', state.params.targetSpeed + ' m/s']
      ];
    } else if (sim.kind === 'drops') {
      cards = sim.drops.map(function (d, i) {
        return [sim.labels[i] || ('Cisim ' + (i + 1)), 'Yükseklik: ' + d.y.toFixed(1) + ' m • ' + d.time.toFixed(2) + ' s'];
      });
    } else if (sim.kind === 'braking') {
      cards = [
        ['Başlangıç Hızı', state.params.speedKmh + ' km/sa'],
        ['Anlık Hız', (sim.cars[0].v * 3.6).toFixed(1) + ' km/sa'],
        ['Fren Mesafesi', sim.cars[0].distance.toFixed(1) + ' m'],
        ['Fren Süresi', sim.cars[0].time.toFixed(2) + ' s']
      ];
    } else if (sim.kind === 'gears') {
      cards = [
        ['Sürtünme Kaybı', sim.gears.lossWatts.toFixed(1) + ' W'],
        ['Gereken Güç', sim.gears.requiredPowerWatts.toFixed(1) + ' W'],
        ['Sıcaklık Eğilimi', sim.gears.tempC.toFixed(1) + ' °C'],
        ['Durum', state.params.lubricated ? 'Yağlı' : 'Yağsız']
      ];
    } else if (sim.kind === 'sled') {
      cards = [
        ['Anlık Hız', sim.sled.v.toFixed(2) + ' m/s'],
        ['Alınan Yol', sim.sled.distance.toFixed(2) + ' m'],
        ['Geçen Süre', sim.sled.time.toFixed(2) + ' s']
      ];
    } else {
      cards = [
        ['Laboratuvar Durumu', '3B Sahne Hazır'],
        ['Öğretim Programı', 'MEB FB.5.2.4'],
        ['Kazanım', 'Tümevarımsal Akıl Yürütme']
      ];
    }

    telemetryEl.innerHTML = cards.map(function (c) {
      return '<div class="flex flex-col"><span class="text-[10px] text-cyan-300 font-semibold truncate">' + escHtml(c[0]) + '</span><span class="font-extrabold text-white maskable-result truncate">' + escHtml(c[1]) + '</span></div>';
    }).join('');
  }

  // =========================================================
  // 10 GERÇEK SİMÜLASYON VERİ GRAFİĞİ MOTORU (CANVAS 2D)
  // =========================================================
  function drawExperimentChart(canvasEl, exp) {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    const W = canvasEl.width = 420;
    const H = canvasEl.height = 250;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const trials = state.recordedTrials.filter(function (t) { return t.expId === exp.id; });
    const isLine = exp.chartType === 'time_velocity' || exp.chartType === 'time_distance';

    if (isLine && state.seriesPoints.length >= 2) {
      const pts = state.seriesPoints;
      const useDist = exp.chartType === 'time_distance';
      const maxT = Math.max(1, pts[pts.length - 1].t);
      const maxY = Math.max(1, Math.max.apply(null, pts.map(function (p) { return useDist ? p.d : p.v; })));
      drawAxes(ctx, W, H, 'Zaman (s)', useDist ? 'Alınan Yol (m)' : 'Hız (m/s)');
      ctx.strokeStyle = '#0891b2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      pts.forEach(function (pt, idx) {
        const x = 52 + (pt.t / maxT) * (W - 76);
        const y = H - 38 - ((useDist ? pt.d : pt.v) / maxY) * (H - 68);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = '#0f294a';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('Son değer: ' + (useDist ? pts[pts.length - 1].d + ' m' : pts[pts.length - 1].v + ' m/s'), W - 140, 22);
      return;
    }

    if (trials.length === 0) {
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Grafik oluşturmak için deneyi en az bir kez çalıştır!', W / 2, H / 2 - 8);
      ctx.font = '11px sans-serif';
      ctx.fillText('Simülasyondan gelen gerçek veriler burada anlık çizilir.', W / 2, H / 2 + 14);
      return;
    }

    const recent = trials.slice(-5);
    const maxVal = Math.max(0.1, Math.max.apply(null, recent.map(function (t) { return t.value; })));
    const yAxisTitle = recent[0].unit === 'N' ? 'Kuvvet / Direnç (N)' : (recent[0].unit === 's' ? 'Süre (s)' : (recent[0].unit === 'W' ? 'Kayıp Güç (W)' : 'Mesafe (m)'));
    drawAxes(ctx, W, H, 'Denemeler', yAxisTitle);

    const plotW = W - 76;
    const barW = Math.min(54, (plotW / recent.length) * 0.65);
    const palette = ['#0891b2', '#1d4ed8', '#0f766e', '#d97706', '#dc2626'];

    recent.forEach(function (t, i) {
      const cx = 56 + (i + 0.5) * (plotW / recent.length);
      const bh = Math.max(4, (t.value / maxVal) * (H - 76));
      const bx = cx - barW / 2;
      const by = H - 38 - bh;
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(bx, by, barW, bh);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t.value + ' ' + t.unit, cx, by - 5);

      const shortLbl = t.label.length > 12 ? t.label.slice(0, 11) + '…' : t.label;
      ctx.font = '10px sans-serif';
      ctx.fillText(shortLbl, cx, H - 22);
    });
  }

  function drawAxes(ctx, W, H, xLbl, yLbl) {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(50, 18); ctx.lineTo(50, H - 38); ctx.lineTo(W - 18, H - 38);
    ctx.stroke();
    ctx.fillStyle = '#0f294a';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(yLbl, 8, 14);
    ctx.textAlign = 'right';
    ctx.fillText(xLbl, W - 18, H - 6);
  }

  // =========================================================
  // PANEL RENDERING (Ana Menü, Deneyler, 24 Senaryo, 1453, STEM, Defter, Sınav)
  // =========================================================
  function renderMenuPanel() {
    state.view = 'menu';
    sectionJump.value = 'menu';
    resetSimulationState();

    let html = '<div class="bg-[#0f294a] text-white p-3.5 rounded-2xl shadow">';
    html += '<h1 class="font-extrabold text-sm sm:text-base">5. Sınıf Sürtünme Kuvveti Laboratuvarı</h1>';
    html += '<p class="text-xs text-cyan-200 mt-1">' + escHtml(C.CURRICULUM_META.outcome) + '</p>';
    html += '</div>';

    html += '<div class="grid grid-cols-1 gap-2">';
    C.SECTIONS.forEach(function (sec) {
      const doneExps = sec.experiments.filter(function (id) { return store.completedExps.includes(id); }).length;
      const badgeText = sec.experiments.length > 0 ? (doneExps + '/' + sec.experiments.length + ' Deney') : (sec.id === 'sec-7' ? '24 Senaryo' : (sec.id === 'sec-9' ? '5 STEM' : (sec.id === 'sec-11' ? '64 Soru' : 'Aç')));
      html += '<button type="button" data-open-sec="' + sec.id + '" class="sec-card text-left p-3 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-cyan-500 transition flex items-center justify-between gap-2 shadow-sm">';
      html += '<div><div class="font-extrabold text-xs sm:text-sm text-[#0f294a]">' + sec.num + '. ' + escHtml(sec.title) + '</div><div class="text-[11px] text-slate-600">' + escHtml(sec.subtitle) + '</div></div>';
      html += '<span class="shrink-0 px-2 py-1 rounded-lg bg-cyan-100 text-cyan-900 font-bold text-[10px]">' + badgeText + '</span>';
      html += '</button>';
    });
    html += '</div>';
    panelBody.innerHTML = html;

    panelBody.querySelectorAll('.sec-card').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openSection(btn.getAttribute('data-open-sec'));
      });
    });
  }

  function openSection(secId) {
    if (secId === 'menu') { renderMenuPanel(); return; }
    state.activeSectionId = secId;
    sectionJump.value = secId;
    const sec = C.SECTIONS.find(function (s) { return s.id === secId; });
    if (sec && sec.experiments.length > 0) {
      state.view = 'experiment';
      state.activeExpId = sec.experiments[0];
      state.expTab = 'control';
      resetSimulationState();
      renderExperimentPanel();
    } else {
      state.view = 'section';
      resetSimulationState();
      renderSectionPanel();
    }
  }

  function openExperiment(expId) {
    const exp = C.EXPERIMENTS.find(function (e) { return e.id === expId; });
    if (!exp) return;
    state.view = 'experiment';
    state.activeSectionId = exp.sectionId;
    state.activeExpId = expId;
    sectionJump.value = exp.sectionId;
    resetSimulationState();
    renderExperimentPanel();
  }

  function renderExperimentPanel() {
    const exp = getActiveExp();
    const sec = C.SECTIONS.find(function (s) { return s.id === exp.sectionId; });
    const locked = state.isRunning || state.teacherLockVars;
    let html = '';

    // Bölüm içindeki deney sekmeleri (Birden fazla deney varsa)
    if (sec && sec.experiments.length > 1) {
      html += '<div class="flex flex-wrap gap-1">';
      sec.experiments.forEach(function (eid) {
        const eo = C.EXPERIMENTS.find(function (x) { return x.id === eid; });
        const active = eid === exp.id;
        const isDone = store.completedExps.includes(eid);
        html += '<button type="button" data-exp="' + eid + '" class="exp-switch px-2 py-1 rounded-lg text-[11px] font-bold border ' + (active ? 'bg-[#0f294a] text-white border-[#0f294a]' : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-sky-50') + '">';
        html += (isDone ? '✓ ' : '') + 'Deney ' + eo.num + '</button>';
      });
      html += '</div>';
    }

    html += '<div class="bg-sky-50 border border-cyan-200 rounded-xl p-2.5">';
    html += '<div class="font-extrabold text-xs sm:text-sm text-[#0f294a]">' + escHtml(exp.title) + '</div>';
    html += '<p class="text-[11px] text-slate-700 mt-0.5">' + escHtml(exp.purpose) + '</p>';
    html += '</div>';

    // Bilimsel Araştırma Alt Sekmeleri
    const tabs = [
      ['predict', '1. Tahmin'],
      ['control', '2. Deney'],
      ['chart', '3. Grafik'],
      ['variables', '4. Defter']
    ];
    html += '<div class="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">';
    tabs.forEach(function (tb) {
      const act = state.expTab === tb[0];
      html += '<button type="button" data-tab="' + tb[0] + '" class="exp-tab-btn py-1.5 rounded-lg text-[11px] font-extrabold ' + (act ? 'bg-cyan-600 text-white shadow' : 'text-slate-700 hover:bg-white') + '">' + tb[1] + '</button>';
    });
    html += '</div>';

    if (state.expTab === 'predict') {
      const savedPred = state.predictions[exp.id];
      html += '<div class="bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-2">';
      html += '<div class="text-xs font-extrabold text-amber-900"><i class="fa-solid fa-lightbulb"></i> Tahmin Et (Doğru cevabı deneyle kendin keşfet!)</div>';
      html += '<p class="text-xs font-semibold text-slate-800">' + escHtml(exp.predictionQuestion) + '</p>';
      exp.predictionOptions.forEach(function (opt, idx) {
        const picked = savedPred === idx;
        html += '<button type="button" data-pred="' + idx + '" class="pred-opt w-full text-left p-2 rounded-lg text-xs font-semibold border ' + (picked ? 'bg-cyan-600 text-white border-cyan-700' : 'bg-white text-slate-800 border-slate-300 hover:bg-sky-50') + '">' + escHtml(opt) + '</button>';
      });
      if (savedPred !== undefined) {
        html += '<div class="text-[11px] font-bold text-emerald-700">✓ Tahminin kaydedildi! Yanlış tahmin ceza getirmez; şimdi "2. Deney" sekmesinden gözlemle.</div>';
      }
      html += '</div>';
    } else if (state.expTab === 'control') {
      // Ortak Oynatma Kontrolleri
      html += '<div class="grid grid-cols-3 gap-1.5">';
      html += '<button type="button" id="ctrl-start" class="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow"><i class="fa-solid fa-play"></i> Başlat</button>';
      html += '<button type="button" id="ctrl-pause" class="py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow">' + (state.isPaused ? '<i class="fa-solid fa-play"></i> Devam Et' : '<i class="fa-solid fa-pause"></i> Duraklat') + '</button>';
      html += '<button type="button" id="ctrl-reset" class="py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-extrabold text-xs shadow"><i class="fa-solid fa-rotate-left"></i> Sıfırla</button>';
      html += '</div>';

      html += '<div class="flex flex-wrap gap-1.5 text-[11px]">';
      html += '<button type="button" id="ctrl-slowmo" class="px-2.5 py-1 rounded-lg border font-bold ' + (state.slowMo ? 'bg-cyan-600 text-white border-cyan-700' : 'bg-white text-slate-700 border-slate-300') + '">Yavaş Çekim</button>';
      html += '<button type="button" id="ctrl-arrows" class="px-2.5 py-1 rounded-lg border font-bold ' + (state.showArrows ? 'bg-cyan-600 text-white border-cyan-700' : 'bg-white text-slate-700 border-slate-300') + '">Kuvvet Okları</button>';
      html += '<button type="button" id="ctrl-stream" class="px-2.5 py-1 rounded-lg border font-bold ' + (state.showStreamlines ? 'bg-cyan-600 text-white border-cyan-700' : 'bg-white text-slate-700 border-slate-300') + '">Akış Çizgileri</button>';
      html += '</div>';

      if (locked) {
        html += '<div class="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg"><i class="fa-solid fa-lock"></i> Kontrollü deney sırasında değişkenler kilitlidir (Sıfırla ile değiştir).</div>';
      }

      // Deney özel değişken kontrolleri
      html += buildExperimentSpecificControls(exp, locked);

      // Deney 18 İnteraktif Çizim Alanı
      if (exp.id === 'exp-18') {
        html += buildPencilInteractivePad();
      }

      // Otomatik Kayıtlı Ölçüm Tablosu
      const trials = state.recordedTrials.filter(function (t) { return t.expId === exp.id; });
      if (trials.length > 0) {
        html += '<div class="border border-slate-200 rounded-xl overflow-hidden">';
        html += '<div class="bg-[#0f294a] text-white px-2.5 py-1.5 text-xs font-bold flex justify-between"><span>Ölçüm Tablosu (Simülasyon)</span><button type="button" id="btn-clear-trials" class="text-[10px] underline">Temizle</button></div>';
        html += '<table class="w-full text-[11px] text-left"><thead class="bg-slate-100"><tr><th class="p-1.5">Koşul</th><th class="p-1.5">Değer</th><th class="p-1.5">Not</th></tr></thead><tbody class="maskable-result">';
        trials.slice(-6).forEach(function (t) {
          html += '<tr class="border-t"><td class="p-1.5 font-semibold">' + escHtml(t.label) + '</td><td class="p-1.5 font-extrabold text-cyan-800">' + t.value + ' ' + t.unit + '</td><td class="p-1.5 text-slate-600">' + escHtml(t.detail) + '</td></tr>';
        });
        html += '</tbody></table></div>';
      }
    } else if (state.expTab === 'chart') {
      html += '<div class="bg-white border border-slate-200 rounded-xl p-2">';
      html += '<div class="text-xs font-extrabold text-[#0f294a] mb-1">Canlı Simülasyon Grafiği</div>';
      html += '<canvas id="exp-chart-canvas" class="w-full h-auto border border-slate-200 rounded-lg maskable-result"></canvas>';
      html += '<p class="text-[10px] text-slate-500 mt-1">Eksen değerleri tamamen yukarıda çalıştırdığın 3B fizik hesaplamalarından alınmıştır.</p>';
      html += '</div>';
    } else if (state.expTab === 'variables') {
      const vq = exp.variablesQuiz;
      const savedV = state.varAnswers[exp.id] || {};
      html += '<div class="space-y-2.5">';
      html += renderVarSelect('Bağımsız Değişken (Değiştirdiğimiz)', 'ind', vq.independentOptions, savedV.ind, vq.independentCorrect);
      html += renderVarSelect('Bağımlı Değişken (Ölçtüğümüz)', 'dep', vq.dependentOptions, savedV.dep, vq.dependentCorrect);
      html += renderVarSelect('Kontrol Edilen (Sabit Tuttuğumuz)', 'ctrl', vq.controlledOptions, savedV.ctrl, vq.controlledCorrect);

      html += '<div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-xs">';
      html += '<div class="font-extrabold text-emerald-900 mb-1">Bilimsel Genelleme:</div>';
      html += '<p class="text-slate-800">' + escHtml(exp.takeaway) + '</p>';
      html += '</div>';

      html += '<div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">';
      html += '<label class="block text-xs font-extrabold text-[#0f294a]">Bu deneyde ne öğrendin? (Gözlem ve Çıkarımın)</label>';
      html += '<textarea id="exp-note-text" rows="3" class="w-full border border-slate-300 rounded-lg p-2 text-xs" placeholder="Kendi cümlelerinle gözlemini ve çıkarımını yaz..."></textarea>';
      html += '<button type="button" id="btn-save-notebook" class="w-full py-2 rounded-xl bg-[#0f294a] hover:bg-cyan-700 text-white font-extrabold text-xs"><i class="fa-solid fa-book-bookmark"></i> Deney Defterime Kaydet</button>';
      html += '</div></div>';
    }

    panelBody.innerHTML = html;
    bindExperimentEvents(exp);
    if (state.expTab === 'chart') {
      drawExperimentChart(document.getElementById('exp-chart-canvas'), exp);
    }
    if (exp.id === 'exp-18' && state.expTab === 'control') {
      initPencilCanvasPad();
    }
  }

  function renderVarSelect(title, key, options, picked, correctIdx) {
    let h = '<div class="bg-white border border-slate-200 rounded-xl p-2 space-y-1">';
    h += '<div class="text-[11px] font-extrabold text-[#0f294a]">' + title + '</div>';
    options.forEach(function (opt, idx) {
      const isPicked = picked === idx;
      const cls = isPicked ? (idx === correctIdx ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-amber-500 text-slate-950 border-amber-600') : 'bg-slate-50 text-slate-800 border-slate-200';
      h += '<button type="button" data-varkey="' + key + '" data-varidx="' + idx + '" class="var-opt-btn w-full text-left px-2 py-1 rounded-lg text-[11px] font-semibold border ' + cls + '">' + escHtml(opt) + '</button>';
    });
    h += '</div>';
    return h;
  }

  function buildExperimentSpecificControls(exp, locked) {
    const p = state.params;
    const dis = locked ? 'disabled' : '';
    let h = '<div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2 text-xs">';
    const ctrl = exp.controls || [];

    if (ctrl.includes('surface')) {
      h += '<div><label class="font-bold text-[#0f294a]">Yüzey Türü:</label><select id="param-surface" ' + dis + ' class="w-full mt-1 border rounded-lg p-1.5 bg-white font-semibold">';
      ['buz', 'cam', 'fayans', 'ahsap', 'hali', 'zimpara', 'surtnmesiz'].forEach(function (sid) {
        h += '<option value="' + sid + '" ' + (p.surface === sid ? 'selected' : '') + '>' + escHtml(P.SURFACES[sid].name) + '</option>';
      });
      h += '</select></div>';
    }
    if (ctrl.includes('compareSurfaces')) {
      h += '<div><div class="font-bold text-[#0f294a] mb-1">Aynı Anda Karşılaştırılacak Yüzeyler (2 veya 3 kulvar):</div><div class="flex flex-wrap gap-1">';
      ['buz', 'cam', 'fayans', 'ahsap', 'hali', 'zimpara'].forEach(function (sid) {
        const active = p.compareLanes.includes(sid);
        h += '<button type="button" ' + dis + ' data-lane="' + sid + '" class="lane-toggle px-2 py-1 rounded text-[11px] font-bold border ' + (active ? 'bg-[#0f294a] text-white' : 'bg-white text-slate-700') + '">' + escHtml(P.SURFACES[sid].name) + '</button>';
      });
      h += '</div></div>';
    }
    if (ctrl.includes('objectType')) {
      h += '<div><label class="font-bold text-[#0f294a]">Cismin Malzemesi:</label><select id="param-obj" ' + dis + ' class="w-full mt-1 border rounded-lg p-1.5 bg-white font-semibold">';
      Object.keys(P.OBJECTS).forEach(function (oid) {
        h += '<option value="' + oid + '" ' + (p.objectType === oid ? 'selected' : '') + '>' + escHtml(P.OBJECTS[oid].name) + '</option>';
      });
      h += '</select></div>';
    }
    if (ctrl.includes('force')) {
      h += '<div><label class="font-bold text-[#0f294a]">İtme Kuvveti: <span class="text-cyan-700">' + p.appliedForce + ' N</span></label>';
      h += '<input id="param-force" ' + dis + ' type="range" min="1" max="28" step="1" value="' + p.appliedForce + '" class="w-full" /></div>';
    }
    if (ctrl.includes('direction')) {
      h += '<div class="flex gap-2"><button type="button" ' + dis + ' id="dir-left" class="flex-1 py-1.5 rounded-lg border font-bold ' + (p.direction === -1 ? 'bg-[#0f294a] text-white' : 'bg-white') + '">← Sola İt</button>';
      h += '<button type="button" ' + dis + ' id="dir-right" class="flex-1 py-1.5 rounded-lg border font-bold ' + (p.direction === 1 ? 'bg-[#0f294a] text-white' : 'bg-white') + '">Sağa İt →</button></div>';
    }
    if (ctrl.includes('initialVelocity')) {
      h += '<div><label class="font-bold text-[#0f294a]">Başlangıç Hızı: <span class="text-cyan-700">' + p.initialVelocity + ' m/s</span></label>';
      h += '<input id="param-v0" ' + dis + ' type="range" min="2" max="10" step="0.5" value="' + p.initialVelocity + '" class="w-full" /></div>';
    }
    if (ctrl.includes('massButtons')) {
      h += '<div><div class="font-bold text-[#0f294a] mb-1">Bloğun Üzerine Kütle Ekle (Sürükle / Tıkla):</div>';
      h += '<div id="mass-drop-zone" class="p-2 border-2 border-dashed border-cyan-500 rounded-lg bg-sky-50 text-center text-[11px] font-bold mb-1.5">Aktif Toplam Kütle: ' + (p.mass < 1 ? (p.mass * 1000) + ' g' : p.mass + ' kg') + ' (Buraya sürükle veya tıkla)</div>';
      h += '<div class="grid grid-cols-4 gap-1">';
      [0.5, 1, 2, 3].forEach(function (mv) {
        h += '<button type="button" draggable="true" ' + dis + ' data-mass="' + mv + '" class="mass-btn py-1 rounded border font-bold ' + (p.mass === mv ? 'bg-amber-500 text-slate-950' : 'bg-white') + '">' + (mv < 1 ? '500 g' : mv + ' kg') + '</button>';
      });
      h += '</div></div>';
    }
    if (ctrl.includes('transportMode')) {
      h += '<div><label class="font-bold text-[#0f294a]">Taşıma Düzeneği:</label><select id="param-transport" ' + dis + ' class="w-full mt-1 border rounded-lg p-1.5 bg-white font-semibold">';
      ['surukleme', 'silindir_kutuk', 'tasima_arabasi'].forEach(function (tid) {
        h += '<option value="' + tid + '" ' + (p.transportMode === tid ? 'selected' : '') + '>' + escHtml(P.TRANSPORT_MODES[tid].name) + '</option>';
      });
      h += '</select></div>';
    }
    if (ctrl.includes('wardrobeMethod')) {
      h += '<div><label class="font-bold text-[#0f294a]">Dolabı Taşıma Yöntemi:</label><select id="param-wardrobe" ' + dis + ' class="w-full mt-1 border rounded-lg p-1.5 bg-white font-semibold">';
      ['surukleme', 'kaydirici', 'tekerlek', 'silindir_kutuk', 'tasima_arabasi'].forEach(function (tid) {
        h += '<option value="' + tid + '" ' + (p.wardrobeMethod === tid ? 'selected' : '') + '>' + escHtml(P.TRANSPORT_MODES[tid].name) + '</option>';
      });
      h += '</select></div>';
    }
    if (ctrl.includes('fluidShape')) {
      h += '<div><label class="font-bold text-[#0f294a]">Cisim Şekli (Eşit kütle ve kesit alanı):</label><select id="param-fluid-shape" ' + dis + ' class="w-full mt-1 border rounded-lg p-1.5 bg-white font-semibold">';
      Object.keys(P.FLUID_SHAPES).forEach(function (fid) {
        h += '<option value="' + fid + '" ' + (p.fluidShape === fid ? 'selected' : '') + '>' + escHtml(P.FLUID_SHAPES[fid].name) + '</option>';
      });
      h += '</select></div>';
    }
    if (ctrl.includes('fluidMode')) {
      h += '<div class="flex gap-1"><button type="button" ' + dis + ' id="fmode-speed" class="flex-1 py-1.5 rounded border font-bold ' + (p.fluidMode === 'constant_speed' ? 'bg-[#0f294a] text-white' : 'bg-white') + '">Sabit Hızda Çek</button>';
      h += '<button type="button" ' + dis + ' id="fmode-force" class="flex-1 py-1.5 rounded border font-bold ' + (p.fluidMode === 'constant_force' ? 'bg-[#0f294a] text-white' : 'bg-white') + '">Sabit Kuvvetle Çek</button></div>';
    }
    if (ctrl.includes('shipType')) {
      h += '<div><label class="font-bold text-[#0f294a]">Deniz Aracı:</label><select id="param-ship" ' + dis + ' class="w-full mt-1 border rounded-lg p-1.5 bg-white font-semibold">';
      Object.keys(P.SHIPS).forEach(function (sid) {
        h += '<option value="' + sid + '" ' + (p.shipType === sid ? 'selected' : '') + '>' + escHtml(P.SHIPS[sid].name) + '</option>';
      });
      h += '</select></div>';
    }
    if (ctrl.includes('hullBow')) {
      h += '<div><label class="font-bold text-[#0f294a]">Kontrollü Ön Gövde Şekli:</label><select id="param-bow" ' + dis + ' class="w-full mt-1 border rounded-lg p-1.5 bg-white font-semibold">';
      Object.keys(P.HULL_BOWS).forEach(function (bid) {
        h += '<option value="' + bid + '" ' + (p.hullBow === bid ? 'selected' : '') + '>' + escHtml(P.HULL_BOWS[bid].name) + '</option>';
      });
      h += '</select></div>';
    }
    if (ctrl.includes('swimmerPose')) {
      h += '<div class="flex gap-1"><button type="button" ' + dis + ' id="swim-akici" class="flex-1 py-1.5 rounded border font-bold ' + (p.swimmerPose === 'akici' ? 'bg-[#0f294a] text-white' : 'bg-white') + '">Akıcı Duruş (Kollar İleri)</button>';
      h += '<button type="button" ' + dis + ' id="swim-genis" class="flex-1 py-1.5 rounded border font-bold ' + (p.swimmerPose === 'genis' ? 'bg-[#0f294a] text-white' : 'bg-white') + '">Geniş Duruş (Kollar Açık)</button></div>';
    }
    if (ctrl.includes('dropHeight')) {
      h += '<div class="flex items-center gap-1 font-bold text-[#0f294a]">Yükseklik:';
      [1, 3, 5, 10].forEach(function (dh) {
        h += '<button type="button" ' + dis + ' data-dh="' + dh + '" class="dh-btn px-2 py-1 rounded border ' + (p.dropHeight === dh ? 'bg-[#0f294a] text-white' : 'bg-white') + '">' + dh + ' m</button>';
      });
      h += '</div>';
    }
    if (ctrl.includes('parachuteSize')) {
      h += '<div class="grid grid-cols-2 gap-1.5">';
      h += '<div><label class="font-bold">Büyüklük:</label><select id="param-psize" ' + dis + ' class="w-full border rounded p-1 bg-white"><option value="kucuk" ' + (p.parachuteSize === 'kucuk' ? 'selected' : '') + '>Küçük</option><option value="orta" ' + (p.parachuteSize === 'orta' ? 'selected' : '') + '>Orta</option><option value="buyuk" ' + (p.parachuteSize === 'buyuk' ? 'selected' : '') + '>Büyük</option></select></div>';
      h += '<div><label class="font-bold">Şekli:</label><select id="param-pshape" ' + dis + ' class="w-full border rounded p-1 bg-white"><option value="kubbe" ' + (p.parachuteShape === 'kubbe' ? 'selected' : '') + '>Kubbeli</option><option value="duz" ' + (p.parachuteShape === 'duz' ? 'selected' : '') + '>Düz</option><option value="konik" ' + (p.parachuteShape === 'konik' ? 'selected' : '') + '>Konik</option></select></div>';
      h += '</div>';
      h += '<label class="flex items-center gap-2 font-bold text-cyan-800"><input id="param-pcompare" ' + dis + ' type="checkbox" ' + (p.compareThreeParachutes ? 'checked' : '') + ' /> Küçük, Orta ve Büyük Paraşütü Aynı Anda Dene</label>';
    }
    if (ctrl.includes('vehicleType')) {
      h += '<div><label class="font-bold text-[#0f294a]">Araç Modeli:</label><select id="param-vehicle" ' + dis + ' class="w-full mt-1 border rounded-lg p-1.5 bg-white font-semibold">';
      Object.keys(P.VEHICLES).forEach(function (vid) {
        h += '<option value="' + vid + '" ' + (p.vehicleType === vid ? 'selected' : '') + '>' + escHtml(P.VEHICLES[vid].name) + '</option>';
      });
      h += '</select></div>';
      h += '<div><label class="font-bold">Rüzgâr Hızı: ' + p.windSpeed + ' m/s</label><input id="param-wind" ' + dis + ' type="range" min="8" max="36" step="2" value="' + p.windSpeed + '" class="w-full" /></div>';
      h += '<label class="flex items-center gap-2 font-bold text-cyan-800"><input id="param-eqarea" ' + dis + ' type="checkbox" ' + (p.equalFrontalArea ? 'checked' : '') + ' /> Ön Kesit Alanını Eşitle (Saf Şekil Etkisi)</label>';
    }
    if (ctrl.includes('cyclistPose')) {
      h += '<div class="flex gap-1"><button type="button" ' + dis + ' id="cyc-egik" class="flex-1 py-1.5 rounded border font-bold ' + (p.cyclistPose === 'egik' ? 'bg-[#0f294a] text-white' : 'bg-white') + '">Öne Eğilen Yarışçı</button>';
      h += '<button type="button" ' + dis + ' id="cyc-dik" class="flex-1 py-1.5 rounded border font-bold ' + (p.cyclistPose === 'dik' ? 'bg-[#0f294a] text-white' : 'bg-white') + '">Dik Oturan Bisikletçi</button></div>';
    }
    if (ctrl.includes('shoeType')) {
      h += '<div class="grid grid-cols-2 gap-1.5">';
      h += '<div><label class="font-bold">Ayakkabı:</label><select id="param-shoe" ' + dis + ' class="w-full border rounded p-1 bg-white">';
      Object.keys(P.SHOES).forEach(function (sid) { h += '<option value="' + sid + '" ' + (p.shoeType === sid ? 'selected' : '') + '>' + escHtml(P.SHOES[sid].name) + '</option>'; });
      h += '</select></div><div><label class="font-bold">Zemin:</label><select id="param-shoesurf" ' + dis + ' class="w-full border rounded p-1 bg-white">';
      ['buz', 'islak_fayans', 'kuru_asfalt', 'toprak', 'cim'].forEach(function (sf) { h += '<option value="' + sf + '" ' + (p.surfaceShoe === sf ? 'selected' : '') + '>' + escHtml(P.SURFACES[sf].name) + '</option>'; });
      h += '</select></div></div>';
    }
    if (ctrl.includes('tireType')) {
      h += '<div class="grid grid-cols-2 gap-1.5">';
      h += '<div><label class="font-bold">1. Araç Lastiği:</label><select id="param-tire" ' + dis + ' class="w-full border rounded p-1 bg-white">';
      Object.keys(P.TIRES).forEach(function (tid) { h += '<option value="' + tid + '" ' + (p.tireType === tid ? 'selected' : '') + '>' + escHtml(P.TIRES[tid].name) + '</option>'; });
      h += '</select></div><div><label class="font-bold">2. Araç (Karşılaştırma):</label><select id="param-tire2" ' + dis + ' class="w-full border rounded p-1 bg-white"><option value="">Tek Araç</option>';
      Object.keys(P.TIRES).forEach(function (tid) { h += '<option value="' + tid + '" ' + (p.compareTireType === tid ? 'selected' : '') + '>' + escHtml(P.TIRES[tid].name) + '</option>'; });
      h += '</select></div></div>';
      h += '<div><label class="font-bold">Yol Koşulu:</label><select id="param-road" ' + dis + ' class="w-full mt-1 border rounded p-1 bg-white">';
      ['kuru_asfalt', 'islak_asfalt', 'kar', 'buz'].forEach(function (rk) { h += '<option value="' + rk + '" ' + (p.roadCondition === rk ? 'selected' : '') + '>' + escHtml(P.SURFACES[rk].name) + '</option>'; });
      h += '</select></div>';
      h += '<div><label class="font-bold">Başlangıç Hızı: ' + p.speedKmh + ' km/sa</label><input id="param-kmh" ' + dis + ' type="range" min="30" max="100" step="10" value="' + p.speedKmh + '" class="w-full" /></div>';
    }
    if (ctrl.includes('brakeLever')) {
      h += '<div><label class="font-bold text-[#0f294a]">Fren Kolu Kuvveti: ' + p.brakeLever + ' N</label><input id="param-lever" type="range" min="0" max="30" step="2" value="' + p.brakeLever + '" class="w-full" /></div>';
    }
    if (ctrl.includes('lubricated')) {
      h += '<div class="flex gap-2"><button type="button" ' + dis + ' id="gear-dry" class="flex-1 py-1.5 rounded border font-bold ' + (!p.lubricated ? 'bg-rose-600 text-white' : 'bg-white') + '">Yağlanmamış Sistem</button>';
      h += '<button type="button" ' + dis + ' id="gear-oil" class="flex-1 py-1.5 rounded border font-bold ' + (p.lubricated ? 'bg-emerald-600 text-white' : 'bg-white') + '">Makine Yağı Uygula</button></div>';
    }
    if (ctrl.includes('hasBearing')) {
      h += '<div class="flex gap-1"><button type="button" ' + dis + ' id="bear-yes" class="flex-1 py-1.5 rounded border font-bold ' + (p.hasBearing ? 'bg-cyan-600 text-white' : 'bg-white') + '">Bilyeli Rulmanlı</button>';
      h += '<button type="button" ' + dis + ' id="bear-no" class="flex-1 py-1.5 rounded border font-bold ' + (!p.hasBearing ? 'bg-rose-600 text-white' : 'bg-white') + '">Rulmansız (Kaymalı)</button></div>';
      h += '<button type="button" id="bear-explode" class="w-full py-1 rounded border bg-white font-bold text-[#0f294a]">' + (p.explodeBearing ? 'Rulmanı Topla / Birleştir' : 'Rulmanı Sök ve İç Bilyeleri İncele') + '</button>';
    }
    if (ctrl.includes('sledBase')) {
      h += '<div><label class="font-bold text-[#0f294a]">Kızak Tabanı:</label><select id="param-sled" ' + dis + ' class="w-full mt-1 border rounded p-1.5 bg-white font-semibold"><option value="cilali" ' + (p.sledBase === 'cilali' ? 'selected' : '') + '>Cilalı & Pürüzsüz Kayak Tabanı</option><option value="plastik" ' + (p.sledBase === 'plastik' ? 'selected' : '') + '>Standart Plastik Taban</option><option value="puruzlu" ' + (p.sledBase === 'puruzlu' ? 'selected' : '') + '>Pürüzlü Tahta Taban</option></select></div>';
    }

    h += '</div>';
    return h;
  }

  function buildPencilInteractivePad() {
    const p = state.params;
    let h = '<div class="bg-amber-50 border border-amber-300 rounded-xl p-2.5 space-y-2 text-xs">';
    h += '<div class="font-extrabold text-amber-900">Etkileşimli Kâğıt & Kalem Çizim Alanı</div>';
    h += '<div class="grid grid-cols-2 gap-1.5">';
    h += '<select id="pad-paper" class="border rounded p-1 bg-white font-semibold"><option value="puruzlu" ' + (p.paperType === 'puruzlu' ? 'selected' : '') + '>Pürüzlü Resim Kâğıdı</option><option value="kaygan" ' + (p.paperType === 'kaygan' ? 'selected' : '') + '>Çok Kaygan Parlak Kâğıt</option></select>';
    h += '<select id="pad-pencil" class="border rounded p-1 bg-white font-semibold"><option value="kursun" ' + (p.pencilType === 'kursun' ? 'selected' : '') + '>Kurşun Kalem</option><option value="boya" ' + (p.pencilType === 'boya' ? 'selected' : '') + '>Kuru Boya Kalemi</option></select>';
    h += '</div>';
    h += '<div><label class="font-bold">Basınç: ' + p.penPressure + '%</label><input id="pad-pressure" type="range" min="15" max="100" value="' + p.penPressure + '" class="w-full" /></div>';
    h += '<div class="flex gap-1"><button type="button" id="pad-draw" class="flex-1 py-1 rounded font-bold ' + (!p.eraserMode ? 'bg-[#0f294a] text-white' : 'bg-white border') + '">Kalemle Çiz</button>';
    h += '<button type="button" id="pad-erase" class="flex-1 py-1 rounded font-bold ' + (p.eraserMode ? 'bg-rose-600 text-white' : 'bg-white border') + '">Silgiyle Sil</button>';
    h += '<button type="button" id="pad-clear" class="px-2 py-1 rounded border bg-white font-bold">Temizle</button></div>';
    h += '<canvas id="pencil-canvas" width="320" height="140" class="w-full border border-amber-400 rounded-lg bg-white cursor-crosshair touch-none"></canvas>';
    h += '</div>';
    return h;
  }

  function initPencilCanvasPad() {
    const cvs = document.getElementById('pencil-canvas');
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = state.params.paperType === 'kaygan' ? '#f8fafc' : '#fffbeb';
    ctx.fillRect(0, 0, cvs.width, cvs.height);
    let drawing = false;

    function pos(e) {
      const r = cvs.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return { x: ((pt.clientX - r.left) / r.width) * cvs.width, y: ((pt.clientY - r.top) / r.height) * cvs.height };
    }
    function stroke(pt) {
      if (state.params.eraserMode) {
        const alpha = state.params.penPressure / 100;
        ctx.fillStyle = 'rgba(255,251,235,' + alpha.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2); ctx.fill();
      } else {
        const roughnessMult = state.params.paperType === 'kaygan' ? 0.16 : 0.92;
        const alpha = Math.min(1, (state.params.penPressure / 100) * roughnessMult);
        ctx.fillStyle = state.params.pencilType === 'boya' ? 'rgba(8,145,178,' + alpha + ')' : 'rgba(30,41,59,' + alpha + ')';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, state.params.paperType === 'kaygan' ? 1.5 : 3.2, 0, Math.PI * 2); ctx.fill();
      }
      state.sim.strokes = (state.sim.strokes || 0) + 1;
    }

    cvs.onpointerdown = function (e) { drawing = true; stroke(pos(e)); };
    cvs.onpointermove = function (e) { if (drawing) stroke(pos(e)); };
    window.addEventListener('pointerup', function () { drawing = false; });

    document.getElementById('pad-paper').onchange = function (e) { state.params.paperType = e.target.value; resetSimulationState(); renderExperimentPanel(); };
    document.getElementById('pad-pencil').onchange = function (e) { state.params.pencilType = e.target.value; };
    document.getElementById('pad-pressure').oninput = function (e) { state.params.penPressure = Number(e.target.value); };
    document.getElementById('pad-draw').onclick = function () { state.params.eraserMode = false; renderExperimentPanel(); };
    document.getElementById('pad-erase').onclick = function () { state.params.eraserMode = true; renderExperimentPanel(); };
    document.getElementById('pad-clear').onclick = function () { ctx.fillStyle = '#fffbeb'; ctx.fillRect(0, 0, cvs.width, cvs.height); };
  }

  function bindExperimentEvents(exp) {
    panelBody.querySelectorAll('.exp-switch').forEach(function (b) {
      b.onclick = function () { openExperiment(b.getAttribute('data-exp')); };
    });
    panelBody.querySelectorAll('.exp-tab-btn').forEach(function (b) {
      b.onclick = function () { state.expTab = b.getAttribute('data-tab'); renderExperimentPanel(); };
    });
    panelBody.querySelectorAll('.pred-opt').forEach(function (b) {
      b.onclick = function () {
        state.predictions[exp.id] = Number(b.getAttribute('data-pred'));
        addPoints(5);
        renderExperimentPanel();
      };
    });
    panelBody.querySelectorAll('.var-opt-btn').forEach(function (b) {
      b.onclick = function () {
        const k = b.getAttribute('data-varkey');
        const idx = Number(b.getAttribute('data-varidx'));
        if (!state.varAnswers[exp.id]) state.varAnswers[exp.id] = {};
        state.varAnswers[exp.id][k] = idx;
        renderExperimentPanel();
      };
    });

    const saveNbBtn = document.getElementById('btn-save-notebook');
    if (saveNbBtn) {
      saveNbBtn.onclick = function () {
        const noteText = (document.getElementById('exp-note-text').value || '').trim() || exp.takeaway;
        const trials = state.recordedTrials.filter(function (t) { return t.expId === exp.id; });
        store.notebook.push({
          id: 'nb-' + Date.now(),
          expId: exp.id,
          title: exp.title,
          purpose: exp.purpose,
          prediction: state.predictions[exp.id] !== undefined ? exp.predictionOptions[state.predictions[exp.id]] : 'Belirtilmedi',
          tools: exp.tools.join(', '),
          conditions: 'Yüzey: ' + (P.SURFACES[state.params.surface] || {}).name + ', Kütle: ' + state.params.mass + ' kg',
          indVar: exp.variablesQuiz.independentOptions[exp.variablesQuiz.independentCorrect],
          depVar: exp.variablesQuiz.dependentOptions[exp.variablesQuiz.dependentCorrect],
          ctrlVar: exp.variablesQuiz.controlledOptions[exp.variablesQuiz.controlledCorrect],
          trials: trials.slice(-5),
          observations: noteText,
          conclusion: exp.takeaway,
          savedAt: new Date().toLocaleString('tr-TR')
        });
        markExpCompleted(exp.id);
        addPoints(20);
        alert('Deney bilimsel defterine kaydedildi!');
      };
    }

    const startBtn = document.getElementById('ctrl-start');
    if (startBtn) startBtn.onclick = function () { if (!state.isRunning) { resetSimulationState(); state.isRunning = true; state.isPaused = false; renderExperimentPanel(); } };
    const pauseBtn = document.getElementById('ctrl-pause');
    if (pauseBtn) pauseBtn.onclick = function () { state.isPaused = !state.isPaused; renderExperimentPanel(); };
    const resetBtn = document.getElementById('ctrl-reset');
    if (resetBtn) resetBtn.onclick = function () { resetSimulationState(); renderExperimentPanel(); };

    const slowBtn = document.getElementById('ctrl-slowmo');
    if (slowBtn) slowBtn.onclick = function () { state.slowMo = !state.slowMo; renderExperimentPanel(); };
    const arrBtn = document.getElementById('ctrl-arrows');
    if (arrBtn) arrBtn.onclick = function () { state.showArrows = !state.showArrows; renderExperimentPanel(); };
    const strBtn = document.getElementById('ctrl-stream');
    if (strBtn) strBtn.onclick = function () { state.showStreamlines = !state.showStreamlines; renderExperimentPanel(); };

    const clearTr = document.getElementById('btn-clear-trials');
    if (clearTr) clearTr.onclick = function () {
      state.recordedTrials = state.recordedTrials.filter(function (t) { return t.expId !== exp.id; });
      renderExperimentPanel();
    };

    // Parametre dinleyicileri
    function bindVal(id, key, num, doReset) {
      const el = document.getElementById(id);
      if (!el) return;
      el.onchange = function (e) {
        state.params[key] = el.type === 'checkbox' ? el.checked : (num ? Number(e.target.value) : e.target.value);
        if (doReset !== false) resetSimulationState();
        renderExperimentPanel();
      };
    }
    bindVal('param-surface', 'surface', false);
    bindVal('param-obj', 'objectType', false);
    bindVal('param-force', 'appliedForce', true);
    bindVal('param-v0', 'initialVelocity', true);
    bindVal('param-transport', 'transportMode', false);
    bindVal('param-wardrobe', 'wardrobeMethod', false);
    bindVal('param-fluid-shape', 'fluidShape', false);
    bindVal('param-ship', 'shipType', false);
    bindVal('param-bow', 'hullBow', false);
    bindVal('param-psize', 'parachuteSize', false);
    bindVal('param-pshape', 'parachuteShape', false);
    bindVal('param-pcompare', 'compareThreeParachutes', false);
    bindVal('param-vehicle', 'vehicleType', false);
    bindVal('param-wind', 'windSpeed', true);
    bindVal('param-eqarea', 'equalFrontalArea', false);
    bindVal('param-shoe', 'shoeType', false);
    bindVal('param-shoesurf', 'surfaceShoe', false);
    bindVal('param-tire', 'tireType', false);
    bindVal('param-tire2', 'compareTireType', false);
    bindVal('param-road', 'roadCondition', false);
    bindVal('param-kmh', 'speedKmh', true);
    bindVal('param-lever', 'brakeLever', true, false);
    bindVal('param-sled', 'sledBase', false);

    panelBody.querySelectorAll('.lane-toggle').forEach(function (b) {
      b.onclick = function () {
        const lid = b.getAttribute('data-lane');
        const idx = state.params.compareLanes.indexOf(lid);
        if (idx >= 0 && state.params.compareLanes.length > 2) state.params.compareLanes.splice(idx, 1);
        else if (idx === -1 && state.params.compareLanes.length < 3) state.params.compareLanes.push(lid);
        resetSimulationState();
        renderExperimentPanel();
      };
    });
    panelBody.querySelectorAll('.mass-btn').forEach(function (b) {
      b.onclick = function () { state.params.mass = Number(b.getAttribute('data-mass')); resetSimulationState(); renderExperimentPanel(); };
      b.ondragstart = function (ev) { ev.dataTransfer.setData('text/plain', b.getAttribute('data-mass')); };
    });
    const dropZ = document.getElementById('mass-drop-zone');
    if (dropZ) {
      dropZ.ondragover = function (e) { e.preventDefault(); };
      dropZ.ondrop = function (e) {
        e.preventDefault();
        const v = Number(e.dataTransfer.getData('text/plain'));
        if (v) { state.params.mass = v; resetSimulationState(); renderExperimentPanel(); }
      };
    }
    panelBody.querySelectorAll('.dh-btn').forEach(function (b) {
      b.onclick = function () { state.params.dropHeight = Number(b.getAttribute('data-dh')); resetSimulationState(); renderExperimentPanel(); };
    });
    const dL = document.getElementById('dir-left'); if (dL) dL.onclick = function () { state.params.direction = -1; resetSimulationState(); renderExperimentPanel(); };
    const dR = document.getElementById('dir-right'); if (dR) dR.onclick = function () { state.params.direction = 1; resetSimulationState(); renderExperimentPanel(); };
    const fmS = document.getElementById('fmode-speed'); if (fmS) fmS.onclick = function () { state.params.fluidMode = 'constant_speed'; resetSimulationState(); renderExperimentPanel(); };
    const fmF = document.getElementById('fmode-force'); if (fmF) fmF.onclick = function () { state.params.fluidMode = 'constant_force'; resetSimulationState(); renderExperimentPanel(); };
    const swA = document.getElementById('swim-akici'); if (swA) swA.onclick = function () { state.params.swimmerPose = 'akici'; resetSimulationState(); renderExperimentPanel(); };
    const swG = document.getElementById('swim-genis'); if (swG) swG.onclick = function () { state.params.swimmerPose = 'genis'; resetSimulationState(); renderExperimentPanel(); };
    const cyE = document.getElementById('cyc-egik'); if (cyE) cyE.onclick = function () { state.params.cyclistPose = 'egik'; resetSimulationState(); renderExperimentPanel(); };
    const cyD = document.getElementById('cyc-dik'); if (cyD) cyD.onclick = function () { state.params.cyclistPose = 'dik'; resetSimulationState(); renderExperimentPanel(); };
    const gD = document.getElementById('gear-dry'); if (gD) gD.onclick = function () { state.params.lubricated = false; resetSimulationState(); renderExperimentPanel(); };
    const gO = document.getElementById('gear-oil'); if (gO) gO.onclick = function () { state.params.lubricated = true; resetSimulationState(); renderExperimentPanel(); };
    const bY = document.getElementById('bear-yes'); if (bY) bY.onclick = function () { state.params.hasBearing = true; resetSimulationState(); renderExperimentPanel(); };
    const bN = document.getElementById('bear-no'); if (bN) bN.onclick = function () { state.params.hasBearing = false; resetSimulationState(); renderExperimentPanel(); };
    const bE = document.getElementById('bear-explode'); if (bE) bE.onclick = function () { state.params.explodeBearing = !state.params.explodeBearing; renderExperimentPanel(); };
  }

  // =========================================================
  // BÖLÜM 7, 8, 9, 10, 11 PANEL RENDERLARI
  // =========================================================
  function renderSectionPanel() {
    const sid = state.activeSectionId;
    if (sid === 'sec-7') return renderDailyScenariosSection();
    if (sid === 'sec-8') return renderHistory1453Section();
    if (sid === 'sec-9') return renderStemSection();
    if (sid === 'sec-10') return renderNotebookSection();
    if (sid === 'sec-11') return renderQuizSection();
  }

  function renderDailyScenariosSection() {
    const scList = C.DAILY_SCENARIOS.filter(function (s) {
      return state.scenarioFilter === 'all' || s.category === state.scenarioFilter;
    });
    const active = C.DAILY_SCENARIOS.find(function (s) { return s.id === state.activeScenarioId; }) || scList[0];

    let html = '<div class="bg-[#0f294a] text-white p-3 rounded-xl"><div class="font-extrabold text-sm">7. Günlük Yaşamda Sürtünme (24 Etkileşimli Sahne)</div><div class="text-[11px] text-cyan-200">Her seçenekte 3B sahnede etkiyi gözlemle!</div></div>';
    html += '<div class="flex gap-1 text-[11px] font-bold">';
    html += '<button type="button" data-sf="all" class="sf-btn flex-1 py-1.5 rounded-lg ' + (state.scenarioFilter === 'all' ? 'bg-cyan-600 text-white' : 'bg-slate-100') + '">Tümü (24)</button>';
    html += '<button type="button" data-sf="useful" class="sf-btn flex-1 py-1.5 rounded-lg ' + (state.scenarioFilter === 'useful' ? 'bg-emerald-600 text-white' : 'bg-slate-100') + '">Yararlı (12)</button>';
    html += '<button type="button" data-sf="reduce" class="sf-btn flex-1 py-1.5 rounded-lg ' + (state.scenarioFilter === 'reduce' ? 'bg-amber-600 text-white' : 'bg-slate-100') + '">Azaltılan (12)</button>';
    html += '</div>';

    html += '<select id="sc-select" class="w-full border border-slate-300 rounded-xl p-2 text-xs font-bold bg-white">';
    scList.forEach(function (s) {
      const tick = store.completedScenarios.includes(s.id) ? '✓ ' : '';
      html += '<option value="' + s.id + '" ' + (s.id === active.id ? 'selected' : '') + '>' + tick + escHtml(s.title) + '</option>';
    });
    html += '</select>';

    html += '<div class="bg-sky-50 border border-cyan-200 rounded-xl p-3 space-y-2 text-xs">';
    html += '<div class="font-extrabold text-[#0f294a]">' + escHtml(active.title) + '</div>';
    html += '<p class="text-slate-800 font-medium">' + escHtml(active.problem) + '</p>';
    active.options.forEach(function (opt, idx) {
      html += '<button type="button" data-scopt="' + idx + '" class="sc-opt-btn w-full text-left p-2 rounded-lg bg-white hover:bg-sky-100 border border-slate-300 font-semibold">' + escHtml(opt.label) + '</button>';
    });
    if (state.scenarioResultMsg) {
      html += '<div class="p-2 rounded-lg bg-white border border-cyan-400 font-bold text-[#0f294a]">' + escHtml(state.scenarioResultMsg) + '</div>';
      html += '<div class="p-2 rounded-lg bg-amber-50 border border-amber-300"><div class="font-extrabold text-amber-900 mb-1">Bu durumda sürtünme kuvvetini artırmak mı, azaltmak mı istiyoruz? Neden?</div><div class="text-slate-800">' + escHtml(active.whyAnswer) + '</div></div>';
    }
    html += '</div>';
    panelBody.innerHTML = html;

    panelBody.querySelectorAll('.sf-btn').forEach(function (b) {
      b.onclick = function () { state.scenarioFilter = b.getAttribute('data-sf'); state.scenarioResultMsg = ''; renderDailyScenariosSection(); };
    });
    document.getElementById('sc-select').onchange = function (e) {
      state.activeScenarioId = e.target.value; state.scenarioResultMsg = ''; resetSimulationState(); renderDailyScenariosSection();
    };
    panelBody.querySelectorAll('.sc-opt-btn').forEach(function (b) {
      b.onclick = function () {
        const opt = active.options[Number(b.getAttribute('data-scopt'))];
        state.scenarioResultMsg = opt.outcome;
        state.sim = { x: opt.correct ? 5 : 1 };
        if (opt.correct && !store.completedScenarios.includes(active.id)) {
          store.completedScenarios.push(active.id);
          addPoints(10);
        }
        renderDailyScenariosSection();
      };
    });
  }

  function renderHistory1453Section() {
    const H = C.HISTORY_1453;
    let html = '<div class="bg-[#0f294a] text-white p-3 rounded-xl space-y-1"><div class="font-extrabold text-sm">' + escHtml(H.title) + '</div><div class="text-[10px] text-amber-300 font-semibold">' + escHtml(H.disclaimer) + '</div></div>';
    html += '<div class="bg-amber-50 border border-amber-300 rounded-xl p-2.5 text-xs font-bold text-amber-950">' + escHtml(H.problem) + '</div>';
    H.methods.forEach(function (m) {
      const act = state.historyMethod === m.id;
      html += '<button type="button" data-hm="' + m.id + '" class="hm-btn w-full text-left p-2.5 rounded-xl border text-xs ' + (act ? 'bg-cyan-600 text-white border-cyan-700 shadow' : 'bg-white text-slate-800 border-slate-300 hover:bg-sky-50') + '">';
      html += '<div class="font-extrabold">' + escHtml(m.title) + '</div><div class="text-[11px] opacity-90 mt-0.5">' + escHtml(m.description) + '</div></button>';
    });
    html += '<button type="button" id="hm-run" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow"><i class="fa-solid fa-play"></i> Seçilen Yöntemle Gemiyi Çek & Ölç</button>';
    const curM = H.methods.find(function (m) { return m.id === state.historyMethod; });
    html += '<div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs"><div class="font-extrabold text-[#0f294a]">Fiziksel Sonuç:</div><p class="mt-1">' + escHtml(curM.outcome) + '</p><hr class="my-2"/><p class="text-slate-700 font-medium">' + escHtml(H.connectionText) + '</p></div>';
    panelBody.innerHTML = html;

    panelBody.querySelectorAll('.hm-btn').forEach(function (b) {
      b.onclick = function () { state.historyMethod = b.getAttribute('data-hm'); resetSimulationState(); renderHistory1453Section(); };
    });
    document.getElementById('hm-run').onclick = function () { resetSimulationState(); state.isRunning = true; };
  }

  function renderStemSection() {
    const task = C.STEM_TASKS.find(function (t) { return t.id === state.activeStemId; }) || C.STEM_TASKS[0];
    const sel = state.stemSelections[task.id];
    const hist = state.stemHistory[task.id] || [];
    let html = '<div class="bg-emerald-800 text-white p-3 rounded-xl"><div class="font-extrabold text-sm">9. STEM Tasarım Atölyesi</div><div class="text-[11px] text-emerald-100">Mühendislik Döngüsü: Tasarla, Test Et ve Geliştir!</div></div>';
    html += '<div class="grid grid-cols-5 gap-1">';
    C.STEM_TASKS.forEach(function (t) {
      const done = store.completedStem.includes(t.id);
      html += '<button type="button" data-stem="' + t.id + '" class="stem-btn py-1.5 rounded-lg text-[11px] font-extrabold border ' + (t.id === task.id ? 'bg-[#0f294a] text-white' : 'bg-slate-100 text-slate-800') + '">' + (done ? '✓ ' : '') + 'G' + t.num + '</button>';
    });
    html += '</div>';

    // 7 adımlı tasarım döngüsü göstergesi
    html += '<div class="bg-slate-50 border border-slate-200 rounded-xl p-2 text-[11px]"><div class="font-extrabold text-[#0f294a] mb-1">Mühendislik Tasarım Döngüsü (Adım ' + state.stemStep + '/7)</div>';
    html += '<div class="flex flex-wrap gap-1">';
    C.STEM_CYCLE_STEPS.forEach(function (st) {
      html += '<button type="button" data-sstep="' + st.step + '" class="sstep-btn px-1.5 py-0.5 rounded font-bold ' + (state.stemStep === st.step ? 'bg-cyan-600 text-white' : 'bg-white border text-slate-600') + '">' + st.step + '</button>';
    });
    html += '</div><div class="mt-1 font-semibold text-cyan-900">' + escHtml(C.STEM_CYCLE_STEPS[state.stemStep - 1].title + ' – ' + C.STEM_CYCLE_STEPS[state.stemStep - 1].desc) + '</div></div>';

    html += '<div class="bg-sky-50 border border-cyan-200 rounded-xl p-2.5 text-xs space-y-1"><div class="font-extrabold text-[#0f294a]">' + escHtml(task.title) + '</div><p>' + escHtml(task.problem) + '</p><div class="font-bold text-emerald-800">' + escHtml(task.targetMetricLabel) + '</div></div>';

    html += '<div class="bg-white border border-slate-200 rounded-xl p-2.5 space-y-2 text-xs">';
    task.params.forEach(function (pr) {
      html += '<div><label class="font-bold text-[#0f294a]">' + escHtml(pr.label) + ':</label><select data-stem-param="' + pr.key + '" class="stem-param w-full mt-0.5 border rounded-lg p-1.5 bg-slate-50 font-semibold">';
      pr.options.forEach(function (opt) {
        html += '<option value="' + opt.id + '" ' + (sel[pr.key] === opt.id ? 'selected' : '') + '>' + escHtml(opt.label) + '</option>';
      });
      html += '</select></div>';
    });
    html += '<button type="button" id="stem-run-btn" class="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold"><i class="fa-solid fa-rocket"></i> Tasarımı Test Et</button></div>';

    if (hist.length > 0) {
      html += '<div class="border border-slate-200 rounded-xl overflow-hidden text-[11px]"><div class="bg-[#0f294a] text-white px-2.5 py-1 font-bold">Önceki ve Sonraki Tasarım Karşılaştırması</div><table class="w-full"><thead class="bg-slate-100"><tr><th class="p-1.5">Deneme</th><th class="p-1.5">Sonuç</th><th class="p-1.5">Durum</th></tr></thead><tbody>';
      hist.forEach(function (hItem, i) {
        html += '<tr class="border-t"><td class="p-1.5 font-bold">Tasarım #' + (i + 1) + '</td><td class="p-1.5 font-extrabold text-cyan-800">' + hItem.value + ' ' + hItem.unit + '</td><td class="p-1.5">' + (hItem.passed ? '✅ Hedef Başarıldı' : '🔄 Geliştir') + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }

    panelBody.innerHTML = html;

    panelBody.querySelectorAll('.stem-btn').forEach(function (b) {
      b.onclick = function () { state.activeStemId = b.getAttribute('data-stem'); state.stemStep = 1; resetSimulationState(); renderStemSection(); };
    });
    panelBody.querySelectorAll('.sstep-btn').forEach(function (b) {
      b.onclick = function () { state.stemStep = Number(b.getAttribute('data-sstep')); renderStemSection(); };
    });
    panelBody.querySelectorAll('.stem-param').forEach(function (s) {
      s.onchange = function (e) {
        state.stemSelections[task.id][s.getAttribute('data-stem-param')] = e.target.value;
        state.stemStep = Math.max(3, state.stemStep);
        resetSimulationState();
        renderStemSection();
      };
    });
    document.getElementById('stem-run-btn').onclick = function () {
      state.stemStep = hist.length > 0 ? 7 : 4;
      resetSimulationState();
      state.isRunning = true;
    };
  }

  function renderNotebookSection() {
    const entries = store.notebook || [];
    let html = '<div id="print-report-area" class="space-y-3">';
    html += '<div class="bg-[#0f294a] text-white p-3 rounded-xl flex items-center justify-between gap-2"><div><div class="font-extrabold text-sm">10. Bilimsel Deney Defterim</div><div class="text-[11px] text-cyan-200">' + entries.length + ' kayıtlı bilimsel rapor</div></div>';
    html += '<button type="button" id="nb-print-btn" class="no-print px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs"><i class="fa-solid fa-file-pdf"></i> Yazdır / PDF</button></div>';

    if (entries.length === 0) {
      html += '<div class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center">Henüz deney defterine kayıt eklemedin. Herhangi bir deneyin "4. Defter" sekmesinden gözlemlerini kaydedebilirsin!</div>';
    } else {
      entries.slice().reverse().forEach(function (entry) {
        html += '<div class="bg-white border border-slate-300 rounded-xl p-3 space-y-1.5 text-xs shadow-sm">';
        html += '<div class="flex justify-between items-start gap-2"><div class="font-extrabold text-[#0f294a]">' + escHtml(entry.title) + '</div><span class="text-[10px] text-slate-500">' + escHtml(entry.savedAt) + '</span></div>';
        html += '<div><strong>Amaç:</strong> ' + escHtml(entry.purpose) + '</div>';
        html += '<div><strong>Tahmin:</strong> ' + escHtml(entry.prediction) + '</div>';
        html += '<div><strong>Araç Gereçler:</strong> ' + escHtml(entry.tools) + '</div>';
        html += '<div><strong>Deney Koşulları:</strong> ' + escHtml(entry.conditions) + '</div>';
        html += '<div class="grid grid-cols-1 gap-0.5 bg-sky-50 p-1.5 rounded"><span><strong>Bağımsız:</strong> ' + escHtml(entry.indVar) + '</span><span><strong>Bağımlı:</strong> ' + escHtml(entry.depVar) + '</span><span><strong>Kontrol:</strong> ' + escHtml(entry.ctrlVar) + '</span></div>';
        if (entry.trials && entry.trials.length > 0) {
          html += '<div><strong>Ölçüm Sonuçları:</strong> ' + entry.trials.map(function (t) { return escHtml(t.label + ': ' + t.value + ' ' + t.unit); }).join(' | ') + '</div>';
        }
        html += '<div><strong>Gözlemler:</strong> ' + escHtml(entry.observations) + '</div>';
        html += '<div><strong>Bilimsel Çıkarım:</strong> ' + escHtml(entry.conclusion) + '</div>';
        html += '<button type="button" data-reopen="' + entry.expId + '" class="no-print mt-1 px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px]">Deneyi Tekrar Aç</button>';
        html += '</div>';
      });
    }
    html += '</div>';
    panelBody.innerHTML = html;

    document.getElementById('nb-print-btn').onclick = function () { window.print(); };
    panelBody.querySelectorAll('[data-reopen]').forEach(function (b) {
      b.onclick = function () { openExperiment(b.getAttribute('data-reopen')); };
    });
  }

  // BÖLÜM 11: 64 Soruluk Havuzdan 20 Soruluk Dengeli Ölçme ve Değerlendirme
  function ensureQuizStarted() {
    if (state.quizQuestions.length === 0) {
      state.quizQuestions = C.selectBalancedQuiz(20);
      state.quizIdx = 0;
      state.quizAnswers = {};
      state.quizChecked = {};
      state.quizFinished = false;
    }
  }

  function renderQuizSection() {
    ensureQuizStarted();
    const qs = state.quizQuestions;
    const q = qs[state.quizIdx];
    let html = '<div class="bg-[#0f294a] text-white p-3 rounded-xl flex items-center justify-between"><div><div class="font-extrabold text-sm">11. Kendimi Değerlendiriyorum</div><div class="text-[11px] text-cyan-200">64 Soruluk Havuzdan Dengeli 20 Soru • Soru ' + (state.quizIdx + 1) + ' / ' + qs.length + '</div></div>';
    html += '<button type="button" id="quiz-restart" class="px-2 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-[11px] font-bold">Yeni Sınav</button></div>';

    if (state.quizFinished) {
      let score = 0;
      qs.forEach(function (item) { if (isQuizItemCorrect(item)) score++; });
      const pct = Math.round((score / qs.length) * 100);
      if (pct > (store.quizBestScore || 0)) { store.quizBestScore = pct; addPoints(score * 5); }
      html += '<div class="bg-white border border-cyan-300 rounded-xl p-4 text-center space-y-2">';
      html += '<div class="text-2xl font-extrabold text-[#0f294a]">Sonuç: ' + score + ' / ' + qs.length + ' (%' + pct + ')</div>';
      html += '<p class="text-xs text-slate-600">' + (pct >= 80 ? 'Harika! Sürtünme Kuvveti Profesörü rozetini kazandın!' : 'Güzel çalışma! Yanlış ipuçlarını inceleyip yeniden deneyebilirsin.') + '</p>';
      html += '<button type="button" id="quiz-new-btn" class="px-4 py-2 rounded-xl bg-cyan-600 text-white font-extrabold text-xs">Yeni 20 Soruluk Sınav Başlat</button></div>';
      panelBody.innerHTML = html;
      document.getElementById('quiz-restart').onclick = document.getElementById('quiz-new-btn').onclick = function () { state.quizQuestions = []; ensureQuizStarted(); renderQuizSection(); };
      return;
    }

    html += '<div class="bg-white border border-slate-300 rounded-xl p-3 space-y-2.5 text-xs">';
    html += '<div class="flex justify-between items-center"><span class="px-2 py-0.5 rounded bg-sky-100 text-cyan-900 font-bold text-[10px] uppercase">' + escHtml(q.type.replace('_', ' ')) + '</span><span class="font-bold text-slate-500">' + escHtml(q.topic) + '</span></div>';
    html += '<p class="font-extrabold text-[#0f294a] text-xs sm:text-sm">' + escHtml(q.prompt) + '</p>';

    // Grafik veya 3B Düzenek veya SVG Şema desteği
    if (q.graphData) {
      html += '<canvas id="quiz-graph-canvas" width="340" height="150" class="w-full border rounded-lg bg-slate-50"></canvas>';
    }
    if (q.interactiveRig) {
      html += '<div class="bg-sky-50 border border-cyan-300 rounded-lg p-2 flex items-center justify-between"><span class="font-bold text-cyan-900">Etkileşimli 3B Düzenek:</span><button type="button" id="quiz-run-3d" class="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px]"><i class="fa-solid fa-play"></i> 3B Düzenekte Dene</button></div>';
    }
    if (q.type === 'dallanmis_agac' && q.tree) {
      html += '<div class="bg-slate-50 border rounded-lg p-2 space-y-1 text-[11px]"><div>' + escHtml(q.tree.q1.text) + '</div><div class="pl-2 border-l-2 border-cyan-500">' + escHtml(q.tree.q2.text) + '</div><div class="pl-2 border-l-2 border-amber-500">' + escHtml(q.tree.q3.text) + '</div></div>';
    }

    html += renderQuizQuestionInputs(q);

    const checked = state.quizChecked[q.id];
    if (checked) {
      const ok = isQuizItemCorrect(q);
      html += '<div class="p-2.5 rounded-lg border text-xs ' + (ok ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-amber-50 border-amber-300 text-amber-950') + '">';
      html += ok ? '<strong>✓ Doğru!</strong> Harika bilimsel çıkarım.' : ('<strong>Bilimsel İpucu:</strong> ' + escHtml(q.hint));
      html += '</div>';
    }

    if (state.teacherShowKey) {
      html += '<div class="p-2 rounded bg-indigo-50 border border-indigo-300 text-[11px] font-bold text-indigo-900">🔑 Öğretmen Cevap Anahtarı: ' + escHtml(formatAnswerKeyText(q)) + '</div>';
    }

    html += '<div class="flex gap-1.5 pt-1">';
    html += '<button type="button" id="quiz-prev" class="px-3 py-1.5 rounded-lg bg-slate-200 font-bold" ' + (state.quizIdx === 0 ? 'disabled' : '') + '>← Önceki</button>';
    html += '<button type="button" id="quiz-check" class="flex-1 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold">Kontrol Et</button>';
    if (state.quizIdx === qs.length - 1) {
      html += '<button type="button" id="quiz-finish" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-extrabold">Bitir</button>';
    } else {
      html += '<button type="button" id="quiz-next" class="px-3 py-1.5 rounded-lg bg-[#0f294a] text-white font-bold">Sonraki →</button>';
    }
    html += '</div></div>';

    panelBody.innerHTML = html;

    if (q.graphData) drawQuizMiniChart(document.getElementById('quiz-graph-canvas'), q.graphData);
    bindQuizEvents(q);
  }

  function renderQuizQuestionInputs(q) {
    const ans = state.quizAnswers[q.id];
    let h = '';
    if (q.options) {
      q.options.forEach(function (opt, idx) {
        const picked = ans === idx;
        h += '<button type="button" data-qopt="' + idx + '" class="q-opt w-full text-left p-2 rounded-lg border font-semibold ' + (picked ? 'bg-[#0f294a] text-white border-[#0f294a]' : 'bg-slate-50 hover:bg-sky-50 border-slate-300') + '">' + escHtml(opt) + '</button>';
      });
    } else if (q.type === 'siralama') {
      const order = Array.isArray(ans) ? ans : [];
      h += '<div class="text-[11px] font-bold text-cyan-800">Seçilen Sıra: ' + (order.length ? escHtml(order.join(' → ')) : '(Henüz seçilmedi)') + '</div>';
      h += '<div class="flex flex-wrap gap-1.5">';
      q.items.forEach(function (it) {
        const idx = order.indexOf(it);
        h += '<button type="button" data-qsort="' + escHtml(it) + '" class="q-sort px-2.5 py-1.5 rounded-lg border font-bold ' + (idx >= 0 ? 'bg-cyan-600 text-white' : 'bg-slate-50') + '">' + (idx >= 0 ? (idx + 1) + '. ' : '') + escHtml(it) + '</button>';
      });
      h += '</div><button type="button" id="q-sort-clear" class="text-[10px] underline text-slate-500">Sıralamayı Sıfırla</button>';
    } else if (q.type === 'eslestirme') {
      const map = ans || {};
      const rights = q.pairs.map(function (p) { return p.right; });
      q.pairs.forEach(function (pair, idx) {
        h += '<div class="flex items-center justify-between gap-2 bg-slate-50 p-1.5 rounded border"><span class="font-semibold">' + escHtml(pair.left) + '</span>';
        h += '<select data-qpair="' + idx + '" class="q-pair border rounded p-1 bg-white font-bold text-[11px]"><option value="">Seç...</option>';
        rights.filter(function (v, i, a) { return a.indexOf(v) === i; }).forEach(function (r) {
          h += '<option value="' + escHtml(r) + '" ' + (map[idx] === r ? 'selected' : '') + '>' + escHtml(r) + '</option>';
        });
        h += '</select></div>';
      });
    } else if (q.type === 'surukle_birak') {
      const map = ans || {};
      q.cards.forEach(function (card, idx) {
        h += '<div class="flex items-center justify-between gap-2 bg-slate-50 p-1.5 rounded border"><span class="font-semibold">' + escHtml(card.text) + '</span>';
        h += '<select data-qcard="' + idx + '" class="q-card border rounded p-1 bg-white font-bold text-[11px]"><option value="">Grup seç...</option>';
        q.buckets.forEach(function (bk, bIdx) {
          h += '<option value="' + bIdx + '" ' + (String(map[idx]) === String(bIdx) ? 'selected' : '') + '>' + escHtml(bk) + '</option>';
        });
        h += '</select></div>';
      });
    } else if (q.type === 'yapilandirilmis_grid') {
      const nums = Array.isArray(ans) ? ans : [];
      h += '<div class="grid grid-cols-2 gap-1.5">';
      q.grid.forEach(function (cell) {
        const sel = nums.includes(cell.num);
        h += '<button type="button" data-qgrid="' + cell.num + '" class="q-grid p-2 rounded-lg border text-left font-bold ' + (sel ? 'bg-cyan-600 text-white border-cyan-700' : 'bg-slate-50 border-slate-300') + '">' + cell.num + ') ' + escHtml(cell.text) + '</button>';
      });
      h += '</div>';
    }
    return h;
  }

  function isQuizItemCorrect(q) {
    const ans = state.quizAnswers[q.id];
    if (q.options) return ans === q.answer;
    if (q.type === 'siralama') return Array.isArray(ans) && ans.length === q.correctOrder.length && q.correctOrder.every(function (v, i) { return ans[i] === v; });
    if (q.type === 'eslestirme') return ans && q.pairs.every(function (p, i) { return ans[i] === p.right; });
    if (q.type === 'surukle_birak') return ans && q.cards.every(function (c, i) { return Number(ans[i]) === c.bucket; });
    if (q.type === 'yapilandirilmis_grid') return Array.isArray(ans) && ans.length === q.correctNums.length && q.correctNums.every(function (n) { return ans.includes(n); });
    return false;
  }

  function formatAnswerKeyText(q) {
    if (q.options) return q.options[q.answer];
    if (q.correctOrder) return q.correctOrder.join(' → ');
    if (q.correctNums) return 'Kutular: ' + q.correctNums.join(', ');
    if (q.pairs) return q.pairs.map(function (p) { return p.left + ' = ' + p.right; }).join(' | ');
    if (q.cards) return q.cards.map(function (c) { return c.text + ' → ' + q.buckets[c.bucket]; }).join(' | ');
    return '';
  }

  function drawQuizMiniChart(cvs, gd) {
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cvs.width, cvs.height);
    const maxV = Math.max(1, Math.max.apply(null, gd.values));
    const plotW = cvs.width - 50;
    gd.values.forEach(function (v, i) {
      const bw = 42;
      const cx = 30 + (i + 0.5) * (plotW / gd.values.length);
      const bh = Math.max(6, (v / maxV) * 95);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(cx - bw / 2, 120 - bh, bw, bh);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(v + ' ' + gd.unit, cx, 114 - bh);
      ctx.fillText(gd.labels[i], cx, 138);
    });
  }

  function bindQuizEvents(q) {
    document.getElementById('quiz-restart').onclick = function () { state.quizQuestions = []; ensureQuizStarted(); renderQuizSection(); };
    panelBody.querySelectorAll('.q-opt').forEach(function (b) {
      b.onclick = function () { state.quizAnswers[q.id] = Number(b.getAttribute('data-qopt')); renderQuizSection(); };
    });
    panelBody.querySelectorAll('.q-sort').forEach(function (b) {
      b.onclick = function () {
        const val = b.getAttribute('data-qsort');
        const arr = Array.isArray(state.quizAnswers[q.id]) ? state.quizAnswers[q.id].slice() : [];
        if (!arr.includes(val)) arr.push(val);
        state.quizAnswers[q.id] = arr;
        renderQuizSection();
      };
    });
    const clrS = document.getElementById('q-sort-clear');
    if (clrS) clrS.onclick = function () { state.quizAnswers[q.id] = []; renderQuizSection(); };
    panelBody.querySelectorAll('.q-pair').forEach(function (s) {
      s.onchange = function (e) {
        if (!state.quizAnswers[q.id]) state.quizAnswers[q.id] = {};
        state.quizAnswers[q.id][Number(s.getAttribute('data-qpair'))] = e.target.value;
      };
    });
    panelBody.querySelectorAll('.q-card').forEach(function (s) {
      s.onchange = function (e) {
        if (!state.quizAnswers[q.id]) state.quizAnswers[q.id] = {};
        state.quizAnswers[q.id][Number(s.getAttribute('data-qcard'))] = e.target.value;
      };
    });
    panelBody.querySelectorAll('.q-grid').forEach(function (b) {
      b.onclick = function () {
        const n = Number(b.getAttribute('data-qgrid'));
        const arr = Array.isArray(state.quizAnswers[q.id]) ? state.quizAnswers[q.id].slice() : [];
        const i = arr.indexOf(n);
        if (i >= 0) arr.splice(i, 1); else arr.push(n);
        state.quizAnswers[q.id] = arr;
        renderQuizSection();
      };
    });

    const run3D = document.getElementById('quiz-run-3d');
    if (run3D && q.interactiveRig) {
      run3D.onclick = function () {
        const k = q.interactiveRig.kind;
        if (k === 'parachute_compare') {
          state.quizInteractiveSim = { kind: k, drops: [P.createDropState(10), P.createDropState(10), P.createDropState(10)] };
          sceneMgr.loadScene('quiz_parachute_compare', { dropHeight: 10 });
        } else if (k === 'surface_compare') {
          state.quizInteractiveSim = { kind: k, lanes: [P.createSolidState({ initialVelocity: 5 }), P.createSolidState({ initialVelocity: 5 }), P.createSolidState({ initialVelocity: 5 })] };
          sceneMgr.loadScene('quiz_surface_compare', { lanes: ['buz', 'ahsap', 'zimpara'] });
        } else if (k === 'vacuum_compare') {
          state.quizInteractiveSim = { kind: k, drops: [P.createDropState(10), P.createDropState(10), P.createDropState(10), P.createDropState(10)] };
          sceneMgr.loadScene('quiz_vacuum_compare', { dropHeight: 10 });
        } else if (k === 'ship_compare') {
          state.quizInteractiveSim = { kind: k, split: [P.createFluidState(), P.createFluidState()] };
          sceneMgr.loadScene('quiz_ship_compare');
        }
        state.isRunning = true; state.isPaused = false;
      };
    }

    document.getElementById('quiz-check').onclick = function () { state.quizChecked[q.id] = true; renderQuizSection(); };
    document.getElementById('quiz-prev').onclick = function () { if (state.quizIdx > 0) { state.quizIdx--; renderQuizSection(); } };
    const nBtn = document.getElementById('quiz-next');
    if (nBtn) nBtn.onclick = function () { state.quizIdx++; renderQuizSection(); };
    const fBtn = document.getElementById('quiz-finish');
    if (fBtn) fBtn.onclick = function () { state.quizFinished = true; renderQuizSection(); };
  }

  // =========================================================
  // ÜST ÇUBUK, ÖĞRETMEN MODU VE RENDER DÖNGÜSÜ
  // =========================================================
  function bindGlobalUiEvents() {
    document.getElementById('btn-main-menu').onclick = renderMenuPanel;
    sectionJump.onchange = function (e) { openSection(e.target.value); };

    document.getElementById('btn-toggle-panel').onclick = function () {
      state.panelHidden = !state.panelHidden;
      const pane = document.getElementById('control-pane');
      const stage = document.getElementById('stage-pane');
      if (state.panelHidden) {
        pane.classList.add('hidden');
        stage.classList.remove('lg:w-[70%]');
        stage.classList.add('lg:w-full');
      } else {
        pane.classList.remove('hidden');
        stage.classList.remove('lg:w-full');
        stage.classList.add('lg:w-[70%]');
      }
      setTimeout(function () { sceneMgr.resize(); }, 50);
    };

    document.getElementById('btn-fullscreen').onclick = function () {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {});
      else document.exitFullscreen().catch(function () {});
    };

    document.getElementById('btn-badges-modal').onclick = function () {
      const grid = document.getElementById('badges-grid');
      grid.innerHTML = C.BADGES.map(function (b) {
        const earned = store.badges.includes(b.id);
        return '<div class="p-3 rounded-xl border flex items-center gap-3 ' + (earned ? 'bg-amber-50 border-amber-400' : 'bg-slate-100 border-slate-200 opacity-60') + '">' +
          '<div class="w-10 h-10 rounded-full flex items-center justify-center ' + (earned ? 'bg-amber-500 text-slate-950' : 'bg-slate-300 text-slate-600') + '"><i class="fa-solid ' + b.icon + '"></i></div>' +
          '<div><div class="font-extrabold text-xs text-[#0f294a]">' + escHtml(b.name) + (earned ? ' ✓' : '') + '</div><div class="text-[11px] text-slate-600">' + escHtml(b.desc) + '</div></div></div>';
      }).join('');
      document.getElementById('badges-modal').classList.remove('hidden');
    };
    document.getElementById('btn-close-badges').onclick = function () {
      document.getElementById('badges-modal').classList.add('hidden');
    };

    // Kamera & Kalite
    document.querySelectorAll('.cam-btn').forEach(function (b) {
      b.onclick = function () {
        document.querySelectorAll('.cam-btn').forEach(function (x) { x.classList.remove('bg-cyan-600', 'text-white'); });
        b.classList.add('bg-cyan-600', 'text-white');
        sceneMgr.setCameraPreset(b.getAttribute('data-cam'));
      };
    });
    document.getElementById('quality-select').onchange = function (e) { sceneMgr.setQuality(e.target.value); };

    // Öğretmen Modu
    document.getElementById('btn-teacher-mode').onclick = function () {
      state.teacherMode = !state.teacherMode;
      document.getElementById('teacher-bar').classList.toggle('hidden', !state.teacherMode);
    };
    document.getElementById('tm-large-font').onclick = function () { document.body.classList.toggle('teacher-large-font'); };
    document.getElementById('tm-pause').onclick = function () { state.isPaused = !state.isPaused; };
    document.getElementById('tm-slowmo').onclick = function () { state.slowMo = !state.slowMo; };
    document.getElementById('tm-hide-results').onclick = function () { document.body.classList.toggle('teacher-hide-results'); };
    document.getElementById('tm-show-pred').onclick = function () { if (state.view === 'experiment') { state.expTab = 'predict'; renderExperimentPanel(); } };
    document.getElementById('tm-lock-vars').onclick = function () { state.teacherLockVars = !state.teacherLockVars; if (state.view === 'experiment') renderExperimentPanel(); };
    document.getElementById('tm-side-compare').onclick = function () { openExperiment('exp-2'); };
    document.getElementById('tm-open-chart').onclick = function () { if (state.view === 'experiment') { state.expTab = 'chart'; renderExperimentPanel(); } };
    document.getElementById('tm-answer-key').onclick = function () { state.teacherShowKey = !state.teacherShowKey; if (state.activeSectionId === 'sec-11') renderQuizSection(); };
    document.getElementById('tm-print').onclick = function () { openSection('sec-10'); setTimeout(function () { window.print(); }, 250); };

    window.addEventListener('resize', function () { sceneMgr.resize(); });
    window.addEventListener('beforeunload', function () { sceneMgr.dispose(); });
  }

  function startMainLoop() {
    sceneMgr.startRenderLoop(function (frameDt) {
      if (state.isRunning && !state.isPaused) {
        const effDt = state.slowMo ? frameDt * 0.25 : frameDt;
        state.stepper.advance(effDt, stepActiveSimulation);
        renderTelemetry();
      }

      // 3B sahne güncellemesi için veri paketle
      const p = state.params;
      const frameData = { showArrows: state.showArrows, showStreamlines: state.showStreamlines, windSpeed: p.windSpeed, targetSpeed: p.targetSpeed };
      if (state.view === 'section' && state.activeSectionId === 'sec-8') {
        frameData.x = state.historySimState.x;
        frameData.springForce = state.historySimState.springForce;
      } else if (state.view === 'section' && state.activeSectionId === 'sec-9') {
        const s = state.sim;
        if (s.kind === 'stem1' || s.kind === 'stem2') frameData.cars = s.cars;
        if (s.kind === 'stem3' || s.kind === 'stem5') { frameData.x = s.fluid.x; frameData.fDrag = s.fluid.fDrag; }
        if (s.kind === 'stem4') frameData.drops = s.drops;
      } else if (state.view === 'section' && state.activeSectionId === 'sec-11' && state.quizInteractiveSim) {
        const qs = state.quizInteractiveSim;
        if (qs.drops) frameData.drops = qs.drops;
        if (qs.lanes) frameData.lanes = qs.lanes;
        if (qs.split) frameData.splitStates = qs.split;
      } else if (state.sim) {
        const s = state.sim;
        if (s.kind === 'solid') {
          frameData.x = s.solid.x; frameData.v = s.solid.v; frameData.fApplied = s.solid.fApplied; frameData.fFriction = s.solid.fFriction;
        } else if (s.kind === 'lanes') {
          frameData.lanes = s.lanes;
        } else if (s.kind === 'dyna') {
          frameData.x = s.dyna.x; frameData.springForce = s.dyna.springForce;
          frameData.fApplied = s.dyna.springForce; frameData.fFriction = -s.dyna.kineticForce; frameData.v = s.dyna.v;
        } else if (s.kind === 'fluid' || s.kind === 'wind') {
          frameData.x = s.fluid.x; frameData.fDrag = s.fluid.fDrag; frameData.fPull = s.fluid.fPull;
          frameData.dragLabel = s.kind === 'wind' ? 'Hava Direnci' : 'Su Direnci';
        } else if (s.kind === 'air_water') {
          frameData.splitStates = s.split;
        } else if (s.kind === 'drops') {
          frameData.drops = s.drops;
        } else if (s.kind === 'braking') {
          frameData.cars = s.cars;
        } else if (s.kind === 'bike') {
          frameData.angle = s.bike.angle; frameData.leverForce = p.brakeLever; frameData.heatLevel = s.bike.heatLevel;
        } else if (s.kind === 'gears') {
          frameData.angle = s.gears.angle;
        } else if (s.kind === 'bearing') {
          frameData.angle = s.bearing.angle; frameData.explodeBearing = p.explodeBearing; frameData.hasBearing = p.hasBearing;
        } else if (s.kind === 'sled') {
          frameData.sledDist = s.sled.distance;
        } else if (s.kind === 'shoe') {
          frameData.x = s.x; frameData.springForce = s.springForce;
        }
      }
      sceneMgr.updateFrame(frameData);
    });
  }

  // Başlat
  populateSectionDropdown();
  bindGlobalUiEvents();
  updateHud();
  renderMenuPanel();
  startMainLoop();
})();
