// ============================================================================
// MİRASIN İZİNDE — ETKİLEŞİMLİ TARİHÎ ESER TANITIM KİTABESİ SİSTEMİ
// Tek optimize GLB (tarihi-eser-kitabesi.glb) 39 eserde yeniden kullanılır!
// Dinamik CanvasTexture • 3m Yaklaşma Vurgusu • Raycaster + Dokunmatik + E •
// Parşömen Bilgi Modalı • Gerçek HTML5 Ses • Kültürel Miras Pasaportu (+10p)
// ============================================================================

window.MirasPlaqueSystem = {
  GLB_URL: "models/props/tarihi-eser-kitabesi.glb?v=1",
  PROXIMITY_DIST: 3.2,
  _templatePromise: null,
  _plaques: [], // { stop, group, screenMat, glowRing, worldPos, colliderBox }
  _nearest: null,
  _activeMon: null,
  _audio: null,
  _raycaster: null,
  _pointerDownPos: null,
  _initialized: false,
  _promptEl: null,
  _modalEl: null,

  init(engine) {
    if (this._initialized) return;
    this._initialized = true;
    this.engine = engine;
    this._raycaster = new THREE.Raycaster();
    this.ensureDOM();
    this.bindEvents();
  },

  ensureDOM() {
    // 3m yaklaşma bildirimi
    if (!document.getElementById("mpPromptBar")) {
      const p = document.createElement("button");
      p.type = "button";
      p.id = "mpPromptBar";
      p.className = "mp-prompt";
      p.innerHTML = `
        <span class="mp-prompt-title">📖 Eseri Tanı</span>
        <span class="mp-prompt-sub">Bilgi almak için <strong>E</strong> tuşuna bas veya kitabeye tıkla.</span>
      `;
      p.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this._nearest) this.openModal(this._nearest.stop);
      });
      document.getElementById("mwShell")?.appendChild(p);
      this._promptEl = p;
    } else {
      this._promptEl = document.getElementById("mpPromptBar");
    }

    // Parşömen bilgi penceresi
    if (!document.getElementById("mwPlaqueModal")) {
      const back = document.createElement("div");
      back.id = "mwPlaqueModal";
      back.className = "mp-backdrop";
      back.setAttribute("role", "dialog");
      back.setAttribute("aria-modal", "true");
      back.innerHTML = `
        <div class="mp-card" role="document">
          <div class="mp-header">
            <div>
              <div class="mp-kicker">TÜBİTAK 2204-B • Tarihî Eser Tanıtım Kitabesi</div>
              <h3 class="mp-title" id="mpModalTitle">Eser Adı</h3>
            </div>
            <button type="button" class="mp-close-x" id="mpBtnCloseX" aria-label="Kapat">&times;</button>
          </div>
          <div class="mp-body" id="mpModalBody"></div>
        </div>
      `;
      back.addEventListener("click", (e) => {
        if (e.target === back) this.closeModal();
      });
      document.body.appendChild(back);
      this._modalEl = back;
      document.getElementById("mpBtnCloseX")?.addEventListener("click", () => this.closeModal());
    } else {
      this._modalEl = document.getElementById("mwPlaqueModal");
    }
  },

  bindEvents() {
    const host = document.getElementById("mwCanvasHost");
    if (host) {
      host.addEventListener("pointerdown", (e) => {
        this._pointerDownPos = { x: e.clientX, y: e.clientY };
      });
      host.addEventListener("pointerup", (e) => {
        if (!this._pointerDownPos) return;
        const dist = Math.hypot(e.clientX - this._pointerDownPos.x, e.clientY - this._pointerDownPos.y);
        this._pointerDownPos = null;
        if (dist > 7) return; // Kamera döndürme hareketiyse tıklama sayma
        this.tryRaycastClick(e);
      });
    }
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._modalEl?.classList.contains("open")) {
        this.closeModal();
      }
    });
  },

  reset() {
    this._plaques.forEach((p) => {
      if (p.screenTex) p.screenTex.dispose?.();
      if (p.screenMat) p.screenMat.dispose?.();
      if (p.group?.parent) p.group.parent.remove(p.group);
    });
    this._plaques = [];
    this._nearest = null;
    this._hidePrompt();
  },

  _loadTemplate() {
    if (this._templatePromise) return this._templatePromise;
    if (!window.THREE?.GLTFLoader) return Promise.resolve(null);
    const loader = new THREE.GLTFLoader();
    const fetchP = window.MirasPerf?.loadAssetUrl
      ? window.MirasPerf.loadAssetUrl(this.GLB_URL, "normal")
      : Promise.resolve(this.GLB_URL);
    this._templatePromise = fetchP.then((url) => new Promise((resolve) => {
      loader.load(
        url || this.GLB_URL,
        (gltf) => {
          const root = gltf.scene;
          root.traverse((ch) => {
            if (ch.isMesh) {
              if (ch.geometry) ch.geometry.userData.shared = true;
              if (ch.material && !(ch.name || "").toLowerCase().includes("plaquescreen")) {
                ch.material.userData.shared = true;
              }
            }
          });
          resolve(root);
        },
        undefined,
        () => resolve(null)
      );
    })).catch(() => null);
    return this._templatePromise;
  },

  // Türkçe karakter uyumlu dinamik müze levhası dokusu (CanvasTexture)
  _createPlaqueTexture(stop, mon) {
    const W = 768;
    const H = 420;
    const cvs = document.createElement("canvas");
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext("2d");

    // Eskitilmiş koyu bronz/lacivert müze levhası zemini
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#1c2838");
    grad.addColorStop(0.55, "#152030");
    grad.addColorStop(1, "#20221d");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // İnce çift altın çerçeve
    ctx.strokeStyle = "#d4a44a";
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, W - 32, H - 32);
    ctx.strokeStyle = "rgba(212, 164, 74, 0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    // Üst ortada küçük sekiz köşeli Selçuklu yıldızı
    const drawStar = (cx, cy, ro, ri) => {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = i % 2 === 0 ? ro : ri;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = "#e2b85c";
      ctx.fill();
    };
    drawStar(W / 2, 58, 17, 8);

    // Eser Adı (otomatik satır kaydırma, en fazla 2 satır)
    const rawName = String(mon?.name || stop?.name || "Tarihî Eser").toLocaleUpperCase("tr");
    ctx.fillStyle = "#fff8e7";
    ctx.textAlign = "center";
    ctx.font = "800 38px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    const words = rawName.split(" ");
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > W - 110 && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    const shown = lines.slice(0, 2);
    let y = shown.length === 1 ? 136 : 122;
    shown.forEach((ln) => {
      ctx.fillText(ln, W / 2, y);
      y += 46;
    });

    // Altın ince ayırıcı çizgi
    ctx.strokeStyle = "rgba(212, 164, 74, 0.72)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(150, y - 16);
    ctx.lineTo(W - 150, y - 16);
    ctx.stroke();

    // Yapım yılı, dönem, ilçe
    const year = mon?.buildYear || stop?.buildYear || "Tarihi kaynakta yer almıyor";
    const period = mon?.period || stop?.period || "Anadolu Türk-İslam Dönemi";
    const dist = mon?.district || stop?.district || "Sivas";

    ctx.fillStyle = "#fcd34d";
    ctx.font = "700 28px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    ctx.fillText(year, W / 2, y + 26);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 23px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    ctx.fillText(period.slice(0, 42), W / 2, y + 64);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 22px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`${dist} / Sivas`, W / 2, y + 98);

    // Alt "ⓘ Keşfetmek için tıkla" şeridi
    const pillW = 360;
    const pillH = 44;
    const px = (W - pillW) / 2;
    const py = H - 82;
    ctx.fillStyle = "rgba(212, 164, 74, 0.22)";
    ctx.strokeStyle = "#d4a44a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(px, py, pillW, pillH, 22) : ctx.rect(px, py, pillW, pillH);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fef3c7";
    ctx.font = "700 22px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ⓘ  Keşfetmek için tıkla", W / 2, py + 29);

    const tex = new THREE.CanvasTexture(cvs);
    tex.anisotropy = 4;
    if ("colorSpace" in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if ("encoding" in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  },

  async attachForStop(stop, stopGroup, stopBaseY, zoneSeq) {
    if (!stop || !stopGroup) return;
    const engine = this.engine;
    const tpl = await this._loadTemplate();
    if (!tpl || (engine && zoneSeq !== engine._zoneBuildSeq)) return;

    const mon = (window.SIVAS_MONUMENTS || []).find((m) => m.id === stop.id) || stop;
    const plaqueGrp = new THREE.Group();
    plaqueGrp.name = `Plaque_${stop.id}`;

    const clone = tpl.clone(true);
    const screenTex = this._createPlaqueTexture(stop, mon);
    const screenMat = new THREE.MeshStandardMaterial({
      map: screenTex,
      roughness: 0.42,
      metalness: 0.08,
      emissive: new THREE.Color(0xd4a44a),
      emissiveIntensity: 0.0
    });
    screenMat.userData.owned = true;

    clone.traverse((ch) => {
      if (ch.isMesh) {
        ch.castShadow = engine?._resolvedQuality !== "verylow" && engine?._resolvedQuality !== "low";
        ch.receiveShadow = true;
        ch.userData.plaqueStopId = stop.id;
        if ((ch.name || "").toLowerCase().includes("plaquescreen")) {
          ch.material = screenMat;
        }
      }
    });
    plaqueGrp.add(clone);

    // 3m yaklaşımda yumuşak altın vurgu halkası (tabanda)
    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.72, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.04;
    glowRing.material.userData.owned = true;
    plaqueGrp.add(glowRing);

    // Eser girişinin sağ/sol tarafına yerleştir (giriş kapısını ve yolu kapatmaz!)
    const offsets = {
      "sivas-ulu-camii": { x: 4.8, z: 7.4, ry: -0.18 },
      "divrigi-ulu-camii": { x: 5.2, z: 7.8, ry: -0.22 },
      "cifte-minareli-medrese": { x: 4.2, z: 6.4, ry: -0.20 },
      "alacahan-kervansarayi": { x: 5.0, z: 10.6, ry: -0.18 },
      "sivas-arkeoloji-muzesi": { x: 4.6, z: 6.2, ry: -0.18 }
    };
    const off = offsets[stop.id] || { x: 2.8, z: 3.8, ry: -0.16 };
    const worldPos = new THREE.Vector3();
    if (stop.parkPlaquePos && engine?.parkLayout && engine.scene) {
      // Park modunda: görüş koridorunu kapatmayan kesin dünya koordinatına yerleştir
      plaqueGrp.position.set(stop.parkPlaquePos.x, stopBaseY, stop.parkPlaquePos.z);
      plaqueGrp.rotation.y = stop.parkPlaquePos.rotY || 0;
      (engine.envGroup || stopGroup.parent || engine.scene).add(plaqueGrp);
    } else {
      plaqueGrp.position.set(off.x, 0, off.z);
      plaqueGrp.rotation.y = off.ry;
      stopGroup.add(plaqueGrp);
      // Dünya koordinatını hesapla
      stopGroup.updateMatrixWorld(true);
      plaqueGrp.getWorldPosition(worldPos);
      // Zemine oturt (arazi eğimi varsa tam y = terrainY)
      const zoneId = engine?.progress?.zone || "divrigi";
      const ty = window.MirasEnvTex?.getHeight ? window.MirasEnvTex.getHeight(worldPos.x, worldPos.z, zoneId) : stopBaseY;
      plaqueGrp.position.y = ty - stopBaseY;
    }
    plaqueGrp.updateMatrixWorld(true);
    plaqueGrp.getWorldPosition(worldPos);

    this._plaques.push({
      stop,
      mon,
      group: plaqueGrp,
      screenMat,
      screenTex,
      glowRing,
      worldPos
    });
  },

  tryRaycastClick(e) {
    if (!this.engine?.camera || !this.engine?.renderer || !this._plaques.length) return false;
    const tab = document.getElementById("tab-3d");
    if (!tab || !tab.classList.contains("active")) return false;
    if (this._modalEl?.classList.contains("open")) return false;

    const rect = this.engine.renderer.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this._raycaster.setFromCamera(mouse, this.engine.camera);
    const targets = this._plaques.map((p) => p.group);
    const hits = this._raycaster.intersectObjects(targets, true);
    if (!hits.length) return false;

    let node = hits[0].object;
    while (node && !node.userData?.plaqueStopId) node = node.parent;
    const sid = node?.userData?.plaqueStopId;
    const match = this._plaques.find((p) => p.stop.id === sid);
    if (match) {
      this.openModal(match.stop);
      return true;
    }
    return false;
  },

  // E tuşundan çağrıldığında yakında kitabe varsa onu açar
  tryInteractNearest() {
    if (this._nearest) {
      this.openModal(this._nearest.stop);
      return true;
    }
    return false;
  },

  update(playerPos) {
    if (!playerPos || !this._plaques.length || this._modalEl?.classList.contains("open")) {
      this._hidePrompt();
      return;
    }
    let best = null;
    let bestD = this.PROXIMITY_DIST;
    for (let i = 0; i < this._plaques.length; i++) {
      const p = this._plaques[i];
      const d = Math.hypot(playerPos.x - p.worldPos.x, playerPos.z - p.worldPos.z);
      const near = d <= this.PROXIMITY_DIST;
      // Hafif altın vurgu
      p.glowRing.material.opacity = near ? 0.82 : 0.0;
      p.screenMat.emissiveIntensity = near ? 0.24 : 0.0;
      if (near && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    this._nearest = best;
    if (best) {
      if (this._promptEl) this._promptEl.classList.add("show");
    } else {
      this._hidePrompt();
    }
  },

  _hidePrompt() {
    if (this._promptEl) this._promptEl.classList.remove("show");
  },

  // --------------------------------------------------------------------------
  // Gerçekçi 5. sınıf seviyesi metin üretimi (Yalnızca doğrulanmış DB verisi!)
  // --------------------------------------------------------------------------
  _getMonumentPhoto(mon) {
    if (mon.id === "sivas-ulu-camii") return "assets/images/sivas-ulu-camii.jpg";
    if (mon.id === "cifte-minareli-medrese") return "assets/images/cifte_minareli_3d.jpg";
    if (mon.id === "divrigi-ulu-camii") return "models/sivas/01-divrigi-ulu-camii/preview.webp?v=3";
    if (mon.id === "alacahan-kervansarayi") return "models/sivas/18-alacahan-kervansarayi/preview.webp";
    if (mon.id === "sivas-arkeoloji-muzesi") return "assets/images/sivas-arkeoloji-muzesi.jpg";
    if (mon.thumbnail && !String(mon.thumbnail).startsWith("data:image/svg")) return mon.thumbnail;
    return "";
  },

  _shortHistory(mon) {
    const raw = String(mon.writtenHistory || mon.digitalTablet?.historicalImportance || "").replace(/\s+/g, " ").trim();
    if (!raw) return `${mon.name}, Sivas'ın önemli tarihî ve kültürel miras yapılarından biridir.`;
    const words = raw.split(" ");
    if (words.length <= 95) return raw;
    return words.slice(0, 92).join(" ").replace(/[,.;:]+$/, "") + ".";
  },

  _archBullets(mon) {
    const bullets = [];
    const af = mon.digitalTablet?.architecturalFeatures || "";
    af.split(/[.;]/).forEach((s) => {
      const t = s.trim();
      if (t.length > 8 && bullets.length < 3) bullets.push(t);
    });
    if (bullets.length < 3 && mon.comparisonData?.materials) {
      bullets.push(`Yapım malzemeleri: ${mon.comparisonData.materials}`);
    }
    if (bullets.length < 3 && mon.comparisonData?.plan) {
      bullets.push(`Plan özelliği: ${mon.comparisonData.plan}`);
    }
    return bullets.slice(0, 3);
  },

  openModal(stop) {
    // 13 bağımsız sesli keşif noktası tanımlıysa (ör. 01 Divriği) doğrudan 01 Kimlik Kartı'nı aç!
    if (stop && window.KesifNoktalariSistemi?.hasDataset?.(stop.id)) {
      this.stopAudio();
      this._hidePrompt();
      const eng = this.engine;
      const rec = eng?.stopObjects?.find?.((r) => r.stop?.id === stop.id);
      if (rec && eng?.enterInspectMode && (!eng.inspectingStop || eng.inspectingStop.stop?.id !== stop.id)) {
        eng.enterInspectMode(rec);
      }
      const ds = window.KESIF_NOKTALARI[stop.id];
      const p01 = ds?.noktalar?.find((p) => p.num === "01");
      if (p01) {
        window.KesifNoktalariSistemi.openPoint(p01.id);
        return;
      }
    }
    // Literatür taraması aktarılmış eserlerde 6 bölümlü bilgi panelini aç
    if (stop && window.EserBilgiPaneli?.hasRichContent?.(stop.id)) {
      this.stopAudio();
      this._hidePrompt();
      window.EserBilgiPaneli.open(stop.id, { section: "bolum2" });
      return;
    }
    const mon = (window.SIVAS_MONUMENTS || []).find((m) => m.id === stop.id) || stop;
    this._activeMon = mon;
    this.stopAudio();
    this._hidePrompt();

    // Pasaport entegrasyonu: ilk okumada 1 defaya mahsus +10 keşif puanı!
    const prog = this.engine?.progress;
    let firstRead = false;
    if (prog) {
      if (!Array.isArray(prog.plaqueReadIds)) prog.plaqueReadIds = [];
      if (!Array.isArray(prog.plaqueAudioDoneIds)) prog.plaqueAudioDoneIds = [];
      if (typeof prog.discoveryPoints !== "number") prog.discoveryPoints = 0;
      if (!Array.isArray(prog.visitedStops)) prog.visitedStops = [];
      if (!prog.visitedStops.includes(mon.id)) prog.visitedStops.push(mon.id);

      if (!prog.plaqueReadIds.includes(mon.id)) {
        prog.plaqueReadIds.push(mon.id);
        prog.discoveryPoints += 10;
        firstRead = true;
        this.engine.saveProgress();
        this.engine.updateHUD();
        this.engine.showGuideToast?.(`${mon.name} kitabesini inceledin! +10 keşif puanı kazandın.`);
      } else {
        this.engine.saveProgress();
      }
    }

    const photo = this._getMonumentPhoto(mon);
    const history = this._shortHistory(mon);
    const bullets = this._archBullets(mon);
    const fact = mon.condition?.survivingNote || mon.digitalTablet?.historicalImportance || "Bu yapı yüzyıllardır Sivas'ın kültürel belleğini taşımaktadır.";
    const audioUrl = window.AudioTracks?.getMonumentUrl ? window.AudioTracks.getMonumentUrl(mon.id, mon) : "";

    document.getElementById("mpModalTitle").textContent = `🏛 ${mon.name}`;
    document.getElementById("mpModalBody").innerHTML = `
      <div class="mp-top-grid">
        <div>
          ${photo ? `<div class="mp-photo-wrap"><img src="${photo}" alt="${mon.name}" onerror="this.parentElement.style.display='none'"></div>` : ""}
          <div class="mp-score-chip${firstRead ? "" : " repeat"}">
            ${firstRead ? "⭐ Kitabe incelendi! +10 keşif puanı kazanıldı" : "✓ Kitabe daha önce incelendi (+10 puan kaydedilmişti)"}
          </div>
        </div>
        <div class="mp-meta-list">
          <div class="mp-meta-row"><strong>📍 Bulunduğu yer:</strong><span>${mon.locationDesc || `${mon.district || "Sivas"} / Sivas`}</span></div>
          <div class="mp-meta-row"><strong>📅 Yapım yılı:</strong><span>${mon.buildYear || "Tarihî kaynakta belirtilmemiş"}</span></div>
          <div class="mp-meta-row"><strong>👑 Medeniyet / Dönem:</strong><span>${mon.period || "Anadolu Türk-İslam Dönemi"}</span></div>
          <div class="mp-meta-row"><strong>👤 Yaptıran kişi:</strong><span>${mon.builder || mon.digitalTablet?.patron || "Bilinmiyor"}</span></div>
          <div class="mp-meta-row"><strong>🏗 Mimarı:</strong><span>${mon.architect || "Bilinmiyor"}</span></div>
        </div>
      </div>

      <div class="mp-audio-bar">
        <button type="button" class="mp-btn primary" id="mpAudioPlay" ${audioUrl ? "" : "disabled"}>🔊 Sesli Dinle</button>
        <button type="button" class="mp-btn" id="mpAudioPause" ${audioUrl ? "" : "disabled"}>⏸ Duraklat</button>
        <button type="button" class="mp-btn" id="mpAudioResume" ${audioUrl ? "" : "disabled"}>▶ Devam Et</button>
        <button type="button" class="mp-btn" id="mpAudioReplay" ${audioUrl ? "" : "disabled"}>🔁 Tekrar Dinle</button>
        <div class="mp-audio-status" id="mpAudioStatus">
          ${audioUrl ? "Sesli anlatım hazır." : "Bu bölüm için ses kaydı henüz eklenmedi."}
        </div>
      </div>

      <div class="mp-section">
        <h4>📖 KISA TARİHÇESİ</h4>
        <p>${history}</p>
      </div>

      <div class="mp-section">
        <h4>🔍 MİMARİ ÖZELLİKLERİ</h4>
        <ul>${bullets.map((b) => `<li>${b}</li>`).join("")}</ul>
      </div>

      <div class="mp-section highlight">
        <h4>💡 BUNLARI BİLİYOR MUYDUN?</h4>
        <p>${fact}</p>
      </div>

      <div class="mp-section protect">
        <h4>🌍 KÜLTÜREL MİRASIMIZI KORUYALIM</h4>
        <p>${mon.name} gibi tarihî eserler hepimizin ortak mirasıdır. Ziyaret ederken duvarlara yazı yazmamalı, taşlara ve süslemelere zarar vermemeli, çevreyi temiz tutmalıyız.</p>
      </div>

      <div class="mp-footer">
        <button type="button" class="mp-btn" id="mpBtnCloseBottom">✖ Kapat</button>
        <button type="button" class="mp-btn" id="mpBtnContinue">🚶 Keşfe Devam Et</button>
        <button type="button" class="mp-btn accent" id="mpBtnFinishReview">✓ İncelemeyi Bitir</button>
      </div>
    `;

    // Gerçek HTML5 ses bağlantıları (robotik speechSynthesis YOK!)
    if (audioUrl) {
      const statusEl = document.getElementById("mpAudioStatus");
      const getAudio = () => {
        if (!this._audio) {
          this._audio = new Audio(audioUrl);
          this._audio.onended = () => {
            if (statusEl) statusEl.textContent = "Sesli anlatım tamamlandı.";
            if (prog && !prog.plaqueAudioDoneIds.includes(mon.id)) {
              prog.plaqueAudioDoneIds.push(mon.id);
              this.engine.saveProgress();
            }
          };
          this._audio.onerror = () => {
            if (statusEl) statusEl.textContent = "Bu bölüm için ses kaydı henüz eklenmedi.";
          };
        }
        return this._audio;
      };
      document.getElementById("mpAudioPlay")?.addEventListener("click", () => {
        const a = getAudio();
        a.play().then(() => { if (statusEl) statusEl.textContent = "Sesli anlatım çalıyor..."; }).catch(() => {
          if (statusEl) statusEl.textContent = "Bu bölüm için ses kaydı henüz eklenmedi.";
        });
      });
      document.getElementById("mpAudioPause")?.addEventListener("click", () => {
        if (this._audio) { this._audio.pause(); if (statusEl) statusEl.textContent = "Duraklatıldı."; }
      });
      document.getElementById("mpAudioResume")?.addEventListener("click", () => {
        if (this._audio) { this._audio.play().catch(() => {}); if (statusEl) statusEl.textContent = "Devam ediyor..."; }
      });
      document.getElementById("mpAudioReplay")?.addEventListener("click", () => {
        const a = getAudio();
        try { a.currentTime = 0; } catch (_) {}
        a.play().then(() => { if (statusEl) statusEl.textContent = "Baştan oynatılıyor..."; }).catch(() => {});
      });
    }

    document.getElementById("mpBtnCloseBottom")?.addEventListener("click", () => this.closeModal());
    document.getElementById("mpBtnContinue")?.addEventListener("click", () => this.closeModal());
    document.getElementById("mpBtnFinishReview")?.addEventListener("click", () => {
      const mId = mon.id;
      this.closeModal();
      window.EserTestSistemi?.open?.(mId);
    });
    this._modalEl.classList.add("open");
  },

  stopAudio() {
    if (this._audio) {
      this._audio.pause();
      try { this._audio.currentTime = 0; } catch (_) {}
      this._audio = null;
    }
  },

  closeModal() {
    this.stopAudio();
    this._modalEl?.classList.remove("open");
    this._activeMon = null;
  }
};
