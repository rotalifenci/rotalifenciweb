// ============================================================================
// TÜBİTAK 2204-B – SİVAS KÜLTÜREL MİRAS ATLASI
// Gerçek Ses Dosyası Eşleştirme Tablosu (HTML5 <audio>)
// Web Speech API / robotik tarayıcı sesi tamamen kaldırılmıştır.
// Ses dosyaları public/audio/ (canlıda /audio/) klasörüne yerleştirilir.
// ============================================================================

window.AUDIO_TRACKS = {
  // Atlas Sayfaları: /audio/giris.mp3, /audio/sayfa-1.mp3 ... /audio/sayfa-39.mp3
  pages: {
    0: "/audio/giris.mp3",
    1: "/audio/sayfa-1.mp3",
    2: "/audio/sayfa-2.mp3",
    3: "/audio/sayfa-3.mp3",
    4: "/audio/sayfa-4.mp3",
    5: "/audio/sayfa-5.mp3",
    6: "/audio/sayfa-6.mp3",
    7: "/audio/sayfa-7.mp3",
    8: "/audio/sayfa-8.mp3",
    9: "/audio/sayfa-9.mp3",
    10: "/audio/sayfa-10.mp3",
    11: "/audio/sayfa-11.mp3",
    12: "/audio/sayfa-12.mp3",
    13: "/audio/sayfa-13.mp3",
    14: "/audio/sayfa-14.mp3",
    15: "/audio/sayfa-15.mp3",
    16: "/audio/sayfa-16.mp3",
    17: "/audio/sayfa-17.mp3",
    18: "/audio/sayfa-18.mp3",
    19: "/audio/sayfa-19.mp3",
    20: "/audio/sayfa-20.mp3",
    21: "/audio/sayfa-21.mp3",
    22: "/audio/sayfa-22.mp3",
    23: "/audio/sayfa-23.mp3",
    24: "/audio/sayfa-24.mp3",
    25: "/audio/sayfa-25.mp3",
    26: "/audio/sayfa-26.mp3",
    27: "/audio/sayfa-27.mp3",
    28: "/audio/sayfa-28.mp3",
    29: "/audio/sayfa-29.mp3",
    30: "/audio/sayfa-30.mp3",
    31: "/audio/sayfa-31.mp3",
    32: "/audio/sayfa-32.mp3",
    33: "/audio/sayfa-33.mp3",
    34: "/audio/sayfa-34.mp3",
    35: "/audio/sayfa-35.mp3",
    36: "/audio/sayfa-36.mp3",
    37: "/audio/sayfa-37.mp3",
    38: "/audio/sayfa-38.mp3",
    39: "/audio/sayfa-39.mp3"
  },

  // 39 Türk-İslam Tarihî Eseri: /audio/<eser-id>.mp3
  monuments: {
    "divrigi-ulu-camii": "/audio/divrigi-ulu-camii.mp3",
    "cifte-minareli-medrese": "/audio/cifte-minareli-medrese.mp3",
    "sivas-ulu-camii": "/audio/sivas-ulu-camii.mp3",
    "gok-medrese": "/audio/gok-medrese.mp3",
    "buruciye-medresesi": "/audio/buruciye-medresesi.mp3",
    "kursunlu-hamam": "/audio/kursunlu-hamam.mp3",
    "ataturk-kongre-muzesi": "/audio/ataturk-kongre-muzesi.mp3",
    "sifaiye-medresesi": "/audio/sifaiye-medresesi.mp3",
    "egri-kopru": "/audio/egri-kopru.mp3",
    "sivas-arkeoloji-muzesi": "/audio/sivas-arkeoloji-muzesi.mp3",
    "kale-camii": "/audio/kale-camii.mp3",
    "guduk-minare": "/audio/guduk-minare.mp3",
    "divrigi-kalesi-mescidi": "/audio/divrigi-kalesi-mescidi.mp3",
    "tashan": "/audio/tashan.mp3",
    "kesik-kopru": "/audio/kesik-kopru.mp3",
    "susamislar-konagi": "/audio/susamislar-konagi.mp3",
    "inonu-konagi": "/audio/inonu-konagi.mp3",
    "alacahan-kervansarayi": "/audio/alacahan-kervansarayi.mp3",
    "mihrali-bey-konagi": "/audio/mihrali-bey-konagi.mp3",
    "sivas-hukumet-konagi": "/audio/sivas-hukumet-konagi.mp3",
    "meydan-hamami": "/audio/meydan-hamami.mp3",
    "kemankes-kara-mustafa-pasa-camii": "/audio/kemankes-kara-mustafa-pasa-camii.mp3",
    "ahi-emir-ahmed-kumbeti": "/audio/ahi-emir-ahmed-kumbeti.mp3",
    "akaylar-konagi": "/audio/akaylar-konagi.mp3",
    "ayanaga-konagi": "/audio/ayanaga-konagi.mp3",
    "alacahan-camii": "/audio/alacahan-camii.mp3",
    "tarihi-mehmet-ali-hamami": "/audio/tarihi-mehmet-ali-hamami.mp3",
    "kangal-merkez-camii": "/audio/kangal-merkez-camii.mp3",
    "abdulvahabi-gazi-turbesi": "/audio/abdulvahabi-gazi-turbesi.mp3",
    "muhurdarzade-konagi": "/audio/muhurdarzade-konagi.mp3",
    "semsi-sivasi-turbesi": "/audio/semsi-sivasi-turbesi.mp3",
    "yesil-konak": "/audio/yesil-konak.mp3",
    "altinyayla-merkez-camii": "/audio/altinyayla-merkez-camii.mp3",
    "seyh-coban-turbesi": "/audio/seyh-coban-turbesi.mp3",
    "abdi-aga-konagi": "/audio/abdi-aga-konagi.mp3",
    "osman-aga-konagi": "/audio/osman-aga-konagi.mp3",
    "behram-pasa-hani": "/audio/behram-pasa-hani.mp3",
    "halil-rifat-pasa-koprusu": "/audio/halil-rifat-pasa-koprusu.mp3",
    "somuncu-baba-degirmeni": "/audio/somuncu-baba-degirmeni.mp3"
  }
};

window.AudioTracks = {
  STORAGE_KEY: "sivas_audio_overrides_v1",

  _loadOverrides() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            pages: parsed.pages || {},
            monuments: parsed.monuments || {}
          };
        }
      }
    } catch (_) {}
    return { pages: {}, monuments: {} };
  },

  _saveOverrides(data) {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
  },

  getPageUrl(pageNum) {
    const ov = this._loadOverrides();
    if (ov.pages[pageNum] !== undefined) return ov.pages[pageNum];
    return window.AUDIO_TRACKS.pages[pageNum] || "";
  },

  getMonumentUrl(monumentId, fallbackObj, mode = "kisa") {
    if (!monumentId) return "";
    const ov = this._loadOverrides();
    if (ov.monuments[monumentId] !== undefined) return ov.monuments[monumentId];
    const rich = window.ESERLER_ICERIK && window.ESERLER_ICERIK[monumentId];
    if (rich) {
      if (mode === "detayli" && rich.detayliSesDosyasi) return rich.detayliSesDosyasi;
      if (rich.kisaSesDosyasi) return rich.kisaSesDosyasi;
    }
    if (fallbackObj && fallbackObj.audioUrl) return fallbackObj.audioUrl;
    return window.AUDIO_TRACKS.monuments[monumentId] || "";
  },

  setOverride(kind, key, url) {
    const ov = this._loadOverrides();
    const bucket = kind === "page" ? "pages" : "monuments";
    ov[bucket][key] = (url || "").trim();
    this._saveOverrides(ov);
  },

  formatTime(sec) {
    if (!isFinite(sec) || sec < 0) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
};
