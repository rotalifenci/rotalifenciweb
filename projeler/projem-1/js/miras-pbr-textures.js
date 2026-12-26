// ============================================================================
// SİVAS KÜLTÜREL MİRAS — PROSEDÜREL PBR DOKU & GÖKYÜZÜ MOTORU
// Ücretsiz, sıfır dış bağımlılık, Base Color + Bump + Roughness haritaları.
// ============================================================================

window.MirasPBR = {
  _cache: {},

  _makeCanvas(size = 512) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    return { c, ctx: c.getContext("2d") };
  },

  _finishTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    if (isColor && "encoding" in tex && THREE.sRGBEncoding) {
      tex.encoding = THREE.sRGBEncoding;
    }
    return tex;
  },

  // 1) Kesme Taş Meydan & Zemin PBR (Base Color + Bump + Roughness)
  getStonePlaza(rx = 10, ry = 10) {
    const key = `plaza_${rx}_${ry}`;
    if (this._cache[key]) return this._cache[key];

    const size = 512;
    const col = this._makeCanvas(size);
    const bmp = this._makeCanvas(size);

    col.ctx.fillStyle = "#8a7f70"; // Harç derzi
    col.ctx.fillRect(0, 0, size, size);
    bmp.ctx.fillStyle = "#303030";
    bmp.ctx.fillRect(0, 0, size, size);

    const rows = 8;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const colW = size / cols;
      const offset = (r % 2) * (colW / 2);
      for (let i = -1; i <= cols; i++) {
        const x = i * colW + offset + 3;
        const y = r * rowH + 3;
        const w = colW - 6;
        const h = rowH - 6;
        const tone = 178 + Math.floor(Math.sin(r * 12.9 + i * 78.2) * 16);
        const warm = 12 + Math.floor(Math.cos(r * 4.1 + i * 9.3) * 8);
        col.ctx.fillStyle = `rgb(${tone + warm}, ${tone + 2}, ${tone - 14})`;
        col.ctx.fillRect(x, y, w, h);

        // Mikro taş pütürleri
        for (let p = 0; p < 55; p++) {
          const px = x + ((p * 37 + r * 19 + i * 53) % Math.max(1, w));
          const py = y + ((p * 23 + r * 41 + i * 17) % Math.max(1, h));
          col.ctx.fillStyle = p % 2 === 0 ? "rgba(255,250,240,0.08)" : "rgba(60,50,40,0.08)";
          col.ctx.fillRect(px, py, 3, 3);
        }

        const bv = 195 + ((r * 13 + i * 29) % 35);
        bmp.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bmp.ctx.fillRect(x, y, w, h);
      }
    }

    const res = {
      map: this._finishTex(col.c, rx, ry, true),
      bumpMap: this._finishTex(bmp.c, rx, ry, false)
    };
    this._cache[key] = res;
    return res;
  },

  // 2) Tarihî Arnavut Kaldırımı Taş Yol
  getCobblePath(rx = 2, ry = 8) {
    const key = `cobble_${rx}_${ry}`;
    if (this._cache[key]) return this._cache[key];

    const size = 512;
    const col = this._makeCanvas(size);
    const bmp = this._makeCanvas(size);
    col.ctx.fillStyle = "#8a7f6d"; // Doğal açık harç derzi (gözü yormayan Arnavut kaldırımı!)
    col.ctx.fillRect(0, 0, size, size);
    bmp.ctx.fillStyle = "#484848";
    bmp.ctx.fillRect(0, 0, size, size);

    const rows = 12;
    const rowH = size / rows;
    const cols = 8;
    const colW = size / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (colW * 0.45);
      for (let i = -1; i <= cols; i++) {
        const x = i * colW + off + 3;
        const y = r * rowH + 3;
        const w = colW - 6;
        const h = rowH - 6;
        const v = 162 + ((r * 17 + i * 31) % 24);
        col.ctx.fillStyle = `rgb(${v + 8}, ${v + 2}, ${v - 8})`;
        col.ctx.beginPath();
        col.ctx.roundRect(x, y, w, h, 7);
        col.ctx.fill();

        bmp.ctx.fillStyle = `rgb(${180 + ((r + i) * 9) % 50},${180 + ((r + i) * 9) % 50},${180 + ((r + i) * 9) % 50})`;
        bmp.ctx.beginPath();
        bmp.ctx.roundRect(x, y, w, h, 7);
        bmp.ctx.fill();
      }
    }

    const res = {
      map: this._finishTex(col.c, rx, ry, true),
      bumpMap: this._finishTex(bmp.c, rx, ry, false)
    };
    this._cache[key] = res;
    return res;
  },

  // 3) Doğal Anadolu Çayır & Toprak Dokusu (Plastik Düz Yeşil Yok!)
  getNaturalGround(rx = 18, ry = 18) {
    const key = `ground_${rx}_${ry}`;
    if (this._cache[key]) return this._cache[key];

    const size = 512;
    const col = this._makeCanvas(size);
    col.ctx.fillStyle = "#6f7854";
    col.ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 4200; i++) {
      const x = (i * 97 + (i % 13) * 19) % size;
      const y = (i * 53 + (i % 17) * 29) % size;
      const w = 2 + (i % 7);
      const h = 2 + (i % 5);
      const palettes = ["#5f6948", "#7d8259", "#8e8462", "#68724e", "#535d3f"];
      col.ctx.fillStyle = palettes[i % palettes.length];
      col.ctx.globalAlpha = 0.48;
      col.ctx.fillRect(x, y, w, h);
    }
    col.ctx.globalAlpha = 1;
    const res = { map: this._finishTex(col.c, rx, ry, true) };
    this._cache[key] = res;
    return res;
  },

  // 4) Sinematik Gökyüzü Kubbesi + Yumuşak Bulutlar
  createSkyDome() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, "#1e4b85");
    grad.addColorStop(0.32, "#4f86c2");
    grad.addColorStop(0.56, "#9ec3e2");
    grad.addColorStop(0.74, "#e6dfd1");
    grad.addColorStop(1.0, "#d2c4ae");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Hafif güneş halesi
    const sunGrad = ctx.createRadialGradient(740, 190, 6, 740, 190, 120);
    sunGrad.addColorStop(0, "rgba(255,250,232,0.95)");
    sunGrad.addColorStop(0.35, "rgba(255,232,185,0.45)");
    sunGrad.addColorStop(1, "rgba(255,220,160,0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Yumuşak bulut kümeleri
    ctx.fillStyle = "rgba(255, 252, 246, 0.36)";
    for (let i = 0; i < 24; i++) {
      const cx = (i * 137) % 1024;
      const cy = 95 + (i % 5) * 32;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52 + (i % 3) * 26, 13 + (i % 2) * 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    if ("encoding" in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(165, 32, 20),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    return dome;
  },

  // 5) Geleneksel Sivas Taş Bahçe / İhata Duvarı PBR
  getStoneWall(rx = 4, ry = 1) {
    const key = `wall_${rx}_${ry}`;
    if (this._cache[key]) return this._cache[key];
    const size = 512;
    const col = this._makeCanvas(size);
    const bmp = this._makeCanvas(size);
    col.ctx.fillStyle = "#5c5346";
    col.ctx.fillRect(0, 0, size, size);
    bmp.ctx.fillStyle = "#262626";
    bmp.ctx.fillRect(0, 0, size, size);

    const rows = 10;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      let x = -((r * 47) % 60);
      while (x < size) {
        const w = 52 + ((r * 19 + Math.abs(x) * 7) % 44);
        const shade = 148 + ((r * 23 + Math.abs(x) * 11) % 34);
        col.ctx.fillStyle = `rgb(${shade + 14}, ${shade + 4}, ${shade - 12})`;
        col.ctx.fillRect(x + 3, r * rh + 3, w - 6, rh - 6);
        bmp.ctx.fillStyle = `rgb(${185 + (r * 7) % 35},${185 + (r * 7) % 35},${185 + (r * 7) % 35})`;
        bmp.ctx.fillRect(x + 3, r * rh + 3, w - 6, rh - 6);
        x += w;
      }
    }
    const res = { map: this._finishTex(col.c, rx, ry, true), bumpMap: this._finishTex(bmp.c, rx, ry, false) };
    this._cache[key] = res;
    return res;
  },

  // 6) Geleneksel 2 Katlı Sivas Evi Cephesi (Alt Kat Taş, Üst Kat Sıva + Ahşap + Pencere)
  getTraditionalFacade() {
    if (this._cache.facade) return this._cache.facade;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");

    // Üst kat sıcak kireç/toprak sıva
    ctx.fillStyle = "#e6dccb";
    ctx.fillRect(0, 0, 512, 275);
    // Alt kat kesme taş doku
    ctx.fillStyle = "#9c8d77";
    ctx.fillRect(0, 275, 512, 237);
    for (let r = 0; r < 6; r++) {
      const y = 278 + r * 39;
      for (let i = 0; i < 6; i++) {
        const x = i * 86 + (r % 2) * 32 - 16;
        const s = 152 + ((r * 17 + i * 29) % 28);
        ctx.fillStyle = `rgb(${s + 12}, ${s + 3}, ${s - 10})`;
        ctx.fillRect(x + 2, y, 81, 35);
      }
    }

    // Ahşap hatıllar ve kat silmesi
    ctx.fillStyle = "#4d3523";
    ctx.fillRect(0, 266, 512, 16);
    ctx.fillRect(0, 12, 512, 14);
    for (let x = 0; x <= 512; x += 128) {
      ctx.fillRect(x - 5, 12, 10, 260);
    }

    // Üst kat geleneksel ahşap çerçeveli pencereler (sıcak iç ışık yansımasıyla)
    const drawWin = (wx, wy, ww, wh) => {
      ctx.fillStyle = "#3f2a1d";
      ctx.fillRect(wx - 7, wy - 7, ww + 14, wh + 14);
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      wg.addColorStop(0, "#243447");
      wg.addColorStop(0.7, "#3a4959");
      wg.addColorStop(1, "#c28e50");
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, ww, wh);
      // Kayıt çıtaları
      ctx.fillStyle = "#4d3523";
      ctx.fillRect(wx + ww / 2 - 3, wy, 6, wh);
      ctx.fillRect(wx, wy + wh / 2 - 3, ww, 6);
      // Pencere önü ahşap çiçeklik
      ctx.fillStyle = "#5c3b22";
      ctx.fillRect(wx - 10, wy + wh + 6, ww + 20, 12);
    };
    drawWin(54, 72, 74, 118);
    drawWin(218, 72, 74, 118);
    drawWin(382, 72, 74, 118);

    // Alt kat kemerli ahşap kapı & küçük pencere
    ctx.fillStyle = "#3f2a1d";
    ctx.fillRect(198, 326, 116, 186);
    ctx.fillStyle = "#5a3a22";
    ctx.fillRect(210, 338, 44, 174);
    ctx.fillRect(258, 338, 44, 174);
    ctx.fillStyle = "#d4a259";
    ctx.beginPath(); ctx.arc(246, 428, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(266, 428, 4, 0, Math.PI * 2); ctx.fill();
    drawWin(64, 348, 60, 74);
    drawWin(388, 348, 60, 74);

    const tex = this._finishTex(c, 1, 1, true);
    this._cache.facade = { map: tex };
    return this._cache.facade;
  },

  // 7) Asılı Ahşap Sokak Tabelası
  createStreetSignTexture(line1 = "Sivas", line2 = "Tarihî Sokağı") {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#4e331f";
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = "#d9a04a";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 176);
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 40px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(line1, 128, 78);
    ctx.font = "bold 32px Georgia, serif";
    ctx.fillText(line2, 128, 130);
    const tex = new THREE.CanvasTexture(c);
    if ("encoding" in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }
};
