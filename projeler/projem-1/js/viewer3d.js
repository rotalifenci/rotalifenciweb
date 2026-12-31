// ============================================================================
// TÜBİTAK 2204-B – SİVAS'IN DİJİTAL TARİH ATLASI
// Gerçekçi PBR .GLB 3B İnceleme Sahnesi (Prosedürel/Bloklu Modeller Kaldırıldı)
// ============================================================================

class Sivas3DViewer {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.currentMonument = null;
    this.currentModelUrl = null;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.buildingGroup = null;
    this.lostSectionGroup = null; // Eski arayüz uyumluluğu için boş tutulur
    this.groundGroup = null;
    this.hotspotMarkers = []; // HTML 24px zarif hotspot noktaları için veri listesi
    this.hotspotLayer = null;
    this.showHotspots = true;
    this.customLoadedModel = null;
    this.modelBox = null;
    this.modelSize = new THREE.Vector3(6, 5, 6);
    this.modelCenter = new THREE.Vector3(0, 2.5, 0);
    this.cifteMode = "glb";
    this.init();
  }

  init() {
    if (!this.container) return;

    // 1. Temiz Stüdyo Sahnesi (Açık Nötr Gradyan Arka Plan — Şeffaf Kutu / Sis Yok)
    this.scene = new THREE.Scene();
    this.scene.background = null; // CSS gradyan arkaplan net görünsün
    this.container.style.background = "radial-gradient(circle at 42% 35%, #f8fafc 0%, #e2e8f0 58%, #cbd5e1 100%)";

    const width = this.container.clientWidth || 900;
    const height = this.container.clientHeight || 580;
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 500);
    this.camera.position.set(10, 6.5, 13);

    // 2. PBR Studio Renderer (ACESFilmicToneMapping + sRGB + PNG Ekran Görüntüsü)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    if ("outputColorSpace" in this.renderer && THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if ("outputEncoding" in this.renderer && THREE.sRGBEncoding) {
      this.renderer.outputEncoding = THREE.sRGBEncoding;
    }
    this.container.appendChild(this.renderer.domElement);

    // 3. PMREM + RoomEnvironment Tabanlı Yumuşak Çevre Işığı
    if (THREE.PMREMGenerator && THREE.RoomEnvironment) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const envTex = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
        this.scene.environment = envTex;
        pmrem.dispose();
      } catch (e) {
        console.warn("RoomEnvironment oluşturulamadı:", e);
      }
    }

    // 4. Stüdyo & Gün Işığı Aydınlatması (Lab3DController ile Canlı Yönetilir)
    this.hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.85);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e8, 1.85);
    this.sunLight.position.set(12, 18, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 60;
    const sc = 12;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    this.fillLight.position.set(-12, 9, -10);
    this.scene.add(this.fillLight);

    // Gece modu için sıcak mimari yer projektörleri (varsayılan kapalı)
    this.nightSpot1 = new THREE.PointLight(0xffb454, 0, 32);
    this.nightSpot1.position.set(-5, 1.2, 6);
    this.scene.add(this.nightSpot1);

    this.nightSpot2 = new THREE.PointLight(0xffb454, 0, 32);
    this.nightSpot2.position.set(5, 1.2, 6);
    this.scene.add(this.nightSpot2);

    // 5. Yumuşak Temas Gölgeli Şeffaf Zemin (Sarı Disk Kaldırıldı!)
    this.groundGroup = new THREE.Group();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.ShadowMaterial({ opacity: 0.24, color: 0x0f172a })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = true;
    this.groundGroup.add(shadowPlane);
    this.scene.add(this.groundGroup);

    // 6. Zarif 24px Ekran-İzdüşümlü HTML Hotspot Katmanı
    this.hotspotLayer = document.createElement("div");
    this.hotspotLayer.id = "lab3dHotspotLayer";
    this.hotspotLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:18;overflow:hidden;";
    this.container.appendChild(this.hotspotLayer);

    // 7. Yükleme İlerleme Çubuğu & Bekleyen Model Mesajı
    this.createStatusOverlays();

    // 8. OrbitControls
    if (typeof THREE.OrbitControls !== "undefined") {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
      this.controls.minDistance = 1.8;
      this.controls.maxDistance = 42;
      this.controls.target.set(0, 2.5, 0);
    }

    window.addEventListener("resize", () => this.onResize());
    this.animate();
  }

  createStatusOverlays() {
    this.statusEl = document.createElement("div");
    this.statusEl.id = "lab3dModelStatus";
    this.statusEl.style.cssText =
      "display:none;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:22;" +
      "background:rgba(255,255,255,0.95);color:#0f172a;border:1px solid #cbd5e1;border-radius:14px;" +
      "padding:18px 24px;min-width:270px;max-width:420px;text-align:center;" +
      "box-shadow:0 16px 40px rgba(15,23,42,0.16);backdrop-filter:blur(8px);";
    this.container.appendChild(this.statusEl);
  }

  showLoading(pct, label) {
    if (!this.statusEl) return;
    this.statusEl.style.display = "block";
    const safePct = Math.max(0, Math.min(100, Math.round(pct || 0)));
    this.statusEl.innerHTML = `
      <div style="font-size:13px;font-weight:800;color:#0f172a;margin-bottom:8px;">
        <i class="fa-solid fa-cube" style="color:#c8102e;"></i> ${label || "3B model yükleniyor..."}
      </div>
      <div style="height:8px;background:#e2e8f0;border-radius:99px;overflow:hidden;margin-bottom:6px;">
        <div style="height:100%;width:${safePct}%;background:linear-gradient(90deg,#c8102e,#d97706);transition:width 0.15s ease;"></div>
      </div>
      <div style="font-size:12px;font-weight:700;color:#475569;">%${safePct}</div>
    `;
  }

  showWaitingMessage(modelPath) {
    if (!this.statusEl) return;
    this.statusEl.style.display = "block";
    this.statusEl.innerHTML = `
      <div style="font-size:2rem;color:#c8102e;margin-bottom:8px;"><i class="fa-solid fa-cube"></i></div>
      <div style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:6px;">
        Model dosyası bekleniyor
      </div>
      <div style="font-size:12.5px;color:#475569;word-break:break-all;background:#f1f5f9;padding:6px 10px;border-radius:8px;border:1px solid #e2e8f0;">
        ${modelPath}
      </div>
      <div style="font-size:11.5px;color:#64748b;margin-top:8px;">
        Bu eserin gerçekçi .glb dosyasını <code>public/models/</code> klasörüne ekleyebilir veya üst çubuktan yükleyebilirsiniz.
      </div>
    `;
  }

  hideStatus() {
    if (this.statusEl) this.statusEl.style.display = "none";
  }

  // ==========================================================================
  // DOĞRUDAN GERÇEKÇİ .GLB YÜKLEME (ESKİ PROSEDÜREL MODEL YOK!)
  // ==========================================================================
  loadMonument(monumentId) {
    const monument = (window.SIVAS_MONUMENTS || []).find((m) => m.id === monumentId);
    if (!monument) return;

    this.currentMonument = monument;
    this.clearModel();
    this.clearHotspots();

    const builtInModels = {
      "divrigi-ulu-camii": "models/sivas/01-divrigi-ulu-camii/model.glb?v=3",
      "cifte-minareli-medrese": "models/cifte-minareli-medrese.glb"
    };
    const rawUrl = monument.glbUrl || builtInModels[monument.id] || `models/${monument.id}.glb`;
    const modelUrl = rawUrl.startsWith("/models/") ? rawUrl.slice(1) : rawUrl;
    this.currentModelUrl = modelUrl;

    if (!window.THREE || !THREE.GLTFLoader) {
      this.showWaitingMessage(modelUrl);
      return;
    }

    const loader = new THREE.GLTFLoader();
    this.showLoading(0, `${monument.name} yükleniyor...`);
    const fetchP = window.MirasPerf?.loadAssetUrl ? window.MirasPerf.loadAssetUrl(modelUrl, "high") : Promise.resolve(modelUrl);

    fetchP.then((resolvedUrl) => {
      if (this.currentMonument?.id !== monument.id) return;
      loader.load(
        resolvedUrl || modelUrl,
        (gltf) => {
          if (this.currentMonument?.id !== monument.id) return;
          this.hideStatus();
          this.applyLoadedGLB(gltf.scene, monument);
        },
        (xhr) => {
          if (this.currentMonument?.id !== monument.id) return;
          if (xhr && xhr.lengthComputable && xhr.total > 0) {
            this.showLoading((xhr.loaded / xhr.total) * 100, `${monument.name} yükleniyor...`);
          }
        },
        () => {
          if (this.currentMonument?.id !== monument.id) return;
          // Fallback olarak eski bloklu/prosedürel modele KESİNLİKLE dönme!
          this.showWaitingMessage(modelUrl);
        }
      );
    }).catch(() => {
      if (this.currentMonument?.id === monument.id) this.showWaitingMessage(modelUrl);
    });

    this.updateRealOverlayView();
  }

  clearModel() {
    if (this.buildingGroup) {
      this.scene.remove(this.buildingGroup);
      this.buildingGroup = null;
    }
    if (this.customLoadedModel) {
      this.scene.remove(this.customLoadedModel);
      this.customLoadedModel = null;
    }
  }

  applyLoadedGLB(root, monument) {
    this.clearModel();

    // Z-Up kaynaklı eski .glb dosyalarını (ör. Çifte Minareli Medrese) otomatik Y-Up'a çevir
    // (Blender export_yup=True ile üretilen modeller zaten Y-Up olduğu için çevrilmez!)
    const rawBox = new THREE.Box3().setFromObject(root);
    const rawSize = rawBox.getSize(new THREE.Vector3());
    if (monument?.id !== "divrigi-ulu-camii" && rawSize.z > rawSize.y * 1.15 && rawSize.z > 0) {
      root.rotation.x = -Math.PI / 2;
      root.updateMatrixWorld(true);
    }

    // Ölçekle ve tam y = 0 zeminine, (0, 0) yatay merkezine oturt
    const box1 = new THREE.Box3().setFromObject(root);
    const size1 = box1.getSize(new THREE.Vector3());
    const maxDim = Math.max(size1.x, size1.y, size1.z) || 1;
    const scale = 8.5 / maxDim;
    root.scale.setScalar(scale);
    if (monument && monument.id === "divrigi-ulu-camii") {
      root.rotation.y = 0; // v3: North (Cennet Kapisi) already faces +Z
    }
    root.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(root);
    const center2 = box2.getCenter(new THREE.Vector3());
    root.position.x -= center2.x;
    root.position.z -= center2.z;
    root.position.y -= box2.min.y;
    root.updateMatrixWorld(true);

    // Gerçekçi gölge ve malzeme kalitesi (orijinal PBR dokularına dokunma!)
    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m.map && "encoding" in m.map && THREE.sRGBEncoding) {
              m.map.encoding = THREE.sRGBEncoding;
            }
            if (m.roughness === undefined || m.roughness === null) m.roughness = 0.72;
            m.needsUpdate = true;
          });
        }
      }
    });

    this.buildingGroup = new THREE.Group();
    this.buildingGroup.add(root);
    this.scene.add(this.buildingGroup);

    // Gerçek Bounding Box kaydı (Kamera preset'leri ve hotspot yerleşimi için)
    this.modelBox = new THREE.Box3().setFromObject(this.buildingGroup);
    this.modelSize = this.modelBox.getSize(new THREE.Vector3());
    this.modelCenter = this.modelBox.getCenter(new THREE.Vector3());

    // Sağ kontrol panelini hesaba katarak modeli hafif sola ortala & ~%70 sığdır
    this.frameModel("iso", false);

    // Zarif 24px Mimari Bilgi Noktalarını (Hotspot) Oluştur
    this.createHotspots(monument);
  }

  frameModel(preset = "iso", animate = true) {
    const s = this.modelSize;
    const c = this.modelCenter.clone();
    const maxDim = Math.max(s.x, s.y, s.z) || 6;
    const dist = maxDim * 1.38;

    // Sağdaki cam panel (310px) modeli kapatmasın diye hedefi hafif sağa kaydır (model sola oturur)
    const panelOpen = !document.getElementById("lab3dPanel")?.classList.contains("collapsed");
    const offsetX = panelOpen ? maxDim * 0.14 : 0;

    let pos = [c.x + dist * 0.62, c.y + s.y * 0.36, c.z + dist * 0.88];
    let tgt = [c.x + offsetX, c.y, c.z];

    if (preset === "front") {
      pos = [c.x, c.y + s.y * 0.15, c.z + dist * 1.05];
      tgt = [c.x + offsetX, c.y, c.z];
    } else if (preset === "top") {
      pos = [c.x, c.y + dist * 1.25, c.z + dist * 0.28];
      tgt = [c.x + offsetX, s.y * 0.15, c.z];
    } else if (preset === "upper") {
      pos = [c.x + dist * 0.45, c.y + s.y * 0.68, c.z + dist * 0.56];
      tgt = [c.x + offsetX, s.y * 0.72, c.z];
    } else if (preset === "back") {
      pos = [c.x, c.y + s.y * 0.28, c.z - dist * 1.05];
      tgt = [c.x - offsetX, c.y, c.z];
    } else if (preset === "eye") {
      pos = [c.x, 1.65, c.z + s.z * 0.88 + 2.6];
      tgt = [c.x + offsetX * 0.6, s.y * 0.4, c.z];
    }

    if (animate && window.Lab3DController) {
      window.Lab3DController.animateCameraTo(pos, tgt);
    } else {
      this.camera.position.set(pos[0], pos[1], pos[2]);
      if (this.controls) {
        this.controls.target.set(tgt[0], tgt[1], tgt[2]);
        this.controls.update();
      }
    }
  }

  // ==========================================================================
  // ZARİF 24px EKRAN-İZDÜŞÜMLÜ HOTSPOTLAR (Minareleri Kapatan Dev Halkalar Yok!)
  // ==========================================================================
  createHotspots(monument) {
    this.clearHotspots();
    if (!monument || !this.hotspotLayer) return;

    const s = this.modelSize;
    const c = this.modelCenter;
    const list = monument.hotspots && monument.hotspots.length
      ? monument.hotspots
      : [
          {
            name: "Taçkapı ve Giriş Cephesi",
            desc: `${monument.name} yapısının anıtsal giriş bölümü ve taş işçiliği.`,
            normPos: [0, 0.34, 0.48]
          },
          {
            name: "Üst Yapı ve Silüet",
            desc: `${monument.name} yapısının minare, kubbe veya üst örtü mimarisi.`,
            normPos: [-0.18, 0.82, 0.16]
          },
          {
            name: "Yan Cephe ve Taş Duvar Örgüsü",
            desc: "Dönemin kesme taş, tuğla ve geometrik bezeme tekniğini yansıtan cephe.",
            normPos: [0.42, 0.38, 0.08]
          }
        ];

    list.forEach((hs, idx) => {
      const worldPos = hs.normPos
        ? new THREE.Vector3(
            c.x + hs.normPos[0] * s.x,
            hs.normPos[1] * s.y,
            c.z + hs.normPos[2] * s.z
          )
        : new THREE.Vector3(
            THREE.MathUtils.clamp((hs.pos?.[0] || 0) * 0.7, -s.x * 0.45, s.x * 0.45),
            THREE.MathUtils.clamp((hs.pos?.[1] || 2.2) * (s.y / 6.5), 0.5, s.y * 0.92),
            THREE.MathUtils.clamp((hs.pos?.[2] || 0.2), -s.z * 0.45, s.z * 0.48)
          );

      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "lab3d-dot-hs";
      dot.textContent = String(idx + 1);
      dot.title = hs.name;
      dot.setAttribute("aria-label", hs.name);
      dot.style.cssText =
        "position:absolute;width:24px;height:24px;border-radius:999px;border:2px solid #ffffff;" +
        "background:rgba(200,16,46,0.92);color:#ffffff;font-size:11px;font-weight:800;" +
        "display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;" +
        "transform:translate(-50%,-50%);box-shadow:0 3px 10px rgba(15,23,42,0.35);transition:background 0.15s ease;";
      dot.addEventListener("mouseenter", () => {
        dot.style.background = "#d97706";
      });
      dot.addEventListener("mouseleave", () => {
        dot.style.background = "rgba(200,16,46,0.92)";
      });
      dot.addEventListener("click", (e) => {
        e.stopPropagation();
        window.SivasApp?.showHotspotDetail(hs);
      });

      this.hotspotLayer.appendChild(dot);
      this.hotspotMarkers.push({ el: dot, worldPos, visible: this.showHotspots });
    });
  }

  clearHotspots() {
    if (this.hotspotLayer) this.hotspotLayer.innerHTML = "";
    this.hotspotMarkers = [];
  }

  setHotspotsVisible(show) {
    this.showHotspots = !!show;
    this.hotspotMarkers.forEach((h) => {
      h.visible = this.showHotspots;
      h.el.style.display = this.showHotspots ? "flex" : "none";
    });
  }

  updateHotspotPositions() {
    if (!this.camera || !this.container || !this.hotspotMarkers.length) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const v = new THREE.Vector3();

    this.hotspotMarkers.forEach((item) => {
      if (!item.visible) {
        item.el.style.display = "none";
        return;
      }
      v.copy(item.worldPos).project(this.camera);
      if (v.z > 1 || v.z < -1) {
        item.el.style.display = "none";
        return;
      }
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      item.el.style.display = "flex";
      item.el.style.left = `${x}px`;
      item.el.style.top = `${y}px`;
    });
  }

  // ==========================================================================
  // HARİCİ .GLB / .GLTF DOSYASI YÜKLEME
  // ==========================================================================
  loadCustom3DModelFile(file, callback) {
    const fileName = (file?.name || "").toLowerCase();
    if (!fileName.endsWith(".glb") && !fileName.endsWith(".gltf")) {
      alert("Lütfen geçerli bir .GLB veya .GLTF 3B model dosyası seçiniz.");
      return;
    }
    const reader = new FileReader();
    reader.readAsArrayBuffer(file);
    reader.onload = (e) => {
      const loader = new THREE.GLTFLoader();
      loader.parse(
        e.target.result,
        "",
        (gltf) => {
          this.hideStatus();
          this.applyLoadedGLB(gltf.scene, this.currentMonument);
          this.customLoadedModel = this.buildingGroup;
          if (callback) callback({ success: true, modelName: file.name });
        },
        (err) => {
          console.error("GLTF Yükleme Hatası:", err);
          if (callback) callback({ success: false, error: err });
        }
      );
    };
  }

  updateRealOverlayView() {
    const overlay = document.getElementById("cifteReal3DOverlay");
    if (!overlay) return;
    if (this.currentMonument && this.currentMonument.id === "cifte-minareli-medrese") {
      overlay.style.display = this.cifteMode === "overlay" ? "flex" : "none";
    } else {
      overlay.style.display = "none";
    }
  }

  toggleCifteMode() {
    this.cifteMode = this.cifteMode === "glb" ? "overlay" : "glb";
    this.updateRealOverlayView();
    return this.cifteMode;
  }

  toggleLostSection() {
    // Şeffaf mavi kutu kaldırıldı; buton sessizce geri bildirim verir
    return false;
  }

  resetCamera() {
    this.frameModel("iso", true);
  }

  onResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 550;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    if (document.hidden || !this.container || this.container.offsetParent === null) return;
    if (this.controls) this.controls.update();
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
    this.updateHotspotPositions();
  }
}

window.Sivas3DViewer = Sivas3DViewer;
