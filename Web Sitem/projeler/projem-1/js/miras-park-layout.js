// ============================================================================
// MİRASIN İZİNDE — KÜLTÜREL MİRAS PARKI YERLEŞİM & A* YOL BULMA MOTORU
// Eğitim amaçlı, tematik, geniş meydanlı, sıfır çakışmalı sanal park planlayıcı.
// NOT: Atlas içindeki gerçek coğrafi koordinatlar ASLA değiştirilmez.
// ============================================================================

(function (global) {
  "use strict";

  const METRICS = {
    MAIN_ROAD_WIDTH: 12,
    SIDE_ROAD_WIDTH: 7,
    SIDEWALK_WIDTH: 2,
    MIN_STOP_GAP: 20,
    STOP_WALK_RING: 6,
    MIN_PLAZA_DEPTH: 12,
    HOUSE_SETBACK: 8,
    START_PLAZA_W: 28,
    START_PLAZA_D: 24,
    GRID_CELL: 4
  };

  const THEMES = {
    medrese: { id: "medrese", name: "Selçuklu Medreseleri Meydanı", short: "Medreseler Meydanı", color: "#2563EB", accent: 0x2563eb },
    cami: { id: "cami", name: "Tarihî Camiler Bölgesi", short: "Camiler Bölgesi", color: "#15803D", accent: 0x15803d },
    konak: { id: "konak", name: "Sivas Konakları Sokağı", short: "Konaklar Sokağı", color: "#EA580C", accent: 0xea580c },
    turbe: { id: "turbe", name: "Türbeler ve Kümbetler Bahçesi", short: "Türbe & Kümbetler", color: "#92400E", accent: 0x92400e },
    kopru: { id: "kopru", name: "Tarihî Köprüler Vadisi", short: "Köprüler Vadisi", color: "#0891B2", accent: 0x0891b2 },
    han: { id: "han", name: "Hanlar ve Kervansaraylar Çarşısı", short: "Han & Kervansaray", color: "#C2410C", accent: 0xc2410c },
    hamam: { id: "hamam", name: "Hamamlar ve Geleneksel Yaşam Bölgesi", short: "Hamamlar Bölgesi", color: "#DB2777", accent: 0xdb2777 },
    muze: { id: "muze", name: "Müzeler ve Kültür Meydanı", short: "Müzeler Meydanı", color: "#9333EA", accent: 0x9333ea },
    kale: { id: "kale", name: "Kaleler ve Tarihî Yamaçlar", short: "Kaleler Bölgesi", color: "#DC2626", accent: 0xdc2626 }
  };

  const THEME_ORDER = ["medrese", "cami", "han", "muze", "konak", "hamam", "turbe", "kopru", "kale"];

  const HOUSE_POOL = [
    "cumba_konak",
    "yellow_stone_house",
    "corner_cumba_konak",
    "two_story_konak",
    "whitewash_house",
    "garden_house",
    "timber_house",
    "courtyard_house",
    "single_stone_house",
    "adobe_house"
  ];

  const SHOP_POOL = [
    "kilim_shop",
    "coppersmith_shop",
    "traditional_bakery",
    "historic_shop",
    "wood_workshop"
  ];

  function normTr(str) {
    return String(str || "")
      .toLocaleLowerCase("tr")
      .replace(/ı/g, "i")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c");
  }

  function classifyTheme(stop) {
    const cid = String(stop?.categoryId || "").toLowerCase();
    if (cid === "medrese") return "medrese";
    if (cid === "cami" || cid === "kulliye") return "cami";
    if (cid === "konak") return "konak";
    if (cid === "turbe") return "turbe";
    if (cid === "kopru") return "kopru";
    if (cid === "han") return "han";
    if (cid === "hamam") return "hamam";
    if (cid === "muze" || cid === "idari") return "muze";
    const t = normTr(`${stop?.type || ""} ${stop?.name || ""} ${stop?.id || ""}`);
    if (t.includes("medrese") || t.includes("sifaiye")) return "medrese";
    if (t.includes("muze") || t.includes("kongre") || t.includes("hukumet")) return "muze";
    if (t.includes("kervansaray") || t.includes("tashan") || t.includes("han")) return "han";
    if (t.includes("kopru")) return "kopru";
    if (t.includes("hamam")) return "hamam";
    if (t.includes("turbe") || t.includes("kumbet")) return "turbe";
    if (t.includes("konak")) return "konak";
    if (t.includes("cami") || t.includes("mescit")) return "cami";
    return "konak";
  }

  function getMonumentProfile(stop) {
    const id = String(stop?.id || "");
    const theme = classifyTheme(stop);
    if (id === "divrigi-ulu-camii") {
      return { theme, targetSize: 20.5, footW: 20.5, footD: 12.6, plazaW: 34, plazaD: 30, frontPad: 15, walkRing: 6, isLarge: true };
    }
    if (id === "sivas-ulu-camii") {
      return { theme, targetSize: 19.5, footW: 19.5, footD: 14.0, plazaW: 34, plazaD: 30, frontPad: 15, walkRing: 6, isLarge: true };
    }
    if (id === "alacahan-kervansarayi") {
      return { theme, targetSize: 19.5, footW: 19.5, footD: 15.0, plazaW: 36, plazaD: 32, frontPad: 15, walkRing: 6, isLarge: true };
    }
    if (id === "sivas-arkeoloji-muzesi") {
      return { theme, targetSize: 18.0, footW: 18.0, footD: 13.0, plazaW: 32, plazaD: 28, frontPad: 14, walkRing: 6, isLarge: true };
    }
    if (id === "cifte-minareli-medrese") {
      return { theme, targetSize: 16.8, footW: 16.8, footD: 12.5, plazaW: 32, plazaD: 28, frontPad: 14, walkRing: 6, isLarge: true };
    }
    if (theme === "medrese" || theme === "cami" || theme === "han" || theme === "muze") {
      return { theme, targetSize: 13.5, footW: 13.5, footD: 11.0, plazaW: 28, plazaD: 25, frontPad: 13, walkRing: 6, isLarge: true };
    }
    if (theme === "kopru") {
      return { theme, targetSize: 16.0, footW: 16.0, footD: 8.5, plazaW: 30, plazaD: 22, frontPad: 12, walkRing: 6, isLarge: true };
    }
    if (theme === "kale") {
      return { theme, targetSize: 14.5, footW: 14.5, footD: 12.0, plazaW: 28, plazaD: 26, frontPad: 13, walkRing: 6, isLarge: true };
    }
    if (theme === "konak" || theme === "hamam") {
      return { theme, targetSize: 11.5, footW: 11.5, footD: 9.8, plazaW: 24, plazaD: 22, frontPad: 12, walkRing: 6, isLarge: false };
    }
    // Türbe / Kümbet / Değirmen: küçük bahçeli ziyaret alanı
    return { theme, targetSize: 8.5, footW: 8.5, footD: 8.5, plazaW: 21, plazaD: 20, frontPad: 12, walkRing: 6, isLarge: false };
  }

  function selectTopology(count) {
    if (count <= 4) return { id: "mini_plaza", label: "Küçük Meydan & Kısa Gezi Yolu" };
    if (count <= 8) return { id: "grand_boulevard", label: "Geniş Ana Cadde" };
    if (count <= 12) return { id: "u_loop", label: "U Şeklinde Kesintisiz Güzergâh" };
    if (count <= 20) return { id: "connected_plazas", label: "Bağlantılı Tarihî Meydanlar" };
    return { id: "thematic_ring", label: "Tematik Mahalleler & Halka Rota" };
  }

  // Deterministik sözde rastgele üreteç
  function makeRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function rectsOverlap(a, b, gap = 0) {
    return (
      a.minX - gap < b.maxX &&
      a.maxX + gap > b.minX &&
      a.minZ - gap < b.maxZ &&
      a.maxZ + gap > b.minZ
    );
  }

  function segToRect(x1, z1, x2, z2, width) {
    const hw = width / 2;
    return {
      minX: Math.min(x1, x2) - hw,
      maxX: Math.max(x1, x2) + hw,
      minZ: Math.min(z1, z2) - hw,
      maxZ: Math.max(z1, z2) + hw
    };
  }

  function distPointToSeg(px, pz, x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const l2 = dx * dx + dz * dz;
    if (l2 < 1e-6) return Math.hypot(px - x1, pz - z1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / l2));
    return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
  }

  function rotRect(cx, cz, w, d, rotY) {
    const isRot = Math.abs(Math.sin(rotY || 0)) > 0.5;
    const hw = (isRot ? d : w) / 2;
    const hd = (isRot ? w : d) / 2;
    return { minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd };
  }

  // Bir durak için ön cephenin baktığı yöne göre (frontDir = normal) giriş meydanı + kitabe konumu
  function computeStopGeometry(base, prof, cx, cz, frontAngle) {
    const fx = Math.sin(frontAngle);
    const fz = Math.cos(frontAngle);
    const rx = Math.cos(frontAngle);
    const rz = -Math.sin(frontAngle);

    // GLB ön yüzü (+Z) frontAngle yönüne baksın -> rotY = frontAngle
    const footRect = rotRect(cx, cz, prof.footW, prof.footD, frontAngle);
    const walkRect = {
      minX: footRect.minX - prof.walkRing,
      maxX: footRect.maxX + prof.walkRing,
      minZ: footRect.minZ - prof.walkRing,
      maxZ: footRect.maxZ + prof.walkRing
    };

    // Meydan: yapının önünde >= frontPad metre, her yanında yürüyüş halkası
    const halfD = Math.abs(Math.sin(frontAngle)) > 0.5 ? prof.footW / 2 : prof.footD / 2;
    const plazaOffset = halfD + prof.frontPad * 0.42;
    const plazaX = cx + fx * plazaOffset;
    const plazaZ = cz + fz * plazaOffset;
    const plazaRect = rotRect(plazaX, plazaZ, prof.plazaW, prof.plazaD, frontAngle);

    // Ana yola bağlanan giriş noktası (ziyaret meydanının dış ucu)
    const entryDist = halfD + prof.frontPad + 2;
    const entryX = cx + fx * entryDist;
    const entryZ = cz + fz * entryDist;

    // Kitabe konumu: ön cepheden 6.5m ileride, biraz sağda (görüş koridorunu asla kapatmaz!)
    const plaqueSide = Math.min(prof.footW * 0.36, 6.0);
    const plaqueX = cx + fx * (halfD + 4.8) + rx * plaqueSide;
    const plaqueZ = cz + fz * (halfD + 4.8) + rz * plaqueSide;

    // Dinlenme bankları (meydanın sağ/sol kenarlarında, görüş koridorunun dışında)
    const benchOff = Math.max(prof.footW * 0.45 + 3.5, 8.5);
    const benches = [
      { x: cx + fx * (halfD + 6.5) - rx * benchOff, z: cz + fz * (halfD + 6.5) - rz * benchOff, rotY: frontAngle + Math.PI / 2 },
      { x: cx + fx * (halfD + 6.5) + rx * benchOff, z: cz + fz * (halfD + 6.5) + rz * benchOff, rotY: frontAngle - Math.PI / 2 }
    ];

    // Eser önü görüş koridoru (ağaç/ev/bank/kaya girmesin!)
    const corridor = segToRect(cx, cz, entryX + fx * 6, entryZ + fz * 6, Math.max(10, prof.footW * 0.72));

    return {
      stop: Object.assign({}, base, {
        x: Math.round(cx * 100) / 100,
        z: Math.round(cz * 100) / 100,
        rotY: frontAngle,
        parkTheme: prof.theme,
        parkTargetSize: prof.targetSize,
        parkFootprint: { w: prof.footW, d: prof.footD }
      }),
      profile: prof,
      theme: prof.theme,
      frontAngle,
      frontDir: { x: fx, z: fz },
      footRect,
      walkRect,
      plaza: { cx: plazaX, cz: plazaZ, w: prof.plazaW, d: prof.plazaD, rotY: frontAngle, rect: plazaRect, theme: prof.theme },
      entryPoint: { x: entryX, z: entryZ },
      plaquePos: { x: plaqueX, z: plaqueZ, rotY: frontAngle },
      benches,
      corridor
    };
  }

  // --------------------------------------------------------------------------
  // Ana Yerleşim Planlayıcısı
  // --------------------------------------------------------------------------
  function planPark(rawStops, opts = {}) {
    const stops = (rawStops || []).filter(Boolean);
    const count = stops.length;
    const topology = selectTopology(count);
    const rng = makeRng(count * 997 + (opts.seed || 58));

    // Büyük rotalarda tematik mahallelere göre grupla (mevcut sırayı grup içi koru)
    let ordered = stops.slice();
    if (count >= 13) {
      ordered.sort((a, b) => {
        const ta = THEME_ORDER.indexOf(classifyTheme(a));
        const tb = THEME_ORDER.indexOf(classifyTheme(b));
        if (ta !== tb) return ta - tb;
        return (a.order || 99) - (b.order || 99);
      });
    }

    const roads = [];      // { x1, z1, x2, z2, width, kind: 'main'|'side' }
    const plazas = [];     // { cx, cz, w, d, rotY, rect, theme, isStart, label }
    const placedStops = [];
    const signposts = [];  // { x, z, rotY, lines: [str] }
    const corridorRects = [];
    const themeZones = []; // { id, name, short, color, cx, cz, radius }

    // Başlangıç Meydanı her zaman (0, 0) merkezinde!
    const startPlaza = {
      cx: 0,
      cz: 2,
      w: METRICS.START_PLAZA_W,
      d: METRICS.START_PLAZA_D,
      rotY: 0,
      isStart: true,
      label: "Mirasın İzinde — Başlangıç Meydanı",
      rect: {
        minX: -METRICS.START_PLAZA_W / 2,
        maxX: METRICS.START_PLAZA_W / 2,
        minZ: 2 - METRICS.START_PLAZA_D / 2,
        maxZ: 2 + METRICS.START_PLAZA_D / 2
      }
    };
    plazas.push(startPlaza);

    const addRoad = (x1, z1, x2, z2, width, kind = "main") => {
      if (Math.hypot(x2 - x1, z2 - z1) < 0.5) return;
      roads.push({ x1, z1, x2, z2, width, kind });
    };

    const fitsWithoutOverlap = (candFoot, candWalk, candPlaza, ignoreStartCorridor = false) => {
      for (const ex of placedStops) {
        if (rectsOverlap(candFoot, ex.footRect, METRICS.MIN_STOP_GAP)) return false;
      }
      if (!ignoreStartCorridor) {
        if (rectsOverlap(candFoot, startPlaza.rect, 4)) return false;
      }
      return true;
    };

    // ------------------------------------------------------------------
    // Her Topoloji İçin Kesin Slot Üretimi
    // ------------------------------------------------------------------
    const slots = [];
    const addSlot = (cx, cz, frontAngle, roadPt) => {
      slots.push({ cx, cz, frontAngle, roadPt });
    };

    // Yardımcı: bir durak profili + min gap ile çakışma kalmayana kadar dışa/ileri kaydır
    const resolveStopPlacement = (base, prof, prefX, prefZ, frontAngle, pushDirX, pushDirZ) => {
      let cx = prefX;
      let cz = prefZ;
      for (let attempt = 0; attempt < 24; attempt++) {
        const g = computeStopGeometry(base, prof, cx, cz, frontAngle);
        const overlapStop = placedStops.some((ex) => rectsOverlap(g.footRect, ex.footRect, METRICS.MIN_STOP_GAP));
        const overlapStart = placedStops.length > 0 && rectsOverlap(g.footRect, startPlaza.rect, 6);
        if (!overlapStop && !overlapStart) return g;
        cx += pushDirX * 8;
        cz += pushDirZ * 8;
      }
      return computeStopGeometry(base, prof, cx, cz, frontAngle);
    };

    if (count === 0) {
      // Boş durum: sadece başlangıç meydanı
    } else if (topology.id === "mini_plaza") {
      // 2–4 Eser: Küçük meydan ve kısa geniş yürüyüş yolu; ilk eser tam karşıda ~20 m!
      const p0 = getMonumentProfile(ordered[0]);
      const g0 = resolveStopPlacement(ordered[0], p0, 0, -(p0.footD / 2 + 14), 0, 0, -1);
      placedStops.push(g0);
      addRoad(0, 2, g0.entryPoint.x, g0.entryPoint.z, METRICS.MAIN_ROAD_WIDTH, "main");
      corridorRects.push(segToRect(0, 2, g0.stop.x, g0.stop.z, 12));

      // Kalan 1–3 eser iki yanda/ileride geniş açıyla (1. eserin etrafından geniş çift kolla dolanır!)
      const sideX = 22;
      const g0BackZ = g0.footRect.minZ - 14;
      addRoad(0, -1, -sideX, -1, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(0, -1, sideX, -1, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(-sideX, -1, -sideX, g0BackZ, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(sideX, -1, sideX, g0BackZ, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(-sideX, g0BackZ, sideX, g0BackZ, METRICS.SIDE_ROAD_WIDTH, "side");

      const offsets = [
        { x: 48, z: -22, ang: -Math.PI / 2 },
        { x: -48, z: -22, ang: Math.PI / 2 },
        { x: 0, z: -76, ang: 0 }
      ];
      for (let i = 1; i < count; i++) {
        const pr = getMonumentProfile(ordered[i]);
        const o = offsets[(i - 1) % offsets.length];
        const dirX = Math.sign(o.x) || 0;
        const dirZ = o.x === 0 ? -1 : 0;
        const g = resolveStopPlacement(ordered[i], pr, o.x, o.z, o.ang, dirX, dirZ);
        placedStops.push(g);
        if (o.x > 0) {
          addRoad(sideX, -22, g.entryPoint.x, g.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
        } else if (o.x < 0) {
          addRoad(-sideX, -22, g.entryPoint.x, g.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
        } else {
          addRoad(0, g0BackZ, 0, g.entryPoint.z, METRICS.MAIN_ROAD_WIDTH, "main");
        }
      }
    } else if (topology.id === "grand_boulevard") {
      // 5–8 Eser: Geniş 12 m ana bulvar + iki yanda simetrik geniş ziyaret alanları
      const p0 = getMonumentProfile(ordered[0]);
      const g0 = resolveStopPlacement(ordered[0], p0, 0, -(p0.footD / 2 + 14), 0, 0, -1);
      placedStops.push(g0);
      corridorRects.push(segToRect(0, 2, g0.stop.x, g0.stop.z, 12));

      // 1. eserin etrafından geniş çift kolla ana bulvara geçiş (yol asla eserin içinden geçmez!)
      const g0BackZ = g0.footRect.minZ - 14;
      const bypassX = 24;
      addRoad(0, 2, 0, g0.entryPoint.z, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(0, g0.entryPoint.z, -bypassX, g0.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(0, g0.entryPoint.z, bypassX, g0.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(-bypassX, g0.entryPoint.z, -bypassX, g0BackZ, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(bypassX, g0.entryPoint.z, bypassX, g0BackZ, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(-bypassX, g0BackZ, bypassX, g0BackZ, METRICS.SIDE_ROAD_WIDTH, "side");

      let zCursor = g0BackZ - 26;
      const sideOffsetBase = 36;
      for (let i = 1; i < count; i++) {
        const pr = getMonumentProfile(ordered[i]);
        const row = Math.floor((i - 1) / 2);
        const side = (i - 1) % 2 === 0 ? 1 : -1;
        const zPos = zCursor - row * 46;
        const xPos = side * (sideOffsetBase + pr.footW / 2);
        const ang = side === 1 ? -Math.PI / 2 : Math.PI / 2;
        const g = resolveStopPlacement(ordered[i], pr, xPos, zPos, ang, side, 0);
        placedStops.push(g);
        addRoad(0, zPos, g.entryPoint.x, g.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
      }
      const farZ = Math.min(...placedStops.map((s) => s.stop.z)) - 22;
      addRoad(0, g0BackZ, 0, farZ, METRICS.MAIN_ROAD_WIDTH, "main");
      // Çıkmaz sokak önleyici çevre dönüş yolu
      addRoad(-bypassX, farZ, bypassX, farZ, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(-bypassX, g0BackZ, -bypassX, farZ, METRICS.SIDE_ROAD_WIDTH, "side");
      addRoad(bypassX, g0BackZ, bypassX, farZ, METRICS.SIDE_ROAD_WIDTH, "side");
    } else if (topology.id === "u_loop") {
      // 9–12 Eser: Kesintisiz U şeklinde geniş gezi güzergâhı (aynı yoldan geri dönme yok!)
      const p0 = getMonumentProfile(ordered[0]);
      const g0 = resolveStopPlacement(ordered[0], p0, 0, -(p0.footD / 2 + 14), 0, 0, -1);
      placedStops.push(g0);
      corridorRects.push(segToRect(0, 2, g0.stop.x, g0.stop.z, 12));

      const rest = ordered.slice(1);
      const legLen = Math.ceil(rest.length / 3);
      const rightLeg = rest.slice(0, legLen);
      const topLeg = rest.slice(legLen, legLen * 2);
      const leftLeg = rest.slice(legLen * 2);

      const spineHalfX = 68;
      const topZ = -Math.max(125, legLen * 44 + 28);
      // U şeklinde 12 m ana bulvar + Başlangıç meydanına geri dönüş kolu
      addRoad(0, 2, 0, -18, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(0, -18, spineHalfX, -18, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(spineHalfX, -18, spineHalfX, topZ, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(spineHalfX, topZ, -spineHalfX, topZ, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(-spineHalfX, topZ, -spineHalfX, -18, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(-spineHalfX, -18, 0, -18, METRICS.MAIN_ROAD_WIDTH, "main");

      // Sağ kol (dış kenar, batıya bakar)
      rightLeg.forEach((s, idx) => {
        const pr = getMonumentProfile(s);
        const z = -46 - idx * 44;
        const x = spineHalfX + 26 + pr.footW / 2;
        const g = resolveStopPlacement(s, pr, x, z, -Math.PI / 2, 1, 0);
        placedStops.push(g);
        addRoad(spineHalfX, g.entryPoint.z, g.entryPoint.x, g.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
      });
      // Üst kol (kuzey kenar, güneye bakar)
      topLeg.forEach((s, idx) => {
        const pr = getMonumentProfile(s);
        const span = Math.max(1, topLeg.length - 1);
        const x = topLeg.length === 1 ? 0 : (spineHalfX - 24) - (idx / span) * ((spineHalfX - 24) * 2);
        const z = topZ - 26 - pr.footD / 2;
        const g = resolveStopPlacement(s, pr, x, z, 0, 0, -1);
        placedStops.push(g);
        addRoad(g.entryPoint.x, topZ, g.entryPoint.x, g.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
      });
      // Sol kol (batı kenar, doğuya bakar)
      leftLeg.forEach((s, idx) => {
        const pr = getMonumentProfile(s);
        const z = topZ + 38 + idx * 44;
        const x = -spineHalfX - 26 - pr.footW / 2;
        const g = resolveStopPlacement(s, pr, x, z, Math.PI / 2, -1, 0);
        placedStops.push(g);
        addRoad(-spineHalfX, g.entryPoint.z, g.entryPoint.x, g.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
      });
    } else if (topology.id === "connected_plazas") {
      // 13–20 Eser: Birbirine 12 m bulvarla bağlı 3 tarihî meydan (halka bağlantı!)
      const p0 = getMonumentProfile(ordered[0]);
      const g0 = resolveStopPlacement(ordered[0], p0, 0, -(p0.footD / 2 + 14), 0, 0, -1);
      placedStops.push(g0);
      corridorRects.push(segToRect(0, 2, g0.stop.x, g0.stop.z, 12));

      const rest = ordered.slice(1);
      const plazaCenters = [
        { cx: 88, cz: -52, label: "1. Tarihî Meydan" },
        { cx: 0, cz: -138, label: "2. Tarihî Meydan" },
        { cx: -88, cz: -52, label: "3. Tarihî Meydan" }
      ];
      // Başlangıç + 3 meydanı bağlayan geniş halka + merkez aks
      addRoad(0, 2, 0, -18, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(0, -18, 88, -18, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(88, -18, 88, -52, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(88, -52, 88, -138, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(88, -138, -88, -138, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(-88, -138, -88, -52, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(-88, -52, -88, -18, METRICS.MAIN_ROAD_WIDTH, "main");
      addRoad(-88, -18, 0, -18, METRICS.MAIN_ROAD_WIDTH, "main");

      const perPlaza = Math.ceil(rest.length / 3);
      plazaCenters.forEach((pc, pi) => {
        const sub = rest.slice(pi * perPlaza, (pi + 1) * perPlaza);
        const rad = 46 + Math.max(0, sub.length - 5) * 6;
        plazas.push({
          cx: pc.cx,
          cz: pc.cz,
          w: 38,
          d: 38,
          rotY: 0,
          rect: { minX: pc.cx - 19, maxX: pc.cx + 19, minZ: pc.cz - 19, maxZ: pc.cz + 19 },
          label: pc.label
        });
        sub.forEach((s, si) => {
          const pr = getMonumentProfile(s);
          // Dışa doğru halka dizilim (hepsi meydanın içine bakar!)
          const baseAng = (pi === 0 ? -Math.PI * 0.45 : pi === 1 ? -Math.PI * 0.95 : Math.PI * 0.55);
          const span = Math.PI * 1.45;
          const a = baseAng + (sub.length === 1 ? 0 : (si / (sub.length - 1)) * span);
          const sx = pc.cx + Math.cos(a) * (rad + pr.footD * 0.35);
          const sz = pc.cz + Math.sin(a) * (rad + pr.footD * 0.35);
          const frontAng = Math.atan2(pc.cx - sx, pc.cz - sz);
          const g = resolveStopPlacement(s, pr, sx, sz, frontAng, Math.cos(a), Math.sin(a));
          placedStops.push(g);
          addRoad(pc.cx, pc.cz, g.entryPoint.x, g.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
        });
        signposts.push({ x: pc.cx, z: pc.cz, rotY: 0, lines: [pc.label, `${sub.length} Tarihî Eser`] });
      });
    } else {
      // 21–39 Eser: Tematik Mahalleler & Geniş Halka (Ring) Rota — 0 çıkmaz sokak!
      const p0 = getMonumentProfile(ordered[0]);
      const g0 = resolveStopPlacement(ordered[0], p0, 0, -(p0.footD / 2 + 15), 0, 0, -1);
      placedStops.push(g0);
      corridorRects.push(segToRect(0, 2, g0.stop.x, g0.stop.z, 12));

      const rest = ordered.slice(1);
      const groups = new Map();
      rest.forEach((s) => {
        const tid = classifyTheme(s);
        if (!groups.has(tid)) groups.set(tid, []);
        groups.get(tid).push(s);
      });
      const activeThemes = THEME_ORDER.filter((id) => groups.has(id));
      const tCount = activeThemes.length;

      // Büyük eliptik ring merkez noktaları (başlangıç (0,2)'den başlayıp saat yönünde döner)
      const ringRx = 148 + Math.max(0, count - 25) * 3.8;
      const ringRz = 132 + Math.max(0, count - 25) * 3.4;
      const ringCenterZ = -(ringRz + 14);

      const hubNodes = [{ x: 0, z: 2, isStart: true }];
      activeThemes.forEach((tid, ti) => {
        const ang = (Math.PI / 2) - ((ti + 0.5) / tCount) * Math.PI * 1.82 + Math.PI * 0.09;
        // Not: ang=PI/2 -> z = ringCenterZ + ringRz = -14 (başlangıç meydanının hemen kuzeyi)
        const angleOnRing = (Math.PI * 0.5) - (0.24 + (ti / Math.max(1, tCount - 1)) * 1.52) * Math.PI;
        const hx = Math.cos(angleOnRing) * ringRx;
        const hz = ringCenterZ + Math.sin(angleOnRing) * ringRz;
        const th = THEMES[tid];
        const items = groups.get(tid);

        plazas.push({
          cx: hx,
          cz: hz,
          w: 28,
          d: 28,
          rotY: 0,
          rect: { minX: hx - 14, maxX: hx + 14, minZ: hz - 14, maxZ: hz + 14 },
          theme: tid,
          label: th.name
        });
        hubNodes.push({ x: hx, z: hz, theme: tid, th, items, angleOnRing });
        themeZones.push({ id: tid, name: th.name, short: th.short, color: th.color, cx: hx, cz: hz, radius: 52 });
        signposts.push({ x: hx, z: hz, rotY: 0, lines: [th.short, `${items.length} Eser`] });

        // Her tematik mahalledeki eserleri dış yelpazeye diz (hepsi meydanına bakar!)
        const localSpan = Math.min(Math.PI * 1.15, Math.max(0.55, items.length * 0.42));
        const baseRad = items.length >= 5 ? 46 : 36;
        items.forEach((s, si) => {
          const pr = getMonumentProfile(s);
          const offA = items.length === 1 ? 0 : ((si / (items.length - 1)) - 0.5) * localSpan;
          const ea = angleOnRing + offA;
          const ex = hx + Math.cos(ea) * (baseRad + pr.footD * 0.42);
          const ez = hz + Math.sin(ea) * (baseRad + pr.footD * 0.42);
          const frontAng = Math.atan2(hx - ex, hz - ez);
          const g = resolveStopPlacement(s, pr, ex, ez, frontAng, Math.cos(ea), Math.sin(ea));
          placedStops.push(g);
          addRoad(hx, hz, g.entryPoint.x, g.entryPoint.z, METRICS.SIDE_ROAD_WIDTH, "side");
        });
      });

      // Halka ana bulvarı (0 çıkmaz sokak — başlangıç meydanına geri bağlanır!)
      for (let i = 0; i < hubNodes.length; i++) {
        const a = hubNodes[i];
        const b = hubNodes[(i + 1) % hubNodes.length];
        addRoad(a.x, a.z, b.x, b.z, METRICS.MAIN_ROAD_WIDTH, "main");
      }
      // İlk durak bağlantısı
      addRoad(0, 2, g0.entryPoint.x, g0.entryPoint.z, METRICS.MAIN_ROAD_WIDTH, "main");
    }

    // Eserlerin ziyaret meydanlarını ve görüş koridorlarını kaydet
    placedStops.forEach((g, idx) => {
      g.stop.order = idx + 1;
      g.stop.parkOrder = idx + 1;
      plazas.push(g.plaza);
      corridorRects.push(g.corridor);
    });

    // Başlangıç meydanı yönlendirme tabelası
    if (placedStops.length > 0) {
      const nextNames = placedStops.slice(0, 3).map((g, i) => `${i + 1}. ${g.stop.name.slice(0, 24)}`);
      signposts.unshift({ x: 8.5, z: -6.5, rotY: -0.35, lines: ["Gezi Başlangıcı", ...nextNames] });
    }

    // ------------------------------------------------------------------
    // Dünya Sınırları (Bounds)
    // ------------------------------------------------------------------
    let minX = -65, maxX = 65, minZ = -65, maxZ = 45;
    const expand = (x, z, pad = 28) => {
      if (x - pad < minX) minX = x - pad;
      if (x + pad > maxX) maxX = x + pad;
      if (z - pad < minZ) minZ = z - pad;
      if (z + pad > maxZ) maxZ = z + pad;
    };
    roads.forEach((r) => { expand(r.x1, r.z1, 36); expand(r.x2, r.z2, 36); });
    placedStops.forEach((g) => { expand(g.stop.x, g.stop.z, 38); });
    const bounds = { minX, maxX, minZ, maxZ, w: maxX - minX, d: maxZ - minZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };

    // ------------------------------------------------------------------
    // Dekoratif Evler (%50 azaltılmış yoğunluk, ana yoldan >= 8 m uzakta!)
    // ------------------------------------------------------------------
    const houses = [];
    const checkClearForProp = (rect, minRoadDist, allowCorridor = false) => {
      // Başlangıç veya eser ayak izi / yürüyüş halkası / meydanına asla girme
      for (const g of placedStops) {
        if (rectsOverlap(rect, g.walkRect, 2.5)) return false;
        if (rectsOverlap(rect, g.plaza.rect, 2.0)) return false;
        if (!allowCorridor && rectsOverlap(rect, g.corridor, 1.5)) return false;
      }
      if (rectsOverlap(rect, startPlaza.rect, 3.0)) return false;
      if (!allowCorridor && corridorRects.some((c) => rectsOverlap(rect, c, 1.5))) return false;
      // Yollara minimum mesafe kontrolü
      const cx = (rect.minX + rect.maxX) / 2;
      const cz = (rect.minZ + rect.maxZ) / 2;
      const halfDiag = Math.hypot(rect.maxX - rect.minX, rect.maxZ - rect.minZ) / 2;
      for (const r of roads) {
        const d = distPointToSeg(cx, cz, r.x1, r.z1, r.x2, r.z2);
        if (d < r.width / 2 + METRICS.SIDEWALK_WIDTH + minRoadDist + halfDiag * 0.65) return false;
      }
      // Diğer evlerle çakışma
      for (const h of houses) {
        if (rectsOverlap(rect, h.rect, 7.5)) return false;
      }
      return true;
    };

    // Her ana yol boyunca seyrek, düzenli, cephesi yola dönük arka şerit konaklar
    let prevType = "";
    const maxHouses = count <= 4 ? 6 : (count <= 8 ? 8 : (count <= 12 ? 12 : (count <= 20 ? 16 : 22)));
    for (const r of roads) {
      if (houses.length >= maxHouses) break;
      if (r.kind !== "main") continue;
      const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
      if (len < 28) continue;
      const ux = (r.x2 - r.x1) / len;
      const uz = (r.z2 - r.z1) / len;
      const nx = -uz;
      const nz = ux;
      const step = Math.max(30, len / 3);
      for (let t = 18; t <= len - 18 && houses.length < maxHouses; t += step) {
        for (const side of [-1, 1]) {
          if (houses.length >= maxHouses) break;
          const dist = r.width / 2 + METRICS.SIDEWALK_WIDTH + METRICS.HOUSE_SETBACK + 6;
          const hx = r.x1 + ux * t + nx * side * dist;
          const hz = r.z1 + uz * t + nz * side * dist;
          const rect = { minX: hx - 5.2, maxX: hx + 5.2, minZ: hz - 4.6, maxZ: hz + 4.6 };
          if (!checkClearForProp(rect, METRICS.HOUSE_SETBACK)) continue;
          const pool = (houses.length % 4 === 2) ? SHOP_POOL : HOUSE_POOL;
          let type = pool[Math.floor(rng() * pool.length)];
          if (type === prevType) type = pool[(pool.indexOf(type) + 1) % pool.length];
          prevType = type;
          // Ön cephe doğrudan yola baksın!
          const faceX = -nx * side;
          const faceZ = -nz * side;
          const rotY = Math.atan2(faceX, faceZ);
          houses.push({ type, x: hx, z: hz, rotY, seed: 100 + houses.length * 17, rect });
        }
      }
    }

    // Başlangıç meydanı arkası ve yan çevre dekoratif ev desteği (boş çayır olmasın, yolu ve eserleri asla kapatmasın!)
    const ringHouseAnchors = [
      { x: -28, z: 22, rotY: Math.PI * 0.78 },
      { x: 28, z: 22, rotY: -Math.PI * 0.78 },
      { x: -34, z: 6, rotY: Math.PI / 2 },
      { x: 34, z: 6, rotY: -Math.PI / 2 },
      { x: -18, z: 32, rotY: Math.PI },
      { x: 18, z: 32, rotY: Math.PI },
      { x: -46, z: 26, rotY: Math.PI * 0.7 },
      { x: 46, z: 26, rotY: -Math.PI * 0.7 }
    ];
    for (const a of ringHouseAnchors) {
      if (houses.length >= maxHouses) break;
      const rect = { minX: a.x - 5.2, maxX: a.x + 5.2, minZ: a.z - 4.6, maxZ: a.z + 4.6 };
      if (!checkClearForProp(rect, METRICS.HOUSE_SETBACK)) continue;
      const pool = (houses.length % 4 === 2) ? SHOP_POOL : HOUSE_POOL;
      let type = pool[Math.floor(rng() * pool.length)];
      if (type === prevType) type = pool[(pool.indexOf(type) + 1) % pool.length];
      prevType = type;
      houses.push({ type, x: a.x, z: a.z, rotY: a.rotY, seed: 300 + houses.length * 19, rect });
    }

    // ------------------------------------------------------------------
    // Peyzaj: Ağaçlar, Sokak Lambaları, Banklar, Çiçek Alanları
    // (Görüş koridorlarına ve yola ASLA girmezler!)
    // ------------------------------------------------------------------
    const lamps = [];
    const trees = [];
    const benches = [];
    const flowers = [];

    const isClearOfAll = (x, z, pad = 2.5, checkCorridor = true) => {
      for (const g of placedStops) {
        const r = { minX: x - pad, maxX: x + pad, minZ: z - pad, maxZ: z + pad };
        if (rectsOverlap(r, g.footRect, 3.0)) return false;
        if (checkCorridor && rectsOverlap(r, g.corridor, 1.0)) return false;
      }
      for (const h of houses) {
        const r = { minX: x - pad, maxX: x + pad, minZ: z - pad, maxZ: z + pad };
        if (rectsOverlap(r, h.rect, 2.0)) return false;
      }
      if (checkCorridor && corridorRects.some((c) => x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad)) {
        return false;
      }
      return true;
    };

    roads.forEach((r) => {
      const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
      if (len < 16) return;
      const ux = (r.x2 - r.x1) / len;
      const uz = (r.z2 - r.z1) / len;
      const nx = -uz;
      const nz = ux;
      const lampStep = r.kind === "main" ? 22 : 26;
      const edgeOff = r.width / 2 + 1.1;
      for (let t = 12; t <= len - 12; t += lampStep) {
        for (const side of [-1, 1]) {
          const lx = r.x1 + ux * t + nx * side * edgeOff;
          const lz = r.z1 + uz * t + nz * side * edgeOff;
          // Başka yolla kesişiyorsa koyma
          const nearOtherRoad = roads.some((o) => o !== r && distPointToSeg(lx, lz, o.x1, o.z1, o.x2, o.z2) < o.width / 2 + 1.0);
          if (nearOtherRoad) continue;
          if (!isClearOfAll(lx, lz, 1.4, true)) continue;
          lamps.push({ x: lx, z: lz });
        }
        if (r.kind === "main" && t % 44 < lampStep) {
          const side = ((Math.round(t) % 2) === 0) ? 1 : -1;
          const bx = r.x1 + ux * t + nx * side * (r.width / 2 + 1.35);
          const bz = r.z1 + uz * t + nz * side * (r.width / 2 + 1.35);
          const nearOther = roads.some((o) => o !== r && distPointToSeg(bx, bz, o.x1, o.z1, o.x2, o.z2) < o.width / 2 + 2.0);
          if (!nearOther && isClearOfAll(bx, bz, 1.6, true)) {
            benches.push({ x: bx, z: bz, rotY: Math.atan2(-nx * side, -nz * side) });
          }
        }
      }
      // Yol kenarı ağaçlar ve çiçekler (kaldırımın dışında, +4.2 m tamponda!)
      const treeStep = r.kind === "main" ? 24 : 30;
      const treeOff = r.width / 2 + METRICS.SIDEWALK_WIDTH + 3.4;
      for (let t = 14; t <= len - 14; t += treeStep) {
        for (const side of [-1, 1]) {
          if (trees.length >= (count > 20 ? 110 : 75)) break;
          const tx = r.x1 + ux * t + nx * side * treeOff;
          const tz = r.z1 + uz * t + nz * side * treeOff;
          const nearRoad = roads.some((o) => distPointToSeg(tx, tz, o.x1, o.z1, o.x2, o.z2) < o.width / 2 + 2.5);
          if (nearRoad) continue;
          if (!isClearOfAll(tx, tz, 3.0, true)) continue;
          trees.push({
            kind: ["plane", "poplar", "mulberry", "pine", "willow"][Math.floor(rng() * 5)],
            x: tx,
            z: tz,
            scale: 0.9 + rng() * 0.45,
            seed: Math.floor(rng() * 9999)
          });
          if (flowers.length < 60 && rng() > 0.35) {
            const fx = r.x1 + ux * (t + 5) + nx * side * (r.width / 2 + METRICS.SIDEWALK_WIDTH + 1.4);
            const fz = r.z1 + uz * (t + 5) + nz * side * (r.width / 2 + METRICS.SIDEWALK_WIDTH + 1.4);
            if (!roads.some((o) => distPointToSeg(fx, fz, o.x1, o.z1, o.x2, o.z2) < o.width / 2 + 1.2) && isClearOfAll(fx, fz, 1.2, true)) {
              flowers.push({ x: fx, z: fz, seed: Math.floor(rng() * 999) });
            }
          }
        }
      }
    });

    // Başlangıç meydanı peyzaj köşeleri (görüş koridorunun dışında!)
    const startBenches = [
      { x: -10.5, z: 5.5, rotY: Math.PI / 2 },
      { x: 10.5, z: 5.5, rotY: -Math.PI / 2 },
      { x: -10.5, z: -2.0, rotY: Math.PI / 2 }
    ];
    benches.push(...startBenches);
    [[-11, 10], [11, 10], [-12.5, -7], [12.5, -7]].forEach(([fx, fz], i) => {
      flowers.push({ x: fx, z: fz, seed: 700 + i });
    });
    [[-16, 13], [16, 13], [-16.5, -4], [16.5, -4]].forEach(([tx, tz], i) => {
      trees.push({ kind: i % 2 === 0 ? "plane" : "mulberry", x: tx, z: tz, scale: 1.05, seed: 500 + i });
    });

    // Her eserin kendi meydan banklarını ekle
    placedStops.forEach((g) => benches.push(...g.benches));

    // A* Navigasyon Izgarası oluştur
    const layout = {
      topology,
      metrics: METRICS,
      bounds,
      spawn: { x: 0, z: 2.0, rotY: Math.PI, camYaw: 0 },
      startPlaza,
      fountainPos: { x: -8.2, z: -4.2 },
      roads,
      plazas,
      stops: placedStops,
      houses,
      lamps,
      trees,
      benches,
      flowers,
      signposts,
      themeZones,
      corridors: corridorRects
    };
    layout.navGrid = buildNavGrid(layout);

    // A* ile gerçek yürünebilir gezi rotası yol çizgilerini hesapla
    layout.routePolylines = [];
    let prevPt = { x: layout.spawn.x, z: layout.spawn.z };
    placedStops.forEach((g) => {
      const path = findPath(layout, prevPt.x, prevPt.z, g.entryPoint.x, g.entryPoint.z);
      layout.routePolylines.push({
        stopId: g.stop.id,
        order: g.stop.order,
        points: path
      });
      prevPt = g.entryPoint;
    });

    return layout;
  }

  // --------------------------------------------------------------------------
  // 2D A* Yürünebilirlik Izgarası & Yol Bulma (NavGrid)
  // --------------------------------------------------------------------------
  function buildNavGrid(layout) {
    const cell = METRICS.GRID_CELL;
    const minX = Math.floor(layout.bounds.minX / cell) * cell;
    const maxX = Math.ceil(layout.bounds.maxX / cell) * cell;
    const minZ = Math.floor(layout.bounds.minZ / cell) * cell;
    const maxZ = Math.ceil(layout.bounds.maxZ / cell) * cell;
    const cols = Math.max(4, Math.ceil((maxX - minX) / cell) + 1);
    const rows = Math.max(4, Math.ceil((maxZ - minZ) / cell) + 1);
    // cost: 0 = engel, 1 = yol/meydan, 3 = kaldırım, 9 = park çimeni
    const costs = new Float32Array(cols * rows);
    costs.fill(9);

    const markRoad = (r) => {
      const c0 = Math.max(0, Math.floor((Math.min(r.x1, r.x2) - r.width) / cell - minX / cell));
      const c1 = Math.min(cols - 1, Math.ceil((Math.max(r.x1, r.x2) + r.width) / cell - minX / cell));
      const r0 = Math.max(0, Math.floor((Math.min(r.z1, r.z2) - r.width) / cell - minZ / cell));
      const r1 = Math.min(rows - 1, Math.ceil((Math.max(r.z1, r.z2) + r.width) / cell - minZ / cell));
      for (let rr = r0; rr <= r1; rr++) {
        const wz = minZ + rr * cell;
        for (let cc = c0; cc <= c1; cc++) {
          const wx = minX + cc * cell;
          const d = distPointToSeg(wx, wz, r.x1, r.z1, r.x2, r.z2);
          if (d <= r.width / 2 + 1.0) costs[rr * cols + cc] = 1;
          else if (d <= r.width / 2 + METRICS.SIDEWALK_WIDTH + 1.2 && costs[rr * cols + cc] > 3) costs[rr * cols + cc] = 3;
        }
      }
    };

    const markRect = (rect, val, pad = 0) => {
      const c0 = Math.max(0, Math.floor((rect.minX - pad - minX) / cell));
      const c1 = Math.min(cols - 1, Math.ceil((rect.maxX + pad - minX) / cell));
      const r0 = Math.max(0, Math.floor((rect.minZ - pad - minZ) / cell));
      const r1 = Math.min(rows - 1, Math.ceil((rect.maxZ + pad - minZ) / cell));
      for (let rr = r0; rr <= r1; rr++) {
        for (let cc = c0; cc <= c1; cc++) {
          const idx = rr * cols + cc;
          if (val === 0) costs[idx] = 0;
          else if (costs[idx] !== 0 && val < costs[idx]) costs[idx] = val;
        }
      }
    };

    layout.roads.forEach(markRoad);
    layout.plazas.forEach((p) => markRect(p.rect, 1.2, 0.5));
    // Engeller: dekoratif evler ve eserlerin katı gövdeleri (etrafındaki 6m yürüyüş halkası açık kalır!)
    layout.houses.forEach((h) => markRect(h.rect, 0, 1.0));
    layout.stops.forEach((g) => markRect(g.footRect, 0, 0.5));

    return { cell, minX, minZ, maxX, maxZ, cols, rows, costs };
  }

  function findNearestWalkable(grid, col, row) {
    col = Math.max(0, Math.min(grid.cols - 1, col));
    row = Math.max(0, Math.min(grid.rows - 1, row));
    if (grid.costs[row * grid.cols + col] > 0) return [col, row];
    for (let rad = 1; rad <= 8; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = col + dc;
          const nr = row + dr;
          if (nc >= 0 && nc < grid.cols && nr >= 0 && nr < grid.rows && grid.costs[nr * grid.cols + nc] > 0) {
            return [nc, nr];
          }
        }
      }
    }
    return [col, row];
  }

  function findPath(layout, sx, sz, tx, tz) {
    const grid = layout.navGrid;
    if (!grid) return [{ x: sx, z: sz }, { x: tx, z: tz }];
    const sc0 = Math.round((sx - grid.minX) / grid.cell);
    const sr0 = Math.round((sz - grid.minZ) / grid.cell);
    const tc0 = Math.round((tx - grid.minX) / grid.cell);
    const tr0 = Math.round((tz - grid.minZ) / grid.cell);
    const [sc, sr] = findNearestWalkable(grid, sc0, sr0);
    const [tc, tr] = findNearestWalkable(grid, tc0, tr0);

    const N = grid.cols * grid.rows;
    const gScore = new Float32Array(N);
    gScore.fill(Infinity);
    const fScore = new Float32Array(N);
    fScore.fill(Infinity);
    const cameFrom = new Int32Array(N);
    cameFrom.fill(-1);
    const closed = new Uint8Array(N);
    const inOpen = new Uint8Array(N);

    const startIdx = sr * grid.cols + sc;
    const goalIdx = tr * grid.cols + tc;
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(tc - sc, tr - sr);

    const open = [startIdx];
    inOpen[startIdx] = 1;
    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]
    ];

    let iterations = 0;
    const maxIter = Math.min(20000, N * 2);
    while (open.length > 0 && iterations++ < maxIter) {
      let bestPos = 0;
      let current = open[0];
      let bestF = fScore[current];
      for (let i = 1; i < open.length; i++) {
        const idx = open[i];
        if (fScore[idx] < bestF) {
          bestF = fScore[idx];
          current = idx;
          bestPos = i;
        }
      }
      if (current === goalIdx) {
        const raw = [];
        let cur = current;
        while (cur !== -1) {
          const r = Math.floor(cur / grid.cols);
          const c = cur % grid.cols;
          raw.push({ x: grid.minX + c * grid.cell, z: grid.minZ + r * grid.cell });
          cur = cameFrom[cur];
        }
        raw.reverse();
        if (raw.length > 0) {
          raw[0] = { x: sx, z: sz };
          raw[raw.length - 1] = { x: tx, z: tz };
        }
        // Düz çizgi sadeleştirme (aynı doğrultudaki ara noktaları at)
        const simp = [raw[0]];
        for (let i = 1; i < raw.length - 1; i++) {
          const a = simp[simp.length - 1];
          const b = raw[i];
          const c = raw[i + 1];
          const dx1 = b.x - a.x, dz1 = b.z - a.z;
          const dx2 = c.x - b.x, dz2 = c.z - b.z;
          const cross = Math.abs(dx1 * dz2 - dz1 * dx2);
          if (cross > 0.5) simp.push(b);
        }
        if (raw.length > 1) simp.push(raw[raw.length - 1]);
        else if (simp.length === 1) simp.push({ x: tx, z: tz });
        return simp;
      }

      open[bestPos] = open[open.length - 1];
      open.pop();
      inOpen[current] = 0;
      closed[current] = 1;

      const cr = Math.floor(current / grid.cols);
      const cc = current % grid.cols;
      for (const [dc, dr, stepLen] of dirs) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= grid.cols || nr < 0 || nr >= grid.rows) continue;
        const nIdx = nr * grid.cols + nc;
        if (closed[nIdx]) continue;
        const cVal = grid.costs[nIdx];
        if (cVal <= 0) continue;
        // Çapraz geçişte köşe engeli kesmesin
        if (dc !== 0 && dr !== 0) {
          if (grid.costs[cr * grid.cols + nc] <= 0 || grid.costs[nr * grid.cols + cc] <= 0) continue;
        }
        const tentativeG = gScore[current] + stepLen * cVal;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(tc - nc, tr - nr);
          if (!inOpen[nIdx]) {
            open.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    return [{ x: sx, z: sz }, { x: tx, z: tz }];
  }

  function polylineLength(pts) {
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    }
    return total;
  }

  // Otomatik Doğrulama (Test suite & runtime QA için)
  function validateLayout(layout) {
    const issues = [];
    let stopOverlaps = 0;
    let minGapFound = Infinity;
    for (let i = 0; i < layout.stops.length; i++) {
      for (let j = i + 1; j < layout.stops.length; j++) {
        const a = layout.stops[i].footRect;
        const b = layout.stops[j].footRect;
        const gx = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
        const gz = Math.max(0, Math.max(a.minZ - b.maxZ, b.minZ - a.maxZ));
        const gap = Math.hypot(gx, gz);
        if (gap < minGapFound) minGapFound = gap;
        if (rectsOverlap(a, b, 0)) {
          stopOverlaps++;
          issues.push(`Eser çakışması: ${layout.stops[i].stop.id} <-> ${layout.stops[j].stop.id}`);
        } else if (gap < METRICS.MIN_STOP_GAP - 0.5) {
          issues.push(`Yetersiz boşluk (${gap.toFixed(1)}m): ${layout.stops[i].stop.id} <-> ${layout.stops[j].stop.id}`);
        }
      }
    }
    let houseRoadViolations = 0;
    let houseStopViolations = 0;
    for (const h of layout.houses) {
      if (layout.stops.some((g) => rectsOverlap(h.rect, g.footRect, 4))) houseStopViolations++;
      const cx = (h.rect.minX + h.rect.maxX) / 2;
      const cz = (h.rect.minZ + h.rect.maxZ) / 2;
      if (layout.roads.some((r) => distPointToSeg(cx, cz, r.x1, r.z1, r.x2, r.z2) < r.width / 2 + METRICS.SIDEWALK_WIDTH)) {
        houseRoadViolations++;
      }
    }
    let unreachableStops = 0;
    for (const g of layout.stops) {
      const p = findPath(layout, layout.spawn.x, layout.spawn.z, g.entryPoint.x, g.entryPoint.z);
      if (!p || p.length < 2) {
        unreachableStops++;
        issues.push(`Erişilemeyen durak: ${g.stop.id}`);
      }
    }
    const minMainWidth = Math.min(...layout.roads.filter((r) => r.kind === "main").map((r) => r.width), METRICS.MAIN_ROAD_WIDTH);
    return {
      count: layout.stops.length,
      topology: layout.topology.id,
      stopOverlaps,
      minGapFound: layout.stops.length < 2 ? null : Number(minGapFound.toFixed(1)),
      houseRoadViolations,
      houseStopViolations,
      unreachableStops,
      minMainWidth,
      houseCount: layout.houses.length,
      roadCount: layout.roads.length,
      bounds: { w: Math.round(layout.bounds.w), d: Math.round(layout.bounds.d) },
      issues
    };
  }

  // Three.js Sahne İnşası: Yollar, Kaldırımlar, Başlangıç & Eser Meydanları, Evler, Peyzaj, Tabelalar
  function buildParkScene(engine, layout) {
    const THREE = global.THREE;
    if (!THREE || !engine || !layout) return;
    const env = engine.envGroup;
    const colliders = engine.colliders;
    const T = global.MirasEnvTex;
    const B = global.MirasBuildings3D;
    const L = global.MirasLivingWorld;
    const q = engine._resolvedQuality || "high";

    if (T?.resetWaterUniforms) T.resetWaterUniforms();
    if (L?.reset) L.reset();
    if (global.MirasNature3D?.resetSway) global.MirasNature3D.resetSway();
    engine._bannerWaves = [];

    // 1. Genişletilmiş çimen/bozkır zemin + uzak Sivas dağ halkası
    const span = Math.max(layout.bounds.w, layout.bounds.d) + 220;
    const groundGeo = new THREE.PlaneGeometry(span, span, 1, 1);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x6f8d55,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.16
    });
    const ground = new THREE.Mesh(groundGeo, grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(layout.bounds.cx, -0.02, layout.bounds.cz);
    ground.receiveShadow = true;
    env.add(ground);

    // Hafif renk çeşitliliği için arazi çim adacıkları (InstancedMesh yerine hafif düşük poligonlu)
    if (T?.createMountainRing) {
      const mRing = T.createMountainRing("merkez");
      const mScale = Math.max(1.0, Math.max(layout.bounds.w, layout.bounds.d) / 140);
      mRing.scale.set(mScale, Math.min(1.6, mScale * 0.85), mScale);
      mRing.position.set(layout.bounds.cx, -1.5, layout.bounds.cz);
      env.add(mRing);
    }

    // Ortak dokulu taş/kaldırım/yol materyalleri
    const cobblePBR = global.MirasPBR?.getCobblePath ? global.MirasPBR.getCobblePath(3, 12) : null;
    const plazaPBR = global.MirasPBR?.getStonePlaza ? global.MirasPBR.getStonePlaza(6, 6) : null;
    const roadMat = new THREE.MeshStandardMaterial({
      map: cobblePBR?.map || null,
      bumpMap: cobblePBR?.bumpMap || null,
      bumpScale: 0.09,
      color: 0xcabaa0,
      roughness: 0.9,
      envMapIntensity: 0.2
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: plazaPBR?.map || null,
      bumpMap: plazaPBR?.bumpMap || null,
      bumpScale: 0.05,
      color: 0xd9cdb8,
      roughness: 0.86,
      envMapIntensity: 0.2
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x9b8f7d, roughness: 0.92 });
    const plazaMat = new THREE.MeshStandardMaterial({
      map: plazaPBR?.map || null,
      bumpMap: plazaPBR?.bumpMap || null,
      bumpScale: 0.06,
      color: 0xd6c7ae,
      roughness: 0.87,
      envMapIntensity: 0.2
    });

    // 2. Doğal taş yürüyüş yolları (12 m ana / 7 m yan) + 2 m kaldırımlar
    layout.roads.forEach((r) => {
      const mx = (r.x1 + r.x2) / 2;
      const mz = (r.z1 + r.z2) / 2;
      const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1) + r.width * 0.45;
      const ang = Math.atan2(r.x2 - r.x1, r.z2 - r.z1);

      // Alt kaldırım bandı (her iki yanda +2 m)
      const swMesh = new THREE.Mesh(
        new THREE.BoxGeometry(r.width + METRICS.SIDEWALK_WIDTH * 2, 0.14, len + 2.0),
        sidewalkMat
      );
      swMesh.position.set(mx, 0.04, mz);
      swMesh.rotation.y = ang;
      swMesh.receiveShadow = true;
      env.add(swMesh);

      // Üst doğal taş yol yüzeyi (12 m / 7 m)
      const rdMesh = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.08, len), roadMat);
      rdMesh.position.set(mx, 0.1, mz);
      rdMesh.rotation.y = ang;
      rdMesh.receiveShadow = true;
      env.add(rdMesh);

      // İnce kenar bordür taşları
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, len), curbMat);
        curb.position.set(mx + Math.cos(ang) * side * (r.width / 2 + 0.12), 0.11, mz - Math.sin(ang) * side * (r.width / 2 + 0.12));
        curb.rotation.y = ang;
        curb.receiveShadow = true;
        env.add(curb);
      }
    });

    // 3. Başlangıç Meydanı + Eser Ziyaret Meydanları
    layout.plazas.forEach((p) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.12, p.d), plazaMat);
      m.position.set(p.cx, 0.09, p.cz);
      m.rotation.y = p.rotY || 0;
      m.receiveShadow = true;
      env.add(m);
      // Tematik ince renk bordürü (eser veya tema meydanları için)
      if (p.theme && THEMES[p.theme]) {
        const borderMat = new THREE.MeshStandardMaterial({
          color: THEMES[p.theme].accent,
          roughness: 0.65,
          metalness: 0.1
        });
        const trim = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.6, 0.07, p.d + 0.6), borderMat);
        trim.position.set(p.cx, 0.05, p.cz);
        trim.rotation.y = p.rotY || 0;
        trim.receiveShadow = true;
        env.add(trim);
      }
    });

    // Başlangıç Meydanı Öğeleri: Çeşme, Giriş Tabelası, Gezi Haritası Panosu
    if (B?.createFountain) {
      const f = B.createFountain(layout.fountainPos.x, 0.14, layout.fountainPos.z);
      env.add(f);
      if (L?.registerFountain) L.registerFountain(f);
      colliders.push(new THREE.Box3(
        new THREE.Vector3(layout.fountainPos.x - 1.9, -1, layout.fountainPos.z - 1.9),
        new THREE.Vector3(layout.fountainPos.x + 1.9, 4, layout.fountainPos.z + 1.9)
      ));
    }
    // Giriş tabelası (sol yanda — 1. eserin görüş koridorunu kapatmadan!)
    env.add(_createParkSignpost(THREE, -10.5, 9.5, 0.55, [
      "MİRASIN İZİNDE",
      "Sivas'ın Genç Kâşifleri",
      `${layout.stops.length} Eserlik Park`
    ], 0x991b1b));

    // 4. Yol Ayrımı Yön Tabelaları
    layout.signposts.forEach((sp) => {
      env.add(_createParkSignpost(THREE, sp.x, sp.z, sp.rotY || 0, sp.lines, 0x78350f));
    });

    // 5. Dekoratif Evler (%50 azaltılmış, yoldan >= 8 m uzakta)
    if (B?.createBuilding) {
      layout.houses.forEach((h) => {
        const b = B.createBuilding(h.type, h.seed, {});
        b.position.set(h.x, -0.08, h.z);
        b.rotation.y = h.rotY || 0;
        env.add(b);
        if (b.userData?.colSize && b.userData.colSize.w > 0) {
          const isRot = Math.abs(Math.sin(h.rotY || 0)) > 0.5;
          const hx = (isRot ? b.userData.colSize.d : b.userData.colSize.w) * 0.48;
          const hz = (isRot ? b.userData.colSize.w : b.userData.colSize.d) * 0.48;
          colliders.push(new THREE.Box3(
            new THREE.Vector3(h.x - hx, -1, h.z - hz),
            new THREE.Vector3(h.x + hx, 9, h.z + hz)
          ));
        }
      });
    }

    // 6. Banklar, Sokak Lambaları, Çiçek Tarhları (Instanced/optimize)
    const lampLimit = q === "verylow" ? 18 : (q === "low" ? 32 : layout.lamps.length);
    if (B?.createLantern) {
      layout.lamps.slice(0, lampLimit).forEach((l) => env.add(B.createLantern(l.x, 0.14, l.z)));
    }
    if (B?.createBench) {
      layout.benches.slice(0, q === "verylow" ? 16 : 60).forEach((b) => env.add(B.createBench(b.x, 0.14, b.z, b.rotY || 0)));
    }
    const treeLimit = q === "verylow" ? 26 : (q === "low" ? 44 : layout.trees.length);
    if (L?.createRegionalTree) {
      layout.trees.slice(0, treeLimit).forEach((t) => {
        const obj = L.createRegionalTree(t.kind, t.scale, t.seed);
        obj.position.set(t.x, -0.05, t.z);
        obj.rotation.y = (t.seed * 1.7) % (Math.PI * 2);
        env.add(obj);
      });
    }
    // Çiçek alanları (sade, renkli, performans dostu)
    const flowerColors = [0xe11d48, 0xf59e0b, 0x8b5cf6, 0xec4899, 0xef4444];
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.9 });
    const bedGeo = new THREE.BoxGeometry(2.6, 0.18, 1.4);
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 });
    const bloomGeo = new THREE.DodecahedronGeometry(0.24, 0);
    layout.flowers.slice(0, q === "verylow" ? 14 : 45).forEach((fl, i) => {
      const grp = new THREE.Group();
      const bed = new THREE.Mesh(bedGeo, bedMat);
      bed.position.y = 0.09;
      grp.add(bed);
      const bMat = new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.8 });
      for (let k = 0; k < 5; k++) {
        const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 6), stemMat);
        leaf.position.set(-0.9 + k * 0.45, 0.22, (k % 2 === 0 ? -0.22 : 0.22));
        const bloom = new THREE.Mesh(bloomGeo, bMat);
        bloom.position.set(leaf.position.x, 0.38, leaf.position.z);
        grp.add(leaf, bloom);
      }
      grp.position.set(fl.x, 0.1, fl.z);
      env.add(grp);
    });

    // Kuşlar
    if (L?.addSoaringBirds) {
      L.addSoaringBirds(env, q === "verylow" ? 2 : 7, 24, Math.max(36, layout.bounds.w * 0.35));
    }

    // 7. A* Rota Çizgisi + Zarif Altın Yön Okları
    drawParkRouteArrows(engine, layout);
  }

  function _createParkSignpost(THREE, x, z, rotY, lines, boardHex = 0x78350f) {
    const grp = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.7, 8), postMat);
    postL.position.set(-1.1, 1.35, 0);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.7, 8), postMat);
    postR.position.set(1.1, 1.35, 0);
    postL.castShadow = true; postR.castShadow = true;
    grp.add(postL, postR);

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#" + boardHex.toString(16).padStart(6, "0");
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = "#fffbeb";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const safeLines = (lines || []).slice(0, 4);
    safeLines.forEach((ln, i) => {
      ctx.font = i === 0 ? "bold 36px sans-serif" : "bold 24px sans-serif";
      ctx.fillStyle = i === 0 ? "#fde68a" : "#ffffff";
      const y = safeLines.length === 1 ? 128 : 54 + i * (152 / Math.max(1, safeLines.length - 1));
      ctx.fillText(String(ln).slice(0, 28), 256, y);
    });
    const tex = new THREE.CanvasTexture(canvas);
    if ("colorSpace" in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const boardMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.35, 0.14), boardMat);
    board.position.set(0, 2.25, 0);
    board.castShadow = true;
    grp.add(board);

    grp.position.set(x, 0.12, z);
    grp.rotation.y = rotY;
    return grp;
  }

  function drawParkRouteArrows(engine, layout) {
    const THREE = global.THREE;
    if (!THREE || !engine || !layout) return;
    engine.clearGroup(engine.routeGroup);

    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    const lineMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x92400e,
      emissiveIntensity: 0.35,
      metalness: 0.55,
      roughness: 0.35
    });

    (layout.routePolylines || []).forEach((seg) => {
      const pts = seg.points || [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dist = Math.hypot(b.x - a.x, b.z - a.z);
        if (dist < 0.8) continue;
        const ang = Math.atan2(b.x - a.x, b.z - a.z);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, dist), lineMat);
        strip.position.set((a.x + b.x) / 2, 0.18, (a.z + b.z) / 2);
        strip.rotation.y = ang;
        engine.routeGroup.add(strip);

        // Her 9 metrede bir zarif altın yön oku (chevron)
        const count = Math.max(1, Math.floor(dist / 9));
        for (let k = 1; k <= count; k++) {
          const t = k / (count + 1);
          const x = a.x + (b.x - a.x) * t;
          const z = a.z + (b.z - a.z) * t;
          const grp = new THREE.Group();
          const l = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.18), arrowMat);
          l.position.set(-0.26, 0, -0.14);
          l.rotation.y = -Math.PI / 5;
          const r = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.18), arrowMat);
          r.position.set(0.26, 0, -0.14);
          r.rotation.y = Math.PI / 5;
          grp.add(l, r);
          grp.position.set(x, 0.21, z);
          grp.rotation.y = ang;
          engine.routeGroup.add(grp);
        }
      }
    });
  }

  // Durak numarası 3B yüzen rozet (eserin üstünde net okunur)
  function createStopBadgeSprite(THREE, num, name, done = false) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = done ? "rgba(5,150,105,0.92)" : "rgba(15,23,42,0.88)";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(8, 8, 240, 80, 40) : ctx.rect(8, 8, 240, 80);
    ctx.fill();
    ctx.strokeStyle = done ? "#6ee7b7" : "#fbbf24";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = done ? "#ecfdf5" : "#fbbf24";
    ctx.font = "bold 34px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(done ? "✓" : String(num), 30, 48);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(String(name || "").slice(0, 14), 74, 48);
    const tex = new THREE.CanvasTexture(canvas);
    if ("colorSpace" in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(5.4, 2.0, 1);
    return sp;
  }

  global.MirasParkLayout = {
    METRICS,
    THEMES,
    THEME_ORDER,
    classifyTheme,
    getMonumentProfile,
    selectTopology,
    planPark,
    buildNavGrid,
    findPath,
    polylineLength,
    validateLayout,
    buildParkScene,
    drawParkRouteArrows,
    createStopBadgeSprite
  };
})(typeof window !== "undefined" ? window : globalThis);
