/* ==========================================================================
   MİRASIN İZİNDE — OTOMATİK CİHAZ ALGILAMA & ADAPTİF ARAYÜZ MOTORU
   İlk boyamadan (paint) önce <head> içinde senkron çalışır → sıfır sıçrama!
   Yalnızca userAgent'e dayanmaz: ekran boyutu, DPR, en-boy oranı, pointer,
   hover, dokunmatik desteği, klavye, yön ve VisualViewport birlikte ölçülür.
   ========================================================================== */
(function () {
  "use strict";

  var STORAGE_KEY = "miras_device_prefs_v1";
  var VALID_DISPLAY = ["auto", "desktop", "phone", "tablet", "smartboard"];
  var VALID_CONTROL = ["auto", "keyboard", "touch", "smartboard"];
  var VALID_QUALITY = ["auto", "verylow", "low", "medium", "high", "ultra"];

  var PROFILE_LABELS = {
    "desktop": "Masaüstü Bilgisayar",
    "laptop": "Dizüstü Bilgisayar",
    "android-phone": "Android Telefon",
    "iphone": "iPhone",
    "android-tablet": "Android Tablet",
    "ipad": "iPad",
    "smartboard": "Akıllı Tahta",
    "touch-pc": "Dokunmatik Bilgisayar"
  };

  var MODE_LABELS = {
    "auto": "Otomatik",
    "desktop": "Bilgisayar",
    "phone": "Telefon",
    "tablet": "Tablet",
    "smartboard": "Akıllı Tahta"
  };

  var CONTROL_LABELS = {
    "auto": "Otomatik",
    "keyboard": "Fare ve Klavye",
    "touch": "Dokunmatik",
    "smartboard": "Akıllı Tahta",
    "hybrid": "Klavye + Dokunmatik"
  };

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        return {
          displayMode: VALID_DISPLAY.indexOf(parsed.displayMode) >= 0 ? parsed.displayMode : "auto",
          controlMode: VALID_CONTROL.indexOf(parsed.controlMode) >= 0 ? parsed.controlMode : "auto",
          qualityMode: VALID_QUALITY.indexOf(parsed.qualityMode) >= 0 ? parsed.qualityMode : "auto"
        };
      }
    } catch (_) {}
    return { displayMode: "auto", controlMode: "auto", qualityMode: "auto" };
  }

  function savePrefs(prefs) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function detectCapabilities() {
    var w = window.innerWidth || document.documentElement.clientWidth || 1280;
    var h = window.innerHeight || document.documentElement.clientHeight || 720;
    var vv = window.visualViewport;
    var vvH = vv ? vv.height : h;
    var vvW = vv ? vv.width : w;
    var sw = (window.screen && window.screen.width) || w;
    var sh = (window.screen && window.screen.height) || h;
    var shortEdge = Math.min(w, h);
    var longEdge = Math.max(w, h);
    var screenShort = Math.min(sw, sh);
    var screenLong = Math.max(sw, sh);
    var dpr = window.devicePixelRatio || 1;
    var orientation = w >= h ? "landscape" : "portrait";

    var maxTouch = navigator.maxTouchPoints || 0;
    var hasCoarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    var hasFine = !!(window.matchMedia && window.matchMedia("(pointer: fine)").matches);
    var hasHover = !!(window.matchMedia && window.matchMedia("(hover: hover)").matches);
    var hasTouch = maxTouch > 0 || hasCoarse || ("ontouchstart" in window);
    var hasMultiTouch = maxTouch > 1;
    var hasKeyboardMouse = hasFine || hasHover;

    var ua = (navigator.userAgent || "").toLowerCase();
    var plat = (navigator.platform || "").toLowerCase();
    var isIOS = /iphone|ipod/.test(ua);
    var isIPad = /ipad/.test(ua) || (plat === "macintel" && maxTouch > 1);
    var isAndroid = /android/.test(ua);

    // Ekran genişlik bandı (yalnızca tek başına cihaz türü belirlemek için DEĞİL)
    var sizeBand = w < 480 ? "xs" : (w < 768 ? "sm" : (w < 1024 ? "md" : (w < 1366 ? "lg" : (w < 1920 ? "xl" : "xxl"))));

    // 8 Kullanım Profili (boyut + giriş yetenekleri + DPR + multi-touch + ortam)
    var profile = "desktop";
    var autoMode = "desktop";
    var autoControl = "keyboard";

    if (shortEdge < 600 && (hasTouch || screenShort < 600 || isIOS || (isAndroid && /mobile/.test(ua)))) {
      profile = isIOS ? "iphone" : "android-phone";
      autoMode = "phone";
      autoControl = hasKeyboardMouse && !hasCoarse ? "hybrid" : "touch";
    } else if (hasTouch && !hasCoarse && hasFine && screenLong >= 1200) {
      // Dokunmatik dizüstü / 2-si-1-arada bilgisayar veya dokunmatik akıllı ekran
      if (screenLong >= 1800 && maxTouch >= 5 && dpr <= 1.5 && !hasHover) {
        profile = "smartboard";
        autoMode = "smartboard";
        autoControl = "smartboard";
      } else {
        profile = "touch-pc";
        autoMode = "desktop";
        autoControl = "hybrid";
      }
    } else if (hasTouch && (isIPad || (shortEdge >= 600 && longEdge <= 1400 && (hasCoarse || !hasFine)))) {
      profile = isIPad ? "ipad" : "android-tablet";
      autoMode = "tablet";
      autoControl = hasKeyboardMouse ? "hybrid" : "touch";
    } else if (hasTouch && hasCoarse && longEdge >= 1400 && !isAndroid && !isIPad) {
      profile = "smartboard";
      autoMode = "smartboard";
      autoControl = "smartboard";
    } else if (hasTouch && hasCoarse && shortEdge >= 600) {
      profile = isAndroid ? "android-tablet" : "tablet";
      autoMode = "tablet";
      autoControl = "touch";
    } else if (w <= 1440 && screenLong <= 1600) {
      profile = "laptop";
      autoMode = "desktop";
      autoControl = "keyboard";
    } else {
      profile = "desktop";
      autoMode = "desktop";
      autoControl = "keyboard";
    }

    // Ekran klavyesi açık mı? (VisualViewport belirgin küçülmesi)
    var kbOpen = !!(hasTouch && vv && h - vvH > 140);

    // Ağ bilgisi
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    var netType = conn ? (conn.effectiveType || "unknown") : "unknown";
    var saveData = !!(conn && conn.saveData);

    return {
      width: w,
      height: h,
      vvWidth: Math.round(vvW),
      vvHeight: Math.round(vvH),
      screenWidth: sw,
      screenHeight: sh,
      aspectRatio: Number((w / Math.max(1, h)).toFixed(2)),
      dpr: Number(dpr.toFixed(2)),
      orientation: orientation,
      hasTouch: hasTouch,
      hasMultiTouch: hasMultiTouch,
      maxTouchPoints: maxTouch,
      hasKeyboardMouse: hasKeyboardMouse,
      hasCoarse: hasCoarse,
      hasFine: hasFine,
      hasHover: hasHover,
      kbOpen: kbOpen,
      netType: netType,
      saveData: saveData,
      sizeBand: sizeBand,
      profile: profile,
      autoMode: autoMode,
      autoControl: autoControl
    };
  }

  var adapter = {
    STORAGE_KEY: STORAGE_KEY,
    prefs: loadPrefs(),
    caps: null,
    resolvedMode: "desktop",
    resolvedControl: "keyboard",
    _resizeTimer: null,
    _listeners: [],

    applyNow: function (notify) {
      var caps = detectCapabilities();
      this.caps = caps;

      var dMode = this.prefs.displayMode === "auto" ? caps.autoMode : this.prefs.displayMode;
      var cMode = this.prefs.controlMode === "auto" ? caps.autoControl : this.prefs.controlMode;
      // Akıllı tahta seçiliyse kontrol de varsayılan smartboard olsun (kullanıcı ayrıca klavye/touch seçmediyse)
      if (this.prefs.displayMode === "smartboard" && this.prefs.controlMode === "auto") {
        cMode = "smartboard";
      }
      if (this.prefs.displayMode === "phone" && this.prefs.controlMode === "auto") {
        cMode = "touch";
      }
      if (this.prefs.displayMode === "tablet" && this.prefs.controlMode === "auto") {
        cMode = caps.hasKeyboardMouse ? "hybrid" : "touch";
      }

      this.resolvedMode = dMode;
      this.resolvedControl = cMode;

      var root = document.documentElement;
      root.setAttribute("data-device-mode", dMode);
      root.setAttribute("data-device-profile", caps.profile);
      root.setAttribute("data-control-mode", cMode);
      root.setAttribute("data-orientation", caps.orientation);
      root.setAttribute("data-has-touch", String(caps.hasTouch));
      root.setAttribute("data-kb-open", String(caps.kbOpen));
      root.setAttribute("data-mw-size", caps.sizeBand);
      root.style.setProperty("--app-vh", caps.vvHeight + "px");
      root.style.setProperty("--app-vw", caps.vvWidth + "px");

      // Akıllı tahta / mobil / tablet buton etiketlerini canlı güncelle
      if (notify) {
        this._notifyExternalSystems();
        this._syncSettingsModalUI();
        this._listeners.forEach(function (fn) {
          try { fn(adapter.getState()); } catch (_) {}
        });
      }
      return this.getState();
    },

    getState: function () {
      return {
        prefs: Object.assign({}, this.prefs),
        caps: this.caps,
        resolvedMode: this.resolvedMode,
        resolvedControl: this.resolvedControl,
        profileLabel: PROFILE_LABELS[this.caps ? this.caps.profile : "desktop"] || "Bilgisayar",
        modeLabel: MODE_LABELS[this.resolvedMode] || "Bilgisayar",
        controlLabel: CONTROL_LABELS[this.resolvedControl] || "Fare ve Klavye"
      };
    },

    onChange: function (fn) {
      if (typeof fn === "function") this._listeners.push(fn);
    },

    setDisplayMode: function (mode) {
      if (VALID_DISPLAY.indexOf(mode) < 0) return;
      this.prefs.displayMode = mode;
      savePrefs(this.prefs);
      this.applyNow(true);
    },

    setControlMode: function (mode) {
      if (VALID_CONTROL.indexOf(mode) < 0) return;
      this.prefs.controlMode = mode;
      savePrefs(this.prefs);
      this.applyNow(true);
    },

    setQualityMode: function (mode) {
      if (VALID_QUALITY.indexOf(mode) < 0) return;
      this.prefs.qualityMode = mode;
      savePrefs(this.prefs);
      if (window.MirasWorldEngine && typeof window.MirasWorldEngine.applyQuality === "function") {
        window.MirasWorldEngine.applyQuality(mode);
      }
      var qSel = document.getElementById("mwQualitySelect");
      if (qSel && qSel.value !== mode) qSel.value = mode;
      this._syncSettingsModalUI();
    },

    resetAuto: function () {
      this.prefs = { displayMode: "auto", controlMode: "auto", qualityMode: "auto" };
      savePrefs(this.prefs);
      this.setQualityMode("auto");
      this.applyNow(true);
    },

    _notifyExternalSystems: function () {
      // Leaflet harita yeniden boyutlandırma (çizim kesilmesi/gri alan olmasın)
      try {
        if (window.SivasLeafletMap && window.SivasLeafletMap.map) {
          window.SivasLeafletMap.map.invalidateSize(false);
        }
      } catch (_) {}

      // Three.js renderer / camera oranı (oyunu sıfırlamadan!)
      try {
        if (window.MirasWorldEngine && typeof window.MirasWorldEngine.onResize === "function") {
          window.MirasWorldEngine.onResize();
        }
      } catch (_) {}

      // 3B dokunmatik / akıllı tahta kontrol görünürlük senkronizasyonu
      try {
        var dpad = document.getElementById("mwDpad");
        var toggleDpad = document.getElementById("mwBtnToggleDpad");
        if (dpad && this.resolvedControl === "smartboard") {
          dpad.classList.add("show");
          if (toggleDpad) toggleDpad.setAttribute("aria-pressed", "true");
        }
      } catch (_) {}

      // Mobil drawer masaüstüne geçince otomatik temizlensin
      try {
        var nav = document.querySelector(".lt-nav.main-navigation");
        if (nav && (this.resolvedMode === "desktop" || this.resolvedMode === "smartboard")) {
          nav.classList.remove("mobile-nav-open");
          document.getElementById("btnMobileNavToggle")?.setAttribute("aria-expanded", "false");
        }
      } catch (_) {}
    },

    scheduleUpdate: function () {
      var self = this;
      clearTimeout(self._resizeTimer);
      self._resizeTimer = setTimeout(function () {
        self.applyNow(true);
      }, 90);
    },

    ensureUI: function () {
      var self = this;

      // 1) Ana üst menüye kompakt "Cihaz" ve mobil "Menü" butonu ekle
      var headerInner = document.querySelector(".lt-header-inner");
      var actions = document.querySelector(".lt-header-actions");
      if (actions && !document.getElementById("btnDeviceSettings")) {
        var devBtn = document.createElement("button");
        devBtn.type = "button";
        devBtn.className = "lt-admin-btn lt-device-btn";
        devBtn.id = "btnDeviceSettings";
        devBtn.title = "Görüntüleme, Akıllı Tahta ve Kontrol Ayarları";
        devBtn.setAttribute("aria-label", "Cihaz ve Görünüm Ayarları");
        devBtn.innerHTML = '<i class="fa-solid fa-display"></i><span>Görünüm</span>';
        devBtn.addEventListener("click", function () { self.openSettingsModal(); });
        actions.insertBefore(devBtn, actions.firstChild);
      }

      if (headerInner && !document.getElementById("btnMobileNavToggle")) {
        var mBtn = document.createElement("button");
        mBtn.type = "button";
        mBtn.className = "lt-mobile-nav-btn";
        mBtn.id = "btnMobileNavToggle";
        mBtn.setAttribute("aria-label", "Menüyü Aç veya Kapat");
        mBtn.setAttribute("aria-expanded", "false");
        mBtn.innerHTML = '<i class="fa-solid fa-bars"></i>';
        mBtn.addEventListener("click", function () {
          var nav = document.querySelector(".lt-nav.main-navigation");
          if (!nav) return;
          var open = nav.classList.toggle("mobile-nav-open");
          mBtn.setAttribute("aria-expanded", String(open));
        });
        var brand = headerInner.querySelector(".lt-brand-block");
        if (brand && brand.nextSibling) {
          headerInner.insertBefore(mBtn, brand.nextSibling);
        } else {
          headerInner.appendChild(mBtn);
        }

        // Sekme seçilince mobil menü otomatik kapansın
        document.querySelectorAll(".lt-nav .nav-btn").forEach(function (nb) {
          nb.addEventListener("click", function () {
            var nav = document.querySelector(".lt-nav.main-navigation");
            if (nav) nav.classList.remove("mobile-nav-open");
            mBtn.setAttribute("aria-expanded", "false");
          });
        });
      }

      // 2) Cihaz & Görünüm Ayarları Modalı (yalnızca ana platformda ekle — giris.html'de EKLEME!)
      var isMainPlatform = !!(document.querySelector(".lt-header-inner") || document.getElementById("mwSettingsBox"));
      if (isMainPlatform && !document.getElementById("modalDeviceSettings")) {
        var back = document.createElement("div");
        back.id = "modalDeviceSettings";
        back.className = "mdv-backdrop";
        back.setAttribute("role", "dialog");
        back.setAttribute("aria-modal", "true");
        back.setAttribute("aria-label", "Görüntüleme, Kalite ve Kontrol Ayarları");
        back.innerHTML = [
          '<div class="mdv-card">',
          '  <div class="mdv-head">',
          '    <div>',
          '      <h3><i class="fa-solid fa-display"></i> Cihaz, Görünüm ve Kontrol Ayarları</h3>',
          '      <p id="mdvDetectSummary">Algılanıyor...</p>',
          '    </div>',
          '    <button type="button" class="mdv-close" id="mdvCloseBtn" aria-label="Kapat">&times;</button>',
          '  </div>',
          '  <div class="mdv-body">',
          '    <div class="mdv-group">',
          '      <label class="mdv-label"><i class="fa-solid fa-layer-group"></i> GÖRÜNTÜLEME MODU</label>',
          '      <div class="mdv-seg" id="mdvDisplaySeg">',
          '        <button type="button" data-val="auto">Otomatik</button>',
          '        <button type="button" data-val="desktop">Bilgisayar</button>',
          '        <button type="button" data-val="phone">Telefon</button>',
          '        <button type="button" data-val="tablet">Tablet</button>',
          '        <button type="button" data-val="smartboard">Akıllı Tahta</button>',
          '      </div>',
          '    </div>',
          '    <div class="mdv-group">',
          '      <label class="mdv-label"><i class="fa-solid fa-gauge-high"></i> GRAFİK KALİTESİ</label>',
          '      <div class="mdv-seg" id="mdvQualitySeg">',
          '        <button type="button" data-val="auto">Otomatik</button>',
          '        <button type="button" data-val="verylow">Çok Düşük</button>',
          '        <button type="button" data-val="low">Düşük</button>',
          '        <button type="button" data-val="medium">Orta</button>',
          '        <button type="button" data-val="high">Yüksek</button>',
          '        <button type="button" data-val="ultra">Ultra</button>',
          '      </div>',
          '    </div>',
          '    <div class="mdv-group">',
          '      <label class="mdv-label"><i class="fa-solid fa-gamepad"></i> KONTROL TÜRÜ</label>',
          '      <div class="mdv-seg" id="mdvControlSeg">',
          '        <button type="button" data-val="auto">Otomatik</button>',
          '        <button type="button" data-val="keyboard">Fare ve Klavye</button>',
          '        <button type="button" data-val="touch">Dokunmatik</button>',
          '        <button type="button" data-val="smartboard">Akıllı Tahta</button>',
          '      </div>',
          '    </div>',
          '    <div class="mdv-footer">',
          '      <button type="button" class="mdv-btn-ghost" id="mdvResetAutoBtn"><i class="fa-solid fa-wand-magic-sparkles"></i> Tümünü Otomatiğe Al</button>',
          '      <button type="button" class="mdv-btn-primary" id="mdvDoneBtn">Tamam</button>',
          '    </div>',
          '    <p class="mdv-note">Kullanıcı seçim yapmadığında tüm ayarlar cihaza göre otomatik çalışır. Manuel tercihler bu cihazda saklanır.</p>',
          '  </div>',
          '</div>'
        ].join("\n");
        document.body.appendChild(back);

        back.addEventListener("click", function (e) {
          if (e.target === back) self.closeSettingsModal();
        });
        document.getElementById("mdvCloseBtn")?.addEventListener("click", function () { self.closeSettingsModal(); });
        document.getElementById("mdvDoneBtn")?.addEventListener("click", function () { self.closeSettingsModal(); });
        document.getElementById("mdvResetAutoBtn")?.addEventListener("click", function () { self.resetAuto(); });

        document.querySelectorAll("#mdvDisplaySeg button").forEach(function (b) {
          b.addEventListener("click", function () { self.setDisplayMode(b.getAttribute("data-val")); });
        });
        document.querySelectorAll("#mdvQualitySeg button").forEach(function (b) {
          b.addEventListener("click", function () { self.setQualityMode(b.getAttribute("data-val")); });
        });
        document.querySelectorAll("#mdvControlSeg button").forEach(function (b) {
          b.addEventListener("click", function () { self.setControlMode(b.getAttribute("data-val")); });
        });

        window.addEventListener("keydown", function (e) {
          if (e.key === "Escape" && back.classList.contains("open")) {
            self.closeSettingsModal();
          }
        });
      }

      // 3) 3B Ayarlar kutusuna tek tık "Görüntüleme / Akıllı Tahta" kısayolu ekle
      var setBox = document.getElementById("mwSettingsBox");
      if (setBox && !document.getElementById("mwBtnOpenDeviceModal")) {
        var devShortcut = document.createElement("button");
        devShortcut.type = "button";
        devShortcut.id = "mwBtnOpenDeviceModal";
        devShortcut.className = "mw-pill-btn";
        devShortcut.style.cssText = "width:100%;justify-content:center;margin-top:6px;";
        devShortcut.innerHTML = '<i class="fa-solid fa-display"></i> Cihaz / Akıllı Tahta Modu';
        devShortcut.addEventListener("click", function () {
          setBox.classList.remove("open");
          self.openSettingsModal();
        });
        var rescue = setBox.querySelector("#mwBtnRescue");
        if (rescue && rescue.parentNode) {
          rescue.parentNode.insertBefore(devShortcut, rescue);
        } else {
          setBox.appendChild(devShortcut);
        }
      }

      // 4) 3B zoom +/- butonları (Akıllı tahta & dokunmatik için)
      var shell = document.getElementById("mwShell");
      if (shell && !document.getElementById("mwTouchZoomGroup")) {
        var zg = document.createElement("div");
        zg.id = "mwTouchZoomGroup";
        zg.className = "mw-touch-zoom-group";
        zg.setAttribute("aria-label", "Kamera Yakınlaştırma");
        zg.innerHTML = [
          '<button type="button" class="mw-zoom-btn" id="mwBtnZoomIn" aria-label="Yakınlaştır"><i class="fa-solid fa-plus"></i></button>',
          '<button type="button" class="mw-zoom-btn" id="mwBtnZoomOut" aria-label="Uzaklaştır"><i class="fa-solid fa-minus"></i></button>'
        ].join("");
        shell.appendChild(zg);
        document.getElementById("mwBtnZoomIn")?.addEventListener("click", function (e) {
          e.stopPropagation();
          var eng = window.MirasWorldEngine;
          if (!eng) return;
          if (eng.inspectingStop) eng.inspectDist = Math.max(4.2, eng.inspectDist - 1.2);
          else eng.camDist = Math.max(1.8, eng.camDist - 0.9);
        });
        document.getElementById("mwBtnZoomOut")?.addEventListener("click", function (e) {
          e.stopPropagation();
          var eng = window.MirasWorldEngine;
          if (!eng) return;
          if (eng.inspectingStop) eng.inspectDist = Math.min(22, eng.inspectDist + 1.2);
          else eng.camDist = Math.min(12, eng.camDist + 0.9);
        });
      }

      // 5) Rotate hint metnini kesin güncelle
      var rhSpan = document.querySelector("#mwRotateHint span");
      if (rhSpan) {
        rhSpan.textContent = "Daha iyi bir keşif deneyimi için cihazını yatay çevir.";
      }

      // 6) Mevcut #mwQualitySelect değişikliklerini adaptörle senkronla
      var qSel = document.getElementById("mwQualitySelect");
      if (qSel && !qSel._mdvBound) {
        qSel._mdvBound = true;
        if (this.prefs.qualityMode !== "auto") {
          qSel.value = this.prefs.qualityMode;
        }
        qSel.addEventListener("change", function () {
          self.prefs.qualityMode = VALID_QUALITY.indexOf(qSel.value) >= 0 ? qSel.value : "auto";
          savePrefs(self.prefs);
          self._syncSettingsModalUI();
        });
      }

      this._syncSettingsModalUI();
    },

    _syncSettingsModalUI: function () {
      var st = this.getState();
      var summary = document.getElementById("mdvDetectSummary");
      if (summary && st.caps) {
        var ori = st.caps.orientation === "landscape" ? "Yatay" : "Dikey";
        summary.textContent = "Algılanan: " + st.profileLabel + " • " + st.caps.width + "×" + st.caps.height + " (" + ori + ") • Etkin Mod: " + st.modeLabel + " • Kontrol: " + st.controlLabel;
      }
      document.querySelectorAll("#mdvDisplaySeg button").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-val") === st.prefs.displayMode);
      });
      document.querySelectorAll("#mdvQualitySeg button").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-val") === st.prefs.qualityMode);
      });
      document.querySelectorAll("#mdvControlSeg button").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-val") === st.prefs.controlMode);
      });
    },

    openSettingsModal: function () {
      this._syncSettingsModalUI();
      document.getElementById("modalDeviceSettings")?.classList.add("open");
    },

    closeSettingsModal: function () {
      document.getElementById("modalDeviceSettings")?.classList.remove("open");
    },

    bindListeners: function () {
      var self = this;
      window.addEventListener("resize", function () { self.scheduleUpdate(); }, { passive: true });
      window.addEventListener("orientationchange", function () {
        setTimeout(function () { self.applyNow(true); }, 120);
        setTimeout(function () { self.applyNow(true); }, 360);
      }, { passive: true });

      if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", function () { self.scheduleUpdate(); }, { passive: true });
      }
      if (window.matchMedia) {
        ["(pointer: coarse)", "(pointer: fine)", "(hover: hover)", "(orientation: portrait)"].forEach(function (q) {
          var mq = window.matchMedia(q);
          if (mq.addEventListener) mq.addEventListener("change", function () { self.scheduleUpdate(); });
          else if (mq.addListener) mq.addListener(function () { self.scheduleUpdate(); });
        });
      }
      if (window.ResizeObserver) {
        try {
          var ro = new ResizeObserver(function () { self.scheduleUpdate(); });
          ro.observe(document.documentElement);
        } catch (_) {}
      }
      document.addEventListener("fullscreenchange", function () {
        setTimeout(function () { self.applyNow(true); }, 100);
      });
    }
  };

  window.MirasDeviceAdapter = adapter;

  // 1) İLK BOYAMADAN ÖNCE SENKRON ALGILAMA (sifir desktop->mobile sicrama!)
  adapter.applyNow(false);
  adapter.bindListeners();

  // 2) DOM hazır olunca butonları, modalı ve yön önerisini ekle
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      adapter.ensureUI();
      adapter.applyNow(true);
    });
  } else {
    adapter.ensureUI();
    adapter.applyNow(true);
  }
})();
