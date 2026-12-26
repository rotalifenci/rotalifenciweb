// ============================================================================
// TÜBİTAK 2204-B – 3B MİMARİ ÖĞRENME LABORATUVARI KONTROLÖRÜ
// Kamera Lerp, 4 Işık Modu + Güneş Açısı, Ölçek Figürü (1.65 m), X-Ray,
// Wireframe, Oyunlaştırılmış "3B Mimari Dedektif", Ölçüm Cetveli, PNG,
// glTF 2.0 Binary (.glb) İndirme & AR Önizleme
// ============================================================================

window.Lab3DController = {
  viewer: null,
  camAnim: null,
  scaleFigure: null,
  measureMode: false,
  measurePoints: [],
  measureLine: null,
  measureDots: [],
  activeLightMode: "day",
  questActive: false,
  questStep: 0,
  questSteps: [
    { key: "tackapi", text: "1/4: Yapının en süslü giriş bölümü olan Taçkapı'yı bul ve tıkla (veya 'Ön Cephe' açısını seç)." },
    { key: "sunset", text: "2/4: Işıklandırmayı 'Gün Batımı' moduna al ve gölgeleri incele." },
    { key: "top", text: "3/4: 'Avlu / Üstten' kamera açısını seçerek simetriyi incele." },
    { key: "scale", text: "4/4: 'Ölçek Figürü Göster (1,65 m Öğrenci)' seçeneğini açarak kapı yüksekliğini karşılaştır." }
  ],
  initialized: false,

  CAMERA_PRESETS: {
    front: { pos: [0, 3.8, 12.2], target: [0, 2.8, 0] },
    iso: { pos: [9.5, 6.8, 9.5], target: [0, 2.6, 0] },
    top: { pos: [0, 15.5, 3.2], target: [0, 0.8, 0] },
    upper: { pos: [5.5, 7.2, 6.8], target: [0, 5.2, 0] },
    back: { pos: [0, 4.4, -12.2], target: [0, 2.6, 0] },
    eye: { pos: [0, 1.65, 6.4], target: [0, 2.2, 0] }
  },

  init() {
    if (this.initialized) return;
    this.initialized = true;
    this.bindUI();
    this.startCamLoop();
  },

  getViewer() {
    return this.viewer || window.SivasApp?.viewer3D || null;
  },

  // --------------------------------------------------------------------------
  // Yumuşak Kamera Geçişi (Lerp)
  // --------------------------------------------------------------------------
  goToPreset(key) {
    const v = this.getViewer();
    if (!v) return;

    document.querySelectorAll(".lab3d-cam-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-cam") === key);
    });

    if (typeof v.frameModel === "function") {
      v.frameModel(key, true);
    }

    if (key === "front") this.checkQuestStep("tackapi");
    if (key === "top") this.checkQuestStep("top");
  },

  animateCameraTo(pos, target) {
    const v = this.getViewer();
    if (!v) return;
    this.camAnim = {
      startPos: v.camera.position.clone(),
      endPos: new THREE.Vector3(...pos),
      startTarget: v.controls ? v.controls.target.clone() : new THREE.Vector3(0, 2.5, 0),
      endTarget: new THREE.Vector3(...target),
      t: 0
    };
  },

  startCamLoop() {
    const tick = () => {
      requestAnimationFrame(tick);
      if (document.hidden || !this.camAnim) return;
      const v = this.getViewer();
      if (!v) return;
      this.camAnim.t = Math.min(1, this.camAnim.t + 0.045);
      const ease = 1 - Math.pow(1 - this.camAnim.t, 3);
      v.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, ease);
      if (v.controls) {
        v.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, ease);
        v.controls.update();
      }
      if (this.camAnim.t >= 1) this.camAnim = null;
    };
    tick();
  },

  // --------------------------------------------------------------------------
  // 4 Işıklandırma Modu + Canlı Güneş Açısı Kaydırıcısı (06:00 – 20:00)
  // --------------------------------------------------------------------------
  setLightMode(mode) {
    const v = this.getViewer();
    if (!v) return;
    this.activeLightMode = mode;

    document.querySelectorAll(".lab3d-light-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-light") === mode);
    });

    // Sıfırla gece projektörleri
    if (v.nightSpot1) v.nightSpot1.intensity = 0;
    if (v.nightSpot2) v.nightSpot2.intensity = 0;

    if (mode === "sunset") {
      v.container.style.background = "linear-gradient(180deg, #fed7aa 0%, #fdba74 52%, #e2e8f0 100%)";
      if (v.hemiLight) { v.hemiLight.color.setHex(0xffe4b5); v.hemiLight.intensity = 0.72; }
      if (v.ambientLight) { v.ambientLight.color.setHex(0xffd2a1); v.ambientLight.intensity = 0.42; }
      if (v.sunLight) { v.sunLight.color.setHex(0xff9b42); v.sunLight.intensity = 2.1; v.sunLight.position.set(-16, 6, 9); }
      if (v.fillLight) { v.fillLight.color.setHex(0x93c5fd); v.fillLight.intensity = 0.38; }
      this.checkQuestStep("sunset");
    } else if (mode === "day") {
      v.container.style.background = "radial-gradient(circle at 42% 35%, #f8fafc 0%, #e2e8f0 58%, #cbd5e1 100%)";
      if (v.hemiLight) { v.hemiLight.color.setHex(0xf8fafc); v.hemiLight.intensity = 0.85; }
      if (v.ambientLight) { v.ambientLight.color.setHex(0xffffff); v.ambientLight.intensity = 0.45; }
      if (v.sunLight) { v.sunLight.color.setHex(0xfff6e8); v.sunLight.intensity = 1.85; v.sunLight.position.set(12, 18, 12); }
      if (v.fillLight) { v.fillLight.color.setHex(0xdbeafe); v.fillLight.intensity = 0.65; }
    } else if (mode === "studio") {
      v.container.style.background = "radial-gradient(circle at 45% 40%, #ffffff 0%, #f1f5f9 65%, #e2e8f0 100%)";
      if (v.hemiLight) { v.hemiLight.color.setHex(0xffffff); v.hemiLight.intensity = 1.05; }
      if (v.ambientLight) { v.ambientLight.color.setHex(0xffffff); v.ambientLight.intensity = 0.55; }
      if (v.sunLight) { v.sunLight.color.setHex(0xffffff); v.sunLight.intensity = 1.4; v.sunLight.position.set(8, 14, 14); }
      if (v.fillLight) { v.fillLight.color.setHex(0xe2e8f0); v.fillLight.intensity = 0.95; }
    } else if (mode === "night") {
      v.container.style.background = "radial-gradient(circle at 45% 35%, #1e293b 0%, #0f172a 62%, #020617 100%)";
      if (v.hemiLight) { v.hemiLight.color.setHex(0x334155); v.hemiLight.intensity = 0.35; }
      if (v.ambientLight) { v.ambientLight.color.setHex(0x334155); v.ambientLight.intensity = 0.28; }
      if (v.sunLight) { v.sunLight.color.setHex(0x60a5fa); v.sunLight.intensity = 0.5; v.sunLight.position.set(-8, 14, -8); }
      if (v.fillLight) { v.fillLight.color.setHex(0x1e3a8a); v.fillLight.intensity = 0.35; }
      if (v.nightSpot1) v.nightSpot1.intensity = 3.5;
      if (v.nightSpot2) v.nightSpot2.intensity = 3.5;
    }
  },

  setSunHour(hour) {
    const v = this.getViewer();
    if (!v || !v.sunLight) return;
    const h = Math.max(6, Math.min(20, Number(hour)));
    const lbl = document.getElementById("lab3dSunLbl");
    if (lbl) lbl.textContent = `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;

    const t = (h - 6) / 14; // 0 (06:00) -> 1 (20:00)
    const angle = Math.PI * (0.08 + t * 0.84);
    const radius = 18;
    v.sunLight.position.set(
      Math.cos(angle) * radius,
      Math.max(2.5, Math.sin(angle) * radius),
      9
    );

    // Renk sıcaklığını saate göre yumuşat
    if (h <= 8 || h >= 17.5) {
      v.sunLight.color.setHex(0xffa952);
      if (h >= 17.5) this.checkQuestStep("sunset");
    } else {
      v.sunLight.color.setHex(0xfff4df);
    }
  },

  // --------------------------------------------------------------------------
  // Yapı & Görünüm Anahtarları
  // --------------------------------------------------------------------------
  traverseModelMeshes(cb) {
    const v = this.getViewer();
    if (!v) return;
    [v.buildingGroup, v.customLoadedModel].forEach((grp) => {
      if (!grp) return;
      grp.traverse((child) => {
        if (child.isMesh && child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => cb(m, child));
        }
      });
    });
  },

  toggleBase(show) {
    const v = this.getViewer();
    if (v?.groundGroup) v.groundGroup.visible = show;
  },

  toggleWireframe(enabled) {
    this.traverseModelMeshes((m) => {
      m.wireframe = enabled;
    });
  },

  toggleAutoRotate(enabled) {
    const v = this.getViewer();
    if (!v?.controls) return;
    v.controls.autoRotate = enabled;
    v.controls.autoRotateSpeed = 1.6;
  },

  toggleXRay(enabled) {
    this.traverseModelMeshes((m) => {
      m.transparent = enabled ? true : m._origTransparent || false;
      if (enabled && m._origOpacity === undefined) {
        m._origOpacity = m.opacity;
        m._origTransparent = m.transparent;
      }
      m.opacity = enabled ? 0.34 : (m._origOpacity ?? 1);
      m.depthWrite = !enabled;
      m.needsUpdate = true;
    });
  },

  toggleHotspots(show) {
    const v = this.getViewer();
    if (!v) return;
    if (typeof v.setHotspotsVisible === "function") {
      v.setHotspotsVisible(show);
    }
  },

  // 1,65 m Gerçek Boyutlu Öğrenci Ölçek Figürü
  toggleScaleFigure(show) {
    const v = this.getViewer();
    if (!v) return;
    if (!this.scaleFigure) {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.5 });
      const skin = new THREE.MeshStandardMaterial({ color: 0xfbd3b6, roughness: 0.6 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.0, 16), mat);
      body.position.y = 0.85;
      body.castShadow = true;
      const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.45, 16), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      legs.position.y = 0.225;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), skin);
      head.position.y = 1.50;
      head.castShadow = true;
      g.add(body, legs, head);
      g.position.set(1.6, 0, 3.8);
      v.scene.add(g);
      this.scaleFigure = g;
    }
    this.scaleFigure.visible = show;
    if (show) this.checkQuestStep("scale");
  },

  // --------------------------------------------------------------------------
  // Mimar Cetveli (3B Mesafe Ölçme)
  // --------------------------------------------------------------------------
  toggleMeasureMode() {
    this.measureMode = !this.measureMode;
    document.getElementById("lab3dMeasureBtn")?.classList.toggle("active", this.measureMode);
    const pill = document.getElementById("lab3dMeasurePill");
    if (!this.measureMode) {
      this.clearMeasurements();
      if (pill) pill.style.display = "none";
    } else if (pill) {
      pill.textContent = "Ölçüm Aracı: Model üzerinde 2 noktaya tıklayın";
      pill.style.display = "block";
    }
  },

  handleMeasureClick(e) {
    if (!this.measureMode) return false;
    const v = this.getViewer();
    if (!v) return false;
    const rect = v.renderer.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(mouse, v.camera);
    const targets = [];
    if (v.buildingGroup) targets.push(v.buildingGroup);
    if (v.customLoadedModel) targets.push(v.customLoadedModel);
    if (v.groundGroup) targets.push(v.groundGroup);
    const hits = ray.intersectObjects(targets, true);
    if (hits.length === 0) return false;

    const pt = hits[0].point;
    if (this.measurePoints.length >= 2) this.clearMeasurements();
    this.measurePoints.push(pt);

    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    dot.position.copy(pt);
    v.scene.add(dot);
    this.measureDots.push(dot);

    const pill = document.getElementById("lab3dMeasurePill");
    if (this.measurePoints.length === 1) {
      if (pill) pill.textContent = "1. nokta seçildi. Şimdi 2. noktaya tıklayın...";
    } else if (this.measurePoints.length === 2) {
      const dist = this.measurePoints[0].distanceTo(this.measurePoints[1]);
      const geo = new THREE.BufferGeometry().setFromPoints(this.measurePoints);
      const mat = new THREE.LineBasicMaterial({ color: 0xf59e0b });
      this.measureLine = new THREE.Line(geo, mat);
      v.scene.add(this.measureLine);
      if (pill) pill.textContent = `Yaklaşık Mesafe: ${dist.toFixed(2)} m (Temizlemek için tekrar tıklayın)`;
    }
    return true;
  },

  clearMeasurements() {
    const v = this.getViewer();
    if (!v) return;
    this.measureDots.forEach((d) => v.scene.remove(d));
    this.measureDots = [];
    if (this.measureLine) {
      v.scene.remove(this.measureLine);
      this.measureLine = null;
    }
    this.measurePoints = [];
  },

  // --------------------------------------------------------------------------
  // Oyunlaştırılmış "3B Mimari Dedektif" Görev Modu
  // --------------------------------------------------------------------------
  startQuest() {
    this.questActive = true;
    this.questStep = 0;
    const box = document.getElementById("lab3dQuestBox");
    if (box) box.style.display = "block";
    this.renderQuestUI();
  },

  checkQuestStep(key) {
    if (!this.questActive || this.questStep >= this.questSteps.length) return;
    if (this.questSteps[this.questStep].key === key) {
      this.questStep++;
      this.renderQuestUI();
    }
  },

  renderQuestUI() {
    const txt = document.getElementById("lab3dQuestText");
    const fill = document.getElementById("lab3dQuestFill");
    const total = this.questSteps.length;
    const pct = Math.round((this.questStep / total) * 100);
    if (fill) fill.style.width = `${pct}%`;

    if (!txt) return;
    if (this.questStep >= total) {
      txt.innerHTML = `<strong style="color:#34d399;">🎉 Tebrikler!</strong> 4 görevi de tamamladın ve <strong>“Selçuklu Mimarı Kaşifi”</strong> rozetini kazandın!`;
    } else {
      txt.textContent = this.questSteps[this.questStep].text;
    }
  },

  // --------------------------------------------------------------------------
  // Fotoğraf Çek (.png), .GLB İndir & AR Modalı
  // --------------------------------------------------------------------------
  takeScreenshot() {
    const v = this.getViewer();
    if (!v?.renderer) return;
    v.renderer.render(v.scene, v.camera);
    const dataUrl = v.renderer.domElement.toDataURL("image/png");
    const a = document.createElement("a");
    const name = (v.currentMonument?.id || "sivas-eser").replace(/\s+/g, "-");
    a.href = dataUrl;
    a.download = `${name}-kartpostal.png`;
    a.click();
  },

  exportGLB() {
    const v = this.getViewer();
    if (!v) return;
    // Kayıtlı gerçek .glb varsa doğrudan orijinal dosyayı indir
    if (!v.customLoadedModel && v.currentModelUrl) {
      const a = document.createElement("a");
      a.href = v.currentModelUrl;
      a.download = `${v.currentMonument?.id || "sivas-eser"}.glb`;
      a.click();
      return;
    }
    if (typeof THREE.GLTFExporter === "undefined") {
      alert("GLTFExporter yüklenemedi. Lütfen sayfayı yenileyin.");
      return;
    }
    const target = v.customLoadedModel || v.buildingGroup;
    if (!target) {
      alert("Dışa aktarılacak aktif 3B model bulunamadı.");
      return;
    }
    const exporter = new THREE.GLTFExporter();
    exporter.parse(
      target,
      (result) => {
        const blob = new Blob([result], { type: "model/gltf-binary" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${v.currentMonument?.id || "sivas-eser"}.glb`;
        a.click();
      },
      { binary: true }
    );
  },

  hotspotAudio: null,

  stopHotspotAudio() {
    if (this.hotspotAudio) {
      this.hotspotAudio.pause();
      try { this.hotspotAudio.currentTime = 0; } catch (_) {}
      this.hotspotAudio = null;
    }
  },

  speakHotspot() {
    this.stopHotspotAudio();
    const v = this.getViewer();
    const mon = v?.currentMonument;
    const url = window.AudioTracks && mon ? window.AudioTracks.getMonumentUrl(mon.id, mon) : "";
    const btn = document.getElementById("lab3dHsSpeakBtn");
    if (!url) {
      if (btn) btn.innerHTML = `<i class="fa-solid fa-circle-info"></i> Ses kaydı henüz eklenmedi`;
      return;
    }
    const audio = new Audio(url);
    this.hotspotAudio = audio;
    if (btn) btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Yükleniyor...`;
    audio.onplaying = () => {
      if (btn) btn.innerHTML = `<i class="fa-solid fa-volume-high" style="color:#C8102E;"></i> Çalıyor...`;
    };
    audio.onended = () => {
      if (btn) btn.innerHTML = `<i class="fa-solid fa-volume-high" style="color:#C8102E;"></i> Sesli Dinle`;
    };
    audio.onerror = () => {
      if (btn) btn.innerHTML = `<i class="fa-solid fa-circle-info"></i> Ses kaydı henüz eklenmedi`;
    };
    audio.play().catch(() => {
      if (btn) btn.innerHTML = `<i class="fa-solid fa-circle-info"></i> Ses kaydı henüz eklenmedi`;
    });
  },

  // --------------------------------------------------------------------------
  // UI Olayları
  // --------------------------------------------------------------------------
  bindUI() {
    // Paneli Gizle / Göster
    const panel = document.getElementById("lab3dPanel");
    const togBtn = document.getElementById("lab3dTogglePanelBtn");
    togBtn?.addEventListener("click", () => {
      const collapsed = panel?.classList.toggle("collapsed");
      togBtn.innerHTML = collapsed
        ? `<i class="fa-solid fa-sliders"></i> <span>Kontrol Paneli</span>`
        : `<i class="fa-solid fa-angles-right"></i> <span>Paneli Gizle</span>`;
      setTimeout(() => this.getViewer()?.onResize(), 260);
    });

    // Kamera Açıları
    document.querySelectorAll(".lab3d-cam-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.goToPreset(btn.getAttribute("data-cam")));
    });

    // Işık Modları
    document.querySelectorAll(".lab3d-light-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.setLightMode(btn.getAttribute("data-light")));
    });

    // Güneş Açısı Kaydırıcısı
    document.getElementById("lab3dSunSlider")?.addEventListener("input", (e) => {
      this.setSunHour(e.target.value);
    });

    // Anahtarlar (Switches)
    document.getElementById("lab3dChkBase")?.addEventListener("change", (e) => this.toggleBase(e.target.checked));
    document.getElementById("lab3dChkWire")?.addEventListener("change", (e) => this.toggleWireframe(e.target.checked));
    document.getElementById("lab3dChkRotate")?.addEventListener("change", (e) => this.toggleAutoRotate(e.target.checked));
    document.getElementById("lab3dChkScale")?.addEventListener("change", (e) => this.toggleScaleFigure(e.target.checked));
    document.getElementById("lab3dChkXray")?.addEventListener("change", (e) => this.toggleXRay(e.target.checked));
    document.getElementById("lab3dChkHotspots")?.addEventListener("change", (e) => this.toggleHotspots(e.target.checked));

    // Üst Araç Çubuğu
    document.getElementById("lab3dQuestBtn")?.addEventListener("click", () => this.startQuest());
    document.getElementById("lab3dQuestClose")?.addEventListener("click", () => {
      this.questActive = false;
      const box = document.getElementById("lab3dQuestBox");
      if (box) box.style.display = "none";
    });
    document.getElementById("lab3dMeasureBtn")?.addEventListener("click", () => this.toggleMeasureMode());
    document.getElementById("lab3dShotBtn")?.addEventListener("click", () => this.takeScreenshot());
    document.getElementById("lab3dResetCamBtn")?.addEventListener("click", () => this.goToPreset("iso"));
    document.getElementById("lab3dFsBtn")?.addEventListener("click", () => {
      const root = document.querySelector("#tab-3d .viewer-3d-layout");
      if (!root) return;
      if (!document.fullscreenElement) root.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });

    // Dışa Aktar & AR
    document.getElementById("lab3dExportGlbBtn")?.addEventListener("click", () => this.exportGLB());
    document.getElementById("lab3dArBtn")?.addEventListener("click", () => {
      const m = document.getElementById("lab3dArModal");
      if (m) m.style.display = "flex";
    });
    document.getElementById("lab3dArClose")?.addEventListener("click", () => {
      const m = document.getElementById("lab3dArModal");
      if (m) m.style.display = "none";
    });

    // Hotspot Sesli Dinle & Kapat
    document.getElementById("lab3dHsSpeakBtn")?.addEventListener("click", () => this.speakHotspot());
    document.getElementById("lab3dHsCloseBtn")?.addEventListener("click", () => {
      const c = document.getElementById("lab3dHotspotCard");
      if (c) c.style.display = "none";
      this.stopHotspotAudio();
    });

    // Sahneye tıklayınca ölçüm aracını ve otomatik dönüş durdurmayı çalıştır
    document.getElementById("canvas3DContainer")?.addEventListener("pointerdown", () => {
      const v = this.getViewer();
      if (v?.controls?.autoRotate) {
        v.controls.autoRotate = false;
        const chk = document.getElementById("lab3dChkRotate");
        if (chk) chk.checked = false;
      }
    });

    document.getElementById("canvas3DContainer")?.addEventListener("click", (e) => {
      this.handleMeasureClick(e);
    });
  }
};
