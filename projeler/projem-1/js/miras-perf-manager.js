// ============================================================================
// MİRASIN İZİNDE — ADAPTIVE QUALITY, REAL-TIME FPS HYSTERESIS, DRS,
// ADAPTIVE NETWORK ASSET LOADER, VERSIONED CACHE STORAGE & TELEMETRY
// ============================================================================

window.MirasPerf = {
  TIERS: ["verylow", "low", "medium", "high", "ultra"],
  TIER_LABELS: {
    verylow: "Çok Düşük",
    low: "Düşük",
    medium: "Orta",
    high: "Yüksek",
    ultra: "Ultra"
  },
  TIER_SETTINGS: {
    verylow: { pixelRatio: 0.60, shadows: false, shadowSize: 0,    fogDensity: 0.0034, rockCullDist: 34, npcCullDist: 28, envCullDist: 75,  maxRocks: 8,  grassMult: 0.30, midCount: 12 },
    low:     { pixelRatio: 0.80, shadows: true,  shadowSize: 512,  fogDensity: 0.0029, rockCullDist: 48, npcCullDist: 38, envCullDist: 110, maxRocks: 14, grassMult: 0.45, midCount: 16 },
    medium:  { pixelRatio: 1.00, shadows: true,  shadowSize: 1024, fogDensity: 0.0024, rockCullDist: 62, npcCullDist: 48, envCullDist: 150, maxRocks: 20, grassMult: 0.72, midCount: 22 },
    high:    { pixelRatio: 1.25, shadows: true,  shadowSize: 2048, fogDensity: 0.0022, rockCullDist: 82, npcCullDist: 60, envCullDist: 220, maxRocks: 26, grassMult: 1.00, midCount: 28 },
    ultra:   { pixelRatio: 1.50, shadows: true,  shadowSize: 2048, fogDensity: 0.0018, rockCullDist: 105,npcCullDist: 75, envCullDist: 260, maxRocks: 36, grassMult: 1.25, midCount: 34 }
  },

  CACHE_NAME: "sivas-miras-assets-v1",
  MAX_CACHE_ENTRIES: 48,
  MAX_CONCURRENT_DL: 2,

  activeMode: "auto",
  resolvedTier: "high",
  targetFps: 60,
  _frameSamples: [],
  _sampleWindowSec: 3.5,
  _cooldownSec: 0,
  _upgradeHoldSec: 0,
  _inFlight: 0,
  _queue: [],
  _blobCache: {}, // url -> { blobUrl, refCount }
  _downloadStats: { count: 0, totalBytes: 0, totalMs: 0, measuredMbps: null },
  _lastCullTimer: 0,
  _warmupSec: 1.5,
  _lastReport: null,

  isMobileOrBoard() {
    const dm = document.documentElement?.getAttribute("data-device-mode");
    if (dm === "phone" || dm === "tablet" || dm === "smartboard") return true;
    return window.innerWidth < 900 || (navigator.maxTouchPoints > 1 && window.innerWidth < 1400);
  },

  getNetworkProfile() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const apiDown = conn && typeof conn.downlink === "number" && conn.downlink > 0 ? conn.downlink : null;
    const eff = conn?.effectiveType || "unknown";
    const saveData = !!conn?.saveData;
    const mbps = this._downloadStats.measuredMbps || apiDown || 12;

    if (saveData || eff === "slow-2g" || eff === "2g" || mbps < 5) {
      return { band: "0-5Mbps", mbps: Number(mbps.toFixed(1)), eff, textureCap: 512, preload: "none", monumentLod: "lod2" };
    }
    if (eff === "3g" || mbps < 15) {
      return { band: "5-15Mbps", mbps: Number(mbps.toFixed(1)), eff, textureCap: 1024, preload: "limited", monumentLod: "lod1" };
    }
    if (mbps < 30) {
      return { band: "15-30Mbps", mbps: Number(mbps.toFixed(1)), eff, textureCap: 1024, preload: "normal", monumentLod: "lod0" };
    }
    return { band: "30+Mbps", mbps: Number(mbps.toFixed(1)), eff, textureCap: 2048, preload: "background", monumentLod: "lod0" };
  },

  detectInitialTier(renderer) {
    const mobile = this.isMobileOrBoard();
    this.targetFps = mobile ? 30 : 60;
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    const dpr = window.devicePixelRatio || 1;
    const net = this.getNetworkProfile();
    const maxTex = renderer?.capabilities?.maxTextureSize || 4096;

    let score = 0;
    if (cores >= 8) score += 2; else if (cores >= 4) score += 1;
    if (mem >= 8) score += 2; else if (mem >= 4) score += 1;
    if (!mobile) score += 1;
    if (maxTex >= 8192) score += 1;
    if (dpr >= 2 && mobile) score -= 1;
    if (net.band === "0-5Mbps") score -= 1;

    if (score <= 1) return "low";
    if (score <= 3) return "medium";
    if (score <= 5) return "high";
    return "ultra";
  },

  getSettings(tier = this.resolvedTier) {
    return this.TIER_SETTINGS[tier] || this.TIER_SETTINGS.medium;
  },

  applyTier(engine, tier) {
    if (!engine?.renderer || !this.TIER_SETTINGS[tier]) return;
    this.resolvedTier = tier;
    engine._resolvedQuality = tier;
    const s = this.getSettings(tier);
    const maxTex = engine.renderer.capabilities?.maxTextureSize || 4096;

    // 1) Dynamic Resolution Scaling (sadece 3B canvas, HTML arayüz net kalır!)
    engine.renderer.setPixelRatio(s.pixelRatio);
    const w = engine.container?.clientWidth || window.innerWidth || 960;
    const h = engine.container?.clientHeight || window.innerHeight || 600;
    engine.renderer.setSize(w, h, false);

    // 2) Kademeli gölge çözünürlüğü (performans dostu)
    engine.renderer.shadowMap.enabled = s.shadows;
    if (engine.sunLight && s.shadows) {
      const sz = (tier === "ultra" && maxTex >= 8192 && !this.isMobileOrBoard()) ? 2048 : s.shadowSize;
      if (engine.sunLight.shadow.mapSize.x !== sz) {
        engine.sunLight.shadow.mapSize.set(sz, sz);
        if (engine.sunLight.shadow.map) {
          engine.sunLight.shadow.map.dispose();
          engine.sunLight.shadow.map = null;
        }
      }
    }
    if (engine.scene?.fog) engine.scene.fog.density = s.fogDensity;

    // Kaya kümesi ve küçük çevre gölgelerini canlı güncelle (sahneyi sıfırlamadan!)
    const rockCast = tier !== "verylow" && tier !== "low";
    const rockGrp = engine.envGroup?.getObjectByName?.("BlenderRockClustersGroup");
    if (rockGrp) {
      rockGrp.traverse((ch) => {
        if (ch.isMesh) {
          const nm = (ch.name || "").toLowerCase();
          ch.castShadow = rockCast && nm.includes("rockbody");
        }
      });
    }
    this._lastCullTimer = 99;

    // Kalite etiketi güncelle (Otomatik moddayken kullanıcı bilgilendirilir)
    const sel = document.getElementById("mwQualitySelect");
    if (sel) {
      const opt = sel.querySelector('option[value="auto"]');
      if (opt) opt.textContent = this.activeMode === "auto" ? `Oto (${this.TIER_LABELS[tier]})` : "Kalite: Oto";
      if (sel.value !== this.activeMode) sel.value = this.activeMode;
    }
  },

  recordFrame(dt, engine, ready = true) {
    if (!dt || dt <= 0 || dt > 0.5 || !ready) return;
    if (this._warmupSec > 0) {
      this._warmupSec -= dt;
      return;
    }
    this._frameSamples.push(dt);
    let total = 0;
    for (let i = this._frameSamples.length - 1; i >= 0; i--) {
      total += this._frameSamples[i];
      if (total > this._sampleWindowSec) {
        this._frameSamples.splice(0, i);
        break;
      }
    }
    if (this._cooldownSec > 0) this._cooldownSec -= dt;
    if (this.activeMode !== "auto" || this._cooldownSec > 0 || total < 2.2 || this._frameSamples.length < 25) return;

    const avgDt = total / this._frameSamples.length;
    const avgFps = 1 / Math.max(avgDt, 0.001);
    const idx = this.TIERS.indexOf(this.resolvedTier);

    if (this.targetFps === 60) {
      if (avgFps < 20 && idx > 0) {
        this._upgradeHoldSec = 0; this._cooldownSec = 8.0;
        this.applyTier(engine, "verylow");
      } else if (avgFps < 30 && idx > 1) {
        this._upgradeHoldSec = 0; this._cooldownSec = 8.0;
        this.applyTier(engine, "low");
      } else if (avgFps < 40 && idx > 2) {
        this._upgradeHoldSec = 0; this._cooldownSec = 8.0;
        this.applyTier(engine, "medium");
      } else if (avgFps < 50 && idx > 0) {
        this._upgradeHoldSec = 0; this._cooldownSec = 7.5;
        this.applyTier(engine, this.TIERS[idx - 1]);
      } else if (avgFps >= 57 && idx < this.TIERS.length - 1) {
        this._upgradeHoldSec += dt;
        if (this._upgradeHoldSec > 4.5) {
          this._upgradeHoldSec = 0; this._cooldownSec = 10.0;
          this.applyTier(engine, this.TIERS[idx + 1]);
        }
      } else {
        this._upgradeHoldSec = 0;
      }
    } else {
      // Mobil / Tablet / Akıllı Tahta 30 FPS hedef eşikleri
      if (avgFps < 18 && idx > 0) {
        this._upgradeHoldSec = 0; this._cooldownSec = 8.0;
        this.applyTier(engine, "verylow");
      } else if (avgFps < 26 && idx > 0) {
        this._upgradeHoldSec = 0; this._cooldownSec = 8.0;
        this.applyTier(engine, this.TIERS[idx - 1]);
      } else if (avgFps >= 32 && idx < 3) {
        this._upgradeHoldSec += dt;
        if (this._upgradeHoldSec > 5.0) {
          this._upgradeHoldSec = 0; this._cooldownSec = 10.0;
          this.applyTier(engine, this.TIERS[idx + 1]);
        }
      } else {
        this._upgradeHoldSec = 0;
      }
    }
  },

  // --------------------------------------------------------------------------
  // ADAPTIVE ASSET LOADER: Concurrency Limit (max 2) + Versioned Cache Storage
  // --------------------------------------------------------------------------
  _runQueue() {
    while (this._inFlight < this.MAX_CONCURRENT_DL && this._queue.length > 0) {
      const task = this._queue.shift();
      this._inFlight++;
      this._fetchCachedBlobUrl(task.url)
        .then(task.resolve)
        .catch(task.reject)
        .finally(() => {
          this._inFlight--;
          this._runQueue();
        });
    }
  },

  loadAssetUrl(url, priority = "normal") {
    if (!url) return Promise.resolve(url);
    if (url.startsWith("blob:") || url.startsWith("data:")) return Promise.resolve(url);
    if (this._blobCache[url]) return Promise.resolve(this._blobCache[url]);

    return new Promise((resolve, reject) => {
      const item = { url, resolve, reject };
      if (priority === "high") this._queue.unshift(item);
      else this._queue.push(item);
      this._runQueue();
    });
  },

  async _fetchCachedBlobUrl(url) {
    const t0 = performance.now();
    try {
      let resp = null;
      if ("caches" in window) {
        const cache = await caches.open(this.CACHE_NAME);
        resp = await cache.match(url);
        if (!resp) {
          const fetched = await fetch(url);
          if (!fetched.ok) throw new Error(`HTTP ${fetched.status}`);
          // Önbellek boyut sınırı (48 dosya) — kota hatasında indirilmiş yanıtı yine kullan
          try {
            const keys = await cache.keys();
            if (keys.length >= this.MAX_CACHE_ENTRIES) {
              await cache.delete(keys[0]);
            }
            await cache.put(url, fetched.clone());
          } catch (_) {}
          resp = fetched;
        }
      } else {
        resp = await fetch(url);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      }
      const blob = await resp.blob();
      const dtMs = Math.max(1, performance.now() - t0);
      this._downloadStats.count++;
      this._downloadStats.totalBytes += blob.size;
      this._downloadStats.totalMs += dtMs;
      // Gerçek ağ hızı güncelle (yalnızca > 100 KB indirmelerde ve > 50 ms)
      if (blob.size > 100000 && dtMs > 50) {
        const mbps = (blob.size * 8) / (dtMs * 1000);
        this._downloadStats.measuredMbps = this._downloadStats.measuredMbps
          ? this._downloadStats.measuredMbps * 0.65 + mbps * 0.35
          : mbps;
      }
      const blobUrl = URL.createObjectURL(blob);
      this._blobCache[url] = blobUrl;
      return blobUrl;
    } catch (_) {
      // Cache veya ağ kesintisinde doğrudan URL fallback
      return url;
    }
  },

  pickMonumentGlbUrl(stop) {
    if (!stop) return { initial: "", upgrade: null };
    const lodMap = {
      "divrigi-ulu-camii": { dir: "models/sivas/01-divrigi-ulu-camii", v: "v=3" },
      "cifte-minareli-medrese": { dir: "models/sivas/02-cifte-minareli-medrese", v: "v=1" },
      "sivas-ulu-camii": { dir: "models/sivas/03-sivas-ulu-camii", v: "v=1" },
      "alacahan-kervansarayi": { dir: "models/sivas/18-alacahan-kervansarayi", v: "v=1" },
      "sivas-arkeoloji-muzesi": { dir: "models/sivas/10-sivas-arkeoloji-muzesi", v: "v=1" }
    };
    const entry = lodMap[stop.id];
    if (entry) {
      const net = this.getNetworkProfile();
      if (net.monumentLod === "lod2") {
        return {
          initial: `${entry.dir}/model-lod2.glb?${entry.v}`,
          upgrade: `${entry.dir}/model.glb?${entry.v}`
        };
      }
      if (net.monumentLod === "lod1") {
        return {
          initial: `${entry.dir}/model-lod1.glb?${entry.v}`,
          upgrade: `${entry.dir}/model.glb?${entry.v}`
        };
      }
      return { initial: `${entry.dir}/model.glb?${entry.v}`, upgrade: null };
    }
    return { initial: stop.glbUrl || "", upgrade: null };
  },

  // --------------------------------------------------------------------------
  // MESAFEYE GÖRE GÖRÜNÜRLÜK (Distance Culling & Hafif LOD — ~5 Hz)
  // --------------------------------------------------------------------------
  updateDistanceCulling(dt, engine) {
    this._lastCullTimer += dt;
    if (this._lastCullTimer < 0.22 || !engine?.characterGroup || !engine?.envGroup) return;
    this._lastCullTimer = 0;

    const px = engine.characterGroup.position.x;
    const pz = engine.characterGroup.position.z;
    const s = this.getSettings();

    const rockGrp = engine.envGroup.getObjectByName("BlenderRockClustersGroup");
    if (rockGrp) {
      for (let i = 0; i < rockGrp.children.length; i++) {
        const c = rockGrp.children[i];
        const d = Math.hypot(c.position.x - px, c.position.z - pz);
        c.visible = d <= s.rockCullDist;
      }
    }
    const midGrp = engine.envGroup.getObjectByName("MidgroundNeighborhood");
    if (midGrp) {
      for (let i = 0; i < midGrp.children.length; i++) {
        const c = midGrp.children[i];
        const d = Math.hypot(c.position.x - px, c.position.z - pz);
        c.visible = d <= s.envCullDist;
      }
    }
    // Görünmeyen uzak NPC, güvercin, kedi ve duman animasyonlarını dondurarak CPU/GPU tasarrufu sağla
    if (window.MirasLivingWorld) {
      const LW = window.MirasLivingWorld;
      const isVeryLow = this.resolvedTier === "verylow";
      if (LW._npcs) {
        for (let i = 0; i < LW._npcs.length; i++) {
          const m = LW._npcs[i].mesh;
          if (!m) continue;
          const d = Math.hypot(m.position.x - px, m.position.z - pz);
          m.visible = d <= s.npcCullDist;
        }
      }
      if (LW._pigeons) {
        for (let i = 0; i < LW._pigeons.length; i++) {
          const g = LW._pigeons[i].grp;
          if (!g) continue;
          g.visible = !isVeryLow && Math.hypot(g.position.x - px, g.position.z - pz) <= s.npcCullDist;
        }
      }
      if (LW._cats) {
        for (let i = 0; i < LW._cats.length; i++) {
          const g = LW._cats[i].tail?.parent;
          if (!g) continue;
          g.visible = Math.hypot(g.position.x - px, g.position.z - pz) <= s.npcCullDist;
        }
      }
      if (LW._smokes) {
        for (let i = 0; i < LW._smokes.length; i++) {
          const sm = LW._smokes[i];
          if (!sm.mesh) continue;
          sm.mesh.visible = !isVeryLow && Math.hypot(sm.origin.x - px, sm.origin.z - pz) <= s.envCullDist * 0.65;
        }
      }
    }
  },

  // --------------------------------------------------------------------------
  // Güvenli Bellek Temizliği (Paylaşılan cache dokularına dokunmaz!)
  // --------------------------------------------------------------------------
  safeDisposeGroup(grp) {
    if (!grp) return;
    while (grp.children.length > 0) {
      const ch = grp.children[0];
      grp.remove(ch);
      ch.traverse?.((node) => {
        if (node.isMesh && !node.userData?.shared) {
          if (node.geometry && !node.geometry.userData?.shared) {
            node.geometry.dispose?.();
          }
          // Material yalnızca paylaşılmayan/kopyalanmış ise serbest bırakılır
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => {
            if (m && m.userData?.owned) m.dispose?.();
          });
        }
      });
    }
  },

  getReport(engine) {
    const info = engine?.renderer?.info;
    const avgDt = this._frameSamples.length
      ? this._frameSamples.reduce((a, b) => a + b, 0) / this._frameSamples.length
      : 0.0166;
    const heapMB = performance?.memory?.usedJSHeapSize
      ? Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1))
      : null;
    const net = this.getNetworkProfile();
    return {
      mode: this.activeMode,
      resolvedTier: this.resolvedTier,
      targetFps: this.targetFps,
      fps: Number((1 / Math.max(avgDt, 0.001)).toFixed(1)),
      frameTimeMs: Number((avgDt * 1000).toFixed(2)),
      pixelRatio: engine?.renderer?.getPixelRatio?.() || 1,
      shadowEnabled: !!engine?.renderer?.shadowMap?.enabled,
      shadowSize: engine?.sunLight?.shadow?.mapSize?.x || 0,
      drawCalls: info?.render?.calls || 0,
      triangles: info?.render?.triangles || 0,
      geometries: info?.memory?.geometries || 0,
      textures: info?.memory?.textures || 0,
      jsHeapMB: heapMB,
      network: net,
      downloads: {
        count: this._downloadStats.count,
        totalKB: Math.round(this._downloadStats.totalBytes / 1024),
        avgMs: this._downloadStats.count ? Math.round(this._downloadStats.totalMs / this._downloadStats.count) : 0
      }
    };
  }
};
