/**
 * ROTALI FENCİ – 3B DENETLEYİCİ VE DÜZENLEYİCİ SİSTEMLER LABORATUVARI
 * Ana Uygulama Kontrolcüsü (Öğrenci & Öğretmen Modu + 3B Organ Bulma + Tüm Etkinlikler)
 * DOM Kuralı: Dinleyicileri korumak için daima `insertAdjacentHTML('beforeend', ...)` kullanılır.
 */
(function () {
  'use strict';

  const core = window.DenetleyiciViewerCore;
  const assess = window.DenetleyiciAssessments;

  const app = {
    viewer: null,
    activeView: 'home', // home | mod1..mod5 | quiz
    activeSubmodelId: null,
    activeTab: 'model', // model | sim | activity
    hubTab: 'quiz', // quiz | match | order | slots | compare
    teacherMode: false,
    revealAnswers: false,
    progress: assess.loadProgress(),
    matchSelected: {},
    matchSolved: {},
    orderCur: null,
    slotSelected: null,
    slotPlaced: {},
    comparePlaced: {},
    compareChip: null,
    findMode: false,
    findIndex: 0,
    findScore: 0,
    quizAnswers: {}
  };

  const el = (id) => document.getElementById(id);

  const HOME_CARDS = [
    {
      id: 'mod1',
      title: 'Sinir Sistemi',
      desc: 'Merkezî ve çevresel sinir sistemi, bütün vücut 3B ağı, duyu organları ve refleks laboratuvarı.',
      bg: 'linear-gradient(135deg,#e0f2fe,#dbeafe)',
      svg: `<svg viewBox="0 0 180 100" width="160" height="90"><circle cx="90" cy="30" r="18" fill="#fb7185" stroke="#be123c" stroke-width="2.5"/><path d="M90 48 L90 88 M90 58 L60 72 M90 58 L120 72 M90 76 L72 94 M90 76 L108 94" stroke="#0284c7" stroke-width="4" stroke-linecap="round"/><circle cx="90" cy="48" r="5" fill="#f59e0b"/></svg>`,
      actions: [{ label: 'Sinir Sistemi', view: 'mod1', primary: true }, { label: 'Refleks Lab', view: 'mod2' }]
    },
    {
      id: 'mod3',
      title: 'İç Salgı Bezleri',
      desc: 'Hipofiz, tiroit, böbrek üstü bezleri, pankreas, eşeysel bezler ve hormon simülasyon laboratuvarı.',
      bg: 'linear-gradient(135deg,#fef3c7,#fae8ff)',
      svg: `<svg viewBox="0 0 180 100" width="160" height="90"><rect x="76" y="10" width="28" height="82" rx="14" fill="#cbd5e1" opacity=".45"/><circle cx="90" cy="22" r="6" fill="#9333ea"/><ellipse cx="90" cy="40" rx="11" ry="5" fill="#f97316"/><rect x="81" y="56" width="18" height="7" rx="3" fill="#eab308"/><circle cx="78" cy="68" r="5" fill="#ef4444"/><circle cx="102" cy="68" r="5" fill="#ef4444"/><circle cx="83" cy="84" r="5" fill="#10b981"/><circle cx="97" cy="84" r="5" fill="#10b981"/></svg>`,
      actions: [{ label: 'İç Salgı Bezleri', view: 'mod3', primary: true }, { label: 'Hormon Sim.', view: 'mod4' }]
    },
    {
      id: 'mod5',
      title: 'Sistemler Birlikte',
      desc: 'Bisiklet sürme, ani korku, yemek sonrası, büyüme ve ergenlikte iki sistemin uyumlu çalışması.',
      bg: 'linear-gradient(135deg,#d1fae5,#e0f2fe)',
      svg: `<svg viewBox="0 0 180 100" width="160" height="90"><circle cx="62" cy="50" r="28" fill="#0284c7" opacity=".25" stroke="#0284c7" stroke-width="3"/><circle cx="118" cy="50" r="28" fill="#9333ea" opacity=".25" stroke="#9333ea" stroke-width="3"/><text x="62" y="54" font-size="11" font-weight="800" text-anchor="middle" fill="#0f2a5c">Sinir</text><text x="118" y="54" font-size="11" font-weight="800" text-anchor="middle" fill="#4c1d95">Hormon</text></svg>`,
      actions: [{ label: 'Birlikte Çalışma', view: 'mod5', primary: true }]
    },
    {
      id: 'quiz',
      title: 'Bilgini Test Et',
      desc: '3B organ bulma oyunu, bez yerleştirme, eşleştirme, refleks sıralama ve dengeli test soruları.',
      bg: 'linear-gradient(135deg,#fee2e2,#fef3c7)',
      svg: `<svg viewBox="0 0 180 100" width="160" height="90"><rect x="44" y="14" width="92" height="72" rx="14" fill="#fff" stroke="#1e3a8a" stroke-width="3"/><path d="M62 38 L70 46 L84 30" fill="none" stroke="#059669" stroke-width="4" stroke-linecap="round"/><line x1="94" y1="38" x2="122" y2="38" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/><line x1="62" y1="60" x2="122" y2="60" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/><line x1="62" y1="73" x2="108" y2="73" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/></svg>`,
      actions: [{ label: 'Etkinlik & Test', view: 'quiz', primary: true }, { label: '3B Organ Bul', view: 'find3d' }]
    }
  ];

  function showInfoCard(meta) {
    const card = el('dl-info-card');
    if (!meta) { card.classList.add('hidden'); return; }
    el('dl-info-title').textContent = meta.label || meta.name || 'Yapı';
    let html = '';
    if (meta.location) html += `<div class="dl-info-row"><b>Konum:</b> ${meta.location}</div>`;
    if (meta.hormone) html += `<div class="dl-info-badge">Hormon: ${meta.hormone}</div>`;
    if (meta.role) html += `<div class="dl-info-row"><b>Görev:</b> ${meta.role}</div>`;
    if (meta.extra) html += `<div class="dl-info-row">${meta.extra}</div>`;
    if (meta.example) html += `<div class="dl-info-row"><b>Günlük Yaşam:</b> ${meta.example}</div>`;
    if (meta.note) html += `<div class="dl-alert dl-alert-warn" style="margin-top:5px;padding:5px 7px;font-size:.69rem;">${meta.note}</div>`;
    el('dl-info-body').innerHTML = html;
    card.classList.remove('hidden');
  }

  function showLoader(show) {
    const ld = el('dl-loader');
    const fill = el('dl-loader-fill');
    if (!ld) return;
    if (show) {
      ld.classList.remove('hidden');
      fill.style.width = '35%';
      setTimeout(() => { fill.style.width = '100%'; }, 90);
      setTimeout(() => { ld.classList.add('hidden'); fill.style.width = '0%'; }, 260);
    } else ld.classList.add('hidden');
  }

  function initViewerIfNeeded() {
    if (app.viewer) return;
    const container = el('dl-webgl-container');
    const stageWrap = container.parentElement;
    let pinLayer = stageWrap.querySelector('.dl-pin-layer');
    if (!pinLayer) {
      pinLayer = document.createElement('div');
      pinLayer.className = 'dl-pin-layer';
      pinLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:11;';
      stageWrap.appendChild(pinLayer);
    }
    app.viewer = core.createViewer(container, pinLayer, {
      onSelectPart: (meta) => { if (!app.findMode) showInfoCard(meta); },
      onIsolateChange: (isIso) => {
        el('dl-isolate-btn').classList.toggle('active', isIso);
        el('dl-solo-btn').classList.toggle('active', isIso);
      },
      onProgress: (p) => {
        const tl = el('dl-timeline');
        if (tl) tl.value = Math.round(p * 100);
        const mod = core.getModule(app.activeView);
        const sub = mod && mod.submodels.find((s) => s.id === app.activeSubmodelId);
        if (sub && sub.stages && sub.stages.length) {
          const idx = Math.min(sub.stages.length - 1, Math.floor(p * sub.stages.length));
          el('dl-stage-pill').textContent = sub.stages[idx];
        }
      }
    });
    app.viewer.init();
  }

  function buildModuleNav() {
    const nav = el('dl-module-nav');
    const mods = core.getModules();
    nav.innerHTML = `<button type="button" class="dl-mod-pill ${app.activeView === 'home' ? 'active' : ''}" data-nav="home"><i class="fa-solid fa-house"></i> Ana Ekran</button>` +
      mods.map((m) => `<button type="button" class="dl-mod-pill ${app.activeView === m.id ? 'active' : ''}" data-nav="${m.id}"><i class="${m.icon}"></i> ${m.num}. ${m.shortTitle} <span class="dl-badge-code">${m.code}</span></button>`).join('') +
      `<button type="button" class="dl-mod-pill ${app.activeView === 'quiz' ? 'active' : ''}" data-nav="quiz"><i class="fa-solid fa-trophy"></i> Bilgini Test Et</button>`;
    nav.querySelectorAll('[data-nav]').forEach((b) => {
      b.onclick = () => {
        const v = b.getAttribute('data-nav');
        if (v === 'home') showHome();
        else if (v === 'quiz') showQuizHub('quiz');
        else openModule(v);
      };
    });
  }

  function updateHomeProgress() {
    const chip = el('dl-home-progress');
    if (!chip) return;
    const visCount = Object.keys(app.progress.visited || {}).length;
    const bestFind = app.progress.find3dBest || 0;
    chip.textContent = `Keşfedilen Modül: ${visCount}/5 · 3B Bulma Rekoru: ${bestFind}/${assess.FIND_3D_TARGETS.length}`;
  }

  function showHome() {
    app.activeView = 'home';
    app.findMode = false;
    el('dl-find-banner').classList.add('hidden');
    if (app.viewer) app.viewer.setPickInterceptor(null);
    el('dl-home-view').style.display = 'block';
    el('dl-workspace').style.display = 'none';
    el('dl-quiz-hub').style.display = 'none';
    buildModuleNav();
    updateHomeProgress();
    const grid = el('dl-home-grid');
    grid.innerHTML = HOME_CARDS.map((c) => `
      <article class="dl-home-card">
        <div class="dl-card-art" style="background:${c.bg};">${c.svg}</div>
        <h2>${c.title}</h2>
        <p>${c.desc}</p>
        <div class="dl-card-btns">
          ${c.actions.map((a) => `<button type="button" class="dl-ctrl-btn ${a.primary ? 'primary' : ''}" data-homeact="${a.view}">${a.label}</button>`).join('')}
        </div>
      </article>`).join('');
    grid.querySelectorAll('[data-homeact]').forEach((b) => {
      b.onclick = () => {
        const t = b.getAttribute('data-homeact');
        if (t === 'quiz') showQuizHub('quiz');
        else if (t === 'find3d') start3DFindGame();
        else openModule(t);
      };
    });
  }

  function openModule(modId, subId = null, tab = 'model') {
    const mod = core.getModule(modId);
    if (!mod) return;
    app.activeView = modId;
    app.activeSubmodelId = subId || mod.defaultSubmodel;
    app.activeTab = tab;
    app.findMode = false;
    el('dl-find-banner').classList.add('hidden');
    el('dl-home-view').style.display = 'none';
    el('dl-quiz-hub').style.display = 'none';
    el('dl-workspace').style.display = '';
    app.progress.visited[modId] = true;
    assess.saveProgress(app.progress);

    initViewerIfNeeded();
    app.viewer.setPickInterceptor(null);
    buildModuleNav();
    loadActiveSubmodel();
    renderSidePanel();
    syncSubtabs();
    setTimeout(() => app.viewer && app.viewer.resize(), 40);
  }

  function loadActiveSubmodel() {
    const mod = core.getModule(app.activeView);
    if (!mod || !app.viewer) return;
    const sub = mod.submodels.find((s) => s.id === app.activeSubmodelId) || mod.submodels[0];
    app.activeSubmodelId = sub.id;
    el('dl-stage-title').innerHTML = `<i class="${mod.icon}"></i> ${mod.num}. ${sub.label} <span class="dl-badge-code">${mod.code}</span>`;
    showLoader(true);
    mod.loadModel(app.viewer, sub.id);
    if (sub.stages && sub.stages.length) el('dl-stage-pill').textContent = sub.stages[0];
    el('dl-play-btn').innerHTML = app.viewer.isPlaying() ? '<i class="fa-solid fa-pause"></i>' : '<i class="fa-solid fa-play"></i>';
    el('dl-stage-extra').innerHTML = `<button type="button" class="dl-ctrl-btn" id="dl-start-find3d"><i class="fa-solid fa-crosshairs"></i> 3B Organ Bul</button>`;
    el('dl-start-find3d').onclick = start3DFindGame;
  }

  function start3DFindGame() {
    app.findMode = true;
    app.findIndex = 0;
    app.findScore = 0;
    // Ensure all CNS parts are visible regardless of prior filter state
    const m1 = core.getModule('mod1');
    if (m1 && m1.state) m1.state.viewFilter = 'all';
    const target = assess.FIND_3D_TARGETS[0];
    openModule('mod1', 'full_body', 'activity');
    load3DFindRound(target);
  }

  function load3DFindRound(target) {
    if (!target) {
      app.findMode = false;
      app.viewer.setPickInterceptor(null);
      app.progress.find3dBest = Math.max(app.progress.find3dBest || 0, app.findScore);
      assess.saveProgress(app.progress);
      el('dl-find-banner').innerHTML = `🎉 3B Organ Bulma Tamamlandı! Skor: <b>${app.findScore}/${assess.FIND_3D_TARGETS.length}</b> <button type="button" class="dl-ctrl-btn" id="dl-find-done" style="margin-left:8px;">Kapat</button>`;
      el('dl-find-banner').classList.remove('hidden');
      el('dl-find-done').onclick = () => el('dl-find-banner').classList.add('hidden');
      return;
    }
    const isEndo = ['pituitary', 'thyroid', 'adrenals', 'pancreas'].includes(target.id);
    const modId = isEndo ? 'mod3' : 'mod1';
    const subId = isEndo ? 'full_endocrine' : 'full_body';
    if (app.activeView !== modId || app.activeSubmodelId !== subId) {
      app.activeView = modId; app.activeSubmodelId = subId;
      core.getModule(modId).loadModel(app.viewer, subId);
      buildModuleNav();
    }
    app.viewer.setLabelsVisible(false);
    el('dl-label-btn').classList.remove('active');
    const banner = el('dl-find-banner');
    banner.innerHTML = `🎯 (${app.findIndex + 1}/${assess.FIND_3D_TARGETS.length}) 3B modelde tıkla: <b>${target.label}</b> — <span style="color:#fde68a;">${target.hint}</span> <button type="button" class="dl-ctrl-btn" id="dl-find-exit" style="margin-left:8px;padding:2px 7px;">Çık</button>`;
    banner.classList.remove('hidden');
    el('dl-find-exit').onclick = () => { app.findMode = false; app.viewer.setPickInterceptor(null); banner.classList.add('hidden'); app.viewer.setLabelsVisible(true); el('dl-label-btn').classList.add('active'); };

    app.viewer.setPickInterceptor((pickedId) => {
      const ok = pickedId === target.id;
      if (ok) app.findScore++;
      app.viewer.selectPart(target.id, false);
      banner.innerHTML = ok
        ? `✅ Harika! Doğru yapı: <b>${target.label}</b>`
        : `❌ Seçtiğin yapı farklıydı. Doğru yapı vurgulandı: <b>${target.label}</b>`;
      setTimeout(() => {
        if (!app.findMode) return;
        app.findIndex++;
        load3DFindRound(assess.FIND_3D_TARGETS[app.findIndex]);
      }, 1300);
      return true;
    });
  }

  function syncSubtabs() {
    document.querySelectorAll('.dl-subtab').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-tab') === app.activeTab);
    });
  }

  function renderSidePanel() {
    const body = el('dl-side-body');
    const mod = core.getModule(app.activeView);
    if (!body || !mod) return;
    body.innerHTML = '';

    if (app.activeTab === 'model') {
      body.insertAdjacentHTML('beforeend', `
        <div class="dl-box">
          <h4 class="dl-box-title"><i class="fa-solid fa-layer-group"></i> 3B Model / Alt Bölüm Seç</h4>
          <div class="dl-opt-grid">${mod.submodels.map((s) => `<button type="button" class="dl-opt-btn ${app.activeSubmodelId === s.id ? 'active' : ''}" data-sub="${s.id}">${s.label}</button>`).join('')}</div>
        </div>
        <div class="dl-alert dl-alert-info">Model üzerindeki herhangi bir yapıya tıklayarak <b>Bilgi Kartı</b>nı açabilir, fare/parmakla 360° döndürebilirsin.</div>`);
      body.querySelectorAll('[data-sub]').forEach((b) => {
        b.onclick = () => {
          app.activeSubmodelId = b.getAttribute('data-sub');
          loadActiveSubmodel();
          renderSidePanel();
        };
      });
      if (mod.renderControlsHtml) {
        body.insertAdjacentHTML('beforeend', mod.renderControlsHtml(app.activeSubmodelId));
        if (mod.bindControls) mod.bindControls(body, (skipScene) => {
          if (!skipScene) loadActiveSubmodel();
          renderSidePanel();
        }, app.viewer);
      }
      return;
    }

    if (app.activeTab === 'sim') {
      if (mod.renderControlsHtml) {
        body.insertAdjacentHTML('beforeend', mod.renderControlsHtml(app.activeSubmodelId));
        if (mod.bindControls) mod.bindControls(body, (skipScene) => {
          if (!skipScene) loadActiveSubmodel();
          renderSidePanel();
        }, app.viewer);
      }
      const sub = mod.submodels.find((s) => s.id === app.activeSubmodelId);
      if (sub && sub.stages && sub.stages.length > 1) {
        body.insertAdjacentHTML('beforeend', `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-list-ol"></i> Adım Adım Aşama Geçişi</h4><div style="display:grid;gap:4px;">${sub.stages.map((st, idx) => `<button type="button" class="dl-opt-btn" style="text-align:left;" data-jump="${idx / sub.stages.length}">${st}</button>`).join('')}</div></div>`);
        body.querySelectorAll('[data-jump]').forEach((b) => {
          b.onclick = () => { app.viewer.setProgress(Number(b.getAttribute('data-jump')) + 0.02); app.viewer.setPlaying(false); el('dl-play-btn').innerHTML = '<i class="fa-solid fa-play"></i>'; };
        });
      }
      return;
    }

    if (app.activeTab === 'activity') {
      body.insertAdjacentHTML('beforeend', `<div class="dl-box"><h4 class="dl-box-title"><i class="fa-solid fa-puzzle-piece"></i> ${mod.title} — Bölüm Etkinliği</h4><p style="font-size:.74rem;margin:0 0 8px;">Sorular model ekranını kalabalıklaştırmamak için ayrı değerlendirme merkezindedir.</p><button type="button" class="dl-ctrl-btn primary" id="dl-open-hub-btn" style="width:100%;justify-content:center;padding:8px;">Bilgini Test Et &amp; Oyun Merkezini Aç</button></div>`);
      el('dl-open-hub-btn').onclick = () => showQuizHub(app.activeView === 'mod2' ? 'order' : (app.activeView === 'mod3' ? 'slots' : (app.activeView === 'mod5' ? 'compare' : 'match')));
      if (app.activeView === 'mod5') renderCompareActivity(body);
    }
  }

  function renderMatchCard(parent, key) {
    const data = assess.MATCH_SETS[key];
    if (!data) return;
    if (!app.matchSolved[key]) app.matchSolved[key] = {};
    const solved = app.matchSolved[key];
    const sel = app.matchSelected[key] || null;
    const shuffledIdx = [2, 0, 4, 1, 3];
    const rev = shuffledIdx.filter((i) => i < data.pairs.length).map((i) => data.pairs[i]);
    parent.insertAdjacentHTML('beforeend', `
      <div class="dl-box">
        <h4 class="dl-box-title"><i class="fa-solid fa-link"></i> ${data.title}</h4>
        <div style="display:grid;grid-template-columns:1fr 1.35fr;gap:6px;">
          <div style="display:grid;gap:5px;">${data.pairs.map((p) => `<button type="button" class="dl-opt-btn ${solved[p.left] ? 'active' : (sel === p.left ? 'active' : '')}" style="${solved[p.left] ? 'background:#059669;border-color:#047857;' : ''}" data-mk="${key}" data-ml="${p.left}">${p.left}</button>`).join('')}</div>
          <div style="display:grid;gap:5px;">${rev.map((p) => `<button type="button" class="dl-opt-btn" style="text-align:left;${solved[p.left] ? 'background:#d1fae5;color:#065f46;border-color:#10b981;' : ''}" data-mk="${key}" data-mr="${p.left}">${p.right}</button>`).join('')}</div>
        </div>
        <div id="dl-mfb-${key}" style="margin-top:6px;font-size:.73rem;font-weight:700;"></div>
      </div>`);
    parent.querySelectorAll(`[data-mk="${key}"][data-ml]`).forEach((b) => {
      b.onclick = () => { app.matchSelected[key] = b.getAttribute('data-ml'); showQuizHub('match'); };
    });
    parent.querySelectorAll(`[data-mk="${key}"][data-mr]`).forEach((b) => {
      b.onclick = () => {
        const l = app.matchSelected[key];
        const fb = el(`dl-mfb-${key}`);
        if (!l) { fb.textContent = 'Önce soldan bir kavram seç.'; return; }
        if (l === b.getAttribute('data-mr')) {
          solved[l] = true; app.matchSelected[key] = null; showQuizHub('match');
        } else {
          fb.innerHTML = '<span style="color:#dc2626;">❌ Yanlış eşleşme. Tekrar deneyiniz.</span>';
        }
      };
    });
  }

  function renderOrderActivity(parent) {
    const data = assess.REFLEX_ORDER;
    if (!app.orderCur) app.orderCur = [data.correct[3], data.correct[0], data.correct[5], data.correct[1], data.correct[4], data.correct[2]];
    const cur = app.orderCur;
    parent.insertAdjacentHTML('beforeend', `
      <div class="dl-box">
        <h4 class="dl-box-title"><i class="fa-solid fa-arrow-down-1-9"></i> ${data.title}</h4>
        <div style="display:grid;gap:5px;">
          ${cur.map((t, i) => `<div style="display:flex;align-items:center;gap:6px;background:var(--dl-surface);border:1px solid var(--dl-border);padding:6px 9px;border-radius:10px;font-size:.75rem;font-weight:700;"><span style="min-width:18px;color:var(--dl-navy);">${i + 1}.</span><span style="flex:1;">${t}</span><button type="button" class="dl-ctrl-btn" data-oup="${i}" ${i === 0 ? 'disabled' : ''}>▲</button><button type="button" class="dl-ctrl-btn" data-odn="${i}" ${i === cur.length - 1 ? 'disabled' : ''}>▼</button></div>`).join('')}
        </div>
        <button type="button" class="dl-ctrl-btn primary" id="dl-ord-check" style="margin-top:8px;">Sıralamayı Kontrol Et</button>
        <div id="dl-ord-fb" style="margin-top:7px;"></div>
      </div>`);
    parent.querySelectorAll('[data-oup]').forEach((b) => { b.onclick = () => { const i = Number(b.getAttribute('data-oup')); if (i > 0) { [cur[i - 1], cur[i]] = [cur[i], cur[i - 1]]; showQuizHub('order'); } }; });
    parent.querySelectorAll('[data-odn]').forEach((b) => { b.onclick = () => { const i = Number(b.getAttribute('data-odn')); if (i < cur.length - 1) { [cur[i], cur[i + 1]] = [cur[i + 1], cur[i]]; showQuizHub('order'); } }; });
    el('dl-ord-check').onclick = () => {
      const ok = cur.every((v, idx) => v === data.correct[idx]);
      el('dl-ord-fb').innerHTML = `<div class="dl-alert ${ok ? 'dl-alert-ok' : 'dl-alert-warn'}">${ok ? '✅ Tebrikler! Refleks aşamaları tamamen doğru sırada.' : '❌ Sıra henüz doğru değil. Doğru başlangıç: El sıcak yüzeye temas eder → Derideki alıcılar uyarılır → Omuriliğe ulaşır…'}</div>`;
    };
  }

  function renderSlotsActivity(parent) {
    const glands = assess.SLOT_GLANDS;
    parent.insertAdjacentHTML('beforeend', `
      <div class="dl-box">
        <h4 class="dl-box-title"><i class="fa-solid fa-location-crosshairs"></i> İç Salgı Bezlerini Doğru Konumlarına Yerleştir</h4>
        <div class="dl-body-slots">
          <svg viewBox="0 0 180 265" style="width:180px;background:#f1f5f9;border:1.5px solid #cbd5e1;border-radius:14px;">
            <circle cx="90" cy="36" r="24" fill="#bfdbfe" stroke="#60a5fa" stroke-width="2"/>
            <rect x="81" y="60" width="18" height="22" fill="#bfdbfe"/>
            <rect x="60" y="82" width="60" height="106" rx="18" fill="#bfdbfe" stroke="#60a5fa" stroke-width="2"/>
            <ellipse cx="76" cy="146" rx="7" ry="10" fill="#fca5a5" opacity=".7"/>
            <ellipse cx="104" cy="154" rx="7" ry="10" fill="#fca5a5" opacity=".7"/>
            <rect x="68" y="188" width="18" height="62" rx="8" fill="#bfdbfe"/>
            <rect x="94" y="188" width="18" height="62" rx="8" fill="#bfdbfe"/>
            ${glands.map((g) => `<circle cx="${g.x}" cy="${g.y}" r="11" fill="${app.slotPlaced[g.id] ? '#10b981' : '#ffffff'}" stroke="${app.slotPlaced[g.id] ? '#065f46' : '#0284c7'}" stroke-width="2.5" stroke-dasharray="${app.slotPlaced[g.id] ? '' : '3 2'}" data-slot="${g.id}" style="cursor:pointer;"/>`).join('')}
          </svg>
          <div>
            <p style="font-size:.74rem;margin:0 0 7px;">Önce sağdan bir bez seç, ardından insan vücudundaki doğru yuvarlak yuvaya tıkla:</p>
            <div style="display:grid;gap:5px;">
              ${glands.map((g) => `<button type="button" class="dl-opt-btn ${app.slotPlaced[g.id] ? 'active' : (app.slotSelected === g.id ? 'active' : '')}" style="${app.slotPlaced[g.id] ? 'background:#059669;border-color:#047857;' : ''}" data-gsel="${g.id}">${app.slotPlaced[g.id] ? '✅ ' : ''}${g.label}</button>`).join('')}
            </div>
            <div id="dl-slot-fb" style="margin-top:8px;"></div>
          </div>
        </div>
      </div>`);
    parent.querySelectorAll('[data-gsel]').forEach((b) => { b.onclick = () => { app.slotSelected = b.getAttribute('data-gsel'); showQuizHub('slots'); }; });
    parent.querySelectorAll('[data-slot]').forEach((c) => {
      c.onclick = () => {
        const fb = el('dl-slot-fb');
        if (!app.slotSelected) { fb.innerHTML = '<div class="dl-alert dl-alert-info">Önce bir bez seçiniz.</div>'; return; }
        const target = c.getAttribute('data-slot');
        if (target === app.slotSelected) {
          app.slotPlaced[target] = true; app.slotSelected = null; showQuizHub('slots');
        } else {
          fb.innerHTML = '<div class="dl-alert dl-alert-err">❌ Bu konum seçtiğin beze ait değil. Anatomik sırayı (kafa → boyun → karın → alt bölge) kontrol et!</div>';
        }
      };
    });
  }

  function renderCompareActivity(parent) {
    const items = core.getModule('mod5').compareItems;
    const pool = items.filter((it) => !app.comparePlaced[it.id]);
    const zone = (z, title) => `<div class="dl-venn-zone" data-cz="${z}"><h5>${title}</h5>${items.filter((it) => app.comparePlaced[it.id] === z).map((it) => `<div class="dl-drag-chip ${it.ans === z ? 'ok' : 'err'}" data-cret="${it.id}">${it.text}</div>`).join('')}</div>`;
    parent.insertAdjacentHTML('beforeend', `
      <div class="dl-box">
        <h4 class="dl-box-title"><i class="fa-solid fa-people-arrows"></i> Karşılaştırma Etkinliği (Sürükle veya Tıkla)</h4>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
          ${pool.map((it) => `<div draggable="true" class="dl-drag-chip ${app.compareChip === it.id ? 'selected' : ''}" data-cchip="${it.id}">${it.text}</div>`).join('') || '<span style="color:#059669;font-size:.74rem;font-weight:800;">Tüm ifadeler yerleştirildi!</span>'}
        </div>
        <div class="dl-venn-zones">${zone('nervous', 'Sinir Sistemi')}${zone('both', 'Ortak Özellik')}${zone('endocrine', 'İç Salgı Bezleri')}</div>
        <div id="dl-cmp-fb" style="margin-top:7px;"></div>
      </div>`);
    const place = (cid, z) => {
      const it = items.find((x) => x.id === cid); if (!it) return;
      app.comparePlaced[cid] = z; app.compareChip = null;
      if (app.activeView === 'quiz') showQuizHub('compare'); else renderSidePanel();
      const fb = el('dl-cmp-fb');
      if (fb) fb.innerHTML = `<div class="dl-alert ${it.ans === z ? 'dl-alert-ok' : 'dl-alert-err'}">${it.ans === z ? '✅ Doğru! ' : '❌ Tekrar düşün: '}${it.exp}</div>`;
    };
    parent.querySelectorAll('[data-cchip]').forEach((ch) => {
      ch.onclick = () => { app.compareChip = ch.getAttribute('data-cchip'); if (app.activeView === 'quiz') showQuizHub('compare'); else renderSidePanel(); };
      ch.ondragstart = (e) => e.dataTransfer.setData('text/plain', ch.getAttribute('data-cchip'));
    });
    parent.querySelectorAll('[data-cz]').forEach((zn) => {
      zn.ondragover = (e) => { e.preventDefault(); zn.classList.add('drag-over'); };
      zn.ondragleave = () => zn.classList.remove('drag-over');
      zn.ondrop = (e) => { e.preventDefault(); zn.classList.remove('drag-over'); place(e.dataTransfer.getData('text/plain'), zn.getAttribute('data-cz')); };
      zn.onclick = () => { if (app.compareChip) place(app.compareChip, zn.getAttribute('data-cz')); };
    });
    parent.querySelectorAll('[data-cret]').forEach((ch) => {
      ch.onclick = (e) => { e.stopPropagation(); delete app.comparePlaced[ch.getAttribute('data-cret')]; if (app.activeView === 'quiz') showQuizHub('compare'); else renderSidePanel(); };
    });
  }

  function showQuizHub(tab = 'quiz') {
    app.activeView = 'quiz';
    app.hubTab = tab;
    app.findMode = false;
    el('dl-find-banner').classList.add('hidden');
    el('dl-home-view').style.display = 'none';
    el('dl-workspace').style.display = 'none';
    const hub = el('dl-quiz-hub');
    hub.style.display = 'block';
    buildModuleNav();

    const tabs = [
      ['quiz', 'Sorular (ÇS & D/Y)'],
      ['match', 'Eşleştirme'],
      ['order', 'Refleks Sıralama'],
      ['slots', 'Bez Yerleştirme'],
      ['compare', 'Sistem Karşılaştırma']
    ];
    hub.innerHTML = `<div class="dl-hub-inner">
      <div class="dl-box" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <div>
          <h2 style="margin:0;font-size:1.15rem;font-weight:900;color:var(--dl-navy);">Bilgini Test Et ve Değerlendirme Merkezi</h2>
          <div style="font-size:.74rem;color:var(--dl-muted);">FB.6.3.6 &amp; FB.6.3.7 · Yanlış cevaplarda bilimsel açıklama gösterilir.</div>
        </div>
        <button type="button" class="dl-ctrl-btn primary" id="dl-hub-find3d"><i class="fa-solid fa-crosshairs"></i> 3B Modelde Organ Bulma Oyunu</button>
      </div>
      <div class="dl-hub-tabs">${tabs.map(([k, l]) => `<button type="button" class="dl-ctrl-btn ${tab === k ? 'active' : ''}" data-htab="${k}">${l}</button>`).join('')}</div>
      <div id="dl-hub-content"></div>
    </div>`;
    el('dl-hub-find3d').onclick = start3DFindGame;
    hub.querySelectorAll('[data-htab]').forEach((b) => { b.onclick = () => showQuizHub(b.getAttribute('data-htab')); });

    const content = el('dl-hub-content');
    if (tab === 'quiz') {
      const qs = assess.QUIZ_BANK;
      content.innerHTML = `<div class="dl-quiz-grid">${qs.map((q, qi) => {
        const picked = app.quizAnswers[qi];
        const opts = q.type === 'tf' ? ['Doğru', 'Yanlış'] : q.opts;
        const okPick = picked !== undefined ? (q.type === 'tf' ? ((picked === 0) === q.ans) : (picked === q.ans)) : null;
        return `<div class="dl-box">
          <div style="font-size:.65rem;font-weight:900;color:#0284c7;margin-bottom:3px;">${q.code} · ${q.type === 'tf' ? 'Doğru / Yanlış' : 'Çoktan Seçmeli'}</div>
          <div style="font-size:.8rem;font-weight:800;margin-bottom:7px;line-height:1.4;">${qi + 1}. ${q.q}</div>
          ${q.chartScenario && core.getModule('mod4') ? `<div style="margin-bottom:8px;">${core.getModule('mod4').renderGlucoseChartSvg(q.chartScenario, 0.45)}</div>` : ''}
          <div style="display:grid;gap:5px;">
            ${opts.map((opt, oi) => {
              const isRight = q.type === 'tf' ? ((oi === 0) === q.ans) : (oi === q.ans);
              const hl = (app.teacherMode && app.revealAnswers && isRight) ? 'background:#d1fae5;color:#065f46;border-color:#059669;' : (picked === oi ? (isRight ? 'background:#d1fae5;color:#065f46;border-color:#059669;' : 'background:#fee2e2;color:#991b1b;border-color:#dc2626;') : '');
              return `<button type="button" class="dl-opt-btn" style="text-align:left;${hl}" data-qi="${qi}" data-oi="${oi}">${q.type === 'mc' ? String.fromCharCode(65 + oi) + ') ' : ''}${opt}</button>`;
            }).join('')}
          </div>
          ${picked !== undefined ? `<div class="dl-alert ${okPick ? 'dl-alert-ok' : 'dl-alert-err'}" style="margin-top:6px;">${okPick ? '✅ Doğru! ' : '❌ Yanlış. '}${q.exp}</div>` : ''}
        </div>`;
      }).join('')}</div><div class="dl-alert dl-alert-info" id="dl-q-summary" style="margin-top:10px;"></div>`;
      const updateScore = () => {
        const keys = Object.keys(app.quizAnswers);
        let right = 0;
        keys.forEach((k) => {
          const q = qs[Number(k)];
          const p = app.quizAnswers[k];
          if (q.type === 'tf' ? ((p === 0) === q.ans) : (p === q.ans)) right++;
        });
        const pct = Math.round((right / qs.length) * 100);
        el('dl-q-summary').innerHTML = `Cevaplanan: <b>${keys.length}/${qs.length}</b> · Doğru: <b>${right}</b> · Başarı: <b>%${pct}</b>`;
        if (keys.length === qs.length) { app.progress.quizScores.main = pct; assess.saveProgress(app.progress); }
      };
      updateScore();
      content.querySelectorAll('[data-qi]').forEach((b) => {
        b.onclick = () => { app.quizAnswers[Number(b.getAttribute('data-qi'))] = Number(b.getAttribute('data-oi')); showQuizHub('quiz'); };
      });
    } else if (tab === 'match') {
      renderMatchCard(content, 'nervous');
      renderMatchCard(content, 'glandHormone');
      renderMatchCard(content, 'hormoneRole');
    } else if (tab === 'order') {
      renderOrderActivity(content);
    } else if (tab === 'slots') {
      renderSlotsActivity(content);
    } else if (tab === 'compare') {
      renderCompareActivity(content);
    }
  }

  function bindGlobalUI() {
    el('dl-home-btn').onclick = showHome;
    el('dl-mode-student').onclick = () => {
      app.teacherMode = false; app.revealAnswers = false;
      document.body.classList.remove('dl-teacher-mode');
      el('dl-mode-student').classList.add('active'); el('dl-mode-teacher').classList.remove('active');
      if (app.activeView === 'quiz') showQuizHub(app.hubTab);
    };
    el('dl-mode-teacher').onclick = () => {
      app.teacherMode = true; app.revealAnswers = false;
      document.body.classList.add('dl-teacher-mode');
      el('dl-mode-teacher').classList.add('active'); el('dl-mode-student').classList.remove('active');
      el('dl-t-reveal').innerHTML = '<i class="fa-solid fa-eye-slash"></i> Cevapları Göster';
      if (app.activeView === 'quiz') showQuizHub(app.hubTab);
    };
    el('dl-theme-btn').onclick = () => {
      const cur = document.documentElement.getAttribute('data-dl-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-dl-theme', cur);
    };
    el('dl-quality').onchange = (e) => { if (app.viewer) app.viewer.setQuality(e.target.value); };
    el('dl-fullscreen-btn').onclick = () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      else document.exitFullscreen && document.exitFullscreen();
    };
    // Teacher ribbon actions
    el('dl-t-labels').onclick = () => {
      if (!app.viewer) return;
      const nv = !app.viewer.getLabelsVisible();
      app.viewer.setLabelsVisible(nv);
      el('dl-label-btn').classList.toggle('active', nv);
    };
    el('dl-t-prev').onclick = () => stepStage(-1);
    el('dl-t-next').onclick = () => stepStage(1);
    el('dl-t-jump').onchange = (e) => {
      const v = e.target.value;
      if (v === 'home') showHome(); else if (v === 'quiz') showQuizHub('quiz'); else openModule(v);
    };
    el('dl-t-reveal').onclick = () => {
      app.revealAnswers = !app.revealAnswers;
      el('dl-t-reveal').innerHTML = app.revealAnswers ? '<i class="fa-solid fa-eye"></i> Cevapları Gizle' : '<i class="fa-solid fa-eye-slash"></i> Cevapları Göster';
      if (app.activeView === 'quiz') showQuizHub(app.hubTab);
    };
    el('dl-t-summary').onclick = () => {
      const vis = Object.keys(app.progress.visited || {}).length;
      const qs = app.progress.quizScores.main;
      el('dl-summary-body').innerHTML = `<div class="dl-table-wrap"><table class="dl-table"><tr><th>Ölçüt</th><th>Sonuç (Yerel)</th></tr><tr><td>İncelenen Modül</td><td>${vis} / 5</td></tr><tr><td>3B Organ Bulma Rekoru</td><td>${app.progress.find3dBest || 0} / ${assess.FIND_3D_TARGETS.length}</td></tr><tr><td>Test Skoru</td><td>${qs !== undefined ? '%' + qs : 'Henüz tamamlanmadı'}</td></tr><tr><td>Eşleştirme (Sinir/Bez/Hormon)</td><td>${Object.keys(app.matchSolved.nervous || {}).length}/5 · ${Object.keys(app.matchSolved.glandHormone || {}).length}/5 · ${Object.keys(app.matchSolved.hormoneRole || {}).length}/5</td></tr></table></div>`;
      el('dl-summary-modal').classList.remove('hidden');
    };
    el('dl-summary-close').onclick = () => el('dl-summary-modal').classList.add('hidden');

    // Camera HUD & Dock
    el('dl-info-close').onclick = () => { el('dl-info-card').classList.add('hidden'); if (app.viewer) app.viewer.selectPart(null, false); };
    el('dl-zoom-in').onclick = () => app.viewer && app.viewer.zoomBy(0.82);
    el('dl-zoom-out').onclick = () => app.viewer && app.viewer.zoomBy(1.22);
    el('dl-cam-reset').onclick = () => app.viewer && app.viewer.resetCamera();
    el('dl-isolate-btn').onclick = () => { if (app.viewer) app.viewer.setIsolateSelected(!app.viewer.getIsolateSelected()); };
    el('dl-solo-btn').onclick = () => { if (app.viewer) app.viewer.setIsolateSelected(!app.viewer.getIsolateSelected()); };

    el('dl-play-btn').onclick = () => {
      if (!app.viewer) return;
      const np = !app.viewer.isPlaying();
      app.viewer.setPlaying(np);
      el('dl-play-btn').innerHTML = np ? '<i class="fa-solid fa-pause"></i>' : '<i class="fa-solid fa-play"></i>';
    };
    const stepStage = (dir) => {
      const mod = core.getModule(app.activeView);
      const sub = mod && mod.submodels.find((s) => s.id === app.activeSubmodelId);
      const n = (sub && sub.stages && sub.stages.length) ? sub.stages.length : 4;
      const cur = Math.floor(app.viewer.getProgress() * n);
      const nxt = (cur + dir + n) % n;
      app.viewer.setProgress(nxt / n + 0.02);
    };
    el('dl-prev-stage').onclick = () => app.viewer && stepStage(-1);
    el('dl-next-stage').onclick = () => app.viewer && stepStage(1);
    el('dl-timeline').oninput = (e) => { if (app.viewer) { app.viewer.setPlaying(false); el('dl-play-btn').innerHTML = '<i class="fa-solid fa-play"></i>'; app.viewer.setProgress(Number(e.target.value) / 100); } };
    el('dl-speed').onchange = (e) => app.viewer && app.viewer.setSpeed(Number(e.target.value));
    el('dl-clip-btn').onclick = () => {
      if (!app.viewer) return;
      const nc = !app.viewer.getClipping();
      app.viewer.setClipping(nc);
      el('dl-clip-btn').classList.toggle('active', nc);
    };
    el('dl-label-btn').onclick = () => {
      if (!app.viewer) return;
      const nv = !app.viewer.getLabelsVisible();
      app.viewer.setLabelsVisible(nv);
      el('dl-label-btn').classList.toggle('active', nv);
    };
    el('dl-opacity').oninput = (e) => app.viewer && app.viewer.setTransparency(Number(e.target.value) / 100);

    document.querySelectorAll('.dl-subtab').forEach((b) => {
      b.onclick = () => { app.activeTab = b.getAttribute('data-tab'); syncSubtabs(); renderSidePanel(); };
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindGlobalUI();
    showHome();
  });
})();
