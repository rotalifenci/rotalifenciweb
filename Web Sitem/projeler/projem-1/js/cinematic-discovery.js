// ============================================================================
// TÜBİTAK 2204-B – SİVAS KÜLTÜREL MİRAS ATLASI
// Sinematik Keşif Ekranı, Normalize SVG Hotspot Katmanı, Sesli Anlatım &
// Öğrenci Keşif Takip Sistemi
// ============================================================================

window.CinematicDiscovery = {
  monumentId: null,
  discoveryData: null,
  activeSceneIndex: 0,
  activeHotspotId: null,
  showAllHotspots: false,
  isGuideVisible: true,

  // Kamera (Pan / Zoom) durumu
  zoom: 1,
  minZoom: 1,
  maxZoom: 4.5,
  panX: 0,
  panY: 0,
  isDragging: false,
  dragStartX: 0,
  dragStartY: 0,
  startPanX: 0,
  startPanY: 0,
  pinchDist: 0,
  pinchStartZoom: 1,

  // Sesli Anlatım (HTML5 Audio + Web Speech API Türkçe yedeği)
  audioEl: null,
  speechUtterance: null,
  speechState: "idle", // idle | playing | paused
  currentNarrationText: "",
  currentAudioUrl: "",
  volume: 1,
  rate: 1,

  // Yardımcı DOM
  modalEl: null,
  isInitialized: false,

  init() {
    if (this.isInitialized) return;
    this.isInitialized = true;
    this.modalEl = document.getElementById("modalCinematicDiscovery");
    if (!this.modalEl) return;

    this.bindStageEvents();
    this.bindToolbarEvents();
    this.bindAudioEvents();
    this.bindKeyboardEvents();
  },

  open(monumentId, sceneIndex = 0, previewData = null) {
    this.init();
    if (!this.modalEl) return;

    this.monumentId = monumentId;
    this.discoveryData = previewData
      ? JSON.parse(JSON.stringify(previewData))
      : window.SIVAS_DISCOVERY_STORE.getMonumentDiscovery(monumentId, false);
    this.activeSceneIndex = Math.max(0, Math.min(sceneIndex, Math.max(0, (this.discoveryData.scenes || []).length - 1)));
    this.activeHotspotId = null;
    this.stopNarration();

    // Başlık & Üst Bilgileri Doldur
    const r = this.discoveryData.research18 || {};
    const mon = (window.SIVAS_MONUMENTS || []).find((m) => m.id === monumentId);
    document.getElementById("cdMonumentName").textContent = r.name || mon?.name || "Tarihî Eser";
    document.getElementById("cdBuildDate").textContent = r.buildDate || mon?.buildYear || "Kaynaklarda tespit edilememiştir";
    document.getElementById("cdCivilization").textContent = r.civilization || mon?.period || "Kaynaklarda tespit edilememiştir";
    document.getElementById("cdDistrict").textContent = mon?.district || (r.location ? r.location.split(",")[0] : "Sivas");

    // Modalı aç
    this.modalEl.style.display = "flex";
    document.body.classList.add("cd-modal-open");

    // Rehber güncelle
    this.updateGuideWidget(
      null,
      `Hoş geldin! Şimdi "${r.name || mon?.name}" sahnesini keşfediyoruz. İncelemek istediğin mimari unsurun üzerine fareyi getirip tıklayabilirsin.`
    );

    // Sahneyi ve alt şeridi oluştur
    this.renderSceneStrip();
    this.renderActiveScene();
    this.updateProgressUI();
    this.closeInfoPanel(true);

    // Dokunmatik cihaz algılama (alanları hafifçe görünür yapma seçeneği)
    const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    this.showAllHotspots = isTouch;
    this.syncHotspotToggleBtn();
    this.applyShowAllClass();
  },

  close() {
    if (!this.modalEl) return;
    this.stopNarration();
    this.hideTooltip();
    this.modalEl.style.display = "none";
    document.body.classList.remove("cd-modal-open");
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  },

  getActiveScene() {
    const scenes = this.discoveryData?.scenes || [];
    return scenes[this.activeSceneIndex] || null;
  },

  // --------------------------------------------------------------------------
  // Sahne Şeridi (Alt Önizlemeler)
  // --------------------------------------------------------------------------
  renderSceneStrip() {
    const strip = document.getElementById("cdSceneStrip");
    if (!strip) return;

    const scenes = this.discoveryData?.scenes || [];
    if (scenes.length === 0) {
      strip.innerHTML = `<div class="cd-strip-empty"><i class="fa-solid fa-image"></i> Bu eser için henüz doğrulanmış sahne görseli yüklenmemiştir.</div>`;
      return;
    }

    strip.innerHTML = scenes
      .map((s, idx) => {
        const catObj = (window.SIVAS_SCENE_CATEGORIES || []).find((c) => c.id === s.category);
        const catLabel = catObj ? catObj.label : "Sahne";
        const isActive = idx === this.activeSceneIndex;
        return `
          <button type="button" class="cd-scene-thumb ${isActive ? "active" : ""}" data-scene-idx="${idx}" title="${s.name} (${catLabel})">
            <img src="${s.imageUrl}" alt="${s.name}" loading="lazy" />
            <span class="cd-thumb-label">${s.name}</span>
            <span class="cd-thumb-cat">${catLabel}</span>
          </button>
        `;
      })
      .join("");

    strip.querySelectorAll(".cd-scene-thumb").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-scene-idx"), 10);
        if (!isNaN(idx) && idx !== this.activeSceneIndex) {
          this.activeSceneIndex = idx;
          this.activeHotspotId = null;
          this.stopNarration();
          this.closeInfoPanel(true);
          this.renderSceneStrip();
          this.renderActiveScene();
          this.updateProgressUI();
        }
      });
    });
  },

  // --------------------------------------------------------------------------
  // Aktif Sahne & Normalize SVG Hotspot Katmanı
  // --------------------------------------------------------------------------
  renderActiveScene() {
    const viewport = document.getElementById("cdStageViewport");
    const transformBox = document.getElementById("cdTransformBox");
    const imgEl = document.getElementById("cdStageImage");
    const svgEl = document.getElementById("cdHotspotSvg");
    const badgeEl = document.getElementById("cdSourceTypeBadge");
    const emptyEl = document.getElementById("cdEmptyScene");
    const scene = this.getActiveScene();

    if (!viewport || !transformBox || !imgEl || !svgEl) return;

    this.resetCamera(false);
    this.hideTooltip();

    if (!scene || !scene.imageUrl) {
      transformBox.style.display = "none";
      if (emptyEl) emptyEl.style.display = "flex";
      if (badgeEl) badgeEl.style.display = "none";
      svgEl.innerHTML = "";
      return;
    }

    if (emptyEl) emptyEl.style.display = "none";
    transformBox.style.display = "inline-block";

    // Görsel türü etiketi (Dijital Görselleştirme / Özgün Tarihî Fotoğraf ayrımı)
    if (badgeEl) {
      const label = (window.SIVAS_IMAGE_SOURCE_LABELS || {})[scene.sourceType] || "Dijital Görselleştirme";
      badgeEl.innerHTML = `<i class="fa-solid ${scene.sourceType === "digital-viz" ? "fa-wand-magic-sparkles" : "fa-camera"}"></i> ${label} • Etkileşimli Sahne`;
      badgeEl.title = scene.sourceNote || "";
      badgeEl.style.display = "inline-flex";
    }

    // Görsel boyutlarını senkronize et (SVG viewBox = doğal piksel boyutları!)
    const setDimensions = (w, h) => {
      const nw = w || scene.naturalWidth || 1024;
      const nh = h || scene.naturalHeight || 771;
      scene.naturalWidth = nw;
      scene.naturalHeight = nh;
      svgEl.setAttribute("viewBox", `0 0 ${nw} ${nh}`);
      this.renderHotspotsSvg(scene, svgEl);
    };

    imgEl.onload = () => setDimensions(imgEl.naturalWidth, imgEl.naturalHeight);
    imgEl.style.opacity = "0";
    imgEl.src = scene.imageUrl;
    if (imgEl.complete && imgEl.naturalWidth > 0) {
      setDimensions(imgEl.naturalWidth, imgEl.naturalHeight);
    }
    requestAnimationFrame(() => {
      imgEl.style.transition = "opacity 0.35s ease";
      imgEl.style.opacity = "1";
    });
  },

  computeShapeArea(h) {
    if (h.shape === "rect") return (h.w || 40) * (h.h || 40);
    if (h.shape === "circle") return Math.PI * (h.r || 25) * (h.r || 25);
    if (h.shape === "ellipse") return Math.PI * (h.rx || 30) * (h.ry || 20);
    if (h.shape === "point") return 1;
    if (h.shape === "polygon" && Array.isArray(h.points) && h.points.length >= 3) {
      let area = 0;
      for (let i = 0; i < h.points.length; i++) {
        const j = (i + 1) % h.points.length;
        area += h.points[i][0] * h.points[j][1];
        area -= h.points[j][0] * h.points[i][1];
      }
      return Math.abs(area / 2);
    }
    return 10000;
  },

  getShapeCenter(h) {
    if (h.shape === "rect") return { x: (h.x || 0) + (h.w || 0) / 2, y: (h.y || 0) + (h.h || 0) / 2 };
    if (h.shape === "circle" || h.shape === "ellipse" || h.shape === "point") return { x: h.cx || h.x || 0, y: h.cy || h.y || 0 };
    if (h.shape === "polygon" && Array.isArray(h.points) && h.points.length > 0) {
      const sx = h.points.reduce((a, p) => a + p[0], 0);
      const sy = h.points.reduce((a, p) => a + p[1], 0);
      return { x: sx / h.points.length, y: sy / h.points.length };
    }
    return { x: 0, y: 0 };
  },

  getShapeBBox(h) {
    if (h.shape === "rect") return { x: h.x || 0, y: h.y || 0, w: h.w || 40, h: h.h || 40 };
    if (h.shape === "circle") return { x: (h.cx || 0) - (h.r || 25), y: (h.cy || 0) - (h.r || 25), w: (h.r || 25) * 2, h: (h.r || 25) * 2 };
    if (h.shape === "ellipse") return { x: (h.cx || 0) - (h.rx || 30), y: (h.cy || 0) - (h.ry || 20), w: (h.rx || 30) * 2, h: (h.ry || 20) * 2 };
    if (h.shape === "point") return { x: (h.x || 0) - 24, y: (h.y || 0) - 24, w: 48, h: 48 };
    if (h.shape === "polygon" && Array.isArray(h.points) && h.points.length > 0) {
      const xs = h.points.map((p) => p[0]);
      const ys = h.points.map((p) => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      return { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
    }
    return { x: 0, y: 0, w: 100, h: 100 };
  },

  renderHotspotsSvg(scene, svgEl) {
    const explored = window.SIVAS_DISCOVERY_STORE.getExploredIds(this.monumentId);
    const hotspots = [...(scene.hotspots || [])];

    // Üst üste gelen alanlarda küçük ve ayrıntılı mimari unsur her zaman ÜSTTE (sonra çizilir)!
    hotspots.sort((a, b) => this.computeShapeArea(b) - this.computeShapeArea(a));

    const ns = "http://www.w3.org/2000/svg";
    svgEl.innerHTML = "";

    hotspots.forEach((h) => {
      const g = document.createElementNS(ns, "g");
      g.setAttribute("class", `cd-hs-group ${explored.includes(h.id) ? "explored" : ""} ${this.activeHotspotId === h.id ? "active" : ""}`);
      g.setAttribute("data-hs-id", h.id);
      g.setAttribute("role", "button");
      g.setAttribute("tabindex", "0");
      g.setAttribute("aria-label", `${h.title} — mimari unsurunu incele`);

      let shapeEl;
      if (h.shape === "polygon" && Array.isArray(h.points)) {
        shapeEl = document.createElementNS(ns, "polygon");
        shapeEl.setAttribute("points", h.points.map((p) => `${p[0]},${p[1]}`).join(" "));
      } else if (h.shape === "rect") {
        shapeEl = document.createElementNS(ns, "rect");
        shapeEl.setAttribute("x", h.x || 0);
        shapeEl.setAttribute("y", h.y || 0);
        shapeEl.setAttribute("width", h.w || 40);
        shapeEl.setAttribute("height", h.h || 40);
        shapeEl.setAttribute("rx", "4");
      } else if (h.shape === "circle") {
        shapeEl = document.createElementNS(ns, "circle");
        shapeEl.setAttribute("cx", h.cx || 0);
        shapeEl.setAttribute("cy", h.cy || 0);
        shapeEl.setAttribute("r", h.r || 24);
      } else if (h.shape === "ellipse") {
        shapeEl = document.createElementNS(ns, "ellipse");
        shapeEl.setAttribute("cx", h.cx || 0);
        shapeEl.setAttribute("cy", h.cy || 0);
        shapeEl.setAttribute("rx", h.rx || 32);
        shapeEl.setAttribute("ry", h.ry || 20);
      } else {
        // point
        shapeEl = document.createElementNS(ns, "circle");
        shapeEl.setAttribute("cx", h.x || 0);
        shapeEl.setAttribute("cy", h.y || 0);
        shapeEl.setAttribute("r", 16);
        shapeEl.classList.add("cd-hs-point");
      }
      shapeEl.setAttribute("class", "cd-hs-shape");
      g.appendChild(shapeEl);

      // Keşfedilen alan onay işareti (küçük rozet)
      if (explored.includes(h.id)) {
        const c = this.getShapeCenter(h);
        const badge = document.createElementNS(ns, "g");
        badge.setAttribute("class", "cd-hs-check-badge");
        badge.setAttribute("transform", `translate(${c.x}, ${c.y})`);

        const bg = document.createElementNS(ns, "circle");
        bg.setAttribute("r", "11");
        bg.setAttribute("fill", "#0d9488");
        bg.setAttribute("stroke", "#fef08a");
        bg.setAttribute("stroke-width", "2");
        badge.appendChild(bg);

        const tick = document.createElementNS(ns, "path");
        tick.setAttribute("d", "M -4.5 0.5 L -1.5 3.5 L 5 -3.5");
        tick.setAttribute("fill", "none");
        tick.setAttribute("stroke", "#ffffff");
        tick.setAttribute("stroke-width", "2.2");
        tick.setAttribute("stroke-linecap", "round");
        tick.setAttribute("stroke-linejoin", "round");
        badge.appendChild(tick);

        g.appendChild(badge);
      }

      // Hover & Focus Olayları (Aynı anda yalnızca TEK bilgi baloncuğu!)
      g.addEventListener("mouseenter", (e) => this.showTooltip(h, e));
      g.addEventListener("mousemove", (e) => this.moveTooltip(e));
      g.addEventListener("mouseleave", () => this.hideTooltip());
      g.addEventListener("focus", () => {
        const rect = g.getBoundingClientRect();
        this.showTooltip(h, { clientX: rect.left + rect.width / 2, clientY: rect.top });
      });
      g.addEventListener("blur", () => this.hideTooltip());

      // Tıklama / Enter
      const onSelect = (e) => {
        e.stopPropagation();
        this.selectHotspot(h);
      };
      g.addEventListener("click", onSelect);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(e);
        }
      });

      svgEl.appendChild(g);
    });
  },

  // --------------------------------------------------------------------------
  // Hover Tooltip (Tekil, Yarı Saydam, Altın/Turkuaz Çizgili)
  // --------------------------------------------------------------------------
  showTooltip(h, e) {
    const tip = document.getElementById("cdHoverTooltip");
    if (!tip) return;
    const isExplored = window.SIVAS_DISCOVERY_STORE.getExploredIds(this.monumentId).includes(h.id);
    tip.innerHTML = `
      <span class="cd-tip-title">${h.title}</span>
      ${isExplored ? `<span class="cd-tip-done"><i class="fa-solid fa-check"></i></span>` : ""}
    `;
    tip.style.display = "flex";
    this.moveTooltip(e);
  },

  moveTooltip(e) {
    const tip = document.getElementById("cdHoverTooltip");
    if (!tip || tip.style.display === "none") return;
    const pad = 16;
    const maxW = window.innerWidth - tip.offsetWidth - 12;
    const maxH = window.innerHeight - tip.offsetHeight - 12;
    const x = Math.min(Math.max(12, (e.clientX || 0) + pad), Math.max(12, maxW));
    const y = Math.min(Math.max(12, (e.clientY || 0) - 38), Math.max(12, maxH));
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  },

  hideTooltip() {
    const tip = document.getElementById("cdHoverTooltip");
    if (tip) tip.style.display = "none";
  },

  // --------------------------------------------------------------------------
  // Mimari Unsur Seçimi & Sağ Bilgi Paneli (10 Bölüm)
  // --------------------------------------------------------------------------
  selectHotspot(h) {
    if (!h) return;
    this.activeHotspotId = h.id;
    this.hideTooltip();
    this.stopNarration(); // Yeni unsur seçildiğinde önceki ses anında durur!

    // Öğrenci keşif takibine ekle
    window.SIVAS_DISCOVERY_STORE.markExplored(this.monumentId, h.id);
    this.updateProgressUI();

    // SVG vurgularını ve onay işaretlerini yenile
    const scene = this.getActiveScene();
    const svgEl = document.getElementById("cdHotspotSvg");
    if (scene && svgEl) {
      this.renderHotspotsSvg(scene, svgEl);
    }

    // Sağ bilgi panelini doldur ve aç
    this.openInfoPanel(h, scene);

    // İsteğe bağlı yumuşak odaklanma
    if (h.zoomTarget && document.getElementById("cdAutoFocusChk")?.checked !== false) {
      this.focusCameraOn(h.zoomTarget.x, h.zoomTarget.y, h.zoomTarget.scale || 2.5);
    }

    // Rehber yönlendirmesi
    this.updateGuideWidget(h);
  },

  openInfoPanel(h, scene) {
    const panel = document.getElementById("cdInfoPanel");
    if (!panel) return;

    const notFound = "Kaynaklarda tespit edilememiştir.";

    document.getElementById("cdPanelTitle").textContent = h.title || "Mimari Unsur";
    document.getElementById("cdPanelCategory").textContent = h.category || "Mimari Detay";
    document.getElementById("cdPanelDesc").textContent = h.description || notFound;
    document.getElementById("cdPanelFeatures").textContent = h.archFeatures || notFound;
    document.getElementById("cdPanelMaterials").textContent = h.materials || notFound;
    document.getElementById("cdPanelPurpose").textContent = h.purpose || notFound;
    document.getElementById("cdPanelMotifs").textContent = h.motifMeaning || notFound;
    document.getElementById("cdPanelImportance").textContent = h.importance || notFound;

    // Kaynakça satırlarını temiz listele
    const srcEl = document.getElementById("cdPanelSources");
    const srcLines = (h.sources || "").split("\n").map((s) => s.trim()).filter(Boolean);
    srcEl.innerHTML = srcLines.length
      ? srcLines.map((line) => `<li>${line}</li>`).join("")
      : `<li>${notFound}</li>`;

    // Yakın plan görseli (varsa özel yüklenen görseli, yoksa mevcut görselin kırpılmış yakınlaştırmasını göster)
    const cropImg = document.getElementById("cdPanelCloseUpImg");
    const cropCanvas = document.getElementById("cdPanelCloseUpCanvas");
    const cropNote = document.getElementById("cdPanelCloseUpNote");

    if (h.closeUpImage) {
      if (cropImg) {
        cropImg.src = h.closeUpImage;
        cropImg.style.display = "block";
      }
      if (cropCanvas) cropCanvas.style.display = "none";
      if (cropNote) cropNote.textContent = "Yüklenmiş özel yakın plan görseli.";
    } else if (scene && scene.imageUrl && cropCanvas) {
      if (cropImg) cropImg.style.display = "none";
      cropCanvas.style.display = "block";
      this.renderCanvasCrop(scene, h, cropCanvas);
      if (cropNote) cropNote.textContent = "Mevcut sahneden kontrollü yakınlaştırma (yapay detay eklenmemiştir).";
    }

    // Sesli anlatım verisi
    this.currentNarrationText = h.audioText || h.description || "";
    this.currentAudioUrl = h.audioUrl || "";
    document.getElementById("cdAudioTranscript").textContent = this.currentNarrationText || "Sesli anlatım metni henüz eklenmemiştir.";
    this.updateAudioStatus("Hazır");

    panel.classList.add("open");
    panel.scrollTop = 0;
  },

  renderCanvasCrop(scene, h, canvas) {
    const imgEl = document.getElementById("cdStageImage");
    if (!imgEl || !imgEl.naturalWidth) return;

    const bbox = this.getShapeBBox(h);
    const padX = Math.max(24, bbox.w * 0.25);
    const padY = Math.max(24, bbox.h * 0.25);
    const sx = Math.max(0, bbox.x - padX);
    const sy = Math.max(0, bbox.y - padY);
    const sw = Math.min(imgEl.naturalWidth - sx, bbox.w + padX * 2);
    const sh = Math.min(imgEl.naturalHeight - sy, bbox.h + padY * 2);

    const outW = 420;
    const outH = Math.max(140, Math.min(260, Math.round(outW * (sh / Math.max(1, sw)))));
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, outW, outH);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, outW, outH);
  },

  closeInfoPanel(preserveSelection = false) {
    const panel = document.getElementById("cdInfoPanel");
    if (panel) panel.classList.remove("open");
    if (!preserveSelection) {
      this.activeHotspotId = null;
      const scene = this.getActiveScene();
      const svgEl = document.getElementById("cdHotspotSvg");
      if (scene && svgEl) this.renderHotspotsSvg(scene, svgEl);
    }
    // Not: Panel kapatıldığında sahne ve yakınlaştırma konumu KORUNUR!
  },

  // --------------------------------------------------------------------------
  // Öğrenci Keşif Takip Sistemi
  // --------------------------------------------------------------------------
  updateProgressUI() {
    const scenes = this.discoveryData?.scenes || [];
    const allIds = [];
    scenes.forEach((s) => (s.hotspots || []).forEach((h) => allIds.push(h.id)));
    const uniqueIds = [...new Set(allIds)];
    const explored = window.SIVAS_DISCOVERY_STORE.getExploredIds(this.monumentId).filter((id) => uniqueIds.includes(id));

    const total = uniqueIds.length;
    const done = explored.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    const textEl = document.getElementById("cdProgressText");
    const barEl = document.getElementById("cdProgressFill");
    if (textEl) textEl.textContent = `${done} / ${total} unsur keşfedildi`;
    if (barEl) barEl.style.width = `${pct}%`;
  },

  // --------------------------------------------------------------------------
  // Eren & Aybüke Dijital Rehber
  // --------------------------------------------------------------------------
  updateGuideWidget(hotspot = null, customText = null) {
    const widget = document.getElementById("cdGuideWidget");
    if (!widget) return;

    const guideKey = window.SIVAS_GUIDES?.currentGuide || "eren";
    const guideObj = window.SIVAS_GUIDES?.guides?.[guideKey] || { name: "Eren", avatarSvg: "" };

    const avatarEl = document.getElementById("cdGuideAvatar");
    const nameEl = document.getElementById("cdGuideName");
    const textEl = document.getElementById("cdGuideText");

    if (avatarEl && guideObj.avatarSvg) avatarEl.innerHTML = guideObj.avatarSvg;
    if (nameEl) nameEl.textContent = guideObj.name;

    let msg = customText;
    if (!msg && hotspot) {
      msg = hotspot.guideHint || `Şimdi "${hotspot.title}" unsurunu inceliyoruz. Sağdaki panelden malzeme ve kaynakları kontrol edebilirsin.`;
    }
    if (!msg) {
      msg = "İncelemek istediğin mimari unsurun üzerine tıklayarak bilgi panelini ve sesli anlatımı açabilirsin.";
    }
    if (textEl) textEl.textContent = msg;

    widget.style.display = this.isGuideVisible ? "flex" : "none";
  },

  // --------------------------------------------------------------------------
  // Kamera: Zoom, Pan, Pinch & Odaklanma
  // --------------------------------------------------------------------------
  applyTransform(animate = false) {
    const box = document.getElementById("cdTransformBox");
    if (!box) return;
    box.style.transition = animate ? "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)" : "none";
    box.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    const zLbl = document.getElementById("cdZoomLevel");
    if (zLbl) zLbl.textContent = `${Math.round(this.zoom * 100)}%`;
  },

  resetCamera(animate = true) {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.applyTransform(animate);
  },

  zoomBy(factor, animate = true) {
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom * factor));
    if (this.zoom === 1) {
      this.panX = 0;
      this.panY = 0;
    }
    this.applyTransform(animate);
  },

  focusCameraOn(natX, natY, targetScale = 2.4) {
    const scene = this.getActiveScene();
    const imgEl = document.getElementById("cdStageImage");
    if (!scene || !imgEl) return;

    const nw = scene.naturalWidth || 1024;
    const nh = scene.naturalHeight || 771;
    const dispW = imgEl.clientWidth || nw;
    const dispH = imgEl.clientHeight || nh;

    const s = Math.max(this.minZoom, Math.min(this.maxZoom, targetScale));
    const offsetX = ((nw / 2 - natX) / nw) * dispW;
    const offsetY = ((nh / 2 - natY) / nh) * dispH;

    this.zoom = s;
    this.panX = offsetX * s * 0.72;
    this.panY = offsetY * s * 0.72;
    this.applyTransform(true);
  },

  bindStageEvents() {
    const vp = document.getElementById("cdStageViewport");
    if (!vp) return;

    // Fare tekerleği ile zoom
    vp.addEventListener(
      "wheel",
      (e) => {
        if (this.modalEl.style.display === "none") return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.18 : 0.84;
        this.zoomBy(factor, false);
      },
      { passive: false }
    );

    // Sürükle (pan)
    vp.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".cd-hs-group") || e.target.closest("button")) return;
      this.isDragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.startPanX = this.panX;
      this.startPanY = this.panY;
      vp.classList.add("grabbing");
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      if (this.zoom > 1.02) {
        this.panX = this.startPanX + dx;
        this.panY = this.startPanY + dy;
        this.applyTransform(false);
      }
    });

    window.addEventListener("pointerup", () => {
      this.isDragging = false;
      vp.classList.remove("grabbing");
    });

    // İki parmakla yakınlaştırma (pinch-zoom)
    vp.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length === 2) {
          this.pinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          this.pinchStartZoom = this.zoom;
        }
      },
      { passive: true }
    );

    vp.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length === 2 && this.pinchDist > 0) {
          e.preventDefault();
          const dist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          const ratio = dist / this.pinchDist;
          this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.pinchStartZoom * ratio));
          this.applyTransform(false);
        }
      },
      { passive: false }
    );
  },

  bindToolbarEvents() {
    document.getElementById("cdBtnClose")?.addEventListener("click", () => this.close());
    document.getElementById("cdBtnPanelClose")?.addEventListener("click", () => this.closeInfoPanel(false));
    document.getElementById("cdBtnZoomIn")?.addEventListener("click", () => this.zoomBy(1.3));
    document.getElementById("cdBtnZoomOut")?.addEventListener("click", () => this.zoomBy(0.77));
    document.getElementById("cdBtnResetView")?.addEventListener("click", () => this.resetCamera(true));

    document.getElementById("cdBtnFullscreen")?.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        this.modalEl.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    document.getElementById("cdBtnToggleHotspots")?.addEventListener("click", () => {
      this.showAllHotspots = !this.showAllHotspots;
      this.syncHotspotToggleBtn();
      this.applyShowAllClass();
    });

    document.getElementById("cdBtnToggleGuide")?.addEventListener("click", () => {
      this.isGuideVisible = !this.isGuideVisible;
      const widget = document.getElementById("cdGuideWidget");
      if (widget) widget.style.display = this.isGuideVisible ? "flex" : "none";
    });

    document.getElementById("cdBtnGuideHide")?.addEventListener("click", () => {
      this.isGuideVisible = false;
      const widget = document.getElementById("cdGuideWidget");
      if (widget) widget.style.display = "none";
    });

    // Rehber değiştir (Eren <-> Aybüke)
    document.getElementById("cdBtnSwitchGuide")?.addEventListener("click", () => {
      if (!window.SIVAS_GUIDES) return;
      const next = window.SIVAS_GUIDES.currentGuide === "eren" ? "aybuke" : "eren";
      window.SIVAS_GUIDES.setGuide(next);
      const scene = this.getActiveScene();
      const activeH = scene?.hotspots?.find((h) => h.id === this.activeHotspotId);
      this.updateGuideWidget(activeH || null);
    });

    // Genel tanıtım sesli anlatımı
    document.getElementById("cdBtnGeneralAudio")?.addEventListener("click", () => {
      const scene = this.getActiveScene();
      if (!scene) return;
      this.currentNarrationText = scene.generalAudioText || this.discoveryData?.research18?.history || "";
      this.currentAudioUrl = scene.generalAudioUrl || "";
      this.startNarration();
    });
  },

  syncHotspotToggleBtn() {
    const btn = document.getElementById("cdBtnToggleHotspots");
    if (!btn) return;
    btn.classList.toggle("active", this.showAllHotspots);
    btn.innerHTML = this.showAllHotspots
      ? `<i class="fa-solid fa-eye-slash"></i> <span>Alanları Gizle</span>`
      : `<i class="fa-solid fa-eye"></i> <span>Alanları Göster</span>`;
  },

  applyShowAllClass() {
    const vp = document.getElementById("cdStageViewport");
    if (vp) vp.classList.toggle("cd-show-all-hotspots", this.showAllHotspots);
  },

  bindKeyboardEvents() {
    document.addEventListener("keydown", (e) => {
      if (!this.modalEl || this.modalEl.style.display === "none") return;
      if (e.key === "Escape") {
        if (document.getElementById("cdInfoPanel")?.classList.contains("open")) {
          this.closeInfoPanel(false);
        } else {
          this.close();
        }
      } else if (e.key === "+" || e.key === "=") {
        this.zoomBy(1.2);
      } else if (e.key === "-") {
        this.zoomBy(0.83);
      } else if (e.key === "0") {
        this.resetCamera(true);
      }
    });
  },

  // --------------------------------------------------------------------------
  // Sesli Anlatım Kontrolcüsü (Başlat / Duraklat / Devam / Durdur / Baştan / Hız / Ses)
  // --------------------------------------------------------------------------
  bindAudioEvents() {
    document.getElementById("cdAudioPlay")?.addEventListener("click", () => this.startNarration());
    document.getElementById("cdAudioPause")?.addEventListener("click", () => this.pauseNarration());
    document.getElementById("cdAudioResume")?.addEventListener("click", () => this.resumeNarration());
    document.getElementById("cdAudioStop")?.addEventListener("click", () => this.stopNarration());
    document.getElementById("cdAudioReplay")?.addEventListener("click", () => {
      this.stopNarration();
      this.startNarration();
    });

    document.getElementById("cdAudioVolume")?.addEventListener("input", (e) => {
      this.volume = parseFloat(e.target.value);
      if (this.audioEl) this.audioEl.volume = this.volume;
    });

    document.getElementById("cdAudioRate")?.addEventListener("input", (e) => {
      this.rate = parseFloat(e.target.value);
      const lbl = document.getElementById("cdAudioRateLbl");
      if (lbl) lbl.textContent = `${this.rate.toFixed(2)}x`;
      if (this.audioEl) this.audioEl.playbackRate = this.rate;
    });
  },

  updateAudioStatus(status) {
    const el = document.getElementById("cdAudioStatus");
    if (el) el.textContent = status;
  },

  startNarration() {
    this.stopNarration();

    const trackUrl = this.currentAudioUrl || (window.AudioTracks && this.activeMonument ? window.AudioTracks.getMonumentUrl(this.activeMonument.id, this.activeMonument) : "");
    if (!trackUrl) {
      this.speechState = "idle";
      this.updateAudioStatus("Bu bölüm için ses kaydı henüz eklenmedi");
      return;
    }

    this.audioEl = new Audio(trackUrl);
    this.audioEl.volume = this.volume;
    this.audioEl.playbackRate = this.rate;
    this.audioEl.onended = () => {
      this.speechState = "idle";
      this.updateAudioStatus("Tamamlandı");
    };
    this.audioEl.onerror = () => {
      this.speechState = "idle";
      this.updateAudioStatus("Bu bölüm için ses kaydı henüz eklenmedi");
    };
    this.audioEl.play().then(() => {
      this.speechState = "playing";
      this.updateAudioStatus("Oynatılıyor (Ses Dosyası)");
    }).catch(() => {
      this.speechState = "idle";
      this.updateAudioStatus("Bu bölüm için ses kaydı henüz eklenmedi");
    });
  },

  pauseNarration() {
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
      this.speechState = "paused";
      this.updateAudioStatus("Duraklatıldı");
    }
  },

  resumeNarration() {
    if (this.audioEl && this.audioEl.paused) {
      this.audioEl.play().catch(() => {});
      this.speechState = "playing";
      this.updateAudioStatus("Oynatılıyor");
    }
  },

  stopNarration() {
    if (this.audioEl) {
      this.audioEl.pause();
      try { this.audioEl.currentTime = 0; } catch (_) {}
      this.audioEl = null;
    }
    this.speechUtterance = null;
    this.speechState = "idle";
    this.updateAudioStatus("Durduruldu");
  }
};
