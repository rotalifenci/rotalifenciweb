// ============================================================================
// MİRASIN İZİNDE — 3B Etkileşimli Sesli Keşif Noktaları Sistemi
// 13 bağımsız bilgi noktası • Derinlik/arka yüz gizleme • Çakışma önleme
// Cümle vurgulu tam MP3 oynatıcı • 01 ↔ 07 geçişi • Admin düzenleme modu
// ============================================================================

window.KesifNoktalariSistemi = {
  STORAGE_KEY: "miras_kesif_ilerleme_v1",
  ADMIN_OVERRIDES_KEY: "miras_kesif_admin_overrides_v1",

  _engine: null,
  _rec: null,
  _dataset: null,
  _points: [],
  _pinLayer: null,
  _svgLayer: null,
  _tooltipEl: null,
  _hudEl: null,
  _listEl: null,
  _drawerEl: null,
  _adminEl: null,
  _pinItems: [],
  _pinsVisible: true,
  _activeId: null,
  _showText: true,
  _audio: null,
  _rate: 1.0,
  _vol: 1.0,
  _muted: false,
  _savedCamBeforeOpen: null,
  _camLerp: null,
  _adminMode: false,
  _progress: {}, // { [monId]: { [pointId]: { status, currentTime, duration } } }
  _last01Time: 0,
  _highlightRing: null,
  _highlightTimer: 0,
  _rafHighlight: 0,

  hasDataset(monId) {
    return Boolean(window.KESIF_NOKTALARI && window.KESIF_NOKTALARI[monId]);
  },

  _loadProgress() {
    try {
      this._progress = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}") || {};
    } catch (_) {
      this._progress = {};
    }
  },

  _saveProgress() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this._progress));
    } catch (_) {}
  },

  _getPointProgress(monId, ptId) {
    return (this._progress[monId] && this._progress[monId][ptId]) || { status: "kesfedilmedi", currentTime: 0, duration: 0 };
  },

  _setPointProgress(monId, ptId, patch) {
    if (!this._progress[monId]) this._progress[monId] = {};
    const cur = this._getPointProgress(monId, ptId);
    this._progress[monId][ptId] = { ...cur, ...patch };
    this._saveProgress();
  },

  _loadAdminOverrides(monId) {
    try {
      const all = JSON.parse(localStorage.getItem(this.ADMIN_OVERRIDES_KEY) || "{}") || {};
      return all[monId] || {};
    } catch (_) {
      return {};
    }
  },

  _saveAdminOverride(monId, ptId, normPos, camDist) {
    try {
      const all = JSON.parse(localStorage.getItem(this.ADMIN_OVERRIDES_KEY) || "{}") || {};
      if (!all[monId]) all[monId] = {};
      all[monId][ptId] = { normPos, kameraMesafe: camDist };
      localStorage.setItem(this.ADMIN_OVERRIDES_KEY, JSON.stringify(all));
    } catch (_) {}
  },

  _isAdminUser() {
    try {
      return (
        localStorage.getItem("sivas_admin_auth") === "1" ||
        sessionStorage.getItem("sivas_admin_auth") === "1" ||
        Boolean(window.currentUser?.role === "admin") ||
        document.getElementById("tab-admin")?.classList.contains("active")
      );
    } catch (_) {
      return false;
    }
  },

  _esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  },

  _fmt(sec) {
    if (!isFinite(sec) || sec < 0) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  },

  _ensureDOM() {
    this._loadProgress();
    if (!this._tooltipEl) {
      const t = document.createElement("div");
      t.className = "kn-tooltip";
      document.body.appendChild(t);
      this._tooltipEl = t;
    }
    if (!this._hudEl) {
      const h = document.createElement("div");
      h.className = "kn-hud-bar";
      h.id = "knHudBar";
      document.body.appendChild(h);
      this._hudEl = h;
    }
    if (!this._listEl) {
      const l = document.createElement("div");
      l.className = "kn-list-popover";
      l.id = "knListPopover";
      document.body.appendChild(l);
      this._listEl = l;
    }
    if (!this._drawerEl) {
      const d = document.createElement("aside");
      d.className = "kn-drawer";
      d.id = "knAudioDrawer";
      d.setAttribute("role", "region");
      d.setAttribute("aria-label", "Keşif Noktası Bilgi ve Ses Paneli");
      document.body.appendChild(d);
      this._drawerEl = d;
    }
    if (!this._adminEl) {
      const a = document.createElement("div");
      a.className = "kn-admin-box";
      a.id = "knAdminBox";
      document.body.appendChild(a);
      this._adminEl = a;
    }
  },

  mountForStop(engine, rec) {
    this.unmount();
    if (!rec?.stop || !this.hasDataset(rec.stop.id)) return false;
    this._ensureDOM();
    this._engine = engine;
    this._rec = rec;
    this._dataset = window.KESIF_NOKTALARI[rec.stop.id];
    const ov = this._loadAdminOverrides(rec.stop.id);
    this._points = (this._dataset.noktalar || []).map((pt) => ({
      ...pt,
      normPos: ov[pt.id]?.normPos || pt.normPos,
      kameraMesafe: ov[pt.id]?.kameraMesafe || pt.kameraMesafe || 0.85,
    }));

    // Eski hotspot katmanını gizle
    if (engine.hotspotLayer) engine.hotspotLayer.innerHTML = "";
    engine.hotspotDomItems = [];

    // 3B canvas üzerine bağlanan pin katmanı + ince bağlantı çizgileri SVG
    const host = engine.container;
    const wrap = document.createElement("div");
    wrap.className = "kn-pin-wrap";
    wrap.innerHTML = `<svg class="kn-connector-svg"></svg>`;
    host.appendChild(wrap);
    this._pinLayer = wrap;
    this._svgLayer = wrap.querySelector("svg");

    const isShortRoute = Number(window.MirasJourney?.state?.durationMinutes || 0) > 0 && Number(window.MirasJourney?.state?.durationMinutes) <= 30;
    const s = rec.size;
    const c = rec.center;

    this._pinItems = this._points.map((pt) => {
      const wp = new THREE.Vector3(
        c.x + pt.normPos[0] * s.x,
        Math.max(0.9, pt.normPos[1] * s.y),
        c.z + pt.normPos[2] * s.z
      );
      const nrm = new THREE.Vector3(pt.normal?.[0] ?? 0, pt.normal?.[1] ?? 0.3, pt.normal?.[2] ?? 1).normalize();
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `kn-pin${pt.num === "01" ? " kn-pin-identity" : ""}${(isShortRoute && pt.oncelikli) ? " priority-ring" : ""}`;
      btn.style.background = pt.renk;
      btn.setAttribute("data-kn-id", pt.id);
      btn.setAttribute("aria-label", `${pt.num} • ${pt.baslik} — Dinlemek için tıkla`);
      btn.innerHTML = pt.num === "01"
        ? `<span class="kn-pin-ico">${pt.simge}</span><span class="kn-pin-num">01</span><span style="font-size:10px;margin-left:1px;">🔊</span>`
        : `<span class="kn-pin-num">${pt.num}</span><span class="kn-pin-ico">${pt.simge}</span>`;

      btn.addEventListener("pointerenter", (e) => this._showTooltip(pt, e));
      btn.addEventListener("pointermove", (e) => this._moveTooltip(e));
      btn.addEventListener("pointerleave", () => this._hideTooltip());
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this._adminMode) {
          this._openAdminForPoint(pt);
        } else {
          this.openPoint(pt.id);
        }
      });
      wrap.appendChild(btn);
      return { pt, el: btn, worldPos: wp, normal: nrm, sx: 0, sy: 0, visible: true };
    });

    // Manuel fare/dokunmatik sürükleme başlarsa kamera lerp'ini hemen kullanıcıya bırak
    const cancelLerp = () => { this._camLerp = null; };
    host.addEventListener("pointerdown", cancelLerp, { passive: true });
    this._cancelLerpFn = () => host.removeEventListener("pointerdown", cancelLerp);

    this._renderHud();
    this._refreshPinStates();
    this.updatePositions();
    this._hudEl.classList.add("show");
    return true;
  },

  unmount() {
    this.stopAudio();
    this._camLerp = null;
    if (this._cancelLerpFn) { this._cancelLerpFn(); this._cancelLerpFn = null; }
    if (this._highlightRing?.parent) {
      this._highlightRing.parent.remove(this._highlightRing);
      this._highlightRing = null;
    }
    if (this._pinLayer?.parentNode) this._pinLayer.parentNode.removeChild(this._pinLayer);
    this._pinLayer = null;
    this._svgLayer = null;
    this._pinItems = [];
    this._hideTooltip();
    this._hudEl?.classList.remove("show");
    this._listEl?.classList.remove("open");
    this._drawerEl?.classList.remove("open");
    this._adminEl?.classList.remove("open");
    this._activeId = null;
    this._rec = null;
    this._dataset = null;
    this._adminMode = false;
  },

  _showTooltip(pt, e) {
    if (!this._tooltipEl) return;
    const st = this._getPointProgress(this._dataset?.monumentId, pt.id).status;
    const stText = st === "tamamlandi" ? " • Tamamlandı ✓" : (st === "yarim_kaldi" ? " • Yarım kaldı" : "");
    this._tooltipEl.innerHTML = `<strong>${pt.num} • ${this._esc(pt.baslik)}</strong>${pt.etiket ? `${this._esc(pt.etiket)}<br>` : ""}Dinlemek için tıkla${stText}`;
    this._tooltipEl.style.display = "block";
    this._moveTooltip(e);
  },

  _moveTooltip(e) {
    if (!this._tooltipEl || this._tooltipEl.style.display !== "block") return;
    this._tooltipEl.style.left = `${Math.min(window.innerWidth - 220, e.clientX + 14)}px`;
    this._tooltipEl.style.top = `${Math.max(12, e.clientY - 46)}px`;
  },

  _hideTooltip() {
    if (this._tooltipEl) this._tooltipEl.style.display = "none";
  },

  _countProgress() {
    if (!this._dataset) return { done: 0, total: 0 };
    const req = this._points.filter((p) => !p.istegeBagli && p.sesSuresi > 0);
    const done = req.filter((p) => this._getPointProgress(this._dataset.monumentId, p.id).status === "tamamlandi").length;
    return { done, total: req.length };
  },

  _renderHud() {
    if (!this._hudEl || !this._dataset) return;
    const { done, total } = this._countProgress();
    const showAdmin = this._isAdminUser();
    this._hudEl.innerHTML = `
      <span class="kn-hud-pill" id="knProgPill">🎧 Keşfedilen Bilgi Noktaları ${done}/${total}</span>
      <button type="button" class="kn-hud-pill kn-hud-btn${this._pinsVisible ? " active" : ""}" id="knTogglePinsBtn">
        ${this._pinsVisible ? "👁 Bilgi Noktalarını Gizle" : "👁 Bilgi Noktalarını Göster"}
      </button>
      <button type="button" class="kn-hud-pill kn-hud-btn" id="knOpenListBtn">📋 Keşif Noktaları</button>
      ${showAdmin ? `<button type="button" class="kn-hud-pill kn-hud-btn admin${this._adminMode ? " active" : ""}" id="knAdminToggleBtn">⚙ Bilgi Noktası Düzenle</button>` : ""}
    `;
    document.getElementById("knTogglePinsBtn")?.addEventListener("click", () => {
      this._pinsVisible = !this._pinsVisible;
      if (this._pinLayer) this._pinLayer.style.display = this._pinsVisible ? "block" : "none";
      this._renderHud();
    });
    document.getElementById("knOpenListBtn")?.addEventListener("click", () => this.toggleList());
    document.getElementById("knAdminToggleBtn")?.addEventListener("click", () => {
      this._adminMode = !this._adminMode;
      this._renderHud();
      if (!this._adminMode) this._adminEl?.classList.remove("open");
      else if (this._points[0]) this._openAdminForPoint(this._points[0]);
    });
  },

  _refreshPinStates() {
    if (!this._dataset) return;
    const monId = this._dataset.monumentId;
    this._pinItems.forEach((item) => {
      const st = this._getPointProgress(monId, item.pt.id).status;
      item.el.classList.toggle("active", item.pt.id === this._activeId);
      item.el.classList.toggle("playing", item.pt.id === this._activeId && this._audio && !this._audio.paused);
      item.el.classList.toggle("done", st === "tamamlandi");
      let badge = item.el.querySelector(".kn-pin-state");
      if (st === "tamamlandi") {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "kn-pin-state";
          item.el.appendChild(badge);
        }
        badge.className = "kn-pin-state";
        badge.textContent = "✓";
      } else if (st === "yarim_kaldi") {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "kn-pin-state partial";
          item.el.appendChild(badge);
        }
        badge.className = "kn-pin-state partial";
        badge.textContent = "▶";
      } else if (badge) {
        badge.remove();
      }
    });
    const pill = document.getElementById("knProgPill");
    if (pill) {
      const { done, total } = this._countProgress();
      pill.textContent = `🎧 Keşfedilen Bilgi Noktaları ${done}/${total}`;
    }
    if (this._listEl?.classList.contains("open")) this._renderList();
  },

  toggleList() {
    if (!this._listEl) return;
    const open = !this._listEl.classList.contains("open");
    if (open) this._renderList();
    this._listEl.classList.toggle("open", open);
  },

  _renderList() {
    if (!this._listEl || !this._dataset) return;
    const monId = this._dataset.monumentId;
    const rows = this._points.map((pt) => {
      const pr = this._getPointProgress(monId, pt.id);
      const stLbl = pr.status === "tamamlandi" ? "✅ Tamamlandı"
        : (pr.status === "yarim_kaldi" ? "⏸ Yarım kaldı"
        : (this._activeId === pt.id && this._audio && !this._audio.paused ? "🔊 Dinleniyor" : "Keşfedilmedi"));
      const opt = pt.istegeBagli ? " • İsteğe bağlı" : (pt.oncelikli ? " • ⭐ Önerilen" : "");
      return `
        <button type="button" class="kn-list-row${this._activeId === pt.id ? " active" : ""}" data-kn-pick="${pt.id}">
          <span class="kn-list-badge" style="background:${pt.renk};">${pt.num}</span>
          <span class="kn-list-info">
            <span class="kn-list-title">${pt.simge} ${this._esc(pt.baslik)}</span>
            <span class="kn-list-meta">${this._fmt(pt.sesSuresi || 0)} • ${stLbl}${opt}</span>
          </span>
        </button>
      `;
    }).join("");
    this._listEl.innerHTML = `
      <div class="kn-list-head">
        <span>Keşif Noktaları (${this._points.length})</span>
        <button type="button" class="kn-close-btn" id="knListClose" style="width:26px;height:26px;font-size:16px;">&times;</button>
      </div>
      <div class="kn-list-body">${rows}</div>
    `;
    document.getElementById("knListClose")?.addEventListener("click", () => this._listEl.classList.remove("open"));
    this._listEl.querySelectorAll("[data-kn-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._listEl.classList.remove("open");
        this.openPoint(btn.getAttribute("data-kn-pick"));
      });
    });
  },

  // --- Kamera & Derinlik & Çakışma Önleme (Her Karede Çağrılır!) ---
  updatePositions() {
    if (!this._engine || !this._rec || !this._pinItems.length || !this._pinsVisible) return;

    // Yumuşak kamera geçişi (kullanıcı sürüklerse iptal edilir)
    if (this._camLerp && this._engine.camera) {
      const l = this._camLerp;
      l.t = Math.min(1, l.t + 0.045);
      const e = 1 - Math.pow(1 - l.t, 3);
      this._engine.camera.position.lerpVectors(l.fromPos, l.toPos, e);
      if (this._engine.controls?.target) {
        this._engine.controls.target.lerpVectors(l.fromTarget, l.toTarget, e);
      } else {
        this._engine.camera.lookAt(l.toTarget);
      }
      if (l.t >= 1) this._camLerp = null;
    }

    // Kısa süreli mimari vurgu halkası animasyonu
    if (this._highlightRing && this._highlightTimer > 0) {
      this._highlightTimer = Math.max(0, this._highlightTimer - 0.016);
      const p = 1 - this._highlightTimer / 2.2;
      const sc = 0.8 + p * 1.1;
      this._highlightRing.scale.setScalar(sc);
      this._highlightRing.material.opacity = Math.max(0, (1 - p) * 0.85);
      if (this._highlightTimer <= 0 && this._highlightRing.parent) {
        this._highlightRing.parent.remove(this._highlightRing);
      }
    }

    const host = this._engine.container;
    const w = host.clientWidth;
    const h = host.clientHeight;
    const camPos = this._engine.camera.position;
    const v = new THREE.Vector3();
    const toCam = new THREE.Vector3();

    const visibleItems = [];
    this._pinItems.forEach((item) => {
      v.copy(item.worldPos).project(this._engine.camera);
      if (v.z > 1 || v.z < -1) {
        item.visible = false;
        item.el.classList.add("hidden-back");
        return;
      }
      // Arka yüz gizleme: kamera ile nokta normalinin iç çarpımı (01/04/12 üst/ana noktalar daha geniş açıdan görünür)
      toCam.copy(camPos).sub(item.worldPos).normalize();
      const dot = toCam.dot(item.normal);
      const threshold = (item.pt.id === this._activeId || item.pt.num === "04" || item.pt.num === "12") ? -0.45 : -0.18;
      if (dot < threshold) {
        item.visible = false;
        item.el.classList.add("hidden-back");
        return;
      }
      item.visible = true;
      item.el.classList.remove("hidden-back");
      item.ax = (v.x * 0.5 + 0.5) * w;
      item.ay = (-v.y * 0.5 + 0.5) * h;
      item.sx = item.ax;
      item.sy = item.ay;
      visibleItems.push(item);
    });

    // Basit ekran-alanı çakışma ayırma + ince bağlantı çizgileri
    const minDist = 46;
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < visibleItems.length; i++) {
        for (let j = i + 1; j < visibleItems.length; j++) {
          const a = visibleItems[i];
          const b = visibleItems[j];
          const dx = b.sx - a.sx;
          const dy = b.sy - a.sy;
          const dist = Math.hypot(dx, dy);
          if (dist < minDist) {
            const nx = dist > 0.01 ? dx / dist : 1;
            const ny = dist > 0.01 ? dy / dist : 0;
            const push = (minDist - dist) * 0.5;
            a.sx -= nx * push;
            a.sy -= ny * push;
            b.sx += nx * push;
            b.sy += ny * push;
          }
        }
      }
    }

    let linesHtml = "";
    visibleItems.forEach((it) => {
      it.sx = Math.max(24, Math.min(w - 24, it.sx));
      it.sy = Math.max(24, Math.min(h - 24, it.sy));
      it.el.style.left = `${it.sx}px`;
      it.el.style.top = `${it.sy}px`;
      if (Math.hypot(it.sx - it.ax, it.sy - it.ay) > 6) {
        linesHtml += `<line x1="${it.ax.toFixed(1)}" y1="${it.ay.toFixed(1)}" x2="${it.sx.toFixed(1)}" y2="${it.sy.toFixed(1)}" stroke="${it.pt.renk}" stroke-width="1.6" stroke-dasharray="3 2" opacity="0.82"/>`;
        linesHtml += `<circle cx="${it.ax.toFixed(1)}" cy="${it.ay.toFixed(1)}" r="3.2" fill="${it.pt.renk}" stroke="#fff" stroke-width="1"/>`;
      }
    });
    if (this._svgLayer) this._svgLayer.innerHTML = linesHtml;
  },

  _flyCameraTo(pt, worldPos) {
    if (!this._engine?.camera || !this._rec) return;
    if (!this._savedCamBeforeOpen) {
      this._savedCamBeforeOpen = {
        pos: this._engine.camera.position.clone(),
        target: this._engine.controls?.target?.clone() || this._rec.center.clone(),
      };
    }
    const s = this._rec.size;
    const c = this._rec.center;
    const kt = pt.kameraHedef
      ? new THREE.Vector3(c.x + pt.kameraHedef[0] * s.x, Math.max(1.2, pt.kameraHedef[1] * s.y), c.z + pt.kameraHedef[2] * s.z)
      : worldPos.clone();
    const nrm = new THREE.Vector3(pt.normal?.[0] ?? 0, Math.max(0.18, pt.normal?.[1] ?? 0.2), pt.normal?.[2] ?? 1).normalize();
    const dist = Math.max(12, Math.max(s.x, s.y, s.z) * (pt.kameraMesafe || 0.85) * 0.62);
    const toPos = kt.clone().addScaledVector(nrm, dist);
    toPos.y = Math.max(2.6, toPos.y);

    this._camLerp = {
      t: 0,
      fromPos: this._engine.camera.position.clone(),
      toPos,
      fromTarget: this._engine.controls?.target?.clone() || c.clone(),
      toTarget: kt,
    };

    // Kısa süreli mimari ışık vurgusu halkası
    if (window.THREE && this._engine.scene) {
      if (this._highlightRing?.parent) this._highlightRing.parent.remove(this._highlightRing);
      const geo = new THREE.RingGeometry(1.1, 1.55, 28);
      const mat = new THREE.MeshBasicMaterial({ color: pt.renk, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthTest: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(worldPos);
      mesh.lookAt(toPos);
      this._engine.scene.add(mesh);
      this._highlightRing = mesh;
      this._highlightTimer = 2.2;
    }
  },

  restorePrevCamera() {
    if (!this._savedCamBeforeOpen || !this._engine?.camera) return;
    this._camLerp = {
      t: 0,
      fromPos: this._engine.camera.position.clone(),
      toPos: this._savedCamBeforeOpen.pos.clone(),
      fromTarget: this._engine.controls?.target?.clone() || this._rec.center.clone(),
      toTarget: this._savedCamBeforeOpen.target.clone(),
    };
  },

  // --- Odaklı Tek-Kategori Bilgi ve Ses Paneli ---
  stopAudio() {
    if (this._audio) {
      const activePt = this._points.find((p) => p.id === this._activeId);
      if (activePt && this._dataset && this._audio.currentTime > 1 && this._audio.duration && this._audio.currentTime < this._audio.duration * 0.9) {
        this._setPointProgress(this._dataset.monumentId, activePt.id, {
          status: "yarim_kaldi",
          currentTime: this._audio.currentTime,
          duration: this._audio.duration,
        });
        if (activePt.num === "01") this._last01Time = this._audio.currentTime;
      }
      try { this._audio.pause(); } catch (_) {}
      this._audio.ontimeupdate = null;
      this._audio.onended = null;
      this._audio.onerror = null;
      this._audio = null;
    }
    window.EserBilgiPaneli?.stopAudio?.();
    window.MirasPlaqueSystem?.stopAudio?.();
    window.EserTestSistemi?.stopAudio?.();
  },

  openPoint(ptId, opts = {}) {
    this._ensureDOM();
    if (!this._dataset) return;
    const pt = this._points.find((p) => p.id === ptId);
    if (!pt) return;

    // 01 → 07 geçişinde 01'in zamanını kaydet!
    if (this._activeId && this._activeId !== ptId) {
      this.stopAudio();
    }
    this._activeId = pt.id;

    // 3B kamera yaklaşma + halka vurgusu
    const pinItem = this._pinItems.find((x) => x.pt.id === pt.id);
    if (pinItem) this._flyCameraTo(pt, pinItem.worldPos);

    this._renderDrawer(pt, opts);
    this._drawerEl.classList.add("open");
    this._refreshPinStates();

    // Otomatik ses başlat
    const startAt = typeof opts.startAt === "number" ? opts.startAt : 0;
    if (pt.audioPath) this._playAudio(pt, pt.audioPath, startAt);
  },

  _playAudio(pt, url, startAt = 0) {
    this.stopAudio();
    const a = new Audio(url);
    a.playbackRate = this._rate;
    a.volume = this._vol;
    a.muted = this._muted;
    this._audio = a;

    const statusEl = document.getElementById("knAudioStatus");
    const seekEl = document.getElementById("knSeekBar");
    const timeEl = document.getElementById("knTimeTxt");

    a.onloadedmetadata = () => {
      if (startAt > 0 && startAt < a.duration - 0.5) {
        try { a.currentTime = startAt; } catch (_) {}
      }
      if (timeEl) timeEl.textContent = `${this._fmt(a.currentTime)} / ${this._fmt(a.duration)}`;
    };
    a.ontimeupdate = () => {
      const dur = a.duration || pt.sesSuresi || 1;
      if (seekEl) seekEl.value = String((a.currentTime / dur) * 100);
      if (timeEl) timeEl.textContent = `${this._fmt(a.currentTime)} / ${this._fmt(dur)}`;
      this._highlightSentenceAt(pt, a.currentTime);
      // %90 dinlendiyse tamamlandı say (yalnızca tıklamak yetmez!)
      if (a.currentTime / dur >= 0.9 && this._getPointProgress(this._dataset.monumentId, pt.id).status !== "tamamlandi") {
        this._setPointProgress(this._dataset.monumentId, pt.id, { status: "tamamlandi", currentTime: a.currentTime, duration: dur });
        this._refreshPinStates();
      }
      if (pt.num === "01") {
        this._last01Time = a.currentTime;
        this._updateChapterButtons(pt, a.currentTime);
      }
    };
    a.onended = () => {
      if (statusEl) statusEl.textContent = "✓ Seslendirme tamamlandı.";
      this._setPointProgress(this._dataset.monumentId, pt.id, { status: "tamamlandi", currentTime: 0, duration: a.duration || pt.sesSuresi || 0 });
      this._refreshPinStates();
    };
    a.onerror = () => {
      if (statusEl) statusEl.textContent = "Ses dosyası yüklenemedi. Lütfen tekrar deneyin.";
    };
    a.play()
      .then(() => {
        if (statusEl) statusEl.textContent = "🔊 Dinleniyor... (3B modeli döndürmeye devam edebilirsin)";
        this._refreshPinStates();
      })
      .catch(() => {
        if (statusEl) statusEl.textContent = "Oynatmak için 'Oynat' butonuna dokunun.";
      });
  },

  _highlightSentenceAt(pt, curSec) {
    const tms = pt.cumleZamanlari || [];
    if (!tms.length || !this._showText) return;
    let activeIdx = -1;
    for (let i = 0; i < tms.length; i++) {
      if (curSec >= tms[i].start && curSec <= tms[i].end) {
        activeIdx = i;
        break;
      }
    }
    this._drawerEl?.querySelectorAll(".kn-sent").forEach((sp, i) => {
      const isA = i === activeIdx;
      if (sp.classList.contains("active") !== isA) {
        sp.classList.toggle("active", isA);
        if (isA) {
          sp.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    });
  },

  _updateChapterButtons(pt, curSec) {
    const subs = pt.altBolumler || [];
    this._drawerEl?.querySelectorAll("[data-kn-chap]").forEach((btn) => {
      const code = btn.getAttribute("data-kn-chap");
      const sub = subs.find((x) => x.kod === code);
      if (sub) btn.classList.toggle("active", curSec >= sub.baslangic && curSec <= sub.bitis);
    });
  },

  _renderDrawer(pt) {
    const monId = this._dataset.monumentId;
    const idx = this._points.findIndex((p) => p.id === pt.id);
    const prevPt = idx > 0 ? this._points[idx - 1] : null;
    const nextPt = idx < this._points.length - 1 ? this._points[idx + 1] : null;
    const pr = this._getPointProgress(monId, pt.id);
    const hasResume = pr.status === "yarim_kaldi" && pr.currentTime > 2;

    // 01 Özel Alanı: Dijital Kimlik Kartı + A/B alt bölüm atlama + 07 geçişi
    let specialTop = "";
    if (pt.num === "01") {
      const subs = pt.altBolumler || [];
      specialTop = `
        <div class="kn-banner">
          <strong>🪪 Dijital Kimlik Kartı</strong> — Bu üç boyutlu dış modelde okunabilir tarihî kitabe gösterilmemektedir; belgelenen bilgiler dijital kimlik kartı olarak sunulmuştur.
          ${(pt.kanitEtiketleri || []).length ? `<div style="margin-top:4px;font-size:10.5px;"><b>Etiketler:</b> ${pt.kanitEtiketleri.map((x) => `• ${this._esc(x)}`).join(" ")}</div>` : ""}
        </div>
        ${subs.length ? `
          <div class="kn-chapters">
            ${subs.map((s) => `<button type="button" class="kn-chap-btn" data-kn-chap="${s.kod}" data-kn-jump="${s.baslangic}">${this._esc(s.baslik)}</button>`).join("")}
          </div>
        ` : ""}
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="kn-nav-btn accent" id="knGo07Btn">📜 Kitabeyi İncele (07)</button>
        </div>
      `;
    } else if (pt.num === "07") {
      specialTop = `
        <div class="kn-banner cyan">
          <strong>📜 Doğrulama Durumu (İnceleme Bekliyor)</strong><br>
          ${this._esc(pt.eksikIcerikNotu || "")}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="kn-nav-btn accent" id="knBack01Btn">🪪 Kimlik Kartına Dön (01)</button>
        </div>
      `;
    }

    // 11 Özel Alanı: Kültürel Miras Koruma Mesajı ayrı kutuda
    const protectBox = pt.korumaMesaji
      ? `<div class="kn-banner green"><strong>🌱 Kültürel Miras Koruma Mesajı</strong><br>${this._esc(pt.korumaMesaji)}</div>`
      : "";

    // 08 Zaman Şeridi
    const tlBox = (pt.zamanSeridi || []).length
      ? `<div class="kn-timeline">${pt.zamanSeridi.map((z) => `<div class="kn-tl-item"><span class="kn-tl-year">${this._esc(z.yil)}:</span> ${this._esc(z.olay)}</div>`).join("")}</div>`
      : "";

    // 13 Kaynakça Kartları (her kaynağın ayrı dinleme butonu + tıklanabilir bağlantı!)
    const srcCards = (pt.kaynaklar || []).length
      ? `<div>${pt.kaynaklar.map((s) => `
          <div class="kn-src-item">
            <strong>Kaynak ${s.kaynakNo}:</strong> ${this._esc(s.kunye)}
            ${s.not ? `<div style="color:#64748b;font-size:10.6px;margin-top:2px;">• ${this._esc(s.not)}</div>` : ""}
            <div class="kn-src-actions">
              <button type="button" class="kn-abtn" data-kn-src-audio="${s.audioPath}" style="min-height:26px;font-size:10.8px;">🔊 Dinle</button>
              ${s.url ? `<a href="${this._esc(s.url)}" target="_blank" rel="noopener noreferrer">Kaynağı aç</a>` : ""}
              ${s.pdfUrl ? `<a href="${this._esc(s.pdfUrl)}" target="_blank" rel="noopener noreferrer">Tam metin PDF</a>` : ""}
            </div>
          </div>
        `).join("")}</div>`
      : "";

    // Cümle vurgulanabilir tam okuma metni
    const sents = pt.cumleZamanlari || [];
    const textHtml = this._showText
      ? `<div class="kn-text-box" id="knTextBox">${
          sents.length
            ? sents.map((s) => `<span class="kn-sent" data-kn-sstart="${s.start}">${this._esc(s.text)} </span>`).join("")
            : this._esc(pt.ogrenciMetni).replace(/\n/g, "<br>")
        }</div>`
      : "";

    this._drawerEl.innerHTML = `
      <div class="kn-d-head" style="background:linear-gradient(135deg, #0f172a 0%, ${pt.renk} 100%);">
        <div>
          <div class="kn-d-kicker">${pt.simge} ${pt.num} • ${this._esc(pt.baslik)}</div>
          <h3 class="kn-d-title">${this._esc(this._dataset.eserAdi)}</h3>
          <div class="kn-d-sub">${this._esc(pt.bagliParca || "")}</div>
        </div>
        <button type="button" class="kn-close-btn" id="knDrawerClose" aria-label="Paneli kapat">&times;</button>
      </div>

      <div class="kn-d-scroll">
        ${specialTop}
        ${hasResume ? `
          <div class="kn-resume-bar">
            <span>⏸ Kaldığın yer: ${this._fmt(pr.currentTime)}</span>
            <button type="button" class="kn-abtn play" id="knResumeBtn">Kaldığın yerden devam et</button>
          </div>
        ` : ""}

        <div class="kn-audio-box">
          <div class="kn-audio-btns">
            <button type="button" class="kn-abtn play" id="knPlayBtn">▶ Oynat</button>
            <button type="button" class="kn-abtn" id="knPauseBtn">⏸ Duraklat</button>
            <button type="button" class="kn-abtn" id="knReplayBtn">↺ Baştan</button>
            <button type="button" class="kn-abtn" id="knBack10Btn">-10s</button>
            <button type="button" class="kn-abtn" id="knFwd10Btn">+10s</button>
          </div>
          <div class="kn-seek">
            <input type="range" id="knSeekBar" min="0" max="100" step="0.5" value="0" aria-label="Ses ilerleme çubuğu">
            <span class="kn-time" id="knTimeTxt">00:00 / ${this._fmt(pt.sesSuresi || 0)}</span>
          </div>
          <div class="kn-audio-sub">
            <label style="display:inline-flex;align-items:center;gap:4px;">
              <button type="button" class="kn-abtn" id="knMuteBtn" style="min-height:24px;padding:0 6px;">${this._muted ? "🔇" : "🔊"}</button>
              <input type="range" id="knVolBar" min="0" max="1" step="0.05" value="${this._vol}" style="width:68px;" aria-label="Ses seviyesi">
            </label>
            <select id="knRateSel" style="border-radius:7px;border:1px solid #cbd5e1;padding:2px 4px;font-size:11px;font-weight:700;" aria-label="Oynatma hızı">
              <option value="0.75"${this._rate === 0.75 ? " selected" : ""}>0.75x</option>
              <option value="1"${this._rate === 1 ? " selected" : ""}>1.00x</option>
              <option value="1.25"${this._rate === 1.25 ? " selected" : ""}>1.25x</option>
            </select>
            <button type="button" class="kn-abtn" id="knToggleTextBtn" style="min-height:24px;font-size:10.8px;">${this._showText ? "Metni Gizle" : "Metni Göster"}</button>
          </div>
          <div class="kn-audio-status" id="knAudioStatus">Hazır — tüm içerik eksiksiz seslendirilir.</div>
        </div>

        ${textHtml}
        ${protectBox}
        ${tlBox}
        ${srcCards}

        ${(pt.kontrolNotlari || []).length ? `<div class="kn-banner"><strong>Kaynak Kontrol Notu:</strong><br>${pt.kontrolNotlari.map((x) => this._esc(x)).join("<br>")}</div>` : ""}
      </div>

      <div class="kn-d-foot">
        <button type="button" class="kn-nav-btn" id="knPrevPtBtn" ${prevPt ? "" : "disabled"}>◀ Önceki</button>
        <button type="button" class="kn-nav-btn" id="knRestoreCamBtn" title="Önceki kamera açısına dön">↩ Kamera</button>
        <button type="button" class="kn-nav-btn primary" id="knQuizFinishBtn">✓ Test</button>
        <button type="button" class="kn-nav-btn" id="knNextPtBtn" ${nextPt ? "" : "disabled"}>Sonraki ▶</button>
      </div>
    `;

    // Olaylar
    document.getElementById("knDrawerClose")?.addEventListener("click", () => {
      this.stopAudio();
      this._drawerEl.classList.remove("open");
      this._activeId = null;
      this._refreshPinStates();
    });
    document.getElementById("knPlayBtn")?.addEventListener("click", () => {
      if (this._audio) this._audio.play().catch(() => {});
      else this._playAudio(pt, pt.audioPath, 0);
    });
    document.getElementById("knPauseBtn")?.addEventListener("click", () => {
      if (this._audio) {
        this._audio.pause();
        const st = document.getElementById("knAudioStatus");
        if (st) st.textContent = "Duraklatıldı.";
        this._refreshPinStates();
      }
    });
    document.getElementById("knReplayBtn")?.addEventListener("click", () => this._playAudio(pt, pt.audioPath, 0));
    document.getElementById("knBack10Btn")?.addEventListener("click", () => { if (this._audio) this._audio.currentTime = Math.max(0, this._audio.currentTime - 10); });
    document.getElementById("knFwd10Btn")?.addEventListener("click", () => { if (this._audio && this._audio.duration) this._audio.currentTime = Math.min(this._audio.duration, this._audio.currentTime + 10); });
    document.getElementById("knSeekBar")?.addEventListener("input", (e) => {
      if (this._audio && this._audio.duration) this._audio.currentTime = (Number(e.target.value) / 100) * this._audio.duration;
    });
    document.getElementById("knVolBar")?.addEventListener("input", (e) => {
      this._vol = Number(e.target.value);
      if (this._audio) this._audio.volume = this._vol;
    });
    document.getElementById("knMuteBtn")?.addEventListener("click", (e) => {
      this._muted = !this._muted;
      if (this._audio) this._audio.muted = this._muted;
      e.target.textContent = this._muted ? "🔇" : "🔊";
    });
    document.getElementById("knRateSel")?.addEventListener("change", (e) => {
      this._rate = Number(e.target.value) || 1;
      if (this._audio) this._audio.playbackRate = this._rate;
    });
    document.getElementById("knToggleTextBtn")?.addEventListener("click", () => {
      this._showText = !this._showText;
      this._renderDrawer(pt);
    });
    document.getElementById("knResumeBtn")?.addEventListener("click", () => this._playAudio(pt, pt.audioPath, pr.currentTime));
    document.getElementById("knRestoreCamBtn")?.addEventListener("click", () => this.restorePrevCamera());
    document.getElementById("knPrevPtBtn")?.addEventListener("click", () => { if (prevPt) this.openPoint(prevPt.id); });
    document.getElementById("knNextPtBtn")?.addEventListener("click", () => { if (nextPt) this.openPoint(nextPt.id); });
    document.getElementById("knQuizFinishBtn")?.addEventListener("click", () => {
      this.stopAudio();
      window.EserTestSistemi?.open?.(monId);
    });
    document.getElementById("knGo07Btn")?.addEventListener("click", () => {
      const p07 = this._points.find((x) => x.num === "07");
      if (p07) this.openPoint(p07.id);
    });
    document.getElementById("knBack01Btn")?.addEventListener("click", () => {
      const p01 = this._points.find((x) => x.num === "01");
      if (p01) this.openPoint(p01.id, { startAt: this._last01Time || 0 });
    });

    // Cümleye tıklayınca seste o noktaya atla
    this._drawerEl.querySelectorAll("[data-kn-sstart]").forEach((sp) => {
      sp.addEventListener("click", () => {
        const t = Number(sp.getAttribute("data-kn-sstart")) || 0;
        if (this._audio) {
          this._audio.currentTime = t;
          this._audio.play().catch(() => {});
        } else {
          this._playAudio(pt, pt.audioPath, t);
        }
      });
    });

    // 01 A/B bölüm atlama
    this._drawerEl.querySelectorAll("[data-kn-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = Number(btn.getAttribute("data-kn-jump")) || 0;
        if (this._audio) {
          this._audio.currentTime = t;
          this._audio.play().catch(() => {});
        } else {
          this._playAudio(pt, pt.audioPath, t);
        }
      });
    });

    // 13 Kaynakça tek tek dinleme
    this._drawerEl.querySelectorAll("[data-kn-src-audio]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const u = btn.getAttribute("data-kn-src-audio");
        if (u) this._playAudio(pt, u, 0);
      });
    });
  },

  // --- Yetkili Yönetici: Bilgi Noktası Düzenleme Modu ---
  _openAdminForPoint(pt) {
    if (!this._adminEl || !this._dataset) return;
    this._adminEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong>⚙ Bilgi Noktası Düzenle (Yönetici)</strong>
        <button type="button" id="knAdmClose" style="background:none;border:0;color:#fff;font-size:18px;cursor:pointer;">&times;</button>
      </div>
      <select id="knAdmSel">
        ${this._points.map((p) => `<option value="${p.id}"${p.id === pt.id ? " selected" : ""}>${p.num} • ${this._esc(p.baslik)}</option>`).join("")}
      </select>
      <div class="kn-admin-grid">
        <label>X <input id="knAdmX" type="number" step="0.02" value="${pt.normPos[0]}"></label>
        <label>Y <input id="knAdmY" type="number" step="0.02" value="${pt.normPos[1]}"></label>
        <label>Z <input id="knAdmZ" type="number" step="0.02" value="${pt.normPos[2]}"></label>
      </div>
      <label>Kamera Mesafesi <input id="knAdmDist" type="number" step="0.05" value="${pt.kameraMesafe || 0.85}"></label>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="kn-abtn" id="knAdmPreview">🔊 Sesi Dinle</button>
        <button type="button" class="kn-abtn play" id="knAdmSave" style="background:#0284c7;border-color:#0284c7;">💾 Kaydet</button>
      </div>
      <div id="knAdmMsg" style="font-size:10.8px;color:#93c5fd;"></div>
    `;
    this._adminEl.classList.add("open");
    document.getElementById("knAdmClose")?.addEventListener("click", () => this._adminEl.classList.remove("open"));
    document.getElementById("knAdmSel")?.addEventListener("change", (e) => {
      const target = this._points.find((p) => p.id === e.target.value);
      if (target) this._openAdminForPoint(target);
    });
    document.getElementById("knAdmPreview")?.addEventListener("click", () => this._playAudio(pt, pt.audioPath, 0));
    document.getElementById("knAdmSave")?.addEventListener("click", () => {
      const nx = parseFloat(document.getElementById("knAdmX")?.value) || 0;
      const ny = parseFloat(document.getElementById("knAdmY")?.value) || 0;
      const nz = parseFloat(document.getElementById("knAdmZ")?.value) || 0;
      const nd = parseFloat(document.getElementById("knAdmDist")?.value) || 0.85;
      pt.normPos = [nx, ny, nz];
      pt.kameraMesafe = nd;
      this._saveAdminOverride(this._dataset.monumentId, pt.id, pt.normPos, nd);
      const pinItem = this._pinItems.find((x) => x.pt.id === pt.id);
      if (pinItem && this._rec) {
        const s = this._rec.size;
        const c = this._rec.center;
        pinItem.worldPos.set(c.x + nx * s.x, Math.max(0.9, ny * s.y), c.z + nz * s.z);
        this.updatePositions();
      }
      const msg = document.getElementById("knAdmMsg");
      if (msg) msg.textContent = `✓ ${pt.num} konumu güncellendi ve kaydedildi.`;
    });
  },
};
