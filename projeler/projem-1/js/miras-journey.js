// ============================================================================
// MİRASIN İZİNDE – SİVAS'IN GENÇ KÂŞİFLERİ (TÜBİTAK 2204-B)
// 39 Eser • 117 Temel Görev (Keşfet / Değerini Fark Et / Mirası Koru) •
// Dinamik Kategori & Süre Seçimi • Aynı Tür Rota Oluşturucu •
// 39 Mühür • Rozetler • Pasaport • A4 Yatay Türkçe Sertifika
// NOT: Kültürel Mirasa Duyarlılık Ölçeği, ön test, son test veya anket YOKTUR.
// ============================================================================

window.MirasJourney = {
  STATE_KEY: "sivas_miras_journey_v1",

  // Hazır Süre Seçenekleri (Manuel Süre / Otomatik Süre)
  PRESET_MINUTES: [10, 20, 30, 40, 60, 80, 120],

  // 5 Gezi Süresi Ön Ayarı (Eski uyumluluk için korunur)
  DURATIONS: [
    { minutes: 20, stops: 4, quests: 12, level: "Yeni Kâşif" },
    { minutes: 30, stops: 6, quests: 18, level: "Meraklı Kâşif" },
    { minutes: 40, stops: 8, quests: 24, level: "Miras Araştırmacısı" },
    { minutes: 60, stops: 12, quests: 36, level: "Miras Uzmanı" },
    { minutes: 80, stops: 16, quests: 48, level: "Miras Koruyucusu" }
  ],

  // 7 Kilometre Taşı Rozeti (Görev tamamlama başarısını temsil eder — tutum puanı değildir)
  MILESTONE_BADGES: [
    { id: "ilk-adim", need: 1, name: "İlk Adım", icon: "fa-shoe-prints", desc: "İlk tarihî eseri keşfettin." },
    { id: "merakli-kasif", need: 5, name: "Meraklı Kâşif", icon: "fa-compass", desc: "5 benzersiz eseri tamamladın." },
    { id: "tarih-dedektifi", need: 10, name: "Tarih Dedektifi", icon: "fa-magnifying-glass", desc: "10 benzersiz eseri tamamladın." },
    { id: "kultur-elcisi", need: 15, name: "Kültür Elçisi", icon: "fa-landmark", desc: "15 benzersiz eseri tamamladın." },
    { id: "miras-dostu", need: 20, name: "Miras Dostu", icon: "fa-heart", desc: "20 benzersiz eseri tamamladın." },
    { id: "sivas-uzmani", need: 30, name: "Sivas Uzmanı", icon: "fa-award", desc: "30 benzersiz eseri tamamladın." },
    { id: "miras-koruyucusu", need: 38, name: "Miras Koruyucusu", icon: "fa-shield-halved", desc: "38 eserin ve 114 görevin tamamını bitirdin!" }
  ],

  CATEGORY_META: {
    "Cami ve Mescit": { title: "Cami ve Mescitlerin İzinde", desc: "Sivas'ın Selçuklu, Mengücekli ve Osmanlı cami ve mescit mirası.", icon: "fa-mosque" },
    "Medrese": { title: "Medreselerin İzinde", desc: "Bilim ve eğitim tarihimizin taş işçiliğiyle süslü merkezleri.", icon: "fa-book-open" },
    "Külliye": { title: "Külliyelerin İzinde", desc: "Birbirini tamamlayan tarihî yapı toplulukları.", icon: "fa-landmark-dome" },
    "Köprü": { title: "Tarihî Köprülerin İzinde", desc: "Kızılırmak ve kervan yolları üzerindeki tarihî köprüler.", icon: "fa-bridge" },
    "Han ve Kervansaray": { title: "Han ve Kervansarayların İzinde", desc: "Ticaret yollarının tarihî konaklama durakları.", icon: "fa-archway" },
    "Hamam": { title: "Tarihî Hamamların İzinde", desc: "Sosyal yaşam ve temizlik kültürünün taş yapıları.", icon: "fa-water" },
    "Türbe ve Kümbet": { title: "Türbe ve Kümbetlerin İzinde", desc: "Tarihî şahsiyetlere ait anıtsal türbe ve kümbetler.", icon: "fa-monument" },
    "Konak": { title: "Tarihî Konakların İzinde", desc: "Sivas'ın sivil mimari mirası ve geleneksel yaşam alanları.", icon: "fa-house-chimney" },
    "Müze": { title: "Tarihî Müzelerin İzinde", desc: "Millî Mücadele ve kültür tarihini koruyan müze yapıları.", icon: "fa-building-columns" },
    "İdari Yapı": { title: "İdari Yapıların İzinde", desc: "Devlet işlerinin yürütüldüğü tarihî kamu yapıları.", icon: "fa-landmark-flag" }
  },

  state: {
    selectedCategories: ["Medrese"],
    timeMode: "auto", // "auto" | "manual"
    durationMinutes: 15,
    recommendedMinutes: 15,
    routeStopIds: [],
    routeStarted: false,
    remainingSeconds: 900,
    endTimestampMs: 0,
    timerPaused: false,
    timerEndedShown: false,
    warn5Shown: false,
    warn1Shown: false,
    teacherLocked: false,
    activeRouteName: "Medreselerin İzinde",
    completedCategories: [],
    journalNotes: {},
    answeredCount: 0,
    correctCount: 0,
    wrongCount: 0
  },

  // Eser başına düşen süreye göre dinamik soru sayısı:
  // [0, 2) -> 1 | [2, 4) -> 2 | [4, 6) -> 3 | [6, 8) -> 4 | [8, ∞) -> 5
  calcQuestionsPerStop(totalMinutes, stopCount) {
    if (!stopCount || stopCount <= 0) return { minPerStop: 0, qPerStop: 0, isShort: false };
    const m = totalMinutes / stopCount;
    let q = 5;
    if (m < 2) q = 1;
    else if (m < 4) q = 2;
    else if (m < 6) q = 3;
    else if (m < 8) q = 4;
    return { minPerStop: m, qPerStop: q, isShort: m < 2 };
  },

  formatClock(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (totalSec >= 3600) {
      return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  },

  loadState() {
    try {
      const raw = localStorage.getItem(this.STATE_KEY);
      if (raw) Object.assign(this.state, JSON.parse(raw));
    } catch (_) {}
    return this.state;
  },

  saveState() {
    try {
      localStorage.setItem(this.STATE_KEY, JSON.stringify(this.state));
    } catch (_) {}
  },

  getMonumentTypeList(m) {
    if (window.SivasApp && typeof window.SivasApp.getMonumentTypeTokens === "function") {
      return window.SivasApp.getMonumentTypeTokens(m);
    }
    const raw = String(m.type || "").toLowerCase();
    const out = [];
    if (raw.includes("cami") || raw.includes("mescit")) out.push("Cami");
    if (raw.includes("medrese")) out.push("Medrese");
    if (raw.includes("darüşşifa")) out.push("Darüşşifa");
    if (raw.includes("köprü")) out.push("Köprü");
    if (raw.includes("kale")) out.push("Kale");
    if (raw.includes("han") || raw.includes("kervansaray")) out.push("Han / Kervansaray");
    if (raw.includes("hamam")) out.push("Hamam");
    if (raw.includes("türbe")) out.push("Türbe");
    if (raw.includes("kümbet")) out.push("Kümbet");
    if (raw.includes("konak")) out.push("Konak");
    if (raw.includes("müze")) out.push("Müze");
    if (raw.includes("idari")) out.push("İdari Yapı");
    return out.length ? out : ["Diğer"];
  },

  getCategories(completedIds = []) {
    const mons = window.SIVAS_MONUMENTS || [];
    const map = new Map();
    mons.forEach((m) => {
      this.getMonumentTypeList(m).forEach((t) => {
        if (!map.has(t)) map.set(t, []);
        map.get(t).push(m);
      });
    });

    const list = [];
    map.forEach((items, key) => {
      const meta = this.CATEGORY_META[key] || { title: `${key} İzinde`, desc: `${key} türündeki tarihî eserler.`, icon: "fa-landmark" };
      const done = items.filter((m) => completedIds.includes(m.id)).length;
      list.push({
        key,
        title: meta.title,
        desc: meta.desc,
        icon: meta.icon,
        total: items.length,
        done,
        thumb: items[0]?.thumbnail || "",
        items
      });
    });
    list.sort((a, b) => b.total - a.total);
    list.push({
      key: "ALL",
      title: "Tüm Tarihî Eserler",
      desc: "38 tarihî eserin tamamını türlerine göre gruplanmış keşfet.",
      icon: "fa-globe",
      total: mons.length,
      done: mons.filter((m) => completedIds.includes(m.id)).length,
      thumb: mons[0]?.thumbnail || "",
      items: mons
    });
    return list;
  },

  // Aynı türdeki eserleri art arda sırala, tekrarlama, tüm seçili benzersiz eserleri koru
  buildRoute(selectedCats, durationMinutes, visitedIds = []) {
    const mons = window.SIVAS_MONUMENTS || [];
    const catsToUse = selectedCats.includes("ALL")
      ? Array.from(new Set(mons.flatMap((m) => this.getMonumentTypeList(m))))
      : selectedCats;

    const used = new Set();
    const ordered = [];
    catsToUse.forEach((cat) => {
      const group = mons.filter((m) => this.getMonumentTypeList(m).includes(cat) && !used.has(m.id));
      // Ziyaret edilmemişlere öncelik ver, sonra ilçe/ad sırası
      group.sort((a, b) => {
        const va = visitedIds.includes(a.id) ? 1 : 0;
        const vb = visitedIds.includes(b.id) ? 1 : 0;
        if (va !== vb) return va - vb;
        return String(a.district || "").localeCompare(String(b.district || ""), "tr");
      });
      group.forEach((m) => {
        if (!used.has(m.id)) {
          used.add(m.id);
          ordered.push(m);
        }
      });
    });

    const audioMode = this.getAudioModeForDuration(durationMinutes || ordered.length * 5);
    // Ulaşım (1.0 dk) + gerçek seslendirme süresi + inceleme/gözlem + soru/geçiş süresi
    let totalSec = 0;
    ordered.forEach((m) => {
      const rich = window.ESERLER_ICERIK && window.ESERLER_ICERIK[m.id];
      const audioSec = rich
        ? (audioMode === "detayli" ? (rich.detayliSesSuresi || 75) : (rich.kisaSesSuresi || 32))
        : (audioMode === "detayli" ? 75 : 32);
      const travelSec = 60;
      const inspectSec = audioMode === "detayli" ? 90 : 50;
      const obsSec = audioMode === "detayli" ? 60 : 35;
      const questSec = 60;
      totalSec += travelSec + audioSec + inspectSec + obsSec + questSec;
    });
    const recommendedMinutes = ordered.length ? Math.max(5, Math.ceil(totalSec / 60)) : 0;
    const effectiveMinutes = (this.state.timeMode === "manual" && Number(durationMinutes) > 0)
      ? Number(durationMinutes)
      : recommendedMinutes;
    const dyn = this.calcQuestionsPerStop(effectiveMinutes, ordered.length);

    return {
      stops: ordered,
      recommendedMinutes,
      selectedMinutes: effectiveMinutes,
      audioMode,
      minPerStop: dyn.minPerStop,
      questionsPerStop: dyn.qPerStop,
      totalTasks: ordered.length * dyn.qPerStop,
      estimatedMinutes: recommendedMinutes,
      isShort: dyn.isShort
    };
  },

  // Seçilen gezi süresine göre önerilen sesli rehber modu
  getAudioModeForDuration(totalMinutes) {
    const mins = Number(totalMinutes) || 20;
    if (mins <= 30) return "kisa";
    if (mins >= 60) return "detayli";
    return "karma";
  },

  // 38 eserin her biri için zamana duyarlı doğrulanmış soru havuzu (tekrarsız)
  getQuestsForMonument(m, count = null) {
    const rich = window.ESERLER_ICERIK && window.ESERLER_ICERIK[m.id];
    if (rich && Array.isArray(rich.sorular) && rich.sorular.length > 0) {
      const dynRich = this.calcQuestionsPerStop(this.state.durationMinutes || 20, this.state.routeStopIds.length || 4);
      const lim = count !== null ? count : Math.max(1, Math.min(rich.sorular.length, dynRich.qPerStop || 3));
      return rich.sorular.slice(0, lim);
    }
    const id = m.id;
    const isGok = id === "gok-medrese";
    const purposeOpt = isGok ? "Eğitim" : (m.type || "Kültürel ve toplumsal hizmet");
    const distractors = ["Ticaret", "Savunma", "Konaklama"].filter((d) => d !== purposeOpt).slice(0, 3);
    const q1Options = isGok ? ["Ticaret", "Eğitim", "Savunma", "Konaklama"] : [purposeOpt, ...distractors];
    const q1Answer = isGok ? 1 : 0;

    const pool = [
      {
        id: `${id}-q1-kesfet`,
        category: "kesfet",
        categoryLabel: "1. Görsel & Tanıma",
        type: "quiz",
        title: "Keşfet: Yapıyı Tanı",
        prompt: isGok
          ? "Gök Medrese geçmişte hangi amaçla kullanılmıştır?"
          : `${m.name} hangi temel işlev ve yapı türüyle öne çıkar?`,
        options: q1Options,
        answerIndex: q1Answer,
        hints: [
          isGok ? "Mavi renkli süslemeleri bulmak için yapının üst bölümlerini dikkatlice incele." : `${m.name} yapısının giriş cephesini ve atlas kartını incele.`,
          `${m.name}: ${m.period || "Anadolu Türk-İslam dönemi"} — ${m.type || "tarihî yapı"}.`
        ],
        explanation: `${m.name}, ${m.period || "tarihî"} döneminde ${m.type || "kültürel miras yapısı"} olarak inşa edilmiştir.`
      },
      {
        id: `${id}-q2-deger`,
        category: "deger",
        categoryLabel: "2. Değerini Fark Et",
        type: "quiz",
        title: "Değerini Fark Et",
        prompt: `${m.name}'nin günümüze ulaşması neden önemlidir?`,
        options: [
          "Yalnızca fotoğraf çekmek için",
          "Geçmişteki yaşamı, sanatı ve kültürü tanımamızı sağladığı için",
          "Yeni binaların yapılmasını engellediği için",
          "Sadece büyük olduğu için"
        ],
        answerIndex: 1,
        hints: [
          "Tarihî yapıların geçmiş kuşaklarla bugünümüz arasında kurduğu bağı düşün.",
          "Kültürel mirasımız tarihî kimliğimizi ve ortak hafızamızı taşır."
        ],
        explanation: `${m.name}, Sivas'ın ve ülkemizin ortak kültürel hafızasını gelecek nesillere taşıyan önemli bir mirastır.`
      },
      {
        id: `${id}-q3-koru`,
        category: "koru",
        categoryLabel: "3. Mirası Koru",
        type: "scenario",
        title: "Mirası Koru",
        prompt: `Bir arkadaşın ${m.name} yapısının tarihî duvarına adını yazmak istiyor. Nasıl davranırsın?`,
        options: [
          "Nazikçe uyarır ve gerekirse görevliye haber veririm.",
          "Ben de kendi adımı küçükçe yazarım.",
          "Hiçbir şey söylemeden oradan uzaklaşırım."
        ],
        answerIndex: 0,
        outcomes: [
          "Harika bir sorumluluk örneği! Duvara yazı yazmak tarihî taşa kalıcı zarar verir; nazik uyarı ve görevliye bilgi vermek mirası korur.",
          "Duvara yazı yazmak tarihî dokuya geri dönülmez zarar verebilir. Bunun yerine korumaya yardımcı olmalıyız.",
          "Sessiz kalmak zararın devam etmesine neden olabilir. Nazikçe uyarmak daha koruyucu bir davranıştır."
        ],
        hints: [
          "Tarihî taşların yüzlerce yıllık olduğunu ve kolay onarılamadığını düşün.",
          "Hem nazik hem de koruyucu olan seçeneği işaretle."
        ],
        explanation: "Tarihî eserleri korumak her ziyaretçinin ortak sorumluluğudur."
      },
      {
        id: `${id}-q4-donem`,
        category: "tarih",
        categoryLabel: "4. Tarihî Bilgi & Mimari",
        type: "quiz",
        title: "Dönem ve Konum İncelemesi",
        prompt: `${m.name} hangi ilçemizde yer almaktadır?`,
        options: [
          m.district || "Merkez",
          ...( ["Merkez", "Divriği", "Kangal", "Ulaş", "Yıldızeli"].filter((d) => d !== (m.district || "Merkez")).slice(0, 3) )
        ],
        answerIndex: 0,
        hints: [
          "Sivas haritasındaki veya atlas kartındaki konum bilgisini hatırla.",
          `${m.name}, ${m.buildYear || "tarihî"} döneminde inşa edilmiştir.`
        ],
        explanation: `${m.name}, Sivas'ın ${m.district || "Merkez"} ilçesinde yer alır (${m.period || "tarihî dönem"}).`
      },
      {
        id: `${id}-q5-yorum`,
        category: "yorum",
        categoryLabel: "5. Karşılaştırma & Yorum",
        type: "quiz",
        title: "Karşılaştırma ve Yorum",
        prompt: `${m.name} gibi tarihî eserleri koruyup gelecek nesillere aktarmak için en uygun yaklaşım hangisidir?`,
        options: [
          "Aslına uygun bilimsel restorasyon ve bilinçli ziyaret",
          "Yapıların üzerine yeni beton ekler yapmak",
          "Ziyaretçilerin çevreyi kirletmesine göz yummak",
          "Eserlerin tarihî özelliklerini gizlemek"
        ],
        answerIndex: 0,
        hints: [
          "Özgün doku ve bilimsel koruma ilkelerini düşün.",
          "Hem bugün hem gelecek için sürdürülebilir koruma yolunu seç."
        ],
        explanation: "Aslına uygun restorasyon ve bilinçli ziyaret, kültürel mirası yaşatmanın en doğru yoludur."
      }
    ];

    const dyn = this.calcQuestionsPerStop(this.state.durationMinutes || 20, this.state.routeStopIds.length || 4);
    const limit = count !== null ? count : Math.max(1, Math.min(5, dyn.qPerStop || 3));
    return pool.slice(0, limit);
  },

  openTimeUpModal(progress, isEarly = false) {
    const body = document.getElementById("mwInfoModalBody");
    const title = document.getElementById("mwInfoModalTitle");
    if (!body || !title) return;
    title.textContent = isEarly ? "Gezi Özeti ve Sonuçlar" : "Keşif süren tamamlandı!";
    const routeIds = this.state.routeStopIds || [];
    const totalStops = routeIds.length || (window.SIVAS_MONUMENTS || []).length;
    const visited = (progress?.visitedStops || []).length;
    const unvisited = Math.max(0, totalStops - visited);
    const answered = this.state.answeredCount || (progress?.completedQuests || []).length;
    const correct = this.state.correctCount || (progress?.completedQuests || []).length;
    const wrong = this.state.wrongCount || 0;
    const pct = answered > 0 ? Math.round((correct / answered) * 100) : 0;
    const earned = this.getEarnedBadges(progress?.earnedStamps || []);

    body.innerHTML = `
      <div style="background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:14px;padding:14px;display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13.5px;margin-bottom:14px;">
        <div><strong>Toplam Gezi Süresi:</strong> ${this.state.durationMinutes} dk</div>
        <div><strong>Ziyaret Edilen Eser:</strong> ${visited}</div>
        <div><strong>Ziyaret Edilemeyen:</strong> ${unvisited}</div>
        <div><strong>Cevaplanan Soru:</strong> ${answered}</div>
        <div><strong>Doğru / Yanlış:</strong> <span style="color:#047857;">${correct} D</span> / <span style="color:#b91c1c;">${wrong} Y</span></div>
        <div><strong>Başarı Yüzdesi:</strong> %${pct}</div>
        <div><strong>Kazanılan Mühür:</strong> ${(progress?.earnedStamps || []).length}</div>
        <div><strong>Kazanılan Rozet:</strong> ${earned.length}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
        <button type="button" class="mw-pill-btn dark" id="mwTimeUpAdd5"><i class="fa-solid fa-plus"></i> Süre Ekle (+5 dk)</button>
        <button type="button" class="mw-pill-btn" id="mwTimeUpResults"><i class="fa-solid fa-passport"></i> Sonuçlarımı Gör</button>
        <button type="button" class="mw-pill-btn primary" id="mwTimeUpFinish"><i class="fa-solid fa-check"></i> Geziyi Tamamla</button>
      </div>
    `;
    document.getElementById("mwInfoModal").classList.add("open");
    document.getElementById("mwTimeUpAdd5")?.addEventListener("click", () => {
      this.addExtraSeconds(300);
      document.getElementById("mwInfoModal").classList.remove("open");
    });
    document.getElementById("mwTimeUpResults")?.addEventListener("click", () => {
      window.MirasWorldEngine?.openPassport();
    });
    document.getElementById("mwTimeUpFinish")?.addEventListener("click", () => {
      this.state.timerPaused = true;
      this.saveState();
      this.openCertificateModal(progress);
    });
  },

  addExtraSeconds(sec) {
    this.state.remainingSeconds = Math.max(0, (this.state.remainingSeconds || 0) + sec);
    this.state.durationMinutes = Math.max(1, Math.round(this.state.durationMinutes + sec / 60));
    this.state.endTimestampMs = Date.now() + this.state.remainingSeconds * 1000;
    this.state.timerPaused = false;
    this.state.timerEndedShown = false;
    if (this.state.remainingSeconds > 300) this.state.warn5Shown = false;
    if (this.state.remainingSeconds > 60) this.state.warn1Shown = false;
    this.saveState();
  },

  // Kazanılan rozetler (kilometre taşları + dinamik kategori rozetleri)
  getEarnedBadges(earnedStamps = []) {
    const mons = window.SIVAS_MONUMENTS || [];
    const earned = [];
    this.MILESTONE_BADGES.forEach((b) => {
      if (earnedStamps.length >= b.need) earned.push({ ...b, kind: "milestone" });
    });
    const cats = this.getCategories(earnedStamps).filter((c) => c.key !== "ALL");
    cats.forEach((c) => {
      if (c.total > 0 && c.done === c.total) {
        earned.push({
          id: `cat-${c.key}`,
          name: `${c.key} Kâşifi`,
          icon: c.icon,
          desc: `${c.key} türündeki tüm (${c.total}) eserleri keşfettin!`,
          kind: "category"
        });
      }
    });
    return earned;
  },

  // A4 Yatay Türkçe Yazdırılabilir/PDF Sertifika (Ad yalnızca cihazda girilir, DB'ye gönderilmez!)
  openCertificateModal(progress) {
    const body = document.getElementById("mwInfoModalBody");
    const title = document.getElementById("mwInfoModalTitle");
    if (!body || !title) return;
    const stamps = progress?.earnedStamps || [];
    const quests = progress?.completedQuests || [];
    const routeCount = this.state.routeStopIds.length || stamps.length || 4;
    const isGrand = stamps.length >= 38 && quests.length >= 114;
    title.textContent = isGrand ? "Sivas Kültürel Miras Koruyucusu Sertifikası" : "Sertifikalarım";

    const docNo = `SVS-2204B-${new Date().getFullYear()}-${String(stamps.length).padStart(2, "0")}${String(quests.length).padStart(3, "0")}`;
    const today = new Date().toLocaleDateString("tr-TR");
    const certTitle = isGrand
      ? "SİVAS KÜLTÜREL MİRAS KORUYUCUSU"
      : "SİVAS KÜLTÜREL MİRAS KÂŞİFİ – GÖREV TAMAMLAMA SERTİFİKASI";

    body.innerHTML = `
      <p style="font-size:13px;color:#475569;margin:0 0 10px;">
        Ad veya takma adınız <strong>yalnızca bu cihazda</strong> sertifika oluşturmak için kullanılır ve veri tabanına gönderilmez.
      </p>
      <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
        <input type="text" id="mwCertNameInput" placeholder="Adınız veya takma adınız..." value="Genç Kâşif" style="flex:1;min-width:200px;height:38px;padding:0 11px;border-radius:9px;border:1px solid #cbd5e1;" />
        <button type="button" class="mw-pill-btn primary" id="mwBtnPrintCert"><i class="fa-solid fa-print"></i> A4 Yatay PDF / Yazdır</button>
      </div>
      <div style="border:3px double #b45309;border-radius:14px;padding:18px;background:linear-gradient(155deg,#fffdf8,#f8f2e4);text-align:center;color:#0f172a;">
        <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:#b45309;">TÜBİTAK 2204-B PROJE İÇİ GÖREV TAMAMLAMA BELGESİ</div>
        <h3 style="margin:6px 0 8px;font-family:'Cinzel',serif;font-size:17px;color:#0b1628;">${certTitle}</h3>
        <p style="font-size:13px;line-height:1.5;margin:0 auto 10px;max-width:520px;">
          <strong id="mwCertNamePreview">Genç Kâşif</strong>, <em>Mirasın İzinde – Sivas'ın Genç Kâşifleri</em> kapsamında gerçekleştirilen sanal kültürel miras yolculuğunu tamamlayarak tarihî eserleri tanıma, kültürel değerlerini keşfetme ve korunmalarına yönelik görevleri başarıyla tamamlamıştır.
        </p>
        <div style="font-size:11.5px;color:#334155;font-weight:700;">
          Eser: ${stamps.length} / ${routeCount} • Görev: ${quests.length} / 117 • Tarih: ${today} • Belge No: ${docNo}
        </div>
        <div style="font-size:10px;color:#64748b;margin-top:8px;">
          Bu belge proje içi dijital görev tamamlama belgesidir; resmî TÜBİTAK onay veya başarı belgesi yerine geçmez.
        </div>
      </div>
    `;
    document.getElementById("mwInfoModal").classList.add("open");
    const inp = document.getElementById("mwCertNameInput");
    const prev = document.getElementById("mwCertNamePreview");
    inp?.addEventListener("input", () => { if (prev) prev.textContent = inp.value.trim() || "Genç Kâşif"; });
    document.getElementById("mwBtnPrintCert")?.addEventListener("click", () => {
      const name = (inp?.value || "Genç Kâşif").trim();
      const win = window.open("", "_blank", "width=1100,height=780");
      if (!win) { window.print(); return; }
      win.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>${certTitle}</title>
      <style>@page{size:A4 landscape;margin:14mm;}body{font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:0;background:#fff;display:flex;align-items:center;justify-content:center;min-height:92vh;}
      .cert{width:100%;max-width:980px;border:8px double #b45309;padding:42px 52px;text-align:center;background:#fffdf8;box-sizing:border-box;}
      .kicker{font-size:14px;font-weight:800;letter-spacing:2px;color:#b45309;margin-bottom:12px;}
      h1{font-size:28px;color:#0b1628;margin:0 0 20px;}
      .name{font-size:32px;font-weight:800;color:#c8102e;margin:10px 0 18px;}
      p{font-size:17px;line-height:1.6;color:#1e293b;max-width:780px;margin:0 auto 24px;}
      .meta{font-size:14px;font-weight:700;color:#334155;border-top:1px solid #cbd5e1;padding-top:14px;margin-top:18px;}
      .note{font-size:11px;color:#64748b;margin-top:12px;}</style></head>
      <body><div class="cert"><div class="kicker">MİRASIN İZİNDE – SİVAS'IN GENÇ KÂŞİFLERİ • PROJE İÇİ BELGE</div>
      <h1>${certTitle}</h1><div class="name">${name.replace(/</g, "&lt;")}</div>
      <p>Mirasın İzinde – Sivas'ın Genç Kâşifleri kapsamında gerçekleştirilen sanal kültürel miras yolculuğunu tamamlayarak tarihî eserleri tanıma, kültürel değerlerini keşfetme ve korunmalarına yönelik görevleri başarıyla tamamlamıştır.</p>
      <div class="meta">Tarih: ${today} &nbsp;|&nbsp; Mühür: ${stamps.length} &nbsp;|&nbsp; Görev: ${quests.length} / 117 &nbsp;|&nbsp; Belge No: ${docNo}</div>
      <div class="note">Bu belge proje içi görev tamamlama belgesidir; resmî TÜBİTAK onay veya başarı belgesi yerine geçmez.</div></div>
      <script>window.onload=function(){window.print();}</script></body></html>`);
      win.document.close();
    });
  },

  openBadgesModal(progress) {
    const body = document.getElementById("mwInfoModalBody");
    const title = document.getElementById("mwInfoModalTitle");
    if (!body || !title) return;
    title.textContent = "Kazandığım Rozetler";
    const stamps = progress?.earnedStamps || [];
    const earned = this.getEarnedBadges(stamps);
    const earnedIds = new Set(earned.map((b) => b.id));
    body.innerHTML = `
      <p style="font-size:13px;color:#475569;margin:0 0 12px;">
        Rozetler görev tamamlama başarısını temsil eder. Toplam <strong>${stamps.length}/39</strong> benzersiz eser mührü kazandın.
      </p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;">
        ${this.MILESTONE_BADGES.map((b) => {
          const ok = earnedIds.has(b.id);
          return `<div style="border:1.5px solid ${ok ? "#0d9488" : "#cbd5e1"};background:${ok ? "#f0fdfa" : "#f8fafc"};border-radius:12px;padding:11px;text-align:center;opacity:${ok ? "1" : "0.68"};">
            <i class="fa-solid ${b.icon}" style="font-size:22px;color:${ok ? "#0d9488" : "#94a3b8"};"></i>
            <div style="font-size:13px;font-weight:800;margin-top:5px;">${b.name}</div>
            <div style="font-size:11px;color:#475569;">${b.need} eser</div>
            <div style="font-size:10.5px;color:${ok ? "#047857" : "#64748b"};font-weight:700;margin-top:3px;">${ok ? "✓ Kazanıldı" : "Kilitli"}</div>
          </div>`;
        }).join("")}
      </div>
    `;
    document.getElementById("mwInfoModal").classList.add("open");
  },

  openTutorialModal() {
    const body = document.getElementById("mwInfoModalBody");
    const title = document.getElementById("mwInfoModalTitle");
    if (!body || !title) return;
    title.textContent = "Nasıl Oynanır? — Başlangıç Eğitimi";
    const isTouch = window.innerWidth < 1024 || navigator.maxTouchPoints > 1;
    body.innerHTML = `
      <div style="display:grid;gap:9px;font-size:13.5px;line-height:1.5;">
        <div style="padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <strong>1. Hareket (${isTouch ? "Dokunmatik" : "Klavye"}):</strong>
          ${isTouch
            ? "Sol alttaki sanal joystick ile ileri-geri yürü, sağa-sola dön. <strong>Koş</strong> butonuyla hızlan."
            : "<strong>W / ↑</strong> ileri yürü, <strong>S / ↓</strong> geriye yürü, <strong>A / D (← / →)</strong> kontrollü dön, <strong>Shift</strong> koş."}
        </div>
        <div style="padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <strong>2. Yönlendirme & Harita:</strong> Altın renkli zemin oklarını ve ahşap tabelaları takip et. Kaybolursan <strong>Yolumu Bul</strong> veya <strong>M</strong> tuşuyla haritayı büyüt.
        </div>
        <div style="padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <strong>3. Eseri İncele & 3 Görev:</strong> Esere yaklaştığında <strong>E</strong> (veya <strong>İncele</strong>) ile etkileşime geç. Her eserde <em>1. Keşfet</em>, <em>2. Değerini Fark Et</em> ve <em>3. Mirası Koru</em> görevlerini tamamla ve dijital mührü kazan!
        </div>
        <div style="padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <strong>4. Kamera:</strong> Fare veya sağ ekran alanıyla çevreyi incele; <strong>C</strong> (veya <strong>Ortala</strong>) ile kamerayı karakterin arkasına getir.
        </div>
      </div>
    `;
    document.getElementById("mwInfoModal").classList.add("open");
  }
};
