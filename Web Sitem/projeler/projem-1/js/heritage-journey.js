// ============================================================================
// KÜLTÜREL MİRAS YOLCULUĞUM — Tanıyorum • Değer Veriyorum • Koruyorum
// 5. Sınıf Öğrencileri İçin Otomatik Gezi Planlama ve Etkinlik Sistemi
// Not: Ölçek, anket, ön test, son test veya duyarlılık puanı KESİNLİKLE içermez.
// ============================================================================

window.HeritageJourney = {
  STATE_KEY: "sivas_hj_state_v1",
  VISITED_KEY: "sivas_hj_visited_v1",
  JOURNALS_KEY: "sivas_hj_journals_v1",
  RECENT_ACTS_KEY: "sivas_hj_recent_acts_v1",

  previewMap: null,
  miniMap: null,
  pickedMatchId: null,
  drawColor: "#B51232",
  drawDataUrl: "",
  initialized: false,

  // Süre planı (başlangıç planı: 20dk→2/3, 30dk→3/4, 40dk→4/6, 60dk→6/9, 80dk→8/12)
  DURATION_PLANS: {
    20: { stops: 2, activities: 3 },
    30: { stops: 3, activities: 4 },
    40: { stops: 4, activities: 6 },
    60: { stops: 6, activities: 9 },
    80: { stops: 8, activities: 12 }
  },

  // Gerçek gezi için hazır başlangıç noktaları (konum izni verilmezse)
  START_POINTS: [
    { id: "merkez-meydan", label: "Sivas Kent Meydanı (Merkez)", district: "Merkez", lat: 39.7484, lng: 37.0144 },
    { id: "divrigi-merkez", label: "Divriği İlçe Merkezi", district: "Divriği", lat: 39.3712, lng: 38.1225 },
    { id: "kangal-merkez", label: "Kangal İlçe Merkezi", district: "Kangal", lat: 39.2335, lng: 37.3867 },
    { id: "gurun-merkez", label: "Gürün İlçe Merkezi", district: "Gürün", lat: 38.7186, lng: 37.2741 },
    { id: "yildizeli-merkez", label: "Yıldızeli İlçe Merkezi", district: "Yıldızeli", lat: 39.8692, lng: 36.5978 },
    { id: "altinyayla-merkez", label: "Altınyayla İlçe Merkezi", district: "Altınyayla", lat: 39.2768, lng: 36.7512 },
    { id: "ulas-merkez", label: "Ulaş İlçe Merkezi", district: "Ulaş", lat: 39.4618, lng: 37.0432 }
  ],

  // 16 pedagojik etkinlik havuzu (3 boyut: Tanıyorum 5, Değer Veriyorum 6, Koruyorum 5)
  ACTIVITY_POOL: [
    // TANIYORUM
    { id: "t-merak", dim: "taniyorum", dimLabel: "Tanıyorum", title: "Merak ediyorum.", kind: "curiosity", estMin: 3, guide: "eren" },
    { id: "t-kesfet", dim: "taniyorum", dimLabel: "Tanıyorum", title: "Eseri keşfediyorum.", kind: "flipcards", estMin: 4, guide: "aybuke" },
    { id: "t-harita", dim: "taniyorum", dimLabel: "Tanıyorum", title: "Haritada buluyorum.", kind: "minimap", estMin: 4, guide: "eren" },
    { id: "t-ayrinti", dim: "taniyorum", dimLabel: "Tanıyorum", title: "Gizli ayrıntıları inceliyorum.", kind: "hotspot", estMin: 4, guide: "aybuke" },
    { id: "t-motif", dim: "taniyorum", dimLabel: "Tanıyorum", title: "Kültürel motifleri keşfediyorum.", kind: "match_motif", estMin: 5, guide: "eren" },
    // DEĞER VERİYORUM
    { id: "d-yaolmasaydi", dim: "deger", dimLabel: "Değer Veriyorum", title: "Ya olmasaydı?", kind: "whatif", estMin: 4, guide: "aybuke" },
    { id: "d-gecmis", dim: "deger", dimLabel: "Değer Veriyorum", title: "Geçmişten geleceğe.", kind: "timeline_order", estMin: 5, guide: "eren" },
    { id: "d-degerler", dim: "deger", dimLabel: "Değer Veriyorum", title: "Bizi biz yapan değerler.", kind: "values", estMin: 3, guide: "aybuke" },
    { id: "d-sehrim", dim: "deger", dimLabel: "Değer Veriyorum", title: "Şehrimi tanıtıyorum.", kind: "postcard", estMin: 5, guide: "eren" },
    { id: "d-yasayan", dim: "deger", dimLabel: "Değer Veriyorum", title: "Yaşayan kültür.", kind: "compare_cards", estMin: 4, guide: "aybuke" },
    { id: "d-katki", dim: "deger", dimLabel: "Değer Veriyorum", title: "Kültürel mirasın topluma katkısı.", kind: "contribution", estMin: 3, guide: "eren" },
    // KORUYORUM
    { id: "k-gonullu", dim: "koruyorum", dimLabel: "Koruyorum", title: "Miras gönüllüsüyüm.", kind: "pledge", estMin: 3, guide: "aybuke" },
    { id: "k-tanit", dim: "koruyorum", dimLabel: "Koruyorum", title: "Kültürümü tanıtıyorum.", kind: "poster", estMin: 5, guide: "eren" },
    { id: "k-senolsaydin", dim: "koruyorum", dimLabel: "Koruyorum", title: "Sen olsaydın ne yapardın?", kind: "scenario", estMin: 4, guide: "aybuke" },
    { id: "k-cozum", dim: "koruyorum", dimLabel: "Koruyorum", title: "Sorunlara çözüm üretiyorum.", kind: "match_solution", estMin: 5, guide: "eren" },
    { id: "k-kurallar", dim: "koruyorum", dimLabel: "Koruyorum", title: "Koruma kurallarımı oluşturuyorum.", kind: "draw_rule", estMin: 5, guide: "aybuke" }
  ],

  CATEGORY_FALLBACK: {
    cami: { label: "Cami ve Mescit", color: "#15803D" },
    medrese: { label: "Medrese", color: "#2563EB" },
    konak: { label: "Tarihî Konak", color: "#EA580C" },
    muze: { label: "Müze", color: "#9333EA" },
    kopru: { label: "Köprü", color: "#0891B2" },
    kale: { label: "Kale", color: "#DC2626" },
    turbe: { label: "Türbe", color: "#92400E" },
    kumbet: { label: "Kümbet", color: "#CA8A04" },
    hamam: { label: "Hamam", color: "#DB2777" },
    han: { label: "Han ve Kervansaray", color: "#C2410C" },
    darussifa: { label: "Darüşşifa", color: "#059669" },
    diger: { label: "Diğer Kültürel Miras", color: "#334155" }
  },

  state: {
    screen: "home", // home | category | duration | mode | preview | activity | summary | journal
    flow: "duration", // category | duration | surprise
    selectedCategories: [],
    duration: 40,
    envMode: "virtual", // virtual | real
    startPointId: "merkez-meydan",
    userCoords: null, // { lat, lng, label }
    routeStops: [], // [{ monument, walkKm, walkMin }]
    activities: [], // [{ actId, monId, dim, dimLabel, title, kind, guide, estMin, done, response }]
    currentActIndex: 0,
    journeyStarted: false,
    journeyCompleted: false,
    startedAt: null,
    journalNote: ""
  },

  init() {
    this.root = document.getElementById("heritageJourneyRoot");
    if (!this.root) return;
    if (!this.initialized) {
      this.loadState();
      this.initialized = true;
    }
    this.render();
  },

  getMonuments() {
    return Array.isArray(window.SIVAS_MONUMENTS) ? window.SIVAS_MONUMENTS : [];
  },

  getCategoryKey(mon) {
    if (window.SivasLeafletMap && typeof window.SivasLeafletMap.getPrimaryCategory === "function") {
      return window.SivasLeafletMap.getPrimaryCategory(mon);
    }
    const id = String(mon?.id || "");
    if (id === "guduk-minare" || id === "ahi-emir-ahmed-kumbeti") return "kumbet";
    const tg = String(mon?.typeGroup || "diger").toLowerCase();
    if (tg === "idari") return "diger";
    return this.CATEGORY_FALLBACK[tg] ? tg : "diger";
  },

  getCategoryMeta(catKey) {
    if (window.SivasLeafletMap && typeof window.SivasLeafletMap.getCategoryMeta === "function") {
      return window.SivasLeafletMap.getCategoryMeta(catKey);
    }
    return this.CATEGORY_FALLBACK[catKey] || this.CATEGORY_FALLBACK.diger;
  },

  getCategorySvg(catKey, size = 20) {
    if (window.SivasLeafletMap && typeof window.SivasLeafletMap.getSvgIcon === "function") {
      return window.SivasLeafletMap.getSvgIcon(catKey, size);
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3L3 9h18L12 3zm-7 7v9h14v-9H5z"/></svg>`;
  },

  getMonumentImg(mon) {
    if (!mon) return "assets/images/cifte_minareli_3d.jpg";
    if (mon.id === "cifte-minareli-medrese") return "assets/images/cifte_minareli_3d.jpg";
    if (mon.id === "sivas-ulu-camii") return "assets/images/sivas-ulu-camii.jpg";
    if (mon.id === "sivas-arkeoloji-muzesi") return "assets/images/sivas-arkeoloji-muzesi.jpg";
    const t = mon.thumbnail || "assets/images/cifte_minareli_3d.jpg";
    if (typeof t === "string" && t.startsWith("data:image/svg+xml")) {
      const idx = t.indexOf(",");
      if (idx > -1) {
        try {
          const decoded = decodeURIComponent(t.slice(idx + 1));
          const fixed = decoded.replace(/&(?!(amp|lt|gt|quot|apos|#\d+);)/g, "&amp;");
          return t.slice(0, idx + 1) + encodeURIComponent(fixed);
        } catch (_) {}
      }
    }
    return t;
  },

  getVisitedSet() {
    const set = new Set();
    try {
      const arr = JSON.parse(localStorage.getItem(this.VISITED_KEY) || "[]");
      if (Array.isArray(arr)) arr.forEach((id) => set.add(id));
    } catch (_) {}
    // Pasaport sisteminde daha önce ziyaret edilen eserleri de dahil et (salt okunur)
    try {
      const p = JSON.parse(localStorage.getItem("miras_world_progress_v1") || "{}");
      if (Array.isArray(p.visitedIds)) p.visitedIds.forEach((id) => set.add(id));
      if (Array.isArray(p.stamps)) p.stamps.forEach((id) => set.add(id));
    } catch (_) {}
    return set;
  },

  markVisited(monId) {
    if (!monId) return;
    try {
      const arr = JSON.parse(localStorage.getItem(this.VISITED_KEY) || "[]");
      const set = new Set(Array.isArray(arr) ? arr : []);
      set.add(monId);
      localStorage.setItem(this.VISITED_KEY, JSON.stringify(Array.from(set)));
    } catch (_) {}
  },

  getJournals() {
    try {
      const arr = JSON.parse(localStorage.getItem(this.JOURNALS_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  },

  saveState() {
    try {
      const copy = {
        ...this.state,
        routeStops: (this.state.routeStops || []).map((s) => ({
          id: s.monument?.id || s.id,
          walkKm: s.walkKm || 0,
          walkMin: s.walkMin || 0
        }))
      };
      localStorage.setItem(this.STATE_KEY, JSON.stringify(copy));
    } catch (_) {}
  },

  loadState() {
    try {
      const raw = localStorage.getItem(this.STATE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return;
      const mons = this.getMonuments();
      const byId = new Map(mons.map((m) => [m.id, m]));
      const restoredStops = Array.isArray(saved.routeStops)
        ? saved.routeStops
            .map((s) => {
              const mon = byId.get(s.id);
              return mon ? { monument: mon, walkKm: s.walkKm || 0, walkMin: s.walkMin || 0 } : null;
            })
            .filter(Boolean)
        : [];
      this.state = {
        ...this.state,
        ...saved,
        routeStops: restoredStops
      };
      if (this.state.screen === "activity" && (!this.state.activities.length || !this.state.routeStops.length)) {
        this.state.screen = "home";
      }
      if (this.state.screen === "preview" && !this.state.routeStops.length) {
        this.state.screen = "home";
      }
    } catch (_) {}
  },

  getRecentActs() {
    try {
      const arr = JSON.parse(localStorage.getItem(this.RECENT_ACTS_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  },

  pushRecentActs(actIds) {
    try {
      const merged = [...new Set([...actIds, ...this.getRecentActs()])].slice(0, 10);
      localStorage.setItem(this.RECENT_ACTS_KEY, JSON.stringify(merged));
    } catch (_) {}
  },

  haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },

  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  getCategorySummary() {
    const mons = this.getMonuments();
    const visited = this.getVisitedSet();
    const order = window.SivasLeafletMap?.CATEGORY_ORDER || Object.keys(this.CATEGORY_FALLBACK);
    const map = {};
    order.forEach((k) => {
      map[k] = { key: k, ...this.getCategoryMeta(k), total: 0, visited: 0 };
    });
    mons.forEach((m) => {
      const k = this.getCategoryKey(m);
      if (!map[k]) map[k] = { key: k, ...this.getCategoryMeta(k), total: 0, visited: 0 };
      map[k].total++;
      if (visited.has(m.id)) map[k].visited++;
    });
    return Object.values(map).filter((c) => c.total > 0);
  },

  getNearestStartPoint(lat, lng) {
    let best = this.START_POINTS[0];
    let bestD = Infinity;
    this.START_POINTS.forEach((sp) => {
      const d = this.haversineKm(lat, lng, sp.lat, sp.lng);
      if (d < bestD) {
        bestD = d;
        best = sp;
      }
    });
    return best;
  },

  recommendedDurationForCount(count) {
    if (count <= 2) return 20;
    if (count <= 3) return 30;
    if (count <= 4) return 40;
    if (count <= 6) return 60;
    return 80;
  },

  // Otomatik dengeli eser + etkinlik rotası üretici
  generateRoute(excludePrev = false) {
    const mons = this.getMonuments();
    const visited = this.getVisitedSet();
    const prevIds = new Set(excludePrev ? this.state.routeStops.map((s) => s.monument.id) : []);
    const plan = this.DURATION_PLANS[this.state.duration] || this.DURATION_PLANS[40];

    let pool = mons.slice();
    if (this.state.flow === "category" && this.state.selectedCategories.length > 0) {
      const selSet = new Set(this.state.selectedCategories);
      pool = pool.filter((m) => selSet.has(this.getCategoryKey(m)));
    }

    // Gerçek gezide aynı ilçede ve başlangıç noktasına yakın eserler seç (asla uzak ilçeleri karıştırma)
    let origin = this.START_POINTS.find((s) => s.id === this.state.startPointId) || this.START_POINTS[0];
    if (this.state.envMode === "real") {
      if (this.state.userCoords) {
        const nearest = this.getNearestStartPoint(this.state.userCoords.lat, this.state.userCoords.lng);
        origin = { ...this.state.userCoords, district: nearest.district };
      }
      let sameDist = pool.filter((m) => m.district === origin.district);
      if (!sameDist.length) {
        // Seçilen kategoride o ilçede eser yoksa, en yakın eserin bulunduğu tek ilçeye odaklan
        const sortedAll = pool
          .slice()
          .sort((a, b) => this.haversineKm(origin.lat, origin.lng, a.lat, a.lng) - this.haversineKm(origin.lat, origin.lng, b.lat, b.lng));
        if (sortedAll.length) {
          const targetDist = sortedAll[0].district;
          sameDist = pool.filter((m) => m.district === targetDist);
          origin = { lat: sortedAll[0].lat, lng: sortedAll[0].lng, district: targetDist, label: `${targetDist} Merkezi` };
        }
      }
      pool = sameDist;
    }

    // Önce ziyaret edilmemiş ve önceki rotada olmayanlara öncelik ver
    const fresh = this.shuffle(pool.filter((m) => !visited.has(m.id) && !prevIds.has(m.id)));
    const unvisitedPrev = this.shuffle(pool.filter((m) => !visited.has(m.id) && prevIds.has(m.id)));
    const seen = this.shuffle(pool.filter((m) => visited.has(m.id)));
    const orderedCandidates = [...fresh, ...unvisitedPrev, ...seen];

    const maxStops = Math.min(plan.stops, orderedCandidates.length);
    const chosen = [];
    const usedIds = new Set();
    const usedCats = new Set();
    const usedPeriods = new Set();

    // 1. tur: farklı eser türleri ve farklı dönemlerden çeşitlilik sağla
    for (const m of orderedCandidates) {
      if (chosen.length >= maxStops) break;
      const cat = this.getCategoryKey(m);
      const per = m.periodGroup || "diger";
      if (!usedIds.has(m.id) && (!usedCats.has(cat) || this.state.flow === "category") && !usedPeriods.has(per)) {
        chosen.push(m);
        usedIds.add(m.id);
        usedCats.add(cat);
        usedPeriods.add(per);
      }
    }
    // 2. tur: farklı kategori önceliği
    for (const m of orderedCandidates) {
      if (chosen.length >= maxStops) break;
      const cat = this.getCategoryKey(m);
      if (!usedIds.has(m.id) && !usedCats.has(cat)) {
        chosen.push(m);
        usedIds.add(m.id);
        usedCats.add(cat);
      }
    }
    // 3. tur: kalan boşluğu doldur
    for (const m of orderedCandidates) {
      if (chosen.length >= maxStops) break;
      if (!usedIds.has(m.id)) {
        chosen.push(m);
        usedIds.add(m.id);
      }
    }

    // Gerçek gezide nearest-neighbor sıralama + gerçek yürüyüş mesafesi ve süresi (~70 m/dk)
    let routeStops = [];
    if (this.state.envMode === "real" && chosen.length > 0) {
      const rem = chosen.slice();
      let curLat = origin.lat;
      let curLng = origin.lng;
      let totalWalkMin = 0;
      while (rem.length > 0) {
        rem.sort((a, b) => this.haversineKm(curLat, curLng, a.lat, a.lng) - this.haversineKm(curLat, curLng, b.lat, b.lng));
        const next = rem.shift();
        const km = this.haversineKm(curLat, curLng, next.lat, next.lng);
        const min = Math.max(2, Math.round((km * 1000) / 70));
        totalWalkMin += min;
        // İlk durak kesinlikle eklenir; sonrasında toplam süre çok aşılmasın
        if (routeStops.length === 0 || totalWalkMin + routeStops.length * 6 <= this.state.duration + 18) {
          routeStops.push({ monument: next, walkKm: Number(km.toFixed(2)), walkMin: min });
          curLat = next.lat;
          curLng = next.lng;
        } else {
          break;
        }
      }
    } else {
      routeStops = chosen.map((mon) => ({ monument: mon, walkKm: 0, walkMin: 0 }));
    }

    // Etkinlikleri 3 boyuttan (Tanıyorum / Değer Veriyorum / Koruyorum) dengeli ve tekrarsız seç
    const targetActCount = Math.min(plan.activities, Math.max(3, routeStops.length * 2));
    const recent = new Set(this.getRecentActs());
    const byDim = {
      taniyorum: this.shuffle(this.ACTIVITY_POOL.filter((a) => a.dim === "taniyorum")),
      deger: this.shuffle(this.ACTIVITY_POOL.filter((a) => a.dim === "deger")),
      koruyorum: this.shuffle(this.ACTIVITY_POOL.filter((a) => a.dim === "koruyorum"))
    };
    // Yakın zamanda kullanılmamış etkinlikleri öne al
    ["taniyorum", "deger", "koruyorum"].forEach((d) => {
      byDim[d].sort((a, b) => (recent.has(a.id) ? 1 : 0) - (recent.has(b.id) ? 1 : 0));
    });

    const pickedActs = [];
    const dimOrder = ["taniyorum", "deger", "koruyorum"];
    let cursor = 0;
    while (pickedActs.length < targetActCount && (byDim.taniyorum.length || byDim.deger.length || byDim.koruyorum.length)) {
      const dim = dimOrder[cursor % 3];
      cursor++;
      if (byDim[dim].length) pickedActs.push(byDim[dim].shift());
    }

    const activities = pickedActs.map((act, idx) => {
      const stop = routeStops[idx % routeStops.length];
      return {
        actId: act.id,
        monId: stop.monument.id,
        dim: act.dim,
        dimLabel: act.dimLabel,
        title: act.title,
        kind: act.kind,
        guide: act.guide,
        estMin: act.estMin,
        done: false,
        response: null
      };
    });

    this.state.routeStops = routeStops;
    this.state.activities = activities;
    this.state.currentActIndex = 0;
    this.state.journeyCompleted = false;
    this.pushRecentActs(pickedActs.map((a) => a.id));
    this.saveState();
  },

  getTotalMinutes() {
    const actMin = (this.state.activities || []).reduce((acc, a) => acc + (a.estMin || 4), 0);
    const walkMin = this.state.envMode === "real"
      ? (this.state.routeStops || []).reduce((acc, s) => acc + (s.walkMin || 0), 0)
      : 0;
    const visitMin = (this.state.routeStops || []).length * 2;
    return actMin + walkMin + visitMin;
  },

  getTotalWalkKm() {
    return (this.state.routeStops || []).reduce((acc, s) => acc + (s.walkKm || 0), 0).toFixed(2);
  },

  // --------------------------------------------------------------------------
  // Ana Render Yönlendirici
  // --------------------------------------------------------------------------
  render() {
    if (!this.root) return;
    this.destroyMaps();

    let bodyHtml = "";
    switch (this.state.screen) {
      case "category": bodyHtml = this.renderCategoryScreen(); break;
      case "duration": bodyHtml = this.renderDurationScreen(); break;
      case "mode": bodyHtml = this.renderModeScreen(); break;
      case "preview": bodyHtml = this.renderPreviewScreen(); break;
      case "activity": bodyHtml = this.renderActivityScreen(); break;
      case "summary": bodyHtml = this.renderSummaryScreen(); break;
      case "journal": bodyHtml = this.renderJournalScreen(); break;
      default: bodyHtml = this.renderHomeScreen();
    }

    this.root.innerHTML = `<div class="hj-shell">${this.renderHero()}${bodyHtml}</div>`;
    this.bindScreenEvents();
  },

  destroyMaps() {
    if (this.previewMap) {
      try { this.previewMap.remove(); } catch (_) {}
      this.previewMap = null;
    }
    if (this.miniMap) {
      try { this.miniMap.remove(); } catch (_) {}
      this.miniMap = null;
    }
  },

  renderHero() {
    return `
      <div class="hj-hero">
        <div class="hj-guide-badge">
          <img class="hj-guide-avatar" src="assets/eren-portrait.jpg?v=34" alt="Eren" />
          <span>Eren</span>
        </div>
        <div class="hj-hero-center">
          <div class="hj-kicker"><i class="fa-solid fa-compass"></i> Okul Dışı Öğrenme Modülü</div>
          <h2>Kültürel Miras Yolculuğum</h2>
          <div class="hj-slogan">
            <span class="hj-dim-pill taniyorum"><i class="fa-solid fa-eye"></i> Tanıyorum</span>
            <span class="hj-dim-pill deger"><i class="fa-solid fa-heart"></i> Değer Veriyorum</span>
            <span class="hj-dim-pill koruyorum"><i class="fa-solid fa-shield-halved"></i> Koruyorum</span>
          </div>
          <p class="hj-hero-sub">Eser seçme ve plan yapma derdi yok! Sadece nasıl gezmek istediğini seç, rotanı ve etkinliklerini biz hazırlayalım.</p>
        </div>
        <div class="hj-guide-badge">
          <img class="hj-guide-avatar" src="assets/aybuke-portrait.jpg?v=34" alt="Aybüke" />
          <span>Aybüke</span>
        </div>
      </div>
    `;
  },

  renderGuideStrip(who, message) {
    const isEren = who !== "aybuke";
    return `
      <div class="hj-guide-strip">
        <img src="${isEren ? "assets/eren-portrait.jpg?v=34" : "assets/aybuke-portrait.jpg?v=34"}" alt="${isEren ? "Eren" : "Aybüke"}" />
        <div>
          <strong>${isEren ? "Eren" : "Aybüke"} diyor ki:</strong>
          <p>${message}</p>
        </div>
      </div>
    `;
  },

  // 1. ANA EKRAN
  renderHomeScreen() {
    const hasResume = this.state.journeyStarted && !this.state.journeyCompleted && this.state.routeStops.length > 0 && this.state.activities.length > 0;
    const journalsCount = this.getJournals().length;
    const visitedCount = this.getVisitedSet().size;

    return `
      <div class="hj-panel">
        <div class="hj-home-heading">
          <h3>Bugün nasıl keşfetmek istersin?</h3>
        </div>
        ${this.renderGuideStrip("eren", `Merhaba! Sivas'ta keşfedilecek ${this.getMonuments().length} tarihî eser var. Şu ana kadar ${visitedCount} eseri ziyaret ettin. Hadi yeni bir yolculuğa çıkalım!`)}

        <div class="hj-mode-cards">
          <button type="button" class="hj-choice-card card-cat" id="hjGoCategory">
            <span class="hj-card-icon-box"><i class="fa-solid fa-layer-group"></i></span>
            <h4>Eser Türüne Göre Keşfet</h4>
            <p>Cami, medrese, konak, köprü, hamam... Hangi türleri merak ediyorsan seç, rotan anında hazır olsun.</p>
            <span class="hj-card-cta">Türleri Seç <i class="fa-solid fa-arrow-right"></i></span>
          </button>

          <button type="button" class="hj-choice-card card-dur" id="hjGoDuration">
            <span class="hj-card-icon-box"><i class="fa-solid fa-clock"></i></span>
            <h4>Süreye Göre Keşfet</h4>
            <p>20 ile 80 dakika arasında ne kadar vaktin olduğunu seç; sistem karışık ve dengeli bir gezi planlasın.</p>
            <span class="hj-card-cta">Süre Seç <i class="fa-solid fa-arrow-right"></i></span>
          </button>

          <button type="button" class="hj-choice-card card-surp" id="hjGoSurprise">
            <span class="hj-card-icon-box"><i class="fa-solid fa-wand-magic-sparkles"></i></span>
            <h4>Sürpriz Gezi</h4>
            <p>Hiçbir seçim yapma! 40 dakikalık sürpriz bir Sivas tarih rotası ve 6 eğlenceli etkinlik seni bekliyor.</p>
            <span class="hj-card-cta">Hemen Oluştur <i class="fa-solid fa-arrow-right"></i></span>
          </button>
        </div>

        <div class="hj-quick-actions" style="margin-top:20px;">
          <button type="button" class="hj-btn" id="hjOpenJournal">
            <i class="fa-solid fa-book-open"></i> Gezi Defterim ${journalsCount > 0 ? `(${journalsCount})` : ""}
          </button>
          <button type="button" class="hj-btn ${hasResume ? "hj-btn-primary" : ""}" id="hjResumeJourney" ${hasResume ? "" : "disabled"}>
            <i class="fa-solid fa-play"></i> Kaldığım Yerden Devam Et
          </button>
        </div>
      </div>
    `;
  },

  // 2. ESER TÜRÜNE GÖRE KEŞFET
  renderCategoryScreen() {
    const cats = this.getCategorySummary();
    const selSet = new Set(this.state.selectedCategories);
    const matchedCount = cats.filter((c) => selSet.has(c.key)).reduce((a, b) => a + b.total, 0);
    const recDur = matchedCount > 0 ? this.recommendedDurationForCount(Math.min(matchedCount, 6)) : this.state.duration;

    return `
      <div class="hj-panel">
        <div class="hj-panel-head">
          <div>
            <h3><i class="fa-solid fa-layer-group" style="color:#2563EB;"></i> Eser Türüne Göre Keşfet</h3>
            <p>Bir veya birden fazla tür seç. Eserleri, süreyi ve etkinlikleri biz otomatik hazırlayacağız.</p>
          </div>
          <button type="button" class="hj-btn hj-btn-sm" id="hjBackHome"><i class="fa-solid fa-arrow-left"></i> Geri</button>
        </div>
        ${this.renderGuideStrip("aybuke", "İstediğin kadar eser türü işaretleyebilirsin. Daha önce ziyaret etmediğin eserlere öncelik vereceğim!")}

        <div class="hj-cat-grid">
          ${cats.map((c) => `
            <button type="button" class="hj-cat-card ${selSet.has(c.key) ? "is-selected" : ""}" data-cat="${c.key}" aria-pressed="${selSet.has(c.key)}">
              <div class="hj-cat-top">
                <span class="hj-cat-icon" style="background:${c.color};">${this.getCategorySvg(c.key, 20)}</span>
                <span class="hj-cat-check">✓</span>
              </div>
              <div class="hj-cat-name">${c.label}</div>
              <div class="hj-cat-meta">
                <span>${c.total} eser</span>
                <span>Ziyaret: ${c.visited}/${c.total}</span>
              </div>
            </button>
          `).join("")}
        </div>

        <div class="hj-summary-bar">
          <div class="hj-summary-stats">
            <span>Seçilen tür: <strong>${selSet.size}</strong></span>
            <span>Uygun eser: <strong>${matchedCount}</strong></span>
            <span>Önerilen süre: <strong>${recDur} dk</strong></span>
          </div>
          <div class="hj-duration-chips">
            ${[20, 30, 40, 60, 80].map((d) => `
              <button type="button" class="hj-chip-btn ${this.state.duration === d ? "active" : ""}" data-dur="${d}">${d} dk</button>
            `).join("")}
          </div>
        </div>

        <div class="hj-footer-actions">
          <button type="button" class="hj-btn" id="hjBackHome2"><i class="fa-solid fa-arrow-left"></i> Geri Dön</button>
          <button type="button" class="hj-btn hj-btn-primary" id="hjCatContinue" ${selSet.size === 0 ? "disabled" : ""}>
            Devam Et <i class="fa-solid fa-arrow-right"></i>
          </button>
        </div>
      </div>
    `;
  },

  // 3. SÜREYE GÖRE KEŞFET
  renderDurationScreen() {
    const options = [20, 30, 40, 60, 80];
    return `
      <div class="hj-panel">
        <div class="hj-panel-head">
          <div>
            <h3><i class="fa-solid fa-clock" style="color:#EA580C;"></i> Süreye Göre Keşfet</h3>
            <p>Ne kadar vaktin var? Süreyi seç, farklı dönem ve türlerden karışık rotanı hemen oluşturalım.</p>
          </div>
          <button type="button" class="hj-btn hj-btn-sm" id="hjBackHome"><i class="fa-solid fa-arrow-left"></i> Geri</button>
        </div>
        ${this.renderGuideStrip("eren", "Her seçimde farklı eser türlerini ve tarihî dönemleri dengeli biçimde bir araya getiriyorum.")}

        <div class="hj-dur-grid">
          ${options.map((min) => {
            const p = this.DURATION_PLANS[min];
            return `
              <button type="button" class="hj-dur-card ${this.state.duration === min ? "is-selected" : ""}" data-dur="${min}">
                <div class="hj-dur-num">${min}</div>
                <div class="hj-dur-unit">dakika</div>
                <div class="hj-dur-plan">${p.stops} eser • ${p.activities} etkinlik</div>
              </button>
            `;
          }).join("")}
        </div>

        <div class="hj-footer-actions">
          <button type="button" class="hj-btn" id="hjBackHome2"><i class="fa-solid fa-arrow-left"></i> Geri Dön</button>
          <button type="button" class="hj-btn hj-btn-primary" id="hjDurContinue">
            Devam Et <i class="fa-solid fa-arrow-right"></i>
          </button>
        </div>
      </div>
    `;
  },

  // 5. GEZİ ORTAMI (Sanal Gezi / Gerçek Gezi)
  renderModeScreen() {
    const isReal = this.state.envMode === "real";
    return `
      <div class="hj-panel">
        <div class="hj-panel-head">
          <div>
            <h3>Gezi ortamını seç</h3>
            <p>Sivas'ı bilgisayar/tablet başından mı yoksa öğretmen eşliğinde sahada mı keşfedeceksin?</p>
          </div>
          <button type="button" class="hj-btn hj-btn-sm" id="hjModeBack"><i class="fa-solid fa-arrow-left"></i> Geri</button>
        </div>
        ${this.renderGuideStrip("aybuke", isReal
          ? "Gerçek gezide birbirine yakın ve aynı ilçedeki eserleri seçiyorum. Her zaman öğretmenin eşliğinde gez!"
          : "Sanal gezide Sivas'ın farklı ilçelerindeki eserleri tek rotada gezebilirsin!")}

        <div class="hj-env-grid">
          <button type="button" class="hj-env-card virtual ${!isReal ? "is-selected" : ""}" data-env="virtual">
            <span class="hj-env-icon"><i class="fa-solid fa-laptop"></i></span>
            <h4>Sanal Gezi</h4>
            <p>Farklı ilçelerden eserler seçilebilir. Ulaşım süresi hesaplanmaz. Fotoğraflar, harita ve 3B modellerle keşfet!</p>
          </button>
          <button type="button" class="hj-env-card real ${isReal ? "is-selected" : ""}" data-env="real">
            <span class="hj-env-icon"><i class="fa-solid fa-person-walking"></i></span>
            <h4>Gerçek Gezi</h4>
            <p>Birbirine yakın eserler ve gerçek yürüyüş süreleri hesaplanır. Öğretmen refakatinde uygulanacak öneri rotası hazırlanır.</p>
          </button>
        </div>

        ${isReal ? `
          <div class="hj-real-setup">
            <div class="hj-real-warn">
              <i class="fa-solid fa-user-shield"></i>
              <span>Fiziksel gezi rotası öğretmen refakatinde uygulanmak üzere öneri olarak hazırlanır.</span>
            </div>
            <div class="hj-start-row">
              <button type="button" class="hj-btn hj-btn-sm" id="hjUseGps">
                <i class="fa-solid fa-location-crosshairs"></i> Konumumu Al
              </button>
              <select class="hj-select" id="hjStartPointSelect" aria-label="Başlangıç noktası seç">
                ${this.START_POINTS.map((sp) => `
                  <option value="${sp.id}" ${this.state.startPointId === sp.id ? "selected" : ""}>${sp.label}</option>
                `).join("")}
              </select>
              ${this.state.userCoords ? `<span style="font-size:12.5px;font-weight:700;color:#15803D;">✓ Konum alındı (${this.state.userCoords.label})</span>` : ""}
            </div>
          </div>
        ` : ""}

        <div class="hj-footer-actions">
          <button type="button" class="hj-btn" id="hjModeBack2"><i class="fa-solid fa-arrow-left"></i> Geri Dön</button>
          <button type="button" class="hj-btn hj-btn-primary" id="hjBuildRoute">
            Rotamı Hazırla <i class="fa-solid fa-route"></i>
          </button>
        </div>
      </div>
    `;
  },

  // 6. OTOMATİK ROTA ÖN İZLEMESİ
  renderPreviewScreen() {
    const stops = this.state.routeStops || [];
    const totalMin = this.getTotalMinutes();
    const walkKm = this.getTotalWalkKm();
    const isReal = this.state.envMode === "real";
    const dims = new Set((this.state.activities || []).map((a) => a.dim));

    return `
      <div class="hj-panel">
        <div class="hj-panel-head">
          <div>
            <h3>Senin için hazırladığımız gezi rotası</h3>
            <p>${isReal ? "Gerçek Gezi • Öğretmen refakatinde yürüyüş önerisi" : "Sanal Gezi • Fotoğraf, harita ve 3B keşif destekli"}</p>
          </div>
          <div class="hj-duration-chips">
            ${[20, 30, 40, 60, 80].map((d) => `
              <button type="button" class="hj-chip-btn ${this.state.duration === d ? "active" : ""}" data-preview-dur="${d}">${d} dk</button>
            `).join("")}
          </div>
        </div>

        <div class="hj-route-stats">
          <div class="hj-stat-tile"><strong>${stops.length}</strong><span>Tarihî Eser</span></div>
          <div class="hj-stat-tile"><strong>${this.state.activities.length}</strong><span>Etkinlik (${dims.size}/3 Boyut)</span></div>
          <div class="hj-stat-tile"><strong>~${totalMin} dk</strong><span>${isReal ? `Yürüyüş: ${walkKm} km` : "Tahmini Süre"}</span></div>
        </div>

        <div class="hj-preview-layout">
          <div id="hjPreviewMap" class="hj-map-box" aria-label="Sivas gezi rotası haritası"></div>
          <div class="hj-stop-list">
            ${stops.map((s, idx) => {
              const m = s.monument;
              const cat = this.getCategoryKey(m);
              const meta = this.getCategoryMeta(cat);
              return `
                <div class="hj-stop-item">
                  <span class="hj-stop-num" style="background:${meta.color};">${idx + 1}</span>
                  <img class="hj-stop-thumb" src="${this.getMonumentImg(m)}" alt="${m.name}" />
                  <div class="hj-stop-info">
                    <h5>${m.name}</h5>
                    <small>
                      <span class="hj-type-badge" style="background:${meta.color};">${meta.label}</span>
                      <span>${m.district}</span>
                      ${isReal ? `<span>• ~${s.walkMin} dk yürüyüş (${s.walkKm} km)</span>` : ""}
                    </small>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div class="hj-footer-actions">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="hj-btn" id="hjPreviewBack"><i class="fa-solid fa-arrow-left"></i> Geri Dön</button>
            <button type="button" class="hj-btn" id="hjShuffleRoute"><i class="fa-solid fa-arrows-rotate"></i> Rotamı Değiştir</button>
          </div>
          <button type="button" class="hj-btn hj-btn-success" id="hjStartJourney">
            <i class="fa-solid fa-flag-checkered"></i> Geziye Başla
          </button>
        </div>
      </div>
    `;
  },

  initPreviewMap() {
    const el = document.getElementById("hjPreviewMap");
    if (!el || typeof L === "undefined") return;
    if (this.previewMap) {
      try { this.previewMap.remove(); } catch (_) {}
      this.previewMap = null;
    }

    const latlngs = this.state.routeStops.map((s) => {
      const m = s.monument;
      return [Number(m.lat) || 39.7483, Number(m.lng ?? m.lon) || 37.0142];
    });

    // Önce görünümü başlat (map._loaded === true olsun ki marker/polyline/geoJSON kesin çizilsin!)
    this.previewMap = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.5 });
    if (latlngs.length >= 2) {
      this.previewMap.fitBounds(L.latLngBounds(latlngs), { padding: [46, 46], maxZoom: 15, animate: false });
    } else if (latlngs.length === 1) {
      this.previewMap.setView(latlngs[0], 14, { animate: false });
    } else {
      this.previewMap.setView([39.55, 37.32], 8, { animate: false });
    }

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18
    }).addTo(this.previewMap);

    if (window.SIVAS_OUTER_GEOJSON) {
      L.geoJSON(window.SIVAS_OUTER_GEOJSON, {
        interactive: false,
        style: { color: "#B51232", weight: 2.5, opacity: 0.85, fillColor: "#B51232", fillOpacity: 0.04 }
      }).addTo(this.previewMap);
    }
    if (window.SIVAS_DISTRICTS_GEOJSON) {
      L.geoJSON(window.SIVAS_DISTRICTS_GEOJSON, {
        interactive: false,
        style: { color: "#64748B", weight: 1, opacity: 0.6, fillOpacity: 0 }
      }).addTo(this.previewMap);
    }

    if (latlngs.length >= 2) {
      L.polyline(latlngs, { color: "#B51232", weight: 4, dashArray: "8 8", opacity: 0.95 }).addTo(this.previewMap);
    }

    this.state.routeStops.forEach((s, idx) => {
      const m = s.monument;
      const [lat, lng] = latlngs[idx];
      const meta = this.getCategoryMeta(this.getCategoryKey(m));
      L.marker([lat, lng], {
        zIndexOffset: 500 + idx,
        icon: L.divIcon({
          className: "hj-num-pin-wrap",
          html: `<div class="hj-num-pin" style="background:${meta.color};">${idx + 1}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        })
      })
        .bindPopup(`<strong>${idx + 1}. ${m.name}</strong><br><small>${meta.label} • ${m.district}</small>`)
        .addTo(this.previewMap);
    });

    setTimeout(() => {
      if (!this.previewMap) return;
      this.previewMap.invalidateSize(true);
      if (latlngs.length >= 2) {
        this.previewMap.fitBounds(L.latLngBounds(latlngs), { padding: [46, 46], maxZoom: 15, animate: false });
      }
    }, 120);
  },

  // 7 & 8. TEK GÖREV ODAKLI ETKİNLİK EKRANI
  renderActivityScreen() {
    const acts = this.state.activities || [];
    const idx = Math.max(0, Math.min(this.state.currentActIndex, acts.length - 1));
    const act = acts[idx];
    const mon = this.getMonuments().find((m) => m.id === act?.monId) || this.state.routeStops[0]?.monument;
    if (!act || !mon) return this.renderHomeScreen();

    const pct = Math.round(((idx + 1) / acts.length) * 100);
    const meta = this.getCategoryMeta(this.getCategoryKey(mon));
    const guideText = this.getGuidePrompt(act, mon);

    return `
      <div class="hj-panel">
        <div class="hj-progress-wrap">
          <button type="button" class="hj-btn hj-btn-sm" id="hjPauseHome"><i class="fa-solid fa-house"></i> Ana Ekran</button>
          <div class="hj-progress-bar"><div class="hj-progress-fill" style="width:${pct}%;"></div></div>
          <strong style="font-size:13.5px;white-space:nowrap;">${idx + 1} / ${acts.length}</strong>
        </div>

        <div class="hj-act-monument-banner">
          <img src="${this.getMonumentImg(mon)}" alt="${mon.name}" />
          <div>
            <span class="hj-type-badge" style="background:${meta.color};">${meta.label}</span>
            <h4>${mon.name}</h4>
            <small style="color:#475569;font-weight:600;">${mon.district} • ${mon.buildYear || "Tarihî Eser"} • ${mon.period || ""}</small>
          </div>
          <button type="button" class="hj-btn hj-btn-sm" style="margin-left:auto;" id="hjOpenMonument3D" data-mon-id="${mon.id}">
            <i class="fa-solid fa-cube"></i> 3B İncele
          </button>
        </div>

        ${this.renderGuideStrip(act.guide, guideText)}

        <div class="hj-act-stage">
          <span class="hj-dim-pill ${act.dim}"><i class="fa-solid ${act.dim === "taniyorum" ? "fa-eye" : act.dim === "deger" ? "fa-heart" : "fa-shield-halved"}"></i> ${act.dimLabel}</span>
          <h3 class="hj-act-title">${act.title}</h3>
          ${this.renderActivityBody(act, mon)}
        </div>

        <div class="hj-footer-actions">
          <button type="button" class="hj-btn" id="hjPrevAct" ${idx === 0 ? "disabled" : ""}>
            <i class="fa-solid fa-arrow-left"></i> Önceki Görev
          </button>
          <button type="button" class="hj-btn hj-btn-success" id="hjNextAct">
            ${idx === acts.length - 1 ? `Gezi Günlüğümü Gör <i class="fa-solid fa-book"></i>` : `Sonraki Görev <i class="fa-solid fa-arrow-right"></i>`}
          </button>
        </div>
      </div>
    `;
  },

  getGuidePrompt(act, mon) {
    const prompts = {
      curiosity: `${mon.name} karşında! Aklına ilk gelen merak sorusuna dokun ya da kendi kısa sorunu yaz.`,
      flipcards: `Kartlara dokunarak ${mon.name} hakkında 3 şaşırtıcı bilgiyi ortaya çıkaralım!`,
      minimap: `${mon.name} Sivas'ın hangi ilçesinde bulunuyor? Haritada doğru ilçeye dokun!`,
      hotspot: `Görseldeki 3 turuncu noktaya dokunarak gizli mimari ayrıntıları keşfet!`,
      match_motif: `Soldaki öğeye dokunup sağdaki doğru açıklamaya bırak (veya dokunarak eşleştir).`,
      whatif: `${mon.name} hiç yapılmasaydı şehrimizde neler değişirdi? Sana en yakın gelen kartı seç!`,
      timeline_order: `Zaman kartlarına doğru sırayla dokun: Geçmiş → Bugün → Gelecek.`,
      values: `${mon.name} sana hangi değerleri hatırlatıyor? İstediğin rozetlere dokun!`,
      postcard: `${mon.name} için arkadaşlarına bir kartpostal hazırla! Mesajını seç, kartın otomatik oluşsun.`,
      compare_cards: `Dün ve bugün arasındaki bağı kuran görsel kartları eşleştirelim!`,
      contribution: `Bu tarihî eser şehrimize ve insanlarımıza nasıl katkı sağlıyor? Seçimini yap!`,
      pledge: `Bir Miras Gönüllüsü olarak ${mon.name} için koruma sözünü seç!`,
      poster: `Kültürümüzü tanıtmak için mini afişini oluştur! Renk ve slogan seç.`,
      scenario: `Gerçek bir durum düşünelim: Senin kararın ne olurdu?`,
      match_solution: `Sorunu doğru çözüm kartıyla eşleştirerek mirasımızı koruyalım!`,
      draw_rule: `Ziyaretçiler için minik bir koruma kuralı veya simgesi çiz (veya kısa bir kural yaz)!`
    };
    return prompts[act.kind] || `${mon.name} için bu kısa görevi birlikte tamamlayalım!`;
  },

  renderActivityBody(act, mon) {
    const resp = act.response || {};
    const img = this.getMonumentImg(mon);
    const shortFact = mon.digitalTablet?.architecturalFeatures || `${mon.name}, Sivas'ın önemli kültürel miras yapılarındandır.`;
    const histFact = mon.digitalTablet?.historicalImportance || `${mon.period || "Geçmiş"} döneminden günümüze ulaşmıştır.`;

    switch (act.kind) {
      case "curiosity": {
        const qs = [
          `Bu eser neden ${mon.district} ilçesinde yapılmış?`,
          `Taşları ve süslemeleri hangi aletlerle işlenmiş?`,
          `${mon.buildYear || "Yapıldığı yıllarda"} burada kimler buluşurdu?`
        ];
        return `
          <p class="hj-act-prompt">En çok neyi merak ettin? Bir karta dokunabilir veya kısa bir soru yazabilirsin:</p>
          <div class="hj-option-grid">
            ${qs.map((q) => `<button type="button" class="hj-opt-card ${resp.picked === q ? "selected" : ""}" data-opt="${q}">❓ ${q}</button>`).join("")}
          </div>
          <input type="text" class="hj-short-input" id="hjActNote" maxlength="100" placeholder="Kısa bir merak sorusu yaz (isteğe bağlı)..." value="${resp.note || ""}" />
        `;
      }
      case "flipcards": {
        const opened = new Set(resp.opened || []);
        const cards = [
          { k: "donem", t: "Ne zaman yapıldı?", a: `${mon.buildYear || "1900 Öncesi"} • ${mon.period || "Tarihî Dönem"}` },
          { k: "mimari", t: "Mimari özelliği ne?", a: shortFact.slice(0, 120) },
          { k: "onem", t: "Neden değerli?", a: histFact.slice(0, 120) }
        ];
        return `
          <p class="hj-act-prompt">Her karta dokunarak bilgileri aç (${opened.size}/3):</p>
          <div class="hj-option-grid">
            ${cards.map((c) => `
              <button type="button" class="hj-opt-card ${opened.has(c.k) ? "selected" : ""}" data-flip="${c.k}">
                <div><strong>${c.t}</strong></div>
                <div style="margin-top:6px;font-weight:500;font-size:13px;">${opened.has(c.k) ? c.a : "👆 Açmak için dokun"}</div>
              </button>
            `).join("")}
          </div>
        `;
      }
      case "minimap": {
        return `
          <p class="hj-act-prompt">Haritada <strong>${mon.name}</strong> eserinin bulunduğu ilçeye dokun!</p>
          <div id="hjMiniMap" class="hj-mini-map"></div>
          <div id="hjMiniMapMsg" class="hj-feedback-box" style="display:${resp.feedback ? "block" : "none"};">${resp.feedback || ""}</div>
        `;
      }
      case "hotspot": {
        const found = new Set(resp.found || []);
        const spots = [
          { id: "s1", x: 30, y: 42, label: "Taş İşçiliği", desc: `${mon.name} cephesindeki doğal taşlar iklim şartlarına dayanıklı biçimde örülmüştür.` },
          { id: "s2", x: 52, y: 60, label: "Giriş / Kapı", desc: "Yapının ana giriş bölümü ışık ve gölge dengesini en iyi göreceğin alandır." },
          { id: "s3", x: 74, y: 36, label: "Üst Yapı", desc: `${mon.period || "Anadolu"} döneminin karakteristik üst örtü ve oran anlayışını taşır.` }
        ];
        const last = spots.find((s) => s.id === resp.lastSpot);
        return `
          <p class="hj-act-prompt">Görsel üzerindeki 3 noktaya dokunarak ayrıntıları ortaya çıkar (${found.size}/3):</p>
          <div class="hj-hotspot-stage">
            <img src="${img}" alt="${mon.name}" />
            ${spots.map((s, i) => `
              <button type="button" class="hj-hs-dot ${found.has(s.id) ? "found" : ""}" style="left:${s.x}%;top:${s.y}%;" data-hs="${s.id}" title="${s.label}">${found.has(s.id) ? "✓" : i + 1}</button>
            `).join("")}
          </div>
          ${last ? `<div class="hj-hs-info"><strong>${last.label}:</strong> ${last.desc}</div>` : ""}
        `;
      }
      case "match_motif":
      case "match_solution": {
        const pairs = act.kind === "match_motif"
          ? [
              { id: "m1", left: "Geometrik Taş Desen", right: "Düzen ve simetri anlayışı" },
              { id: "m2", left: "Doğal Kesme Taş", right: "Sivas iklimine dayanıklılık" },
              { id: "m3", left: "Taçkapı / Kemer", right: "Misafire saygı ve zarafet" }
            ]
          : [
              { id: "p1", left: "Duvara yazı yazılması", right: "Uyarı tabelası ve rehber bilgilendirmesi" },
              { id: "p2", left: "Çevrede çöp bırakılması", right: "Çöp kutusu ve gönüllü temizlik" },
              { id: "p3", left: "Yağmur/kar yıpranması", right: "Uzman restorasyon ve düzenli bakım" }
            ];
        const matched = resp.matched || {};
        const rightPairs = [pairs[2], pairs[0], pairs[1]];
        return `
          <p class="hj-act-prompt">Soldan bir karta dokunup (veya sürükleyip) sağdaki eşine bırak (${Object.keys(matched).length}/3):</p>
          <div class="hj-match-grid">
            <div>
              ${pairs.map((p) => `<div class="hj-drag-item ${this.pickedMatchId === p.id ? "picked" : ""}" draggable="true" data-drag="${p.id}">${matched[p.id] ? "✓ " : ""}${p.left}</div>`).join("")}
            </div>
            <div>
              ${rightPairs.map((p) => {
                const ok = matched[p.id];
                return `<div class="hj-drop-zone ${ok ? "filled" : ""}" data-drop="${p.id}">
                  <strong>${p.right}</strong>
                  ${ok ? `<small style="color:#15803D;font-weight:700;">✓ Eşleştirildi: ${p.left}</small>` : `<small style="color:#64748B;">Buraya bırak veya dokun</small>`}
                </div>`;
              }).join("")}
            </div>
          </div>
        `;
      }
      case "whatif": {
        const opts = [
          "Şehrimizin geçmiş hikâyelerinden bir parça eksik kalırdı.",
          "Farklı dönemlerin sanat ve taş ustalığını göremezdik.",
          "Turistlerin ve öğrencilerin ziyaret edeceği önemli bir durak kaybolurdu."
        ];
        return `
          <p class="hj-act-prompt">Düşün: <strong>${mon.name}</strong> bugün olmasaydı ne değişirdi?</p>
          <div class="hj-option-grid">
            ${opts.map((o) => `<button type="button" class="hj-opt-card ${resp.picked === o ? "selected" : ""}" data-opt="${o}">💭 ${o}</button>`).join("")}
          </div>
        `;
      }
      case "timeline_order": {
        const order = resp.order || [];
        const items = [
          { id: "past", label: "Geçmiş: Ustalar bu yapıyı inşa etti ve halk kullandı." },
          { id: "now", label: "Bugün: Biz geziyor, koruyor ve hikâyesini öğreniyoruz." },
          { id: "future", label: "Gelecek: Bizden sonraki çocuklar da gururla ziyaret edecek." }
        ];
        return `
          <p class="hj-act-prompt">Kartlara zaman sırasıyla dokun: <strong>Geçmiş → Bugün → Gelecek</strong> (${order.length}/3)</p>
          <div class="hj-option-grid">
            ${items.map((it) => {
              const pos = order.indexOf(it.id);
              return `<button type="button" class="hj-opt-card ${pos >= 0 ? "selected" : ""}" data-order="${it.id}">${pos >= 0 ? `${pos + 1}. ` : ""}${it.label}</button>`;
            }).join("")}
          </div>
          ${order.length === 3 ? `<div class="hj-feedback-box">Harika! Kültürel miras geçmişle gelecek arasında köprü kurar.</div>` : ""}
        `;
      }
      case "values": {
        const picked = new Set(resp.values || []);
        const vals = ["Dayanışma", "Bilim ve Öğrenme", "Sanat ve Estetik", "Misafirperverlik", "Tarih Bilinci", "Emeğe Saygı"];
        return `
          <p class="hj-act-prompt">Bu eser sana hangi değerleri hatırlatıyor? Birden fazla seçebilirsin:</p>
          <div class="hj-option-grid">
            ${vals.map((v) => `<button type="button" class="hj-opt-card ${picked.has(v) ? "selected" : ""}" data-val="${v}">${picked.has(v) ? "★ " : "☆ "}${v}</button>`).join("")}
          </div>
        `;
      }
      case "postcard": {
        const msgs = [
          `Sivas'taki ${mon.name} harika görünüyor!`,
          `Taş işçiliğine bayıldım, mutlaka görmelisin!`,
          `Bugün Sivas'ın tarihî mirasını keşfettim.`
        ];
        const msg = resp.msg || msgs[0];
        return `
          <p class="hj-act-prompt">Kartpostal mesajını seç:</p>
          <div class="hj-option-grid">
            ${msgs.map((m) => `<button type="button" class="hj-opt-card ${msg === m ? "selected" : ""}" data-pc="${m}">✉️ ${m}</button>`).join("")}
          </div>
          <div class="hj-postcard-preview">
            <img src="${img}" alt="${mon.name}" />
            <div>
              <strong style="color:#B51232;">Sivas'tan Selamlar!</strong>
              <h5 style="margin:4px 0;font-size:15px;">${mon.name}</h5>
              <p style="margin:0;font-size:13.5px;color:#334155;">${msg}</p>
            </div>
          </div>
        `;
      }
      case "compare_cards": {
        const opts = [
          "Eskiden de insanlar bu yapılarda buluşur, bugün de birlikte ziyaret ederiz.",
          "Yapı malzemeleri değişse de misafirperverlik geleneğimiz sürüyor.",
          "Tarihî eserler şehrimizin canlı hafızasıdır."
        ];
        return `
          <p class="hj-act-prompt">Dün ve bugün arasındaki bağı en iyi anlatan kartı seç:</p>
          <div class="hj-option-grid">
            ${opts.map((o) => `<button type="button" class="hj-opt-card ${resp.picked === o ? "selected" : ""}" data-opt="${o}">🔄 ${o}</button>`).join("")}
          </div>
        `;
      }
      case "contribution": {
        const opts = [
          "İnsanlara tarihini öğretir ve merak uyandırır.",
          "Şehrimize gelen ziyaretçilere Sivas'ı tanıtır.",
          "Birlik, beraberlik ve ortak kültür duygusunu güçlendirir."
        ];
        return `
          <p class="hj-act-prompt">Kültürel miras toplumumuza en çok nasıl katkı sağlar?</p>
          <div class="hj-option-grid">
            ${opts.map((o) => `<button type="button" class="hj-opt-card ${resp.picked === o ? "selected" : ""}" data-opt="${o}">🤝 ${o}</button>`).join("")}
          </div>
        `;
      }
      case "pledge": {
        const opts = [
          "Tarihî yapılara zarar vermem, yazı yazmam ve çevreyi temiz tutarım.",
          "Gezdiğim eserleri aileme ve arkadaşlarıma anlatarak tanıtırım.",
          "Zarar gören bir yer gördüğümde büyüklerime ve öğretmenime haber veririm."
        ];
        return `
          <p class="hj-act-prompt">Miras Gönüllüsü sözünü seç:</p>
          <div class="hj-option-grid">
            ${opts.map((o) => `<button type="button" class="hj-opt-card ${resp.picked === o ? "selected" : ""}" data-opt="${o}">🏅 ${o}</button>`).join("")}
          </div>
        `;
      }
      case "poster": {
        const slogans = ["Mirasımızı Koru, Geleceğe Taşı!", "Sivas'ın Taşlarına Kulak Ver!", "Geçmişin İzinde, Geleceğin Kâşifi!"];
        const colors = ["#B51232", "#15803D", "#2563EB", "#EA580C"];
        const sl = resp.slogan || slogans[0];
        const col = resp.color || colors[0];
        return `
          <p class="hj-act-prompt">Tanıtım afişi için renk ve slogan seç:</p>
          <div class="hj-draw-toolbar">
            ${colors.map((c) => `<button type="button" class="hj-color-dot ${col === c ? "active" : ""}" style="background:${c};" data-pcol="${c}" aria-label="Renk"></button>`).join("")}
          </div>
          <div class="hj-option-grid">
            ${slogans.map((s) => `<button type="button" class="hj-opt-card ${sl === s ? "selected" : ""}" data-pslog="${s}">📢 ${s}</button>`).join("")}
          </div>
          <div class="hj-postcard-preview" style="border-color:${col};background:linear-gradient(135deg,${col}18,#FFFFFF);">
            <img src="${img}" alt="${mon.name}" />
            <div>
              <span class="hj-type-badge" style="background:${col};">${mon.district}</span>
              <h5 style="margin:6px 0 4px;font-size:17px;color:${col};">${sl}</h5>
              <p style="margin:0;font-size:13px;font-weight:700;">${mon.name}</p>
            </div>
          </div>
        `;
      }
      case "scenario": {
        const choices = [
          { t: "Nazikçe uyarır, çöpleri çöp kutusuna atmasını söylerim.", fb: "Harika karar! Mirasımızı saygıyla korumak gerçek kâşif işidir." },
          { t: "Hemen öğretmenime veya görevlilere haber veririm.", fb: "Çok doğru! Güvenli ve sorumlu bir davranış sergiledin." },
          { t: "Hiçbir şey yapmadan uzaklaşırım.", fb: "Bir daha düşün: Küçük bir uyarı veya görevliye haber vermek eseri korur." }
        ];
        const sel = choices.find((c) => c.t === resp.picked);
        return `
          <p class="hj-act-prompt">Senaryo: <strong>${mon.name}</strong> bahçesinde birinin yere çöp attığını ve duvara çizik yapmaya çalıştığını gördün. Ne yapardın?</p>
          <div class="hj-option-grid">
            ${choices.map((c) => `<button type="button" class="hj-opt-card ${resp.picked === c.t ? "selected" : ""}" data-opt="${c.t}" data-fb="${c.fb}">🤔 ${c.t}</button>`).join("")}
          </div>
          ${sel ? `<div class="hj-feedback-box">${sel.fb}</div>` : ""}
        `;
      }
      case "draw_rule": {
        return `
          <p class="hj-act-prompt">Tarihî eserleri korumak için minik bir sembol/kural çiz veya aşağıya kısaca yaz:</p>
          <div class="hj-draw-toolbar">
            ${["#B51232", "#15803D", "#2563EB", "#EA580C", "#0F172A"].map((c) => `<button type="button" class="hj-color-dot ${this.drawColor === c ? "active" : ""}" style="background:${c};" data-dcol="${c}"></button>`).join("")}
            <button type="button" class="hj-btn hj-btn-sm" id="hjClearCanvas">Temizle</button>
          </div>
          <canvas id="hjDrawCanvas" class="hj-draw-canvas" width="640" height="240"></canvas>
          <input type="text" class="hj-short-input" id="hjActNote" maxlength="100" placeholder="Kısa koruma kuralım (örn: Dokunma, sadece gözlemle!)..." value="${resp.note || ""}" />
        `;
      }
      default:
        return `<p class="hj-act-prompt">Harika gidiyorsun! Sonraki göreve geçebilirsin.</p>`;
    }
  },

  initMiniMap(mon) {
    const el = document.getElementById("hjMiniMap");
    if (!el || typeof L === "undefined" || !window.SIVAS_DISTRICTS_GEOJSON) return;

    this.miniMap = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.5 }).setView([39.55, 37.32], 8, { animate: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 14 }).addTo(this.miniMap);

    const layer = L.geoJSON(window.SIVAS_DISTRICTS_GEOJSON, {
      style: { color: "#64748B", weight: 1.5, fillColor: "#FFFFFF", fillOpacity: 0.35 },
      onEachFeature: (feature, fl) => {
        const name = feature.properties?.name || "";
        fl.bindTooltip(name, { sticky: true });
        fl.on("click", () => {
          const act = this.state.activities[this.state.currentActIndex];
          const ok = name.toLocaleLowerCase("tr") === (mon.district || "").toLocaleLowerCase("tr");
          if (ok) {
            fl.setStyle({ fillColor: "#15803D", fillOpacity: 0.45, color: "#15803D", weight: 2.5 });
            act.response = { picked: name, feedback: `✓ Doğru bildin! ${mon.name}, ${mon.district} ilçesindedir.` };
            act.done = true;
          } else {
            fl.setStyle({ fillColor: "#F59E0B", fillOpacity: 0.35 });
            act.response = { picked: name, feedback: `Burası ${name}. Küçük ipucu: ${mon.district} ilçesini dene!` };
          }
          this.saveState();
          const msg = document.getElementById("hjMiniMapMsg");
          if (msg) {
            msg.style.display = "block";
            msg.textContent = act.response.feedback;
          }
        });
      }
    }).addTo(this.miniMap);
    this.miniMap.fitBounds(layer.getBounds(), { padding: [12, 12] });
    setTimeout(() => this.miniMap?.invalidateSize(), 120);
  },

  initDrawCanvas(act) {
    const canvas = document.getElementById("hjDrawCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;

    if (act.response?.drawing) {
      const im = new Image();
      im.onload = () => ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
      im.src = act.response.drawing;
    }

    let drawing = false;
    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * canvas.width,
        y: ((e.clientY - r.top) / r.height) * canvas.height
      };
    };
    const start = (e) => {
      drawing = true;
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
      ctx.strokeStyle = this.drawColor;
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      if (e.cancelable) e.preventDefault();
    };
    const move = (e) => {
      if (!drawing) return;
      const p = pos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      if (e.cancelable) e.preventDefault();
    };
    const stop = () => {
      if (!drawing) return;
      drawing = false;
      act.response = { ...(act.response || {}), drawing: canvas.toDataURL("image/png") };
      act.done = true;
      this.saveState();
    };

    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);

    document.getElementById("hjClearCanvas")?.addEventListener("click", () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (act.response) delete act.response.drawing;
      this.saveState();
    });
  },

  // 9. OTOMATİK GEZİ GÜNLÜĞÜ (Özet + PDF)
  buildJournalDataFromState() {
    const monsById = new Map(this.getMonuments().map((m) => [m.id, m]));
    const visited = this.state.routeStops.map((s) => `${s.monument.name} (${s.monument.district})`);
    const discovered = [];
    const highlights = [];
    const protection = [];
    const products = [];

    (this.state.activities || []).forEach((a) => {
      const m = monsById.get(a.monId);
      const mName = m ? m.name : "";
      const r = a.response || {};
      if (a.dim === "taniyorum") {
        if (r.picked) discovered.push(`${mName}: ${r.picked}`);
        if (r.note) discovered.push(`${mName} (Merakım): ${r.note}`);
        if (r.opened?.length) discovered.push(`${mName}: ${r.opened.length} bilgi kartı keşfedildi.`);
        if (r.found?.length) highlights.push(`${mName}: ${r.found.length} gizli mimari ayrıntı incelendi.`);
        if (r.matched && Object.keys(r.matched).length) highlights.push(`${mName}: ${Object.keys(r.matched).length} kültürel motif eşleştirildi.`);
      } else if (a.dim === "deger") {
        if (r.picked) highlights.push(`${mName}: ${r.picked}`);
        if (r.values?.length) highlights.push(`${mName} değerleri: ${r.values.join(", ")}`);
        if (r.order?.length === 3) highlights.push(`${mName}: Geçmiş → Bugün → Gelecek bağı kuruldu.`);
        if (r.msg) products.push({ type: "Kartpostal", title: mName, text: r.msg, img: this.getMonumentImg(m) });
      } else if (a.dim === "koruyorum") {
        if (r.picked) protection.push(`${mName}: ${r.picked}`);
        if (r.note) protection.push(`${mName} koruma kuralım: ${r.note}`);
        if (r.matched && Object.keys(r.matched).length) protection.push(`${mName}: ${Object.keys(r.matched).length} koruma çözümü eşleştirildi.`);
        if (r.slogan) products.push({ type: "Tanıtım Afişi", title: mName, text: r.slogan, img: this.getMonumentImg(m) });
        if (r.drawing) products.push({ type: "Koruma Çizimim", title: mName, text: r.note || "El çizimi kural simgesi", img: r.drawing });
      }
    });

    return {
      id: "j-" + Date.now(),
      date: new Date().toLocaleDateString("tr-TR"),
      envLabel: this.state.envMode === "real" ? "Gerçek Gezi" : "Sanal Gezi",
      duration: this.state.duration,
      visited,
      discovered: discovered.length ? discovered : ["Gezi duraklarındaki tarihî eserler gözlemlendi."],
      highlights: highlights.length ? highlights : ["Sivas'ın mimari ve kültürel zenginliği incelendi."],
      protection: protection.length ? protection : ["Tarihî eserlerimizi temiz tutup gelecek nesillere aktaralım."],
      products
    };
  },

  finalizeJourney() {
    this.state.routeStops.forEach((s) => this.markVisited(s.monument.id));
    if (!this.state.journeyCompleted) {
      const journal = this.buildJournalDataFromState();
      const journals = this.getJournals();
      journals.unshift(journal);
      try { localStorage.setItem(this.JOURNALS_KEY, JSON.stringify(journals.slice(0, 20))); } catch (_) {}
      this.state.journeyCompleted = true;
      this.state.lastJournal = journal;
      this.saveState();
    }
    this.state.screen = "summary";
    this.render();
  },

  renderJournalBlocks(j) {
    return `
      <div class="hj-journal-section">
        <h4><i class="fa-solid fa-landmark" style="color:#B51232;"></i> Ziyaret ettiğim eserler (${j.visited.length})</h4>
        <ul class="hj-journal-list">${j.visited.map((v) => `<li>${v}</li>`).join("")}</ul>
      </div>
      <div class="hj-journal-section">
        <h4><i class="fa-solid fa-eye" style="color:#2563EB;"></i> Keşfettiklerim</h4>
        <ul class="hj-journal-list">${j.discovered.map((v) => `<li>${v}</li>`).join("")}</ul>
      </div>
      <div class="hj-journal-section">
        <h4><i class="fa-solid fa-sparkles" style="color:#EA580C;"></i> Dikkatimi çeken özellikler</h4>
        <ul class="hj-journal-list">${j.highlights.map((v) => `<li>${v}</li>`).join("")}</ul>
      </div>
      <div class="hj-journal-section">
        <h4><i class="fa-solid fa-shield-halved" style="color:#15803D;"></i> Koruma önerilerim</h4>
        <ul class="hj-journal-list">${j.protection.map((v) => `<li>${v}</li>`).join("")}</ul>
      </div>
      <div class="hj-journal-section">
        <h4><i class="fa-solid fa-palette" style="color:#9333EA;"></i> Hazırladığım ürünler (${j.products.length})</h4>
        ${j.products.length
          ? `<div class="hj-product-grid">${j.products.map((p) => `
              <div class="hj-product-card">
                <strong style="font-size:12px;color:#B51232;">${p.type}</strong>
                <div style="font-size:13.5px;font-weight:800;margin:2px 0;">${p.title}</div>
                <p style="font-size:12.5px;color:#475569;margin:0 0 6px;">${p.text}</p>
                ${p.img ? `<img src="${p.img}" alt="${p.type}" />` : ""}
              </div>
            `).join("")}</div>`
          : `<p style="margin:0;font-size:13.5px;color:#64748B;">Bu gezide kartpostal/afiş/çizim ürünü kaydedilmedi.</p>`}
      </div>
    `;
  },

  renderSummaryScreen() {
    const j = this.state.lastJournal || this.buildJournalDataFromState();
    return `
      <div class="hj-panel">
        <div class="hj-panel-head">
          <div>
            <h3><i class="fa-solid fa-award" style="color:#15803D;"></i> Gezi Günlüğüm Hazır!</h3>
            <p>${j.date} • ${j.envLabel} • ${j.duration} dk — Yaptığın tüm etkinlikler otomatik kaydedildi.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="hj-btn hj-btn-primary" id="hjPrintJournal"><i class="fa-solid fa-file-pdf"></i> PDF Olarak İndir</button>
            <button type="button" class="hj-btn" id="hjNewJourney"><i class="fa-solid fa-plus"></i> Yeni Gezi</button>
          </div>
        </div>
        ${this.renderGuideStrip("eren", "Tebrikler! Sivas'ın kültürel mirasını tanıdın, değer verdin ve koruma sözünü verdin.")}
        ${this.renderJournalBlocks(j)}
      </div>
    `;
  },

  renderJournalScreen() {
    const journals = this.getJournals();
    return `
      <div class="hj-panel">
        <div class="hj-panel-head">
          <div>
            <h3><i class="fa-solid fa-book-open" style="color:#B51232;"></i> Gezi Defterim</h3>
            <p>Tamamladığın gezilerden otomatik oluşturulan kişisel dijital gezi günlüklerin.</p>
          </div>
          <button type="button" class="hj-btn hj-btn-sm" id="hjBackHome"><i class="fa-solid fa-arrow-left"></i> Geri Dön</button>
        </div>
        ${journals.length === 0
          ? `<div class="hj-journal-section" style="text-align:center;padding:30px;">
              <p style="margin:0 0 12px;font-size:15px;color:#475569;">Henüz tamamlanmış bir gezi günlüğün yok. Hadi ilk keşfine çıkalım!</p>
              <button type="button" class="hj-btn hj-btn-primary" id="hjBackHome2">Keşfe Başla</button>
            </div>`
          : journals.map((j, i) => `
              <div style="margin-bottom:20px;border:2px solid #E2E8F0;border-radius:16px;padding:16px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                  <strong style="font-size:15.5px;">#${journals.length - i} — ${j.date} • ${j.envLabel} (${j.duration} dk)</strong>
                  <button type="button" class="hj-btn hj-btn-sm hj-btn-primary" data-pdf-idx="${i}"><i class="fa-solid fa-file-pdf"></i> PDF İndir</button>
                </div>
                ${this.renderJournalBlocks(j)}
              </div>
            `).join("")}
      </div>
    `;
  },

  exportJournalPdf(j) {
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) {
      window.print();
      return;
    }
    const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Kültürel Miras Gezi Günlüğüm</title>
      <style>
        body{font-family:'Segoe UI',Arial,sans-serif;color:#0F172A;margin:28px;line-height:1.45;}
        h1{color:#B51232;margin:0 0 4px;font-size:24px;}
        .sub{color:#475569;margin:0 0 18px;font-size:13px;}
        .sec{border:1px solid #CBD5E1;border-radius:10px;padding:12px 14px;margin-bottom:12px;page-break-inside:avoid;}
        .sec h3{margin:0 0 6px;font-size:15px;color:#0F172A;}
        ul{margin:0;padding-left:18px;font-size:13px;}
        .pgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;}
        .pcard{border:1px solid #CBD5E1;border-radius:8px;padding:8px;}
        .pcard img{width:100%;max-height:130px;object-fit:contain;margin-top:6px;}
      </style></head><body>
      <h1>Kültürel Miras Yolculuğum — Gezi Günlüğüm</h1>
      <p class="sub">Tanıyorum • Değer Veriyorum • Koruyorum | ${j.date} • ${j.envLabel} • ${j.duration} dk</p>
      <div class="sec"><h3>Ziyaret ettiğim eserler</h3><ul>${j.visited.map((v) => `<li>${v}</li>`).join("")}</ul></div>
      <div class="sec"><h3>Keşfettiklerim</h3><ul>${j.discovered.map((v) => `<li>${v}</li>`).join("")}</ul></div>
      <div class="sec"><h3>Dikkatimi çeken özellikler</h3><ul>${j.highlights.map((v) => `<li>${v}</li>`).join("")}</ul></div>
      <div class="sec"><h3>Koruma önerilerim</h3><ul>${j.protection.map((v) => `<li>${v}</li>`).join("")}</ul></div>
      <div class="sec"><h3>Hazırladığım ürünler</h3>${j.products.length ? `<div class="pgrid">${j.products.map((p) => `<div class="pcard"><strong>${p.type}</strong> — ${p.title}<br>${p.text}${p.img ? `<img src="${p.img}">` : ""}</div>`).join("")}</div>` : "<p>Ürün kaydı yok.</p>"}</div>
      <script>setTimeout(()=>window.print(),300);</script>
      </body></html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  },

  // --------------------------------------------------------------------------
  // Olay Dinleyicileri
  // --------------------------------------------------------------------------
  bindScreenEvents() {
    const go = (screen) => {
      this.state.screen = screen;
      this.saveState();
      this.render();
    };

    document.getElementById("hjBackHome")?.addEventListener("click", () => go("home"));
    document.getElementById("hjBackHome2")?.addEventListener("click", () => go("home"));
    document.getElementById("hjPauseHome")?.addEventListener("click", () => go("home"));

    // Ana Ekran
    document.getElementById("hjGoCategory")?.addEventListener("click", () => {
      this.state.flow = "category";
      go("category");
    });
    document.getElementById("hjGoDuration")?.addEventListener("click", () => {
      this.state.flow = "duration";
      go("duration");
    });
    document.getElementById("hjGoSurprise")?.addEventListener("click", () => {
      this.state.flow = "surprise";
      this.state.selectedCategories = [];
      this.state.duration = 40;
      this.state.envMode = "virtual";
      this.generateRoute(false);
      go("preview");
    });
    document.getElementById("hjOpenJournal")?.addEventListener("click", () => go("journal"));
    document.getElementById("hjResumeJourney")?.addEventListener("click", () => go("activity"));

    // Kategori Ekranı
    this.root.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-cat");
        const set = new Set(this.state.selectedCategories);
        if (set.has(k)) set.delete(k); else set.add(k);
        this.state.selectedCategories = Array.from(set);
        const total = this.getCategorySummary().filter((c) => set.has(c.key)).reduce((a, b) => a + b.total, 0);
        if (total > 0) this.state.duration = this.recommendedDurationForCount(Math.min(total, 6));
        this.saveState();
        this.render();
      });
    });
    this.root.querySelectorAll("[data-dur]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.state.duration = Number(btn.getAttribute("data-dur")) || 40;
        this.saveState();
        this.render();
      });
    });
    document.getElementById("hjCatContinue")?.addEventListener("click", () => go("mode"));
    document.getElementById("hjDurContinue")?.addEventListener("click", () => go("mode"));

    // Ortam Ekranı
    document.getElementById("hjModeBack")?.addEventListener("click", () => go(this.state.flow === "category" ? "category" : this.state.flow === "duration" ? "duration" : "home"));
    document.getElementById("hjModeBack2")?.addEventListener("click", () => go(this.state.flow === "category" ? "category" : this.state.flow === "duration" ? "duration" : "home"));
    this.root.querySelectorAll("[data-env]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.state.envMode = btn.getAttribute("data-env");
        this.saveState();
        this.render();
      });
    });
    document.getElementById("hjStartPointSelect")?.addEventListener("change", (e) => {
      this.state.startPointId = e.target.value;
      this.state.userCoords = null;
      this.saveState();
    });
    document.getElementById("hjUseGps")?.addEventListener("click", () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const near = this.getNearestStartPoint(pos.coords.latitude, pos.coords.longitude);
          this.state.userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: near.district };
          this.state.startPointId = near.id;
          this.saveState();
          this.render();
        },
        () => {
          alert("Konum izni alınamadı. Lütfen listeden bir başlangıç noktası seçiniz.");
        },
        { timeout: 6000 }
      );
    });
    document.getElementById("hjBuildRoute")?.addEventListener("click", () => {
      this.generateRoute(false);
      go("preview");
    });

    // Ön İzleme Ekranı
    if (this.state.screen === "preview") {
      if (this._previewTimer) clearTimeout(this._previewTimer);
      this._previewTimer = setTimeout(() => this.initPreviewMap(), 80);
    }
    this.root.querySelectorAll("[data-preview-dur]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.state.duration = Number(btn.getAttribute("data-preview-dur")) || 40;
        this.generateRoute(false);
        this.render();
      });
    });
    document.getElementById("hjPreviewBack")?.addEventListener("click", () => go("mode"));
    document.getElementById("hjShuffleRoute")?.addEventListener("click", () => {
      this.generateRoute(true);
      this.render();
    });
    document.getElementById("hjStartJourney")?.addEventListener("click", () => {
      this.state.journeyStarted = true;
      this.state.journeyCompleted = false;
      this.state.currentActIndex = 0;
      this.state.startedAt = new Date().toISOString();
      go("activity");
    });

    // Etkinlik Ekranı
    if (this.state.screen === "activity") {
      const act = this.state.activities[this.state.currentActIndex];
      const mon = this.getMonuments().find((m) => m.id === act?.monId);
      if (act && mon) {
        if (act.kind === "minimap") setTimeout(() => this.initMiniMap(mon), 80);
        if (act.kind === "draw_rule") setTimeout(() => this.initDrawCanvas(act), 60);
      }

      document.getElementById("hjOpenMonument3D")?.addEventListener("click", (e) => {
        const id = e.currentTarget.getAttribute("data-mon-id");
        if (window.SivasApp && id) window.SivasApp.open3DForMonument(id);
      });
      document.getElementById("hjPrevAct")?.addEventListener("click", () => {
        if (this.state.currentActIndex > 0) {
          this.state.currentActIndex--;
          this.saveState();
          this.render();
        }
      });
      document.getElementById("hjNextAct")?.addEventListener("click", () => {
        if (act) act.done = true;
        if (this.state.currentActIndex < this.state.activities.length - 1) {
          this.state.currentActIndex++;
          this.saveState();
          this.render();
        } else {
          this.finalizeJourney();
        }
      });

      this.root.querySelectorAll("[data-opt]").forEach((b) => {
        b.addEventListener("click", () => {
          act.response = { ...(act.response || {}), picked: b.getAttribute("data-opt") };
          act.done = true;
          this.saveState();
          this.render();
        });
      });
      this.root.querySelectorAll("[data-flip]").forEach((b) => {
        b.addEventListener("click", () => {
          const opened = new Set(act.response?.opened || []);
          opened.add(b.getAttribute("data-flip"));
          act.response = { ...(act.response || {}), opened: Array.from(opened) };
          if (opened.size >= 3) act.done = true;
          this.saveState();
          this.render();
        });
      });
      this.root.querySelectorAll("[data-hs]").forEach((b) => {
        b.addEventListener("click", () => {
          const id = b.getAttribute("data-hs");
          const found = new Set(act.response?.found || []);
          found.add(id);
          act.response = { ...(act.response || {}), found: Array.from(found), lastSpot: id };
          if (found.size >= 3) act.done = true;
          this.saveState();
          this.render();
        });
      });
      this.root.querySelectorAll("[data-val]").forEach((b) => {
        b.addEventListener("click", () => {
          const v = b.getAttribute("data-val");
          const s = new Set(act.response?.values || []);
          if (s.has(v)) s.delete(v); else s.add(v);
          act.response = { ...(act.response || {}), values: Array.from(s) };
          act.done = s.size > 0;
          this.saveState();
          this.render();
        });
      });
      this.root.querySelectorAll("[data-order]").forEach((b) => {
        b.addEventListener("click", () => {
          const id = b.getAttribute("data-order");
          const arr = (act.response?.order || []).slice();
          if (arr.includes(id)) arr.splice(arr.indexOf(id), 1);
          else arr.push(id);
          act.response = { ...(act.response || {}), order: arr };
          if (arr.length === 3) act.done = true;
          this.saveState();
          this.render();
        });
      });
      this.root.querySelectorAll("[data-pc]").forEach((b) => {
        b.addEventListener("click", () => {
          act.response = { ...(act.response || {}), msg: b.getAttribute("data-pc") };
          act.done = true;
          this.saveState();
          this.render();
        });
      });
      this.root.querySelectorAll("[data-pcol]").forEach((b) => {
        b.addEventListener("click", () => {
          act.response = { ...(act.response || {}), color: b.getAttribute("data-pcol") };
          act.done = true;
          this.saveState();
          this.render();
        });
      });
      this.root.querySelectorAll("[data-pslog]").forEach((b) => {
        b.addEventListener("click", () => {
          act.response = { ...(act.response || {}), slogan: b.getAttribute("data-pslog") };
          act.done = true;
          this.saveState();
          this.render();
        });
      });
      this.root.querySelectorAll("[data-dcol]").forEach((b) => {
        b.addEventListener("click", () => {
          this.drawColor = b.getAttribute("data-dcol");
          this.root.querySelectorAll("[data-dcol]").forEach((d) => d.classList.toggle("active", d === b));
        });
      });
      document.getElementById("hjActNote")?.addEventListener("input", (e) => {
        act.response = { ...(act.response || {}), note: e.target.value };
        act.done = true;
        this.saveState();
      });

      // Sürükle-bırak ve dokun-eşleştir
      this.root.querySelectorAll("[data-drag]").forEach((item) => {
        item.addEventListener("click", () => {
          this.pickedMatchId = item.getAttribute("data-drag");
          this.root.querySelectorAll("[data-drag]").forEach((d) => d.classList.toggle("picked", d === item));
        });
        item.addEventListener("dragstart", (e) => {
          this.pickedMatchId = item.getAttribute("data-drag");
          e.dataTransfer?.setData("text/plain", this.pickedMatchId);
        });
      });
      this.root.querySelectorAll("[data-drop]").forEach((zone) => {
        const tryMatch = (dragId) => {
          const dropId = zone.getAttribute("data-drop");
          if (dragId && dragId === dropId) {
            const matched = { ...(act.response?.matched || {}), [dropId]: true };
            act.response = { ...(act.response || {}), matched };
            if (Object.keys(matched).length >= 3) act.done = true;
            this.pickedMatchId = null;
            this.saveState();
            this.render();
          }
        };
        zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("over"); });
        zone.addEventListener("dragleave", () => zone.classList.remove("over"));
        zone.addEventListener("drop", (e) => {
          e.preventDefault();
          zone.classList.remove("over");
          tryMatch(e.dataTransfer?.getData("text/plain") || this.pickedMatchId);
        });
        zone.addEventListener("click", () => tryMatch(this.pickedMatchId));
      });
    }

    // Özet & Günlük
    document.getElementById("hjPrintJournal")?.addEventListener("click", () => {
      this.exportJournalPdf(this.state.lastJournal || this.buildJournalDataFromState());
    });
    document.getElementById("hjNewJourney")?.addEventListener("click", () => {
      this.state.screen = "home";
      this.state.journeyStarted = false;
      this.state.journeyCompleted = false;
      this.state.routeStops = [];
      this.state.activities = [];
      this.saveState();
      this.render();
    });
    this.root.querySelectorAll("[data-pdf-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-pdf-idx"));
        const j = this.getJournals()[idx];
        if (j) this.exportJournalPdf(j);
      });
    });
  }
};
