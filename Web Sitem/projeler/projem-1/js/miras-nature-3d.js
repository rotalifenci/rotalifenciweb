// ============================================================================
// SİVAS KÜLTÜREL MİRAS — GERÇEKÇİ 3B AĞAÇ VE SAKSILI BİTKİ SİSTEMİ
// Sıfır küre/balon • Gerçek PBR kabuk (bark) dokusu + Bump • Dallı gövde •
// Alpha-cutout (saydam yaprak dokulu) dallar ve gerçek yaprak gölgeleri.
// ============================================================================

window.MirasNature3D = {
  _cache: {},
  _swayTargets: [],

  // Deterministik rastgelelik (her ağaç birbirinden farklı, tekrarlanabilir şekil)
  _rng(seed) {
    let s = (seed >>> 0) || 1234567;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  },

  _makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return { c, ctx: c.getContext("2d") };
  },

  _setSRGB(tex) {
    if ("colorSpace" in tex && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    } else if ("encoding" in tex && THREE.sRGBEncoding) {
      tex.encoding = THREE.sRGBEncoding;
    }
    return tex;
  },

  // --------------------------------------------------------------------------
  // 1) GERÇEKÇİ AĞAÇ KABUĞU PBR DOKULARI (Base Color + Bump Map)
  // --------------------------------------------------------------------------
  getBarkMaterial(variant = "walnut") {
    const key = `bark_${variant}`;
    if (this._cache[key]) return this._cache[key];

    const w = 256;
    const h = 512;
    const col = this._makeCanvas(w, h);
    const bmp = this._makeCanvas(w, h);
    const rng = this._rng(variant === "cinar" ? 9123 : 4711);

    if (variant === "cinar") {
      // Anadolu Çınarı: açık boz-kahve yamalı kabuk
      col.ctx.fillStyle = "#6e6253";
      col.ctx.fillRect(0, 0, w, h);
      bmp.ctx.fillStyle = "#777777";
      bmp.ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 65; i++) {
        const px = rng() * w;
        const py = rng() * h;
        const rw = 16 + rng() * 38;
        const rh = 24 + rng() * 64;
        const tones = ["#8f826f", "#a39884", "#5c5042", "#756a58", "#615747"];
        col.ctx.fillStyle = tones[Math.floor(rng() * tones.length)];
        col.ctx.globalAlpha = 0.72;
        col.ctx.beginPath();
        col.ctx.ellipse(px, py, rw * 0.5, rh * 0.5, (rng() - 0.5) * 0.25, 0, Math.PI * 2);
        col.ctx.fill();

        const bShade = 95 + Math.floor(rng() * 110);
        bmp.ctx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
        bmp.ctx.globalAlpha = 0.55;
        bmp.ctx.fill();
      }
      col.ctx.globalAlpha = 1;
      bmp.ctx.globalAlpha = 1;
    } else {
      // Ceviz / Ihlamur: derin yarıklı koyu kahve kabuk
      col.ctx.fillStyle = "#4d3828";
      col.ctx.fillRect(0, 0, w, h);
      bmp.ctx.fillStyle = "#555555";
      bmp.ctx.fillRect(0, 0, w, h);
    }

    // Dikey doğal kabuk yarıkları ve lifler
    for (let i = 0; i < 160; i++) {
      let x = rng() * w;
      const thick = 1.5 + rng() * 4.5;
      const dark = rng() < 0.6;
      col.ctx.strokeStyle = dark
        ? (variant === "cinar" ? "rgba(44,36,28,0.42)" : "rgba(28,19,12,0.58)")
        : (variant === "cinar" ? "rgba(176,166,148,0.28)" : "rgba(116,89,64,0.34)");
      col.ctx.lineWidth = thick;
      col.ctx.beginPath();
      col.ctx.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) {
        x += (rng() - 0.5) * 7;
        col.ctx.lineTo(x, y);
      }
      col.ctx.stroke();

      bmp.ctx.strokeStyle = dark ? "rgba(20,20,20,0.65)" : "rgba(235,235,235,0.45)";
      bmp.ctx.lineWidth = thick;
      bmp.ctx.beginPath();
      bmp.ctx.moveTo(x, 0);
      bmp.ctx.lineTo(x + (rng() - 0.5) * 6, h);
      bmp.ctx.stroke();
    }

    // Alt kısımda çok hafif yosun/toprak tonu
    const moss = col.ctx.createLinearGradient(0, h * 0.78, 0, h);
    moss.addColorStop(0, "rgba(74,82,52,0)");
    moss.addColorStop(1, "rgba(62,72,40,0.42)");
    col.ctx.fillStyle = moss;
    col.ctx.fillRect(0, h * 0.78, w, h * 0.22);

    const map = this._setSRGB(new THREE.CanvasTexture(col.c));
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, 2);
    map.anisotropy = 4;

    const bumpMap = new THREE.CanvasTexture(bmp.c);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(1, 2);

    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.14,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.18
    });
    this._cache[key] = mat;
    return mat;
  },

  // --------------------------------------------------------------------------
  // 2) ALPHA-CUTOUT YAPRAK DALI DOKULARI (Saydam Arka Plan, Damarlı Yapraklar)
  // --------------------------------------------------------------------------
  _drawLeaf(ctx, x, y, len, wid, angle, fill, vein) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.22, -wid * 0.65, len * 0.68, -wid * 0.58, len, 0);
    ctx.bezierCurveTo(len * 0.68, wid * 0.58, len * 0.22, wid * 0.65, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Orta damar ve yan damarlar
    ctx.strokeStyle = vein;
    ctx.lineWidth = Math.max(1, wid * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len * 0.88, 0);
    ctx.stroke();

    ctx.lineWidth = Math.max(0.7, wid * 0.05);
    for (let t = 0.25; t <= 0.72; t += 0.22) {
      ctx.beginPath();
      ctx.moveTo(len * t, 0);
      ctx.lineTo(len * (t + 0.14), -wid * 0.34);
      ctx.moveTo(len * t, 0);
      ctx.lineTo(len * (t + 0.14), wid * 0.34);
      ctx.stroke();
    }
    ctx.restore();
  },

  _drawPlaneLeaf(ctx, x, y, size, angle, fill, vein) {
    // 5 loplu Anadolu Çınarı yaprağı
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.beginPath();
    const lobes = 5;
    for (let i = 0; i <= lobes * 2; i++) {
      const a = -Math.PI * 0.72 + (i / (lobes * 2)) * Math.PI * 1.44;
      const r = i % 2 === 1 ? size : size * 0.44;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = vein;
    ctx.lineWidth = Math.max(1, size * 0.05);
    for (let i = 0; i < lobes; i++) {
      const a = -Math.PI * 0.58 + (i / (lobes - 1)) * Math.PI * 1.16;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * size * 0.78, Math.sin(a) * size * 0.78);
      ctx.stroke();
    }
    ctx.restore();
  },

  getFoliageMaterial(palette = "cinar") {
    const key = `foliage_${palette}`;
    if (this._cache[key]) return this._cache[key];

    const size = 512;
    const { c, ctx } = this._makeCanvas(size, size);
    ctx.clearRect(0, 0, size, size);
    const rng = this._rng(palette === "cinar" ? 1337 : palette === "servi" ? 7331 : 2027);

    const palettes = {
      cinar: ["#3f6b32", "#4c7c3b", "#5c8c44", "#365c2b", "#6a964c", "#477336"],
      ihlamur: ["#2f5c2d", "#3c6e35", "#4a7f3f", "#274e25", "#5a8e49", "#376532"],
      servi: ["#234427", "#2b522e", "#355f36", "#1f3a22", "#3e693c", "#2d4f2c"]
    };
    const colors = palettes[palette] || palettes.ihlamur;

    // İnce odunsu dal iskeleti (merkezden çevreye)
    ctx.strokeStyle = "#4b3827";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.94);
    ctx.quadraticCurveTo(size * 0.48, size * 0.56, size * 0.52, size * 0.16);
    ctx.stroke();

    const twigs = [
      [0.5, 0.76, 0.24, 0.56],
      [0.5, 0.72, 0.77, 0.52],
      [0.51, 0.56, 0.20, 0.34],
      [0.51, 0.52, 0.80, 0.30],
      [0.51, 0.36, 0.32, 0.18],
      [0.52, 0.34, 0.71, 0.16]
    ];
    ctx.lineWidth = 4;
    twigs.forEach(([x0, y0, x1, y1]) => {
      ctx.beginPath();
      ctx.moveTo(x0 * size, y0 * size);
      ctx.lineTo(x1 * size, y1 * size);
      ctx.stroke();
    });

    // Yoğun ama hava boşluklu doğal yaprak demetleri
    const leafCount = palette === "servi" ? 68 : 44;
    for (let i = 0; i < leafCount; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = Math.pow(rng(), 0.62) * (palette === "servi" ? 0.32 : 0.41);
      const lx = size * 0.5 + Math.cos(ang) * rad * size * (palette === "servi" ? 0.72 : 1.0);
      const ly = size * 0.48 + Math.sin(ang) * rad * size * (palette === "servi" ? 1.1 : 0.95);
      const fill = colors[Math.floor(rng() * colors.length)];
      const vein = "rgba(182,214,132,0.34)";
      const dir = Math.atan2(ly - size * 0.88, lx - size * 0.5) + (rng() - 0.5) * 0.9;

      if (palette === "cinar") {
        this._drawPlaneLeaf(ctx, lx, ly, 36 + rng() * 28, dir, fill, vein);
      } else if (palette === "servi") {
        this._drawLeaf(ctx, lx, ly, 42 + rng() * 28, 13 + rng() * 9, dir, fill, vein);
      } else {
        this._drawLeaf(ctx, lx, ly, 52 + rng() * 34, 28 + rng() * 16, dir, fill, vein);
      }
    }

    const map = this._setSRGB(new THREE.CanvasTexture(c));
    map.anisotropy = 4;

    const mat = new THREE.MeshStandardMaterial({
      map,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.0,
      envMapIntensity: 0.22
    });
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map,
      alphaTest: 0.42
    });

    const entry = { mat, depthMat };
    this._cache[key] = entry;
    return entry;
  },

  // --------------------------------------------------------------------------
  // 3) SAKSILI BİTKİ & ÇİÇEK ALPHA DOKUSU (Kırmızı/Pembe/Mor Sardunya)
  // --------------------------------------------------------------------------
  getFlowerMaterial(colorHex = "#c82333") {
    const key = `flower_${colorHex}`;
    if (this._cache[key]) return this._cache[key];

    const size = 256;
    const { c, ctx } = this._makeCanvas(size, size);
    ctx.clearRect(0, 0, size, size);
    const rng = this._rng(colorHex.charCodeAt(1) * 97 + colorHex.charCodeAt(3) * 31);

    // Alt yaprak sapları ve yeşil yapraklar
    ctx.strokeStyle = "#355d2b";
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const sx = size * (0.28 + rng() * 0.44);
      const ex = size * (0.18 + rng() * 0.64);
      const ey = size * (0.22 + rng() * 0.34);
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.96);
      ctx.quadraticCurveTo(sx, size * 0.65, ex, ey);
      ctx.stroke();
    }

    const greens = ["#2f662d", "#3f7a38", "#4f8d42", "#265224"];
    for (let i = 0; i < 18; i++) {
      const lx = size * (0.18 + rng() * 0.64);
      const ly = size * (0.38 + rng() * 0.52);
      const ang = -Math.PI / 2 + (rng() - 0.5) * 1.9;
      this._drawLeaf(ctx, lx, ly, 36 + rng() * 24, 24 + rng() * 12, ang, greens[i % greens.length], "rgba(170,210,120,0.32)");
    }

    // Küçük çok yapraklı çiçek kümeleri
    for (let f = 0; f < 9; f++) {
      const fx = size * (0.22 + rng() * 0.56);
      const fy = size * (0.16 + rng() * 0.34);
      const petals = 5;
      const pr = 9 + rng() * 7;
      for (let p = 0; p < petals; p++) {
        const a = (p / petals) * Math.PI * 2 + rng() * 0.3;
        ctx.fillStyle = colorHex;
        ctx.beginPath();
        ctx.ellipse(fx + Math.cos(a) * pr * 0.72, fy + Math.sin(a) * pr * 0.72, pr * 0.62, pr * 0.44, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const map = this._setSRGB(new THREE.CanvasTexture(c));
    const mat = new THREE.MeshStandardMaterial({
      map,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.22
    });
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map,
      alphaTest: 0.42
    });
    const entry = { mat, depthMat };
    this._cache[key] = entry;
    return entry;
  },

  // Hafif bükümlü yaprak kartı geometrisi (düz düzlemden çok daha hacimli!)
  _getCurvedCardGeo(w, h) {
    const key = `card_${w.toFixed(2)}_${h.toFixed(2)}`;
    if (this._cache[key]) return this._cache[key];
    const geo = new THREE.PlaneGeometry(w, h, 2, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const bend = -0.14 * (px * px) / (w * w + 0.01) - 0.1 * (py * py) / (h * h + 0.01);
      pos.setZ(i, bend);
    }
    geo.computeVertexNormals();
    this._cache[key] = geo;
    return geo;
  },

  // İki nokta arasında konik dal/gövde parçası
  _createBranchSeg(p0, p1, rBottom, rTop, mat, segs = 7) {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(rTop, rBottom, len, segs, 1);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(p0).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  },

  // Dal ucuna çapraz açılı gerçek yaprak demeti (küre yok!)
  _createLeafCluster(center, size, folEntry, rng, count = 4) {
    const grp = new THREE.Group();
    grp.position.copy(center);
    const geo = this._getCurvedCardGeo(size, size);
    for (let i = 0; i < count; i++) {
      const card = new THREE.Mesh(geo, folEntry.mat);
      card.customDepthMaterial = folEntry.depthMat;
      card.rotation.y = (i / count) * Math.PI + (rng() - 0.5) * 0.45;
      card.rotation.x = (rng() - 0.5) * 0.65;
      card.rotation.z = (rng() - 0.5) * 0.35;
      card.position.set((rng() - 0.5) * size * 0.22, (rng() - 0.5) * size * 0.18, (rng() - 0.5) * size * 0.22);
      card.castShadow = true;
      card.receiveShadow = true;
      grp.add(card);
    }
    return grp;
  },

  // --------------------------------------------------------------------------
  // 4) ANA AĞAÇ ÜRETİCİ (3 Tür: Anadolu Çınarı, Ihlamur, İnce Servi/Kavak)
  // --------------------------------------------------------------------------
  createTree({ seed = 1, variant = "cinar", scale = 1.0 } = {}) {
    const rng = this._rng(seed);
    const root = new THREE.Group();
    const barkMat = this.getBarkMaterial(variant === "cinar" ? "cinar" : "walnut");
    const folEntry = this.getFoliageMaterial(variant);

    if (variant === "servi") {
      // İnce uzun avlu ağacı (koni/küre değil — gerçek gövde + yükselen katmanlı yaprak dalları!)
      const h = (7.2 + rng() * 1.4) * scale;
      const base = new THREE.Vector3(0, 0, 0);
      const mid = new THREE.Vector3((rng() - 0.5) * 0.18, h * 0.48, (rng() - 0.5) * 0.18);
      const top = new THREE.Vector3((rng() - 0.5) * 0.26, h * 0.94, (rng() - 0.5) * 0.26);
      root.add(this._createBranchSeg(base, mid, 0.24 * scale, 0.14 * scale, barkMat, 8));
      root.add(this._createBranchSeg(mid, top, 0.14 * scale, 0.045 * scale, barkMat, 7));

      const tiers = 9;
      for (let t = 0; t < tiers; t++) {
        const f = t / (tiers - 1);
        const y = h * (0.24 + f * 0.68);
        const radius = Math.sin(f * Math.PI * 0.92 + 0.15) * (0.95 * scale) + 0.22 * scale;
        const bCount = t === tiers - 1 ? 2 : 3;
        for (let b = 0; b < bCount; b++) {
          const ang = (b / bCount) * Math.PI * 2 + t * 1.15 + rng() * 0.4;
          const p0 = new THREE.Vector3(0, y, 0);
          const p1 = new THREE.Vector3(Math.cos(ang) * radius * 0.65, y + 0.65 * scale, Math.sin(ang) * radius * 0.65);
          root.add(this._createBranchSeg(p0, p1, 0.06 * scale, 0.025 * scale, barkMat, 5));
          const cluster = this._createLeafCluster(p1, (1.45 - f * 0.45) * scale, folEntry, rng, 3);
          root.add(cluster);
        }
      }
    } else {
      // Geniş taçlı Anadolu Çınarı / Ihlamur
      const trunkH = (variant === "cinar" ? 2.65 : 2.35) * scale * (0.92 + rng() * 0.18);
      const baseR = (variant === "cinar" ? 0.34 : 0.27) * scale;

      // Kök genişlemesi (zemine sağlam oturur)
      for (let r = 0; r < 4; r++) {
        const ang = (r / 4) * Math.PI * 2 + rng() * 0.4;
        const rp0 = new THREE.Vector3(Math.cos(ang) * baseR * 1.45, -0.05, Math.sin(ang) * baseR * 1.45);
        const rp1 = new THREE.Vector3(0, 0.65 * scale, 0);
        root.add(this._createBranchSeg(rp0, rp1, baseR * 0.42, baseR * 0.28, barkMat, 6));
      }

      // Hafif kavisli 2 parçalı ana gövde
      const p0 = new THREE.Vector3(0, 0, 0);
      const p1 = new THREE.Vector3((rng() - 0.5) * 0.34 * scale, trunkH * 0.54, (rng() - 0.5) * 0.34 * scale);
      const p2 = new THREE.Vector3(p1.x + (rng() - 0.5) * 0.36 * scale, trunkH, p1.z + (rng() - 0.5) * 0.36 * scale);
      root.add(this._createBranchSeg(p0, p1, baseR, baseR * 0.78, barkMat, 9));
      root.add(this._createBranchSeg(p1, p2, baseR * 0.78, baseR * 0.58, barkMat, 8));

      // Ana dallar (4–5 adet) → İkincil dallar → Alpha yaprak kümeleri
      const mainBranches = variant === "cinar" ? 5 : 4;
      const canopyGrp = new THREE.Group();
      for (let i = 0; i < mainBranches; i++) {
        const ang = (i / mainBranches) * Math.PI * 2 + (rng() - 0.5) * 0.45;
        const spread = (variant === "cinar" ? 1.95 : 1.55) * scale * (0.85 + rng() * 0.32);
        const rise = (1.65 + rng() * 0.85) * scale;
        const bp0 = p2.clone().add(new THREE.Vector3(0, -0.25 * scale, 0));
        const bp1 = new THREE.Vector3(bp0.x + Math.cos(ang) * spread, bp0.y + rise, bp0.z + Math.sin(ang) * spread);
        root.add(this._createBranchSeg(bp0, bp1, baseR * 0.42, baseR * 0.2, barkMat, 6));

        // 2–3 ikincil dal + yaprak demetleri
        const subCount = 2 + (rng() > 0.4 ? 1 : 0);
        for (let s = 0; s < subCount; s++) {
          const sa = ang + (s - (subCount - 1) / 2) * 0.72 + (rng() - 0.5) * 0.35;
          const sl = (1.05 + rng() * 0.55) * scale;
          const sr = (0.65 + rng() * 0.75) * scale;
          const sp1 = new THREE.Vector3(bp1.x + Math.cos(sa) * sl, bp1.y + sr, bp1.z + Math.sin(sa) * sl);
          root.add(this._createBranchSeg(bp1, sp1, baseR * 0.19, baseR * 0.08, barkMat, 5));
          canopyGrp.add(this._createLeafCluster(sp1, (variant === "cinar" ? 2.15 : 1.95) * scale, folEntry, rng, 4));
        }

        // Ana dal dirseğinde dolgu yaprağı
        canopyGrp.add(this._createLeafCluster(bp1.clone().add(new THREE.Vector3(0, 0.25 * scale, 0)), 1.7 * scale, folEntry, rng, 3));
      }

      // Tepe merkez lider dalı + üst taç yaprakları
      const apex = p2.clone().add(new THREE.Vector3((rng() - 0.5) * 0.5 * scale, 2.35 * scale, (rng() - 0.5) * 0.5 * scale));
      root.add(this._createBranchSeg(p2, apex, baseR * 0.34, baseR * 0.1, barkMat, 6));
      canopyGrp.add(this._createLeafCluster(apex, 2.25 * scale, folEntry, rng, 5));
      root.add(canopyGrp);

      this._swayTargets.push({ grp: canopyGrp, phase: rng() * Math.PI * 2, amp: 0.014 });
    }

    return root;
  },

  // --------------------------------------------------------------------------
  // 5) GERÇEKÇİ TOPRAK SAKSI & YAPRAKLI/ÇİÇEKLİ SÜS BİTKİSİ
  // --------------------------------------------------------------------------
  createPlanter({ seed = 1, flowerColor = "#c82333", scale = 1.0 } = {}) {
    const rng = this._rng(seed);
    const grp = new THREE.Group();

    // Pişmiş toprak (terracotta) torna saksı (LatheGeometry)
    if (!this._cache.potGeo) {
      const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.30, 0.0),
        new THREE.Vector2(0.33, 0.08),
        new THREE.Vector2(0.41, 0.42),
        new THREE.Vector2(0.45, 0.52),
        new THREE.Vector2(0.48, 0.56),
        new THREE.Vector2(0.47, 0.62),
        new THREE.Vector2(0.39, 0.62),
        new THREE.Vector2(0.36, 0.54)
      ];
      this._cache.potGeo = new THREE.LatheGeometry(pts, 18);
      this._cache.potMat = new THREE.MeshStandardMaterial({
        color: 0xa24d2b,
        roughness: 0.86,
        metalness: 0.02,
        envMapIntensity: 0.22
      });
      this._cache.soilMat = new THREE.MeshStandardMaterial({
        color: 0x3a2a1e,
        roughness: 0.98,
        metalness: 0.0
      });
    }

    const pot = new THREE.Mesh(this._cache.potGeo, this._cache.potMat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    grp.add(pot);

    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.38, 14), this._cache.soilMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.54;
    grp.add(soil);

    // Çapraz bükümlü gerçek yaprak/çiçek kartları (yeşil küre yok!)
    const fl = this.getFlowerMaterial(flowerColor);
    const cardGeo = this._getCurvedCardGeo(0.88, 0.82);
    for (let i = 0; i < 4; i++) {
      const card = new THREE.Mesh(cardGeo, fl.mat);
      card.customDepthMaterial = fl.depthMat;
      card.position.set((rng() - 0.5) * 0.14, 0.88 + (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.14);
      card.rotation.y = (i / 4) * Math.PI + rng() * 0.4;
      card.rotation.x = (rng() - 0.5) * 0.28;
      card.castShadow = true;
      card.receiveShadow = true;
      grp.add(card);
    }

    grp.scale.setScalar(scale);
    return grp;
  },

  resetSway() {
    this._swayTargets = [];
  },

  updateWind(timeSec) {
    for (let i = 0; i < this._swayTargets.length; i++) {
      const t = this._swayTargets[i];
      if (!t.grp) continue;
      t.grp.rotation.z = Math.sin(timeSec * 0.85 + t.phase) * t.amp;
      t.grp.rotation.x = Math.cos(timeSec * 0.62 + t.phase) * (t.amp * 0.65);
    }
  }
};
