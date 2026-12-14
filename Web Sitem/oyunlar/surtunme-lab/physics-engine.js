/**
 * ROTALI FENCİ – SÜRTÜNME KUVVETİ SANAL LABORATUVARI
 * Deterministik Sabit Adımlı Fizik Motoru (dt = 1/120 s)
 * MEB Türkiye Yüzyılı Maarif Modeli – FB.5.2.4 (5. Sınıf | g = 10 m/s² kabulü)
 * Not: Sayısal çıktılar 5. sınıf eğitim amaçlı model değerleridir.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FrictionPhysics = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FIXED_DT = 1 / 120;
  const G = 10; // 5. sınıf düzeyi için g = 10 N/kg (10 m/s²)

  const SURFACES = {
    surtnmesiz: { id: 'surtnmesiz', name: 'Sürtünmesiz İdeal Yüzey', muS: 0.0, muK: 0.0, roughnessLabel: 'İdeal (0)', color: '#bae6fd' },
    buz: { id: 'buz', name: 'Buz', muS: 0.04, muK: 0.03, roughnessLabel: 'Çok Az Pürüzlü', color: '#e0f2fe' },
    cam: { id: 'cam', name: 'Cam', muS: 0.14, muK: 0.11, roughnessLabel: 'Çok Pürüzsüz', color: '#cbd5e1' },
    islak_fayans: { id: 'islak_fayans', name: 'Islak Fayans', muS: 0.12, muK: 0.10, roughnessLabel: 'Kaygan / Islak', color: '#93c5fd' },
    fayans: { id: 'fayans', name: 'Fayans', muS: 0.24, muK: 0.20, roughnessLabel: 'Az Pürüzlü', color: '#f1f5f9' },
    kar: { id: 'kar', name: 'Karlı Zemin', muS: 0.25, muK: 0.20, roughnessLabel: 'Kaygan / Yumuşak', color: '#f8fafc' },
    ahsap: { id: 'ahsap', name: 'Ahşap', muS: 0.36, muK: 0.30, roughnessLabel: 'Orta Pürüzlü', color: '#d97706' },
    islak_asfalt: { id: 'islak_asfalt', name: 'Islak Asfalt', muS: 0.48, muK: 0.40, roughnessLabel: 'Islak Yol', color: '#475569' },
    cim: { id: 'cim', name: 'Çim', muS: 0.52, muK: 0.45, roughnessLabel: 'Doğal Pürüzlü', color: '#16a34a' },
    toprak: { id: 'toprak', name: 'Toprak', muS: 0.58, muK: 0.50, roughnessLabel: 'Pürüzlü', color: '#92400e' },
    hali: { id: 'hali', name: 'Halı', muS: 0.62, muK: 0.52, roughnessLabel: 'Çok Pürüzlü', color: '#be123c' },
    kuru_asfalt: { id: 'kuru_asfalt', name: 'Kuru Asfalt', muS: 0.78, muK: 0.68, roughnessLabel: 'Yüksek Tutuşlu', color: '#334155' },
    zimpara: { id: 'zimpara', name: 'Zımpara Kâğıdı', muS: 0.85, muK: 0.74, roughnessLabel: 'Aşırı Pürüzlü', color: '#78350f' }
  };

  const OBJECTS = {
    ahsap_blok: { id: 'ahsap_blok', name: 'Ahşap Blok', mult: 1.0, defaultMass: 1.0 },
    metal_blok: { id: 'metal_blok', name: 'Metal Blok', mult: 0.85, defaultMass: 1.0 },
    plastik_kutu: { id: 'plastik_kutu', name: 'Plastik Kutu', mult: 0.78, defaultMass: 1.0 },
    kaucuk_blok: { id: 'kaucuk_blok', name: 'Kauçuk Tabanlı Blok', mult: 1.30, defaultMass: 1.0 },
    kitap: { id: 'kitap', name: 'Kitap', mult: 0.95, defaultMass: 1.0 }
  };

  const TRANSPORT_MODES = {
    surukleme: { id: 'surukleme', name: 'Doğrudan Zeminde Sürükleme', mult: 1.0 },
    kaydirici: { id: 'kaydirici', name: 'Kaydırıcı Pedler', mult: 0.45 },
    yagli_kalas: { id: 'yagli_kalas', name: 'Yağlanmış Ahşap Kalas', mult: 0.34 },
    silindir_kutuk: { id: 'silindir_kutuk', name: 'Yuvarlak Silindirler / Kütükler', mult: 0.14 },
    tekerlek: { id: 'tekerlek', name: 'Tekerlek Takılı', mult: 0.08 },
    tasima_arabasi: { id: 'tasima_arabasi', name: 'Tekerlekli Taşıma Arabası', mult: 0.07 },
    rulman: { id: 'rulman', name: 'Rulmanlı Sistem', mult: 0.035 }
  };

  const FLUID_SHAPES = {
    yassi_levha: { id: 'yassi_levha', name: 'Yassı Levha', cd: 1.28, area: 0.04 },
    kup: { id: 'kup', name: 'Küp', cd: 1.05, area: 0.04 },
    silindir: { id: 'silindir', name: 'Silindir', cd: 0.82, area: 0.04 },
    kure: { id: 'kure', name: 'Küre', cd: 0.47, area: 0.04 },
    denizalti: { id: 'denizalti', name: 'Denizaltı Biçimli', cd: 0.16, area: 0.04 },
    damla: { id: 'damla', name: 'Damla Biçimli', cd: 0.08, area: 0.04 }
  };

  const SHIPS = {
    hiz_teknesi: { id: 'hiz_teknesi', name: 'Hız Teknesi', cd: 0.12, area: 0.18, mass: 25 },
    balikci_teknesi: { id: 'balikci_teknesi', name: 'Balıkçı Teknesi', cd: 0.38, area: 0.28, mass: 45 },
    yuk_gemisi: { id: 'yuk_gemisi', name: 'Yük Gemisi', cd: 0.58, area: 0.45, mass: 90 },
    denizalti_arac: { id: 'denizalti_arac', name: 'Denizaltı', cd: 0.14, area: 0.20, mass: 50 }
  };

  const HULL_BOWS = {
    sivri: { id: 'sivri', name: 'Sivri ve Akıcı Ön Gövde', cd: 0.14, area: 0.22 },
    yuvarlak: { id: 'yuvarlak', name: 'Yuvarlak Ön Gövde', cd: 0.36, area: 0.22 },
    kut: { id: 'kut', name: 'Küt (Düz) Ön Gövde', cd: 0.92, area: 0.22 }
  };

  const VEHICLES = {
    kutu_arac: { id: 'kutu_arac', name: 'Kutu Biçimli Araç', cd: 0.88, area: 2.6, equalArea: 2.2 },
    kamyon: { id: 'kamyon', name: 'Kamyon Modeli', cd: 0.96, area: 4.8, equalArea: 2.2 },
    spor_otomobil: { id: 'spor_otomobil', name: 'Spor Otomobil', cd: 0.30, area: 1.9, equalArea: 2.2 },
    akici_elektrikli: { id: 'akici_elektrikli', name: 'Akıcı Elektrikli Otomobil', cd: 0.21, area: 2.1, equalArea: 2.2 }
  };

  const SHOES = {
    duz_taban: { id: 'duz_taban', name: 'Düz Tabanlı Ayakkabı', mult: { buz: 0.55, islak_fayans: 0.45, kuru_asfalt: 0.90, toprak: 0.72, cim: 0.68 } },
    spor: { id: 'spor', name: 'Spor Ayakkabı', mult: { buz: 0.95, islak_fayans: 1.15, kuru_asfalt: 1.15, toprak: 0.95, cim: 0.92 } },
    kis_bot: { id: 'kis_bot', name: 'Dişli Kışlık Bot', mult: { buz: 1.45, islak_fayans: 1.25, kuru_asfalt: 1.12, toprak: 1.25, cim: 1.18 } },
    krampon: { id: 'krampon', name: 'Krampon', mult: { buz: 1.20, islak_fayans: 0.65, kuru_asfalt: 0.85, toprak: 1.55, cim: 1.75 } }
  };

  const TIRES = {
    asinmis: { id: 'asinmis', name: 'Aşınmış Lastik', grip: { kuru_asfalt: 0.72, islak_asfalt: 0.42, kar: 0.35, buz: 0.30 } },
    yaz: { id: 'yaz', name: 'Yaz Lastiği', grip: { kuru_asfalt: 1.05, islak_asfalt: 0.88, kar: 0.52, buz: 0.42 } },
    kis: { id: 'kis', name: 'Kış Lastiği', grip: { kuru_asfalt: 0.96, islak_asfalt: 0.95, kar: 1.28, buz: 1.15 } },
    zincir: { id: 'zincir', name: 'Zincir Takılmış Lastik', grip: { kuru_asfalt: 0.85, islak_asfalt: 0.82, kar: 1.65, buz: 1.95 } }
  };

  function getFrictionCoeffs(surfaceId, objectId, transportId) {
    const s = SURFACES[surfaceId] || SURFACES.ahsap;
    if (s.muS === 0 && s.muK === 0) {
      return { muS: 0, muK: 0 };
    }
    const obj = OBJECTS[objectId] || OBJECTS.ahsap_blok;
    const tr = TRANSPORT_MODES[transportId] || TRANSPORT_MODES.surukleme;
    const muS = s.muS * obj.mult * tr.mult;
    const muK = s.muK * obj.mult * tr.mult;
    return { muS: muS, muK: muK };
  }

  /**
   * Frame-rate independent fixed-timestep accumulator.
   */
  function createStepper(fixedDt) {
    const dt = fixedDt || FIXED_DT;
    let accumulator = 0;
    let totalSteps = 0;
    const EPS = 1e-11;

    return {
      dt: dt,
      getTotalSteps: function () { return totalSteps; },
      reset: function () { accumulator = 0; totalSteps = 0; },
      advance: function (frameDt, stepFn) {
        if (!Number.isFinite(frameDt) || frameDt <= 0) return 0;
        const clamped = Math.min(frameDt, 0.25);
        accumulator += clamped;
        let stepsThisFrame = 0;
        while (accumulator + EPS >= dt) {
          stepFn(dt);
          accumulator -= dt;
          if (accumulator < 0) accumulator = 0;
          stepsThisFrame++;
          totalSteps++;
        }
        return stepsThisFrame;
      }
    };
  }

  /**
   * Deney 1 & 2: Katı yüzeyde itme ve durma hareketi (statik eşik + kinetik yavaşlama + sürtünmesiz koruma).
   */
  function createSolidState(params) {
    const v0 = Number.isFinite(params && params.initialVelocity) ? params.initialVelocity : 0;
    const dir = (params && params.direction) === -1 ? -1 : 1;
    return {
      x: 0,
      v: v0 * dir,
      a: 0,
      time: 0,
      distance: 0,
      fApplied: 0,
      fFriction: 0,
      fNet: 0,
      isStaticBlocked: false,
      stopped: false
    };
  }

  function stepSolidMotion(state, params, dt) {
    const stepDt = dt || FIXED_DT;
    const mass = Math.max(0.1, (params && params.mass) || 1.0);
    const dir = (params && params.direction) === -1 ? -1 : 1;
    const pushDuration = Number.isFinite(params && params.pushDuration) ? params.pushDuration : 0;
    const rawPushForce = Number.isFinite(params && params.appliedForce) ? Math.abs(params.appliedForce) : 0;
    const surfaceId = (params && params.surface) || 'ahsap';
    const objectId = (params && params.objectType) || 'ahsap_blok';
    const transportId = (params && params.transportMode) || 'surukleme';

    const coeffs = getFrictionCoeffs(surfaceId, objectId, transportId);
    const maxStatic = coeffs.muS * mass * G;
    const kineticMag = coeffs.muK * mass * G;

    const pushActive = state.time + 1e-11 < pushDuration;
    const fApp = pushActive ? dir * rawPushForce : 0;
    state.fApplied = fApp;

    const vMag = Math.abs(state.v);
    if (vMag < 1e-7) {
      if (Math.abs(fApp) <= maxStatic) {
        state.v = 0;
        state.a = 0;
        state.fFriction = -fApp;
        state.fNet = 0;
        state.isStaticBlocked = Math.abs(fApp) > 0;
        state.time += stepDt;
        if (!pushActive && state.distance > 0) state.stopped = true;
        return state;
      } else {
        state.isStaticBlocked = false;
        const moveSign = fApp >= 0 ? 1 : -1;
        const fFric = -moveSign * kineticMag;
        const fNet = fApp + fFric;
        const a = fNet / mass;
        const vNext = a * stepDt;
        const dx = 0.5 * a * stepDt * stepDt;
        state.v = vNext;
        state.a = a;
        state.fFriction = fFric;
        state.fNet = fNet;
        state.x += dx;
        state.distance += Math.abs(dx);
        state.time += stepDt;
        state.stopped = false;
        return state;
      }
    }

    state.isStaticBlocked = false;
    const vSign = state.v >= 0 ? 1 : -1;
    const fFric = -vSign * kineticMag;
    const fNet = fApp + fFric;
    const a = fNet / mass;
    const vNext = state.v + a * stepDt;

    // Eğer sürtünme etkisiyle hız sıfırdan geçiyorsa (salınım veya ters yönlü geri kayma olmaz)
    if (vSign * vNext <= 0 && Math.abs(fApp) <= maxStatic) {
      const dtStop = Math.abs(state.v / a);
      const dxStop = state.v * dtStop + 0.5 * a * dtStop * dtStop;
      state.x += dxStop;
      state.distance += Math.abs(dxStop);
      state.v = 0;
      state.a = 0;
      state.fFriction = -fApp;
      state.fNet = 0;
      state.time += stepDt;
      state.stopped = true;
      return state;
    }

    const dx = state.v * stepDt + 0.5 * a * stepDt * stepDt;
    state.x += dx;
    state.distance += Math.abs(dx);
    state.v = vNext;
    state.a = a;
    state.fFriction = fFric;
    state.fNet = fNet;
    state.time += stepDt;
    state.stopped = false;
    return state;
  }

  /**
   * Deney 3, 4, 5, 20 & Tarihin İçinde Bilim: Yaylı dinamometre ile yatay çekme.
   * Sabit hız modunda dinamometre okuması tam olarak F_kinetik'e eşittir.
   */
  function createDynamometerState() {
    return {
      x: 0,
      v: 0,
      handleX: 0,
      springForce: 0,
      staticPeak: 0,
      kineticForce: 0,
      isMoving: false,
      time: 0,
      breakawayReached: false
    };
  }

  function stepDynamometerPull(state, params, dt) {
    const stepDt = dt || FIXED_DT;
    const mass = Math.max(0.1, (params && params.mass) || 1.0);
    const surfaceId = (params && params.surface) || 'ahsap';
    const objectId = (params && params.objectType) || 'ahsap_blok';
    const transportId = (params && params.transportMode) || 'surukleme';
    const targetSpeed = Number.isFinite(params && params.pullSpeed) ? Math.max(0.05, params.pullSpeed) : 0.45;
    const constantVelocityMode = Boolean(params && params.constantVelocityMode);
    const springK = (params && params.springK) || 40; // N/m

    const coeffs = getFrictionCoeffs(surfaceId, objectId, transportId);
    const maxStatic = coeffs.muS * mass * G;
    const kineticMag = coeffs.muK * mass * G;
    state.staticPeak = maxStatic;
    state.kineticForce = kineticMag;

    if (constantVelocityMode) {
      state.isMoving = true;
      state.breakawayReached = true;
      state.v = targetSpeed;
      state.x += targetSpeed * stepDt;
      state.springForce = kineticMag;
      state.handleX = state.x + kineticMag / springK;
      state.time += stepDt;
      return state;
    }

    state.handleX += targetSpeed * stepDt;
    const stretch = Math.max(0, state.handleX - state.x);
    let fSpring = stretch * springK;

    if (!state.isMoving && state.v < 1e-6) {
      if (fSpring <= maxStatic) {
        state.springForce = fSpring;
        state.time += stepDt;
        return state;
      }
      state.isMoving = true;
      state.breakawayReached = true;
    }

    const fNet = fSpring - kineticMag - 6.0 * (state.v - targetSpeed); // hafif mekanik sönümleme ile kararlı sabit hıza oturur
    const a = fNet / mass;
    state.v = Math.max(0, state.v + a * stepDt);
    state.x += state.v * stepDt;
    if (state.v === 0 && fSpring <= maxStatic) {
      state.isMoving = false;
    }
    state.springForce = Math.max(0, (state.handleX - state.x) * springK);
    state.time += stepDt;
    return state;
  }

  /**
   * Deney 6, 7, 8, 9, 12, 13: Akışkan (su veya hava) içinde yatay direnç kuvveti.
   * F_d = 0.5 * rho * Cd * A * v^2
   */
  function computeFluidDrag(params, velocity) {
    const medium = (params && params.medium) || 'water';
    const rho = medium === 'vacuum' ? 0 : (medium === 'air' ? 1.225 : 1000);
    const cd = Number.isFinite(params && params.cd) ? params.cd : 0.47;
    const area = Number.isFinite(params && params.area) ? params.area : 0.04;
    const v = Math.abs(velocity || 0);
    return 0.5 * rho * cd * area * v * v;
  }

  function createFluidState() {
    return {
      x: 0,
      v: 0,
      a: 0,
      fDrag: 0,
      fPull: 0,
      time: 0
    };
  }

  function stepFluidHorizontal(state, params, dt) {
    const stepDt = dt || FIXED_DT;
    const mass = Math.max(0.2, (params && params.mass) || 2.0);
    const mode = (params && params.mode) || 'constant_force'; // 'constant_force' | 'constant_speed'
    const targetSpeed = Number.isFinite(params && params.targetSpeed) ? params.targetSpeed : 2.0;
    const driveForce = Number.isFinite(params && params.driveForce) ? params.driveForce : 15.0;

    if (mode === 'constant_speed') {
      state.v = targetSpeed;
      state.a = 0;
      const drag = computeFluidDrag(params, targetSpeed);
      state.fDrag = drag;
      state.fPull = drag;
      state.x += state.v * stepDt;
      state.time += stepDt;
      return state;
    }

    const drag = computeFluidDrag(params, state.v);
    const fNet = Math.max(0, driveForce) - drag;
    const a = fNet / mass;
    state.v = Math.max(0, state.v + a * stepDt);
    state.x += state.v * stepDt;
    state.a = a;
    state.fDrag = computeFluidDrag(params, state.v);
    state.fPull = Math.max(0, driveForce);
    state.time += stepDt;
    return state;
  }

  /**
   * Deney 10, 11, 14 & STEM Görev 4: Dikey düşüş, paraşüt açılması ve havasız ortam.
   */
  function createDropState(dropHeight) {
    const h = Number.isFinite(dropHeight) && dropHeight > 0 ? dropHeight : 10;
    return {
      height: h,
      y: h, // yere uzaklık (m)
      v: 0, // aşağı yön pozitif hız (m/s)
      a: 0,
      fGravity: 0,
      fDrag: 0,
      time: 0,
      landed: false,
      landingVelocity: 0,
      parachuteOpenFraction: 0
    };
  }

  function stepVerticalDrop(state, params, dt) {
    const stepDt = dt || FIXED_DT;
    if (state.landed) return state;

    const mass = Math.max(0.001, (params && params.mass) || 0.5);
    const medium = (params && params.medium) || 'air'; // 'air' | 'vacuum'
    const rho = medium === 'vacuum' ? 0 : 1.225;
    const baseArea = Math.max(1e-5, (params && params.area) || 0.05);
    const cd = Math.max(0.01, (params && params.cd) || 1.2);
    const deployTime = Number.isFinite(params && params.deployTime) ? params.deployTime : 0;
    const ventFactor = Number.isFinite(params && params.ventFactor) ? params.ventFactor : 1.0;

    let openFrac = 1.0;
    if (deployTime > 0) {
      openFrac = Math.min(1.0, Math.max(0.12, (state.time + stepDt) / deployTime));
    }
    state.parachuteOpenFraction = openFrac;

    const effectiveArea = baseArea * openFrac;
    const fGravity = mass * G;
    const fDrag = 0.5 * rho * cd * ventFactor * effectiveArea * state.v * state.v;
    const fNet = fGravity - fDrag;
    const a = fNet / mass;

    const vNext = Math.max(0, state.v + a * stepDt);
    const dy = 0.5 * (state.v + vNext) * stepDt;
    const yNext = state.y - dy;

    state.fGravity = fGravity;
    state.fDrag = fDrag;
    state.a = a;

    if (yNext <= 0) {
      // Yere çarpma anını doğrusal enterpolasyonla kesinleştir
      const vAvg = Math.max(1e-6, 0.5 * (state.v + vNext));
      const frac = Math.min(1, Math.max(0, state.y / (vAvg * stepDt)));
      state.time += stepDt * frac;
      state.y = 0;
      state.v = state.v + a * stepDt * frac;
      state.landingVelocity = state.v;
      state.landed = true;
      return state;
    }

    state.y = yNext;
    state.v = vNext;
    state.time += stepDt;
    return state;
  }

  /**
   * Deney 15: Ayakkabı kayma direnci.
   */
  function evaluateShoeGrip(shoeId, surfaceId, loadKg) {
    const mass = Number.isFinite(loadKg) && loadKg > 0 ? loadKg : 40;
    const shoe = SHOES[shoeId] || SHOES.spor;
    const s = SURFACES[surfaceId] || SURFACES.kuru_asfalt;
    const mult = (shoe.mult && shoe.mult[surfaceId]) || 1.0;
    const staticResistance = s.muS * mult * mass * G;
    const kineticResistance = s.muK * mult * mass * G;
    const gripScore = Math.min(100, Math.round((s.muS * mult / 1.2) * 100));
    return {
      shoeName: shoe.name,
      surfaceName: s.name,
      requiredForceToSlip: Number(staticResistance.toFixed(1)),
      kineticForce: Number(kineticResistance.toFixed(1)),
      gripScore: gripScore,
      riskLevel: gripScore >= 65 ? 'Güvenli Tutuş' : (gripScore >= 38 ? 'Orta Kayma Riski' : 'Yüksek Kayma Riski')
    };
  }

  /**
   * Deney 16 & STEM Görev 2: Lastik ve fren mesafesi modeli (eğitim amaçlı).
   */
  function createBrakingState(initialSpeedKmh) {
    const vMs = Math.max(1, (initialSpeedKmh || 50) / 3.6);
    return {
      x: 0,
      v: vMs,
      vInitial: vMs,
      a: 0,
      time: 0,
      distance: 0,
      fFriction: 0,
      stopped: false
    };
  }

  function stepBraking(state, params, dt) {
    const stepDt = dt || FIXED_DT;
    if (state.stopped) return state;

    const mass = Math.max(500, (params && params.mass) || 1200);
    const roadId = (params && params.road) || 'kuru_asfalt';
    const tireId = (params && params.tire) || 'yaz';
    const brakeEfficiency = Number.isFinite(params && params.brakeEfficiency) ? params.brakeEfficiency : 1.0;

    const road = SURFACES[roadId] || SURFACES.kuru_asfalt;
    const tire = TIRES[tireId] || TIRES.yaz;
    const gripMult = (tire.grip && tire.grip[roadId]) || 1.0;
    const muEff = Math.min(1.15, road.muK * gripMult * brakeEfficiency);

    const fFriction = muEff * mass * G;
    const a = -fFriction / mass;
    const vNext = state.v + a * stepDt;

    if (vNext <= 0) {
      const dtStop = Math.abs(state.v / a);
      const dxStop = state.v * dtStop + 0.5 * a * dtStop * dtStop;
      state.x += dxStop;
      state.distance += dxStop;
      state.v = 0;
      state.a = 0;
      state.fFriction = 0;
      state.time += stepDt * (dtStop / stepDt);
      state.stopped = true;
      return state;
    }

    const dx = state.v * stepDt + 0.5 * a * stepDt * stepDt;
    state.x += dx;
    state.distance += dx;
    state.v = vNext;
    state.a = a;
    state.fFriction = fFriction;
    state.time += stepDt;
    return state;
  }

  /**
   * Deney 17: Bisiklet freni açısal yavaşlama modeli.
   */
  function stepBikeBrake(state, params, dt) {
    const stepDt = dt || FIXED_DT;
    const leverForceN = Math.max(0, (params && params.leverForce) || 0);
    const omegaNext = Math.max(0, state.omega - (0.15 + leverForceN * 0.28) * stepDt);
    const dAngle = 0.5 * (state.omega + omegaNext) * stepDt;
    state.angle += dAngle;
    state.omega = omegaNext;
    state.heatLevel = Math.min(100, (state.heatLevel || 20) + (leverForceN > 0 && state.omega > 0.1 ? leverForceN * 0.65 * stepDt : -4 * stepDt));
    if (state.heatLevel < 20) state.heatLevel = 20;
    state.time += stepDt;
    return state;
  }

  /**
   * Deney 19: Dişli ve mil yağlama modeli.
   */
  function stepGearSystem(state, params, dt) {
    const stepDt = dt || FIXED_DT;
    const lubricated = Boolean(params && params.lubricated);
    const load = Number.isFinite(params && params.load) ? params.load : 20;
    const rpm = Number.isFinite(params && params.rpm) ? params.rpm : 60;
    const omega = (rpm * 2 * Math.PI) / 60;

    const frictionTorqueFactor = lubricated ? 0.18 : 0.78;
    const lossWatts = frictionTorqueFactor * load * (rpm / 60) * 1.4;
    const targetTemp = 24 + (lubricated ? 12 : 52) * (load / 25);

    state.angle += omega * stepDt;
    state.lossWatts = lossWatts;
    state.requiredPowerWatts = load * (rpm / 60) * 2.2 + lossWatts;
    state.energyLostJ += lossWatts * stepDt;
    state.tempC += (targetTemp - state.tempC) * Math.min(1, stepDt * 0.45);
    state.time += stepDt;
    return state;
  }

  /**
   * Deney 21: Rulmanlı vs Rulmansız dönme deneyi.
   */
  function stepBearingSpin(state, params, dt) {
    const stepDt = dt || FIXED_DT;
    const hasBalls = Boolean(params && params.hasBalls);
    const dragDecel = hasBalls ? 0.45 : 4.2;
    state.omega = Math.max(0, state.omega - dragDecel * stepDt);
    state.angle += state.omega * stepDt;
    state.time += stepDt;
    return state;
  }

  /**
   * Deney 22: Karlı eğik yamaçta kızak hareketi.
   */
  function stepSledSlope(state, params, dt) {
    const stepDt = dt || FIXED_DT;
    if (state.finished) return state;
    const angleDeg = Number.isFinite(params && params.slopeDeg) ? params.slopeDeg : 22;
    const baseMu = Number.isFinite(params && params.baseMu) ? params.baseMu : 0.08;
    const trackLen = Number.isFinite(params && params.trackLen) ? params.trackLen : 24;
    const theta = (angleDeg * Math.PI) / 180;
    const a = Math.max(0, G * (Math.sin(theta) - baseMu * Math.cos(theta)));
    const vNext = state.v + a * stepDt;
    const dx = 0.5 * (state.v + vNext) * stepDt;
    state.v = vNext;
    state.a = a;
    state.distance += dx;
    state.time += stepDt;
    if (state.distance >= trackLen) {
      state.distance = trackLen;
      state.finished = true;
    }
    return state;
  }

  /**
   * Otomatik doğrulama ve STEM kıyaslamaları için toplu deterministik koşucu.
   */
  function runBatchSimulation(config) {
    const fixedDt = config.fixedDt || FIXED_DT;
    const frameDt = config.frameDt || fixedDt;
    const maxTime = config.maxTime || 20;
    const stepper = createStepper(fixedDt);

    if (config.kind === 'solid') {
      const state = createSolidState(config.params);
      let elapsed = 0;
      while (elapsed + 1e-11 < maxTime && !state.stopped) {
        stepper.advance(frameDt, function (dt) {
          stepSolidMotion(state, config.params, dt);
        });
        elapsed += frameDt;
      }
      return { state: state, steps: stepper.getTotalSteps() };
    }

    if (config.kind === 'drop') {
      const state = createDropState(config.params.dropHeight || 10);
      let elapsed = 0;
      while (elapsed + 1e-11 < maxTime && !state.landed) {
        stepper.advance(frameDt, function (dt) {
          stepVerticalDrop(state, config.params, dt);
        });
        elapsed += frameDt;
      }
      return { state: state, steps: stepper.getTotalSteps() };
    }

    if (config.kind === 'dynamometer') {
      const state = createDynamometerState();
      let elapsed = 0;
      while (elapsed + 1e-11 < maxTime) {
        stepper.advance(frameDt, function (dt) {
          stepDynamometerPull(state, config.params, dt);
        });
        elapsed += frameDt;
      }
      return { state: state, steps: stepper.getTotalSteps() };
    }

    if (config.kind === 'fluid') {
      const state = createFluidState();
      let elapsed = 0;
      while (elapsed + 1e-11 < maxTime) {
        stepper.advance(frameDt, function (dt) {
          stepFluidHorizontal(state, config.params, dt);
        });
        elapsed += frameDt;
      }
      return { state: state, steps: stepper.getTotalSteps() };
    }

    if (config.kind === 'braking') {
      const state = createBrakingState(config.params.speedKmh || 50);
      let elapsed = 0;
      while (elapsed + 1e-11 < maxTime && !state.stopped) {
        stepper.advance(frameDt, function (dt) {
          stepBraking(state, config.params, dt);
        });
        elapsed += frameDt;
      }
      return { state: state, steps: stepper.getTotalSteps() };
    }

    throw new Error('Bilinmeyen simülasyon türü: ' + config.kind);
  }

  return {
    FIXED_DT: FIXED_DT,
    G: G,
    SURFACES: SURFACES,
    OBJECTS: OBJECTS,
    TRANSPORT_MODES: TRANSPORT_MODES,
    FLUID_SHAPES: FLUID_SHAPES,
    SHIPS: SHIPS,
    HULL_BOWS: HULL_BOWS,
    VEHICLES: VEHICLES,
    SHOES: SHOES,
    TIRES: TIRES,
    getFrictionCoeffs: getFrictionCoeffs,
    createStepper: createStepper,
    createSolidState: createSolidState,
    stepSolidMotion: stepSolidMotion,
    createDynamometerState: createDynamometerState,
    stepDynamometerPull: stepDynamometerPull,
    computeFluidDrag: computeFluidDrag,
    createFluidState: createFluidState,
    stepFluidHorizontal: stepFluidHorizontal,
    createDropState: createDropState,
    stepVerticalDrop: stepVerticalDrop,
    evaluateShoeGrip: evaluateShoeGrip,
    createBrakingState: createBrakingState,
    stepBraking: stepBraking,
    stepBikeBrake: stepBikeBrake,
    stepGearSystem: stepGearSystem,
    stepBearingSpin: stepBearingSpin,
    stepSledSlope: stepSledSlope,
    runBatchSimulation: runBatchSimulation
  };
}));
