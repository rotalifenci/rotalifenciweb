/**
 * Rotalı Fenci — TÜBİTAK 2204-B Kaynak Havuzu, Öğrenci Görevlendirme & Soft-Delete Modülü
 * Proje 1 (proje-tarih): 40 Sivas Tarihî Eseri — Öğrenci kartları → Atanan eserler → Kaynak havuzu
 * Proje 2 (proje-bilim): 92 Bilim İnsanı — Öğrenci kartları → Atanan bilim insanları → Kaynak havuzu
 * Proje 3 (proje-siyer): Dijital Siyer ve Değerler — 5 Öğrenci kartı (yıl/konu yok) + Genel Kaynak Havuzu
 */
(function () {
  const ALLOWED_EXT_LIST = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "jpg", "jpeg", "png", "webp", "txt"];
  const ACCEPT_ATTR = ALLOWED_EXT_LIST.map(e => "." + e).join(",");
  const PAGE_SIZE = 50;

  const AVATAR_GRADIENTS = [
    "from-amber-500 to-orange-600",
    "from-cyan-500 to-blue-600",
    "from-emerald-500 to-teal-600",
    "from-violet-500 to-purple-600",
    "from-rose-500 to-pink-600",
    "from-indigo-500 to-blue-700"
  ];

  const state = {
    projectId: null,
    session: null,
    projData: null,
    escapeHtml: (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"),
    totals: { files: 0, links: 0, total: 0 },
    countsByItem: {},
    countsByStudent: [],
    assignments: {},         // server overrides from tubitak_pool_assignments { [itemId]: { studentId, studentName, updatedAt } }
    customItems: [],         // dynamic scientists/topics from tubitak_pool_custom_items
    memberships: [],         // reversible team memberships from tubitak_pool_memberships
    trashCount: 0,
    trashResources: [],
    trashLoading: false,
    recentResources: [],
    storageStatus: null,
    // Navigation state
    activeTab: "students",   // "students" | "all_items" | "genel" | "recent" | "trash" | "unmatched"
    selectedStudentId: null, // clicked student card id
    expandedItemIds: new Set(),
    itemResources: {},       // { [itemId]: { resources: [], filteredTotal, hasMore, loading, offset } }
    itemSearch: "",
    itemFilterMode: "all",   // all | has | empty
    studentFilter: "all",
    // Project 3 (genel)
    genelType: "all",        // all | file | link
    genelSort: "newest",     // newest | oldest
    genelQuery: "",
    // Uploads queue per itemId
    uploadsByItem: {},
    isSubmitting: false,
    searchDebounce: null
  };

  function esc(v) { return state.escapeHtml(v); }
  function authHeader() { return state.session && state.session.token ? { Authorization: "Bearer " + state.session.token } : {}; }
  function isTeacher() { return Boolean(state.session && state.session.role === "teacher" && state.session.projectId === "all"); }
  function isGenelProject() { return state.projectId === "proje-siyer"; }
  function isFenProject() { return state.projectId === "proje-fen"; }

  function canDelete(res) {
    if (!state.session || !res) return false;
    if (isTeacher()) return true;
    return res.projectId === state.session.projectId && res.studentId === state.session.studentId;
  }

  function getInitials(name) {
    const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase("tr-TR");
    return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase("tr-TR");
  }

  function getAvatarGradient(index) {
    return AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length];
  }

  function getTeam() {
    const base = (state.projData && Array.isArray(state.projData.studentTeam)) ? state.projData.studentTeam : [];
    const byId = new Map();
    for (const s of base) byId.set(s.id, { ...s });
    for (const m of (state.memberships || [])) {
      if (m.status === "removed" || m.status === "transferred") {
        byId.delete(m.studentId);
      } else if (m.status === "active") {
        const prev = byId.get(m.studentId) || {};
        byId.set(m.studentId, {
          ...prev,
          id: m.studentId,
          name: m.studentName || prev.name || m.studentId,
          groupLabel: m.groupLabel || prev.groupLabel || "EKİP"
        });
      }
    }
    return Array.from(byId.values());
  }

  function getItems() {
    const base = (state.projData && Array.isArray(state.projData.items)) ? state.projData.items : [];
    const byId = new Map();
    for (const it of base) byId.set(it.id, it);
    for (const ci of (state.customItems || [])) {
      byId.set(ci.id, { ...(byId.get(ci.id) || {}), id: ci.id, title: ci.title, name: ci.title, notes: ci.notes || "", isCustom: true });
    }
    return Array.from(byId.values());
  }

  function getItemAssignedStudentId(it) {
    if (!it) return "";
    const override = state.assignments[it.id];
    if (override && override.studentId) return override.studentId;
    return it.assignedStudentId || "";
  }

  function getStudentById(stuId) {
    return getTeam().find(s => s.id === stuId) || null;
  }

  function isPendingReassignment(it) {
    const sid = getItemAssignedStudentId(it);
    if (!sid) return true;
    return !getStudentById(sid);
  }

  function getItemLabel(itemId) {
    if (!itemId || itemId === "genel") return "";
    const found = getItems().find(it => it.id === itemId);
    return found ? (found.title || found.name || itemId) : itemId;
  }

  function getStudentAssignedItems(stuId) {
    if (isGenelProject()) return [];
    return getItems().filter(it => getItemAssignedStudentId(it) === stuId);
  }

  function getStudentCounts(stuId) {
    const hit = state.countsByStudent.find(s => s.studentId === stuId);
    return hit ? { files: Number(hit.files || 0), links: Number(hit.links || 0), total: Number(hit.total || 0) } : { files: 0, links: 0, total: 0 };
  }

  function getUnmatchedStudentCounts() {
    const teamIds = new Set(getTeam().map(s => s.id));
    return state.countsByStudent.filter(s => !s.studentId || !teamIds.has(s.studentId));
  }

  function getProjectLabel(pid) {
    if (pid === "proje-tarih") return "Sivas Tarihî Eserleri — Kaynak Havuzu";
    if (pid === "proje-bilim") return "Asya’nın Kandilleri — Matematik";
    if (pid === "proje-siyer") return "Dijital Siyer ve Değerler — Kaynak Havuzu";
    if (pid === "proje-fen") return "Bilimin Rotasını Çizenler — Fen Bilimleri";
    return "Kaynak Havuzu";
  }

  function formatBytes(bytes) {
    const b = Number(bytes || 0);
    if (b >= 1_000_000_000) return (b / 1_000_000_000).toFixed(2) + " GB";
    if (b >= 1_000_000) return (b / 1_000_000).toFixed(2) + " MB";
    if (b >= 1_000) return (b / 1_000).toFixed(1) + " KB";
    return b + " B";
  }

  function formatDateTr(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
    } catch { return String(iso).slice(0, 16); }
  }

  function getFileIconMeta(res) {
    if (res.resourceType === "link") return { icon: "fa-solid fa-link", color: "text-blue-600", bg: "bg-blue-50 border-blue-200", label: "Bağlantı" };
    const ext = String(res.fileExt || "").toLowerCase();
    if (ext === "pdf") return { icon: "fa-solid fa-file-pdf", color: "text-red-600", bg: "bg-red-50 border-red-200", label: "PDF" };
    if (ext === "doc" || ext === "docx") return { icon: "fa-solid fa-file-word", color: "text-blue-700", bg: "bg-blue-50 border-blue-200", label: "Word" };
    if (ext === "ppt" || ext === "pptx") return { icon: "fa-solid fa-file-powerpoint", color: "text-orange-600", bg: "bg-orange-50 border-orange-200", label: "PowerPoint" };
    if (ext === "xls" || ext === "xlsx") return { icon: "fa-solid fa-file-excel", color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200", label: "Excel" };
    if (["jpg", "jpeg", "png", "webp"].includes(ext)) return { icon: "fa-solid fa-file-image", color: "text-violet-600", bg: "bg-violet-50 border-violet-200", label: ext.toUpperCase() };
    return { icon: "fa-solid fa-file-lines", color: "text-slate-600", bg: "bg-slate-50 border-slate-200", label: (ext || "DOSYA").toUpperCase() };
  }

  function isPreviewable(res) {
    if (!res || res.resourceType !== "file") return false;
    return ["pdf", "jpg", "jpeg", "png", "webp", "txt"].includes(String(res.fileExt || "").toLowerCase());
  }

  function fileUrl(res, download = false) {
    const tok = encodeURIComponent(state.session?.token || "");
    return `/api/tubitak-pool/file/${encodeURIComponent(res.id)}?token=${tok}${download ? "&download=1" : ""}`;
  }

  function toast(msg, type = "info") {
    if (typeof window.showToast === "function") {
      window.showToast(msg, type);
      return;
    }
    let el = document.getElementById("rf-pool-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "rf-pool-toast";
      document.body.appendChild(el);
    }
    el.className = "fixed bottom-6 left-1/2 -translate-x-1/2 z-[100000] px-4 py-2.5 rounded-2xl text-xs font-bold shadow-2xl border max-w-[92vw] text-center " +
      (type === "success" ? "bg-emerald-700 text-white border-emerald-500" : type === "error" ? "bg-red-700 text-white border-red-500" : "bg-slate-900 text-white border-slate-700");
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.display = "none"; }, 3500);
  }

  function resetState() {
    if (state.searchDebounce) {
      clearTimeout(state.searchDebounce);
      state.searchDebounce = null;
    }
    state.projectId = null;
    state.session = null;
    state.projData = null;
    state.totals = { files: 0, links: 0, total: 0 };
    state.countsByItem = {};
    state.countsByStudent = [];
    state.assignments = {};
    state.customItems = [];
    state.memberships = [];
    state.trashCount = 0;
    state.trashResources = [];
    state.trashLoading = false;
    state.recentResources = [];
    state.storageStatus = null;
    state.activeTab = "students";
    state.selectedStudentId = null;
    state.expandedItemIds = new Set();
    state.itemResources = {};
    state.itemSearch = "";
    state.itemFilterMode = "all";
    state.studentFilter = "all";
    state.genelType = "all";
    state.genelSort = "newest";
    state.genelQuery = "";
    state.uploadsByItem = {};
    state.isSubmitting = false;
  }

  function renderWorkspace({ session, activeProjectId, projData, escapeHtml }) {
    if (state.projectId !== activeProjectId) {
      const oldEsc = state.escapeHtml;
      resetState();
      state.escapeHtml = typeof escapeHtml === "function" ? escapeHtml : oldEsc;
      state.projectId = activeProjectId;
      state.activeTab = "students";
      state.selectedStudentId = null;
    }
    state.session = session;
    state.projData = projData || {};
    if (typeof escapeHtml === "function") state.escapeHtml = escapeHtml;

    const teacher = isTeacher();
    const isFen = activeProjectId === "proje-fen";
    const headerCls = isFen
      ? "rounded-3xl bg-gradient-to-r from-slate-950 via-teal-950 to-emerald-950 text-white p-4 sm:p-5 border border-teal-700/50 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      : "rounded-3xl bg-slate-900 text-white p-4 sm:p-5 border border-slate-800 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4";
    const badgeText = isFen
      ? "FEN BİLİMLERİ | TÜBİTAK ARAŞTIRMA PROJESİ"
      : (activeProjectId === "proje-bilim" ? "MATEMATİK | TÜBİTAK ARAŞTIRMA PROJESİ" : "KAYNAK HAVUZU");

    return `
      <div id="rf-tubitak-pool-root" class="max-w-[1440px] mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-5">
        <!-- Üst Oturum ve Proje Geçiş Çubuğu -->
        <div class="${headerCls}">
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-11 h-11 rounded-2xl bg-gradient-to-tr ${isFen ? "from-teal-500 to-emerald-500" : (projData?.color || "from-amber-500 to-orange-600")} text-white flex items-center justify-center text-lg shadow-md shrink-0">
              <i class="${isFen ? "fa-solid fa-microscope" : (projData?.icon || "fa-solid fa-folder-open")}"></i>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-white/10 ${isFen ? "text-teal-200 border-teal-400/30" : "text-amber-300 border-white/15"} border uppercase">${badgeText}</span>
                ${teacher
                  ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-200 border border-rose-500/30">👑 ÖĞRETMEN: ${esc(session.studentName || "rotali58")}</span>`
                  : `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-200 border border-cyan-500/30">👤 ${esc(session.studentName || "Öğrenci")}</span>`
                }
              </div>
              <h2 class="text-base sm:text-xl font-black text-white tracking-tight truncate">${esc(isFen ? "BİLİMİN ROTASINI ÇİZENLER" : (projData?.title || getProjectLabel(activeProjectId)))}</h2>
              ${isFen ? `<p class="text-[11px] font-bold text-teal-200/90 mt-0.5 flex items-center gap-2"><span><i class="fa-solid fa-atom mr-1"></i>Atom</span><span><i class="fa-solid fa-microscope mr-1"></i>Mikroskop</span><span><i class="fa-solid fa-satellite mr-1"></i>Teleskop</span></p>` : ""}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${teacher ? `
              <div class="flex items-center gap-1 bg-slate-950/90 p-1 rounded-2xl border border-slate-800 overflow-x-auto max-w-full">
                <button type="button" onclick="window.RotaliTubitak.switchProject('proje-tarih')" class="px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${activeProjectId === "proje-tarih" ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:text-white"}">🏛️ 1. Tarihî Eserler</button>
                <button type="button" onclick="window.RotaliTubitak.switchProject('proje-bilim')" class="px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${activeProjectId === "proje-bilim" ? "bg-cyan-500 text-slate-950" : "text-slate-300 hover:text-white"}">📐 2. Asya’nın Kandilleri</button>
                <button type="button" onclick="window.RotaliTubitak.switchProject('proje-siyer')" class="px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${activeProjectId === "proje-siyer" ? "bg-emerald-500 text-slate-950" : "text-slate-300 hover:text-white"}">📚 3. Siyer &amp; Değerler</button>
                <button type="button" onclick="window.RotaliTubitak.switchProject('proje-fen')" class="px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${activeProjectId === "proje-fen" ? "bg-teal-400 text-slate-950" : "text-teal-200 hover:text-white"}">🔬 4. Bilimin Rotasını Çizenler</button>
              </div>
            ` : ""}
            <button type="button" onclick="window.RotaliTubitak.handleLogout()" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer">
              <i class="fa-solid fa-arrow-right-from-bracket"></i> <span>Çıkış</span>
            </button>
          </div>
        </div>

        <!-- Özet İstatistikler -->
        <div id="rf-pool-stats-host"></div>

        <!-- Sekmeler -->
        <div id="rf-pool-tabs-host"></div>

        <!-- Ana İçerik Alanı -->
        <div id="rf-pool-body-host" class="space-y-4"></div>

        <!-- Öğretmen Veri Güvenliği / Depolama Durum Şeridi -->
        <div id="rf-pool-security-host"></div>

        <!-- Gizli Çoklu Dosya Inputu -->
        <input id="rf-pool-hidden-file-input" type="file" multiple accept="${ACCEPT_ATTR}" class="hidden">
      </div>
    `;
  }

  function renderStatsBar() {
    const host = document.getElementById("rf-pool-stats-host");
    if (!host) return;
    const t = state.totals || { files: 0, links: 0, total: 0 };
    const team = getTeam();
    const studentsWithData = team.filter(s => getStudentCounts(s.id).total > 0).length;
    host.innerHTML = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
        <div class="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div class="text-[11px] font-bold text-slate-500">📚 Toplam Kaynak</div>
          <div class="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">${t.total}</div>
        </div>
        <div class="p-3 sm:p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 shadow-sm">
          <div class="text-[11px] font-bold text-emerald-700">📁 Dosyalar</div>
          <div class="text-xl sm:text-2xl font-black text-emerald-900 mt-0.5">${t.files}</div>
        </div>
        <div class="p-3 sm:p-4 rounded-2xl bg-blue-50/70 border border-blue-200 shadow-sm">
          <div class="text-[11px] font-bold text-blue-700">🔗 Bağlantılar</div>
          <div class="text-xl sm:text-2xl font-black text-blue-900 mt-0.5">${t.links}</div>
        </div>
        <div class="p-3 sm:p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 shadow-sm">
          <div class="text-[11px] font-bold text-indigo-700">👥 Katkı Veren</div>
          <div class="text-xl sm:text-2xl font-black text-indigo-900 mt-0.5">${studentsWithData} / ${team.length}</div>
        </div>
      </div>
    `;
  }

  function renderTabs() {
    const host = document.getElementById("rf-pool-tabs-host");
    if (!host) return;
    const teacher = isTeacher();
    const genel = isGenelProject();
    const unmatched = getUnmatchedStudentCounts();
    const unmatchedTotal = unmatched.reduce((acc, s) => acc + s.total, 0);

    const tabs = [
      { id: "students", label: "👥 Öğrenciler", show: true },
      { id: genel ? "genel" : "all_items", label: genel ? "📚 Genel Kaynak Havuzu" : (state.projectId === "proje-bilim" || state.projectId === "proje-fen" ? "🔬 Tüm Bilim İnsanları" : "🏛️ Tüm Eserler"), show: true },
      { id: "genel", label: "📚 Genel Havuz", show: state.projectId === "proje-fen" },
      { id: "recent", label: "🕒 Son Eklenenler", show: teacher },
      { id: "trash", label: `🗑️ Çöp Kutusu${state.trashCount ? ` (${state.trashCount})` : ""}`, show: teacher },
      { id: "unmatched", label: `⚠️ Eşleştirme Bekleyenler (${unmatchedTotal})`, show: teacher && unmatchedTotal > 0 }
    ].filter(t => t.show);

    host.innerHTML = `
      <div class="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
        ${tabs.map(t => `
          <button type="button" onclick="window.RotaliTubitakPool.setTab('${t.id}')"
            class="px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition-colors whitespace-nowrap ${state.activeTab === t.id ? "bg-slate-900 text-white shadow-sm" : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"}">
            ${t.label}
          </button>
        `).join("")}
      </div>
    `;
  }

  function renderSecurityStrip() {
    const host = document.getElementById("rf-pool-security-host");
    if (!host) return;
    if (!isTeacher()) { host.innerHTML = ""; return; }
    const ss = state.storageStatus;
    const badge = (ok, label) => `<span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${ok ? "bg-emerald-100 text-emerald-800 border border-emerald-200" : "bg-amber-100 text-amber-800 border border-amber-200"}">${ok ? "✓" : "○"} ${label}</span>`;
    host.innerHTML = `
      <div class="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="flex items-center gap-2 text-xs font-black text-slate-700">
          <i class="fa-solid fa-shield-halved text-emerald-600"></i>
          <span>Veri Güvenliği &amp; Altyapı Durumu</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          ${badge(ss ? ss.d1Connected : true, "ROTALI_DB")}
          ${badge(ss ? ss.r2Connected : true, "ROTALI_FILES_R2")}
          ${badge(ss ? ss.kvConnected : true, "ROTALI_FILES_KV")}
          ${badge(true, "Soft Delete Aktif (R2 Dosyaları Korunur)")}
        </div>
      </div>
    `;
  }

  function renderBody() {
    const host = document.getElementById("rf-pool-body-host");
    if (!host) return;

    if (state.activeTab === "students") {
      if (state.selectedStudentId) {
        if (isGenelProject()) {
          renderProject3StudentView(host, state.selectedStudentId);
        } else {
          renderAssignedItemsView(host, state.selectedStudentId);
        }
      } else {
        renderStudentCardsGrid(host);
      }
      return;
    }

    if (state.activeTab === "all_items") {
      renderAllItemsTeacherView(host);
      return;
    }

    if (state.activeTab === "genel") {
      renderGenelPoolView(host);
      return;
    }

    if (state.activeTab === "recent") {
      renderRecentResourcesView(host);
      return;
    }

    if (state.activeTab === "trash") {
      renderTrashView(host);
      return;
    }

    if (state.activeTab === "unmatched") {
      renderUnmatchedView(host);
      return;
    }
  }

  function renderStudentCardsGrid(host) {
    const team = getTeam();
    const genel = isGenelProject();
    const itemNoun = (state.projectId === "proje-bilim" || state.projectId === "proje-fen") ? "Bilim İnsanı" : "Eser";
    const missingStudents = team.filter(s => getStudentCounts(s.id).total === 0);

    host.innerHTML = `
      <div class="space-y-4">
        ${isTeacher() ? `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs font-bold text-slate-600">
              ${team.length === 0 ? "Bu projede henüz tanımlı öğrenci bulunmuyor. Onayınız sonrası ekip aktarımı veya öğretmen eklemesi yapılabilir." : `Toplam ${team.length} aktif öğrenci`}
            </div>
            <button type="button" onclick="window.RotaliTubitakPool.openAddStudentModal()" class="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer">
              <i class="fa-solid fa-user-plus"></i> <span>Öğrenci Ekle</span>
            </button>
          </div>
        ` : ""}
        ${isTeacher() && missingStudents.length > 0 ? `
          <div class="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 font-bold flex items-start gap-2">
            <i class="fa-solid fa-circle-info text-amber-600 mt-0.5"></i>
            <div>Henüz kaynak eklemeyen öğrenci (${missingStudents.length}): ${missingStudents.map(s => esc(s.name)).join(", ")}</div>
          </div>
        ` : ""}
        ${team.length === 0 ? `
          <div class="rounded-3xl bg-white border border-teal-200 p-8 text-center space-y-3">
            <div class="text-3xl text-teal-600"><i class="fa-solid fa-atom"></i></div>
            <div class="text-sm font-black text-slate-900">${isFenProject() ? "Bilimin Rotasını Çizenler Ekibi Henüz Atanmadı" : "Bu Projede Henüz Öğrenci Kartı Yok"}</div>
            <p class="text-xs text-slate-500 max-w-md mx-auto">Onayınız olmadan hiçbir öğrenci aktarımı yapılmamıştır. İsterseniz Genel Havuz sekmesinden hemen dosya veya bağlantı ekleyebilirsiniz.</p>
          </div>
        ` : ""}
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          ${team.map((stu, idx) => {
            const cnt = getStudentCounts(stu.id);
            const assigned = genel ? [] : getStudentAssignedItems(stu.id);
            const completedTasks = assigned.filter(it => (state.countsByItem[it.id]?.total || 0) > 0).length;
            const safeStuId = esc(stu.id);
            const grad = getAvatarGradient(idx);
            const pct = assigned.length > 0 ? Math.round((completedTasks / assigned.length) * 100) : 0;
            return `
              <button type="button" onclick="window.RotaliTubitakPool.openStudent('${safeStuId}')"
                class="text-left rounded-3xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-lg transition-all p-5 space-y-4 cursor-pointer group active:scale-[0.99]">
                <div class="flex items-center gap-3.5 min-w-0">
                  <div class="w-12 h-12 rounded-2xl bg-gradient-to-tr ${grad} text-white font-black text-base flex items-center justify-center shadow-md shrink-0">
                    ${esc(getInitials(stu.name))}
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-[10px] font-black text-slate-400 uppercase tracking-wider">${esc(stu.groupLabel || (idx + 1) + ". GRUP")}</div>
                    <div class="text-base font-black text-slate-900 group-hover:text-blue-700 transition-colors break-words">${esc(stu.name)}</div>
                  </div>
                  <i class="fa-solid fa-chevron-right text-slate-300 group-hover:text-blue-600 shrink-0"></i>
                </div>

                ${!genel ? `
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between text-[11px] font-bold">
                      <span class="text-slate-600">Sorumlu: <strong class="text-slate-900">${assigned.length} ${itemNoun}</strong></span>
                      <span class="text-emerald-700">${completedTasks} / ${assigned.length} kaynaklı</span>
                    </div>
                    <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div class="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all" style="width:${pct}%"></div>
                    </div>
                  </div>
                ` : `
                  <div class="text-xs font-bold text-slate-500">Doğrudan dosya ve bağlantı eklemek için tıklayın.</div>
                `}

                <div class="grid grid-cols-3 gap-2 pt-1">
                  <div class="p-2 rounded-xl bg-slate-50 border border-slate-100 text-center">
                    <div class="text-[10px] font-bold text-slate-500">Toplam</div>
                    <div class="text-base font-black text-slate-900">${cnt.total}</div>
                  </div>
                  <div class="p-2 rounded-xl bg-emerald-50/70 border border-emerald-100 text-center">
                    <div class="text-[10px] font-bold text-emerald-700">Dosya</div>
                    <div class="text-base font-black text-emerald-900">${cnt.files}</div>
                  </div>
                  <div class="p-2 rounded-xl bg-blue-50/70 border border-blue-100 text-center">
                    <div class="text-[10px] font-bold text-blue-700">Link</div>
                    <div class="text-base font-black text-blue-900">${cnt.links}</div>
                  </div>
                </div>
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderAssignedItemsView(host, stuId) {
    const stu = getStudentById(stuId);
    const assigned = getStudentAssignedItems(stuId);
    const noun = state.projectId === "proje-bilim" ? "Bilim İnsanı" : "Eser";
    const cnt = getStudentCounts(stuId);
    const completedTasks = assigned.filter(it => (state.countsByItem[it.id]?.total || 0) > 0).length;

    host.innerHTML = `
      <div class="space-y-4">
        <div class="rounded-3xl bg-white border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" onclick="window.RotaliTubitakPool.backToStudents()" class="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0">
              <i class="fa-solid fa-arrow-left"></i> <span>Öğrenciler</span>
            </button>
            <div class="min-w-0">
              <h3 class="text-base sm:text-lg font-black text-slate-900 truncate">${esc(stu ? stu.name : stuId)}</h3>
              <div class="text-xs font-bold text-slate-500">
                ${assigned.length} ${noun} • ${completedTasks} kaynaklı • ${cnt.files} dosya / ${cnt.links} link
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <input id="rf-item-search-input" type="search" value="${esc(state.itemSearch)}" placeholder="${noun} ara..." class="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 text-xs font-semibold outline-none w-full sm:w-52">
            <button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('all')" class="rf-item-filter-btn px-3 py-2 rounded-xl text-xs font-black border cursor-pointer" data-mode="all">Tümü (${assigned.length})</button>
            <button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('has')" class="rf-item-filter-btn px-3 py-2 rounded-xl text-xs font-black border cursor-pointer" data-mode="has">Kaynaklı</button>
            <button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('empty')" class="rf-item-filter-btn px-3 py-2 rounded-xl text-xs font-black border cursor-pointer" data-mode="empty">Eksik</button>
          </div>
        </div>
        <div id="rf-pool-accordion-list" class="space-y-2.5"></div>
      </div>
    `;
    const iInp = document.getElementById("rf-item-search-input");
    if (iInp) {
      iInp.oninput = () => {
        state.itemSearch = iInp.value;
        renderAccordionList(assigned);
      };
    }
    renderAccordionList(assigned);
  }

  function renderAllItemsTeacherView(host) {
    const allItems = getItems();
    const noun = (state.projectId === "proje-bilim" || state.projectId === "proje-fen") ? "Bilim İnsanı" : "Eser";
    const pendingCount = allItems.filter(it => isPendingReassignment(it)).length;
    host.innerHTML = `
      <div class="space-y-3">
        <div class="rounded-2xl bg-white border border-slate-200 shadow-sm p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <input id="rf-item-search-input" type="search" value="${esc(state.itemSearch)}" placeholder="${noun} adına göre ara..." class="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 text-xs font-semibold outline-none w-full sm:w-80">
          <div class="flex flex-wrap items-center gap-1.5">
            ${isTeacher() ? `<button type="button" onclick="window.RotaliTubitakPool.openAddCustomItemModal()" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black cursor-pointer"><i class="fa-solid fa-plus mr-1"></i>${noun} Ekle</button>` : ""}
            <button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('all')" class="rf-item-filter-btn px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer" data-mode="all">Tümü (${allItems.length})</button>
            <button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('has')" class="rf-item-filter-btn px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer" data-mode="has">Kaynaklı</button>
            <button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('empty')" class="rf-item-filter-btn px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer" data-mode="empty">Kaynak Yok</button>
            ${pendingCount > 0 ? `<button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('pending')" class="rf-item-filter-btn px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer" data-mode="pending">Yeniden Görevlendirme Bekliyor (${pendingCount})</button>` : ""}
          </div>
        </div>
        <div id="rf-pool-accordion-list" class="space-y-2.5"></div>
      </div>
    `;
    const iInp = document.getElementById("rf-item-search-input");
    if (iInp) {
      iInp.oninput = () => {
        state.itemSearch = iInp.value;
        renderAccordionList(allItems);
      };
    }
    renderAccordionList(allItems);
  }

  function renderAccordionList(sourceItems) {
    const listEl = document.getElementById("rf-pool-accordion-list");
    if (!listEl) return;
    const baseItems = sourceItems || (state.activeTab === "students" && state.selectedStudentId ? getStudentAssignedItems(state.selectedStudentId) : getItems());
    const q = state.itemSearch.trim().toLocaleLowerCase("tr-TR");
    const filtered = baseItems.filter(it => {
      const title = String(it.title || it.name || "").toLocaleLowerCase("tr-TR");
      if (q && !title.includes(q)) return false;
      const cnt = state.countsByItem[it.id] || { files: 0, links: 0, total: 0 };
      if (state.itemFilterMode === "has" && cnt.total === 0) return false;
      if (state.itemFilterMode === "empty" && cnt.total > 0) return false;
      if (state.itemFilterMode === "pending" && !isPendingReassignment(it)) return false;
      return true;
    });

    document.querySelectorAll(".rf-item-filter-btn").forEach(btn => {
      const active = btn.getAttribute("data-mode") === state.itemFilterMode;
      btn.className = "rf-item-filter-btn px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer " +
        (active ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100");
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs font-bold text-slate-500">Aramanıza uygun kayıt bulunamadı.</div>`;
      return;
    }

    const teacher = isTeacher();
    const team = getTeam();

    listEl.innerHTML = filtered.map(it => {
      const cnt = state.countsByItem[it.id] || { files: 0, links: 0, total: 0 };
      const isOpen = state.expandedItemIds.has(it.id);
      const safeId = esc(it.id);
      const safeTitle = esc(it.title || it.name || it.id);
      const assignedStuId = getItemAssignedStudentId(it);
      const assignedStu = getStudentById(assignedStuId);
      return `
        <div class="rounded-2xl bg-white border ${cnt.total === 0 ? "border-amber-200/90" : "border-slate-200"} shadow-sm overflow-hidden">
          <div class="p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 transition-colors"
               onclick="window.RotaliTubitakPool.toggleItem('${safeId}')">
            <div class="min-w-0 flex items-start gap-2.5">
              <span class="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center text-xs shrink-0 mt-0.5">
                <i class="fa-solid ${isOpen ? "fa-chevron-down" : "fa-chevron-right"}"></i>
              </span>
              <div class="min-w-0">
                <div class="font-black text-sm text-slate-900 uppercase tracking-tight break-words">${safeTitle}</div>
                <div class="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-bold">
                  <span class="text-emerald-700">📁 ${cnt.files} Dosya</span>
                  <span class="text-blue-700">🔗 ${cnt.links} Bağlantı</span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] ${cnt.total > 0 ? "bg-slate-100 text-slate-700" : "bg-amber-100 text-amber-900"}">${cnt.total > 0 ? "Toplam: " + cnt.total : "Henüz kaynak yok"}</span>
                  ${assignedStu ? `<span class="px-2 py-0.5 rounded-full text-[10px] bg-indigo-50 text-indigo-800 border border-indigo-200">👤 ${esc(assignedStu.name)}</span>` : `<span class="px-2 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-900 border border-amber-300 font-black">⏳ Yeniden Görevlendirme Bekliyor</span>`}
                </div>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0 pl-9 md:pl-0" onclick="event.stopPropagation()">
              ${teacher && state.activeTab === "all_items" ? `
                <select onchange="window.RotaliTubitakPool.reassignItem('${safeId}', this.value)" title="Görevli öğrenciyi değiştir"
                  class="px-2 py-1.5 rounded-xl border border-slate-300 bg-white text-[11px] font-bold text-slate-700 outline-none cursor-pointer">
                  ${team.map(s => `<option value="${esc(s.id)}" ${s.id === assignedStuId ? "selected" : ""}>${esc(s.name)}</option>`).join("")}
                </select>
              ` : ""}
              <button type="button" onclick="window.RotaliTubitakPool.triggerFilePick('${safeId}')" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <i class="fa-solid fa-plus text-[10px]"></i> <span>Dosya Ekle</span>
              </button>
              <button type="button" onclick="window.RotaliTubitakPool.openLinkModal('${safeId}')" class="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <i class="fa-solid fa-link text-[10px]"></i> <span>Link Ekle</span>
              </button>
            </div>
          </div>

          ${isOpen ? `
            <div class="border-t border-slate-100 bg-slate-50/50 p-3.5 sm:p-4 space-y-3">
              <div class="rf-pool-dropzone border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-3 text-center bg-white transition-colors cursor-pointer"
                   data-item-id="${safeId}" onclick="window.RotaliTubitakPool.triggerFilePick('${safeId}')">
                <div class="text-[11px] font-bold text-slate-600"><i class="fa-solid fa-cloud-arrow-up text-emerald-600 mr-1"></i>Dosyaları sürükleyip bırakın veya tıklayıp çoklu seçin</div>
              </div>
              <div id="rf-pool-uploads-${safeId}"></div>
              <div id="rf-pool-items-${safeId}" class="space-y-2">
                <div class="py-4 text-center text-xs font-bold text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Yükleniyor...</div>
              </div>
            </div>
          ` : ""}
        </div>
      `;
    }).join("");

    bindDropzones();
    for (const openId of state.expandedItemIds) {
      renderUploadsForItem(openId);
      renderResourcesForItem(openId);
    }
  }

  function renderProject3StudentView(host, stuId) {
    const stu = getStudentById(stuId);
    const cnt = getStudentCounts(stuId);
    state.studentFilter = stuId;

    host.innerHTML = `
      <div class="rounded-3xl bg-white border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" onclick="window.RotaliTubitakPool.backToStudents()" class="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0">
              <i class="fa-solid fa-arrow-left"></i> <span>Öğrenciler</span>
            </button>
            <div class="min-w-0">
              <h3 class="text-base sm:text-xl font-black text-slate-900 truncate">${esc(stu ? stu.name : stuId)}</h3>
              <p class="text-xs font-bold text-slate-500">Toplam: ${cnt.total} • ${cnt.files} dosya • ${cnt.links} link</p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="window.RotaliTubitakPool.triggerFilePick('genel')" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer">
              <i class="fa-solid fa-plus"></i> <span>Dosya Ekle</span>
            </button>
            <button type="button" onclick="window.RotaliTubitakPool.openLinkModal('genel', 'Genel Kaynak Havuzu')" class="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer">
              <i class="fa-solid fa-link"></i> <span>Link Ekle</span>
            </button>
          </div>
        </div>

        <div class="rf-pool-dropzone border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl p-4 text-center bg-slate-50/70 transition-colors cursor-pointer"
             data-item-id="genel" onclick="window.RotaliTubitakPool.triggerFilePick('genel')">
          <div class="text-xs font-bold text-slate-600"><i class="fa-solid fa-cloud-arrow-up text-emerald-600 mr-1.5"></i>Dosyaları buraya sürükleyip bırakın veya tıklayın (Onay penceresi açılacaktır)</div>
        </div>

        <div id="rf-pool-uploads-genel"></div>
        <div id="rf-pool-items-genel" class="space-y-2">
          <div class="py-6 text-center text-xs font-bold text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Kaynaklar yükleniyor...</div>
        </div>
      </div>
    `;
    bindDropzones();
    fetchResourcesForItem("genel");
  }

  function renderGenelPoolView(host) {
    state.studentFilter = "all";
    host.innerHTML = `
      <div class="rounded-3xl bg-white border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="text-lg sm:text-xl font-black text-slate-900">GENEL KAYNAK HAVUZU</h3>
            <p class="text-xs text-slate-500">Tüm öğrencilerin eklediği dosya ve bağlantılar tek havuzda toplanır.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="window.RotaliTubitakPool.triggerFilePick('genel')" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer">
              <i class="fa-solid fa-plus"></i> <span>Dosya Ekle</span>
            </button>
            <button type="button" onclick="window.RotaliTubitakPool.openLinkModal('genel', 'Genel Kaynak Havuzu')" class="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer">
              <i class="fa-solid fa-link"></i> <span>Link Ekle</span>
            </button>
          </div>
        </div>

        <div class="rf-pool-dropzone border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl p-4 text-center bg-slate-50/70 transition-colors cursor-pointer"
             data-item-id="genel" onclick="window.RotaliTubitakPool.triggerFilePick('genel')">
          <div class="text-xs font-bold text-slate-600"><i class="fa-solid fa-cloud-arrow-up text-emerald-600 mr-1.5"></i>Dosyaları sürükleyip bırakın veya tıklayın (PDF, Word, PowerPoint, Excel, JPG/PNG/WEBP, TXT)</div>
        </div>

        <div id="rf-pool-uploads-genel"></div>

        <div class="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-1">
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="window.RotaliTubitakPool.setGenelType('all')" class="rf-genel-type-btn px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border" data-type="all">Tümü</button>
            <button type="button" onclick="window.RotaliTubitakPool.setGenelType('file')" class="rf-genel-type-btn px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border" data-type="file">Dosyalar</button>
            <button type="button" onclick="window.RotaliTubitakPool.setGenelType('link')" class="rf-genel-type-btn px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border" data-type="link">Bağlantılar</button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <input id="rf-genel-search-input" type="search" value="${esc(state.genelQuery)}" placeholder="Kaynaklarda ara..." class="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 text-xs font-semibold outline-none w-full sm:w-56">
            <select id="rf-genel-sort-select" class="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold outline-none cursor-pointer">
              <option value="newest" ${state.genelSort === "newest" ? "selected" : ""}>En Yeni</option>
              <option value="oldest" ${state.genelSort === "oldest" ? "selected" : ""}>En Eski</option>
            </select>
          </div>
        </div>

        <div id="rf-pool-items-genel" class="space-y-2">
          <div class="py-8 text-center text-xs font-bold text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Kaynaklar yükleniyor...</div>
        </div>
      </div>
    `;
    bindDropzones();
    updateGenelTypeButtons();
    const sInp = document.getElementById("rf-genel-search-input");
    if (sInp) {
      sInp.oninput = () => {
        state.genelQuery = sInp.value;
        clearTimeout(state.searchDebounce);
        state.searchDebounce = setTimeout(() => fetchResourcesForItem("genel"), 280);
      };
    }
    const sortSel = document.getElementById("rf-genel-sort-select");
    if (sortSel) {
      sortSel.onchange = () => {
        state.genelSort = sortSel.value;
        fetchResourcesForItem("genel");
      };
    }
    fetchResourcesForItem("genel");
  }

  function renderRecentResourcesView(host) {
    const list = state.recentResources || [];
    host.innerHTML = `
      <div class="rounded-3xl bg-white border border-slate-200 shadow-sm p-4 sm:p-6 space-y-3">
        <h3 class="text-base sm:text-lg font-black text-slate-900"><i class="fa-solid fa-clock-rotate-left text-blue-600 mr-1.5"></i>Son Eklenen Kaynaklar</h3>
        ${list.length === 0
          ? `<div class="py-6 text-center text-xs font-bold text-slate-400">Henüz kaynak eklenmemiş.</div>`
          : list.map(res => renderSingleResourceRow(res, res.itemId || "genel", { showTask: true })).join("")
        }
      </div>
    `;
  }

  function renderTrashView(host) {
    host.innerHTML = `
      <div class="rounded-3xl bg-white border border-rose-200 shadow-sm p-4 sm:p-6 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 class="text-base sm:text-lg font-black text-rose-900"><i class="fa-solid fa-trash-can-arrow-up text-rose-600 mr-1.5"></i>Çöp Kutusu (Soft Delete)</h3>
            <p class="text-xs text-slate-600">Silinen dosyalar R2 üzerinde korunur ve kalıcı olarak silinmez. İstediğiniz zaman geri yükleyebilirsiniz.</p>
          </div>
          <button type="button" onclick="window.RotaliTubitakPool.fetchTrash()" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black cursor-pointer self-start">
            <i class="fa-solid fa-rotate mr-1"></i>Yenile
          </button>
        </div>
        <div id="rf-pool-trash-list" class="space-y-2">
          ${state.trashLoading
            ? `<div class="py-8 text-center text-xs font-bold text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Çöp kutusu yükleniyor...</div>`
            : (state.trashResources.length === 0
                ? `<div class="py-8 text-center text-xs font-bold text-slate-400">Çöp kutusu boş.</div>`
                : state.trashResources.map(res => {
                    const m = getFileIconMeta(res);
                    const taskLabel = getItemLabel(res.itemId);
                    return `
                      <div class="p-3 rounded-xl bg-rose-50/40 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div class="flex items-start gap-2.5 min-w-0">
                          <span class="w-9 h-9 rounded-xl border ${m.bg} ${m.color} flex items-center justify-center text-sm shrink-0">
                            <i class="${m.icon}"></i>
                          </span>
                          <div class="min-w-0">
                            <div class="text-xs sm:text-sm font-black text-slate-900 break-words">${esc(res.title)}</div>
                            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-600 mt-0.5">
                              <span>Ekleyen: <strong>${esc(res.studentName)}</strong></span>
                              ${taskLabel ? `<span>Görev: <strong>${esc(taskLabel)}</strong></span>` : ""}
                              <span class="text-rose-700 font-bold">Silen: ${esc(res.deletedByName || res.deletedBy || "—")} • ${esc(formatDateTr(res.deletedAt))}</span>
                            </div>
                          </div>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                          ${res.resourceType === "file" ? `<a href="${fileUrl(res, true)}" download="${esc(res.originalName || res.title)}" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-[11px] font-bold no-underline"><i class="fa-solid fa-download mr-1"></i>İndir</a>` : ""}
                          <button type="button" onclick="window.RotaliTubitakPool.restoreResource('${esc(res.id)}')" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer">
                            <i class="fa-solid fa-rotate-left mr-1"></i>Geri Yükle
                          </button>
                        </div>
                      </div>
                    `;
                  }).join(""))
          }
        </div>
      </div>
    `;
  }

  function renderUnmatchedView(host) {
    const unmatched = getUnmatchedStudentCounts();
    host.innerHTML = `
      <div class="rounded-3xl bg-white border border-amber-200 shadow-sm p-4 sm:p-6 space-y-3">
        <h3 class="text-base sm:text-lg font-black text-amber-900"><i class="fa-solid fa-triangle-exclamation text-amber-600 mr-1.5"></i>Eşleştirme Bekleyen Kaynaklar</h3>
        <p class="text-xs text-slate-600">Mevcut öğrenci listesiyle birebir eşleşmeyen kaynak sahipleri veri kaybı olmadan burada korunur.</p>
        <div class="space-y-2">
          ${unmatched.map(s => `
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs font-bold text-amber-950">
              <span>${esc(s.studentName || s.studentId || "Bilinmeyen")} (${esc(s.studentId || "id-yok")})</span>
              <span>${s.files} dosya / ${s.links} link</span>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderSingleResourceRow(res, itemId, { showTask = false } = {}) {
    const m = getFileIconMeta(res);
    const isFile = res.resourceType === "file";
    const allowDel = canDelete(res);
    const taskLabel = showTask ? getItemLabel(res.itemId) : "";
    return `
      <div class="p-3 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="flex items-start gap-2.5 min-w-0">
          <span class="w-9 h-9 rounded-xl border ${m.bg} ${m.color} flex items-center justify-center text-sm shrink-0">
            <i class="${m.icon}"></i>
          </span>
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-black text-slate-900 break-words">${esc(res.title)}</div>
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 mt-0.5">
              <span class="font-bold ${m.color}">${esc(m.label)}</span>
              <span>👤 ${esc(res.studentName)}</span>
              ${taskLabel ? `<span class="text-indigo-700 font-bold">📌 ${esc(taskLabel)}</span>` : ""}
              <span>🕒 ${esc(formatDateTr(res.createdAt))}</span>
              ${isFile ? `<span>📦 ${formatBytes(res.sizeBytes)}</span>` : ""}
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          ${isFile ? `
            ${isPreviewable(res) ? `<button type="button" onclick="window.RotaliTubitakPool.previewFile('${esc(itemId)}', '${esc(res.id)}')" class="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold cursor-pointer"><i class="fa-solid fa-eye mr-1"></i>Görüntüle</button>` : ""}
            <a href="${fileUrl(res, true)}" download="${esc(res.originalName || res.title)}" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-[11px] font-bold no-underline"><i class="fa-solid fa-download mr-1"></i>İndir</a>
          ` : `
            <a href="${esc(res.url)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-bold no-underline"><i class="fa-solid fa-up-right-from-square mr-1"></i>Bağlantıyı Aç</a>
            <button type="button" onclick="window.RotaliTubitakPool.copyUrl('${esc(itemId)}', '${esc(res.id)}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-[11px] font-bold cursor-pointer"><i class="fa-solid fa-copy mr-1"></i>Kopyala</button>
          `}
          ${allowDel ? `<button type="button" onclick="window.RotaliTubitakPool.confirmDelete('${esc(itemId)}', '${esc(res.id)}')" class="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold cursor-pointer"><i class="fa-solid fa-trash-can mr-1"></i>Sil</button>` : ""}
        </div>
      </div>
    `;
  }

  function renderUploadsForItem(itemId) {
    const host = document.getElementById("rf-pool-uploads-" + itemId);
    if (!host) return;
    const list = state.uploadsByItem[itemId] || [];
    if (list.length === 0) { host.innerHTML = ""; return; }
    host.innerHTML = `<div class="space-y-1.5">` + list.map(u => {
      const cls = u.status === "ok" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : u.status === "error" ? "bg-red-50 border-red-200 text-red-900" : "bg-blue-50 border-blue-200 text-blue-900";
      return `
        <div class="p-2.5 rounded-xl border ${cls} text-xs space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold truncate">${esc(u.name)}</span>
            <span class="font-black shrink-0">${u.status === "ok" ? "✓ Kaydedildi" : u.status === "error" ? "Hata" : "%" + u.progress}</span>
          </div>
          ${u.status === "uploading" ? `<div class="w-full h-1.5 bg-white/80 rounded-full overflow-hidden"><div class="h-full bg-blue-600 transition-all" style="width:${u.progress}%"></div></div>` : ""}
          ${u.status === "error" ? `
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <span class="truncate">${esc(u.error || "Yükleme başarısız")}</span>
              <button type="button" onclick="window.RotaliTubitakPool.retryUpload('${esc(itemId)}', '${esc(u.id)}')" class="px-2 py-0.5 rounded bg-red-600 text-white font-bold cursor-pointer shrink-0">Tekrar Dene</button>
            </div>
          ` : ""}
        </div>
      `;
    }).join("") + `</div>`;
  }

  function renderResourcesForItem(itemId) {
    const host = document.getElementById("rf-pool-items-" + itemId);
    if (!host) return;
    const bucket = state.itemResources[itemId];
    if (!bucket || (bucket.loading && bucket.resources.length === 0)) {
      host.innerHTML = `<div class="py-4 text-center text-xs font-bold text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Kaynaklar yükleniyor...</div>`;
      return;
    }
    if (!bucket.resources.length) {
      host.innerHTML = `<div class="py-5 text-center text-xs font-bold text-slate-400">Bu havuzda henüz kaynak bulunmuyor. Yukarıdaki butonlardan dosya veya link ekleyebilirsiniz.</div>`;
      return;
    }
    host.innerHTML = bucket.resources.map(res => renderSingleResourceRow(res, itemId)).join("") + (bucket.hasMore ? `
      <div class="pt-2 text-center">
        <button type="button" onclick="window.RotaliTubitakPool.loadMore('${esc(itemId)}')" class="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer">
          Daha Fazla Göster (${bucket.resources.length} / ${bucket.filteredTotal})
        </button>
      </div>
    ` : "");
  }

  function updateGenelTypeButtons() {
    document.querySelectorAll(".rf-genel-type-btn").forEach(btn => {
      const active = btn.getAttribute("data-type") === state.genelType;
      btn.className = "rf-genel-type-btn px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border " +
        (active ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100");
    });
  }

  let _authExpiredHandled = false;
  function handlePoolUnauthorized(res, data) {
    if (res && res.status === 401 && !_authExpiredHandled) {
      _authExpiredHandled = true;
      toast((data && data.error) || "Oturumunuzun süresi doldu. Lütfen tekrar giriş yapınız.", "error");
      setTimeout(() => {
        _authExpiredHandled = false;
        if (window.RotaliTubitak && typeof window.RotaliTubitak.handleLogout === "function") {
          window.RotaliTubitak.handleLogout();
        }
      }, 900);
      return true;
    }
    return false;
  }

  async function fetchStatsOnly() {
    if (!state.session || !state.projectId) return;
    try {
      const qs = new URLSearchParams({
        projectId: state.projectId,
        statsOnly: "1",
        ...(isTeacher() ? { includeRecent: "1" } : {})
      });
      const res = await fetch(`/api/tubitak-pool?${qs.toString()}`, { headers: authHeader() });
      const data = await res.json().catch(() => ({}));
      if (handlePoolUnauthorized(res, data)) return;
      if (!res.ok || !data.ok) {
        toast("Veriler güncellenemedi: " + (data.error || `HTTP ${res.status}`), "error");
        return;
      }
      state.totals = data.totals || { files: 0, links: 0, total: 0 };
      state.countsByItem = data.countsByItem || {};
      state.countsByStudent = data.countsByStudent || [];
      if (data.assignments) state.assignments = data.assignments;
      if (Array.isArray(data.customItems)) state.customItems = data.customItems;
      if (Array.isArray(data.memberships)) state.memberships = data.memberships;
      if (typeof data.trashCount === "number") state.trashCount = data.trashCount;
      if (Array.isArray(data.recentResources)) state.recentResources = data.recentResources;
      if (data.storageStatus) state.storageStatus = data.storageStatus;
      renderStatsBar();
      renderTabs();
      renderSecurityStrip();
      renderBody();
    } catch (err) {
      toast("Bağlantı hatası: Kaynak sayıları yüklenemedi.", "error");
    }
  }

  async function fetchTrash() {
    if (!state.session || !state.projectId || !isTeacher()) return;
    state.trashLoading = true;
    renderBody();
    try {
      const res = await fetch(`/api/tubitak-pool?projectId=${encodeURIComponent(state.projectId)}&trash=1&limit=100`, { headers: authHeader() });
      const data = await res.json().catch(() => ({}));
      if (handlePoolUnauthorized(res, data)) return;
      if (!res.ok || !data.ok) throw new Error(data.error || "Çöp kutusu yüklenemedi");
      state.trashResources = data.resources || [];
      state.trashCount = Number(data.trashCount || state.trashResources.length);
    } catch (err) {
      toast("Hata: " + (err.message || err), "error");
    } finally {
      state.trashLoading = false;
      renderTabs();
      renderBody();
    }
  }

  async function fetchResourcesForItem(itemId, { append = false } = {}) {
    if (!state.session || !state.projectId) return;
    const prev = state.itemResources[itemId] || { resources: [], filteredTotal: 0, hasMore: false, offset: 0 };
    const offset = append ? prev.resources.length : 0;
    state.itemResources[itemId] = { ...prev, loading: true };
    if (!append) renderResourcesForItem(itemId);

    const qs = new URLSearchParams({
      projectId: state.projectId,
      itemId,
      type: isGenelProject() && state.activeTab === "genel" ? state.genelType : "all",
      studentId: isGenelProject() && state.activeTab === "students" && state.selectedStudentId ? state.selectedStudentId : "all",
      q: isGenelProject() && state.activeTab === "genel" ? state.genelQuery : "",
      sort: isGenelProject() ? state.genelSort : "newest",
      offset: String(offset),
      limit: String(PAGE_SIZE),
      ...(isTeacher() ? { includeRecent: "1" } : {})
    });
    try {
      const res = await fetch(`/api/tubitak-pool?${qs.toString()}`, { headers: authHeader() });
      const data = await res.json().catch(() => ({}));
      if (handlePoolUnauthorized(res, data)) return;
      if (!res.ok || !data.ok) throw new Error(data.error || "Kaynaklar yüklenemedi");
      state.totals = data.totals || state.totals;
      state.countsByItem = data.countsByItem || state.countsByItem;
      state.countsByStudent = data.countsByStudent || state.countsByStudent;
      if (data.assignments) state.assignments = data.assignments;
      if (Array.isArray(data.customItems)) state.customItems = data.customItems;
      if (Array.isArray(data.memberships)) state.memberships = data.memberships;
      if (typeof data.trashCount === "number") state.trashCount = data.trashCount;
      if (Array.isArray(data.recentResources)) state.recentResources = data.recentResources;
      if (data.storageStatus) state.storageStatus = data.storageStatus;
      state.itemResources[itemId] = {
        resources: append ? prev.resources.concat(data.resources || []) : (data.resources || []),
        filteredTotal: Number(data.filteredTotal || 0),
        hasMore: Boolean(data.hasMore),
        loading: false,
        offset: offset + (data.resources || []).length
      };
      renderStatsBar();
      renderTabs();
      renderSecurityStrip();
      renderResourcesForItem(itemId);
    } catch (err) {
      state.itemResources[itemId] = { ...prev, loading: false };
      toast("Hata: " + (err.message || err), "error");
      renderResourcesForItem(itemId);
    }
  }

  function openAddConfirmModal({ itemId, resourceLines, onConfirm }) {
    const old = document.getElementById("rf-pool-confirm-add-modal");
    if (old) old.remove();
    const stuName = state.session?.studentName || (isTeacher() ? "Öğretmen" : "Öğrenci");
    const projTitle = state.projData?.title || getProjectLabel(state.projectId);
    const taskLabel = getItemLabel(itemId);

    const modal = document.createElement("div");
    modal.id = "rf-pool-confirm-add-modal";
    modal.className = "fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4";
    modal.innerHTML = `
      <div class="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
        <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <h3 class="font-black text-base">KAYNAK EKLEME ONAYI</h3>
          <button type="button" id="rf-pcam-close" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="p-5 space-y-3 text-xs">
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div><span class="text-slate-500 font-bold">Öğrenci:</span> <strong class="text-slate-900">${esc(stuName)}</strong></div>
            <div><span class="text-slate-500 font-bold">Proje:</span> <strong class="text-slate-900">${esc(projTitle)}</strong></div>
            ${taskLabel ? `<div><span class="text-slate-500 font-bold">Görev:</span> <strong class="text-indigo-800">${esc(taskLabel)}</strong></div>` : ""}
            <div class="pt-1">
              <div class="text-slate-500 font-bold mb-1">Kaynak (${resourceLines.length}):</div>
              <ul class="max-h-36 overflow-y-auto space-y-1 pl-4 list-disc text-slate-900 font-semibold break-all">
                ${resourceLines.map(l => `<li>${esc(l)}</li>`).join("")}
              </ul>
            </div>
          </div>
          <p class="font-black text-slate-800 text-center pt-1">
            ${resourceLines.length > 1 ? "Bu kaynakları eklemek istediğinizden emin misiniz?" : "Bu kaynağı eklemek istediğinizden emin misiniz?"}
          </p>
          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" id="rf-pcam-cancel" class="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">İptal</button>
            <button type="button" id="rf-pcam-ok" class="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">Onayla ve Kaydet</button>
          </div>
        </div>
      </div>
    `;
    const close = () => modal.remove();
    modal.onclick = close;
    document.body.appendChild(modal);
    modal.querySelector("#rf-pcam-close").onclick = close;
    modal.querySelector("#rf-pcam-cancel").onclick = close;
    const okBtn = modal.querySelector("#rf-pcam-ok");
    okBtn.onclick = async () => {
      if (state.isSubmitting) return;
      state.isSubmitting = true;
      okBtn.disabled = true;
      okBtn.textContent = "Kaydediliyor...";
      try {
        close();
        await onConfirm();
      } finally {
        state.isSubmitting = false;
      }
    };
  }

  function bindDropzones() {
    document.querySelectorAll(".rf-pool-dropzone").forEach(dz => {
      if (dz._rfBound) return;
      dz._rfBound = true;
      const itemId = dz.getAttribute("data-item-id") || "genel";
      dz.addEventListener("dragover", e => { e.preventDefault(); dz.classList.add("border-emerald-500", "bg-emerald-50"); });
      dz.addEventListener("dragleave", () => dz.classList.remove("border-emerald-500", "bg-emerald-50"));
      dz.addEventListener("drop", e => {
        e.preventDefault();
        dz.classList.remove("border-emerald-500", "bg-emerald-50");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          requestFilesConfirm(itemId, e.dataTransfer.files);
        }
      });
    });
  }

  function requestFilesConfirm(itemId, fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const lines = files.map(f => `${f.name} (${formatBytes(f.size)})`);
    openAddConfirmModal({
      itemId,
      resourceLines: lines,
      onConfirm: () => handleFilesSelected(itemId, files)
    });
  }

  function uploadSingleFile(itemId, uploadEntry) {
    return new Promise((resolve) => {
      uploadEntry.status = "uploading";
      uploadEntry.progress = 0;
      uploadEntry.error = "";
      renderUploadsForItem(itemId);

      const form = new FormData();
      form.append("projectId", state.projectId);
      form.append("itemId", itemId);
      form.append("file", uploadEntry.file, uploadEntry.name);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/tubitak-pool", true);
      if (state.session?.token) xhr.setRequestHeader("Authorization", "Bearer " + state.session.token);
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          uploadEntry.progress = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
          renderUploadsForItem(itemId);
        }
      };
      xhr.onload = () => {
        let data = null;
        try { data = JSON.parse(xhr.responseText || "{}"); } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && data && data.ok) {
          uploadEntry.status = "ok";
          uploadEntry.progress = 100;
          renderUploadsForItem(itemId);
          resolve(true);
        } else {
          uploadEntry.status = "error";
          uploadEntry.error = (data && data.error) ? data.error : `Sunucu hatası (HTTP ${xhr.status})`;
          renderUploadsForItem(itemId);
          resolve(false);
        }
      };
      xhr.onerror = () => {
        uploadEntry.status = "error";
        uploadEntry.error = "Ağ bağlantısı kesildi. Tekrar deneyebilirsiniz.";
        renderUploadsForItem(itemId);
        resolve(false);
      };
      xhr.send(form);
    });
  }

  async function handleFilesSelected(itemId, fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    if (!isGenelProject() && !state.expandedItemIds.has(itemId)) {
      state.expandedItemIds.add(itemId);
      renderAccordionList();
    }
    if (!state.uploadsByItem[itemId]) state.uploadsByItem[itemId] = [];
    const newEntries = files.map(f => {
      const ext = (f.name.split(".").pop() || "").toLowerCase();
      return {
        id: "up-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        file: f,
        name: f.name,
        progress: 0,
        status: ALLOWED_EXT_LIST.includes(ext) ? "uploading" : "error",
        error: ALLOWED_EXT_LIST.includes(ext) ? "" : `Desteklenmeyen dosya türü (.${ext || "uzantisiz"})`
      };
    });
    state.uploadsByItem[itemId] = newEntries.concat(state.uploadsByItem[itemId]).slice(0, 20);
    renderUploadsForItem(itemId);

    let okCount = 0;
    let errCount = 0;
    for (const entry of newEntries) {
      if (entry.status === "error") { errCount++; continue; }
      const ok = await uploadSingleFile(itemId, entry);
      if (ok) okCount++; else errCount++;
    }
    if (okCount > 0) {
      toast(okCount === 1 && errCount === 0 ? "Kaynak başarıyla kaydedildi." : `${okCount} kaynak başarıyla kaydedildi${errCount ? `, ${errCount} başarısız` : ""}.`, errCount ? "info" : "success");
      await fetchResourcesForItem(itemId, { append: false });
      if (!isGenelProject()) renderAccordionList();
      setTimeout(() => {
        state.uploadsByItem[itemId] = (state.uploadsByItem[itemId] || []).filter(u => u.status !== "ok");
        renderUploadsForItem(itemId);
      }, 3000);
    } else if (errCount > 0) {
      toast(`${errCount} dosya kaydedilemedi.`, "error");
    }
  }

  function afterRender(activeProjectId, session) {
    if (!document.getElementById("rf-tubitak-pool-root")) return;
    state.projectId = activeProjectId;
    state.session = session;
    renderStatsBar();
    renderTabs();
    renderSecurityStrip();
    renderBody();
    fetchStatsOnly();
  }

  window.RotaliTubitakPool = {
    renderWorkspace,
    afterRender,
    resetState,
    fetchTrash,
    setTab(tabId) {
      state.activeTab = tabId;
      if (tabId === "students") state.selectedStudentId = null;
      if (tabId === "genel") state.studentFilter = "all";
      renderTabs();
      renderBody();
      if (tabId === "trash") fetchTrash();
      else if (tabId === "recent" || tabId === "students" || tabId === "all_items") fetchStatsOnly();
    },
    openStudent(stuId) {
      state.selectedStudentId = stuId;
      state.itemSearch = "";
      state.itemFilterMode = "all";
      state.activeTab = "students";
      renderTabs();
      renderBody();
    },
    backToStudents() {
      state.selectedStudentId = null;
      state.itemSearch = "";
      renderBody();
      fetchStatsOnly();
    },
    toggleItem(itemId) {
      if (state.expandedItemIds.has(itemId)) {
        state.expandedItemIds.delete(itemId);
      } else {
        state.expandedItemIds.add(itemId);
        if (!state.itemResources[itemId]) fetchResourcesForItem(itemId);
      }
      renderAccordionList();
    },
    setItemFilterMode(mode) {
      state.itemFilterMode = mode;
      renderAccordionList();
    },
    setStudentFilter(stuId) {
      state.studentFilter = stuId;
      renderBody();
    },
    setGenelType(type) {
      state.genelType = type;
      updateGenelTypeButtons();
      fetchResourcesForItem("genel");
    },
    loadMore(itemId) {
      fetchResourcesForItem(itemId, { append: true });
    },
    triggerFilePick(itemId) {
      const inp = document.getElementById("rf-pool-hidden-file-input");
      if (!inp) return;
      inp.value = "";
      inp.onchange = () => {
        if (inp.files && inp.files.length > 0) requestFilesConfirm(itemId, inp.files);
      };
      inp.click();
    },
    async retryUpload(itemId, uploadId) {
      const entry = (state.uploadsByItem[itemId] || []).find(u => u.id === uploadId);
      if (!entry) return;
      const ok = await uploadSingleFile(itemId, entry);
      if (ok) {
        toast("Kaynak başarıyla kaydedildi.", "success");
        await fetchResourcesForItem(itemId, { append: false });
        if (!isGenelProject()) renderAccordionList();
      }
    },
    async reassignItem(itemId, newStudentId) {
      if (!isTeacher()) return;
      const stu = getStudentById(newStudentId);
      try {
        const res = await fetch("/api/tubitak-pool", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeader() },
          body: JSON.stringify({
            action: "assign_item",
            projectId: state.projectId,
            itemId,
            studentId: newStudentId,
            studentName: stu ? stu.name : newStudentId
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || "Görevlendirme güncellenemedi");
        state.assignments[itemId] = data.assignment;
        toast("Görevlendirme güncellendi (önceki kaynaklar korundu).", "success");
        renderAccordionList();
      } catch (err) {
        toast("Hata: " + (err.message || err), "error");
        renderAccordionList();
      }
    },
    openLinkModal(itemId, itemLabel) {
      const resolvedLabel = itemLabel || (itemId === "genel" ? "Genel Kaynak Havuzu" : getItemLabel(itemId));
      const old = document.getElementById("rf-pool-link-modal");
      if (old) old.remove();
      const modal = document.createElement("div");
      modal.id = "rf-pool-link-modal";
      modal.className = "fixed inset-0 z-[99998] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4";
      modal.innerHTML = `
        <div class="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
          <div class="px-5 py-4 bg-blue-600 text-white flex items-center justify-between">
            <div>
              <h3 class="font-black text-base">Bağlantı Ekle</h3>
              <p class="text-[11px] text-blue-100 truncate max-w-[260px]">${esc(resolvedLabel || "")}</p>
            </div>
            <button type="button" id="rf-plm-close" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="p-5 space-y-3">
            <textarea id="rf-plm-input" rows="4" placeholder="Bağlantıyı buraya yapıştırın... (Birden fazla bağlantıyı alt alta yapıştırabilirsiniz)" class="w-full p-3 rounded-xl border border-slate-300 focus:border-blue-500 text-xs font-medium outline-none resize-y"></textarea>
            <div class="grid grid-cols-2 gap-2.5 pt-1">
              <button type="button" id="rf-plm-cancel" class="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">İptal</button>
              <button type="button" id="rf-plm-next" class="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black cursor-pointer">Devam Et</button>
            </div>
          </div>
        </div>
      `;
      const close = () => modal.remove();
      modal.onclick = close;
      document.body.appendChild(modal);
      modal.querySelector("#rf-plm-close").onclick = close;
      modal.querySelector("#rf-plm-cancel").onclick = close;
      const inp = modal.querySelector("#rf-plm-input");
      setTimeout(() => inp.focus(), 50);
      modal.querySelector("#rf-plm-next").onclick = () => {
        const urls = String(inp.value || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        if (urls.length === 0) { toast("Lütfen en az bir bağlantı yapıştırın.", "error"); return; }
        close();
        openAddConfirmModal({
          itemId,
          resourceLines: urls,
          onConfirm: async () => {
            try {
              const res = await fetch("/api/tubitak-pool", {
                method: "POST",
                headers: { "Content-Type": "application/json", ...authHeader() },
                body: JSON.stringify({ action: "add_links", projectId: state.projectId, itemId, urls })
              });
              const data = await res.json();
              if (!res.ok || !data.ok) throw new Error(data.error || "Bağlantı eklenemedi");
              toast((data.added || []).length > 0 ? "Kaynak başarıyla kaydedildi." : (data.message || "Bağlantı zaten mevcut."), (data.added || []).length > 0 ? "success" : "info");
              if (!isGenelProject()) state.expandedItemIds.add(itemId);
              await fetchResourcesForItem(itemId, { append: false });
              if (!isGenelProject()) renderAccordionList();
            } catch (err) {
              toast("Hata: " + (err.message || err), "error");
            }
          }
        });
      };
    },
    previewFile(itemId, resId) {
      const res = (state.itemResources[itemId]?.resources || []).find(r => r.id === resId) ||
                  state.recentResources.find(r => r.id === resId);
      if (!res) return;
      const old = document.getElementById("rf-pool-preview-modal");
      if (old) old.remove();
      const ext = String(res.fileExt || "").toLowerCase();
      const url = fileUrl(res, false);
      const modal = document.createElement("div");
      modal.id = "rf-pool-preview-modal";
      modal.className = "fixed inset-0 z-[99998] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6";
      let bodyHtml = "";
      if (ext === "pdf") bodyHtml = `<iframe src="${url}" class="w-full h-[75vh] bg-white rounded-xl border border-slate-200"></iframe>`;
      else if (["jpg", "jpeg", "png", "webp"].includes(ext)) bodyHtml = `<div class="max-h-[75vh] overflow-auto flex justify-center"><img src="${url}" alt="${esc(res.title)}" class="max-h-[74vh] max-w-full rounded-xl object-contain"></div>`;
      else bodyHtml = `<pre id="rf-pool-txt-preview" class="w-full max-h-[75vh] overflow-auto bg-slate-50 p-4 rounded-xl text-xs whitespace-pre-wrap">Yükleniyor...</pre>`;
      modal.innerHTML = `
        <div class="bg-white rounded-3xl max-w-4xl w-full p-4 sm:p-5 shadow-2xl space-y-3" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between gap-2">
            <h3 class="font-black text-sm text-slate-900 truncate">${esc(res.title)}</h3>
            <div class="flex items-center gap-2 shrink-0">
              <a href="${fileUrl(res, true)}" download="${esc(res.originalName || res.title)}" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold no-underline">İndir</a>
              <button type="button" id="rf-ppm-close" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-red-100 text-slate-700 cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
            </div>
          </div>
          ${bodyHtml}
        </div>
      `;
      modal.onclick = () => modal.remove();
      document.body.appendChild(modal);
      modal.querySelector("#rf-ppm-close").onclick = () => modal.remove();
      if (ext === "txt") {
        fetch(url).then(r => r.text()).then(t => {
          const el = document.getElementById("rf-pool-txt-preview");
          if (el) el.textContent = t;
        }).catch(() => {});
      }
    },
    async copyUrl(itemId, resId) {
      let url = "";
      if (typeof resId === "string" && resId) {
        const res = (state.itemResources[itemId]?.resources || []).find(r => r.id === resId) ||
                    state.recentResources.find(r => r.id === resId);
        url = res ? (res.url || "") : "";
      } else {
        url = String(itemId || "");
      }
      if (!url) return;
      try {
        await navigator.clipboard.writeText(url);
        toast("Bağlantı kopyalandı.", "success");
      } catch {
        prompt("Bağlantıyı kopyalayın:", url);
      }
    },
    confirmDelete(itemId, resId) {
      const res = (state.itemResources[itemId]?.resources || []).find(r => r.id === resId) ||
                  state.recentResources.find(r => r.id === resId);
      if (!res) return;
      const old = document.getElementById("rf-pool-del-modal");
      if (old) old.remove();
      const modal = document.createElement("div");
      modal.id = "rf-pool-del-modal";
      modal.className = "fixed inset-0 z-[99998] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4";
      modal.innerHTML = `
        <div class="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-4" onclick="event.stopPropagation()">
          <h3 class="font-black text-base text-slate-900">Kaynağı Sil</h3>
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 break-words">${esc(res.title)}</div>
          <p class="text-xs font-bold text-slate-700">Bu kaynağı silmek istediğinizden emin misiniz?</p>
          <p class="text-[11px] text-slate-500">Kaynak çöp kutusuna taşınır ve öğretmen tarafından geri yüklenebilir.</p>
          <div class="grid grid-cols-2 gap-2.5">
            <button type="button" id="rf-pdm-cancel" class="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">İptal</button>
            <button type="button" id="rf-pdm-ok" class="py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer">Sil</button>
          </div>
        </div>
      `;
      const close = () => modal.remove();
      modal.onclick = close;
      document.body.appendChild(modal);
      modal.querySelector("#rf-pdm-cancel").onclick = close;
      const okBtn = modal.querySelector("#rf-pdm-ok");
      okBtn.onclick = async () => {
        okBtn.disabled = true;
        okBtn.textContent = "Siliniyor...";
        try {
          const r = await fetch(`/api/tubitak-pool?id=${encodeURIComponent(resId)}`, { method: "DELETE", headers: authHeader() });
          const data = await r.json();
          if (!r.ok || !data.ok) throw new Error(data.error || "Silme başarısız");
          close();
          toast("Kaynak çöp kutusuna taşındı.", "success");
          await fetchResourcesForItem(itemId, { append: false });
          if (!isGenelProject() && state.activeTab !== "recent") renderAccordionList();
          if (state.activeTab === "recent") fetchStatsOnly();
        } catch (err) {
          okBtn.disabled = false;
          okBtn.textContent = "Sil";
          toast("Hata: " + (err.message || err), "error");
        }
      };
    },
    async restoreResource(resId) {
      if (!isTeacher()) return;
      try {
        const res = await fetch("/api/tubitak-pool", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeader() },
          body: JSON.stringify({ action: "restore", id: resId })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || "Geri yükleme başarısız");
        toast("Kaynak başarıyla geri yüklendi.", "success");
        await fetchTrash();
        await fetchStatsOnly();
      } catch (err) {
        toast("Hata: " + (err.message || err), "error");
      }
    },
    openAddCustomItemModal() {
      if (!isTeacher()) return;
      const old = document.getElementById("rf-pool-custom-item-modal");
      if (old) old.remove();
      const noun = (state.projectId === "proje-bilim" || state.projectId === "proje-fen") ? "Bilim İnsanı" : "Konu / Eser";
      const modal = document.createElement("div");
      modal.id = "rf-pool-custom-item-modal";
      modal.className = "fixed inset-0 z-[99998] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4";
      modal.innerHTML = `
        <div class="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-3" onclick="event.stopPropagation()">
          <h3 class="font-black text-base text-slate-900">Yeni ${noun} Ekle</h3>
          <input id="rf-pci-title" type="text" placeholder="${noun} adı..." class="w-full p-3 rounded-xl border border-slate-300 text-xs font-bold outline-none focus:border-teal-600">
          <textarea id="rf-pci-notes" rows="2" placeholder="Kısa not (isteğe bağlı)" class="w-full p-3 rounded-xl border border-slate-300 text-xs outline-none focus:border-teal-600"></textarea>
          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" id="rf-pci-cancel" class="py-2.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer">İptal</button>
            <button type="button" id="rf-pci-save" class="py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black cursor-pointer">Kaydet</button>
          </div>
        </div>
      `;
      const close = () => modal.remove();
      modal.onclick = close;
      document.body.appendChild(modal);
      modal.querySelector("#rf-pci-cancel").onclick = close;
      modal.querySelector("#rf-pci-save").onclick = async () => {
        const title = String(modal.querySelector("#rf-pci-title").value || "").trim();
        const notes = String(modal.querySelector("#rf-pci-notes").value || "").trim();
        if (!title) { toast("Lütfen bir isim giriniz.", "error"); return; }
        try {
          const res = await fetch("/api/tubitak-pool", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeader() },
            body: JSON.stringify({ action: "upsert_custom_item", projectId: state.projectId, title, notes })
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || "Kayıt başarısız");
          close();
          toast(`${noun} eklendi.`, "success");
          await fetchStatsOnly();
        } catch (err) {
          toast("Hata: " + (err.message || err), "error");
        }
      };
    },
    openAddStudentModal() {
      if (!isTeacher()) return;
      const old = document.getElementById("rf-pool-student-modal");
      if (old) old.remove();
      const modal = document.createElement("div");
      modal.id = "rf-pool-student-modal";
      modal.className = "fixed inset-0 z-[99998] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4";
      modal.innerHTML = `
        <div class="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-3" onclick="event.stopPropagation()">
          <h3 class="font-black text-base text-slate-900">Ekibe Öğrenci Ekle</h3>
          <input id="rf-ps-name" type="text" placeholder="Öğrenci Adı Soyadı" class="w-full p-3 rounded-xl border border-slate-300 text-xs font-bold outline-none focus:border-teal-600">
          <input id="rf-ps-id" type="text" placeholder="Öğrenci ID (isteğe bağlı, ör. stu-busenur)" class="w-full p-3 rounded-xl border border-slate-300 text-xs outline-none focus:border-teal-600">
          <input id="rf-ps-group" type="text" placeholder="Grup etiketi (isteğe bağlı, ör. 1. GRUP)" class="w-full p-3 rounded-xl border border-slate-300 text-xs outline-none focus:border-teal-600">
          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" id="rf-ps-cancel" class="py-2.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer">İptal</button>
            <button type="button" id="rf-ps-save" class="py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black cursor-pointer">Ekle</button>
          </div>
        </div>
      `;
      const close = () => modal.remove();
      modal.onclick = close;
      document.body.appendChild(modal);
      modal.querySelector("#rf-ps-cancel").onclick = close;
      modal.querySelector("#rf-ps-save").onclick = async () => {
        const studentName = String(modal.querySelector("#rf-ps-name").value || "").trim();
        const rawId = String(modal.querySelector("#rf-ps-id").value || "").trim();
        const groupLabel = String(modal.querySelector("#rf-ps-group").value || "").trim() || "EKİP";
        if (!studentName) { toast("Lütfen öğrenci adı soyadı giriniz.", "error"); return; }
        const slug = studentName.toLocaleLowerCase("tr-TR")
          .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
          .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24);
        const studentId = rawId || `stu-custom-${slug}`;
        try {
          const res = await fetch("/api/tubitak-pool", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeader() },
            body: JSON.stringify({ action: "upsert_membership", projectId: state.projectId, studentId, studentName, groupLabel, status: "active" })
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || "Öğrenci eklenemedi");
          close();
          toast("Öğrenci ekibe eklendi.", "success");
          await fetchStatsOnly();
        } catch (err) {
          toast("Hata: " + (err.message || err), "error");
        }
      };
    }
  };
})();
