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
    col.ctx.fillStyle = "#5d554a";
    col.ctx.fillRect(0, 0, size, size);
    bmp.ctx.fillStyle = "#202020";
    bmp.ctx.fillRect(0, 0, size, size);

    const rows = 12;
    const cols = 8;
    const rw = size / cols;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (rw * 0.45);
      for (let i = -1; i <= cols; i++) {
        const x = i * rw + off + 3;
        const y = r * rh + 3;
        const w = rw - 6;
        const h = rh - 6;
        const v = 138 + ((r * 17 + i * 31) % 36);
        col.ctx.fillStyle = `rgb(${v + 12}, ${v + 4}, ${v - 8})`;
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
  }
};
