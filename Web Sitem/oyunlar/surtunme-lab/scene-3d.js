/**
 * ROTALI FENCİ – SÜRTÜNME KUVVETİ SANAL LABORATUVARI
 * Gerçekçi 3 Boyutlu WebGL Sahne, Prosedürel PBR Doku ve Model Motoru (Three.js r128)
 */
(function (root) {
  'use strict';

  function createTextureLibrary() {
    const cache = {};

    function makeCanvas(w, h, drawFn, repeatX, repeatY) {
      const c = document.createElement('canvas');
      c.width = w || 256;
      c.height = h || 256;
      const ctx = c.getContext('2d');
      drawFn(ctx, c.width, c.height);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      if (repeatX || repeatY) tex.repeat.set(repeatX || 1, repeatY || 1);
      tex.needsUpdate = true;
      return tex;
    }

    function getSurfaceMaterial(surfaceId, repeatX, repeatY) {
      const key = surfaceId + '_' + (repeatX || 1) + '_' + (repeatY || 1);
      if (cache[key]) return cache[key].clone();
      let mat;
      const rx = repeatX || 4;
      const ry = repeatY || 1;

      if (surfaceId === 'buz') {
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          const g = ctx.createLinearGradient(0, 0, w, h);
          g.addColorStop(0, '#dbeafe');
          g.addColorStop(0.5, '#f0f9ff');
          g.addColorStop(1, '#bae6fd');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 16; i++) {
            ctx.beginPath();
            ctx.moveTo((i * 37) % w, (i * 53) % h);
            ctx.lineTo(((i * 37) + 45) % w, ((i * 53) + 28) % h);
            ctx.stroke();
          }
        }, rx, ry);
        mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.08, metalness: 0.12 });
      } else if (surfaceId === 'cam') {
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          const g = ctx.createLinearGradient(0, 0, w, h);
          g.addColorStop(0, '#cbd5e1');
          g.addColorStop(0.5, '#e2e8f0');
          g.addColorStop(1, '#94a3b8');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(20, 0, 28, h);
          ctx.fillRect(110, 0, 14, h);
        }, rx, ry);
        mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.88 });
      } else if (surfaceId === 'fayans' || surfaceId === 'islak_fayans') {
        const isWet = surfaceId === 'islak_fayans';
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          ctx.fillStyle = isWet ? '#bfdbfe' : '#f1f5f9';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = isWet ? '#60a5fa' : '#94a3b8';
          ctx.lineWidth = 4;
          for (let x = 0; x <= w; x += 64) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
          }
          for (let y = 0; y <= h; y += 64) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
          }
          if (isWet) {
            ctx.fillStyle = 'rgba(56,189,248,0.28)';
            ctx.beginPath(); ctx.ellipse(90, 90, 42, 24, 0.3, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(190, 180, 36, 20, -0.2, 0, Math.PI * 2); ctx.fill();
          }
        }, rx, ry);
        mat = new THREE.MeshStandardMaterial({ map: tex, roughness: isWet ? 0.08 : 0.22, metalness: isWet ? 0.2 : 0.05 });
      } else if (surfaceId === 'ahsap') {
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          ctx.fillStyle = '#b4743b';
          ctx.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 4) {
            ctx.fillStyle = (y % 12 === 0) ? 'rgba(92,48,15,0.35)' : 'rgba(220,165,105,0.18)';
            ctx.fillRect(0, y, w, 2);
          }
          ctx.strokeStyle = 'rgba(70,32,8,0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, 128); ctx.lineTo(w, 128); ctx.stroke();
        }, rx, ry);
        mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.018, roughness: 0.62, metalness: 0.04 });
      } else if (surfaceId === 'hali') {
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          ctx.fillStyle = '#9f1239';
          ctx.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 6) {
            for (let x = 0; x < w; x += 6) {
              ctx.fillStyle = ((x + y) % 12 === 0) ? '#be123c' : '#881337';
              ctx.fillRect(x, y, 4, 4);
            }
          }
        }, rx * 2, ry * 2);
        mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.045, roughness: 0.94, metalness: 0.0 });
      } else if (surfaceId === 'zimpara') {
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          ctx.fillStyle = '#6b2f12';
          ctx.fillRect(0, 0, w, h);
          for (let i = 0; i < 1800; i++) {
            const x = (i * 73) % w;
            const y = (i * 137) % h;
            ctx.fillStyle = (i % 3 === 0) ? '#451a03' : (i % 3 === 1 ? '#92400e' : '#d97706');
            ctx.fillRect(x, y, 3, 3);
          }
        }, rx * 2, ry * 2);
        mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.075, roughness: 0.98, metalness: 0.02 });
      } else if (surfaceId === 'kuru_asfalt' || surfaceId === 'islak_asfalt') {
        const isWet = surfaceId === 'islak_asfalt';
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          ctx.fillStyle = isWet ? '#1e293b' : '#334155';
          ctx.fillRect(0, 0, w, h);
          for (let i = 0; i < 1200; i++) {
            ctx.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
            ctx.fillRect((i * 59) % w, (i * 97) % h, 2, 2);
          }
          ctx.fillStyle = '#facc15';
          ctx.fillRect(0, h / 2 - 4, 96, 8);
          ctx.fillRect(140, h / 2 - 4, 96, 8);
        }, rx, ry);
        mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.03, roughness: isWet ? 0.22 : 0.84, metalness: isWet ? 0.18 : 0.05 });
      } else if (surfaceId === 'kar') {
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(0, 0, w, h);
          for (let i = 0; i < 400; i++) {
            ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#cbd5e1';
            ctx.fillRect((i * 41) % w, (i * 83) % h, 4, 4);
          }
        }, rx, ry);
        mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.025, roughness: 0.65, metalness: 0.02 });
      } else if (surfaceId === 'cim') {
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          ctx.fillStyle = '#15803d';
          ctx.fillRect(0, 0, w, h);
          for (let i = 0; i < 900; i++) {
            ctx.fillStyle = i % 2 === 0 ? '#22c55e' : '#166534';
            ctx.fillRect((i * 61) % w, (i * 101) % h, 3, 5);
          }
        }, rx * 2, ry * 2);
        mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.05, roughness: 0.9, metalness: 0.0 });
      } else if (surfaceId === 'toprak') {
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(0, 0, w, h);
          for (let i = 0; i < 900; i++) {
            ctx.fillStyle = i % 2 === 0 ? '#92400e' : '#451a03';
            ctx.fillRect((i * 53) % w, (i * 79) % h, 4, 4);
          }
        }, rx * 2, ry * 2);
        mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.055, roughness: 0.92, metalness: 0.0 });
      } else {
        // surtnmesiz ideal yüzey
        const tex = makeCanvas(256, 256, function (ctx, w, h) {
          const g = ctx.createLinearGradient(0, 0, w, h);
          g.addColorStop(0, '#0ea5e9');
          g.addColorStop(1, '#38bdf8');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 2;
          for (let i = 0; i < w; i += 32) {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
          }
        }, rx, ry);
        mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.02, metalness: 0.35, emissive: '#0284c7', emissiveIntensity: 0.14 });
      }

      cache[key] = mat;
      return mat.clone();
    }

    return {
      getSurfaceMaterial: getSurfaceMaterial,
      makeCanvas: makeCanvas
    };
  }

  /**
   * Metin etiketli 3B kuvvet / hız oku oluşturur.
   */
  function createLabeledArrow(colorHex, labelText) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.2, emissive: colorHex, emissiveIntensity: 0.15 });
    const shaftGeom = new THREE.CylinderGeometry(0.045, 0.045, 1, 14);
    shaftGeom.rotateZ(-Math.PI / 2);
    shaftGeom.translate(0.5, 0, 0);
    const shaft = new THREE.Mesh(shaftGeom, mat);
    group.add(shaft);

    const headGeom = new THREE.ConeGeometry(0.11, 0.28, 16);
    headGeom.rotateZ(-Math.PI / 2);
    const head = new THREE.Mesh(headGeom, mat);
    head.position.set(1.1, 0, 0);
    group.add(head);

    const canvas = document.createElement('canvas');
    canvas.width = 420;
    canvas.height = 84;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(2.1, 0.42, 1);
    sprite.position.set(0.65, 0.36, 0);
    sprite.renderOrder = 10;
    group.add(sprite);

    function setLabel(text) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#' + new THREE.Color(colorHex).getHexString();
      ctx.lineWidth = 4;
      const r = 16;
      ctx.beginPath();
      ctx.moveTo(r, 6); ctx.lineTo(canvas.width - r, 6);
      ctx.quadraticCurveTo(canvas.width - 6, 6, canvas.width - 6, r);
      ctx.lineTo(canvas.width - 6, canvas.height - r);
      ctx.quadraticCurveTo(canvas.width - 6, canvas.height - 6, canvas.width - r, canvas.height - 6);
      ctx.lineTo(r, canvas.height - 6);
      ctx.quadraticCurveTo(6, canvas.height - 6, 6, canvas.height - r);
      ctx.lineTo(6, r);
      ctx.quadraticCurveTo(6, 6, r, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
      tex.needsUpdate = true;
    }

    setLabel(labelText || '');

    group.userData = {
      shaft: shaft,
      head: head,
      sprite: sprite,
      setValue: function (signedMagnitude, customLabel) {
        if (Math.abs(signedMagnitude) < 0.05) {
          group.visible = false;
          return;
        }
        group.visible = true;
        const dir = signedMagnitude >= 0 ? 1 : -1;
        const len = Math.min(2.6, Math.max(0.45, Math.abs(signedMagnitude) * 0.14));
        shaft.scale.set(len, 1, 1);
        head.position.set(len + 0.12, 0, 0);
        group.rotation.y = dir === 1 ? 0 : Math.PI;
        sprite.position.set(len * 0.55, 0.38, 0);
        if (customLabel) setLabel(customLabel);
      }
    };
    return group;
  }

  /**
   * Yaylı Dinamometre 3B Modeli (Asma halkası, şeffaf gövde, sarmal yay, ibre, kanca)
   */
  function createDynamometer3D() {
    const group = new THREE.Group();
    const housingMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.5, transparent: true, opacity: 0.72 });
    const capMat = new THREE.MeshStandardMaterial({ color: '#0f294a', roughness: 0.35, metalness: 0.4 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3, metalness: 0.8 });
    const springMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.25, metalness: 0.88 });
    const pointerMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.35, metalness: 0.2 });

    // Gövde tüpü (yatay X ekseninde uzanır)
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.5, 20), housingMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.75, 0, 0);
    barrel.castShadow = true;
    group.add(barrel);

    // Ön ve arka kapaklar
    const backCap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 20), capMat);
    backCap.rotation.z = Math.PI / 2;
    backCap.position.set(1.5, 0, 0);
    group.add(backCap);

    const frontCap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 20), capMat);
    frontCap.rotation.z = Math.PI / 2;
    frontCap.position.set(0, 0, 0);
    group.add(frontCap);

    // Tutma halkası (sağda çekilen tutamaç)
    const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 12, 24), brassMat);
    handleRing.position.set(1.72, 0, 0);
    group.add(handleRing);

    // Ölçek çizgileri plakası
    const scaleCanvas = document.createElement('canvas');
    scaleCanvas.width = 256; scaleCanvas.height = 64;
    const sctx = scaleCanvas.getContext('2d');
    sctx.fillStyle = '#ffffff'; sctx.fillRect(0, 0, 256, 64);
    sctx.strokeStyle = '#0f172a'; sctx.lineWidth = 3;
    for (let i = 0; i <= 10; i++) {
      const x = 16 + i * 22;
      sctx.beginPath(); sctx.moveTo(x, 0); sctx.lineTo(x, i % 2 === 0 ? 28 : 16); sctx.stroke();
    }
    sctx.fillStyle = '#0f294a'; sctx.font = 'bold 20px sans-serif';
    sctx.fillText('0 N           15 N          30 N', 12, 54);
    const scaleTex = new THREE.CanvasTexture(scaleCanvas);
    const scaleStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.22), new THREE.MeshBasicMaterial({ map: scaleTex }));
    scaleStrip.position.set(0.75, 0.19, 0);
    scaleStrip.rotation.x = -Math.PI / 2;
    group.add(scaleStrip);

    // Sarmal Yay (helis halkalar)
    const springGroup = new THREE.Group();
    const coils = 10;
    const coilRings = [];
    for (let i = 0; i < coils; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 16), springMat);
      ring.rotation.y = Math.PI / 2;
      springGroup.add(ring);
      coilRings.push(ring);
    }
    group.add(springGroup);

    // Hareketli gösterge (ibre) & kanca çubuğu
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 12), brassMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(-0.25, 0, 0);
    group.add(rod);

    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 10, 18, Math.PI * 1.4), brassMat);
    hook.position.set(-0.92, -0.02, 0);
    hook.rotation.z = Math.PI * 0.6;
    group.add(hook);

    const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.24), pointerMat);
    pointer.position.set(0.15, 0.12, 0);
    group.add(pointer);

    group.userData = {
      setForce: function (forceN, maxN) {
        const frac = Math.min(1, Math.max(0, forceN / (maxN || 30)));
        const stretch = 0.2 + frac * 0.95;
        for (let i = 0; i < coilRings.length; i++) {
          coilRings[i].position.set(1.38 - (i / (coilRings.length - 1)) * stretch, 0, 0);
        }
        pointer.position.x = 1.32 - frac * 1.05;
        rod.position.x = -0.25 - frac * 0.18;
        hook.position.x = -0.92 - frac * 0.18;
      }
    };
    group.userData.setForce(0, 30);
    return group;
  }

  /**
   * 5 farklı katı test cismi oluşturur (Ahşap blok, Metal blok, Plastik kutu, Kauçuk tabanlı blok, Kitap)
   */
  function createSolidObjectMesh(objectId, texLib) {
    const group = new THREE.Group();
    if (objectId === 'metal_blok') {
      const mat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.22, metalness: 0.88 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.72), mat);
      body.position.y = 0.25;
      body.castShadow = true; body.receiveShadow = true;
      group.add(body);
      const bevel = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.62), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.92, roughness: 0.15 }));
      bevel.position.y = 0.52;
      group.add(bevel);
    } else if (objectId === 'plastik_kutu') {
      const mat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.35, metalness: 0.08 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.52, 0.72), mat);
      body.position.y = 0.26;
      body.castShadow = true;
      group.add(body);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.09, 0.78), new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.3 }));
      lid.position.y = 0.54;
      group.add(lid);
    } else if (objectId === 'kaucuk_blok') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 0.72), texLib.getSurfaceMaterial('ahsap', 1, 1));
      top.position.y = 0.35; top.castShadow = true;
      group.add(top);
      const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.16, 0.74), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.95 }));
      rubber.position.y = 0.08; rubber.castShadow = true;
      group.add(rubber);
    } else if (objectId === 'kitap') {
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.28, 0.76), new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.55 }));
      cover.position.y = 0.14; cover.castShadow = true;
      group.add(cover);
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.72), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.8 }));
      pages.position.set(0.02, 0.14, 0);
      group.add(pages);
    } else {
      // ahsap_blok
      const mat = texLib.getSurfaceMaterial('ahsap', 1, 1);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.72), mat);
      body.position.y = 0.26;
      body.castShadow = true; body.receiveShadow = true;
      group.add(body);
    }
    return group;
  }

  /**
   * 3B Ağırlık Kütleleri (500 g / 1 kg / 2 kg)
   */
  function createWeightStack(totalMassKg) {
    const group = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.28, metalness: 0.82 });
    const count = totalMassKg >= 3 ? 3 : (totalMassKg >= 2 ? 2 : (totalMassKg >= 1 ? 1 : 0));
    if (totalMassKg === 0.5) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.18, 20), brass);
      w.position.y = 0.09;
      w.castShadow = true;
      group.add(w);
    } else {
      for (let i = 0; i < count; i++) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.2, 20), brass);
        w.position.set((i - (count - 1) / 2) * 0.28, 0.1, 0);
        w.castShadow = true;
        group.add(w);
      }
    }
    return group;
  }

  /**
   * 3B Otomobil / Kamyon modeli
   */
  function createVehicle3D(vehicleId, tireId, customParts) {
    const g = new THREE.Group();
    const bodyColor = vehicleId === 'spor_otomobil' ? '#dc2626' : (vehicleId === 'akici_elektrikli' ? '#0891b2' : (vehicleId === 'kamyon' ? '#f59e0b' : '#475569'));
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.28, metalness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.8 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 });
    const wheels = [];

    if (vehicleId === 'kutu_arac') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.25, 1.15), bodyMat);
      box.position.y = 0.82; box.castShadow = true;
      g.add(box);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.96), glassMat);
      wind.position.set(1.13, 1.0, 0);
      g.add(wind);
    } else if (vehicleId === 'kamyon') {
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.45, 1.25), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 }));
      cargo.position.set(-0.45, 0.95, 0); cargo.castShadow = true;
      g.add(cargo);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 1.2), bodyMat);
      cab.position.set(1.0, 0.8, 0); cab.castShadow = true;
      g.add(cab);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 1.02), glassMat);
      wind.position.set(1.43, 0.96, 0);
      g.add(wind);
    } else if (vehicleId === 'spor_otomobil' || vehicleId === 'akici_elektrikli' || customParts) {
      // Akıcı / spor / STEM özel gövde
      const shape = new THREE.Shape();
      const noseLow = customParts ? (customParts.nose === 'kama' ? 0.22 : (customParts.nose === 'yuvarlak' ? 0.36 : 0.65)) : (vehicleId === 'akici_elektrikli' ? 0.24 : 0.28);
      const roofTop = customParts ? (customParts.roof === 'egimli' ? 0.78 : 1.08) : (vehicleId === 'akici_elektrikli' ? 0.82 : 0.78);
      const rearH = customParts ? (customParts.rear === 'akici_kuyruk' ? 0.36 : 0.72) : 0.48;
      shape.moveTo(-1.25, 0.22);
      shape.lineTo(1.28, 0.22);
      shape.lineTo(1.22, noseLow);
      shape.lineTo(0.42, roofTop * 0.76);
      shape.lineTo(0.05, roofTop);
      shape.lineTo(-0.55, roofTop);
      shape.lineTo(-1.18, rearH);
      shape.closePath();
      const geom = new THREE.ExtrudeGeometry(shape, { depth: 1.05, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 });
      geom.translate(0, 0, -0.525);
      const carMesh = new THREE.Mesh(geom, bodyMat);
      carMesh.castShadow = true;
      g.add(carMesh);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.32, 0.92), glassMat);
      cabin.position.set(-0.18, roofTop * 0.78, 0);
      g.add(cabin);
    }

    const wheelPositions = [[-0.78, 0.26, 0.6], [0.78, 0.26, 0.6], [-0.78, 0.26, -0.6], [0.78, 0.26, -0.6]];
    wheelPositions.forEach(function (wp) {
      const wg = new THREE.Group();
      wg.position.set(wp[0], wp[1], wp[2]);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 20), tireMat);
      t.rotation.x = Math.PI / 2; t.castShadow = true;
      wg.add(t);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.17, 12), rimMat);
      rim.rotation.x = Math.PI / 2;
      wg.add(rim);
      if (tireId === 'zincir') {
        const chainMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.95, roughness: 0.2 });
        for (let k = 0; k < 6; k++) {
          const link = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.54, 0.18), chainMat);
          link.rotation.z = (k * Math.PI) / 6;
          wg.add(link);
        }
      }
      g.add(wg);
      wheels.push(wg);
    });
    g.userData.wheels = wheels;
    return g;
  }

  /**
   * 3B Deniz aracı / hidro şekil modelleri
   */
  function createHydroObject3D(shapeOrShipId, bowOverride) {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: '#0f294a', roughness: 0.32, metalness: 0.35 });
    const deckMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
    const accentMat = new THREE.MeshStandardMaterial({ color: '#06b6d4', roughness: 0.35 });

    if (shapeOrShipId === 'kup') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), accentMat);
      m.castShadow = true; g.add(m);
    } else if (shapeOrShipId === 'kure') {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 24), accentMat);
      m.castShadow = true; g.add(m);
    } else if (shapeOrShipId === 'yassi_levha') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 0.76), new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 }));
      m.castShadow = true; g.add(m);
    } else if (shapeOrShipId === 'silindir') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.85, 24), accentMat);
      m.rotation.z = Math.PI / 2; m.castShadow = true; g.add(m);
    } else if (shapeOrShipId === 'damla') {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const r = Math.sin(Math.pow(t, 0.65) * Math.PI) * 0.38;
        pts.push(new THREE.Vector2(r, (0.5 - t) * 1.15));
      }
      const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.2 }));
      lathe.rotation.z = -Math.PI / 2; lathe.castShadow = true;
      g.add(lathe);
    } else if (shapeOrShipId === 'denizalti' || shapeOrShipId === 'denizalti_arac') {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.28, 0.9, 12, 20) : new THREE.SphereGeometry(0.38, 24, 16), hullMat);
      if (!new THREE.CapsuleGeometry) body.scale.set(2.2, 0.75, 0.75);
      else body.rotation.z = Math.PI / 2;
      g.add(body);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.16), hullMat);
      tower.position.set(0.05, 0.34, 0);
      g.add(tower);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), accentMat);
      scope.position.set(0.08, 0.58, 0);
      g.add(scope);
    } else if (shapeOrShipId === 'yuk_gemisi') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.42, 0.78), new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.5 }));
      base.castShadow = true; g.add(base);
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.58), new THREE.MeshStandardMaterial({ color: '#0284c7' }));
      c1.position.set(-0.2, 0.35, 0); g.add(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.58), new THREE.MeshStandardMaterial({ color: '#f59e0b' }));
      c2.position.set(0.4, 0.35, 0); g.add(c2);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.62), deckMat);
      bridge.position.set(-0.68, 0.46, 0); g.add(bridge);
    } else {
      // Hız teknesi / balıkçı teknesi / kontrollü ön gövdeli tekne
      const bow = bowOverride || (shapeOrShipId === 'hiz_teknesi' ? 'sivri' : 'yuvarlak');
      const s = new THREE.Shape();
      s.moveTo(-0.85, -0.34);
      if (bow === 'sivri') {
        s.lineTo(0.45, -0.34); s.lineTo(1.12, 0); s.lineTo(0.45, 0.34);
      } else if (bow === 'yuvarlak') {
        s.lineTo(0.55, -0.34); s.quadraticCurveTo(1.05, 0, 0.55, 0.34);
      } else {
        s.lineTo(0.95, -0.34); s.lineTo(0.95, 0.34);
      }
      s.lineTo(-0.85, 0.34); s.closePath();
      const geom = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03 });
      geom.rotateX(Math.PI / 2);
      geom.translate(0, 0.16, 0);
      const hull = new THREE.Mesh(geom, hullMat);
      hull.castShadow = true; g.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.28, 0.42), deckMat);
      cabin.position.set(-0.18, 0.3, 0);
      g.add(cabin);
    }
    return g;
  }

  /**
   * 3B Paraşüt ve Test Yükü Modeli
   */
  function createParachute3D(sizeId, shapeId, colorHex) {
    const g = new THREE.Group();
    const radius = sizeId === 'kucuk' ? 0.55 : (sizeId === 'buyuk' ? 1.15 : 0.85);
    const canopyMat = new THREE.MeshStandardMaterial({ color: colorHex || '#0891b2', roughness: 0.45, side: THREE.DoubleSide });
    const cordMat = new THREE.LineBasicMaterial({ color: '#334155' });
    const crateMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.65 });

    const canopyGroup = new THREE.Group();
    let canopyMesh;
    if (shapeId === 'duz') {
      canopyMesh = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.7, 0.06, radius * 1.7), canopyMat);
      canopyMesh.position.y = radius * 1.35;
    } else if (shapeId === 'konik') {
      canopyMesh = new THREE.Mesh(new THREE.ConeGeometry(radius, radius * 0.85, 20, 1, true), canopyMat);
      canopyMesh.position.y = radius * 1.25;
    } else {
      canopyMesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), canopyMat);
      canopyMesh.position.y = radius * 1.1;
    }
    canopyMesh.castShadow = true;
    canopyGroup.add(canopyMesh);

    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6;
      const pts = [new THREE.Vector3(Math.cos(ang) * radius * 0.85, radius * 1.12, Math.sin(ang) * radius * 0.85), new THREE.Vector3(0, 0.16, 0)];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cordMat);
      canopyGroup.add(line);
    }
    g.add(canopyGroup);

    const payload = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), crateMat);
    payload.position.y = 0;
    payload.castShadow = true;
    g.add(payload);

    g.userData.canopyGroup = canopyGroup;
    return g;
  }

  /**
   * Sahne Yöneticisi Sınıfı
   */
  function createSceneManager(containerEl) {
    let renderer = null;
    let scene = null;
    let camera = null;
    let controls = null;
    let animFrameId = null;
    let webglAvailable = true;
    let quality = 'medium'; // 'low' | 'medium' | 'high'
    let currentSceneKey = '';
    let dynamicRefs = {};
    let cameraMode = 'free'; // 'free' | 'top' | 'side' | 'front' | 'follow'
    let followTarget = null;
    const texLib = createTextureLibrary();

    function initRenderer() {
      try {
        renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', alpha: false, powerPreference: 'high-performance' });
      } catch (e) {
        webglAvailable = false;
        return;
      }
      renderer.setClearColor('#e0f2fe', 1);
      applyQualitySettings();
      const w = containerEl.clientWidth || 800;
      const h = containerEl.clientHeight || 500;
      renderer.setSize(w, h);
      containerEl.innerHTML = '';
      containerEl.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      scene.fog = new THREE.Fog('#e0f2fe', 26, 70);

      camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 120);
      camera.position.set(0, 5.2, 10.5);

      if (THREE.OrbitControls) {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.maxPolarAngle = Math.PI * 0.49;
        controls.minDistance = 2.0;
        controls.maxDistance = 32;
      }
      addLights();
    }

    function applyQualitySettings() {
      if (!renderer) return;
      const dpr = window.devicePixelRatio || 1;
      if (quality === 'low') {
        renderer.setPixelRatio(Math.min(dpr, 1));
        renderer.shadowMap.enabled = false;
      } else if (quality === 'high') {
        renderer.setPixelRatio(Math.min(dpr, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      } else {
        renderer.setPixelRatio(Math.min(dpr, 1.5));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
      }
    }

    function addLights() {
      const hemi = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 0.85);
      scene.add(hemi);
      const dir = new THREE.DirectionalLight('#fffbeb', 1.15);
      dir.position.set(7, 13, 8);
      dir.castShadow = true;
      dir.shadow.mapSize.set(1024, 1024);
      dir.shadow.camera.near = 1;
      dir.shadow.camera.far = 36;
      const d = 11;
      dir.shadow.camera.left = -d; dir.shadow.camera.right = d;
      dir.shadow.camera.top = d; dir.shadow.camera.bottom = -d;
      scene.add(dir);
    }

    function disposeNode(obj) {
      if (!obj) return;
      if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(function (m) {
          if (m.map) m.map.dispose();
          if (m.bumpMap) m.bumpMap.dispose();
          m.dispose();
        });
      }
    }

    function clearWorld() {
      if (!scene) return;
      const toRemove = [];
      scene.children.forEach(function (ch) {
        if (!ch.isLight) toRemove.push(ch);
      });
      toRemove.forEach(function (ch) {
        ch.traverse(disposeNode);
        scene.remove(ch);
      });
      dynamicRefs = {};
      followTarget = null;
    }

    function setCameraPreset(preset) {
      cameraMode = preset;
      if (!camera) return;
      if (preset === 'top') {
        camera.position.set(0, 12.5, 0.01);
        if (controls) controls.target.set(0, 0.4, 0);
      } else if (preset === 'side') {
        camera.position.set(0, 2.4, 10.2);
        if (controls) controls.target.set(0, 0.8, 0);
      } else if (preset === 'front') {
        camera.position.set(10.2, 2.8, 0);
        if (controls) controls.target.set(0, 0.8, 0);
      } else {
        camera.position.set(0.6, 5.2, 10.2);
        if (controls) controls.target.set(0, 0.6, 0);
      }
      if (controls) controls.update();
    }

    function buildLabRoomFloor() {
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(46, 36),
        texLib.getSurfaceMaterial('fayans', 10, 8)
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.02;
      floor.receiveShadow = true;
      scene.add(floor);
    }

    // =====================================================
    // SAHNE KURUCULAR (22 Deney + 3D Menü + 1453 + STEM + Quiz)
    // =====================================================
    function loadScene(sceneKey, opts) {
      if (!renderer) initRenderer();
      if (!webglAvailable || !scene) return;
      currentSceneKey = sceneKey;
      const options = opts || {};
      clearWorld();
      buildLabRoomFloor();

      if (sceneKey === 'main_lab') {
        // Ana menü 3D bilim laboratuvarı ön izlemesi
        const bench = new THREE.Mesh(new THREE.BoxGeometry(10, 0.25, 3.6), texLib.getSurfaceMaterial('ahsap', 3, 1));
        bench.position.set(0, 1.0, 0); bench.castShadow = true; bench.receiveShadow = true;
        scene.add(bench);
        // Blok + Dinamometre
        const block = createSolidObjectMesh('ahsap_blok', texLib);
        block.position.set(-3.2, 1.13, 0.4);
        scene.add(block);
        const dyna = createDynamometer3D();
        dyna.position.set(-1.3, 1.38, 0.4);
        dyna.userData.setForce(12, 30);
        scene.add(dyna);
        // Mini su tankı
        const tank = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 1.6), new THREE.MeshStandardMaterial({ color: '#38bdf8', transparent: true, opacity: 0.42, roughness: 0.1 }));
        tank.position.set(0.8, 1.82, -0.3);
        scene.add(tank);
        const sub = createHydroObject3D('damla');
        sub.position.set(0.8, 1.82, -0.3);
        scene.add(sub);
        // Otomobil modeli
        const car = createVehicle3D('akici_elektrikli');
        car.scale.set(0.62, 0.62, 0.62);
        car.position.set(3.4, 1.12, 0.4);
        scene.add(car);
        // Yüzey numune plakaları
        ['buz', 'cam', 'ahsap', 'hali', 'zimpara'].forEach(function (sf, idx) {
          const tile = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.9), texLib.getSurfaceMaterial(sf, 1, 1));
          tile.position.set(-3.2 + idx * 1.4, 1.15, -1.1);
          scene.add(tile);
        });
        dynamicRefs.orbitAuto = true;
        setCameraPreset('free');
        return;
      }

      if (sceneKey === 'exp1_push' || sceneKey === 'exp3_dynamometer' || sceneKey === 'exp4_mass' || sceneKey === 'exp5_rolling' || sceneKey === 'exp20_wardrobe') {
        const surfaceId = options.surface || 'ahsap';
        const trackLen = 14;
        const benchBase = new THREE.Mesh(new THREE.BoxGeometry(trackLen, 0.35, 3.2), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 }));
        benchBase.position.y = 0.35; benchBase.receiveShadow = true;
        scene.add(benchBase);

        const trackSurface = new THREE.Mesh(new THREE.BoxGeometry(trackLen - 0.2, 0.08, 2.5), texLib.getSurfaceMaterial(surfaceId, 6, 1));
        trackSurface.position.y = 0.56; trackSurface.receiveShadow = true;
        scene.add(trackSurface);

        // Cetvel işaretleri (metre)
        for (let m = -5; m <= 5; m++) {
          const tick = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.28), new THREE.MeshBasicMaterial({ color: '#0f172a' }));
          tick.position.set(m, 0.61, 1.05);
          scene.add(tick);
        }

        const blockGroup = new THREE.Group();
        let mesh;
        if (sceneKey === 'exp20_wardrobe') {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.85, 0.9), texLib.getSurfaceMaterial('ahsap', 1, 2));
          mesh.position.y = 0.93; mesh.castShadow = true;
          blockGroup.add(mesh);
          const doorLine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.75, 0.04), new THREE.MeshBasicMaterial({ color: '#451a03' }));
          doorLine.position.set(0, 0.93, 0.45); blockGroup.add(doorLine);
        } else {
          mesh = createSolidObjectMesh(options.objectType || 'ahsap_blok', texLib);
          blockGroup.add(mesh);
        }

        // Kütle ağırlıkları (Deney 4 & 5)
        if (options.mass && options.mass !== 1 && sceneKey === 'exp4_mass') {
          const weights = createWeightStack(options.mass);
          weights.position.y = 0.52;
          blockGroup.add(weights);
        }

        // Alt taşıma düzeneği (Deney 5 & 20)
        const trMode = options.transportMode || 'surukleme';
        if (trMode === 'silindir_kutuk') {
          mesh.position.y += 0.14;
          [-0.36, 0, 0.36].forEach(function (rx) {
            const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.92, 16), texLib.getSurfaceMaterial('ahsap', 1, 1));
            cyl.rotation.x = Math.PI / 2; cyl.position.set(rx, 0.08, 0); cyl.castShadow = true;
            blockGroup.add(cyl);
          });
        } else if (trMode === 'tekerlek' || trMode === 'tasima_arabasi') {
          mesh.position.y += 0.24;
          const deck = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.92), new THREE.MeshStandardMaterial({ color: '#0369a1' }));
          deck.position.y = 0.18; blockGroup.add(deck);
          [[-0.42, 0.12, 0.48], [0.42, 0.12, 0.48], [-0.42, 0.12, -0.48], [0.42, 0.12, -0.48]].forEach(function (wp) {
            const w = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16), new THREE.MeshStandardMaterial({ color: '#0f172a' }));
            w.rotation.x = Math.PI / 2; w.position.set(wp[0], wp[1], wp[2]);
            blockGroup.add(w);
          });
        } else if (trMode === 'kaydirici') {
          mesh.position.y += 0.06;
          [-0.35, 0.35].forEach(function (px) {
            const pad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.78), new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.08 }));
            pad.position.set(px, 0.03, 0); blockGroup.add(pad);
          });
        }

        blockGroup.position.set(-4.0, 0.60, 0);
        scene.add(blockGroup);
        followTarget = blockGroup;

        if (sceneKey === 'exp3_dynamometer' || sceneKey === 'exp4_mass' || sceneKey === 'exp5_rolling' || sceneKey === 'exp20_wardrobe') {
          const dyna = createDynamometer3D();
          dyna.position.set(-2.5, 0.92, 0);
          scene.add(dyna);
          dynamicRefs.dynamometer = dyna;
        }

        const arrVel = createLabeledArrow(0x2563eb, 'Hareket Yönü');
        const arrApp = createLabeledArrow(0x16a34a, 'Uygulanan Kuvvet');
        const arrFric = createLabeledArrow(0xdc2626, 'Sürtünme Kuvveti');
        arrVel.position.set(-4.0, 1.52, 0);
        arrApp.position.set(-4.0, 1.15, 0.55);
        arrFric.position.set(-4.0, 0.85, -0.55);
        scene.add(arrVel, arrApp, arrFric);

        dynamicRefs.block = blockGroup;
        dynamicRefs.arrVel = arrVel;
        dynamicRefs.arrApp = arrApp;
        dynamicRefs.arrFric = arrFric;
        dynamicRefs.baseX = -4.0;
        setCameraPreset('free');
        return;
      }

      if (sceneKey === 'exp2_surfaces' || sceneKey === 'quiz_surface_compare') {
        const lanes = options.lanes || ['buz', 'ahsap', 'zimpara'];
        const laneSpacing = 1.85;
        const startZ = -((lanes.length - 1) * laneSpacing) / 2;
        dynamicRefs.laneBlocks = [];
        dynamicRefs.laneArrows = [];

        lanes.forEach(function (surfId, idx) {
          const z = startZ + idx * laneSpacing;
          const strip = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.14, 1.4), texLib.getSurfaceMaterial(surfId, 7, 1));
          strip.position.set(0, 0.08, z); strip.receiveShadow = true;
          scene.add(strip);

          const blk = createSolidObjectMesh(options.objectType || 'ahsap_blok', texLib);
          blk.position.set(-6.0, 0.15, z);
          scene.add(blk);
          dynamicRefs.laneBlocks.push(blk);

          const fArr = createLabeledArrow(0xdc2626, 'Sürtünme');
          fArr.position.set(-6.0, 0.85, z);
          scene.add(fArr);
          dynamicRefs.laneArrows.push(fArr);
        });
        dynamicRefs.baseX = -6.0;
        followTarget = dynamicRefs.laneBlocks[0];
        setCameraPreset('free');
        return;
      }

      if (sceneKey === 'exp6_water_shapes' || sceneKey === 'exp7_ships' || sceneKey === 'exp8_air_vs_water' || sceneKey === 'exp9_swimmer' || sceneKey === 'stem3_boat' || sceneKey === 'quiz_ship_compare') {
        const isSplit = sceneKey === 'exp8_air_vs_water';
        const isTwoShips = sceneKey === 'quiz_ship_compare';
        const glassMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.25, roughness: 0.08, side: THREE.DoubleSide });
        const waterMat = new THREE.MeshStandardMaterial({ color: '#0284c7', transparent: true, opacity: 0.44, roughness: 0.12 });

        // Şeffaf su tankı
        const tankBack = new THREE.Mesh(new THREE.BoxGeometry(14, 2.8, 0.08), glassMat);
        tankBack.position.set(0, 1.5, -1.6); scene.add(tankBack);
        const tankFront = new THREE.Mesh(new THREE.BoxGeometry(14, 2.8, 0.08), glassMat);
        tankFront.position.set(0, 1.5, 1.6); scene.add(tankFront);

        if (isSplit) {
          // Hava vs Su bölmeleri + rehber raylar
          const waterVol = new THREE.Mesh(new THREE.BoxGeometry(13.8, 2.4, 1.45), waterMat);
          waterVol.position.set(0, 1.3, 0.78); scene.add(waterVol);
          const airVol = new THREE.Mesh(new THREE.BoxGeometry(13.8, 2.4, 1.45), new THREE.MeshStandardMaterial({ color: '#f8fafc', transparent: true, opacity: 0.14 }));
          airVol.position.set(0, 1.3, -0.78); scene.add(airVol);

          [-0.78, 0.78].forEach(function (rz) {
            const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 13.4, 8), new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.8 }));
            rail.rotation.z = Math.PI / 2; rail.position.set(0, 1.3, rz);
            scene.add(rail);
          });

          const objAir = createHydroObject3D(options.fluidShape || 'kure');
          objAir.position.set(-5.2, 1.3, -0.78);
          const objWater = createHydroObject3D(options.fluidShape || 'kure');
          objWater.position.set(-5.2, 1.3, 0.78);
          scene.add(objAir, objWater);
          dynamicRefs.splitObjs = [objAir, objWater];
          dynamicRefs.baseX = -5.2;
        } else if (isTwoShips) {
          const waterVol = new THREE.Mesh(new THREE.BoxGeometry(13.8, 2.2, 3.0), waterMat);
          waterVol.position.set(0, 1.2, 0); scene.add(waterVol);
          const s1 = createHydroObject3D('ship', 'kut'); s1.position.set(-5.0, 2.25, -0.75);
          const s2 = createHydroObject3D('ship', 'sivri'); s2.position.set(-5.0, 2.25, 0.75);
          scene.add(s1, s2);
          dynamicRefs.splitObjs = [s1, s2];
          dynamicRefs.baseX = -5.0;
        } else {
          const waterVol = new THREE.Mesh(new THREE.BoxGeometry(13.8, 2.4, 3.0), waterMat);
          waterVol.position.set(0, 1.3, 0); scene.add(waterVol);

          let hero;
          if (sceneKey === 'exp9_swimmer') {
            hero = new THREE.Group();
            const skin = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 });
            const suit = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 });
            const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.46), suit);
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), new THREE.MeshStandardMaterial({ color: '#0f294a' }));
            head.position.set(0.72, 0.04, 0);
            const isWide = options.swimmerPose === 'genis';
            const armL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.12), skin);
            const armR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.12), skin);
            if (isWide) {
              armL.position.set(0.25, 0, 0.55); armL.rotation.y = 0.7;
              armR.position.set(0.25, 0, -0.55); armR.rotation.y = -0.7;
            } else {
              armL.position.set(1.05, 0, 0.12);
              armR.position.set(1.05, 0, -0.12);
            }
            const legL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.16), skin);
            const legR = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.16), skin);
            legL.position.set(-0.92, 0, isWide ? 0.28 : 0.1);
            legR.position.set(-0.92, 0, isWide ? -0.28 : -0.1);
            hero.add(torso, head, armL, armR, legL, legR);
            hero.position.set(-5.0, 2.25, 0);
          } else if (sceneKey === 'exp7_ships' || sceneKey === 'stem3_boat') {
            hero = createHydroObject3D(options.shipType || 'ship', options.hullBow);
            hero.position.set(-5.0, 2.35, 0);
          } else {
            hero = createHydroObject3D(options.fluidShape || 'damla');
            hero.position.set(-5.0, 1.4, 0);
          }
          scene.add(hero);
          followTarget = hero;
          dynamicRefs.hero = hero;
          dynamicRefs.baseX = -5.0;

          const arrDrag = createLabeledArrow(0xdc2626, 'Su Direnci');
          const arrPull = createLabeledArrow(0x16a34a, 'Çekme / İtme');
          arrDrag.position.set(-5.0, 2.75, 0);
          arrPull.position.set(-5.0, 3.2, 0);
          scene.add(arrDrag, arrPull);
          dynamicRefs.arrFric = arrDrag;
          dynamicRefs.arrApp = arrPull;
        }

        // Su akış çizgileri
        const streamGroup = new THREE.Group();
        const lineMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.72 });
        const count = quality === 'low' ? 8 : 18;
        for (let i = 0; i < count; i++) {
          const streak = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.025, 0.025), lineMat);
          streak.position.set(-6 + (i * 1.4) % 12, 0.65 + ((i * 0.37) % 1.6), -1.1 + ((i * 0.53) % 2.2));
          streamGroup.add(streak);
        }
        streamGroup.visible = options.showStreamlines !== false;
        scene.add(streamGroup);
        dynamicRefs.streamlines = streamGroup;
        setCameraPreset('free');
        return;
      }

      if (sceneKey === 'exp10_paper' || sceneKey === 'exp11_parachute' || sceneKey === 'exp14_vacuum' || sceneKey === 'stem4_parachute' || sceneKey === 'quiz_parachute_compare' || sceneKey === 'quiz_vacuum_compare') {
        const dropH = options.dropHeight || 10;
        const worldScale = 6.5 / Math.max(3, dropH); // 10 m -> 6.5 sahne birimi yüksekliği
        dynamicRefs.worldScale = worldScale;
        dynamicRefs.dropHeight = dropH;

        // Referans kule direği
        const tower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 7.6, 0.22), new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6 }));
        tower.position.set(-3.8, 3.8, -1.2);
        scene.add(tower);

        if (sceneKey === 'exp10_paper') {
          const flatPaper = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }));
          flatPaper.position.set(-1.3, dropH * worldScale + 0.2, 0); flatPaper.castShadow = true;
          const crumpPaper = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.85 }));
          crumpPaper.position.set(1.3, dropH * worldScale + 0.2, 0); crumpPaper.castShadow = true;
          scene.add(flatPaper, crumpPaper);
          dynamicRefs.dropObjs = [flatPaper, crumpPaper];
        } else if (sceneKey === 'exp14_vacuum' || sceneKey === 'quiz_vacuum_compare') {
          const tubeMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.24, roughness: 0.08, side: THREE.DoubleSide });
          [-1.5, 1.5].forEach(function (tx) {
            const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 7.2, 24, 1, true), tubeMat);
            tube.position.set(tx, 3.6, 0); scene.add(tube);
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.16, 24), new THREE.MeshStandardMaterial({ color: '#0f294a', metalness: 0.5 }));
            cap.position.set(tx, 7.25, 0); scene.add(cap);
          });
          const ballAir = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 20), new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.9, roughness: 0.15 }));
          ballAir.position.set(-1.85, dropH * worldScale + 0.2, 0);
          const featherAir = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.18), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
          featherAir.position.set(-1.15, dropH * worldScale + 0.2, 0);

          const ballVac = ballAir.clone(); ballVac.position.set(1.15, dropH * worldScale + 0.2, 0);
          const featherVac = featherAir.clone(); featherVac.position.set(1.85, dropH * worldScale + 0.2, 0);
          scene.add(ballAir, featherAir, ballVac, featherVac);
          dynamicRefs.dropObjs = [ballAir, featherAir, ballVac, featherVac];
        } else if (options.compareThree || sceneKey === 'quiz_parachute_compare') {
          const sizes = ['kucuk', 'orta', 'buyuk'];
          const cols = ['#ef4444', '#f59e0b', '#0891b2'];
          dynamicRefs.dropObjs = [];
          sizes.forEach(function (sz, i) {
            const p = createParachute3D(sz, options.parachuteShape || 'kubbe', cols[i]);
            p.position.set((i - 1) * 2.5, dropH * worldScale + 0.2, 0);
            scene.add(p);
            dynamicRefs.dropObjs.push(p);
          });
        } else {
          const p = createParachute3D(options.parachuteSize || 'orta', options.parachuteShape || 'kubbe', '#0891b2');
          p.position.set(0, dropH * worldScale + 0.2, 0);
          scene.add(p);
          dynamicRefs.dropObjs = [p];
          followTarget = p;
        }
        setCameraPreset('side');
        return;
      }

      if (sceneKey === 'exp12_wind_tunnel' || sceneKey === 'exp13_cyclist' || sceneKey === 'stem5_car') {
        const glassMat = new THREE.MeshStandardMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.22, roughness: 0.1, side: THREE.DoubleSide });
        const tunnel = new THREE.Mesh(new THREE.BoxGeometry(12, 3.2, 3.6), glassMat);
        tunnel.position.set(0, 1.65, 0); scene.add(tunnel);

        // Dönen rüzgâr türbini fanı
        const fan = new THREE.Group();
        fan.position.set(5.6, 1.65, 0);
        for (let b = 0; b < 6; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.28), new THREE.MeshStandardMaterial({ color: '#0f294a', metalness: 0.5 }));
          blade.rotation.x = (b * Math.PI) / 3;
          fan.add(blade);
        }
        scene.add(fan);
        dynamicRefs.fan = fan;

        if (sceneKey === 'exp13_cyclist') {
          const bike = new THREE.Group();
          const frameMat = new THREE.MeshStandardMaterial({ color: '#0891b2', metalness: 0.5 });
          [-0.85, 0.85].forEach(function (wx) {
            const w = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 10, 24), new THREE.MeshStandardMaterial({ color: '#111827' }));
            w.position.set(wx, 0.5, 0); bike.add(w);
          });
          const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), frameMat);
          bar.position.set(0, 0.85, 0); bike.add(bar);
          const riderBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.34), new THREE.MeshStandardMaterial({ color: '#ef4444' }));
          const isAero = options.cyclistPose === 'egik';
          riderBody.position.set(-0.08, isAero ? 1.15 : 1.32, 0);
          riderBody.rotation.z = isAero ? -1.05 : -0.22;
          const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), new THREE.MeshStandardMaterial({ color: '#facc15' }));
          helmet.position.set(isAero ? 0.36 : 0.04, isAero ? 1.36 : 1.78, 0);
          bike.add(riderBody, helmet);
          scene.add(bike);
          dynamicRefs.hero = bike;
        } else {
          const car = createVehicle3D(options.vehicleType || 'spor_otomobil', 'yaz', options.customParts);
          car.position.set(-0.6, 0.08, 0);
          scene.add(car);
          dynamicRefs.hero = car;
        }

        const arrDrag = createLabeledArrow(0xdc2626, 'Hava Direnci');
        arrDrag.position.set(-1.5, 2.25, 0);
        scene.add(arrDrag);
        dynamicRefs.arrFric = arrDrag;

        const streamGroup = new THREE.Group();
        const lineMat = new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.65 });
        for (let i = 0; i < 20; i++) {
          const s = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.025, 0.025), lineMat);
          s.position.set(-4 + (i * 1.3) % 9, 0.5 + ((i * 0.42) % 2.1), -1.1 + ((i * 0.55) % 2.2));
          streamGroup.add(s);
        }
        streamGroup.visible = options.showStreamlines !== false;
        scene.add(streamGroup);
        dynamicRefs.streamlines = streamGroup;
        setCameraPreset('side');
        return;
      }

      if (sceneKey === 'exp15_shoes') {
        const surf = options.surfaceShoe || 'kuru_asfalt';
        const strip = new THREE.Mesh(new THREE.BoxGeometry(10, 0.18, 3.2), texLib.getSurfaceMaterial(surf, 4, 1));
        strip.position.y = 0.09; strip.receiveShadow = true; scene.add(strip);
        const shoe = new THREE.Group();
        const col = options.shoeType === 'krampon' ? '#16a34a' : (options.shoeType === 'kis_bot' ? '#92400e' : (options.shoeType === 'duz_taban' ? '#1e293b' : '#2563eb'));
        const upper = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 0.56), new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 }));
        upper.position.y = 0.34; upper.castShadow = true; shoe.add(upper);
        const sole = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.6), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 }));
        sole.position.y = 0.08; shoe.add(sole);
        if (options.shoeType === 'krampon' || options.shoeType === 'kis_bot') {
          for (let k = -0.5; k <= 0.5; k += 0.25) {
            const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.08, 8), new THREE.MeshStandardMaterial({ color: '#e2e8f0' }));
            stud.position.set(k, 0.01, 0); shoe.add(stud);
          }
        }
        shoe.position.set(0, 0.18, 0);
        scene.add(shoe);
        const dyna = createDynamometer3D();
        dyna.position.set(1.5, 0.45, 0);
        scene.add(dyna);
        dynamicRefs.hero = shoe;
        dynamicRefs.dynamometer = dyna;
        setCameraPreset('side');
        return;
      }

      if (sceneKey === 'exp16_tires' || sceneKey === 'stem1_car' || sceneKey === 'stem2_brake') {
        const roadId = options.roadCondition || (sceneKey === 'stem1_car' ? 'ahsap' : 'kuru_asfalt');
        const road = new THREE.Mesh(new THREE.BoxGeometry(46, 0.16, 4.4), texLib.getSurfaceMaterial(roadId, 16, 1));
        road.position.set(14, 0.08, 0); road.receiveShadow = true; scene.add(road);

        const car1 = createVehicle3D(options.vehicleType || 'spor_otomobil', options.tireType || 'yaz', options.customParts);
        car1.position.set(-5.0, 0.16, options.compareTire ? -1.05 : 0);
        scene.add(car1);
        dynamicRefs.cars = [car1];
        followTarget = car1;

        if (options.compareTire) {
          const car2 = createVehicle3D('akici_elektrikli', options.compareTire);
          car2.position.set(-5.0, 0.16, 1.05);
          scene.add(car2);
          dynamicRefs.cars.push(car2);
        }
        dynamicRefs.baseX = -5.0;
        setCameraPreset('free');
        return;
      }

      if (sceneKey === 'exp17_bike_brake') {
        const wheelGroup = new THREE.Group();
        const tire = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.18, 16, 40), new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88 }));
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.06, 12, 40), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85 }));
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.04, 28), new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.2 }));
        disc.rotation.x = Math.PI / 2;
        wheelGroup.add(tire, rim, disc);
        for (let s = 0; s < 12; s++) {
          const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.6, 6), new THREE.MeshStandardMaterial({ color: '#94a3b8' }));
          spoke.rotation.z = (s * Math.PI) / 12;
          wheelGroup.add(spoke);
        }
        wheelGroup.position.set(0, 1.85, 0);
        scene.add(wheelGroup);

        const padFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.09), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 }));
        const padBack = padFront.clone();
        padFront.position.set(0.55, 1.85, 0.14);
        padBack.position.set(0.55, 1.85, -0.14);
        scene.add(padFront, padBack);
        dynamicRefs.wheel = wheelGroup;
        dynamicRefs.pads = [padFront, padBack];
        dynamicRefs.disc = disc;
        setCameraPreset('free');
        return;
      }

      if (sceneKey === 'exp18_pencil') {
        const desk = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 5), texLib.getSurfaceMaterial('ahsap', 2, 2));
        desk.position.y = 0.2; scene.add(desk);
        const paperMat = new THREE.MeshStandardMaterial({ color: options.paperType === 'kaygan' ? '#f8fafc' : '#fef3c7', roughness: options.paperType === 'kaygan' ? 0.12 : 0.88 });
        const paper = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.03, 3.2), paperMat);
        paper.position.y = 0.37; scene.add(paper);
        const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.1, 8), new THREE.MeshStandardMaterial({ color: '#f59e0b' }));
        pencil.rotation.z = -0.35; pencil.position.set(0.4, 1.35, 0);
        scene.add(pencil);
        const eraser = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.38), new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.9 }));
        eraser.position.set(-1.6, 0.49, 0.9);
        scene.add(eraser);
        dynamicRefs.pencil = pencil;
        setCameraPreset('free');
        return;
      }

      if (sceneKey === 'exp19_gears') {
        function buildGear(radius, teeth, colorHex) {
          const gg = new THREE.Group();
          const mat = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.82, roughness: 0.28 });
          const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.28, 24), mat);
          cyl.rotation.x = Math.PI / 2; gg.add(cyl);
          for (let i = 0; i < teeth; i++) {
            const ang = (i * Math.PI * 2) / teeth;
            const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.28), mat);
            tooth.position.set(Math.cos(ang) * (radius + 0.08), Math.sin(ang) * (radius + 0.08), 0);
            tooth.rotation.z = ang;
            gg.add(tooth);
          }
          return gg;
        }
        const dryG1 = buildGear(1.05, 14, '#94a3b8'); dryG1.position.set(-2.5, 1.6, -0.5);
        const dryG2 = buildGear(0.75, 10, '#64748b'); dryG2.position.set(-0.68, 1.6, -0.5);
        const oilG1 = buildGear(1.05, 14, '#0284c7'); oilG1.position.set(1.5, 1.6, 0.5);
        const oilG2 = buildGear(0.75, 10, '#38bdf8'); oilG2.position.set(3.32, 1.6, 0.5);
        scene.add(dryG1, dryG2, oilG1, oilG2);
        dynamicRefs.gears = [dryG1, dryG2, oilG1, oilG2];
        setCameraPreset('side');
        return;
      }

      if (sceneKey === 'exp21_bearing') {
        const bearing = new THREE.Group();
        bearing.position.set(0, 1.9, 0);
        const outer = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.2, 16, 40), new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.88, roughness: 0.2 }));
        const inner = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.18, 16, 36), new THREE.MeshStandardMaterial({ color: '#0284c7', metalness: 0.85, roughness: 0.2 }));
        const balls = new THREE.Group();
        const ballCount = 10;
        for (let i = 0; i < ballCount; i++) {
          const ang = (i * Math.PI * 2) / ballCount;
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 20), new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.95, roughness: 0.08 }));
          b.position.set(Math.cos(ang) * 1.1, Math.sin(ang) * 1.1, 0);
          balls.add(b);
        }
        bearing.add(outer, inner, balls);
        scene.add(bearing);
        dynamicRefs.bearingOuter = outer;
        dynamicRefs.bearingInner = inner;
        dynamicRefs.bearingBalls = balls;
        setCameraPreset('free');
        return;
      }

      if (sceneKey === 'exp22_sled') {
        const slopeGroup = new THREE.Group();
        const slope = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 4.4), texLib.getSurfaceMaterial('kar', 8, 2));
        slope.rotation.z = -0.34;
        slope.position.set(0, 2.8, 0);
        slope.receiveShadow = true;
        slopeGroup.add(slope);
        scene.add(slopeGroup);

        const sled = new THREE.Group();
        const baseColor = options.sledBase === 'cilali' ? '#0891b2' : (options.sledBase === 'puruzlu' ? '#78350f' : '#dc2626');
        const runner = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.82), new THREE.MeshStandardMaterial({ color: baseColor, roughness: options.sledBase === 'cilali' ? 0.08 : 0.85 }));
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.72), texLib.getSurfaceMaterial('ahsap', 1, 1));
        seat.position.y = 0.22;
        sled.add(runner, seat);
        sled.rotation.z = -0.34;
        sled.position.set(-5.8, 5.15, 0);
        scene.add(sled);
        dynamicRefs.sled = sled;
        followTarget = sled;
        setCameraPreset('side');
        return;
      }

      if (sceneKey === 'history_1453') {
        const ground = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 6), texLib.getSurfaceMaterial('toprak', 8, 3));
        ground.position.y = 0.1; scene.add(ground);
        const shipGroup = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.75, 1.15), texLib.getSurfaceMaterial('ahsap', 2, 1));
        hull.position.y = 0.48; hull.castShadow = true; shipGroup.add(hull);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 10), texLib.getSurfaceMaterial('ahsap', 1, 1));
        mast.position.set(0.1, 1.75, 0); shipGroup.add(mast);
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.25, 1.2), new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.7 }));
        sail.position.set(0.16, 1.85, 0); shipGroup.add(sail);

        const m = options.historyMethod || 'silindir_kutuk';
        if (m === 'yagli_kalas') {
          const track = new THREE.Mesh(new THREE.BoxGeometry(16, 0.12, 1.5), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.16, metalness: 0.15 }));
          track.position.set(0, 0.24, 0); scene.add(track);
          shipGroup.position.set(-5.5, 0.30, 0);
        } else if (m === 'silindir_kutuk') {
          const track = new THREE.Mesh(new THREE.BoxGeometry(16, 0.1, 1.5), texLib.getSurfaceMaterial('ahsap', 5, 1));
          track.position.set(0, 0.22, 0); scene.add(track);
          for (let lx = -6.5; lx <= 6.5; lx += 0.9) {
            const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.45, 12), new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.5 }));
            log.rotation.x = Math.PI / 2; log.position.set(lx, 0.36, 0); scene.add(log);
          }
          shipGroup.position.set(-5.5, 0.48, 0);
        } else {
          shipGroup.position.set(-5.5, 0.20, 0);
        }
        scene.add(shipGroup);
        const dyna = createDynamometer3D();
        dyna.position.set(-3.2, 0.85, 0);
        scene.add(dyna);
        dynamicRefs.hero = shipGroup;
        dynamicRefs.dynamometer = dyna;
        dynamicRefs.baseX = -5.5;
        setCameraPreset('free');
        return;
      }

      // Varsayılan Günlük Yaşam 3B Senaryo Sahnesi
      const envStrip = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 4), texLib.getSurfaceMaterial(options.surface || 'ahsap', 6, 2));
      envStrip.position.y = 0.1; scene.add(envStrip);
      const dailyObj = options.modelKey && options.modelKey.includes('car') ? createVehicle3D('spor_otomobil')
        : (options.modelKey && (options.modelKey.includes('ship') || options.modelKey.includes('sub')) ? createHydroObject3D('ship', 'sivri')
          : (options.modelKey && options.modelKey.includes('parachute') ? createParachute3D('buyuk', 'kubbe', '#0891b2')
            : createSolidObjectMesh('ahsap_blok', texLib)));
      dailyObj.position.set(-3.5, 0.25, 0);
      scene.add(dailyObj);
      dynamicRefs.hero = dailyObj;
      dynamicRefs.baseX = -3.5;
      setCameraPreset('free');
    }

    function updateFrame(simData) {
      if (!renderer || !scene || !camera) return;
      const d = simData || {};

      if (dynamicRefs.orbitAuto && controls) {
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.9;
      } else if (controls) {
        controls.autoRotate = false;
      }

      if (dynamicRefs.block && Number.isFinite(d.x)) {
        const px = Math.min(5.6, Math.max(-5.8, (dynamicRefs.baseX || -4) + d.x));
        dynamicRefs.block.position.x = px;
        if (dynamicRefs.dynamometer) {
          dynamicRefs.dynamometer.position.x = px + 1.5;
          dynamicRefs.dynamometer.userData.setForce(d.springForce || 0, 30);
        }
        if (dynamicRefs.arrVel && dynamicRefs.arrApp && dynamicRefs.arrFric) {
          const show = d.showArrows !== false;
          dynamicRefs.arrVel.position.x = px;
          dynamicRefs.arrApp.position.x = px;
          dynamicRefs.arrFric.position.x = px;
          dynamicRefs.arrVel.userData.setValue(show ? d.v * 2.0 : 0, 'Hareket Yönü');
          dynamicRefs.arrApp.userData.setValue(show ? d.fApplied : 0, 'Uygulanan Kuvvet');
          dynamicRefs.arrFric.userData.setValue(show ? d.fFriction : 0, 'Sürtünme Kuvveti');
        }
      }

      if (dynamicRefs.laneBlocks && Array.isArray(d.lanes)) {
        d.lanes.forEach(function (ls, i) {
          const blk = dynamicRefs.laneBlocks[i];
          const arr = dynamicRefs.laneArrows[i];
          if (blk) blk.position.x = Math.min(6.6, (dynamicRefs.baseX || -6) + (ls.x || 0) * 0.45);
          if (arr && blk) {
            arr.position.x = blk.position.x;
            arr.userData.setValue(d.showArrows !== false ? ls.fFriction : 0, 'Sürtünme');
          }
        });
      }

      if (dynamicRefs.hero && Number.isFinite(d.x)) {
        const px = Math.min(5.5, (dynamicRefs.baseX || -5) + (d.x % 10.5));
        dynamicRefs.hero.position.x = px;
        if (dynamicRefs.dynamometer) {
          dynamicRefs.dynamometer.position.x = px + 2.2;
          dynamicRefs.dynamometer.userData.setForce(d.springForce || 0, 200);
        }
        if (dynamicRefs.arrFric) {
          dynamicRefs.arrFric.position.x = px;
          dynamicRefs.arrFric.userData.setValue(d.showArrows !== false ? -(d.fDrag || 0) * 0.18 : 0, d.dragLabel || 'Direnç');
        }
        if (dynamicRefs.arrApp) {
          dynamicRefs.arrApp.position.x = px;
          dynamicRefs.arrApp.userData.setValue(d.showArrows !== false ? (d.fPull || 0) * 0.18 : 0, 'Çekme / İtme');
        }
      }

      if (dynamicRefs.splitObjs && Array.isArray(d.splitStates)) {
        d.splitStates.forEach(function (st, idx) {
          const o = dynamicRefs.splitObjs[idx];
          if (o) o.position.x = Math.min(5.4, (dynamicRefs.baseX || -5) + (st.x || 0) * 0.8);
        });
      }

      if (dynamicRefs.dropObjs && Array.isArray(d.drops)) {
        const ws = dynamicRefs.worldScale || 0.65;
        d.drops.forEach(function (dr, idx) {
          const o = dynamicRefs.dropObjs[idx];
          if (!o) return;
          o.position.y = Math.max(0.18, (dr.y || 0) * ws + 0.18);
          if (o.userData && o.userData.canopyGroup) {
            const sc = 0.25 + 0.75 * (dr.parachuteOpenFraction || 1);
            o.userData.canopyGroup.scale.set(sc, 1, sc);
          }
        });
      }

      if (dynamicRefs.cars && Array.isArray(d.cars)) {
        d.cars.forEach(function (cs, idx) {
          const car = dynamicRefs.cars[idx];
          if (!car) return;
          const nx = Math.min(34, (dynamicRefs.baseX || -5) + (cs.x || 0) * 0.65);
          car.position.x = nx;
          if (car.userData.wheels) {
            car.userData.wheels.forEach(function (w) { w.rotation.z = -(cs.x || 0) * 2.2; });
          }
        });
      }

      if (dynamicRefs.wheel && Number.isFinite(d.angle)) {
        dynamicRefs.wheel.rotation.z = -d.angle;
        const clampOffset = 0.14 - Math.min(0.085, (d.leverForce || 0) * 0.0085);
        if (dynamicRefs.pads) {
          dynamicRefs.pads[0].position.z = clampOffset;
          dynamicRefs.pads[1].position.z = -clampOffset;
        }
        if (dynamicRefs.disc) {
          const heat = Math.max(0, ((d.heatLevel || 20) - 20) / 80);
          dynamicRefs.disc.material.emissive.setRGB(heat * 0.85, heat * 0.15, 0);
        }
      }

      if (dynamicRefs.gears && Number.isFinite(d.angle)) {
        dynamicRefs.gears[0].rotation.z = d.angle;
        dynamicRefs.gears[1].rotation.z = -d.angle * 1.4;
        dynamicRefs.gears[2].rotation.z = d.angle;
        dynamicRefs.gears[3].rotation.z = -d.angle * 1.4;
      }

      if (dynamicRefs.bearingInner && Number.isFinite(d.angle)) {
        dynamicRefs.bearingInner.rotation.z = -d.angle;
        if (dynamicRefs.bearingBalls) {
          dynamicRefs.bearingBalls.rotation.z = -d.angle * 0.5;
          const explode = d.explodeBearing ? 0.8 : 0;
          dynamicRefs.bearingOuter.position.z = explode;
          dynamicRefs.bearingInner.position.z = -explode;
          dynamicRefs.bearingBalls.visible = d.hasBearing !== false;
        }
      }

      if (dynamicRefs.sled && Number.isFinite(d.sledDist)) {
        const s = d.sledDist * 0.45;
        dynamicRefs.sled.position.x = -5.8 + s * Math.cos(0.34);
        dynamicRefs.sled.position.y = 5.15 - s * Math.sin(0.34);
      }

      if (dynamicRefs.fan) {
        dynamicRefs.fan.rotation.x += 0.18;
      }

      if (dynamicRefs.streamlines) {
        dynamicRefs.streamlines.visible = d.showStreamlines !== false;
        const speedMult = (d.windSpeed || d.targetSpeed || 12) * 0.014;
        dynamicRefs.streamlines.children.forEach(function (st) {
          st.position.x += (currentSceneKey === 'exp12_wind_tunnel' || currentSceneKey === 'exp13_cyclist' || currentSceneKey === 'stem5_car') ? -speedMult : speedMult;
          if (st.position.x > 6.5) st.position.x = -6.5;
          if (st.position.x < -6.5) st.position.x = 6.5;
        });
      }

      if (cameraMode === 'follow' && followTarget && controls) {
        controls.target.lerp(followTarget.position, 0.15);
      }
      if (controls) controls.update();
      renderer.render(scene, camera);
    }

    function resize() {
      if (!renderer || !camera || !containerEl) return;
      const w = containerEl.clientWidth || 800;
      const h = containerEl.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    function setQuality(q) {
      quality = q;
      applyQualitySettings();
    }

    function startRenderLoop(onTick) {
      stopRenderLoop();
      let last = performance.now();
      function loop(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        if (onTick) onTick(dt);
        animFrameId = requestAnimationFrame(loop);
      }
      animFrameId = requestAnimationFrame(loop);
    }

    function stopRenderLoop() {
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
    }

    function dispose() {
      stopRenderLoop();
      clearWorld();
      if (controls && typeof controls.dispose === 'function') controls.dispose();
      if (renderer && typeof renderer.dispose === 'function') renderer.dispose();
    }

    return {
      isWebGLAvailable: function () { return webglAvailable; },
      loadScene: loadScene,
      updateFrame: updateFrame,
      resize: resize,
      setQuality: setQuality,
      setCameraPreset: setCameraPreset,
      startRenderLoop: startRenderLoop,
      stopRenderLoop: stopRenderLoop,
      dispose: dispose
    };
  }

  root.FrictionScene3D = {
    createSceneManager: createSceneManager
  };
}(typeof self !== 'undefined' ? self : this));
