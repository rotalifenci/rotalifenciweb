/**
 * ROTALI FENCİ – 3B YAŞAM LABORATUVARI UYGULAMA DENETLEYİCİSİ
 * 5 modül, 5 ortak sekme, öğretmen/öğrenci modu, tüm etkileşimli deneyler, grafikler ve yerel ilerleme.
 */
(function () {
  'use strict';

  const core = window.YasamViewerCore;
  const assess = window.YasamAssessments;

  const app = {
    viewer: null,
    activeModuleId: null,
    activeSubmodelId: null,
    activeTab: 'explore',
    teacherMode: false,
    revealAnswers: false,
    clipActive: false,
    explodeActive: false,
    progress: assess.loadProgress(),
    selectedVennChip: null,
    vennPlacements: {},
    orderCurrent: {},
    matchSelectedLeft: null,
    matchSolved: {}
  };

  function el(id) { return document.getElementById(id); }

  function updateStagePill(p) {
    const mod = core.getModule(app.activeModuleId);
    if (!mod) return;
    const sub = mod.submodels.find((s) => s.id === app.activeSubmodelId);
    const stages = (sub && sub.stages) ? sub.stages : ['Aşama 1'];
    const idx = Math.min(stages.length - 1, Math.floor(p * stages.length));
    const pill = el('yl-stage-pill');
    if (pill) pill.textContent = stages[idx];
    const tl = el('yl-timeline');
    if (tl && document.activeElement !== tl) tl.value = Math.round(p * 100);
  }

  function showLoader(pct, callback) {
    const loader = el('yl-loader');
    const fill = el('yl-loader-fill');
    if (!loader || !fill) { if (callback) callback(); return; }
    loader.classList.remove('hidden');
    fill.style.width = Math.min(100, pct) + '%';
    setTimeout(() => {
      fill.style.width = '100%';
      if (callback) callback();
      setTimeout(() => loader.classList.add('hidden'), 140);
    }, 60);
  }

  function ensureViewer() {
    if (app.viewer) return app.viewer;
    app.viewer = core.createViewer(el('yl-webgl-container'), {
      quality: el('yl-quality').value || 'medium',
      onSelectPart: (meta) => {
        const box = el('yl-part-callout');
        if (!meta) { box.classList.add('hidden'); return; }
        el('yl-callout-name').textContent = meta.label || 'Yapı';
        el('yl-callout-desc').textContent = meta.desc || '';
        box.classList.remove('hidden');
      },
      onProgress: (p) => updateStagePill(p)
    });
    app.viewer.init();
    return app.viewer;
  }

  function renderNavAndHome() {
    const mods = core.getModules();
    const nav = el('yl-module-nav');
    nav.innerHTML = `<button type="button" class="yl-mod-pill ${!app.activeModuleId ? 'active' : ''}" data-go-home="1"><i class="fa-solid fa-house"></i> Ana Ekran</button>` +
      mods.map((m) => `<button type="button" class="yl-mod-pill ${app.activeModuleId === m.id ? 'active' : ''}" data-mod="${m.id}"><i class="${m.icon}"></i><span>${m.num}. ${m.shortTitle}</span><span class="yl-badge-code">${m.code}</span></button>`).join('');

    nav.querySelector('[data-go-home]').onclick = () => showHome();
    nav.querySelectorAll('[data-mod]').forEach((b) => {
      b.onclick = () => openModule(b.getAttribute('data-mod'));
    });

    const visitedCount = Object.keys(app.progress.visitedModules || {}).length;
    el('yl-home-progress').innerHTML = `<i class="fa-solid fa-trophy" style="color:#fde68a"></i> İncelenen Modül: ${visitedCount}/5<br><span style="font-size:.68rem;font-weight:700;opacity:.9;">Kayıt: Yerel (hesap gerekmez)</span>`;

    const grid = el('yl-home-grid');
    grid.innerHTML = mods.map((m) => {
      const score = app.progress.quizScores && app.progress.quizScores[m.id];
      return `
        <button type="button" class="yl-home-card" data-open-mod="${m.id}">
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
              <div class="yl-home-icon" style="background:${m.color}"><i class="${m.icon}"></i></div>
              <span style="font-size:.68rem;font-weight:900;background:#e0f2fe;color:#0369a1;padding:3px 8px;border-radius:8px;">${m.code}</span>
            </div>
            <h3 style="margin:0 0 6px;font-size:1rem;font-weight:900;">${m.num}. ${m.title}</h3>
            <p style="margin:0;font-size:.77rem;color:var(--yl-text-muted);line-height:1.45;">${m.desc}</p>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding-top:8px;border-top:1px solid var(--yl-border);font-size:.74rem;font-weight:800;color:var(--yl-navy);">
            <span>${score != null ? `Test: %${score}` : 'Başlamak için tıkla'}</span>
            <span>Modüle Gir →</span>
          </div>
        </button>`;
    }).join('');
    grid.querySelectorAll('[data-open-mod]').forEach((b) => {
      b.onclick = () => openModule(b.getAttribute('data-open-mod'));
    });
  }

  function showHome() {
    app.activeModuleId = null;
    el('yl-home-view').style.display = 'block';
    el('yl-workspace').style.display = 'none';
    renderNavAndHome();
  }

  function openModule(modId, forcedSub = null, forcedTab = null) {
    const mod = core.getModule(modId);
    if (!mod) return;
    app.activeModuleId = modId;
    app.activeSubmodelId = forcedSub || mod.defaultSubmodel;
    app.activeTab = forcedTab || 'explore';
    app.progress.visitedModules[modId] = true;
    assess.saveProgress(app.progress);

    el('yl-home-view').style.display = 'none';
    el('yl-workspace').style.display = '';
    renderNavAndHome();
    syncSubtabs();

    const viewer = ensureViewer();
    setTimeout(() => viewer.resize(), 40);
    loadActiveSubmodel();
    renderSidePanel();
  }

  function loadActiveSubmodel() {
    const mod = core.getModule(app.activeModuleId);
    if (!mod || !app.viewer) return;
    const sub = mod.submodels.find((s) => s.id === app.activeSubmodelId) || mod.submodels[0];
    el('yl-stage-title').innerHTML = `<i class="${mod.icon}" style="color:#0284c7"></i> ${mod.num}. ${sub.label} <span style="font-size:.66rem;color:#64748b;">(${mod.code})</span>`;
    app.clipActive = false; app.explodeActive = false;
    el('yl-clip-btn').classList.remove('active');
    el('yl-explode-btn').classList.remove('active');
    app.viewer.setClipping(false, 5);
    app.viewer.setExplode(0);

    showLoader(35, () => {
      mod.loadModel(app.viewer, sub.id);
      app.viewer.setProgress(0);
      updateStagePill(0);
      renderStageExtras();
    });
  }

  function renderStageExtras() {
    const box = el('yl-stage-extra-actions');
    if (!box) return;
    if (app.activeModuleId === 'mod2' && app.activeSubmodelId === 'flower') {
      const mod = core.getModule('mod2');
      box.innerHTML = `<select id="yl-flower-mode-sel" class="yl-select" style="width:auto;padding:4px 8px;font-size:.7rem;">${mod.flowerModes.map((fm) => `<option value="${fm.id}" ${mod.state.flowerMode === fm.id ? 'selected' : ''}>${fm.label}</option>`).join('')}</select>`;
      el('yl-flower-mode-sel').onchange = (e) => {
        mod.applyFlowerMode(app.viewer, e.target.value);
      };
    } else if (app.activeModuleId === 'mod2' && app.activeSubmodelId === 'pollination_bee') {
      box.innerHTML = `<button type="button" class="yl-ctrl-btn primary" id="yl-send-bee"><i class="fa-solid fa-bug"></i> Arıyı Diğer Çiçeğe Gönder</button>`;
      el('yl-send-bee').onclick = () => {
        const mod = core.getModule('mod2');
        mod.state.beeSent = true;
        app.viewer.setProgress(0.2);
        app.viewer.setPlaying(true);
      };
    } else {
      box.innerHTML = '';
    }
  }

  function syncSubtabs() {
    el('yl-subtabs').querySelectorAll('.yl-subtab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === app.activeTab);
    });
  }

  function renderSubmodelSelector(mod) {
    return `
      <div class="yl-box">
        <h4 class="yl-box-title"><i class="fa-solid fa-layer-group"></i> 3B Model / Senaryo Seç</h4>
        <div class="yl-opt-grid">
          ${mod.submodels.map((s) => `<button type="button" class="yl-opt-btn ${app.activeSubmodelId === s.id ? 'active' : ''}" data-sub="${s.id}">${s.label}</button>`).join('')}
        </div>
      </div>
    `;
  }

  function bindSubmodelSelector(body) {
    body.querySelectorAll('[data-sub]').forEach((b) => {
      b.onclick = () => {
        const sid = b.getAttribute('data-sub');
        if (app.activeModuleId === 'mod3') {
          core.getModule('mod3').applyPreset(sid);
        }
        app.activeSubmodelId = sid;
        loadActiveSubmodel();
        renderSidePanel();
      };
    });
  }

  function renderMod2Special(body, mod) {
    if (app.activeSubmodelId === 'pollination_wind') {
      body.insertAdjacentHTML('beforeend', `
        <div class="yl-box">
          <h4 class="yl-box-title"><i class="fa-solid fa-wind"></i> Rüzgâr Kontrolleri</h4>
          <label class="yl-slider-grp" style="width:100%;justify-content:space-between;margin-bottom:6px;">Şiddet <input type="range" id="yl-wind-spd" min="0.4" max="2.5" step="0.1" value="${mod.state.windSpeed}" style="width:140px;" /></label>
          <div style="display:flex;gap:6px;"><button type="button" class="yl-opt-btn ${mod.state.windDir === 1 ? 'active' : ''}" id="yl-wd-r">Sağa →</button><button type="button" class="yl-opt-btn ${mod.state.windDir === -1 ? 'active' : ''}" id="yl-wd-l">← Sola</button></div>
        </div>
        <div class="yl-alert yl-alert-warn">Tozlaşma ≠ Döllenme! Polenlerin taşınması tozlaşmadır.</div>`);
      el('yl-wind-spd').oninput = (e) => { mod.state.windSpeed = Number(e.target.value); };
      el('yl-wd-r').onclick = () => { mod.state.windDir = 1; renderSidePanel(); };
      el('yl-wd-l').onclick = () => { mod.state.windDir = -1; renderSidePanel(); };
    }
    if (app.activeSubmodelId === 'greenhouse') {
      const day = mod.state.greenhouseDay;
      const rows = mod.state.plants.map((p) => {
        const h = mod.computePlantHealth(p, day);
        return `<tr><td><b>${p.name}</b></td><td>${h.heightCm} cm</td><td>${h.leaves}</td><td>${h.hasFlower ? 'Var' : 'Yok'}</td><td>${h.hasFruit ? 'Var' : 'Yok'}</td></tr>`;
      }).join('');
      const controls = mod.state.plants.map((p, i) => `
        <div style="border-top:1px solid var(--yl-border);padding-top:6px;margin-top:6px;">
          <div style="font-size:.73rem;font-weight:900;color:var(--yl-navy);margin-bottom:4px;">${p.name}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
            <select class="yl-select" data-gh="${i}" data-k="water"><option value="az" ${p.water === 'az' ? 'selected' : ''}>Su: Az</option><option value="yeterli" ${p.water === 'yeterli' ? 'selected' : ''}>Su: Yeterli</option><option value="asiri" ${p.water === 'asiri' ? 'selected' : ''}>Su: Aşırı</option></select>
            <select class="yl-select" data-gh="${i}" data-k="light"><option value="az" ${p.light === 'az' ? 'selected' : ''}>Işık: Az</option><option value="yeterli" ${p.light === 'yeterli' ? 'selected' : ''}>Işık: Yeterli</option></select>
            <select class="yl-select" data-gh="${i}" data-k="temp"><option value="dusuk" ${p.temp === 'dusuk' ? 'selected' : ''}>Sıcaklık: Düşük</option><option value="uygun" ${p.temp === 'uygun' ? 'selected' : ''}>Sıcaklık: Uygun</option><option value="yuksek" ${p.temp === 'yuksek' ? 'selected' : ''}>Sıcaklık: Yüksek</option></select>
            <select class="yl-select" data-gh="${i}" data-k="mineral"><option value="eksik" ${p.mineral === 'eksik' ? 'selected' : ''}>Mineral: Eksik</option><option value="yeterli" ${p.mineral === 'yeterli' ? 'selected' : ''}>Mineral: Yeterli</option></select>
            <select class="yl-select" data-gh="${i}" data-k="co2"><option value="dusuk" ${p.co2 === 'dusuk' ? 'selected' : ''}>CO₂: Düşük</option><option value="normal" ${p.co2 === 'normal' ? 'selected' : ''}>CO₂: Normal</option><option value="yuksek" ${p.co2 === 'yuksek' ? 'selected' : ''}>CO₂: Yüksek</option></select>
            <select class="yl-select" data-gh="${i}" data-k="soil"><option value="fakir" ${p.soil === 'fakir' ? 'selected' : ''}>Toprak: Fakir</option><option value="verimli" ${p.soil === 'verimli' ? 'selected' : ''}>Toprak: Verimli</option></select>
          </div>
        </div>
      `).join('');
      body.insertAdjacentHTML('beforeend', `
        <div class="yl-box">
          <h4 class="yl-box-title"><i class="fa-solid fa-sun-plant-wilt"></i> Sanal Sera · ${day}. Gün</h4>
          <label class="yl-slider-grp" style="width:100%;justify-content:space-between;margin-bottom:6px;">Gün (1–21) <input type="range" id="yl-gh-day" min="1" max="21" value="${day}" style="width:150px;" /></label>
          <div class="yl-table-wrap"><table class="yl-table"><tr><th>Bitki</th><th>Boy</th><th>Yaprak</th><th>Çiçek</th><th>Meyve</th></tr>${rows}</table></div>
          ${controls}
        </div>`);
      el('yl-gh-day').oninput = (e) => { mod.state.greenhouseDay = Number(e.target.value); mod.loadModel(app.viewer, 'greenhouse'); renderSidePanel(); };
      body.querySelectorAll('[data-gh]').forEach((sel) => {
        sel.onchange = () => {
          mod.state.plants[Number(sel.getAttribute('data-gh'))][sel.getAttribute('data-k')] = sel.value;
          mod.loadModel(app.viewer, 'greenhouse');
          renderSidePanel();
        };
      });
    }
  }

  function renderMod3Lab(body, mod) {
    const warn = mod.detectMultiVariableWarning();
    const active = mod.state.setups.slice(0, mod.state.activeCount);
    const rows = active.map((c) => {
      const r = mod.simulateSetupAtDay(c, mod.state.day);
      return `<tr><td><b>${c.id}</b></td><td>${c.count}</td><td>${r.germ}</td><td><b>%${r.pct}</b></td><td>${r.avgRoot} cm</td><td>${r.avgShoot} cm</td></tr>`;
    }).join('');
    const setupCards = active.map((c, i) => `
      <div class="yl-box" style="padding:8px;">
        <div style="font-size:.73rem;font-weight:900;color:var(--yl-navy);margin-bottom:4px;">${c.name}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
          <select class="yl-select" data-g3="${i}" data-k="seed"><option value="fasulye" ${c.seed === 'fasulye' ? 'selected' : ''}>Fasulye</option><option value="nohut" ${c.seed === 'nohut' ? 'selected' : ''}>Nohut</option><option value="mercimek" ${c.seed === 'mercimek' ? 'selected' : ''}>Mercimek</option></select>
          <select class="yl-select" data-g3="${i}" data-k="count">${[1, 3, 5, 8, 10].map((n) => `<option value="${n}" ${Number(c.count) === n ? 'selected' : ''}>${n} tohum</option>`).join('')}</select>
          <select class="yl-select" data-g3="${i}" data-k="water"><option value="susuz" ${c.water === 'susuz' ? 'selected' : ''}>Su: Susuz</option><option value="yeterli" ${c.water === 'yeterli' ? 'selected' : ''}>Su: Yeterli</option><option value="asiri" ${c.water === 'asiri' ? 'selected' : ''}>Su: Aşırı</option></select>
          <select class="yl-select" data-g3="${i}" data-k="temp"><option value="dusuk" ${c.temp === 'dusuk' ? 'selected' : ''}>Sıcaklık: 4 °C</option><option value="uygun" ${c.temp === 'uygun' ? 'selected' : ''}>Sıcaklık: 23 °C</option><option value="yuksek" ${c.temp === 'yuksek' ? 'selected' : ''}>Sıcaklık: 45 °C</option></select>
          <select class="yl-select" data-g3="${i}" data-k="oxygen"><option value="yeterli" ${c.oxygen === 'yeterli' ? 'selected' : ''}>O₂: Yeterli (sanal)</option><option value="yetersiz" ${c.oxygen === 'yetersiz' ? 'selected' : ''}>O₂: Yetersiz (sanal)</option></select>
          <select class="yl-select" data-g3="${i}" data-k="light"><option value="aydinlik" ${c.light === 'aydinlik' ? 'selected' : ''}>Aydınlık</option><option value="karanlik" ${c.light === 'karanlik' ? 'selected' : ''}>Karanlık</option></select>
          <select class="yl-select" data-g3="${i}" data-k="medium" style="grid-column:span 2;"><option value="pamuk" ${c.medium === 'pamuk' ? 'selected' : ''}>Ortam: Pamuk</option><option value="toprak" ${c.medium === 'toprak' ? 'selected' : ''}>Ortam: Toprak</option></select>
        </div>
      </div>
    `).join('');

    body.insertAdjacentHTML('beforeend', `
      ${warn ? `<div class="yl-alert yl-alert-warn" id="yl-multivar-warn">${warn}</div>` : `<div class="yl-alert yl-alert-ok">Kontrollü deney uygun: Tek bağımsız değişken karşılaştırılıyor.</div>`}
      <div class="yl-box">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
          <h4 class="yl-box-title" style="margin:0;"><i class="fa-solid fa-calendar-day"></i> Deney Süresi: ${mod.state.day}. Gün</h4>
          <select id="yl-g3-count" class="yl-select" style="width:auto;padding:3px 7px;font-size:.7rem;">
            <option value="2" ${mod.state.activeCount === 2 ? 'selected' : ''}>2 Düzenek</option>
            <option value="3" ${mod.state.activeCount === 3 ? 'selected' : ''}>3 Düzenek</option>
            <option value="4" ${mod.state.activeCount === 4 ? 'selected' : ''}>4 Düzenek</option>
          </select>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button type="button" class="yl-ctrl-btn" id="yl-g3-prev">◀ Önceki gün</button>
          <input type="range" id="yl-g3-day" min="0" max="14" value="${mod.state.day}" style="flex:1;accent-color:#059669;" />
          <button type="button" class="yl-ctrl-btn" id="yl-g3-next">Sonraki gün ▶</button>
        </div>
      </div>
      ${setupCards}
      <div class="yl-box">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
          <h4 class="yl-box-title" style="margin:0;"><i class="fa-solid fa-table"></i> Temsili Simülasyon Verileri</h4>
          <div style="display:flex;gap:4px;">
            <button type="button" class="yl-ctrl-btn ${mod.state.chartType === 'line' ? 'active' : ''}" id="yl-ch-line">Çizgi</button>
            <button type="button" class="yl-ctrl-btn ${mod.state.chartType === 'bar' ? 'active' : ''}" id="yl-ch-bar">Sütun</button>
          </div>
        </div>
        <div class="yl-table-wrap" style="margin-bottom:8px;"><table class="yl-table"><tr><th>Kap</th><th>Tohum</th><th>Çimlenen</th><th>Oran</th><th>Kök</th><th>Sürgün</th></tr>${rows}</table></div>
        ${mod.renderChartsSvg()}
      </div>
      <div class="yl-box">
        <h4 class="yl-box-title"><i class="fa-solid fa-file-pen"></i> Deney Raporu (Yazdır / PDF Kaydet)</h4>
        <div style="display:grid;gap:5px;">
          <input class="yl-input" id="yl-rep-q" placeholder="Araştırma sorusu" value="${mod.state.report.question}" />
          <input class="yl-input" id="yl-rep-h" placeholder="Hipotezim" value="${mod.state.report.hypothesis}" />
          <input class="yl-input" id="yl-rep-ind" placeholder="Bağımsız değişken" value="${mod.state.report.independent}" />
          <input class="yl-input" id="yl-rep-dep" placeholder="Bağımlı değişken" value="${mod.state.report.dependent}" />
          <input class="yl-input" id="yl-rep-ctrl" placeholder="Kontrol edilen değişkenler" value="${mod.state.report.controlled}" />
          <textarea class="yl-textarea" id="yl-rep-res" placeholder="Deney sonuçlarım ve gözlemlerim…">${mod.state.report.results}</textarea>
          <textarea class="yl-textarea" id="yl-rep-con" placeholder="Bilimsel çıkarımım…">${mod.state.report.conclusion}</textarea>
          <select class="yl-select" id="yl-rep-stat"><option value="Desteklendi" ${mod.state.report.hypStatus === 'Desteklendi' ? 'selected' : ''}>Hipotezim desteklendi</option><option value="Desteklenmedi" ${mod.state.report.hypStatus === 'Desteklenmedi' ? 'selected' : ''}>Hipotezim desteklenmedi</option><option value="Kısmen Desteklendi" ${mod.state.report.hypStatus === 'Kısmen Desteklendi' ? 'selected' : ''}>Kısmen desteklendi</option></select>
          <button type="button" class="yl-ctrl-btn primary" id="yl-print-btn" style="justify-content:center;padding:8px;"><i class="fa-solid fa-print"></i> Deney Raporunu Yazdır / PDF Kaydet</button>
        </div>
      </div>`);

    el('yl-g3-count').onchange = (e) => { mod.state.activeCount = Number(e.target.value); mod.loadModel(app.viewer); renderSidePanel(); };
    el('yl-g3-prev').onclick = () => { mod.state.day = Math.max(0, mod.state.day - 1); mod.loadModel(app.viewer); renderSidePanel(); };
    el('yl-g3-next').onclick = () => { mod.state.day = Math.min(14, mod.state.day + 1); mod.loadModel(app.viewer); renderSidePanel(); };
    el('yl-g3-day').oninput = (e) => { mod.state.day = Number(e.target.value); mod.loadModel(app.viewer); renderSidePanel(); };
    el('yl-ch-line').onclick = () => { mod.state.chartType = 'line'; renderSidePanel(); };
    el('yl-ch-bar').onclick = () => { mod.state.chartType = 'bar'; renderSidePanel(); };
    body.querySelectorAll('[data-g3]').forEach((sel) => {
      sel.onchange = () => {
        const idx = Number(sel.getAttribute('data-g3'));
        const k = sel.getAttribute('data-k');
        mod.state.setups[idx][k] = k === 'count' ? Number(sel.value) : sel.value;
        mod.loadModel(app.viewer);
        renderSidePanel();
      };
    });
    const syncRep = () => {
      mod.state.report.question = el('yl-rep-q').value;
      mod.state.report.hypothesis = el('yl-rep-h').value;
      mod.state.report.independent = el('yl-rep-ind').value;
      mod.state.report.dependent = el('yl-rep-dep').value;
      mod.state.report.controlled = el('yl-rep-ctrl').value;
      mod.state.report.results = el('yl-rep-res').value;
      mod.state.report.conclusion = el('yl-rep-con').value;
      mod.state.report.hypStatus = el('yl-rep-stat').value;
    };
    ['yl-rep-q', 'yl-rep-h', 'yl-rep-ind', 'yl-rep-dep', 'yl-rep-ctrl', 'yl-rep-res', 'yl-rep-con', 'yl-rep-stat'].forEach((id) => {
      el(id).addEventListener('change', syncRep);
    });
    el('yl-print-btn').onclick = () => {
      syncRep();
      el('yl-print-report').innerHTML = mod.buildPrintableReportHtml();
      window.print();
    };
  }

  function renderMod4Growth(body, mod) {
    if (app.activeSubmodelId !== 'growth_sim') return;
    const r = mod.evaluateGrowth();
    body.insertAdjacentHTML('beforeend', `
      <div class="yl-box">
        <h4 class="yl-box-title"><i class="fa-solid fa-heart"></i> Hayvanlarda Gelişim Gözlem Simülasyonu</h4>
        <div class="yl-alert ${r.score >= 85 ? 'yl-alert-ok' : 'yl-alert-warn'}" style="margin-bottom:8px;"><b>${r.label}</b> — Gözlem Skoru: ${r.score}/100</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
          <select class="yl-select" data-g4="nutrition"><option value="yeterli" ${mod.state.nutrition === 'yeterli' ? 'selected' : ''}>Beslenme: Yeterli</option><option value="yetersiz" ${mod.state.nutrition === 'yetersiz' ? 'selected' : ''}>Beslenme: Yetersiz</option></select>
          <select class="yl-select" data-g4="water"><option value="yeterli" ${mod.state.water === 'yeterli' ? 'selected' : ''}>Su: Yeterli</option><option value="yetersiz" ${mod.state.water === 'yetersiz' ? 'selected' : ''}>Su: Yetersiz</option></select>
          <select class="yl-select" data-g4="temp"><option value="uygun" ${mod.state.temp === 'uygun' ? 'selected' : ''}>Sıcaklık: Uygun</option><option value="uygun_degil" ${mod.state.temp === 'uygun_degil' ? 'selected' : ''}>Sıcaklık: Uygun Değil</option></select>
          <select class="yl-select" data-g4="habitat"><option value="temiz" ${mod.state.habitat === 'temiz' ? 'selected' : ''}>Yaşam Alanı: Temiz</option><option value="dusuk" ${mod.state.habitat === 'dusuk' ? 'selected' : ''}>Yaşam Alanı: Düşük Kalite</option></select>
          <select class="yl-select" data-g4="pollution"><option value="yok" ${mod.state.pollution === 'yok' ? 'selected' : ''}>Çevre Kirliliği: Yok</option><option value="var" ${mod.state.pollution === 'var' ? 'selected' : ''}>Çevre Kirliliği: Var</option></select>
          <select class="yl-select" data-g4="care"><option value="var" ${mod.state.care === 'var' ? 'selected' : ''}>Yavru Bakımı: Var</option><option value="yok" ${mod.state.care === 'yok' ? 'selected' : ''}>Yavru Bakımı: Yok</option></select>
        </div>
      </div>`);
    body.querySelectorAll('[data-g4]').forEach((s) => {
      s.onchange = () => { mod.state[s.getAttribute('data-g4')] = s.value; mod.loadModel(app.viewer, 'growth_sim'); renderSidePanel(); };
    });
  }

  function renderVennActivity(body, mod) {
    const items = mod.vennItems || [];
    const pool = items.filter((it) => !app.vennPlacements[it.id]);
    const zoneHtml = (z, title) => `
      <div class="yl-venn-zone" data-zone="${z}">
        <h5>${title}</h5>
        ${items.filter((it) => app.vennPlacements[it.id] === z).map((it) => {
          const ok = it.ans === z;
          return `<div class="yl-drag-chip ${ok ? 'ok' : 'err'}" data-return="${it.id}">${it.text}</div>`;
        }).join('')}
      </div>`;
    body.insertAdjacentHTML('beforeend', `
      <div class="yl-box">
        <h4 class="yl-box-title"><i class="fa-solid fa-diagram-project"></i> Etkileşimli Venn Şeması (Sürükle veya Tıkla)</h4>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
          ${pool.map((it) => `<div draggable="true" class="yl-drag-chip ${app.selectedVennChip === it.id ? 'selected' : ''}" data-chip="${it.id}">${it.text}</div>`).join('') || '<span style="font-size:.73rem;color:#059669;font-weight:800;">Tüm maddeler yerleştirildi!</span>'}
        </div>
        <div class="yl-venn-zones">
          ${zoneHtml('sexual', 'Yalnızca Eşeyli')}
          ${zoneHtml('both', 'Ortak Özellik')}
          ${zoneHtml('asexual', 'Yalnızca Eşeysiz')}
        </div>
        <div id="yl-venn-fb" style="margin-top:7px;"></div>
      </div>`);

    const place = (chipId, zone) => {
      const item = items.find((i) => i.id === chipId);
      if (!item) return;
      app.vennPlacements[chipId] = zone;
      app.selectedVennChip = null;
      renderSidePanel();
      const fb = el('yl-venn-fb');
      if (fb) fb.innerHTML = `<div class="yl-alert ${item.ans === zone ? 'yl-alert-ok' : 'yl-alert-err'}">${item.ans === zone ? '✅ Doğru! ' : '❌ Tekrar düşün: '}${item.exp}</div>`;
    };
    body.querySelectorAll('[data-chip]').forEach((ch) => {
      ch.onclick = () => { app.selectedVennChip = ch.getAttribute('data-chip'); renderSidePanel(); };
      ch.ondragstart = (e) => e.dataTransfer.setData('text/plain', ch.getAttribute('data-chip'));
    });
    body.querySelectorAll('[data-zone]').forEach((zn) => {
      zn.ondragover = (e) => { e.preventDefault(); zn.classList.add('drag-over'); };
      zn.ondragleave = () => zn.classList.remove('drag-over');
      zn.ondrop = (e) => { e.preventDefault(); place(e.dataTransfer.getData('text/plain'), zn.getAttribute('data-zone')); };
      zn.onclick = () => { if (app.selectedVennChip) place(app.selectedVennChip, zn.getAttribute('data-zone')); };
    });
    body.querySelectorAll('[data-return]').forEach((r) => {
      r.onclick = (e) => { e.stopPropagation(); delete app.vennPlacements[r.getAttribute('data-return')]; renderSidePanel(); };
    });
  }

  function renderMatchActivity(body, modId) {
    const data = assess.MATCH_ACTIVITIES[modId];
    if (!data) return;
    if (!app.matchSolved[modId]) app.matchSolved[modId] = {};
    const solved = app.matchSolved[modId];
    body.insertAdjacentHTML('beforeend', `
      <div class="yl-box">
        <h4 class="yl-box-title"><i class="fa-solid fa-link"></i> ${data.title}</h4>
        <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:6px;">
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${data.pairs.map((p) => `<button type="button" class="yl-opt-btn ${solved[p.left] ? 'active' : (app.matchSelectedLeft === p.left ? 'active' : '')}" style="${solved[p.left] ? 'background:#059669;border-color:#047857;' : ''}" data-ml="${p.left}">${p.left}</button>`).join('')}
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${data.pairs.slice().reverse().map((p) => `<button type="button" class="yl-opt-btn" style="text-align:left;${solved[p.left] ? 'background:#d1fae5;color:#065f46;border-color:#10b981;' : ''}" data-mr="${p.left}">${p.right}</button>`).join('')}
          </div>
        </div>
        <div id="yl-match-fb" style="margin-top:6px;font-size:.73rem;font-weight:700;"></div>
      </div>`);
    body.querySelectorAll('[data-ml]').forEach((b) => {
      b.onclick = () => { app.matchSelectedLeft = b.getAttribute('data-ml'); renderSidePanel(); };
    });
    body.querySelectorAll('[data-mr]').forEach((b) => {
      b.onclick = () => {
        if (!app.matchSelectedLeft) { el('yl-match-fb').textContent = 'Önce soldan bir yapı seç.'; return; }
        const target = b.getAttribute('data-mr');
        if (target === app.matchSelectedLeft) {
          solved[target] = true; app.matchSelectedLeft = null; renderSidePanel();
          el('yl-match-fb').innerHTML = '<span style="color:#059669;">✅ Doğru eşleştirme!</span>';
        } else {
          el('yl-match-fb').innerHTML = '<span style="color:#dc2626;">❌ Bu görev başka bir yapıya aittir, tekrar dene.</span>';
        }
      };
    });
  }

  function renderOrderActivity(body, modId) {
    const data = assess.ORDER_ACTIVITIES[modId];
    if (!data) return;
    if (!app.orderCurrent[modId]) {
      app.orderCurrent[modId] = [data.correct[2], data.correct[0], data.correct[4], data.correct[1], data.correct[5], data.correct[3]];
    }
    const cur = app.orderCurrent[modId];
    body.insertAdjacentHTML('beforeend', `
      <div class="yl-box">
        <h4 class="yl-box-title"><i class="fa-solid fa-arrow-down-1-9"></i> ${data.title}</h4>
        <div style="display:flex;flex-direction:column;gap:4px;">
          ${cur.map((item, i) => `
            <div style="display:flex;align-items:center;gap:5px;background:var(--yl-surface);border:1px solid var(--yl-border);padding:5px 8px;border-radius:9px;font-size:.73rem;font-weight:700;">
              <span style="min-width:18px;color:var(--yl-navy);">${i + 1}.</span>
              <span style="flex:1;">${item}</span>
              <button type="button" class="yl-ctrl-btn" data-oup="${i}" ${i === 0 ? 'disabled' : ''}>▲</button>
              <button type="button" class="yl-ctrl-btn" data-odn="${i}" ${i === cur.length - 1 ? 'disabled' : ''}>▼</button>
            </div>`).join('')}
        </div>
        <button type="button" class="yl-ctrl-btn primary" id="yl-ord-check" style="margin-top:7px;">Sıralamayı Kontrol Et</button>
        <div id="yl-ord-fb" style="margin-top:6px;"></div>
      </div>`);
    body.querySelectorAll('[data-oup]').forEach((b) => {
      b.onclick = () => { const i = Number(b.getAttribute('data-oup')); if (i > 0) { [cur[i - 1], cur[i]] = [cur[i], cur[i - 1]]; renderSidePanel(); } };
    });
    body.querySelectorAll('[data-odn]').forEach((b) => {
      b.onclick = () => { const i = Number(b.getAttribute('data-odn')); if (i < cur.length - 1) { [cur[i], cur[i + 1]] = [cur[i + 1], cur[i]]; renderSidePanel(); } };
    });
    el('yl-ord-check').onclick = () => {
      const ok = cur.every((v, idx) => v === data.correct[idx]);
      el('yl-ord-fb').innerHTML = `<div class="yl-alert ${ok ? 'yl-alert-ok' : 'yl-alert-warn'}">${ok ? '✅ Harika! Tüm aşamalar doğru sırada.' : '❌ Sıra henüz doğru değil. Doğru başlangıç: ' + data.correct[0] + ' → ' + data.correct[1] + ' …'}</div>`;
    };
  }

  function renderQuiz(body, modId) {
    const qs = assess.QUIZ_BANK[modId] || [];
    let answered = 0, correct = 0;
    body.innerHTML = qs.map((q, qi) => `
      <div class="yl-box" data-qbox="${qi}">
        <div style="font-size:.66rem;font-weight:900;color:#0284c7;margin-bottom:3px;">${q.code} · ${q.type === 'tf' ? 'Doğru / Yanlış' : 'Çoktan Seçmeli'}</div>
        <div style="font-size:.78rem;font-weight:800;margin-bottom:7px;line-height:1.4;">${qi + 1}. ${q.q}</div>
        <div style="display:grid;gap:5px;">
          ${(q.type === 'tf' ? ['Doğru', 'Yanlış'] : q.opts).map((opt, oi) => {
            const isCorrect = q.type === 'tf' ? ((oi === 0) === q.ans) : (oi === q.ans);
            const hl = (app.teacherMode && app.revealAnswers && isCorrect) ? 'border-color:#059669;background:#d1fae5;color:#065f46;' : '';
            return `<button type="button" class="yl-opt-btn" style="text-align:left;${hl}" data-qi="${qi}" data-oi="${oi}">${q.type === 'mc' ? String.fromCharCode(65 + oi) + ') ' : ''}${opt}</button>`;
          }).join('')}
        </div>
        <div class="yl-qfb" id="yl-qfb-${qi}" style="margin-top:6px;"></div>
      </div>`).join('') + `<div class="yl-alert yl-alert-info" id="yl-qscore">Soruları cevaplayarak ilerlemeni kaydet!</div>`;

    body.querySelectorAll('[data-qi]').forEach((btn) => {
      btn.onclick = () => {
        const qi = Number(btn.getAttribute('data-qi'));
        const oi = Number(btn.getAttribute('data-oi'));
        const q = qs[qi];
        const isCorrect = q.type === 'tf' ? ((oi === 0) === q.ans) : (oi === q.ans);
        const fb = el('yl-qfb-' + qi);
        if (!fb.dataset.done) { answered++; if (isCorrect) correct++; fb.dataset.done = '1'; }
        fb.innerHTML = `<div class="yl-alert ${isCorrect ? 'yl-alert-ok' : 'yl-alert-err'}">${isCorrect ? '✅ Doğru! ' : '❌ Yanlış. '}${q.exp}</div>`;
        const pct = Math.round((correct / qs.length) * 100);
        el('yl-qscore').innerHTML = `Sonuç: <b>${correct}/${qs.length}</b> doğru (<b>%${pct}</b>)`;
        if (answered === qs.length) {
          app.progress.quizScores[modId] = pct;
          assess.saveProgress(app.progress);
        }
      };
    });
  }

  function renderSidePanel() {
    const mod = core.getModule(app.activeModuleId);
    const body = el('yl-side-body');
    if (!mod || !body) return;
    body.innerHTML = '';

    if (app.activeTab === 'learn') {
      body.innerHTML = mod.getLearnHtml() + `
        <div class="yl-box">
          <h4 class="yl-box-title"><i class="fa-solid fa-notebook"></i> Kişisel Deney Defterim</h4>
          <textarea class="yl-textarea" id="yl-nb-input" placeholder="Gözlemini veya önemli notunu buraya kaydet…"></textarea>
          <button type="button" class="yl-ctrl-btn primary" id="yl-nb-save" style="margin-top:5px;">Notu Kaydet (Yerel)</button>
          <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;">
            ${(app.progress.notebook || []).slice(-4).reverse().map((n) => `<div style="font-size:.71rem;background:var(--yl-surface);padding:5px 7px;border-radius:8px;border:1px solid var(--yl-border);"><b>${n.mod}</b>: ${n.text}</div>`).join('')}
          </div>
        </div>`;
      el('yl-nb-save').onclick = () => {
        const txt = el('yl-nb-input').value.trim();
        if (!txt) return;
        app.progress.notebook.push({ mod: mod.shortTitle, text: txt, at: new Date().toLocaleDateString('tr-TR') });
        assess.saveProgress(app.progress);
        renderSidePanel();
      };
      return;
    }

    if (app.activeTab === 'explore' || app.activeTab === 'anim') {
      body.innerHTML = renderSubmodelSelector(mod);
      bindSubmodelSelector(body);
      if (app.activeModuleId === 'mod2') renderMod2Special(body, mod);
      if (app.activeModuleId === 'mod3') renderMod3Lab(body, mod);
      if (app.activeModuleId === 'mod4') renderMod4Growth(body, mod);
      if (app.activeTab === 'anim') {
        const sub = mod.submodels.find((s) => s.id === app.activeSubmodelId);
        body.insertAdjacentHTML('beforeend', `<div class="yl-box"><h4 class="yl-box-title"><i class="fa-solid fa-list-ol"></i> Animasyon Aşamaları</h4><div style="display:flex;flex-direction:column;gap:4px;">${(sub.stages || []).map((st, idx) => `<button type="button" class="yl-opt-btn" style="text-align:left;" data-jump="${idx / Math.max(sub.stages.length, 1)}">${st}</button>`).join('')}</div></div>`);
        body.querySelectorAll('[data-jump]').forEach((j) => {
          j.onclick = () => { app.viewer.setProgress(Number(j.getAttribute('data-jump')) + 0.02); app.viewer.setPlaying(false); syncPlayBtn(); };
        });
      }
      return;
    }

    if (app.activeTab === 'activity') {
      if (app.activeModuleId === 'mod1') renderVennActivity(body, mod);
      else if (app.activeModuleId === 'mod2') {
        body.innerHTML = assess.buildFlowerFindSvg('yl-find-fb');
        body.querySelectorAll('[data-find]').forEach((elS) => {
          elS.onclick = () => {
            const pick = elS.getAttribute('data-find');
            const partNames = { sap: 'Çiçek Sapı', canak: 'Çanak Yaprak', tac: 'Taç Yaprak', sapcik: 'Sapçık', bascik: 'Başçık', yumurtalik: 'Yumurtalık', borusu: 'Dişicik Borusu', tepecik: 'Tepecik', taslak: 'Tohum Taslağı' };
            el('yl-find-fb').innerHTML = pick === 'yumurtalik'
              ? '<span style="color:#059669;">✅ Doğru! Yumurtalık tohum taslağını taşır ve döllenmeden sonra çoğunlukla meyveye dönüşür.</span>'
              : `<span style="color:#dc2626;">❌ Seçtiğin kısım "${partNames[pick] || pick}". Yumurtalık, dişi organın altındaki şişkin bölümdür.</span>`;
          };
        });
        renderMatchActivity(body, 'mod2');
      } else if (app.activeModuleId === 'mod3') {
        body.innerHTML = `<div class="yl-box"><h4 class="yl-box-title"><i class="fa-solid fa-flask"></i> Değişken Belirleme & Grafik Yorumlama</h4><p style="font-size:.74rem;">3B Çimlenme Laboratuvarı'nda hazır deneyleri karşılaştırıp <b>Çoklu Değişken Uyarısı</b> almadan yalnızca 1 değişkeni değiştir!</p><div style="display:flex;flex-wrap:wrap;gap:5px;">${Object.entries(mod.presets).map(([id, p]) => `<button type="button" class="yl-ctrl-btn" data-ap3="${id}">${p.label}</button>`).join('')}</div></div>` + mod.renderChartsSvg();
        body.querySelectorAll('[data-ap3]').forEach((b) => {
          b.onclick = () => { mod.applyPreset(b.getAttribute('data-ap3')); app.activeTab = 'explore'; syncSubtabs(); loadActiveSubmodel(); renderSidePanel(); };
        });
      } else if (app.activeModuleId === 'mod4') {
        renderOrderActivity(body, 'mod4');
      } else if (app.activeModuleId === 'mod5') {
        renderOrderActivity(body, 'mod5');
        renderMatchActivity(body, 'mod5');
      }
      return;
    }

    if (app.activeTab === 'quiz') {
      renderQuiz(body, app.activeModuleId);
    }
  }

  function syncPlayBtn() {
    const b = el('yl-play-btn');
    if (!b || !app.viewer) return;
    b.innerHTML = app.viewer.isPlaying() ? '<i class="fa-solid fa-pause"></i>' : '<i class="fa-solid fa-play"></i>';
  }

  function bindGlobalUI() {
    el('yl-home-btn').onclick = showHome;
    el('yl-mode-student').onclick = () => {
      app.teacherMode = false; document.body.classList.remove('yl-teacher-mode');
      el('yl-mode-student').classList.add('active'); el('yl-mode-teacher').classList.remove('active');
      renderSidePanel();
    };
    el('yl-mode-teacher').onclick = () => {
      app.teacherMode = true; document.body.classList.add('yl-teacher-mode');
      el('yl-mode-teacher').classList.add('active'); el('yl-mode-student').classList.remove('active');
      renderSidePanel();
    };
    el('yl-mode-student').classList.add('active');
    el('yl-t-reveal-btn').onclick = () => {
      app.revealAnswers = !app.revealAnswers;
      el('yl-t-reveal-btn').textContent = app.revealAnswers ? 'Cevapları Gizle' : 'Cevapları Göster';
      renderSidePanel();
    };
    el('yl-t-germ-btn').onclick = () => { core.getModule('mod3').applyPreset('isik'); openModule('mod3', 'isik', 'explore'); };
    el('yl-t-print-btn').onclick = () => {
      el('yl-print-report').innerHTML = core.getModule('mod3').buildPrintableReportHtml();
      window.print();
    };
    el('yl-quality').onchange = (e) => { if (app.viewer) app.viewer.setQuality(e.target.value); };
    el('yl-fullscreen-btn').onclick = () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      else document.exitFullscreen && document.exitFullscreen();
    };
    el('yl-callout-close').onclick = () => { el('yl-part-callout').classList.add('hidden'); if (app.viewer) app.viewer.selectPart(null, false); };
    el('yl-zoom-in').onclick = () => app.viewer && app.viewer.zoomBy(0.82);
    el('yl-zoom-out').onclick = () => app.viewer && app.viewer.zoomBy(1.22);
    el('yl-cam-reset').onclick = () => app.viewer && app.viewer.resetCamera();
    el('yl-play-btn').onclick = () => { if (!app.viewer) return; app.viewer.setPlaying(!app.viewer.isPlaying()); syncPlayBtn(); };
    el('yl-timeline').oninput = (e) => { if (app.viewer) { app.viewer.setPlaying(false); app.viewer.setProgress(Number(e.target.value) / 100); syncPlayBtn(); } };
    el('yl-prev-stage').onclick = () => {
      const mod = core.getModule(app.activeModuleId); const sub = mod && mod.submodels.find((s) => s.id === app.activeSubmodelId);
      const n = (sub && sub.stages ? sub.stages.length : 4);
      if (app.viewer) { app.viewer.setPlaying(false); app.viewer.setProgress(Math.max(0, app.viewer.getProgress() - 1 / n)); syncPlayBtn(); }
    };
    el('yl-next-stage').onclick = () => {
      const mod = core.getModule(app.activeModuleId); const sub = mod && mod.submodels.find((s) => s.id === app.activeSubmodelId);
      const n = (sub && sub.stages ? sub.stages.length : 4);
      if (app.viewer) { app.viewer.setPlaying(false); app.viewer.setProgress(Math.min(0.99, app.viewer.getProgress() + 1 / n)); syncPlayBtn(); }
    };
    el('yl-speed').onchange = (e) => app.viewer && app.viewer.setSpeed(Number(e.target.value));
    el('yl-clip-btn').onclick = () => {
      app.clipActive = !app.clipActive;
      el('yl-clip-btn').classList.toggle('active', app.clipActive);
      if (app.viewer) app.viewer.setClipping(app.clipActive, 0.08);
    };
    el('yl-explode-btn').onclick = () => {
      app.explodeActive = !app.explodeActive;
      el('yl-explode-btn').classList.toggle('active', app.explodeActive);
      if (app.viewer) app.viewer.setExplode(app.explodeActive ? 1 : 0);
    };
    el('yl-labels-btn').onclick = () => {
      if (!app.viewer) return;
      const next = !app.viewer.getLabelsVisible();
      app.viewer.setLabelsVisible(next);
      el('yl-labels-btn').classList.toggle('active', next);
    };
    el('yl-alpha-slider').oninput = (e) => app.viewer && app.viewer.setTransparency(Number(e.target.value) / 100);
    el('yl-subtabs').querySelectorAll('.yl-subtab').forEach((btn) => {
      btn.onclick = () => {
        app.activeTab = btn.getAttribute('data-tab');
        syncSubtabs();
        renderSidePanel();
      };
    });
    window.addEventListener('resize', () => app.viewer && app.viewer.resize());
    window.addEventListener('beforeunload', () => app.viewer && app.viewer.dispose());
  }

  window.YasamLabApp = { openModule, showHome, state: app };

  window.addEventListener('DOMContentLoaded', () => {
    bindGlobalUI();
    renderNavAndHome();
  });
})();
