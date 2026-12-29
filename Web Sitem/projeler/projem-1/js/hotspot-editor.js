// ============================================================================
// TÜBİTAK 2204-B – SİVAS KÜLTÜREL MİRAS ATLASI
// Yönetim Paneli: Etkileşimli Görsel Düzenleyici & 18 Kriter Araştırma Formu
// Kod yazmadan sahne yükleme, çokgen/dikdörtgen/daire/elips/nokta çizimi,
// taşıma, boyutlandırma, önizleme, taslak kaydetme ve yayınlama
// ============================================================================

window.HotspotEditor = {
  monumentId: null,
  data: null,
  activeSceneIdx: 0,
  selectedHotspotId: null,
  tool: "select", // select | rect | circle | ellipse | polygon | point
  polyDraft: [],
  isDraggingShape: false,
  dragOrigin: null,
  dragSnapshot: null,
  isDirty: false,
  initialized: false,

  init() {
    if (this.initialized) return;
    this.initialized = true;
    this.bindAdminTabs();
    this.populateMonumentSelect();
    this.bindControls();
    this.bindCanvasEvents();
    this.loadMonument("cifte-minareli-medrese");
  },

  bindAdminTabs() {
    document.querySelectorAll(".admin-mode-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const paneId = btn.getAttribute("data-admin-pane");
        document.querySelectorAll(".admin-mode-tab").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".admin-tab-pane").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        const target = document.getElementById(paneId);
        if (target) target.classList.add("active");
        if (paneId) {
          try { sessionStorage.setItem("sivas_admin_pane", paneId); } catch (_) {}
          const modal = document.getElementById("modalAdmin");
          if (modal && modal.style.display === "flex") {
            const targetHash = `#yonetim/${paneId}`;
            try { history.replaceState({ tabId: window.SivasApp?.activeTab, overlay: "admin", adminPane: paneId }, "", targetHash); } catch (_) {}
          }
        }
      });
    });
  },

  populateMonumentSelect() {
    const sel = document.getElementById("heMonumentSelect");
    const sel18 = document.getElementById("r18MonumentSelect");
    const options = (window.SIVAS_MONUMENTS || [])
      .map((m) => `<option value="${m.id}">${m.name} (${m.district || "Sivas"})</option>`)
      .join("");
    if (sel) sel.innerHTML = options;
    if (sel18) sel18.innerHTML = options;
  },

  loadMonument(monumentId) {
    this.monumentId = monumentId;
    this.data = window.SIVAS_DISCOVERY_STORE.getMonumentDiscovery(monumentId, true);
    this.activeSceneIdx = 0;
    this.selectedHotspotId = null;
    this.polyDraft = [];
    this.isDirty = false;
    this.updateSaveIndicator();

    const sel = document.getElementById("heMonumentSelect");
    const sel18 = document.getElementById("r18MonumentSelect");
    if (sel) sel.value = monumentId;
    if (sel18) sel18.value = monumentId;

    this.renderScenesList();
    this.renderCanvas();
    this.renderHotspotInspector();
    this.renderResearch18Form();
  },

  markDirty() {
    this.isDirty = true;
    this.updateSaveIndicator();
  },

  updateSaveIndicator(customText = null) {
    const el = document.getElementById("heSaveStatus");
    if (!el) return;
    if (customText) {
      el.className = "he-save-status saved";
      el.innerHTML = `<i class="fa-solid fa-check-circle"></i> ${customText}`;
      return;
    }
    if (this.isDirty) {
      el.className = "he-save-status dirty";
      el.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> Kaydedilmemiş değişiklik var`;
    } else {
      const st = this.data?.status === "published" ? "Yayında" : "Taslak";
      el.className = "he-save-status saved";
      el.innerHTML = `<i class="fa-solid fa-check-circle"></i> Kayıtlı (${st})`;
    }
  },

  getActiveScene() {
    return (this.data?.scenes || [])[this.activeSceneIdx] || null;
  },

  getSelectedHotspot() {
    const scene = this.getActiveScene();
    if (!scene) return null;
    return (scene.hotspots || []).find((h) => h.id === this.selectedHotspotId) || null;
  },

  // --------------------------------------------------------------------------
  // Kontroller
  // --------------------------------------------------------------------------
  bindControls() {
    document.getElementById("heMonumentSelect")?.addEventListener("change", (e) => {
      this.loadMonument(e.target.value);
    });
    document.getElementById("r18MonumentSelect")?.addEventListener("change", (e) => {
      this.loadMonument(e.target.value);
    });

    // Araç çubuğu
    document.querySelectorAll(".he-tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.tool = btn.getAttribute("data-tool");
        this.polyDraft = [];
        document.querySelectorAll(".he-tool-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const finishBtn = document.getElementById("heBtnFinishPoly");
        if (finishBtn) finishBtn.style.display = this.tool === "polygon" ? "inline-flex" : "none";
        this.renderSvgOverlay();
      });
    });

    document.getElementById("heBtnFinishPoly")?.addEventListener("click", () => this.finishPolygon());

    // Yeni sahne yükle (WebP/JPEG optimizasyonlu, doğal boyutları korur)
    document.getElementById("heNewSceneFile")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      this.handleImageUpload(file);
      e.target.value = "";
    });

    // Önizleme, Taslak Kaydet, Yayınla
    document.getElementById("heBtnPreview")?.addEventListener("click", () => {
      window.CinematicDiscovery.open(this.monumentId, this.activeSceneIdx, this.data);
    });

    document.getElementById("heBtnSaveDraft")?.addEventListener("click", () => {
      this.collectResearch18FromForm();
      const ok = window.SIVAS_DISCOVERY_STORE.saveDraft(this.monumentId, this.data);
      this.isDirty = !ok;
      this.updateSaveIndicator(ok ? "Taslak kaydedildi" : null);
    });

    document.getElementById("heBtnPublish")?.addEventListener("click", () => {
      this.collectResearch18FromForm();
      const ok = window.SIVAS_DISCOVERY_STORE.publish(this.monumentId, this.data);
      this.isDirty = !ok;
      this.updateSaveIndicator(ok ? "Yayınlandı!" : null);
    });

    // Alan Kopyala / Sil
    document.getElementById("heBtnDuplicateHs")?.addEventListener("click", () => {
      const scene = this.getActiveScene();
      const h = this.getSelectedHotspot();
      if (!scene || !h) return;
      const copy = JSON.parse(JSON.stringify(h));
      copy.id = `hs-${Date.now()}`;
      copy.title = `${h.title} (Kopya)`;
      this.shiftHotspot(copy, 20, 20);
      scene.hotspots.push(copy);
      this.selectedHotspotId = copy.id;
      this.markDirty();
      this.renderSvgOverlay();
      this.renderHotspotInspector();
    });

    document.getElementById("heBtnDeleteHs")?.addEventListener("click", () => {
      const scene = this.getActiveScene();
      if (!scene || !this.selectedHotspotId) return;
      scene.hotspots = scene.hotspots.filter((h) => h.id !== this.selectedHotspotId);
      this.selectedHotspotId = null;
      this.markDirty();
      this.renderSvgOverlay();
      this.renderHotspotInspector();
    });

    // Yakın plan görsel & ses dosyası yükleme
    document.getElementById("heHsCloseUpFile")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      const h = this.getSelectedHotspot();
      if (!file || !h) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        h.closeUpImage = ev.target.result;
        this.markDirty();
        this.renderHotspotInspector();
      };
      reader.readAsDataURL(file);
    });

    document.getElementById("heHsAudioFile")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      const h = this.getSelectedHotspot();
      if (!file || !h) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        h.audioUrl = ev.target.result;
        this.markDirty();
        this.renderHotspotInspector();
      };
      reader.readAsDataURL(file);
    });

    // 18 Kriter kaydet
    document.getElementById("r18BtnSave")?.addEventListener("click", () => {
      this.collectResearch18FromForm();
      const ok = window.SIVAS_DISCOVERY_STORE.publish(this.monumentId, this.data);
      const st = document.getElementById("r18SaveMsg");
      if (st) {
        st.textContent = ok ? "✓ 18 kriter araştırma verisi kaydedildi ve yayınlandı." : "Kayıt sırasında hata oluştu.";
        setTimeout(() => (st.textContent = ""), 3500);
      }
    });
  },

  handleImageUpload(file) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const natW = img.naturalWidth;
        const natH = img.naturalHeight;
        // Büyük dosyaları tarayıcı kotası için optimize et (maks 1600px genişlik)
        let dataUrl = ev.target.result;
        if (file.size > 700 * 1024) {
          const scale = Math.min(1, 1600 / natW);
          const cw = Math.round(natW * scale);
          const ch = Math.round(natH * scale);
          const cv = document.createElement("canvas");
          cv.width = cw;
          cv.height = ch;
          cv.getContext("2d").drawImage(img, 0, 0, cw, ch);
          dataUrl = cv.toDataURL("image/webp", 0.85);
        }

        const name = prompt("Sahne adı:", `Yeni Sahne ${(this.data.scenes?.length || 0) + 1}`) || "Yeni Sahne";
        const newScene = {
          id: `scene-${Date.now()}`,
          name,
          category: "on-cephe",
          sourceType: "digital-viz",
          sourceNote: "Kullanıcı tarafından yüklendi.",
          imageUrl: dataUrl,
          naturalWidth: natW,
          naturalHeight: natH,
          generalAudioText: "",
          hotspots: []
        };
        if (!Array.isArray(this.data.scenes)) this.data.scenes = [];
        this.data.scenes.push(newScene);
        this.activeSceneIdx = this.data.scenes.length - 1;
        this.selectedHotspotId = null;
        this.markDirty();
        this.renderScenesList();
        this.renderCanvas();
        this.renderHotspotInspector();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  },

  // --------------------------------------------------------------------------
  // Sahne Listesi (Sıralama / Silme / Yeniden Adlandırma)
  // --------------------------------------------------------------------------
  renderScenesList() {
    const list = document.getElementById("heScenesList");
    if (!list) return;
    const scenes = this.data?.scenes || [];
    if (scenes.length === 0) {
      list.innerHTML = `<div class="he-empty-note">Henüz sahne yok. "Yeni Görsel Yükle" ile başlayın.</div>`;
      return;
    }

    list.innerHTML = scenes
      .map(
        (s, idx) => `
        <div class="he-scene-item ${idx === this.activeSceneIdx ? "active" : ""}" data-idx="${idx}">
          <img src="${s.imageUrl}" alt="${s.name}" />
          <div class="he-scene-meta">
            <strong>${s.name}</strong>
            <small>${(s.hotspots || []).length} alan</small>
          </div>
          <div class="he-scene-actions">
            <button type="button" data-act="up" data-idx="${idx}" title="Yukarı Taşı"><i class="fa-solid fa-arrow-up"></i></button>
            <button type="button" data-act="down" data-idx="${idx}" title="Aşağı Taşı"><i class="fa-solid fa-arrow-down"></i></button>
            <button type="button" data-act="del" data-idx="${idx}" title="Sahneyi Sil"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      `
      )
      .join("");

    list.querySelectorAll(".he-scene-item").forEach((item) => {
      item.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        this.activeSceneIdx = parseInt(item.getAttribute("data-idx"), 10);
        this.selectedHotspotId = null;
        this.polyDraft = [];
        this.renderScenesList();
        this.renderCanvas();
        this.renderHotspotInspector();
      });
    });

    list.querySelectorAll("button[data-act]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const act = btn.getAttribute("data-act");
        const idx = parseInt(btn.getAttribute("data-idx"), 10);
        const arr = this.data.scenes;
        if (act === "up" && idx > 0) {
          [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
          this.activeSceneIdx = idx - 1;
        } else if (act === "down" && idx < arr.length - 1) {
          [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
          this.activeSceneIdx = idx + 1;
        } else if (act === "del") {
          if (!confirm("Bu sahneyi ve içindeki etkileşimli alanları silmek istiyor musunuz?")) return;
          arr.splice(idx, 1);
          this.activeSceneIdx = Math.max(0, Math.min(this.activeSceneIdx, arr.length - 1));
          this.selectedHotspotId = null;
        }
        this.markDirty();
        this.renderScenesList();
        this.renderCanvas();
        this.renderHotspotInspector();
      });
    });
  },

  // --------------------------------------------------------------------------
  // Editör Tuvali & SVG Çizim Motoru
  // --------------------------------------------------------------------------
  renderCanvas() {
    const img = document.getElementById("heCanvasImg");
    const svg = document.getElementById("heCanvasSvg");
    const empty = document.getElementById("heCanvasEmpty");
    const scene = this.getActiveScene();

    if (!scene || !scene.imageUrl) {
      if (img) img.style.display = "none";
      if (svg) svg.style.display = "none";
      if (empty) empty.style.display = "flex";
      return;
    }

    if (empty) empty.style.display = "none";
    img.style.display = "block";
    svg.style.display = "block";
    img.onload = () => {
      scene.naturalWidth = img.naturalWidth || scene.naturalWidth || 1024;
      scene.naturalHeight = img.naturalHeight || scene.naturalHeight || 771;
      svg.setAttribute("viewBox", `0 0 ${scene.naturalWidth} ${scene.naturalHeight}`);
      this.renderSvgOverlay();
    };
    img.src = scene.imageUrl;
    if (img.complete && img.naturalWidth > 0) {
      svg.setAttribute("viewBox", `0 0 ${scene.naturalWidth || img.naturalWidth} ${scene.naturalHeight || img.naturalHeight}`);
      this.renderSvgOverlay();
    }
  },

  getSvgCoords(e) {
    const svg = document.getElementById("heCanvasSvg");
    const scene = this.getActiveScene();
    if (!svg || !scene) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const nw = scene.naturalWidth || 1024;
    const nh = scene.naturalHeight || 771;
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * nw),
      y: Math.round(((e.clientY - rect.top) / rect.height) * nh)
    };
  },

  renderSvgOverlay() {
    const svg = document.getElementById("heCanvasSvg");
    const scene = this.getActiveScene();
    if (!svg || !scene) return;
    const ns = "http://www.w3.org/2000/svg";
    svg.innerHTML = "";

    (scene.hotspots || []).forEach((h) => {
      const isSel = h.id === this.selectedHotspotId;
      let el;
      if (h.shape === "polygon") {
        el = document.createElementNS(ns, "polygon");
        el.setAttribute("points", (h.points || []).map((p) => `${p[0]},${p[1]}`).join(" "));
      } else if (h.shape === "rect") {
        el = document.createElementNS(ns, "rect");
        el.setAttribute("x", h.x || 0);
        el.setAttribute("y", h.y || 0);
        el.setAttribute("width", h.w || 60);
        el.setAttribute("height", h.h || 60);
      } else if (h.shape === "circle") {
        el = document.createElementNS(ns, "circle");
        el.setAttribute("cx", h.cx || 0);
        el.setAttribute("cy", h.cy || 0);
        el.setAttribute("r", h.r || 32);
      } else if (h.shape === "ellipse") {
        el = document.createElementNS(ns, "ellipse");
        el.setAttribute("cx", h.cx || 0);
        el.setAttribute("cy", h.cy || 0);
        el.setAttribute("rx", h.rx || 42);
        el.setAttribute("ry", h.ry || 26);
      } else {
        el = document.createElementNS(ns, "circle");
        el.setAttribute("cx", h.x || 0);
        el.setAttribute("cy", h.y || 0);
        el.setAttribute("r", 14);
      }

      el.setAttribute("class", `he-shape ${isSel ? "selected" : ""}`);
      el.setAttribute("data-id", h.id);
      el.addEventListener("pointerdown", (e) => {
        if (this.tool !== "select") return;
        e.stopPropagation();
        this.selectedHotspotId = h.id;
        this.isDraggingShape = true;
        this.dragOrigin = this.getSvgCoords(e);
        this.dragSnapshot = JSON.parse(JSON.stringify(h));
        this.renderSvgOverlay();
        this.renderHotspotInspector();
      });
      svg.appendChild(el);
    });

    // Çokgen çizim taslağı
    if (this.polyDraft.length > 0) {
      const pl = document.createElementNS(ns, "polyline");
      pl.setAttribute("points", this.polyDraft.map((p) => `${p[0]},${p[1]}`).join(" "));
      pl.setAttribute("class", "he-poly-draft");
      svg.appendChild(pl);
      this.polyDraft.forEach((pt, idx) => {
        const dot = document.createElementNS(ns, "circle");
        dot.setAttribute("cx", pt[0]);
        dot.setAttribute("cy", pt[1]);
        dot.setAttribute("r", idx === 0 ? 7 : 5);
        dot.setAttribute("class", "he-poly-node");
        svg.appendChild(dot);
      });
    }
  },

  bindCanvasEvents() {
    const svg = document.getElementById("heCanvasSvg");
    if (!svg) return;

    svg.addEventListener("pointerdown", (e) => {
      const scene = this.getActiveScene();
      if (!scene) return;
      const pt = this.getSvgCoords(e);

      if (this.tool === "polygon") {
        // İlk noktaya yakınsa çokgeni kapat
        if (this.polyDraft.length >= 3) {
          const first = this.polyDraft[0];
          if (Math.hypot(pt.x - first[0], pt.y - first[1]) < 16) {
            this.finishPolygon();
            return;
          }
        }
        this.polyDraft.push([pt.x, pt.y]);
        this.renderSvgOverlay();
        return;
      }

      if (this.tool === "select") {
        this.selectedHotspotId = null;
        this.renderSvgOverlay();
        this.renderHotspotInspector();
        return;
      }

      // Diğer şekiller: tek tıkla oluştur
      const newH = {
        id: `hs-${Date.now()}`,
        title: "Yeni Mimari Unsur",
        category: "Mimari Detay",
        shape: this.tool,
        description: "",
        archFeatures: "",
        materials: "",
        purpose: "",
        motifMeaning: "",
        importance: "",
        audioText: "",
        audioUrl: "",
        closeUpImage: "",
        sources: ""
      };
      if (this.tool === "rect") Object.assign(newH, { x: pt.x - 40, y: pt.y - 30, w: 80, h: 60 });
      if (this.tool === "circle") Object.assign(newH, { cx: pt.x, cy: pt.y, r: 34 });
      if (this.tool === "ellipse") Object.assign(newH, { cx: pt.x, cy: pt.y, rx: 46, ry: 28 });
      if (this.tool === "point") Object.assign(newH, { x: pt.x, y: pt.y });

      scene.hotspots.push(newH);
      this.selectedHotspotId = newH.id;
      this.tool = "select";
      document.querySelectorAll(".he-tool-btn").forEach((b) => b.classList.toggle("active", b.getAttribute("data-tool") === "select"));
      this.markDirty();
      this.renderScenesList();
      this.renderSvgOverlay();
      this.renderHotspotInspector();
    });

    svg.addEventListener("dblclick", () => {
      if (this.tool === "polygon" && this.polyDraft.length >= 3) {
        this.finishPolygon();
      }
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isDraggingShape || !this.dragOrigin || !this.dragSnapshot) return;
      const h = this.getSelectedHotspot();
      if (!h) return;
      const cur = this.getSvgCoords(e);
      const dx = cur.x - this.dragOrigin.x;
      const dy = cur.y - this.dragOrigin.y;
      Object.assign(h, JSON.parse(JSON.stringify(this.dragSnapshot)));
      this.shiftHotspot(h, dx, dy);
      this.renderSvgOverlay();
    });

    window.addEventListener("pointerup", () => {
      if (this.isDraggingShape) {
        this.isDraggingShape = false;
        this.dragOrigin = null;
        this.dragSnapshot = null;
        this.markDirty();
      }
    });
  },

  shiftHotspot(h, dx, dy) {
    if (h.shape === "polygon" && Array.isArray(h.points)) {
      h.points = h.points.map((p) => [Math.round(p[0] + dx), Math.round(p[1] + dy)]);
    } else if (h.shape === "rect" || h.shape === "point") {
      h.x = Math.round((h.x || 0) + dx);
      h.y = Math.round((h.y || 0) + dy);
    } else if (h.shape === "circle" || h.shape === "ellipse") {
      h.cx = Math.round((h.cx || 0) + dx);
      h.cy = Math.round((h.cy || 0) + dy);
    }
  },

  finishPolygon() {
    if (this.polyDraft.length < 3) return;
    const scene = this.getActiveScene();
    if (!scene) return;
    const newH = {
      id: `hs-${Date.now()}`,
      title: "Yeni Çokgen Alan",
      category: "Mimari Detay",
      shape: "polygon",
      points: this.polyDraft.slice(),
      description: "",
      archFeatures: "",
      materials: "",
      purpose: "",
      motifMeaning: "",
      importance: "",
      audioText: "",
      audioUrl: "",
      closeUpImage: "",
      sources: ""
    };
    scene.hotspots.push(newH);
    this.polyDraft = [];
    this.selectedHotspotId = newH.id;
    this.tool = "select";
    document.querySelectorAll(".he-tool-btn").forEach((b) => b.classList.toggle("active", b.getAttribute("data-tool") === "select"));
    const finishBtn = document.getElementById("heBtnFinishPoly");
    if (finishBtn) finishBtn.style.display = "none";
    this.markDirty();
    this.renderScenesList();
    this.renderSvgOverlay();
    this.renderHotspotInspector();
  },

  // --------------------------------------------------------------------------
  // Sağ Alan Denetleyicisi (Başlık, Açıklama, Boyut, Ses, Kaynakça)
  // --------------------------------------------------------------------------
  renderHotspotInspector() {
    const emptyEl = document.getElementById("heInspectorEmpty");
    const formEl = document.getElementById("heInspectorForm");
    const h = this.getSelectedHotspot();

    if (!h) {
      if (emptyEl) emptyEl.style.display = "block";
      if (formEl) formEl.style.display = "none";
      return;
    }

    if (emptyEl) emptyEl.style.display = "none";
    if (formEl) formEl.style.display = "flex";

    const bind = (id, key, isNum = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = h[key] ?? "";
      el.oninput = () => {
        h[key] = isNum ? Number(el.value) : el.value;
        this.markDirty();
        if (["w", "h", "r", "rx", "ry"].includes(key)) this.renderSvgOverlay();
      };
    };

    bind("heHsTitle", "title");
    bind("heHsCategory", "category");
    bind("heHsDesc", "description");
    bind("heHsFeatures", "archFeatures");
    bind("heHsMaterials", "materials");
    bind("heHsPurpose", "purpose");
    bind("heHsMotifs", "motifMeaning");
    bind("heHsImportance", "importance");
    bind("heHsAudioText", "audioText");
    bind("heHsSources", "sources");

    // Boyut kontrolü
    const sizeRow = document.getElementById("heSizeRow");
    if (sizeRow) {
      if (h.shape === "rect") {
        sizeRow.style.display = "flex";
        sizeRow.innerHTML = `
          <label>G:<input type="number" id="heDimW" value="${h.w || 60}" /></label>
          <label>Y:<input type="number" id="heDimH" value="${h.h || 60}" /></label>
        `;
        document.getElementById("heDimW").oninput = (e) => { h.w = Math.max(10, Number(e.target.value)); this.renderSvgOverlay(); this.markDirty(); };
        document.getElementById("heDimH").oninput = (e) => { h.h = Math.max(10, Number(e.target.value)); this.renderSvgOverlay(); this.markDirty(); };
      } else if (h.shape === "circle") {
        sizeRow.style.display = "flex";
        sizeRow.innerHTML = `<label>Yarıçap:<input type="number" id="heDimR" value="${h.r || 32}" /></label>`;
        document.getElementById("heDimR").oninput = (e) => { h.r = Math.max(8, Number(e.target.value)); this.renderSvgOverlay(); this.markDirty(); };
      } else if (h.shape === "ellipse") {
        sizeRow.style.display = "flex";
        sizeRow.innerHTML = `
          <label>Rx:<input type="number" id="heDimRx" value="${h.rx || 42}" /></label>
          <label>Ry:<input type="number" id="heDimRy" value="${h.ry || 26}" /></label>
        `;
        document.getElementById("heDimRx").oninput = (e) => { h.rx = Math.max(8, Number(e.target.value)); this.renderSvgOverlay(); this.markDirty(); };
        document.getElementById("heDimRy").oninput = (e) => { h.ry = Math.max(8, Number(e.target.value)); this.renderSvgOverlay(); this.markDirty(); };
      } else {
        sizeRow.style.display = "none";
      }
    }
  },

  // --------------------------------------------------------------------------
  // 18 Kriter Araştırma Verisi Formu
  // --------------------------------------------------------------------------
  renderResearch18Form() {
    const container = document.getElementById("r18FieldsContainer");
    if (!container) return;
    const r = this.data?.research18 || {};

    container.innerHTML = (window.SIVAS_RESEARCH_CRITERIA || [])
      .map((c) => {
        const val = (r[c.key] || "").replace(/"/g, "&quot;");
        if (c.type === "textarea") {
          return `
            <div class="r18-field full">
              <label>${c.label}</label>
              <textarea data-r18-key="${c.key}" rows="2" placeholder="Kaynaklarda tespit edilememiştir">${r[c.key] || ""}</textarea>
            </div>
          `;
        }
        return `
          <div class="r18-field">
            <label>${c.label}</label>
            <input type="text" data-r18-key="${c.key}" value="${val}" placeholder="Kaynaklarda tespit edilememiştir" />
          </div>
        `;
      })
      .join("");
  },

  collectResearch18FromForm() {
    if (!this.data) return;
    if (!this.data.research18) this.data.research18 = {};
    document.querySelectorAll("[data-r18-key]").forEach((el) => {
      this.data.research18[el.getAttribute("data-r18-key")] = el.value.trim();
    });
  }
};
