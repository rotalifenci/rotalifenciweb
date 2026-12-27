// ============================================================================
// EREN VE AYBÜKE İLE MİRASIN İZİNDE — VERİ, GÖREV, PASAPORT VE KAYIT YÖNETİCİSİ
// NOT: Kültürel Mirasa Duyarlılık Ölçeği, ön test, son test veya anket YOKTUR.
// Tüm görevler atlas bölümündeki doğrulanmış eser verileriyle eşleştirilir.
// ============================================================================

window.MIRAS_DEFAULT_ZONES = [
  { id: "divrigi", name: "Divriği Keşif Bölgesi", desc: "Kayalık dağlar, yamaç konakları, taş merdivenler ve kale silüeti" },
  { id: "merkez", name: "Sivas Merkez Keşif Bölgesi", desc: "Tarihî Kent Meydanı, medreseler, çarşılar ve geleneksel konaklar" },
  { id: "kopruler", name: "Tarihî Köprüler Bölgesi", desc: "Kızılırmak vadisi, akan nehir, söğüt ve kavak koruluğu" },
  { id: "kangal", name: "Han ve Kervansaray Bölgesi", desc: "Tarihî ticaret yolu, bozkır manzarası ve taş avlular" },
  { id: "konaklar", name: "Konaklar Bölgesi", desc: "Cumbalı konaklar, bahçe duvarları ve meyve ağaçlı mahalleler" },
  { id: "kaleler", name: "Kaleler Bölgesi", desc: "Kayalık tepeler, sur kalıntıları ve panoramik Sivas manzarası" },
  { id: "diger", name: "İlçeler & Kültür Rotası", desc: "Yıldızeli, Altınyayla ve Gürün tarihî durakları" }
];

// IndexedDB — Yüklenen büyük .glb modellerini ve ses dosyalarını kalıcı saklar
window.MirasAssetDB = {
  DB_NAME: "SivasMiras3DAssetsDB",
  STORE_NAME: "assets",
  _dbPromise: null,

  open() {
    if (this._dbPromise) return this._dbPromise;
    this._dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB desteklenmiyor"));
        return;
      }
      const req = indexedDB.open(this.DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(this.STORE_NAME)) {
          db.createObjectStore(this.STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this._dbPromise;
  },

  async saveBlob(key, blobOrFile) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.STORE_NAME, "readwrite");
      tx.objectStore(this.STORE_NAME).put(blobOrFile, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  },

  async getBlob(key) {
    try {
      const db = await this.open();
      return await new Promise((resolve) => {
        const tx = db.transaction(this.STORE_NAME, "readonly");
        const req = tx.objectStore(this.STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      return null;
    }
  },

  async deleteBlob(key) {
    try {
      const db = await this.open();
      return await new Promise((resolve) => {
        const tx = db.transaction(this.STORE_NAME, "readwrite");
        tx.objectStore(this.STORE_NAME).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {
      return false;
    }
  }
};

window.MirasWorldData = {
  STATE_KEY: "sivas_miras_3d_progress_v2",
  CONFIG_KEY: "sivas_miras_3d_world_config_v4",

  normalizeModelUrl(url) {
    const u = String(url || "").trim();
    if (!u) return "";
    if (u.startsWith("/models/")) return u.slice(1); // '/models/x.glb' -> 'models/x.glb'
    return u;
  },

  // Varsayılan karakter bilgileri (görev/yetenek/içerik %100 aynı; yalnızca görünüm, ad ve ses farklıdır)
  characters: {
    eren: {
      id: "eren",
      name: "Eren",
      role: "Kültürel Miras Kâşifi",
      defaultGlb: "models/eren_animated.glb?v=31",
      fallbackGlb: "models/eren.glb?v=25",
      greeting: "Merhaba! Ben Eren. Atlas bölümünde öğrendiğimiz tarihî eserleri şimdi üç boyutlu meydanda birlikte keşfedelim."
    },
    aybuke: {
      id: "aybuke",
      name: "Aybüke",
      role: "Kültürel Miras Kâşifi",
      defaultGlb: "models/aybuke_animated.glb?v=31",
      fallbackGlb: "models/aybuke.glb?v=25",
      greeting: "Merhaba! Ben Aybüke. Atlas bölümünde öğrendiğimiz tarihî eserleri şimdi üç boyutlu meydanda birlikte keşfedelim."
    }
  },

  // Eser bazlı varsayılan konumlar (Sivas Merkez Meydanı — eğitim amaçlı temsili gezi düzeni)
  buildDefaultStops() {
    const mons = window.SIVAS_MONUMENTS || [];
    const merkezFeatured = [
      { id: "cifte-minareli-medrese", x: 0, z: -20, rotY: 0, scale: 1.0, order: 1, zone: "merkez" },
      { id: "sifaiye-medresesi", x: 22, z: -12, rotY: -Math.PI / 5, scale: 1.0, order: 2, zone: "merkez" },
      { id: "buruciye-medresesi", x: -22, z: -12, rotY: Math.PI / 5, scale: 1.0, order: 3, zone: "merkez" },
      { id: "sivas-ulu-camii", x: 24, z: 14, rotY: -Math.PI * 0.7, scale: 1.0, order: 4, zone: "merkez" },
      { id: "gok-medrese", x: -24, z: 14, rotY: Math.PI * 0.7, scale: 1.0, order: 5, zone: "merkez" },
      { id: "kale-camii", x: 0, z: 26, rotY: Math.PI, scale: 1.0, order: 6, zone: "merkez" }
    ];

    const stops = [];
    merkezFeatured.forEach((f) => {
      const m = mons.find((x) => x.id === f.id);
      if (m) stops.push(this._makeStopObj(m, f));
    });

    // Diğer ilçeler ve tematik bölgelerden öne çıkan duraklar
    const otherSpots = [
      // 1) Divriği Keşif Bölgesi (Öncelikli bölge!)
      { id: "divrigi-ulu-camii", x: 0, z: -15, rotY: 0, scale: 1.0, order: 1, zone: "divrigi" },
      { id: "divrigi-kalesi-mescidi", x: 19, z: -6, rotY: -0.55, scale: 1.0, order: 2, zone: "divrigi" },
      { id: "ayanaga-konagi", x: -16, z: 3, rotY: 0.45, scale: 1.0, order: 3, zone: "divrigi" },
      { id: "muhurdarzade-konagi", x: 16, z: 9, rotY: -0.45, scale: 1.0, order: 4, zone: "divrigi" },
      // 2) Tarihî Köprüler Bölgesi
      { id: "egri-kopru", x: 0, z: -12, rotY: 0, scale: 1.0, order: 1, zone: "kopruler" },
      { id: "kesik-kopru", x: -18, z: -10, rotY: 0.35, scale: 1.0, order: 2, zone: "kopruler" },
      { id: "halil-rifat-pasa-koprusu", x: 18, z: -10, rotY: -0.35, scale: 1.0, order: 3, zone: "kopruler" },
      // 3) Han ve Kervansaray Bölgesi
      { id: "alacahan-kervansarayi", x: 0, z: -16, rotY: 0, scale: 1.0, order: 1, zone: "kangal" },
      { id: "tashan", x: -18, z: -6, rotY: 0.5, scale: 1.0, order: 2, zone: "kangal" },
      { id: "behram-pasa-hani", x: 18, z: -6, rotY: -0.5, scale: 1.0, order: 3, zone: "kangal" },
      { id: "alacahan-camii", x: 15, z: 8, rotY: -0.4, scale: 1.0, order: 4, zone: "kangal" },
      // 4) Konaklar Bölgesi
      { id: "susamislar-konagi", x: 0, z: -16, rotY: 0, scale: 1.0, order: 1, zone: "konaklar" },
      { id: "inonu-konagi", x: -15, z: -8, rotY: 0.45, scale: 1.0, order: 2, zone: "konaklar" },
      { id: "akaylar-konagi", x: 15, z: -8, rotY: -0.45, scale: 1.0, order: 3, zone: "konaklar" },
      { id: "yesil-konak", x: -15, z: 7, rotY: 0.55, scale: 1.0, order: 4, zone: "konaklar" },
      { id: "abdi-aga-konagi", x: 15, z: 7, rotY: -0.55, scale: 1.0, order: 5, zone: "konaklar" },
      // 5) Kaleler Bölgesi
      { id: "divrigi-kalesi-mescidi", x: 0, z: -15, rotY: 0, scale: 1.0, order: 1, zone: "kaleler" },
      { id: "kale-camii", x: -15, z: -5, rotY: 0.4, scale: 1.0, order: 2, zone: "kaleler" },
      { id: "abdulvahabi-gazi-turbesi", x: 15, z: -5, rotY: -0.4, scale: 1.0, order: 3, zone: "kaleler" },
      // 6) İlçeler & Kültür Rotası
      { id: "mihrali-bey-konagi", x: -14, z: -11, rotY: 0.4, scale: 1.0, order: 1, zone: "diger" },
      { id: "kemankes-kara-mustafa-pasa-camii", x: 14, z: -11, rotY: -0.4, scale: 1.0, order: 2, zone: "diger" },
      { id: "altinyayla-merkez-camii", x: 0, z: -16, rotY: 0, scale: 1.0, order: 3, zone: "diger" },
      { id: "somuncu-baba-degirmeni", x: 0, z: 12, rotY: Math.PI, scale: 1.0, order: 4, zone: "diger" },
      { id: "sivas-arkeoloji-muzesi", x: -16, z: 10, rotY: Math.PI * 0.72, scale: 1.0, order: 5, zone: "diger" }
    ];
    otherSpots.forEach((f) => {
      const m = mons.find((x) => x.id === f.id);
      if (m) stops.push(this._makeStopObj(m, f));
    });

    return stops;
  },

  _makeStopObj(m, layout) {
    const builtInGlb = {
      "cifte-minareli-medrese": "models/sivas/02-cifte-minareli-medrese/model.glb?v=1",
      "divrigi-ulu-camii": "models/sivas/01-divrigi-ulu-camii/model.glb?v=2",
      "sivas-ulu-camii": "models/sivas/03-sivas-ulu-camii/model.glb?v=1",
      "alacahan-kervansarayi": "models/sivas/18-alacahan-kervansarayi/model.glb?v=1",
      "sivas-arkeoloji-muzesi": "models/sivas/10-sivas-arkeoloji-muzesi/model.glb?v=1"
    };
    const defaultGlb = builtInGlb[m.id] || this.normalizeModelUrl(m.glbUrl || "");
    const rawHotspots = (m.hotspots && m.hotspots.length ? m.hotspots : [
      {
        id: `${m.id}-tackapi`,
        name: "Taçkapı ve Giriş Cephesi",
        desc: m.digitalTablet?.architecturalFeatures || `${m.name} yapısının giriş cephesi ve mimari özellikleri.`,
        normPos: [0, 0.36, 0.48],
        kind: "evidence"
      },
      {
        id: `${m.id}-kitabe`,
        name: "Kitabe / Tarihsel Kanıt",
        desc: m.realInscription?.meaning || `${m.name} yapısının bilinen inşa tarihi: ${m.buildYear || "Kaynakta belirtilmemiş"}.`,
        normPos: [0, 0.56, 0.49],
        kind: "inscription"
      },
      {
        id: `${m.id}-ust-yapi`,
        name: "Üst Yapı ve Silüet",
        desc: `${m.name} yapısının dönemin mimari özelliklerini yansıtan üst yapı unsurları.`,
        normPos: [-0.22, 0.8, 0.16],
        kind: "detail"
      }
    ]).map((hs, idx) => ({
      id: hs.id || `${m.id}-hs-${idx}`,
      name: hs.name || "Mimari Bölüm",
      desc: hs.desc || "",
      normPos: hs.normPos || [idx === 0 ? 0 : (idx % 2 === 0 ? 0.28 : -0.28), idx === 1 ? 0.72 : 0.38, 0.42],
      img: hs.img || m.image || "",
      audioUrl: hs.audioUrl || "",
      source: hs.source || (m.sources && m.sources[0]) || "Atlas Araştırma Verisi",
      atlasPage: hs.atlasPage || m.atlasPage || "Tarihi Eserler Atlası",
      kind: hs.kind || (idx === 0 ? "evidence" : "detail")
    }));

    const periodText = m.period || "Anadolu Türk-İslam Dönemi";
    const quests = [
      {
        id: `${m.id}-q-evidence`,
        goalType: "tanima",
        type: "find_hotspot",
        targetHotspotId: rawHotspots[0].id,
        title: "Tarihsel Kanıtı Bul",
        prompt: `${m.name} üzerinde dönemi ve inşa bilgisini yansıtan '${rawHotspots[0].name}' noktasını incele.`,
        hints: [
          "Yapının ön cephesine yaklaş ve 'Eseri İncele' moduna geç.",
          `${rawHotspots[0].name} genellikle giriş ekseni üzerinde yer alır.`,
          `İpucu: 1 numaralı etkileşim noktasına tıkla (${m.buildYear || "inşa tarihi"} bilgisini burada bulabilirsin).`
        ]
      },
      {
        id: `${m.id}-q-period`,
        goalType: "deger",
        type: "period_match",
        title: "Hangi Döneme Ait?",
        prompt: `Atlas bölümündeki bilgilere göre ${m.name} hangi tarihî döneme/medeniyete aittir?`,
        options: this._buildPeriodOptions(periodText),
        answer: periodText,
        hints: [
          "Atlas bölümünde yapının banisini ve inşa yılını hatırla.",
          `Bu eser ${m.buildYear || "1900 öncesi"} döneminde inşa edilmiştir.`,
          `Doğru dönem: ${periodText}.`
        ]
      },
      {
        id: `${m.id}-q-protect`,
        goalType: "koruma",
        type: "scenario",
        title: "Kültürel Mirası Koru",
        prompt: `${m.name} gezisi sırasında taş yüzeylere isim yazmak isteyen bir ziyaretçi görürsen en doğru davranış hangisidir?`,
        options: [
          "Nazikçe uyararak tarihî taşlara zarar verilmemesi gerektiğini açıklamak ve gerekirse görevliyi bilgilendirmek.",
          "Tarihî eser eski olduğu için küçük çiziklerin sorun olmayacağını düşünmek.",
          "Arkadaşının fotoğrafını çekip paylaşmakla yetinmek."
        ],
        answerIndex: 0,
        hints: [
          "Kültürel miras tüm toplumun ortak emanetidir.",
          "Sorumlu ziyaretçi önce nazikçe bilgilendirir, sonra koruma görevlilerine haber verir.",
          "Doğru seçenek ilk seçenektir: nazik uyarı ve görevli bilgilendirmesi."
        ]
      }
    ];

    return {
      id: m.id,
      monumentId: m.id,
      name: m.name,
      district: m.district || "Merkez",
      period: periodText,
      buildYear: m.buildYear || "1900 öncesi",
      type: m.type || "Tarihî Yapı",
      zone: layout.zone || "merkez",
      order: layout.order || 1,
      x: layout.x,
      y: layout.y || 0,
      z: layout.z,
      rotY: layout.rotY || 0,
      scale: layout.scale || 1.0,
      glbUrl: defaultGlb,
      image: m.image || "",
      summary: m.summary || m.digitalTablet?.historicalImportance || "",
      sources: m.sources || ["Sivas Kültürel Miras Atlası"],
      atlasPage: m.atlasPage || "Tarihi Eserler Atlası",
      hotspots: rawHotspots,
      quests,
      guideLines: {
        approach: `Bu yapıyı atlas bölümünde incelemiştik. Şimdi ${m.name} eserine yakından bakalım.`,
        detail: `Taçkapı ve taş süslemeleri fark ettin mi? İncelemek için 'E' tuşuna veya 'Eseri İncele' butonuna basabilirsin.`,
        complete: `Harika! ${m.name} durağındaki keşif mührünü pasaportuna ekledik.`
      },
      published: true
    };
  },

  _buildPeriodOptions(correct) {
    const pool = [
      "Anadolu Selçuklu Devleti",
      "İlhanlı Dönemi",
      "Mengücekliler Beyliği",
      "Osmanlı İmparatorluğu",
      "Beylikler Dönemi"
    ];
    const opts = [correct];
    for (const p of pool) {
      if (opts.length >= 3) break;
      if (!p.toLowerCase().includes(String(correct).toLowerCase()) && !String(correct).toLowerCase().includes(p.toLowerCase())) {
        opts.push(p);
      }
    }
    return opts;
  },

  loadConfig() {
    try {
      const raw = localStorage.getItem(this.CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.stops) && parsed.stops.length > 0) {
          return parsed;
        }
      }
    } catch (_) {}
    return {
      envGlbUrl: "",
      stops: this.buildDefaultStops(),
      customGuideSpeech: {}
    };
  },

  saveConfig(cfg) {
    try {
      localStorage.setItem(this.CONFIG_KEY, JSON.stringify(cfg));
      return true;
    } catch (_) {
      return false;
    }
  },

  loadProgress() {
    const fallback = {
      character: null, // 'eren' | 'aybuke'
      mode: "guided",  // 'guided' | 'free'
      zone: "divrigi",
      pos: { x: 0, z: 4.0 },
      visitedStops: [],
      inspectedHotspots: [],
      completedQuests: [],
      earnedStamps: [],
      collectedEvidence: [],
      protectionNotes: [],
      quality: "auto",
      muted: false,
      updatedAt: null
    };
    try {
      const raw = localStorage.getItem(this.STATE_KEY);
      if (raw) return { ...fallback, ...JSON.parse(raw) };
    } catch (_) {}
    return fallback;
  },

  saveProgress(state) {
    try {
      state.updatedAt = new Date().toISOString();
      localStorage.setItem(this.STATE_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  },

  downloadPassportHTML(state, cfg) {
    const charName = state.character === "aybuke" ? "Aybüke" : "Eren";
    const visited = (cfg.stops || []).filter((s) => state.visitedStops.includes(s.id));
    const stampsHtml = visited.length
      ? visited.map((s) => `
        <div class="card">
          <div class="stamp">MÜHÜR ✓</div>
          <h3>${s.name}</h3>
          <p><strong>İlçe:</strong> ${s.district} &bull; <strong>Dönem:</strong> ${s.period}</p>
          <p>${s.summary || ""}</p>
        </div>`).join("")
      : `<p>Henüz ziyaret edilen durak kaydı bulunmuyor.</p>`;

    const notesHtml = (state.protectionNotes || []).length
      ? `<ul>${state.protectionNotes.map((n) => `<li>${n}</li>`).join("")}</ul>`
      : `<p>Henüz koruma önerisi eklenmedi.</p>`;

    const evidenceHtml = (state.collectedEvidence || []).length
      ? `<ul>${state.collectedEvidence.map((n) => `<li>${n}</li>`).join("")}</ul>`
      : `<p>Henüz kaydedilen tarihsel kanıt bulunmuyor.</p>`;

    const doc = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<title>Dijital Kültürel Miras Pasaportu — ${charName}</title>
<style>
  body { font-family: Arial, sans-serif; background:#f8fafc; color:#0f172a; max-width:860px; margin:24px auto; padding:24px; }
  .header { background:#c8102e; color:#fff; padding:22px 26px; border-radius:14px; margin-bottom:20px; }
  .header h1 { margin:0 0 6px; font-size:24px; }
  .meta { display:flex; gap:18px; flex-wrap:wrap; font-size:14px; margin-bottom:18px; background:#fff; padding:14px 18px; border-radius:12px; border:1px solid #e2e8f0; }
  .grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
  .card { background:#fff; border:1px solid #cbd5e1; border-left:5px solid #d97706; border-radius:12px; padding:14px; position:relative; }
  .stamp { position:absolute; top:10px; right:10px; background:#dcfce7; color:#166534; font-size:11px; font-weight:800; padding:3px 8px; border-radius:99px; }
  .section { background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:16px 20px; margin-top:16px; }
  .note { margin-top:20px; font-size:12px; color:#64748b; text-align:center; }
</style>
</head>
<body>
  <div class="header">
    <h1>Dijital Kültürel Miras Pasaportu</h1>
    <div>Eren ve Aybüke ile Mirasın İzinde — Sivas Kültürel Miras Atlası (TÜBİTAK 2204-B)</div>
  </div>
  <div class="meta">
    <div><strong>Seçilen Rehber:</strong> ${charName}</div>
    <div><strong>Ziyaret Edilen Eser:</strong> ${state.visitedStops.length} / ${(cfg.stops || []).length}</div>
    <div><strong>İncelenen Nokta:</strong> ${state.inspectedHotspots.length}</div>
    <div><strong>Tamamlanan Görev:</strong> ${state.completedQuests.length}</div>
    <div><strong>Keşif Mührü:</strong> ${state.earnedStamps.length}</div>
  </div>
  <h2>Ziyaret Edilen Tarihî Eserler ve Keşif Mühürleri</h2>
  <div class="grid">${stampsHtml}</div>
  <div class="section"><h2>Bulunan Tarihsel Kanıtlar</h2>${evidenceHtml}</div>
  <div class="section"><h2>Kültürel Miras Koruma Önerilerim</h2>${notesHtml}</div>
  <p class="note">Bu belge öğrencinin 3B gezi sürecinde oluşturduğu kişisel öğrenme ürünüdür. Bir bilimsel ölçme aracı veya sınav değildir.</p>
</body>
</html>`;

    const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kulturel-miras-pasaportu-${state.character || "ogrenci"}.html`;
    a.click();
  }
};
