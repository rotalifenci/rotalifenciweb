/**
 * Rotalı Fenci — TÜBİTAK 2204-B Kaynak Havuzu Arayüz Modülü
 * Proje 1 (proje-tarih): 40 Tarihî Eser — bağımsız açılır-kapanır kaynak havuzu
 * Proje 2 (proje-bilim): 92 Bilim İnsanı — bağımsız açılır-kapanır kaynak havuzu
 * Proje 3 (proje-siyer): Tek ortak GENEL KAYNAK HAVUZU (yıl gruplaması yok)
 */
(function () {
  const ALLOWED_EXT_LIST = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "jpg", "jpeg", "png", "webp", "txt"];
  const ACCEPT_ATTR = ALLOWED_EXT_LIST.map(e => "." + e).join(",");
  const PAGE_SIZE = 50;

  const state = {
    projectId: null,
    session: null,
    projData: null,
    escapeHtml: (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"),
    totals: { files: 0, links: 0, total: 0 },
    countsByItem: {},
    countsByStudent: [],
    expandedItemIds: new Set(),
    itemResources: {},      // { [itemId]: { resources: [], filteredTotal, hasMore, loading, offset } }
    itemSearch: "",
    itemFilterMode: "all",  // all | has | empty
    studentFilter: "all",
    // Project 3 (genel)
    genelType: "all",       // all | file | link
    genelSort: "newest",    // newest | oldest
    genelQuery: "",
    // Uploads queue per itemId: { [itemId]: [ { id, file, name, progress, status: 'uploading'|'ok'|'error', error } ] }
    uploadsByItem: {},
    searchDebounce: null
  };

  function esc(v) { return state.escapeHtml(v); }
  function authHeader() { return state.session && state.session.token ? { Authorization: "Bearer " + state.session.token } : {}; }
  function isTeacher() { return Boolean(state.session && state.session.role === "teacher" && state.session.projectId === "all"); }
  function canDelete(res) {
    if (!state.session || !res) return false;
    if (isTeacher()) return true;
    return res.projectId === state.session.projectId && res.studentId === state.session.studentId;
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
      el.className = "fixed bottom-6 left-1/2 -translate-x-1/2 z-[100000] px-4 py-2.5 rounded-2xl text-xs font-bold shadow-2xl border transition-all";
      document.body.appendChild(el);
    }
    el.className = "fixed bottom-6 left-1/2 -translate-x-1/2 z-[100000] px-4 py-2.5 rounded-2xl text-xs font-bold shadow-2xl border " +
      (type === "success" ? "bg-emerald-700 text-white border-emerald-500" : type === "error" ? "bg-red-700 text-white border-red-500" : "bg-slate-900 text-white border-slate-700");
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.display = "none"; }, 3200);
  }

  function getProjectLabel(pid) {
    if (pid === "proje-tarih") return "Sivas Tarihî Eserler — Kaynak Havuzu";
    if (pid === "proje-bilim") return "Bilim İnsanları — Kaynak Havuzu";
    if (pid === "proje-siyer") return "Genel Kaynak Havuzu";
    return "Kaynak Havuzu";
  }

  function renderWorkspace({ session, activeProjectId, projData, escapeHtml }) {
    if (state.projectId !== activeProjectId) {
      state.projectId = activeProjectId;
      state.expandedItemIds = new Set();
      state.itemResources = {};
      state.uploadsByItem = {};
      state.itemSearch = "";
      state.itemFilterMode = "all";
      state.studentFilter = "all";
      state.genelType = "all";
      state.genelQuery = "";
    }
    state.session = session;
    state.projData = projData || {};
    if (typeof escapeHtml === "function") state.escapeHtml = escapeHtml;

    const teacher = isTeacher();
    const isGenel = activeProjectId === "proje-siyer";
    const items = (projData && Array.isArray(projData.items)) ? projData.items : [];

    return `
      <div id="rf-tubitak-pool-root" class="max-w-[1440px] mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-5">
        <!-- Üst Oturum ve Proje Geçiş Çubuğu -->
        <div class="rounded-3xl bg-slate-900 text-white p-4 sm:p-5 border border-slate-800 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-11 h-11 rounded-2xl bg-gradient-to-tr ${projData?.color || "from-amber-500 to-orange-600"} text-white flex items-center justify-center text-lg shadow-md shrink-0">
              <i class="${projData?.icon || "fa-solid fa-folder-open"}"></i>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-white/10 text-amber-300 border border-white/15 uppercase">KAYNAK HAVUZU</span>
                ${teacher
                  ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-200 border border-rose-500/30">👑 ÖĞRETMEN: ${esc(session.studentName || "rotali58")}</span>`
                  : `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-200 border border-cyan-500/30">👤 ${esc(session.studentName || "Öğrenci")}</span>`
                }
              </div>
              <h2 class="text-base sm:text-xl font-black text-white tracking-tight truncate">${esc(projData?.title || getProjectLabel(activeProjectId))}</h2>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${teacher ? `
              <div class="flex items-center gap-1 bg-slate-950 p-1 rounded-2xl border border-slate-800 overflow-x-auto max-w-full">
                <button type="button" onclick="window.RotaliTubitak.switchProject('proje-tarih')" class="px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${activeProjectId === "proje-tarih" ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:text-white"}">🏛️ Tarihî Eserler</button>
                <button type="button" onclick="window.RotaliTubitak.switchProject('proje-bilim')" class="px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${activeProjectId === "proje-bilim" ? "bg-cyan-500 text-slate-950" : "text-slate-300 hover:text-white"}">🔬 Bilim İnsanları</button>
                <button type="button" onclick="window.RotaliTubitak.switchProject('proje-siyer')" class="px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${activeProjectId === "proje-siyer" ? "bg-emerald-500 text-slate-950" : "text-slate-300 hover:text-white"}">📚 Genel Havuz</button>
              </div>
            ` : ""}
            <button type="button" onclick="window.RotaliTubitak.handleLogout()" class="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer">
              <i class="fa-solid fa-arrow-right-from-bracket"></i> <span>Çıkış</span>
            </button>
          </div>
        </div>

        <!-- Özet İstatistikler + Öğretmen Öğrenci Katkı Filtresi -->
        <div id="rf-pool-stats-host"></div>

        <!-- Ana Kaynak Havuzu Alanı -->
        <div id="rf-pool-body-host">
          ${isGenel ? renderGenelShell() : renderItemListShell(items, activeProjectId)}
        </div>

        <!-- Gizli Çoklu Dosya Inputu -->
        <input id="rf-pool-hidden-file-input" type="file" multiple accept="${ACCEPT_ATTR}" class="hidden">
      </div>
    `;
  }

  function renderStatsBar() {
    const host = document.getElementById("rf-pool-stats-host");
    if (!host) return;
    const t = state.totals || { files: 0, links: 0, total: 0 };
    const teacher = isTeacher();
    host.innerHTML = `
      <div class="space-y-3">
        <div class="grid grid-cols-3 gap-2.5 sm:gap-4">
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
        </div>
        ${teacher && state.countsByStudent.length > 0 ? `
          <div class="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-xs font-black text-slate-800"><i class="fa-solid fa-users text-indigo-600 mr-1.5"></i>Öğrenci Katkıları (Filtrelemek için tıklayın)</span>
              ${state.studentFilter !== "all" ? `<button type="button" onclick="window.RotaliTubitakPool.setStudentFilter('all')" class="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer">Filtreyi Temizle</button>` : ""}
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" onclick="window.RotaliTubitakPool.setStudentFilter('all')" class="px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer ${state.studentFilter === "all" ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-700 border-slate-200"}">Tümü (${t.total})</button>
              ${state.countsByStudent.map(s => `
                <button type="button" onclick="window.RotaliTubitakPool.setStudentFilter('${esc(s.studentId)}')" class="px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer ${state.studentFilter === s.studentId ? "bg-indigo-600 text-white border-indigo-600" : "bg-indigo-50/60 text-indigo-900 border-indigo-200 hover:bg-indigo-100"}">
                  ${esc(s.studentName)} • ${s.files} dosya / ${s.links} link
                </button>
              `).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderGenelShell() {
    return `
      <div class="rounded-3xl bg-white border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="text-lg sm:text-xl font-black text-slate-900">GENEL KAYNAK HAVUZU</h3>
            <p class="text-xs text-slate-500">Yalnızca dosya ve bağlantı ekleyin; tüm ekip kaynakları tek listede toplanır.</p>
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

        <!-- Sürükle-Bırak Alanı -->
        <div class="rf-pool-dropzone border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl p-4 text-center bg-slate-50/70 transition-colors cursor-pointer"
             data-item-id="genel" onclick="window.RotaliTubitakPool.triggerFilePick('genel')">
          <div class="text-xs font-bold text-slate-600"><i class="fa-solid fa-cloud-arrow-up text-emerald-600 mr-1.5"></i>Dosyaları buraya sürükleyip bırakın veya tıklayın (PDF, Word, PowerPoint, Excel, JPG/PNG/WEBP, TXT)</div>
        </div>

        <div id="rf-pool-uploads-genel"></div>

        <!-- Filtre & Arama -->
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
  }

  function renderItemListShell(items, projectId) {
    const noun = projectId === "proje-bilim" ? "Bilim insanı" : "Eser";
    return `
      <div class="space-y-3">
        <div class="rounded-2xl bg-white border border-slate-200 shadow-sm p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <input id="rf-item-search-input" type="search" value="${esc(state.itemSearch)}" placeholder="${noun} adına göre ara..." class="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 text-xs font-semibold outline-none w-full sm:w-80">
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('all')" class="rf-item-filter-btn px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer" data-mode="all">Tümü (${items.length})</button>
            <button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('has')" class="rf-item-filter-btn px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer" data-mode="has">Kaynaklı</button>
            <button type="button" onclick="window.RotaliTubitakPool.setItemFilterMode('empty')" class="rf-item-filter-btn px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer" data-mode="empty">Kaynak Yok</button>
          </div>
        </div>
        <div id="rf-pool-accordion-list" class="space-y-2.5"></div>
      </div>
    `;
  }

  function renderAccordionList() {
    const listEl = document.getElementById("rf-pool-accordion-list");
    if (!listEl) return;
    const allItems = (state.projData && Array.isArray(state.projData.items)) ? state.projData.items : [];
    const q = state.itemSearch.trim().toLocaleLowerCase("tr-TR");
    const filtered = allItems.filter(it => {
      const title = String(it.title || it.name || "").toLocaleLowerCase("tr-TR");
      if (q && !title.includes(q)) return false;
      const cnt = state.countsByItem[it.id] || { files: 0, links: 0, total: 0 };
      if (state.itemFilterMode === "has" && cnt.total === 0) return false;
      if (state.itemFilterMode === "empty" && cnt.total > 0) return false;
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

    listEl.innerHTML = filtered.map(it => {
      const cnt = state.countsByItem[it.id] || { files: 0, links: 0, total: 0 };
      const isOpen = state.expandedItemIds.has(it.id);
      const safeId = esc(it.id);
      const safeTitle = esc(it.title || it.name || it.id);
      return `
        <div class="rounded-2xl bg-white border ${cnt.total === 0 ? "border-amber-200/90" : "border-slate-200"} shadow-sm overflow-hidden">
          <div class="p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 transition-colors"
               onclick="window.RotaliTubitakPool.toggleItem('${safeId}')">
            <div class="min-w-0 flex items-start gap-2.5">
              <span class="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center text-xs shrink-0 mt-0.5">
                <i class="fa-solid ${isOpen ? "fa-chevron-down" : "fa-chevron-right"}"></i>
              </span>
              <div class="min-w-0">
                <div class="font-black text-sm text-slate-900 uppercase tracking-tight">${safeTitle}</div>
                <div class="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-bold">
                  <span class="text-emerald-700">📁 ${cnt.files} Dosya</span>
                  <span class="text-blue-700">🔗 ${cnt.links} Bağlantı</span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] ${cnt.total > 0 ? "bg-slate-100 text-slate-700" : "bg-amber-100 text-amber-900"}">${cnt.total > 0 ? "Toplam: " + cnt.total : "Henüz kaynak yok"}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0 pl-9 md:pl-0" onclick="event.stopPropagation()">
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

    // Bind dropzones and populate already-open item contents
    bindDropzones();
    for (const openId of state.expandedItemIds) {
      renderUploadsForItem(openId);
      renderResourcesForItem(openId);
    }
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
            <span class="font-black shrink-0">${u.status === "ok" ? "✓ Yüklendi" : u.status === "error" ? "Hata" : "%" + u.progress}</span>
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
    if (!bucket || bucket.loading && bucket.resources.length === 0) {
      host.innerHTML = `<div class="py-4 text-center text-xs font-bold text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Kaynaklar yükleniyor...</div>`;
      return;
    }
    if (!bucket.resources.length) {
      host.innerHTML = `<div class="py-5 text-center text-xs font-bold text-slate-400">Bu havuzda henüz kaynak bulunmuyor. Yukarıdaki butonlardan dosya veya link ekleyebilirsiniz.</div>`;
      return;
    }
    host.innerHTML = bucket.resources.map(res => {
      const m = getFileIconMeta(res);
      const isFile = res.resourceType === "file";
      const allowDel = canDelete(res);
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
    }).join("") + (bucket.hasMore ? `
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

  async function fetchStatsOnly() {
    if (!state.session || !state.projectId) return;
    try {
      const res = await fetch(`/api/tubitak-pool?projectId=${encodeURIComponent(state.projectId)}&statsOnly=1`, { headers: authHeader() });
      const data = await res.json();
      if (!res.ok || !data.ok) return;
      state.totals = data.totals || { files: 0, links: 0, total: 0 };
      state.countsByItem = data.countsByItem || {};
      state.countsByStudent = data.countsByStudent || [];
      renderStatsBar();
      if (state.projectId !== "proje-siyer") renderAccordionList();
    } catch {}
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
      type: state.projectId === "proje-siyer" ? state.genelType : "all",
      studentId: state.studentFilter || "all",
      q: state.projectId === "proje-siyer" ? state.genelQuery : "",
      sort: state.projectId === "proje-siyer" ? state.genelSort : "newest",
      offset: String(offset),
      limit: String(PAGE_SIZE)
    });
    try {
      const res = await fetch(`/api/tubitak-pool?${qs.toString()}`, { headers: authHeader() });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Kaynaklar yüklenemedi");
      state.totals = data.totals || state.totals;
      state.countsByItem = data.countsByItem || state.countsByItem;
      state.countsByStudent = data.countsByStudent || state.countsByStudent;
      state.itemResources[itemId] = {
        resources: append ? prev.resources.concat(data.resources || []) : (data.resources || []),
        filteredTotal: Number(data.filteredTotal || 0),
        hasMore: Boolean(data.hasMore),
        loading: false,
        offset: offset + (data.resources || []).length
      };
      renderStatsBar();
      renderResourcesForItem(itemId);
    } catch (err) {
      state.itemResources[itemId] = { ...prev, loading: false };
      toast("Hata: " + (err.message || err), "error");
      renderResourcesForItem(itemId);
    }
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
          handleFilesSelected(itemId, e.dataTransfer.files);
        }
      });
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
        uploadEntry.error = "Ağ bağlantısı kesildi.";
        renderUploadsForItem(itemId);
        resolve(false);
      };
      xhr.send(form);
    });
  }

  async function handleFilesSelected(itemId, fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    if (state.projectId !== "proje-siyer" && !state.expandedItemIds.has(itemId)) {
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
      toast(`${okCount} dosya yüklendi${errCount ? `, ${errCount} başarısız` : ""}.`, errCount ? "info" : "success");
      await fetchResourcesForItem(itemId, { append: false });
      if (state.projectId !== "proje-siyer") renderAccordionList();
      setTimeout(() => {
        state.uploadsByItem[itemId] = (state.uploadsByItem[itemId] || []).filter(u => u.status !== "ok");
        renderUploadsForItem(itemId);
      }, 3000);
    } else if (errCount > 0) {
      toast(`${errCount} dosya yüklenemedi.`, "error");
    }
  }

  function afterRender(activeProjectId, session) {
    if (!document.getElementById("rf-tubitak-pool-root")) return;
    state.projectId = activeProjectId;
    state.session = session;
    renderStatsBar();
    bindDropzones();

    if (activeProjectId === "proje-siyer") {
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
    } else {
      const iInp = document.getElementById("rf-item-search-input");
      if (iInp) {
        iInp.oninput = () => {
          state.itemSearch = iInp.value;
          renderAccordionList();
        };
      }
      renderAccordionList();
      fetchStatsOnly();
    }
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
    state.expandedItemIds = new Set();
    state.itemResources = {};
    state.itemSearch = "";
    state.itemFilterMode = "all";
    state.studentFilter = "all";
    state.genelType = "all";
    state.genelSort = "newest";
    state.genelQuery = "";
    state.uploadsByItem = {};
  }

  window.RotaliTubitakPool = {
    renderWorkspace,
    afterRender,
    resetState,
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
      renderStatsBar();
      if (state.projectId === "proje-siyer") {
        fetchResourcesForItem("genel");
      } else {
        for (const id of state.expandedItemIds) fetchResourcesForItem(id);
      }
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
      inp.onchange = () => { if (inp.files && inp.files.length > 0) handleFilesSelected(itemId, inp.files); };
      inp.click();
    },
    async retryUpload(itemId, uploadId) {
      const entry = (state.uploadsByItem[itemId] || []).find(u => u.id === uploadId);
      if (!entry) return;
      const ok = await uploadSingleFile(itemId, entry);
      if (ok) {
        toast("Dosya başarıyla yüklendi.", "success");
        await fetchResourcesForItem(itemId, { append: false });
        if (state.projectId !== "proje-siyer") renderAccordionList();
      }
    },
    openLinkModal(itemId, itemLabel) {
      if (!itemLabel) {
        if (itemId === "genel") {
          itemLabel = "Genel Kaynak Havuzu";
        } else {
          const found = (state.projData && Array.isArray(state.projData.items))
            ? state.projData.items.find(it => it.id === itemId)
            : null;
          itemLabel = found ? (found.title || found.name || itemId) : itemId;
        }
      }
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
              <p class="text-[11px] text-blue-100 truncate max-w-[260px]">${esc(itemLabel || "")}</p>
            </div>
            <button type="button" id="rf-plm-close" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="p-5 space-y-3">
            <textarea id="rf-plm-input" rows="4" placeholder="Bağlantıyı buraya yapıştırın... (Birden fazla bağlantıyı alt alta yapıştırabilirsiniz)" class="w-full p-3 rounded-xl border border-slate-300 focus:border-blue-500 text-xs font-medium outline-none resize-y"></textarea>
            <div class="grid grid-cols-2 gap-2.5 pt-1">
              <button type="button" id="rf-plm-cancel" class="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">İptal</button>
              <button type="button" id="rf-plm-save" class="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black cursor-pointer">Kaydet</button>
            </div>
          </div>
        </div>
      `;
      const close = () => modal.remove();
      modal.onclick = close;
      document.body.appendChild(modal);
      modal.querySelector("#rf-plm-close").onclick = close;
      modal.querySelector("#rf-plm-cancel").onclick = close;
      const saveBtn = modal.querySelector("#rf-plm-save");
      const inp = modal.querySelector("#rf-plm-input");
      setTimeout(() => inp.focus(), 50);
      saveBtn.onclick = async () => {
        const urls = String(inp.value || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        if (urls.length === 0) { toast("Lütfen en az bir bağlantı yapıştırın.", "error"); return; }
        saveBtn.disabled = true;
        saveBtn.textContent = "Kaydediliyor...";
        try {
          const res = await fetch("/api/tubitak-pool", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeader() },
            body: JSON.stringify({ action: "add_links", projectId: state.projectId, itemId, urls })
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || "Bağlantı eklenemedi");
          close();
          toast(data.message || "Bağlantı eklendi.", (data.added || []).length > 0 ? "success" : "info");
          if (state.projectId !== "proje-siyer") state.expandedItemIds.add(itemId);
          await fetchResourcesForItem(itemId, { append: false });
          if (state.projectId !== "proje-siyer") renderAccordionList();
        } catch (err) {
          saveBtn.disabled = false;
          saveBtn.textContent = "Kaydet";
          toast("Hata: " + (err.message || err), "error");
        }
      };
    },
    previewFile(itemId, resId) {
      const res = (state.itemResources[itemId]?.resources || []).find(r => r.id === resId);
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
        const res = (state.itemResources[itemId]?.resources || []).find(r => r.id === resId);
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
      const res = (state.itemResources[itemId]?.resources || []).find(r => r.id === resId);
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
          <div class="grid grid-cols-2 gap-2.5">
            <button type="button" id="rf-pdm-cancel" class="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">Vazgeç</button>
            <button type="button" id="rf-pdm-ok" class="py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer">Evet, Sil</button>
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
          toast("Kaynak başarıyla silindi.", "success");
          await fetchResourcesForItem(itemId, { append: false });
          if (state.projectId !== "proje-siyer") renderAccordionList();
        } catch (err) {
          okBtn.disabled = false;
          okBtn.textContent = "Evet, Sil";
          toast("Hata: " + (err.message || err), "error");
        }
      };
    }
  };
})();
