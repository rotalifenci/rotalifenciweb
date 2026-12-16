/**
 * ROTALI FENCİ — AKILLI EKRAN UYUMLULUĞU, GÖRÜNÜM VE ERİŞİLEBİLİRLİK SİSTEMİ
 * Ortak Görünüm ve Erişilebilirlik Yöneticisi (Ana Portal, Soru Hazırlama ve Tüm Simülasyonlar)
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'rotali_appearance_prefs_v1';
  var DEFAULTS = {
    scale: 'auto',      // 'auto' | 'normal' | 'large' | 'xlarge'
    theme: 'system',    // 'system' | 'light' | 'dark'
    smartboard: false,  // boolean
    highContrast: false,// boolean
    reducedMotion: false// boolean
  };

  var SCALE_MAP = {
    normal: 1.0,
    large: 1.15,
    xlarge: 1.30
  };

  var PROFILE_AUTO_SCALE = {
    mobile: 1.0,
    tablet: 1.04,
    desktop: 1.0,
    smartboard: 1.18
  };

  var panelEl = null;
  var backdropEl = null;
  var triggerEl = null;
  var lastFocusedBeforeOpen = null;
  var resizeTimer = null;
  var mediaDarkQuery = null;
  var mediaReduceQuery = null;

  function sanitizePrefs(raw) {
    var src = (raw && typeof raw === 'object') ? raw : {};
    var scale = ['auto', 'normal', 'large', 'xlarge'].indexOf(src.scale) >= 0 ? src.scale : DEFAULTS.scale;
    var theme = ['system', 'light', 'dark'].indexOf(src.theme) >= 0 ? src.theme : DEFAULTS.theme;
    return {
      scale: scale,
      theme: theme,
      smartboard: Boolean(src.smartboard),
      highContrast: Boolean(src.highContrast),
      reducedMotion: Boolean(src.reducedMotion)
    };
  }

  function loadPrefs() {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return sanitizePrefs(JSON.parse(raw));
      }
    } catch (e) {}
    return Object.assign({}, DEFAULTS);
  }

  function savePrefs(prefs) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      }
    } catch (e) {}
  }

  /**
   * Çoklu sinyal cihaz profili sınıflandırması:
   * Sadece ekran genişliğine bakmaz; dokunmatik pointer, yükseklik ve yönelimi birlikte değerlendirir.
   * Masaüstü fareli 1920x1080 veya 3840x2160 ekranları ASLA otomatik akıllı tahta saymaz!
   */
  function detectDeviceProfile(env) {
    var w = env && typeof env.width === 'number' ? env.width : (typeof window !== 'undefined' ? window.innerWidth : 1366);
    var h = env && typeof env.height === 'number' ? env.height : (typeof window !== 'undefined' ? window.innerHeight : 768);
    var hasCoarse = env && typeof env.coarsePointer === 'boolean'
      ? env.coarsePointer
      : Boolean(typeof window !== 'undefined' && window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(any-pointer: coarse)').matches));
    var hasFine = env && typeof env.finePointer === 'boolean'
      ? env.finePointer
      : Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: fine)').matches);
    var touchPoints = env && typeof env.maxTouchPoints === 'number'
      ? env.maxTouchPoints
      : (typeof navigator !== 'undefined' ? (navigator.maxTouchPoints || 0) : 0);

    var isManualSmartboard = Boolean(env && env.manualSmartboard);
    if (isManualSmartboard) return 'smartboard';

    if (w <= 640) return 'mobile';
    if (w <= 1180 && (hasCoarse || touchPoints > 0)) return 'tablet';
    if (w >= 1280 && h >= 720 && hasCoarse && !hasFine) return 'smartboard';
    if (w <= 1024 && !hasFine) return 'tablet';
    return 'desktop';
  }

  function computeScale(prefs, profile) {
    if (prefs.scale === 'auto') {
      var base = PROFILE_AUTO_SCALE[profile] || 1.0;
      if (prefs.smartboard && base < 1.15) return 1.15;
      return base;
    }
    return SCALE_MAP[prefs.scale] || 1.0;
  }

  function resolveTheme(prefs) {
    if (prefs.theme === 'light' || prefs.theme === 'dark') return prefs.theme;
    var sysDark = false;
    if (typeof window !== 'undefined' && window.matchMedia) {
      sysDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return sysDark ? 'dark' : 'light';
  }

  function resolveMotion(prefs) {
    if (prefs.reducedMotion) return 'reduce';
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'reduce';
    }
    return 'normal';
  }

  function syncEmbeddedIframes(prefs, resolved) {
    if (typeof document === 'undefined') return;
    var iframes = document.querySelectorAll('iframe');
    for (var i = 0; i < iframes.length; i++) {
      try {
        if (iframes[i].contentWindow) {
          iframes[i].contentWindow.postMessage({
            type: 'ROTALI_APPEARANCE_UPDATE',
            prefs: prefs,
            resolved: resolved
          }, '*');
        }
      } catch (e) {}
    }
  }

  function triggerSafeResize() {
    if (typeof window === 'undefined') return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      try {
        window.dispatchEvent(new Event('resize'));
      } catch (e) {}
    }, 60);
  }

  function applyPrefs(prefs) {
    if (typeof document === 'undefined') return;
    var root = document.documentElement;
    var profile = detectDeviceProfile({ manualSmartboard: prefs.smartboard });
    var scaleVal = computeScale(prefs, profile);
    var resolvedTheme = resolveTheme(prefs);
    var resolvedMotion = resolveMotion(prefs);
    var isEmbedded = root.getAttribute('data-rf-embedded') === '1' || (typeof window !== 'undefined' && window.self !== window.top);

    if (isEmbedded) root.setAttribute('data-rf-embedded', '1');
    root.style.setProperty('--rf-scale', String(scaleVal));
    root.setAttribute('data-rf-profile', profile);
    root.setAttribute('data-rf-scale-mode', prefs.scale);
    root.setAttribute('data-rf-theme', prefs.theme);
    root.setAttribute('data-rf-theme-resolved', resolvedTheme);
    root.setAttribute('data-rf-contrast', prefs.highContrast ? 'high' : 'normal');
    root.setAttribute('data-rf-motion', resolvedMotion);
    root.setAttribute('data-rf-smartboard', prefs.smartboard ? 'on' : 'off');

    if (document.body) {
      if (prefs.smartboard) {
        document.body.classList.add('smartboard-mode');
      } else {
        document.body.classList.remove('smartboard-mode');
      }
    }

    if (typeof global.AppState === 'object' && global.AppState) {
      global.AppState.isSmartboardMode = prefs.smartboard;
    }

    updatePanelUI(prefs, profile, scaleVal, resolvedTheme);
    syncEmbeddedIframes(prefs, {
      profile: profile,
      scale: scaleVal,
      theme: resolvedTheme,
      motion: resolvedMotion
    });
    triggerSafeResize();
  }

  function getPrefs() {
    return loadPrefs();
  }

  function setPref(key, value) {
    var cur = loadPrefs();
    cur[key] = value;
    var clean = sanitizePrefs(cur);
    savePrefs(clean);
    applyPrefs(clean);
    return clean;
  }

  function togglePref(key) {
    if (key === 'smartboard') {
      return setSmartboard();
    }
    var cur = loadPrefs();
    return setPref(key, !cur[key]);
  }

  function resetDefaults() {
    var clean = Object.assign({}, DEFAULTS);
    savePrefs(clean);
    applyPrefs(clean);
    if (typeof global.showToast === 'function') {
      global.showToast('Görünüm ve erişilebilirlik ayarları varsayılana döndürüldü.', 'info');
    }
    return clean;
  }

  function setSmartboard(flag) {
    var cur = loadPrefs();
    var next = typeof flag === 'boolean' ? flag : !cur.smartboard;
    setPref('smartboard', next);
    if (typeof global.showToast === 'function') {
      global.showToast(
        next ? 'Akıllı Tahta Modu etkinleştirildi (Çıkış: ESC veya sağ üstteki çubuk).' : 'Akıllı Tahta Modundan çıkıldı.',
        'info'
      );
    }
    return next;
  }

  function isFullscreenActive() {
    if (typeof document === 'undefined') return false;
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement);
  }

  function toggleFullscreen() {
    if (typeof document === 'undefined') return Promise.resolve(false);
    var docEl = document.documentElement;
    if (isFullscreenActive()) {
      var exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen;
      if (exitFn) {
        return Promise.resolve(exitFn.call(document)).then(function () {
          updateFullscreenButtonState();
          return false;
        }).catch(function () { return false; });
      }
      return Promise.resolve(false);
    }
    var reqFn = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.mozRequestFullScreen;
    if (!reqFn) {
      if (typeof global.showToast === 'function') {
        global.showToast('Bu tarayıcı tam ekran API\'sini desteklemiyor; mevcut pencere düzeni korundu.', 'info');
      }
      return Promise.resolve(false);
    }
    return Promise.resolve(reqFn.call(docEl)).then(function () {
      updateFullscreenButtonState();
      return true;
    }).catch(function () {
      if (typeof global.showToast === 'function') {
        global.showToast('Tam ekran başlatılamadı; sayfa düzeni bozulmadan devam ediliyor.', 'info');
      }
      return false;
    });
  }

  function updateFullscreenButtonState() {
    if (!panelEl) return;
    var fsBtn = panelEl.querySelector('[data-rf-action="fullscreen"]');
    if (fsBtn) {
      var active = isFullscreenActive();
      fsBtn.setAttribute('aria-checked', active ? 'true' : 'false');
    }
  }

  function buildPanelMarkup() {
    return '' +
      '<div class="rf-panel-header">' +
        '<h2 id="rf-panel-title" class="rf-panel-title">' +
          '<svg class="rf-trigger-icon" viewBox="0 0 24 24" aria-hidden="true">' +
            '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/>' +
            '<path d="M12 2.5A9.5 9.5 0 0 0 12 21.5Z" fill="currentColor"/>' +
          '</svg>' +
          '<span>Görünüm ve Erişilebilirlik</span>' +
        '</h2>' +
        '<button type="button" class="rf-panel-close" data-rf-close aria-label="Ayar panelini kapat">✕</button>' +
      '</div>' +

      '<div class="rf-section">' +
        '<div class="rf-section-label"><span>Ekran Ölçeği</span><span id="rf-scale-readout">%100</span></div>' +
        '<div class="rf-segment-grid cols-4" role="group" aria-label="Ekran ölçeği">' +
          '<button type="button" class="rf-seg-btn" data-rf-scale="auto" aria-pressed="false"><span>Otomatik</span><small>Akıllı</small><span class="rf-seg-check">✔ Aktif</span></button>' +
          '<button type="button" class="rf-seg-btn" data-rf-scale="normal" aria-pressed="false"><span>Normal</span><small>%100</small><span class="rf-seg-check">✔ Aktif</span></button>' +
          '<button type="button" class="rf-seg-btn" data-rf-scale="large" aria-pressed="false"><span>Büyük</span><small>%115</small><span class="rf-seg-check">✔ Aktif</span></button>' +
          '<button type="button" class="rf-seg-btn" data-rf-scale="xlarge" aria-pressed="false"><span>Çok büyük</span><small>%130</small><span class="rf-seg-check">✔ Aktif</span></button>' +
        '</div>' +
      '</div>' +

      '<div class="rf-section">' +
        '<div class="rf-section-label"><span>Tema</span><span id="rf-theme-readout">Cihaza göre</span></div>' +
        '<div class="rf-segment-grid cols-3" role="group" aria-label="Tema seçimi">' +
          '<button type="button" class="rf-seg-btn" data-rf-theme="system" aria-pressed="false"><span>🌓 Cihaza göre</span><span class="rf-seg-check">✔ Aktif</span></button>' +
          '<button type="button" class="rf-seg-btn" data-rf-theme="light" aria-pressed="false"><span>☀️ Açık</span><span class="rf-seg-check">✔ Aktif</span></button>' +
          '<button type="button" class="rf-seg-btn" data-rf-theme="dark" aria-pressed="false"><span>🌙 Koyu</span><span class="rf-seg-check">✔ Aktif</span></button>' +
        '</div>' +
      '</div>' +

      '<div class="rf-section">' +
        '<div class="rf-section-label"><span>Ek Seçenekler</span></div>' +
        '<div class="rf-toggle-list">' +
          '<button type="button" class="rf-toggle-row" role="switch" data-rf-toggle="smartboard" aria-checked="false">' +
            '<span>🖥️ Akıllı tahta modu</span>' +
            '<span class="rf-switch-pill" aria-hidden="true"></span>' +
          '</button>' +
          '<button type="button" class="rf-toggle-row" role="switch" data-rf-action="fullscreen" aria-checked="false">' +
            '<span>⛶ Tam ekran</span>' +
            '<span class="rf-switch-pill" aria-hidden="true"></span>' +
          '</button>' +
          '<button type="button" class="rf-toggle-row" role="switch" data-rf-toggle="highContrast" aria-checked="false">' +
            '<span>◐ Yüksek kontrast</span>' +
            '<span class="rf-switch-pill" aria-hidden="true"></span>' +
          '</button>' +
          '<button type="button" class="rf-toggle-row" role="switch" data-rf-toggle="reducedMotion" aria-checked="false">' +
            '<span>🎞️ Hareketli animasyonları azalt</span>' +
            '<span class="rf-switch-pill" aria-hidden="true"></span>' +
          '</button>' +
        '</div>' +
      '</div>' +

      '<div class="rf-panel-footer">' +
        '<button type="button" class="rf-reset-btn" data-rf-action="reset">↺ Varsayılan ayarlara dön</button>' +
        '<p class="rf-panel-hint">Akıllı tahtalarda Büyük veya Çok büyük ekran ölçeğini tercih edebilirsiniz. Görünüm ayarlarınız bu cihazda hatırlanır.</p>' +
      '</div>';
  }

  function ensurePanelDOM() {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.documentElement.getAttribute('data-rf-embedded') === '1') return;

    triggerEl = document.getElementById('rf-appearance-trigger');
    if (!backdropEl) {
      backdropEl = document.getElementById('rf-appearance-backdrop');
      if (!backdropEl) {
        backdropEl = document.createElement('div');
        backdropEl.id = 'rf-appearance-backdrop';
        backdropEl.setAttribute('aria-hidden', 'true');
        document.body.appendChild(backdropEl);
      }
      backdropEl.addEventListener('click', function () {
        togglePanel(false);
      });
    }

    if (!panelEl) {
      panelEl = document.getElementById('rf-appearance-panel');
      if (!panelEl) {
        panelEl = document.createElement('div');
        panelEl.id = 'rf-appearance-panel';
        panelEl.setAttribute('role', 'dialog');
        panelEl.setAttribute('aria-modal', 'false');
        panelEl.setAttribute('aria-labelledby', 'rf-panel-title');
        panelEl.innerHTML = buildPanelMarkup();
        document.body.appendChild(panelEl);
      }
      bindPanelEvents(panelEl);
    }
  }

  function bindPanelEvents(panel) {
    if (!panel || panel.getAttribute('data-rf-bound') === '1') return;
    panel.setAttribute('data-rf-bound', '1');

    var scaleBtns = panel.querySelectorAll('[data-rf-scale]');
    for (var i = 0; i < scaleBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          setPref('scale', btn.getAttribute('data-rf-scale'));
        });
      })(scaleBtns[i]);
    }

    var themeBtns = panel.querySelectorAll('[data-rf-theme]');
    for (var j = 0; j < themeBtns.length; j++) {
      (function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          setPref('theme', btn.getAttribute('data-rf-theme'));
        });
      })(themeBtns[j]);
    }

    var toggleBtns = panel.querySelectorAll('[data-rf-toggle]');
    for (var k = 0; k < toggleBtns.length; k++) {
      (function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          togglePref(btn.getAttribute('data-rf-toggle'));
        });
      })(toggleBtns[k]);
    }

    var fsBtn = panel.querySelector('[data-rf-action="fullscreen"]');
    if (fsBtn) {
      fsBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleFullscreen();
      });
    }

    var resetBtn = panel.querySelector('[data-rf-action="reset"]');
    if (resetBtn) {
      resetBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        resetDefaults();
      });
    }

    var closeBtns = panel.querySelectorAll('[data-rf-close]');
    for (var m = 0; m < closeBtns.length; m++) {
      (function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          togglePanel(false);
        });
      })(closeBtns[m]);
    }
  }

  function updatePanelUI(prefs, profile, scaleVal, resolvedTheme) {
    if (!panelEl) return;
    var scaleBtns = panelEl.querySelectorAll('[data-rf-scale]');
    for (var i = 0; i < scaleBtns.length; i++) {
      scaleBtns[i].setAttribute('aria-pressed', scaleBtns[i].getAttribute('data-rf-scale') === prefs.scale ? 'true' : 'false');
    }
    var themeBtns = panelEl.querySelectorAll('[data-rf-theme]');
    for (var j = 0; j < themeBtns.length; j++) {
      themeBtns[j].setAttribute('aria-pressed', themeBtns[j].getAttribute('data-rf-theme') === prefs.theme ? 'true' : 'false');
    }
    var toggleMap = {
      smartboard: prefs.smartboard,
      highContrast: prefs.highContrast,
      reducedMotion: prefs.reducedMotion
    };
    Object.keys(toggleMap).forEach(function (k) {
      var btn = panelEl.querySelector('[data-rf-toggle="' + k + '"]');
      if (btn) btn.setAttribute('aria-checked', toggleMap[k] ? 'true' : 'false');
    });

    var sRead = panelEl.querySelector('#rf-scale-readout');
    if (sRead) {
      var pct = Math.round(scaleVal * 100);
      var pNames = { mobile: 'Telefon', tablet: 'Tablet', desktop: 'Bilgisayar', smartboard: 'Akıllı Tahta' };
      sRead.textContent = '%' + pct + ' (' + (pNames[profile] || '') + ')';
    }
    var tRead = panelEl.querySelector('#rf-theme-readout');
    if (tRead) {
      var tMap = { system: 'Cihaza göre (' + (resolvedTheme === 'dark' ? 'Koyu' : 'Açık') + ')', light: 'Açık', dark: 'Koyu' };
      tRead.textContent = tMap[prefs.theme] || 'Açık';
    }
    updateFullscreenButtonState();
  }

  function togglePanel(forceOpen) {
    ensurePanelDOM();
    if (!panelEl || !backdropEl) return false;
    var currentlyOpen = panelEl.classList.contains('open');
    var nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !currentlyOpen;

    if (nextOpen) {
      lastFocusedBeforeOpen = document.activeElement;
      panelEl.classList.add('open');
      backdropEl.classList.add('open');
      if (triggerEl) triggerEl.setAttribute('aria-expanded', 'true');
      applyPrefs(loadPrefs());
      var closeBtn = panelEl.querySelector('[data-rf-close]');
      if (closeBtn) closeBtn.focus();
    } else {
      panelEl.classList.remove('open');
      backdropEl.classList.remove('open');
      if (triggerEl) triggerEl.setAttribute('aria-expanded', 'false');
      if (lastFocusedBeforeOpen && typeof lastFocusedBeforeOpen.focus === 'function') {
        lastFocusedBeforeOpen.focus();
      }
      lastFocusedBeforeOpen = null;
    }
    return nextOpen;
  }

  function bindGlobalListeners() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (panelEl && panelEl.classList.contains('open')) {
          e.preventDefault();
          togglePanel(false);
          return;
        }
        var cur = loadPrefs();
        if (cur.smartboard && document.documentElement.getAttribute('data-rf-embedded') !== '1') {
          setSmartboard(false);
        }
      }
    });

    document.addEventListener('fullscreenchange', updateFullscreenButtonState);
    document.addEventListener('webkitfullscreenchange', updateFullscreenButtonState);

    window.addEventListener('storage', function (e) {
      if (e.key === STORAGE_KEY) {
        applyPrefs(loadPrefs());
      }
    });

    window.addEventListener('message', function (e) {
      if (e && e.data && e.data.type === 'ROTALI_APPEARANCE_UPDATE' && e.data.prefs) {
        applyPrefs(sanitizePrefs(e.data.prefs));
      }
    });

    document.addEventListener('load', function (e) {
      if (e && e.target && e.target.tagName === 'IFRAME') {
        var cur = loadPrefs();
        syncEmbeddedIframes(cur, {
          profile: detectDeviceProfile({ manualSmartboard: cur.smartboard }),
          scale: computeScale(cur, detectDeviceProfile({ manualSmartboard: cur.smartboard })),
          theme: resolveTheme(cur),
          motion: resolveMotion(cur)
        });
      }
    }, true);

    if (window.matchMedia) {
      mediaDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');
      mediaReduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      var onMediaChange = function () { applyPrefs(loadPrefs()); };
      if (mediaDarkQuery.addEventListener) {
        mediaDarkQuery.addEventListener('change', onMediaChange);
        mediaReduceQuery.addEventListener('change', onMediaChange);
      } else if (mediaDarkQuery.addListener) {
        mediaDarkQuery.addListener(onMediaChange);
        mediaReduceQuery.addListener(onMediaChange);
      }
    }

    var onWinResize = function () {
      var prefs = loadPrefs();
      if (prefs.scale === 'auto') {
        applyPrefs(prefs);
      }
    };
    window.addEventListener('resize', onWinResize);
    window.addEventListener('orientationchange', onWinResize);
  }

  function init() {
    var prefs = loadPrefs();
    applyPrefs(prefs);
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
          ensurePanelDOM();
          applyPrefs(loadPrefs());
        });
      } else {
        ensurePanelDOM();
        applyPrefs(loadPrefs());
      }
    }
    bindGlobalListeners();
  }

  if (typeof window !== 'undefined') {
    init();
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULTS: DEFAULTS,
    SCALE_MAP: SCALE_MAP,
    getPrefs: getPrefs,
    setPref: setPref,
    togglePref: togglePref,
    resetDefaults: resetDefaults,
    detectDeviceProfile: detectDeviceProfile,
    computeScale: computeScale,
    resolveTheme: resolveTheme,
    togglePanel: togglePanel,
    toggleFullscreen: toggleFullscreen,
    setSmartboard: setSmartboard,
    apply: function () { applyPrefs(loadPrefs()); }
  };

  global.RotaliAppearance = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
