/**
 * Rotalı Fenci — Kazanım Bazlı Akıllı Soru ve Sınav Üretici
 * Yönetici Paneli (Üretim / Önizleme & Düzenleme / Kayıtlı Setler)
 * + Öğrenci / Akıllı Tahta Ekranı ("CEVAPLAR SONRA GELSİN")
 * + A4 Yazdır / PDF Çıktısı (Cevap Anahtarı Ayrı Sayfada)
 */
(function () {
  const state = {
    // Admin generator state
    tab: "generate", // generate | preview | saved
    editingId: null,
    targetCategory: "yazili", // test | yazili
    questionMode: "acik_uclu", // coktan_secme | acik_uclu | karma
    grade: "8",
    unitIdx: 0,
    outcomeSearch: "",
    selectedCodes: new Set(),
    manualCounts: {}, // { [code]: number }
    distMode: "equal", // equal | manual
    totalCount: 5,
    difficulty: { kolay: 30, orta: 50, zor: 20 },
    style: "senaryo",
    baslik: "",
    aciklama: "",
    customKazanimlar: [],
    generatedQuestions: [],
    previewOpenAnswers: new Set(),
    savedExams: [],
    aiConfigured: true,
    loading: false,
    loadingMsg: "",
    // Student viewer state
    viewerExam: null,
    viewerQuestions: [],
    viewerAnswersShown: new Set(),
    viewerAllShown: false,
    viewerChoices: {}, // { [qId]: 'A'|'B'|'C'|'D' }
    viewerWritten: {}, // { [qId]: string }
    viewerSubmitted: false,
    presentationMode: false,
    presentationIndex: 0
  };

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toast(msg, type = "info") {
    if (typeof window.showToast === "function") {
      window.showToast(msg, type);
      return;
    }
    let el = document.getElementById("rf-smx-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "rf-smx-toast";
      el.style.cssText = "position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:100005;padding:10px 18px;border-radius:14px;font-weight:800;font-size:13px;color:#fff;box-shadow:0 12px 30px rgba(0,0,0,.3);";
      document.body.appendChild(el);
    }
    el.style.background = type === "success" ? "#065f46" : type === "error" ? "#b91c1c" : "#1e293b";
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.display = "none"; }, 3600);
  }

  function getAdminHeaders(extra = {}) {
    if (window.RotaliCloud && typeof window.RotaliCloud.getAdminHeaders === "function") {
      return window.RotaliCloud.getAdminHeaders(extra);
    }
    return { ...extra };
  }

  function isAdminUser() {
    return Boolean(typeof ADMIN_CONFIG !== "undefined" && ADMIN_CONFIG.isAdmin);
  }

  function getUnitsForGrade(grade) {
    const cur = (typeof MEB_CURRICULUM !== "undefined" ? MEB_CURRICULUM : window.MEB_CURRICULUM) || {};
    return (cur[String(grade)] && Array.isArray(cur[String(grade)].units)) ? cur[String(grade)].units : [];
  }

  function getOutcomesForUnit(grade, unitIdx) {
    const units = getUnitsForGrade(grade);
    const unit = units[unitIdx] || units[0];
    const unitName = unit ? unit.name : "";
    const out = [];
    const seen = new Set();

    if (unit && Array.isArray(unit.subtopics)) {
      for (const st of unit.subtopics) {
        if (Array.isArray(st.outcomes) && st.outcomes.length) {
          for (const o of st.outcomes) {
            const code = String(o.code || o.id || "").trim();
            if (!code || seen.has(code)) continue;
            seen.add(code);
            out.push({ code, text: String(o.text || "").trim(), unit: unitName, custom: false });
          }
        } else if (st.outcomeCode) {
          const code = String(st.outcomeCode).trim();
          if (!seen.has(code)) {
            seen.add(code);
            out.push({ code, text: String(st.shortTitle || st.title || "").trim(), unit: unitName, custom: false });
          }
        }
      }
    }

    for (const ck of state.customKazanimlar) {
      if (String(ck.sinif) === String(grade) && (!unitName || ck.unite === unitName || ck.unite === "Genel")) {
        if (!seen.has(ck.kod)) {
          seen.add(ck.kod);
          out.push({ id: ck.id, code: ck.kod, text: ck.metin, unit: ck.unite, custom: true });
        }
      }
    }
    return { unitName, outcomes: out };
  }

  function diffBadge(z) {
    const v = String(z || "orta").toLowerCase();
    if (v === "kolay") return `<span class="rf-smx-badge rf-smx-badge-green">Kolay</span>`;
    if (v === "zor") return `<span class="rf-smx-badge rf-smx-badge-red">Zor</span>`;
    return `<span class="rf-smx-badge rf-smx-badge-amber">Orta</span>`;
  }

  async function apiGet(qs) {
    const res = await fetch(`/api/exam-generator?${qs}`, { headers: getAdminHeaders() });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  async function apiPost(payload) {
    const res = await fetch("/api/exam-generator", {
      method: "POST",
      headers: getAdminHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  // =========================================================================
  // 1. YÖNETİCİ PANELİ: SORU / SINAV ÜRETİCİ
  // =========================================================================
  async function openAdminModal() {
    if (!isAdminUser()) {
      toast("Bu modül yalnızca yönetici girişi yapıldığında kullanılabilir.", "error");
      return;
    }
    let modal = document.getElementById("rf-smx-admin-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "rf-smx-admin-modal";
      modal.className = "rf-smx-backdrop";
      modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
      document.body.appendChild(modal);
    }
    renderAdminModal();
    try {
      const [allData, kazData] = await Promise.all([
        apiGet("action=list_all"),
        apiGet("action=list_kazanimlar")
      ]);
      state.savedExams = allData.exams || [];
      state.aiConfigured = allData.aiConfigured !== false;
      state.customKazanimlar = kazData.kazanimlar || [];
      renderAdminModal();
    } catch (err) {
      toast("Sunucu bağlantısı: " + err.message, "error");
    }
  }

  function renderAdminModal() {
    const modal = document.getElementById("rf-smx-admin-modal");
    if (!modal) return;
    modal.innerHTML = `
      <div class="rf-smx-shell">
        <div class="rf-smx-header">
          <div>
            <div style="font-size:11px;font-weight:900;opacity:.9;letter-spacing:.08em;text-transform:uppercase;">👑 Yönetici Paneli • Akıllı Sınav Motoru</div>
            <h2 style="font-size:1.25rem;font-weight:900;margin:2px 0 0;">Kazanım Bazlı Akıllı Soru ve Sınav Üretici</h2>
          </div>
          <button type="button" onclick="document.getElementById('rf-smx-admin-modal')?.remove()" style="background:rgba(255,255,255,.18);border:none;color:#fff;width:36px;height:36px;border-radius:50%;cursor:pointer;font-size:16px;font-weight:900;">✕</button>
        </div>

        <div class="rf-smx-tabs">
          <button type="button" class="rf-smx-tab ${state.tab === "generate" ? "active" : ""}" onclick="window.RotaliSmartExam.setTab('generate')">1. Kazanım & Üretim Ayarları</button>
          <button type="button" class="rf-smx-tab ${state.tab === "preview" ? "active" : ""}" onclick="window.RotaliSmartExam.setTab('preview')">2. Önizleme & Düzenleme (${state.generatedQuestions.length})</button>
          <button type="button" class="rf-smx-tab ${state.tab === "saved" ? "active" : ""}" onclick="window.RotaliSmartExam.setTab('saved')">3. Taslak & Yayınlar (${state.savedExams.length})</button>
        </div>

        <div class="rf-smx-body">
          ${state.loading ? `
            <div class="rf-smx-loader">
              <div class="rf-smx-spinner"></div>
              <div style="font-size:1.05rem;font-weight:900;color:#065f46;">${esc(state.loadingMsg || "Seçili kazanımlara göre sorular hazırlanıyor...")}</div>
              <div style="font-size:12px;color:#64748b;">Lütfen bekleyiniz; seçtiğiniz kazanımlar korunmaktadır.</div>
            </div>
          ` : (state.tab === "generate" ? renderGenerateTab() : state.tab === "preview" ? renderPreviewTab() : renderSavedTab())}
        </div>
      </div>
    `;
  }

  function renderGenerateTab() {
    const units = getUnitsForGrade(state.grade);
    const { unitName, outcomes } = getOutcomesForUnit(state.grade, state.unitIdx);
    const needle = state.outcomeSearch.trim().toLocaleLowerCase("tr-TR");
    const visibleOutcomes = needle
      ? outcomes.filter(o => (o.code + " " + o.text).toLocaleLowerCase("tr-TR").includes(needle))
      : outcomes;
    const progLabel = state.grade === "8" ? "MEB Öğretim Programı (LGS)" : "Türkiye Yüzyılı Maarif Modeli (TYMM)";

    return `
      <div class="space-y-4">
        ${!state.aiConfigured ? `
          <div style="padding:12px 14px;border-radius:14px;background:#fffbeb;border:1.5px solid #fcd34d;color:#92400e;font-size:13px;font-weight:700;">
            ⚠️ Sunucuda <code>GEMINI_API_KEY</code> ortam değişkeni henüz tanımlı değil. Yapay zekâ ile otomatik üretim için Cloudflare Worker sırrı eklenmelidir.
          </div>
        ` : ""}

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <!-- Sol: Hedef Bölüm, Sınıf, Ünite, Başlık -->
          <div class="rf-smx-card space-y-3">
            <h3 style="font-weight:900;font-size:15px;color:#065f46;">A. Hedef Bölüm ve Sınav Bilgileri</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block text-xs font-extrabold text-slate-600 mb-1">Yayınlanacağı Hedef Sekme</label>
                <select id="smx-target-cat" onchange="window.RotaliSmartExam.updateField('targetCategory', this.value)" class="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-bold">
                  <option value="yazili" ${state.targetCategory === "yazili" ? "selected" : ""}>YAZILIYA HAZIRLIK (Açık Uçlu)</option>
                  <option value="test" ${state.targetCategory === "test" ? "selected" : ""}>TEST / DENEME (Çoktan Seçmeli)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-extrabold text-slate-600 mb-1">Soru Türü Modu</label>
                <select onchange="window.RotaliSmartExam.updateField('questionMode', this.value)" class="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-bold">
                  <option value="acik_uclu" ${state.questionMode === "acik_uclu" ? "selected" : ""}>Açık Uçlu (MEB Ortak Sınav)</option>
                  <option value="coktan_secme" ${state.questionMode === "coktan_secme" ? "selected" : ""}>Çoktan Seçmeli (4 Şıklı A-D)</option>
                  <option value="karma" ${state.questionMode === "karma" ? "selected" : ""}>Karma Mod</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block text-xs font-extrabold text-slate-600 mb-1">Sınıf (${esc(progLabel)})</label>
                <select onchange="window.RotaliSmartExam.changeGrade(this.value)" class="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-bold">
                  ${["5", "6", "7", "8"].map(g => `<option value="${g}" ${state.grade === g ? "selected" : ""}>${g}. Sınıf Fen Bilimleri</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="block text-xs font-extrabold text-slate-600 mb-1">Ünite</label>
                <select onchange="window.RotaliSmartExam.changeUnit(this.value)" class="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-bold">
                  ${units.map((u, idx) => `<option value="${idx}" ${state.unitIdx === idx ? "selected" : ""}>${esc(u.name)}</option>`).join("")}
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-extrabold text-slate-600 mb-1">Sınav / Çalışma Başlığı</label>
              <input type="text" value="${esc(state.baslik)}" oninput="state.baslik = this.value" placeholder="Örn: 8. Sınıf 1. Dönem 1. Yazılıya Hazırlık - Mevsimler ve İklim" class="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-semibold">
            </div>
            <div>
              <label class="block text-xs font-extrabold text-slate-600 mb-1">Açıklama (Öğrencilere görünür)</label>
              <textarea rows="2" oninput="state.aciklama = this.value" placeholder="Sınav kapsamı ve yönergeler..." class="w-full p-2.5 rounded-xl border border-slate-300 text-sm">${esc(state.aciklama)}</textarea>
            </div>
          </div>

          <!-- Sağ: Soru Sayısı, Zorluk ve Tarz -->
          <div class="rf-smx-card space-y-3">
            <h3 style="font-weight:900;font-size:15px;color:#5b21b6;">B. Soru Sayısı ve Kalite Parametreleri</h3>
            <div>
              <div class="flex items-center justify-between text-xs font-extrabold text-slate-700 mb-1">
                <span>Toplam Soru Sayısı</span>
                <span class="rf-smx-badge rf-smx-badge-purple">${state.totalCount} Soru</span>
              </div>
              <div class="flex items-center gap-3">
                <input type="range" min="1" max="30" value="${state.totalCount}" oninput="window.RotaliSmartExam.setTotalCount(this.value)" class="flex-1">
                <input type="number" min="1" max="30" value="${state.totalCount}" onchange="window.RotaliSmartExam.setTotalCount(this.value)" class="w-20 p-2 rounded-xl border border-slate-300 text-center font-black text-sm">
              </div>
            </div>

            <div class="flex flex-wrap gap-2 text-xs font-bold">
              <label class="flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded-xl border ${state.distMode === "equal" ? "bg-emerald-50 border-emerald-400 text-emerald-900" : "border-slate-200"}">
                <input type="radio" name="smx-dist" ${state.distMode === "equal" ? "checked" : ""} onchange="window.RotaliSmartExam.updateField('distMode','equal')"> Eşit Dağıt
              </label>
              <label class="flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded-xl border ${state.distMode === "manual" ? "bg-purple-50 border-purple-400 text-purple-900" : "border-slate-200"}">
                <input type="radio" name="smx-dist" ${state.distMode === "manual" ? "checked" : ""} onchange="window.RotaliSmartExam.updateField('distMode','manual')"> Kazanım Bazlı Manuel Adet
              </label>
            </div>

            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="block text-[11px] font-extrabold text-emerald-700 mb-1">Kolay (%)</label>
                <input type="number" min="0" max="100" value="${state.difficulty.kolay}" onchange="window.RotaliSmartExam.setDiff('kolay', this.value)" class="w-full p-2 rounded-xl border border-emerald-200 bg-emerald-50/40 text-sm font-black text-center">
              </div>
              <div>
                <label class="block text-[11px] font-extrabold text-amber-700 mb-1">Orta (%)</label>
                <input type="number" min="0" max="100" value="${state.difficulty.orta}" onchange="window.RotaliSmartExam.setDiff('orta', this.value)" class="w-full p-2 rounded-xl border border-amber-200 bg-amber-50/40 text-sm font-black text-center">
              </div>
              <div>
                <label class="block text-[11px] font-extrabold text-red-700 mb-1">Zor (%)</label>
                <input type="number" min="0" max="100" value="${state.difficulty.zor}" onchange="window.RotaliSmartExam.setDiff('zor', this.value)" class="w-full p-2 rounded-xl border border-red-200 bg-red-50/40 text-sm font-black text-center">
              </div>
            </div>

            <div>
              <label class="block text-xs font-extrabold text-slate-600 mb-1">Soru Tarzı</label>
              <select onchange="window.RotaliSmartExam.updateField('style', this.value)" class="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-bold">
                <option value="Kısa cevaplı ve temel kavram" ${state.style === "Kısa cevaplı ve temel kavram" ? "selected" : ""}>Temel Kavram / Kısa Cevaplı</option>
                <option value="Yorum ve neden-sonuç temelli" ${state.style === "Yorum ve neden-sonuç temelli" ? "selected" : ""}>Yorum / Neden-Sonuç Temelli</option>
                <option value="Deney ve günlük yaşam senaryo analizli (LGS/beceri temelli)" ${state.style === "senaryo" || state.style.includes("Deney") ? "selected" : ""}>Deney / Senaryo Analizli (Yeni Nesil)</option>
                <option value="Tablo ve veri yorumlamalı" ${state.style.includes("Tablo") ? "selected" : ""}>Tablo / Veri Yorumlamalı</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Kazanım Seçimi Listesi -->
        <div class="rf-smx-card space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 style="font-weight:900;font-size:15px;color:#0f172a;">C. Kazanım Seçimi</h3>
              <span class="rf-smx-badge rf-smx-badge-green">Seçilen Kazanım: ${state.selectedCodes.size}</span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <input type="search" value="${esc(state.outcomeSearch)}" oninput="window.RotaliSmartExam.setSearch(this.value)" placeholder="Kazanım ara..." class="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <button type="button" onclick="window.RotaliSmartExam.selectAllVisible()" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer">Tümünü Seç</button>
              <button type="button" onclick="window.RotaliSmartExam.clearOutcomes()" class="px-3 py-1.5 rounded-xl bg-slate-200 text-slate-800 text-xs font-black cursor-pointer">Seçimi Temizle</button>
              <button type="button" onclick="window.RotaliSmartExam.promptAddKazanim('${esc(unitName)}')" class="px-3 py-1.5 rounded-xl bg-purple-600 text-white text-xs font-black cursor-pointer">+ Yeni Kazanım</button>
            </div>
          </div>

          <div class="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            ${visibleOutcomes.length === 0 ? `<div class="p-4 text-center text-xs text-slate-500 font-bold">Aramanıza uygun kazanım bulunamadı.</div>` : visibleOutcomes.map(o => {
              const checked = state.selectedCodes.has(o.code);
              const mCnt = state.manualCounts[o.code] || 1;
              return `
                <label class="flex items-start gap-2.5 p-2.5 rounded-xl border ${checked ? "bg-emerald-50 border-emerald-400" : "bg-slate-50/60 border-slate-200"} cursor-pointer">
                  <input type="checkbox" ${checked ? "checked" : ""} onchange="window.RotaliSmartExam.toggleOutcome('${esc(o.code)}')" class="mt-1">
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="rf-smx-badge rf-smx-badge-purple">${esc(o.code)}</span>
                      ${o.custom ? `<span class="rf-smx-badge rf-smx-badge-amber">Özel</span>` : ""}
                    </div>
                    <div class="text-xs sm:text-sm font-semibold text-slate-800 mt-0.5">${esc(o.text)}</div>
                  </div>
                  ${checked && state.distMode === "manual" ? `
                    <input type="number" min="1" max="15" value="${mCnt}" onclick="event.stopPropagation()" onchange="window.RotaliSmartExam.setManualCount('${esc(o.code)}', this.value)" class="w-16 p-1 rounded-lg border border-emerald-400 text-center text-xs font-black bg-white">
                  ` : ""}
                </label>
              `;
            }).join("")}
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-end gap-2">
          <button type="button" onclick="window.RotaliSmartExam.generateQuestions()" class="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-lg cursor-pointer">
            ✨ Yapay Zekâ ile Soruları Üret
          </button>
        </div>
      </div>
    `;
  }

  function renderPreviewTab() {
    if (state.generatedQuestions.length === 0) {
      return `<div class="rf-smx-card text-center py-10 space-y-2">
        <div class="text-base font-black text-slate-700">Henüz üretilmiş soru yok.</div>
        <p class="text-xs text-slate-500">1. sekmeden kazanımları seçip soru üretebilir veya kayıtlı bir taslağı açabilirsiniz.</p>
      </div>`;
    }

    return `
      <div class="space-y-4">
        <div class="rf-smx-card flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="font-black text-sm text-slate-900">${esc(state.baslik || "Başlıksız Sınav Seti")}</div>
            <div class="text-xs text-slate-500">${state.grade}. Sınıf • Hedef: <b>${state.targetCategory === "yazili" ? "YAZILIYA HAZIRLIK" : "TEST / DENEME"}</b> • ${state.generatedQuestions.length} Soru</div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="window.RotaliSmartExam.printCurrent()" class="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-black cursor-pointer">🖨️ A4 Yazdır / PDF</button>
            <button type="button" onclick="window.RotaliSmartExam.saveExam('taslak')" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer">💾 Taslak Kaydet</button>
            <button type="button" onclick="window.RotaliSmartExam.saveExam('yayinda')" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">🚀 Sitede Yayınla</button>
          </div>
        </div>

        ${state.generatedQuestions.map((q, idx) => {
          const isOpen = state.previewOpenAnswers.has(idx);
          const isMcq = q.soru_tipi === "coktan_secme";
          return `
            <div class="rf-smx-qcard">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="rf-smx-badge rf-smx-badge-slate">Soru ${idx + 1}</span>
                  <span class="rf-smx-badge rf-smx-badge-purple">${esc(q.kazanim_kodu)}</span>
                  ${diffBadge(q.zorluk)}
                  <span class="rf-smx-badge rf-smx-badge-slate">${isMcq ? "Çoktan Seçmeli" : "Açık Uçlu"}</span>
                </div>
                <div class="flex gap-1.5">
                  <button type="button" onclick="window.RotaliSmartExam.regenerateOne(${idx})" class="px-2.5 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 text-xs font-bold cursor-pointer">↻ Yeniden Üret</button>
                  <button type="button" onclick="window.RotaliSmartExam.deleteQuestion(${idx})" class="px-2.5 py-1 rounded-lg bg-red-100 hover:bg-red-200 text-red-900 text-xs font-bold cursor-pointer">Sil</button>
                </div>
              </div>

              <textarea rows="3" oninput="window.RotaliSmartExam.editQ(${idx}, 'soru_metni', this.value)" class="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900">${esc(q.soru_metni)}</textarea>

              ${isMcq ? `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                  ${["A", "B", "C", "D"].map(L => `
                    <div class="flex items-center gap-1.5">
                      <span class="font-black text-xs w-6 text-center">${L})</span>
                      <input type="text" value="${esc(q.secenekler?.[L] || "")}" oninput="window.RotaliSmartExam.editOption(${idx}, '${L}', this.value)" class="flex-1 p-2 rounded-lg border border-slate-300 text-xs font-semibold">
                    </div>
                  `).join("")}
                </div>
              ` : ""}

              <div class="mt-2.5">
                <button type="button" onclick="window.RotaliSmartExam.togglePreviewAns(${idx})" class="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-black cursor-pointer">
                  ${isOpen ? "🙈 Cevap ve Çözümü Gizle" : "👁️ Cevap ve Rubriği Göster"}
                </button>
              </div>

              ${isOpen ? `
                <div class="rf-smx-answer-box space-y-2">
                  ${isMcq ? `
                    <div class="flex items-center gap-2">
                      <span class="text-xs font-black">Doğru Seçenek:</span>
                      <select onchange="window.RotaliSmartExam.editCorrect(${idx}, this.value)" class="p-1 rounded-lg border border-emerald-400 font-black text-xs bg-white">
                        ${["A", "B", "C", "D"].map(L => `<option value="${L}" ${q.cozum_ve_rubrik?.dogru_secenek === L ? "selected" : ""}>${L}</option>`).join("")}
                      </select>
                    </div>
                    <textarea rows="2" oninput="window.RotaliSmartExam.editCR(${idx}, 'detayli_cozum', this.value)" class="w-full p-2 rounded-lg border border-emerald-300 text-xs bg-white" placeholder="Detaylı çözüm">${esc(q.cozum_ve_rubrik?.detayli_cozum || "")}</textarea>
                  ` : `
                    <div>
                      <div class="text-xs font-black mb-1">Tam Puan Örnek Cevabı:</div>
                      <textarea rows="2" oninput="window.RotaliSmartExam.editCR(${idx}, 'tam_puan_cevabi', this.value)" class="w-full p-2 rounded-lg border border-emerald-300 text-xs bg-white">${esc(q.cozum_ve_rubrik?.tam_puan_cevabi || q.cevap_metni || "")}</textarea>
                    </div>
                    <div class="text-xs"><b>Anahtar Kavramlar:</b> ${esc((q.cozum_ve_rubrik?.anahtar_kavramlar || []).join(", ") || "Belirtilmedi")}</div>
                    ${Array.isArray(q.cozum_ve_rubrik?.puanlama_rubrigi) && q.cozum_ve_rubrik.puanlama_rubrigi.length ? `
                      <div class="text-xs"><b>Puanlama Rubriği:</b><ul class="list-disc pl-5 mt-1">${q.cozum_ve_rubrik.puanlama_rubrigi.map(r => `<li>${esc(typeof r === "string" ? r : `${r.kriter || ""} (${r.puan ?? ""} p)`)}</li>`).join("")}</ul></div>
                    ` : ""}
                  `}
                </div>
              ` : ""}
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderSavedTab() {
    if (state.savedExams.length === 0) {
      return `<div class="rf-smx-card text-center py-10 text-xs font-bold text-slate-500">Henüz kaydedilmiş sınav/yazılı seti yok.</div>`;
    }
    return `
      <div class="space-y-2.5">
        ${state.savedExams.map(ex => `
          <div class="rf-smx-card flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="rf-smx-badge ${ex.durum === "yayinda" ? "rf-smx-badge-green" : "rf-smx-badge-amber"}">${ex.durum === "yayinda" ? "YAYINDA" : "TASLAK"}</span>
                <span class="rf-smx-badge rf-smx-badge-purple">${esc(ex.sinif)}. Sınıf</span>
                <span class="rf-smx-badge rf-smx-badge-slate">${ex.kategori === "yazili" ? "YAZILIYA HAZIRLIK" : "TEST / DENEME"}</span>
                <span class="rf-smx-badge rf-smx-badge-slate">${Number(ex.soru_sayisi || 0)} Soru</span>
              </div>
              <div class="font-black text-sm text-slate-900 mt-1">${esc(ex.baslik)}</div>
              <div class="text-[11px] text-slate-500">${esc(ex.unite || "")}</div>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" onclick="window.RotaliSmartExam.loadExamIntoEditor('${esc(ex.id)}')" class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer">Düzenle</button>
              <button type="button" onclick="window.RotaliSmartExam.openViewer('${esc(ex.id)}')" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer">Önizle</button>
              <button type="button" onclick="window.RotaliSmartExam.deleteExam('${esc(ex.id)}')" class="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-black cursor-pointer">Sil</button>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  // =========================================================================
  // 2. ÖĞRENCİ / AKILLI TAHTA EKRANI ("CEVAPLAR SONRA GELSİN")
  // =========================================================================
  async function openViewer(examId) {
    let modal = document.getElementById("rf-smx-viewer-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "rf-smx-viewer-modal";
      modal.className = "rf-smx-backdrop";
      modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
      document.body.appendChild(modal);
    }
    modal.innerHTML = `<div class="rf-smx-shell"><div class="rf-smx-loader"><div class="rf-smx-spinner"></div><div class="font-black text-sm text-emerald-800">Sınav yükleniyor...</div></div></div>`;

    try {
      const data = await apiGet(`action=get_exam&id=${encodeURIComponent(examId)}`);
      state.viewerExam = data.exam;
      state.viewerQuestions = data.sorular || [];
      state.viewerAnswersShown = new Set();
      state.viewerAllShown = false;
      state.viewerChoices = {};
      state.viewerWritten = {};
      state.viewerSubmitted = false;
      state.presentationMode = false;
      state.presentationIndex = 0;
      renderViewer();
    } catch (err) {
      modal.innerHTML = `<div class="rf-smx-shell p-6 text-center space-y-3"><div class="font-black text-red-700">Sınav açılamadı: ${esc(err.message)}</div><button type="button" onclick="document.getElementById('rf-smx-viewer-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-800 text-white font-bold text-xs cursor-pointer">Kapat</button></div>`;
    }
  }

  function renderViewer() {
    const modal = document.getElementById("rf-smx-viewer-modal");
    const ex = state.viewerExam;
    if (!modal || !ex) return;
    const isYazili = ex.kategori === "yazili";
    const qs = state.viewerQuestions;

    let scoreSummaryHtml = "";
    if (!isYazili && state.viewerSubmitted) {
      let dogru = 0, yanlis = 0, bos = 0;
      for (const q of qs) {
        const picked = state.viewerChoices[q.id];
        const ans = String(q.cozum_ve_rubrik?.dogru_secenek || q.cevap_metni || "").toUpperCase();
        if (!picked) bos++;
        else if (picked === ans) dogru++;
        else yanlis++;
      }
      const net = Math.max(0, dogru - yanlis / 3).toFixed(2);
      const puan = Math.round((dogru / Math.max(1, qs.length)) * 100);
      scoreSummaryHtml = `
        <div class="rf-smx-card mb-4" style="background:linear-gradient(135deg,#ecfdf5,#f5f3ff);border:2px solid #10b981;">
          <div class="flex flex-wrap items-center justify-around gap-3 text-center">
            <div><div class="text-xs font-bold text-emerald-700">Doğru</div><div class="text-2xl font-black text-emerald-900">${dogru}</div></div>
            <div><div class="text-xs font-bold text-red-700">Yanlış</div><div class="text-2xl font-black text-red-900">${yanlis}</div></div>
            <div><div class="text-xs font-bold text-slate-600">Boş</div><div class="text-2xl font-black text-slate-900">${bos}</div></div>
            <div><div class="text-xs font-bold text-purple-700">Net</div><div class="text-2xl font-black text-purple-900">${net}</div></div>
            <div><div class="text-xs font-bold text-indigo-700">Puan</div><div class="text-2xl font-black text-indigo-900">${puan} / 100</div></div>
          </div>
        </div>
      `;
    }

    const displayList = state.presentationMode ? [qs[state.presentationIndex]].filter(Boolean) : qs;

    modal.innerHTML = `
      <div class="rf-smx-shell ${state.presentationMode ? "rf-smx-smartboard" : ""}">
        <div class="rf-smx-header">
          <div class="min-w-0">
            <div style="font-size:11px;font-weight:900;opacity:.9;text-transform:uppercase;">${esc(ex.sinif)}. Sınıf • ${isYazili ? "YAZILIYA HAZIRLIK (Açık Uçlu)" : "TEST / DENEME (Çoktan Seçmeli)"}</div>
            <h2 style="font-size:1.2rem;font-weight:900;margin:2px 0 0;">${esc(ex.baslik)}</h2>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="window.RotaliSmartExam.togglePresentation()" class="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer" style="background:${state.presentationMode ? "#f59e0b" : "rgba(255,255,255,.2)"};color:#fff;border:none;">
              🖥️ ${state.presentationMode ? "Sunum Modundan Çık" : "Öğretmen Sunum Modu"}
            </button>
            <button type="button" onclick="window.RotaliSmartExam.openPrintDialog()" class="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer" style="background:rgba(255,255,255,.2);color:#fff;border:none;">
              🖨️ Yazdır / PDF
            </button>
            <button type="button" onclick="document.getElementById('rf-smx-viewer-modal')?.remove()" style="background:rgba(255,255,255,.2);border:none;color:#fff;width:34px;height:34px;border-radius:50%;cursor:pointer;font-weight:900;">✕</button>
          </div>
        </div>

        <div class="rf-smx-body">
          ${ex.aciklama ? `<p class="text-sm text-slate-600 font-medium mb-3">${esc(ex.aciklama)}</p>` : ""}

          ${isYazili && !state.presentationMode ? `
            <div class="flex justify-end mb-3">
              <button type="button" onclick="window.RotaliSmartExam.toggleAllViewerAns()" class="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-black cursor-pointer">
                ${state.viewerAllShown ? "🙈 Tüm Cevapları Gizle" : "👁️ Tüm Cevapları Göster"}
              </button>
            </div>
          ` : ""}

          ${scoreSummaryHtml}

          ${displayList.map(q => {
            const idx = qs.indexOf(q);
            const isMcq = q.soru_tipi === "coktan_secme";
            const ansVisible = state.viewerAllShown || state.viewerAnswersShown.has(q.id) || state.viewerSubmitted;
            const correctL = String(q.cozum_ve_rubrik?.dogru_secenek || q.cevap_metni || "").toUpperCase();
            const pickedL = state.viewerChoices[q.id] || "";
            return `
              <div class="rf-smx-qcard">
                <div class="flex flex-wrap items-center gap-1.5 mb-2.5">
                  <span class="rf-smx-badge rf-smx-badge-slate">Soru ${idx + 1} / ${qs.length}</span>
                  <span class="rf-smx-badge rf-smx-badge-purple">${esc(q.kazanim_kodu)}</span>
                  ${diffBadge(q.zorluk)}
                </div>
                <div class="rf-smx-qstem mb-4">${esc(q.soru_metni)}</div>

                ${isMcq ? `
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    ${["A", "B", "C", "D"].map(L => {
                      let cls = "rf-smx-opt";
                      if (ansVisible && L === correctL) cls += " correct";
                      else if (ansVisible && pickedL === L && L !== correctL) cls += " wrong";
                      else if (pickedL === L) cls += " selected";
                      return `
                        <button type="button" class="${cls}" onclick="window.RotaliSmartExam.pickOption('${esc(q.id)}', '${L}')">
                          <span class="font-black">${L})</span>
                          <span>${esc(q.secenekler?.[L] || "")}</span>
                        </button>
                      `;
                    }).join("")}
                  </div>
                ` : `
                  <div class="space-y-2">
                    <textarea rows="3" oninput="window.RotaliSmartExam.setWritten('${esc(q.id)}', this.value)" placeholder="İstersen kendi cevabını buraya yazıp örnek cevapla karşılaştırabilirsin..." class="w-full p-3 rounded-xl border border-slate-300 text-sm">${esc(state.viewerWritten[q.id] || "")}</textarea>
                  </div>
                `}

                <div class="mt-3 flex flex-wrap gap-2">
                  ${(isYazili || state.presentationMode) ? `
                    <button type="button" onclick="window.RotaliSmartExam.toggleViewerAns('${esc(q.id)}')" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">
                      ${ansVisible ? "🙈 Cevabı Gizle" : (state.viewerWritten[q.id] ? "📊 Örnek Cevap ile Karşılaştır" : "👁️ Cevabı Gör")}
                    </button>
                  ` : ""}
                </div>

                ${ansVisible ? `
                  <div class="rf-smx-answer-box space-y-1.5">
                    ${isMcq ? `
                      <div><b>Doğru Cevap:</b> ${esc(correctL)}</div>
                      <div><b>Çözüm:</b> ${esc(q.cozum_ve_rubrik?.detayli_cozum || "")}</div>
                    ` : `
                      <div><b>Örnek Tam Puan Cevabı:</b> ${esc(q.cozum_ve_rubrik?.tam_puan_cevabi || q.cevap_metni || "")}</div>
                      ${(q.cozum_ve_rubrik?.anahtar_kavramlar || []).length ? `<div><b>Anahtar Kavramlar:</b> ${esc(q.cozum_ve_rubrik.anahtar_kavramlar.join(", "))}</div>` : ""}
                      ${(q.cozum_ve_rubrik?.puanlama_rubrigi || []).length ? `<div><b>Puanlama Rubriği:</b><ul class="list-disc pl-5 mt-1">${q.cozum_ve_rubrik.puanlama_rubrigi.map(r => `<li>${esc(typeof r === "string" ? r : `${r.kriter || ""} (${r.puan ?? ""} p)`)}</li>`).join("")}</ul></div>` : ""}
                    `}
                  </div>
                ` : ""}
              </div>
            `;
          }).join("")}

          ${state.presentationMode ? `
            <div class="flex items-center justify-between gap-2 mt-2">
              <button type="button" ${state.presentationIndex <= 0 ? "disabled" : ""} onclick="window.RotaliSmartExam.movePresentation(-1)" class="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-black text-sm cursor-pointer disabled:opacity-40">← Önceki</button>
              <span class="font-black text-sm text-slate-700">${state.presentationIndex + 1} / ${qs.length}</span>
              <button type="button" ${state.presentationIndex >= qs.length - 1 ? "disabled" : ""} onclick="window.RotaliSmartExam.movePresentation(1)" class="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-black text-sm cursor-pointer disabled:opacity-40">Sonraki →</button>
            </div>
          ` : (isYazili ? `
            <div class="flex justify-end mt-2">
              <button type="button" onclick="window.RotaliSmartExam.toggleAllViewerAns()" class="px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-black cursor-pointer">
                ${state.viewerAllShown ? "🙈 Tüm Cevapları Gizle" : "👁️ Tüm Cevapları Göster"}
              </button>
            </div>
          ` : `
            <div class="flex justify-center mt-4">
              <button type="button" onclick="window.RotaliSmartExam.submitTest()" class="px-7 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black shadow-lg cursor-pointer">
                ✅ Testi Bitir ve Cevapları Gör
              </button>
            </div>
          `)}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 3. A4 YAZDIR / PDF ÇIKTISI (CEVAP ANAHTARI AYRI SAYFADA)
  // =========================================================================
  function openPrintHtml(exam, sorular, { includeAnswerKey = true, fontFamily = "serif" } = {}) {
    const win = window.open("", "_blank");
    if (!win) { toast("Lütfen tarayıcıda açılır pencereye (popup) izin verin.", "error"); return; }
    const fam = fontFamily === "serif" ? "'Times New Roman', Georgia, serif" : "Arial, 'Segoe UI', sans-serif";
    const isYazili = exam.kategori === "yazili";

    const qHtml = sorular.map((q, i) => {
      const isMcq = q.soru_tipi === "coktan_secme";
      return `
        <div style="margin-bottom:18px;break-inside:avoid;">
          <div style="font-weight:bold;margin-bottom:6px;">${i + 1}. ${esc(q.soru_metni)}</div>
          ${isMcq ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 18px;padding-left:14px;font-size:11.5pt;">
              ${["A", "B", "C", "D"].map(L => `<div><b>${L})</b> ${esc(q.secenekler?.[L] || "")}</div>`).join("")}
            </div>
          ` : `
            <div style="margin-top:8px;">
              ${"<div style='border-bottom:1px dotted #64748b;height:24px;'></div>".repeat(4)}
            </div>
          `}
        </div>
      `;
    }).join("");

    const ansHtml = includeAnswerKey ? `
      <div style="page-break-before:always;padding-top:10px;">
        <h2 style="text-align:center;border-bottom:2px solid #0f172a;padding-bottom:6px;margin-bottom:16px;">CEVAP ANAHTARI — ${esc(exam.baslik)}</h2>
        ${sorular.map((q, i) => {
          const isMcq = q.soru_tipi === "coktan_secme";
          return `
            <div style="margin-bottom:10px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;break-inside:avoid;">
              <div><b>${i + 1}. (${esc(q.kazanim_kodu)} • ${esc(q.zorluk)})</b> — ${isMcq ? `<b>Doğru: ${esc(q.cozum_ve_rubrik?.dogru_secenek || q.cevap_metni)}</b>` : ""}</div>
              <div style="font-size:10.5pt;margin-top:3px;">${esc(isMcq ? (q.cozum_ve_rubrik?.detayli_cozum || "") : (q.cozum_ve_rubrik?.tam_puan_cevabi || q.cevap_metni || ""))}</div>
            </div>
          `;
        }).join("")}
      </div>
    ` : "";

    win.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(exam.baslik)}</title>
      <style>
        @page { size: A4; margin: 16mm; }
        body { font-family: ${fam}; color: #000; background: #fff; font-size: 12pt; line-height: 1.5; }
        .head-box { border: 2px solid #000; padding: 10px 14px; margin-bottom: 18px; }
        .no-print { text-align:right; margin-bottom:10px; }
        @media print { .no-print { display:none; } }
      </style>
    </head><body>
      <div class="no-print"><button onclick="window.print()" style="padding:8px 16px;font-weight:bold;cursor:pointer;">🖨️ Yazdır / PDF Kaydet</button></div>
      <div class="head-box">
        <div style="text-align:center;font-weight:bold;font-size:13.5pt;">ROTALI FENCİ — ${esc(exam.sinif)}. SINIF FEN BİLİMLERİ</div>
        <div style="text-align:center;font-size:12pt;margin-top:2px;">${esc(exam.baslik)}</div>
        <div style="display:flex;justify-content:space-between;margin-top:10px;font-size:10.5pt;">
          <span>Adı Soyadı: _______________________</span>
          <span>Sınıf / No: ____________</span>
          <span>${isYazili ? "Puan: ______" : "Doğru/Yanlış: ____ / ____"}</span>
        </div>
      </div>
      ${qHtml}
      ${ansHtml}
    </body></html>`);
    win.document.close();
  }

  function showPrintChoice(exam, sorular) {
    const old = document.getElementById("rf-smx-print-modal");
    if (old) old.remove();
    const m = document.createElement("div");
    m.id = "rf-smx-print-modal";
    m.className = "rf-smx-backdrop";
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    m.innerHTML = `
      <div class="rf-smx-card" style="max-width:420px;width:100%;">
        <h3 style="font-weight:900;font-size:16px;margin-bottom:10px;">🖨️ A4 Yazdır / PDF Seçenekleri</h3>
        <div class="space-y-2 text-sm font-bold">
          <label class="flex items-center gap-2"><input type="radio" name="smx-p-mode" value="only" checked> Sadece Sorular</label>
          <label class="flex items-center gap-2"><input type="radio" name="smx-p-mode" value="both"> Sorular + Ayrı Sayfada Cevap Anahtarı</label>
        </div>
        <div class="mt-3">
          <label class="text-xs font-extrabold text-slate-600">Yazı Tipi</label>
          <select id="smx-p-font" class="w-full p-2 rounded-xl border border-slate-300 text-sm font-bold mt-1">
            <option value="serif">Times New Roman (Serif)</option>
            <option value="sans">Arial / Net Sans-Serif</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-2 mt-4">
          <button type="button" onclick="document.getElementById('rf-smx-print-modal')?.remove()" class="py-2 rounded-xl bg-slate-200 font-bold text-xs cursor-pointer">İptal</button>
          <button type="button" id="smx-p-go" class="py-2 rounded-xl bg-emerald-600 text-white font-black text-xs cursor-pointer">PDF / Yazdır Aç</button>
        </div>
      </div>
    `;
    document.body.appendChild(m);
    m.querySelector("#smx-p-go").onclick = () => {
      const mode = m.querySelector("input[name='smx-p-mode']:checked")?.value || "only";
      const font = m.querySelector("#smx-p-font")?.value || "serif";
      m.remove();
      openPrintHtml(exam, sorular, { includeAnswerKey: mode === "both", fontFamily: font });
    };
  }

  window.RotaliSmartExam = {
    openAdminModal,
    openViewer,
    setTab(t) { state.tab = t; renderAdminModal(); },
    updateField(k, v) {
      state[k] = v;
      if (k === "targetCategory") state.questionMode = v === "yazili" ? "acik_uclu" : "coktan_secme";
      renderAdminModal();
    },
    changeGrade(g) { state.grade = g; state.unitIdx = 0; state.selectedCodes.clear(); renderAdminModal(); },
    changeUnit(idx) { state.unitIdx = parseInt(idx, 10) || 0; state.selectedCodes.clear(); renderAdminModal(); },
    setSearch(v) { state.outcomeSearch = v; renderAdminModal(); },
    setTotalCount(v) { state.totalCount = Math.min(30, Math.max(1, parseInt(v, 10) || 1)); renderAdminModal(); },
    setDiff(k, v) { state.difficulty[k] = Math.min(100, Math.max(0, parseInt(v, 10) || 0)); },
    setManualCount(code, v) { state.manualCounts[code] = Math.min(15, Math.max(1, parseInt(v, 10) || 1)); },
    toggleOutcome(code) {
      if (state.selectedCodes.has(code)) state.selectedCodes.delete(code);
      else state.selectedCodes.add(code);
      renderAdminModal();
    },
    selectAllVisible() {
      const { outcomes } = getOutcomesForUnit(state.grade, state.unitIdx);
      for (const o of outcomes) state.selectedCodes.add(o.code);
      renderAdminModal();
    },
    clearOutcomes() { state.selectedCodes.clear(); renderAdminModal(); },
    async promptAddKazanim(unitName) {
      const kod = prompt("Yeni kazanım kodu (örn: FB.8.1.3):");
      if (!kod) return;
      const metin = prompt("Kazanım tam metni:");
      if (!metin) return;
      try {
        const res = await apiPost({ action: "save_kazanim", sinif: state.grade, unite: unitName || "Genel", kod, metin });
        state.customKazanimlar.push(res.kazanim);
        state.selectedCodes.add(res.kazanim.kod);
        toast("Yeni kazanım eklendi.", "success");
        renderAdminModal();
      } catch (err) { toast(err.message, "error"); }
    },
    async generateQuestions() {
      const { unitName, outcomes } = getOutcomesForUnit(state.grade, state.unitIdx);
      const picked = outcomes.filter(o => state.selectedCodes.has(o.code));
      if (picked.length === 0) { toast("Lütfen en az bir kazanım seçiniz.", "error"); return; }
      const distribution = state.distMode === "manual"
        ? picked.map(o => ({ code: o.code, count: state.manualCounts[o.code] || 1 }))
        : [];
      state.loading = true;
      state.loadingMsg = "Seçili kazanımlara göre sorular hazırlanıyor...";
      renderAdminModal();
      try {
        const data = await apiPost({
          action: "generate_questions",
          grade: state.grade,
          unit: unitName,
          kategori: state.targetCategory,
          soruTipi: state.questionMode,
          totalCount: state.totalCount,
          difficulty: state.difficulty,
          style: state.style,
          outcomes: picked,
          distribution
        });
        state.generatedQuestions = data.sorular || [];
        state.previewOpenAnswers = new Set();
        state.tab = "preview";
        toast(`${state.generatedQuestions.length} soru hazırlandı.`, "success");
      } catch (err) {
        toast("Üretim hatası: " + err.message, "error");
      } finally {
        state.loading = false;
        renderAdminModal();
      }
    },
    async regenerateOne(idx) {
      const prev = state.generatedQuestions[idx];
      if (!prev) return;
      const { unitName, outcomes } = getOutcomesForUnit(state.grade, state.unitIdx);
      const targetOutcome = outcomes.find(o => o.code === prev.kazanim_kodu) || { code: prev.kazanim_kodu || "FB", text: prev.kazanim_kodu || unitName };
      state.loading = true;
      state.loadingMsg = `Soru ${idx + 1} yeniden üretiliyor...`;
      renderAdminModal();
      try {
        const data = await apiPost({
          action: "regenerate_question",
          grade: state.grade,
          unit: unitName,
          kategori: state.targetCategory,
          soruTipi: prev.soru_tipi,
          outcomes: [targetOutcome],
          previousQuestion: prev.soru_metni
        });
        if (data.sorular && data.sorular[0]) {
          state.generatedQuestions[idx] = { ...data.sorular[0], sira_no: idx + 1 };
          toast(`Soru ${idx + 1} yenilendi.`, "success");
        }
      } catch (err) {
        toast("Yeniden üretim hatası: " + err.message, "error");
      } finally {
        state.loading = false;
        renderAdminModal();
      }
    },
    deleteQuestion(idx) { state.generatedQuestions.splice(idx, 1); renderAdminModal(); },
    togglePreviewAns(idx) {
      if (state.previewOpenAnswers.has(idx)) state.previewOpenAnswers.delete(idx);
      else state.previewOpenAnswers.add(idx);
      renderAdminModal();
    },
    editQ(idx, field, val) { if (state.generatedQuestions[idx]) state.generatedQuestions[idx][field] = val; },
    editOption(idx, L, val) { if (state.generatedQuestions[idx]?.secenekler) state.generatedQuestions[idx].secenekler[L] = val; },
    editCorrect(idx, val) {
      const q = state.generatedQuestions[idx];
      if (!q) return;
      q.cevap_metni = val;
      q.cozum_ve_rubrik = { ...(q.cozum_ve_rubrik || {}), dogru_secenek: val };
    },
    editCR(idx, key, val) {
      const q = state.generatedQuestions[idx];
      if (!q) return;
      q.cozum_ve_rubrik = { ...(q.cozum_ve_rubrik || {}), [key]: val };
      if (key === "tam_puan_cevabi") q.cevap_metni = val;
    },
    async saveExam(durum) {
      const { unitName } = getOutcomesForUnit(state.grade, state.unitIdx);
      const baslik = state.baslik.trim() || `${state.grade}. Sınıf ${state.targetCategory === "yazili" ? "Yazılıya Hazırlık" : "Test"} Çalışması`;
      try {
        const res = await apiPost({
          action: "save_exam",
          id: state.editingId || undefined,
          baslik,
          aciklama: state.aciklama,
          kategori: state.targetCategory,
          sinif: state.grade,
          unite: unitName,
          durum,
          sorular: state.generatedQuestions
        });
        state.editingId = res.id;
        toast(durum === "yayinda" ? "Sınav sitede yayınlandı!" : "Taslak kaydedildi.", "success");
        const all = await apiGet("action=list_all");
        state.savedExams = all.exams || [];
        if (durum === "yayinda" && typeof window.CloudSyncManager?.loadFromCloud === "function") {
          window.CloudSyncManager.loadFromCloud(true).catch(() => {});
        }
        renderAdminModal();
      } catch (err) {
        toast("Kayıt hatası: " + err.message, "error");
      }
    },
    async loadExamIntoEditor(id) {
      try {
        const data = await apiGet(`action=get_exam&id=${encodeURIComponent(id)}`);
        const ex = data.exam;
        state.editingId = ex.id;
        state.baslik = ex.baslik;
        state.aciklama = ex.aciklama || "";
        state.grade = String(ex.sinif);
        state.targetCategory = ex.kategori;
        state.generatedQuestions = data.sorular || [];
        state.tab = "preview";
        renderAdminModal();
      } catch (err) { toast(err.message, "error"); }
    },
    async deleteExam(id) {
      if (!confirm("Bu sınav setini silmek istediğinizden emin misiniz?")) return;
      try {
        await apiPost({ action: "delete_exam", id });
        state.savedExams = state.savedExams.filter(x => x.id !== id);
        toast("Sınav seti silindi.", "success");
        renderAdminModal();
      } catch (err) { toast(err.message, "error"); }
    },
    printCurrent() {
      showPrintChoice(
        { baslik: state.baslik || "Sınav Kağıdı", sinif: state.grade, kategori: state.targetCategory },
        state.generatedQuestions
      );
    },
    openPrintDialog() {
      if (state.viewerExam) showPrintChoice(state.viewerExam, state.viewerQuestions);
    },
    togglePresentation() { state.presentationMode = !state.presentationMode; state.presentationIndex = 0; renderViewer(); },
    movePresentation(delta) {
      const n = state.viewerQuestions.length;
      state.presentationIndex = Math.min(n - 1, Math.max(0, state.presentationIndex + delta));
      renderViewer();
    },
    toggleViewerAns(qId) {
      if (state.viewerAnswersShown.has(qId)) state.viewerAnswersShown.delete(qId);
      else state.viewerAnswersShown.add(qId);
      renderViewer();
    },
    toggleAllViewerAns() { state.viewerAllShown = !state.viewerAllShown; renderViewer(); },
    pickOption(qId, L) { if (!state.viewerSubmitted) { state.viewerChoices[qId] = L; renderViewer(); } },
    setWritten(qId, v) { state.viewerWritten[qId] = v; },
    submitTest() { state.viewerSubmitted = true; renderViewer(); }
  };
})();
