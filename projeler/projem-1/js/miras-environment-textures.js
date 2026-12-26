// ============================================================================
// SİVAS KÜLTÜREL MİRAS — FOTOGERÇEKÇİ GÖKYÜZÜ, ARAZİ (HEIGHTMAP),
// TERRAİN DOKU KARIŞIMI, DAĞ SİLÜETLERİ VE ZENGİN PBR MATERYAL PALETİ
// ============================================================================

window.MirasEnvTex = {
  _cache: {},
  _skyUniforms: null,
  _waterUniforms: [],

  _rng(seed) {
    let s = (seed >>> 0) || 424242;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  },

  _canvas(w, h = w) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return { c, ctx: c.getContext("2d") };
  },

  _tex(canvas, rx = 1, ry = 1, isColor = true) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 4;
    if (isColor) {
      if ("colorSpace" in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      else if ("encoding" in t && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    }
    return t;
  },

  // --------------------------------------------------------------------------
  // 1) FİZİKSEL TABANLI İLKBAHAR GÖKYÜZÜ + HAREKETLİ FBM BULUTLAR (ShaderMaterial)
  // --------------------------------------------------------------------------
  createRealisticSkyDome(sunDirVec) {
    const dir = (sunDirVec ? sunDirVec.clone() : new THREE.Vector3(0.55, 0.48, 0.68)).normalize();
    const uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: dir },
      uZenithColor: { value: new THREE.Color(0x2867b2) },
      uHorizonColor: { value: new THREE.Color(0xc8dff0) },
      uGroundHaze: { value: new THREE.Color(0xd5ccb9) },
      uSunColor: { value: new THREE.Color(0xfff4d6) }
    };
    this._skyUniforms = uniforms;

    const skyMat = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundHaze;
        uniform vec3 uSunColor;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 5; i++) {
            v += a * vnoise(p);
            p = m * p * 2.03 + vec2(13.1, 7.7);
            a *= 0.48;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, -0.2, 1.0);

          // Rayleigh gökyüzü geçişi (kutupsal kesinti/mavi kama hatasız!)
          float skyT = pow(max(h, 0.0001), 0.56);
          vec3 sky = mix(uHorizonColor, uZenithColor, skyT);
          if (h < 0.0) {
            sky = mix(uHorizonColor, uGroundHaze, clamp(-h * 5.0, 0.0, 1.0));
          }

          // Güneş diski ve yumuşak Mie atmosferik parıltısı
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0001);
          float mie = pow(sunDot, 7.0) * 0.22 + pow(sunDot, 42.0) * 0.26;
          float disc = smoothstep(0.9986, 0.9994, sunDot);
          sky += uSunColor * (mie + disc * 1.35) * smoothstep(-0.04, 0.08, h);

          // Çok katmanlı, yavaş hareket eden gerçekçi ilkbahar bulutları
          if (d.y > 0.025) {
            float safeY = max(d.y, 0.04);
            vec2 uv = d.xz / (safeY + 0.30);
            vec2 wind1 = vec2(uTime * 0.0085, uTime * 0.0032);
            vec2 wind2 = vec2(uTime * 0.0042, -uTime * 0.0018);
            float c1 = fbm(uv * 1.30 + wind1);
            float c2 = fbm(uv * 2.75 + wind2 + vec2(4.2, 9.1));
            float cloudShape = smoothstep(0.51, 0.80, c1 * 0.72 + c2 * 0.28);
            float horizonFade = smoothstep(0.03, 0.20, d.y);
            float zenithFade = 1.0 - smoothstep(0.86, 0.99, d.y) * 0.55;
            float density = cloudShape * horizonFade * zenithFade * 0.76;
            float cLight = fbm(uv * 1.30 + wind1 + uSunDir.xz * 0.05);
            float shade = clamp(0.68 + (c1 - cLight) * 1.8 + sunDot * 0.14, 0.62, 1.05);
            vec3 cloudCol = mix(vec3(0.76, 0.81, 0.88), vec3(0.99, 0.97, 0.94), shade);
            sky = mix(sky, cloudCol, density);
          }

          // Ufuk çizgisinde doğal ince pus geçişi
          float haze = exp(-max(h, 0.0) * 14.0);
          sky = mix(sky, uHorizonColor * 1.02, haze * 0.28);

          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });

    const dome = new THREE.Mesh(new THREE.SphereGeometry(285, 36, 24), skyMat);
    dome.name = "RealisticSkyDome";
    return dome;
  },

  updateAnimated(timeSec) {
    if (this._skyUniforms) this._skyUniforms.uTime.value = timeSec;
    for (let i = 0; i < this._waterUniforms.length; i++) {
      this._waterUniforms[i].uTime.value = timeSec;
    }
  },

  resetWaterUniforms() {
    this._waterUniforms = [];
  },

  // --------------------------------------------------------------------------
  // 2) BÖLGEYE ÖZEL GERÇEK YÜKSEKLİK HARİTASI (getHeight)
  // Merkez yürüyüş alanı düz/kontrollü eğimde; çevre yamaç, vadi & 360° tepeler!
  // --------------------------------------------------------------------------
  _noise2(x, z) {
    return (
      Math.sin(x * 0.047 + z * 0.031) * 0.45 +
      Math.cos(x * 0.093 - z * 0.071) * 0.30 +
      Math.sin(x * 0.18 + z * 0.21) * 0.15 +
      Math.cos(x * 0.37 - z * 0.29) * 0.10
    );
  },

  getHeight(x, z, zoneId = "merkez") {
    const r = Math.hypot(x, z);
    const n = this._noise2(x, z);
    const nBig = this._noise2(x * 0.42 + 12, z * 0.42 - 9);

    // Düz güvenli gezi çekirdeği yumuşak geçiş katsayısı
    const core = Math.max(0, Math.min(1, (r - 24) / 28));
    const smoothCore = core * core * (3 - 2 * core);

    if (zoneId === "divrigi") {
      // Divriği: kuzey/doğu tarafında kayalık Mengücek yamaçları & kale tepesi, batıda hafif vadi!
      const walkBand = Math.max(0, Math.min(1, (Math.max(Math.abs(x) - 18, Math.abs(z + 2) - 26)) / 18));
      const eastRidge = Math.max(0, (x - 16) * 0.36) * Math.max(0.25, 1.0 - Math.abs(z + 18) / 72);
      const castleHill = Math.max(0, 1.0 - Math.hypot(x - 52, z + 52) / 48);
      const perimeter = Math.max(0, (r - 52) / 68);
      const hills = perimeter * perimeter * (26 + 18 * Math.abs(nBig) + 8 * n);
      return walkBand * (eastRidge + castleHill * castleHill * 22 + Math.max(0, n * 3.8 + 1.2)) + hills;
    }

    if (zoneId === "kopruler") {
      // Tarihî Köprüler: Kızılırmak benzeri nehir yatağı (z ekseninde -4..+4 değil, x ekseni boyunca kıvrımlı yatak!)
      const riverCenter = Math.sin(x * 0.055) * 4.5 - 6;
      const distRiver = Math.abs(z - riverCenter);
      let bed = 0;
      if (distRiver < 16) {
        const t = distRiver / 16;
        bed = -2.2 * Math.cos(t * Math.PI * 0.5) * Math.cos(t * Math.PI * 0.5);
      }
      // Köprü yürüme koridoru (-5..+5 x, tüm z) ve kıyı yolları korunur
      const bridgeKeep = Math.abs(x) < 6.5 ? 1.0 : Math.min(1, Math.abs(x - 0) / 14);
      const h = bed * (Math.abs(x) < 5.5 ? 0.0 : 1.0);
      const bankHill = Math.max(0, (r - 36) / 72);
      return h + bankHill * bankHill * (18 + 12 * Math.abs(nBig)) + (distRiver > 15 ? smoothCore * (n * 2.2 + 0.8) : 0) * bridgeKeep;
    }

    if (zoneId === "kaleler") {
      // Kaleler: Merkez yüksek kayalık kale platosu + 360° derin vadi ve uzak dağ silüeti
      const plateau = Math.max(0, Math.min(1, (r - 22) / 36));
      const drop = -plateau * plateau * 7.5;
      const outer = Math.max(0, (r - 66) / 62);
      const ridge = outer * outer * (34 + 16 * Math.abs(nBig) + 7 * n);
      return drop + ridge + plateau * (n * 2.4);
    }

    if (zoneId === "kangal") {
      // Han ve Kervansaray: Geniş İpek Yolu bozkır koridoru + yumuşak uzak yayla tepeleri
      const roadKeep = Math.max(0, Math.min(1, (Math.abs(x) - 14) / 22));
      const rim = Math.max(0, (r - 48) / 75);
      return roadKeep * smoothCore * (n * 2.2 + 1.0) + rim * rim * (22 + 14 * Math.abs(nBig));
    }

    // Sivas Merkez, Konaklar & İlçeler: Şehir içi düz meydan/mahalle + çevre tepeler + dağ çemberi
    const perimeter = Math.max(0, (r - 48) / 74);
    const townSlope = Math.max(0, Math.min(1, (r - 28) / 30));
    return townSlope * (1.2 + Math.max(0, n * 2.4)) + perimeter * perimeter * (20 + 16 * Math.abs(nBig) + 6 * n);
  },

  // --------------------------------------------------------------------------
  // 3) ÇOK DOKULU (ÇAYIR/BOZKIR/KAYA/TOPRAK/ÇAKIL) TERRAİN MESH (Zero Flat Green!)
  // --------------------------------------------------------------------------
  createBlendedTerrain(zoneId = "merkez") {
    const size = 270;
    const segs = 96;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cGrass = new THREE.Color(zoneId === "kangal" ? 0x8d8958 : 0x6c7c4a);
    const cDrySteppe = new THREE.Color(0xb2a072);
    const cDirt = new THREE.Color(0x9b8668);
    const cRock = new THREE.Color(zoneId === "divrigi" ? 0x8c7c68 : 0x7a7368);
    const cCliffDark = new THREE.Color(0x63574a);
    const cGravel = new THREE.Color(0xa69c88);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = this.getHeight(vx, vz, zoneId);
      pos.setY(i, vy);
    }
    geo.computeVertexNormals();
    const norm = geo.attributes.normal;

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = pos.getY(i);
      const ny = Math.max(0, norm.getY(i));
      const slope = 1.0 - ny;
      const n = this._noise2(vx * 0.65, vz * 0.65) * 0.5 + 0.5;
      const nFine = this._noise2(vx * 1.9 + 5, vz * 1.9 - 3) * 0.5 + 0.5;

      // Taban: ilkbahar yeşili ile kuru Anadolu bozkır otunun doğal geçişi
      tmp.copy(cGrass).lerp(cDrySteppe, Math.min(1, Math.max(0, n * 0.9 + (zoneId === "kangal" ? 0.25 : -0.1) + vy * 0.015)));
      // Yol/meydan çevresinde doğal toprak-çakıl karışımı
      if (Math.hypot(vx, vz) < 34) {
        tmp.lerp(cDirt, 0.28 + nFine * 0.16);
      }
      // Nehir yatağı çakıl-kum geçişi (kopruler)
      if (zoneId === "kopruler" && vy < 0.25) {
        tmp.lerp(cGravel, Math.min(1, (0.25 - vy) * 0.8 + 0.35));
      }
      // Dik eğimler ve yüksek yamaçlar -> gerçekçi kalker/kaya dokusu
      if (slope > 0.14 || vy > 7.5) {
        const rockW = Math.min(1, Math.max((slope - 0.12) * 3.8, (vy - 7.5) / 14));
        tmp.lerp(cRock, rockW);
      }
      if (vy > 18) {
        tmp.lerp(cCliffDark, Math.min(0.65, (vy - 18) / 22));
      }
      // İnce ton mikro-çeşitliliği (tekrar hissini tamamen yok eder, doğal koyu toprak/bozkır dengesi)
      const jitter = (0.80 + nFine * 0.16);
      colors[i * 3] = Math.min(1, tmp.r * jitter);
      colors[i * 3 + 1] = Math.min(1, tmp.g * jitter);
      colors[i * 3 + 2] = Math.min(1, tmp.b * jitter);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const detail = this.getGroundDetailTex();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: detail.map,
      bumpMap: detail.bumpMap,
      bumpScale: 0.16,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.18
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = `BlendedTerrain_${zoneId}`;
    return mesh;
  },

  getGroundDetailTex() {
    if (this._cache.groundDetail) return this._cache.groundDetail;
    const size = 512;
    const col = this._canvas(size);
    const bmp = this._canvas(size);
    const rng = this._rng(8087);
    col.ctx.fillStyle = "#e8e4da";
    col.ctx.fillRect(0, 0, size, size);
    bmp.ctx.fillStyle = "#808080";
    bmp.ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 6500; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 1 + rng() * 3.8;
      const v = 205 + Math.floor((rng() - 0.5) * 65);
      col.ctx.fillStyle = `rgba(${v},${v - 2},${v - 8},0.28)`;
      col.ctx.fillRect(x, y, r, r);
      const b = 70 + Math.floor(rng() * 145);
      bmp.ctx.fillStyle = `rgba(${b},${b},${b},0.35)`;
      bmp.ctx.fillRect(x, y, r, r);
    }
    const res = {
      map: this._tex(col.c, 28, 28, true),
      bumpMap: this._tex(bmp.c, 28, 28, false)
    };
    this._cache.groundDetail = res;
    return res;
  },

  // --------------------------------------------------------------------------
  // 4) 360° UZAK DAĞ & BOZKIR SIRADAĞ ÇEMBERİ (Düz Ufku Tamamen Kaldırır!)
  // --------------------------------------------------------------------------
  createMountainRing(zoneId = "merkez") {
    const grp = new THREE.Group();
    grp.name = "DistantMountainRing";

    const buildBand = (radiusInner, radiusOuter, baseHeight, peakHeight, seed, tintHex, segsA = 84) => {
      const rng = this._rng(seed);
      const rings = 5;
      const verts = [];
      const uvs = [];
      const cols = [];
      const indices = [];
      const baseC = new THREE.Color(tintHex);
      const peakC = new THREE.Color(zoneId === "divrigi" ? 0x9b8670 : 0x8e9396);
      const valleyC = new THREE.Color(zoneId === "divrigi" ? 0x7e6d56 : 0x7c7d62);
      const tmp = new THREE.Color();

      for (let ri = 0; ri < rings; ri++) {
        const rt = ri / (rings - 1);
        const rad = radiusInner + (radiusOuter - radiusInner) * rt;
        // Sırt ortada yükselir, içte/dışta iner
        const ridgeProfile = Math.sin(rt * Math.PI);
        for (let ai = 0; ai <= segsA; ai++) {
          const ang = (ai / segsA) * Math.PI * 2;
          const ridgeWave =
            0.55 +
            0.28 * Math.sin(ang * 5.0 + seed * 0.13) +
            0.22 * Math.cos(ang * 9.0 - seed * 0.27) +
            0.16 * Math.sin(ang * 15.0 + rt * 2.1) +
            0.10 * Math.cos(ang * 23.0 + ri * 1.4);
          const jitterR = rad + (rng() - 0.5) * 8;
          const x = Math.cos(ang) * jitterR;
          const z = Math.sin(ang) * jitterR;
          let y = -1.5;
          if (ri > 0 && ri < rings - 1) {
            y = baseHeight + peakHeight * ridgeProfile * Math.max(0.22, ridgeWave);
          } else if (ri === rings - 1) {
            y = baseHeight * 0.45;
          }
          verts.push(x, y, z);
          uvs.push(ai / segsA * 6, rt * 2);

          tmp.copy(valleyC).lerp(baseC, ridgeProfile).lerp(peakC, Math.max(0, (y - baseHeight - peakHeight * 0.35) / peakHeight));
          cols.push(tmp.r, tmp.g, tmp.b);
        }
      }
      const stride = segsA + 1;
      for (let ri = 0; ri < rings - 1; ri++) {
        for (let ai = 0; ai < segsA; ai++) {
          const a = ri * stride + ai;
          const b = a + 1;
          const c = a + stride;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.14
      });
      return new THREE.Mesh(geo, mat);
    };

    // Orta katman tepeler (105–170 m) + Uzak sıradağlar (165–250 m)
    grp.add(buildBand(102, 165, 2, zoneId === "divrigi" ? 32 : 24, 101, zoneId === "divrigi" ? 0x997c60 : 0x8f8872, 76));
    grp.add(buildBand(158, 250, 8, zoneId === "divrigi" ? 56 : 44, 207, zoneId === "divrigi" ? 0x877b72 : 0x848f9a, 84));
    return grp;
  },

  // --------------------------------------------------------------------------
  // 5) HAREKETLİ, YANSIMALI GERÇEKÇİ NEHİR SUYU (Tarihî Köprüler Bölgesi)
  // --------------------------------------------------------------------------
  createRiverSurface(width = 240, depth = 30) {
    const uniforms = {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(0x3f888f) },
      uDeep: { value: new THREE.Color(0x1f5268) },
      uSky: { value: new THREE.Color(0xbad8f2) }
    };
    this._waterUniforms.push(uniforms);

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: true,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(p.x * 0.45 + uTime * 1.6) * 0.055 + cos(p.z * 0.65 - uTime * 1.2) * 0.04;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uShallow;
        uniform vec3 uDeep;
        uniform vec3 uSky;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          float wave1 = sin(vWorldPos.x * 1.4 - uTime * 2.2 + vWorldPos.z * 0.7);
          float wave2 = cos(vWorldPos.x * 0.8 + uTime * 1.5 - vWorldPos.z * 1.9);
          float ripple = (wave1 + wave2) * 0.25 + 0.5;
          float edge = abs(vUv.y - 0.5) * 2.0;
          vec3 col = mix(uDeep, uShallow, smoothstep(0.25, 0.92, edge));
          // Hafif gökyüzü yansıması & güneş parıltısı
          float spec = pow(max(0.0, ripple), 5.0) * 0.34;
          col = mix(col, uSky, 0.22 + edge * 0.14) + vec3(0.95, 0.97, 1.0) * spec;
          float foam = smoothstep(0.84, 0.96, edge + ripple * 0.1);
          col = mix(col, vec3(0.88, 0.94, 0.96), foam * 0.45);
          gl_FragColor = vec4(col, 0.86);
        }
      `
    });
    const geo = new THREE.PlaneGeometry(width, depth, 64, 16);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, -0.58, -6);
    mesh.name = "AnimatedRiverWater";
    return mesh;
  },

  // --------------------------------------------------------------------------
  // 6) ZENGİN ANADOLU PBR MATERYAL PALETİ (18+ Ev Varyasyonu için Çeşitli Dokular)
  // --------------------------------------------------------------------------
  getRoofTileMat(variant = 0) {
    const key = `rooftile_${variant}`;
    if (this._cache[key]) return this._cache[key];
    const palettes = [
      ["#8f4225", "#a3502e", "#76331b"], // Klasik kırmızı kiremit
      ["#7c4c34", "#915b3e", "#613a26"], // Eskitilmiş kahverengi alaturka
      ["#6d5648", "#7d6454", "#554238"]  // Koyu Anadolu harman kiremit
    ];
    const pal = palettes[variant % palettes.length];
    const col = this._canvas(256);
    const bmp = this._canvas(256);
    col.ctx.fillStyle = pal[2];
    col.ctx.fillRect(0, 0, 256, 256);
    bmp.ctx.fillStyle = "#303030";
    bmp.ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 24) {
      const off = ((y / 24) % 2) * 16;
      for (let x = -16; x < 272; x += 32) {
        const c = pal[(x + y) % pal.length === 0 ? 0 : ((x * 3 + y) % 2 === 0 ? 1 : 2)];
        col.ctx.fillStyle = c;
        col.ctx.fillRect(x + off + 2, y + 2, 28, 20);
        bmp.ctx.fillStyle = "#d0d0d0";
        bmp.ctx.fillRect(x + off + 3, y + 2, 26, 18);
      }
    }
    const mat = new THREE.MeshStandardMaterial({
      map: this._tex(col.c, 2, 2, true),
      bumpMap: this._tex(bmp.c, 2, 2, false),
      bumpScale: 0.14,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.18
    });
    this._cache[key] = mat;
    return mat;
  },

  getWoodMat(variant = 0) {
    const key = `wood_${variant}`;
    if (this._cache[key]) return this._cache[key];
    const hues = [0x4a2f1d, 0x5d3d25, 0x3b2618, 0x6b4b32, 0x365260]; // Sonuncusu eski boyalı mavi kepenk!
    const mat = new THREE.MeshStandardMaterial({
      color: hues[variant % hues.length],
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.18
    });
    this._cache[key] = mat;
    return mat;
  },

  getPlasterMat(variant = 0) {
    const key = `plaster_${variant}`;
    if (this._cache[key]) return this._cache[key];
    const colors = [
      "#efe7d8", // Kireç krem
      "#e8d4b7", // Sıcak kum beji
      "#f5f2eb", // Beyaz kireç sıva
      "#ddc39e", // Sarımsı Anadolu toprağı
      "#d9b89c", // Hafif gül-terracotta
      "#cfc3b0"  // Açık bozkır taş sıvası
    ];
    const base = colors[variant % colors.length];
    const col = this._canvas(256);
    const rng = this._rng(300 + variant * 57);
    col.ctx.fillStyle = base;
    col.ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1100; i++) {
      col.ctx.fillStyle = i % 2 === 0 ? "rgba(255,250,240,0.08)" : "rgba(70,55,40,0.07)";
      col.ctx.fillRect(rng() * 256, rng() * 256, 3 + rng() * 9, 3 + rng() * 9);
    }
    const mat = new THREE.MeshStandardMaterial({
      map: this._tex(col.c, 2, 2, true),
      roughness: 0.93,
      metalness: 0.0,
      envMapIntensity: 0.18
    });
    this._cache[key] = mat;
    return mat;
  },

  getStoneMasonryMat(variant = 0) {
    const key = `masonry_${variant}`;
    if (this._cache[key]) return this._cache[key];
    const baseColors = [
      [176, 152, 118], // Sarı bal Sivas taşı
      [158, 144, 126], // Gri-bej kesme taş
      [182, 142, 110], // Divriği sıcak kumtaşı
      [130, 122, 112]  // Koyu bazalt / temel taşı
    ];
    const [br, bg, bb] = baseColors[variant % baseColors.length];
    const col = this._canvas(512);
    const bmp = this._canvas(512);
    col.ctx.fillStyle = `rgb(${br - 46},${bg - 44},${bb - 40})`;
    col.ctx.fillRect(0, 0, 512, 512);
    bmp.ctx.fillStyle = "#222222";
    bmp.ctx.fillRect(0, 0, 512, 512);
    const rng = this._rng(900 + variant * 131);
    const rows = 10;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -Math.floor(rng() * 40);
      while (x < 512) {
        const w = 48 + Math.floor(rng() * 58);
        const d = Math.floor((rng() - 0.5) * 32);
        col.ctx.fillStyle = `rgb(${br + d},${bg + d - 2},${bb + d - 4})`;
        col.ctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        const bv = 165 + Math.floor(rng() * 65);
        bmp.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bmp.ctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        x += w;
      }
    }
    const mat = new THREE.MeshStandardMaterial({
      map: this._tex(col.c, 2, 2, true),
      bumpMap: this._tex(bmp.c, 2, 2, false),
      bumpScale: 0.12,
      roughness: 0.91,
      metalness: 0.0,
      envMapIntensity: 0.18
    });
    this._cache[key] = mat;
    return mat;
  },

  getDirtRoadMat() {
    if (this._cache.dirtRoad) return this._cache.dirtRoad;
    const col = this._canvas(512);
    const bmp = this._canvas(512);
    const rng = this._rng(7717);
    col.ctx.fillStyle = "#9c8360";
    col.ctx.fillRect(0, 0, 512, 512);
    bmp.ctx.fillStyle = "#777777";
    bmp.ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 1 + rng() * 4.5;
      const tones = ["#b39b75", "#867052", "#9f8f72", "#c2b08e"];
      col.ctx.fillStyle = tones[Math.floor(rng() * tones.length)];
      col.ctx.globalAlpha = 0.45;
      col.ctx.fillRect(x, y, r, r);
      const b = 80 + Math.floor(rng() * 120);
      bmp.ctx.fillStyle = `rgb(${b},${b},${b})`;
      bmp.ctx.globalAlpha = 0.3;
      bmp.ctx.fillRect(x, y, r, r);
    }
    col.ctx.globalAlpha = 1;
    bmp.ctx.globalAlpha = 1;
    const mat = new THREE.MeshStandardMaterial({
      map: this._tex(col.c, 3, 12, true),
      bumpMap: this._tex(bmp.c, 3, 12, false),
      bumpScale: 0.08,
      roughness: 0.96,
      metalness: 0.0
    });
    this._cache.dirtRoad = mat;
    return mat;
  },

  getKilimTexture(variant = 0) {
    const key = `kilim_${variant}`;
    if (this._cache[key]) return this._cache[key];
    const palettes = [
      ["#9b1c1c", "#f59e0b", "#1e3a5f", "#fef3c7"],
      ["#7c2d12", "#0f766e", "#eab308", "#fffbeb"],
      ["#881337", "#1d4ed8", "#d97706", "#f8fafc"]
    ];
    const [p0, p1, p2, p3] = palettes[variant % palettes.length];
    const { c, ctx } = this._canvas(128, 256);
    ctx.fillStyle = p0;
    ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = p3;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 108, 236);
    ctx.strokeStyle = p1;
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 88, 216);
    for (let y = 52; y <= 204; y += 76) {
      ctx.fillStyle = p2;
      ctx.beginPath();
      ctx.moveTo(64, y - 28); ctx.lineTo(96, y); ctx.lineTo(64, y + 28); ctx.lineTo(32, y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = p3;
      ctx.beginPath();
      ctx.moveTo(64, y - 13); ctx.lineTo(80, y); ctx.lineTo(64, y + 13); ctx.lineTo(48, y);
      ctx.closePath(); ctx.fill();
    }
    const t = this._tex(c, 1, 1, true);
    this._cache[key] = t;
    return t;
  },

  createContactShadowTex() {
    if (this._cache.contactShadow) return this._cache.contactShadow;
    const { c, ctx } = this._canvas(128);
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, "rgba(18,14,10,0.52)");
    g.addColorStop(0.55, "rgba(18,14,10,0.22)");
    g.addColorStop(1, "rgba(18,14,10,0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    this._cache.contactShadow = t;
    return t;
  }
};
