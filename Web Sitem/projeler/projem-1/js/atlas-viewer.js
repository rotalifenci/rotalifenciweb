// ============================================================================
// TÜBİTAK 2204-B – TARİHİ ESERLER ATLASI
// Görüntüleme Modu Anahtarı ("image" | "canva") — Canva altyapısı korunur!
// Tek Satır Dokunmatik Araç Çubuğu, Gerçek Tam Ekran (+ iOS/Pardus Fallback),
// Mobil Çekmece & HTML5 <audio>
// ============================================================================

const ATLAS_DISPLAY_MODE = "image"; // Desteklenen seçenekler: "image" | "canva"
const ATLAS_COVER_IMAGE_URL = "public/images/atlas/mirasin-izinde-kapak.webp?v=1";
const ATLAS_COVER_IMAGE_TITLE = "MİRASIN İZİNDE – SİVAS'IN GENÇ KÂŞİFLERİ";

const ATLAS_EMBED_URL = "https://canva.link/7rkfjwst81dx5fo";
const ATLAS_RESOLVED_EMBED = "https://www.canva.com/design/DAHZVvNUna4/GaRANUg-fllWJ47vv3GOpg/view?embed";

function resolveCanvaEmbedUrl(url) {
  if (!url) return ATLAS_RESOLVED_EMBED;
  // Kısa canva.link yönlendirmesi iframe'de engellenebildiği için doğrulanmış 16:9 embed URL'sine çevir
  if (url.includes("canva.link/7rkfjwst81dx5fo")) {
    return ATLAS_RESOLVED_EMBED;
  }
  if (/canva\.com\/design\/[^/]+\/[^/]+\/(view|edit)/i.test(url)) {
    const asView = url.split("?")[0].replace(/\/edit$/i, "/view");
    return `${asView}?embed`;
  }
  return url;
}

window.ATLAS_DISPLAY_MODE = ATLAS_DISPLAY_MODE;
window.ATLAS_COVER_IMAGE_URL = ATLAS_COVER_IMAGE_URL;
window.ATLAS_EMBED_URL = ATLAS_EMBED_URL;
window.ATLAS_URL = ATLAS_EMBED_URL;

window.AtlasViewer = {
  currentTitle: "Tarihi Eserler Atlası",
  currentAudioUrl: "",
  audioEl: null,
  audioAvailable: false,
  speechState: "idle", // idle | loading | playing | paused | missing | error
  rate: 1,
  isFullscreen: false,
  initialized: false,

  init() {
    if (this.initialized) return;
    this.initialized = true;

    this.mountFrame();
    this.bindControls();
    this.bindAudio();
    this.bindKeyboard();
    this.bindTabWatcher();
    this.loadAudioTrack(
      window.AudioTracks ? window.AudioTracks.getPageUrl(0) : "/audio/giris.mp3",
      "Tarihi Eserler Atlası"
    );
  },

  mountFrame() {
    const coverWrap = document.getElementById("atlasCoverWrap");
    const coverImg = document.getElementById("atlasCoverImage");
    const iframe = document.getElementById("atlasCanvaIframe");
    const extLink = document.getElementById("atlasExternalLink");
    const fallback = document.getElementById("atlasFallbackBox");

    if (ATLAS_DISPLAY_MODE === "canva") {
      if (coverWrap) coverWrap.style.display = "none";
      if (extLink) extLink.href = ATLAS_EMBED_URL;
      if (!iframe) return;
      iframe.style.display = "block";
      iframe.src = resolveCanvaEmbedUrl(ATLAS_EMBED_URL);
      iframe.addEventListener("error", () => {
        if (fallback) fallback.style.display = "flex";
      });
      return;
    }

    // ATLAS_DISPLAY_MODE === "image" (Canva geçici olarak devre dışı, kod ve link korunur!)
    if (iframe) {
      iframe.removeAttribute("src");
      iframe.style.display = "none";
    }
    if (fallback) fallback.style.display = "none";
    if (coverWrap) coverWrap.style.display = "flex";
    if (coverImg) {
      coverImg.alt = ATLAS_COVER_IMAGE_TITLE;
      coverImg.title = ATLAS_COVER_IMAGE_TITLE;
      coverImg.src = ATLAS_COVER_IMAGE_URL;
    }
    if (extLink) {
      extLink.href = ATLAS_COVER_IMAGE_URL;
      extLink.title = "Görseli Yeni Sekmede Aç";
    }
  },

  announce(msg) {
    const live = document.getElementById("atlasAriaLive");
    if (live) live.textContent = msg;
  },

  // --------------------------------------------------------------------------
  // Masaüstü Panel Daraltma & Mobil Çekmece (< 1024px)
  // --------------------------------------------------------------------------
  toggleSidebar() {
    const layout = document.querySelector("#tab-map .lt-map-layout");
    if (!layout) return;
    const isMobile = window.innerWidth < 1024;
    if (isMobile) {
      layout.classList.toggle("mobile-drawer-open");
    } else {
      const collapsed = layout.classList.toggle("atlas-sidebar-collapsed");
      const btn = document.getElementById("atlasToggleSidebarBtn");
      if (btn) {
        btn.innerHTML = collapsed
          ? `<i class="fa-solid fa-angles-right"></i> <span>Paneli Göster</span>`
          : `<i class="fa-solid fa-angles-left"></i> <span>Paneli Gizle</span>`;
      }
    }
  },

  closeMobileDrawer() {
    document.querySelector("#tab-map .lt-map-layout")?.classList.remove("mobile-drawer-open");
  },

  // --------------------------------------------------------------------------
  // Gerçek Tam Ekran + iOS Safari / Pardus Yedek Modu
  // --------------------------------------------------------------------------
  toggleFullscreen() {
    if (this.isFullscreen) {
      this.exitFullscreen();
    } else {
      this.enterFullscreen();
    }
  },

  enterFullscreen() {
    const panel = document.getElementById("atlasPanel");
    if (!panel) return;
    this.closeMobileDrawer();
    this.isFullscreen = true;
    panel.classList.add("is-pseudo-fullscreen");
    document.body.classList.add("atlas-is-fullscreen");
    this.updateFullscreenBtn();

    if (panel.requestFullscreen) {
      panel.requestFullscreen().catch(() => {
        // Fallback CSS pseudo-fullscreen zaten aktif!
      });
    }
  },

  exitFullscreen() {
    const panel = document.getElementById("atlasPanel");
    this.isFullscreen = false;
    panel?.classList.remove("is-pseudo-fullscreen");
    document.body.classList.remove("atlas-is-fullscreen");
    this.stopSpeech(); // Tam ekrandan çıkıldığında ses temizce durur
    this.updateFullscreenBtn();

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  },

  updateFullscreenBtn() {
    const btn = document.getElementById("atlasFullscreenBtn");
    if (!btn) return;
    btn.innerHTML = this.isFullscreen
      ? `<i class="fa-solid fa-compress"></i> <span class="atlas-btn-txt">Tam Ekrandan Çık</span>`
      : `<i class="fa-solid fa-expand"></i> <span class="atlas-btn-txt">Tam Ekran</span>`;
    btn.setAttribute("aria-label", this.isFullscreen ? "Tam Ekrandan Çık" : "Tam Ekran");
  },

  bindControls() {
    document.getElementById("atlasToggleSidebarBtn")?.addEventListener("click", () => this.toggleSidebar());
    document.getElementById("atlasMobileBackdrop")?.addEventListener("click", () => this.closeMobileDrawer());
    document.getElementById("atlasFullscreenBtn")?.addEventListener("click", () => this.toggleFullscreen());
    document.getElementById("atlasFallbackClose")?.addEventListener("click", () => {
      const fb = document.getElementById("atlasFallbackBox");
      if (fb) fb.style.display = "none";
    });

    // Native fullscreenchange senkronizasyonu (ESC ile çıkış dahil)
    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement && this.isFullscreen) {
        this.exitFullscreen();
      }
    });
  },

  // --------------------------------------------------------------------------
  // Gerçek Ses Dosyası Oynatıcısı (HTML5 <audio> — Robotik TTS Yok!)
  // --------------------------------------------------------------------------
  setMonumentText(mon) {
    if (!mon) return;
    this.closeMobileDrawer();
    const url = window.AudioTracks
      ? window.AudioTracks.getMonumentUrl(mon.id, mon)
      : (mon.audioUrl || `/audio/${mon.id}.mp3`);
    this.loadAudioTrack(url, mon.name);
  },

  loadAudioTrack(url, title) {
    this.stopSpeech();
    this.currentTitle = title || "Tarihi Eserler Atlası";
    this.currentAudioUrl = (url || "").trim();
    this.audioAvailable = false;

    const lbl = document.getElementById("atlasAudioTarget");
    if (lbl) lbl.textContent = this.currentTitle;

    const seek = document.getElementById("atlasAudioSeek");
    const timeLbl = document.getElementById("atlasAudioTime");
    if (seek) { seek.value = 0; seek.disabled = true; }
    if (timeLbl) timeLbl.textContent = "00:00 / 00:00";

    if (!this.currentAudioUrl) {
      this.speechState = "missing";
      this.setAudioStatus("Bu bölüm için ses kaydı henüz eklenmedi", true);
      this.updateAudioButtons();
      return;
    }

    const audio = new Audio();
    audio.preload = "metadata";
    audio.playbackRate = this.rate;
    this.audioEl = audio;
    this.speechState = "loading";
    this.setAudioStatus("", false);
    this.updateAudioButtons();

    audio.addEventListener("loadedmetadata", () => {
      if (this.audioEl !== audio) return;
      this.audioAvailable = true;
      this.speechState = "idle";
      this.setAudioStatus("", false);
      if (seek) seek.disabled = false;
      this.updateTimeUI();
      this.updateAudioButtons();
    });

    audio.addEventListener("timeupdate", () => {
      if (this.audioEl !== audio) return;
      this.updateTimeUI();
    });

    audio.addEventListener("ended", () => {
      if (this.audioEl !== audio) return;
      this.speechState = "idle";
      audio.currentTime = 0;
      this.updateTimeUI();
      this.updateAudioButtons();
    });

    audio.addEventListener("error", () => {
      if (this.audioEl !== audio) return;
      this.audioAvailable = false;
      this.speechState = "missing";
      if (seek) seek.disabled = true;
      this.setAudioStatus("Ses kaydı henüz eklenmedi", true);
      this.updateAudioButtons();
    });

    audio.src = this.currentAudioUrl;
    audio.load();
  },

  setAudioStatus(msg, isMissing) {
    const el = document.getElementById("atlasAudioStatus");
    if (!el) return;
    if (!msg) {
      el.style.display = "none";
      el.textContent = "";
      return;
    }
    el.style.display = "inline-flex";
    el.textContent = msg;
    el.classList.toggle("is-missing", !!isMissing);
  },

  updateTimeUI() {
    const seek = document.getElementById("atlasAudioSeek");
    const timeLbl = document.getElementById("atlasAudioTime");
    const fmt = window.AudioTracks ? window.AudioTracks.formatTime : (s) => `${Math.floor(s || 0)}s`;
    if (!this.audioEl || !isFinite(this.audioEl.duration)) return;
    const cur = this.audioEl.currentTime || 0;
    const dur = this.audioEl.duration || 0;
    if (seek && dur > 0) seek.value = String((cur / dur) * 100);
    if (timeLbl) timeLbl.textContent = `${fmt(cur)} / ${fmt(dur)}`;
  },

  bindAudio() {
    document.getElementById("atlasSpeechPlay")?.addEventListener("click", () => this.playSpeech());
    document.getElementById("atlasSpeechPause")?.addEventListener("click", () => this.togglePauseSpeech());
    document.getElementById("atlasSpeechStop")?.addEventListener("click", () => this.stopSpeech());

    document.getElementById("atlasSpeechRate")?.addEventListener("change", (e) => {
      this.rate = parseFloat(e.target.value) || 1;
      if (this.audioEl) this.audioEl.playbackRate = this.rate;
    });

    document.getElementById("atlasAudioSeek")?.addEventListener("input", (e) => {
      if (!this.audioEl || !isFinite(this.audioEl.duration) || this.audioEl.duration <= 0) return;
      this.audioEl.currentTime = ((parseFloat(e.target.value) || 0) / 100) * this.audioEl.duration;
      this.updateTimeUI();
    });
  },

  playSpeech() {
    if (!this.audioEl || !this.audioAvailable) {
      this.setAudioStatus("Ses kaydı henüz eklenmedi", true);
      return;
    }
    this.audioEl.playbackRate = this.rate;
    this.audioEl.play().then(() => {
      this.speechState = "playing";
      this.updateAudioButtons();
    }).catch(() => {
      this.setAudioStatus("Ses oynatılamadı", true);
    });
  },

  togglePauseSpeech() {
    if (!this.audioEl || !this.audioAvailable) return;
    if (!this.audioEl.paused) {
      this.audioEl.pause();
      this.speechState = "paused";
      this.updateAudioButtons();
    } else {
      this.playSpeech();
    }
  },

  stopSpeech() {
    if (this.audioEl) {
      this.audioEl.pause();
      try { this.audioEl.currentTime = 0; } catch (_) {}
    }
    if (this.audioAvailable) this.speechState = "idle";
    this.updateTimeUI();
    this.updateAudioButtons();
  },

  updateAudioButtons() {
    const playBtn = document.getElementById("atlasSpeechPlay");
    const pauseBtn = document.getElementById("atlasSpeechPause");
    const stopBtn = document.getElementById("atlasSpeechStop");
    const disabled = !this.audioAvailable;

    if (playBtn) {
      playBtn.disabled = disabled;
      playBtn.style.display = this.speechState === "playing" ? "none" : "inline-flex";
      playBtn.innerHTML = this.speechState === "paused"
        ? `<i class="fa-solid fa-play"></i> <span class="atlas-btn-txt">Devam Et</span>`
        : `<i class="fa-solid fa-volume-high"></i> <span class="atlas-btn-txt">Sesli Dinle</span>`;
    }
    if (pauseBtn) {
      pauseBtn.disabled = disabled;
      pauseBtn.style.display = this.speechState === "playing" ? "inline-flex" : "none";
    }
    if (stopBtn) {
      stopBtn.disabled = disabled;
      stopBtn.style.display = (this.speechState === "playing" || this.speechState === "paused") ? "inline-flex" : "none";
    }
  },

  bindKeyboard() {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.isFullscreen) {
        this.exitFullscreen();
        return;
      }
      const tab = document.getElementById("tab-map");
      if (!tab || !tab.classList.contains("active")) return;
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === " ") {
        e.preventDefault();
        this.togglePauseSpeech();
      }
    });
  },

  bindTabWatcher() {
    // Başka sekmeye geçildiğinde ses temizce dursun
    document.querySelectorAll(".nav-btn[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.getAttribute("data-tab") !== "tab-map") {
          this.stopSpeech();
          if (this.isFullscreen) this.exitFullscreen();
        }
      });
    });
  }
};
