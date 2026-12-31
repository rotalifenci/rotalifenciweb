// ============================================================================
// SİVAS'IN KÜLTÜREL MİRASI SAYILARLA — Etkileşimli İstatistik Modülü
// Tüm sayılar, yüzdeler, grafikler, harita, çapraz tablo ve Biliyor muydun?
// kartları tek merkezî kaynaktan (window.SIVAS_MONUMENTS) dinamik hesaplanır.
// ============================================================================

window.SivasStats = {
  selectedCatId: "konak",
  selectedDistId: "merkez",
  selectedGeoName: null,
  matrixOpen: false,
  factOffset: 0,
  _kpiAnimated: false,

  fmtPct(count, total) {
    if (!total) return "%0,0";
    const val = (count / total) * 100;
    return "%" + val.toFixed(1).replace(".", ",");
  },

  normTr(str) {
    return String(str || "")
      .toLocaleLowerCase("tr")
      .replace(/ı/g, "i")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c");
  },

  compute() {
    const mons = (window.SIVAS_MONUMENTS || []).filter((m) => m && m.isActive !== false);
    const total = mons.length;
    const cats = window.SIVAS_CATEGORIES || [];
    const distsMeta = window.SIVAS_DISTRICTS_META || [];

    const catStats = cats.map((c) => {
      const items = mons.filter((m) => m.categoryId === c.id);
      const distSet = new Set(items.map((m) => m.districtId));
      return {
        ...c,
        count: items.length,
        pct: total ? (items.length / total) * 100 : 0,
        pctText: this.fmtPct(items.length, total),
        districtCount: distSet.size,
        districtNames: Array.from(distSet).map((did) => distsMeta.find((d) => d.id === did)?.displayName || did),
        items
      };
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "tr"));

    const distStats = distsMeta.map((d) => {
      const items = mons.filter((m) => m.districtId === d.id);
      const catSet = new Set(items.map((m) => m.categoryId));
      return {
        ...d,
        count: items.length,
        pct: total ? (items.length / total) * 100 : 0,
        pctText: this.fmtPct(items.length, total),
        categoryCount: catSet.size,
        categoryNames: Array.from(catSet).map((cid) => cats.find((c) => c.id === cid)?.name || cid),
        items
      };
    }).filter((d) => d.count > 0).sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName, "tr"));

    // İlçe × Kategori çapraz tablosu
    const matrix = {};
    catStats.forEach((c) => {
      matrix[c.id] = {};
      distStats.forEach((d) => {
        matrix[c.id][d.id] = mons.filter((m) => m.categoryId === c.id && m.districtId === d.id).length;
      });
    });

    const activeCatCount = catStats.filter((c) => c.count > 0).length;
    const activeDistCount = distStats.length;

    return { mons, total, catStats, distStats, matrix, activeCatCount, activeDistCount };
  },

  buildFacts(stats) {
    const { total, catStats, distStats, matrix } = stats;
    const topCat = catStats[0];
    const merkez = distStats.find((d) => d.id === "merkez");
    const divrigi = distStats.find((d) => d.id === "divrigi");
    const kangal = distStats.find((d) => d.id === "kangal");
    const medrese = catStats.find((c) => c.id === "medrese");
    const konak = catStats.find((c) => c.id === "konak");
    const cami = catStats.find((c) => c.id === "cami");
    const kopru = catStats.find((c) => c.id === "kopru");
    const kulliye = catStats.find((c) => c.id === "kulliye");

    const numWord = (n) => ({ 1: "bir", 2: "iki", 3: "üç", 4: "dört", 5: "beş", 6: "altı", 7: "yedi", 8: "sekiz", 9: "dokuz" }[n] || String(n));

    const facts = [];
    if (topCat) {
      facts.push({ bg: "#FEF3C7", text: `Atlasımızda en fazla bulunan eser türü ${topCat.name.toLocaleLowerCase("tr")}lardır. Toplam ${topCat.count} geleneksel ${topCat.name.toLocaleLowerCase("tr")} bulunmaktadır.` });
    }
    if (merkez) {
      facts.push({ bg: "#DBEAFE", text: `Atlasımızdaki ${total} tarihî eserin ${merkez.count}'si Sivas Merkez'de yer almaktadır.` });
    }
    if (medrese && medrese.districtCount === 1 && matrix.medrese?.merkez === medrese.count) {
      facts.push({ bg: "#E0E7FF", text: `Atlasımızdaki ${numWord(medrese.count)} medresenin tamamı Sivas Merkez'de bulunmaktadır.` });
    }
    if (divrigi && kangal && divrigi.count === kangal.count) {
      facts.push({ bg: "#DCFCE7", text: `Divriği ve Kangal ilçelerinin her birinden atlasımıza ${numWord(divrigi.count)} tarihî eser seçilmiştir.` });
    }
    if (konak) {
      const order = ["Merkez", "Divriği", "Ulaş", "Kangal", "Yıldızeli", "Altınyayla"];
      const dNames = konak.districtNames.map((n) => n.replace("Sivas ", "")).sort((a, b) => order.indexOf(a) - order.indexOf(b));
      const dList = dNames.join(", ").replace(/, ([^,]*)$/, " ve $1");
      facts.push({ bg: "#FFEDD5", text: `Atlasımızdaki konaklar ${dList} olmak üzere ${numWord(konak.districtCount)} farklı ilçede bulunmaktadır.` });
    }
    if (cami) {
      facts.push({ bg: "#CCFBF1", text: `Atlasımızdaki cami ve mescitler ${numWord(cami.districtCount)} farklı ilçede bulunmaktadır.` });
    }
    if (kopru) {
      const mCnt = matrix.kopru?.merkez || 0;
      const kCnt = matrix.kopru?.kangal || 0;
      const mWord = mCnt === 2 ? "ikisi" : (mCnt === 1 ? "biri" : `${mCnt}'si`);
      const kWord = kCnt === 1 ? "biri" : (kCnt === 2 ? "ikisi" : `${kCnt}'i`);
      facts.push({ bg: "#CFFAFE", text: `Atlasımızda yer alan ${numWord(kopru.count)} tarihî köprünün ${mWord} Sivas Merkez'de, ${kWord} Kangal'da bulunmaktadır.` });
    }
    if (kulliye && kulliye.count === 1 && kulliye.items[0]) {
      facts.push({ bg: "#FEE2E2", text: `Atlasımızdaki tek külliye ${kulliye.items[0].name}'dır.` });
    }
    return facts;
  },

  init() {
    const host = document.getElementById("sivasStatsSection");
    if (!host) return;
    this.render();
    this.setupKpiObserver();
    window.addEventListener("resize", () => this.renderFacts());
  },

  render() {
    const host = document.getElementById("sivasStatsSection");
    if (!host) return;
    const stats = this.compute();
    this._stats = stats;

    if (!stats.catStats.some((c) => c.id === this.selectedCatId)) {
      this.selectedCatId = stats.catStats[0]?.id || "konak";
    }
    if (!stats.distStats.some((d) => d.id === this.selectedDistId)) {
      this.selectedDistId = stats.distStats[0]?.id || "merkez";
    }

    host.innerHTML = `
      <div class="sv-stats-inner">
        <!-- 1 & 2. Başlık ve Açıklama -->
        <header class="sv-stats-head">
          <span class="sv-stats-eyebrow"><i class="fa-solid fa-chart-pie"></i> TÜBİTAK 2204-B Araştırma Verileri</span>
          <h2 class="sv-stats-title">SİVAS'IN KÜLTÜREL MİRASI SAYILARLA</h2>
          <p class="sv-stats-subtitle">${stats.total} tarihî eser, ${stats.activeDistCount} ilçe, ${stats.activeCatCount} farklı eser türü</p>
          <p class="sv-stats-desc">
            Sivas, geçmişten günümüze birçok medeniyete ev sahipliği yapmıştır. Camiler, medreseler, konaklar, köprüler ve daha birçok tarihî yapı, geçmişin izlerini günümüze taşımaktadır. Bu atlas kapsamında Sivas'ın ${stats.activeDistCount} ilçesinden seçilen ${stats.total} tarihî eseri inceleyebilir, eserlerin türlerine ve bulundukları ilçelere göre dağılımlarını keşfedebilirsin.
          </p>
        </header>

        <!-- 3. Üç Büyük İstatistik Kartı -->
        <div class="sv-kpi-grid" role="region" aria-label="Temel İstatistikler">
          <article class="sv-kpi-card">
            <div class="sv-kpi-icon c-mon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 21V9l8-6 8 6v12M9 21v-6a3 3 0 0 1 6 0v6M2 21h20"/></svg>
            </div>
            <div>
              <div class="sv-kpi-num" data-kpi-target="${stats.total}">${this._kpiAnimated ? stats.total : 0}</div>
              <div class="sv-kpi-label">Kültürel Miras Eseri</div>
              <div class="sv-kpi-note">Geçmişten günümüze ulaşan ${stats.total} tarihî eseri keşfet.</div>
            </div>
          </article>
          <article class="sv-kpi-card">
            <div class="sv-kpi-icon c-dst" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>
            </div>
            <div>
              <div class="sv-kpi-num" data-kpi-target="${stats.activeDistCount}">${this._kpiAnimated ? stats.activeDistCount : 0}</div>
              <div class="sv-kpi-label">Farklı İlçe</div>
              <div class="sv-kpi-note">Sivas'ın altı farklı ilçesindeki kültürel mirası tanı.</div>
            </div>
          </article>
          <article class="sv-kpi-card">
            <div class="sv-kpi-icon c-cat" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
            </div>
            <div>
              <div class="sv-kpi-num" data-kpi-target="${stats.activeCatCount}">${this._kpiAnimated ? stats.activeCatCount : 0}</div>
              <div class="sv-kpi-label">Farklı Eser Türü</div>
              <div class="sv-kpi-note">Farklı amaçlarla inşa edilen tarihî yapıları incele.</div>
            </div>
          </article>
        </div>

        <!-- 4 & 5. İki Sütunlu Grafikler: Halka Grafik + İlçe Yatay Sütun -->
        <div class="sv-two-col">
          <section class="sv-card" aria-label="Eser Türlerine Göre Dağılım">
            <h3 class="sv-card-title"><i class="fa-solid fa-chart-pie" style="color:#b91c1c;"></i> Eser Türlerine Göre Dağılım</h3>
            <p class="sv-card-desc">
              Tarihî eserler, insanların geçmişte nasıl yaşadıkları, eğitim aldıkları, ibadet ettikleri ve yolculuk yaptıkları hakkında bize önemli bilgiler verir. Atlasımızdaki eserlerin türlerine göre dağılımını inceleyelim.
            </p>
            <div class="sv-donut-wrap">
              <div class="sv-donut-box">
                <svg class="sv-donut-svg" viewBox="0 0 200 200" id="svDonutSvg" role="img" aria-label="Eser türleri halka grafiği"></svg>
                <div class="sv-donut-center" id="svDonutCenter">
                  <strong>${stats.total}</strong>
                  <span>TARİHÎ ESER</span>
                </div>
              </div>
              <div class="sv-cat-list" id="svCatList"></div>
            </div>
            <div class="sv-detail-box" id="svCatDetail"></div>
          </section>

          <section class="sv-card" aria-label="İlçelere Göre Eser Dağılımı">
            <h3 class="sv-card-title"><i class="fa-solid fa-chart-bar" style="color:#1d4ed8;"></i> İlçelere Göre Eser Dağılımı</h3>
            <p class="sv-card-desc">
              Sivas'ın farklı ilçelerinde bulunan tarihî eserler, şehrimizin kültürel çeşitliliğini yansıtır. İlçelere göre eser sayılarını karşılaştırabilir ve seçtiğin ilçedeki tarihî eserleri keşfedebilirsin.
            </p>
            <div class="sv-bar-list" id="svDistBarList"></div>
            <div class="sv-detail-box" id="svDistDetail" style="--det-color:#1d4ed8;"></div>
          </section>
        </div>

        <!-- 6. Etkileşimli Sivas İlçe Haritası (Gerçek GeoJSON) -->
        <section class="sv-card" aria-label="Etkileşimli Sivas İlçe Dağılım Haritası">
          <h3 class="sv-card-title"><i class="fa-solid fa-map" style="color:#1d4ed8;"></i> Etkileşimli Sivas İlçe Haritası</h3>
          <p class="sv-card-desc">
            Gerçek il ve ilçe sınırları üzerinde atlas kapsamındaki eserlerin dağılımını incele. Bir ilçenin üzerine gelerek bilgileri görebilir veya tıklayarak Atlas'ta filtreleyebilirsin.
          </p>
          <div class="sv-choropleth-wrap">
            <div>
              <svg id="svChoroSvg" class="sv-choro-svg" viewBox="0 0 640 380" role="img" aria-label="Sivas ilçe dağılım haritası"></svg>
              <div class="sv-choro-legend">
                <span class="sv-choro-legend-item"><i class="sv-choro-swatch" style="background:#e2e8f0;"></i> Atlas kapsamına alınmamış</span>
                <span class="sv-choro-legend-item"><i class="sv-choro-swatch" style="background:#93c5fd;"></i> 1 eser</span>
                <span class="sv-choro-legend-item"><i class="sv-choro-swatch" style="background:#3b82f6;"></i> 2–5 eser</span>
                <span class="sv-choro-legend-item"><i class="sv-choro-swatch" style="background:#1e3a8a;"></i> 6 ve üzeri eser</span>
              </div>
            </div>
            <div class="sv-choro-tip" id="svChoroTip"></div>
          </div>
        </section>

        <!-- 7. Açılır-Kapanır Karşılaştırma Tablosu -->
        <section class="sv-card" aria-label="İlçe ve Eser Türü Karşılaştırma Tablosu">
          <button type="button" class="sv-matrix-toggle" id="svMatrixToggle" aria-expanded="${this.matrixOpen}">
            <h3><i class="fa-solid fa-table-cells" style="color:#b45309;"></i> İlçelere Göre Hangi Tarihî Eserler Bulunuyor?</h3>
            <span style="font-size:13px;font-weight:700;color:#1d4ed8;">
              ${this.matrixOpen ? "Tabloyu Gizle ▲" : "Tabloyu Aç ▼"}
            </span>
          </button>
          <div id="svMatrixBody" style="display:${this.matrixOpen ? "block" : "none"};"></div>
        </section>

        <!-- 8. Biliyor muydun? -->
        <section class="sv-card" aria-label="Biliyor muydun bilgi kartları">
          <div class="sv-facts-head">
            <h3 class="sv-card-title" style="margin:0;"><i class="fa-solid fa-lightbulb" style="color:#d97706;"></i> Biliyor muydun?</h3>
            <div class="sv-facts-nav">
              <button type="button" class="sv-facts-btn" id="svFactsPrev" aria-label="Önceki bilgi"><i class="fa-solid fa-chevron-left"></i></button>
              <button type="button" class="sv-facts-btn" id="svFactsNext" aria-label="Sonraki bilgi"><i class="fa-solid fa-chevron-right"></i></button>
            </div>
          </div>
          <div class="sv-facts-grid" id="svFactsGrid"></div>
        </section>

        <!-- 9. Atlası Keşfet CTA & Bilimsel Kapsam Notu -->
        <footer class="sv-stats-foot">
          <button type="button" class="sv-explore-btn" id="svBtnExploreAtlas">
            <i class="fa-solid fa-compass"></i> Atlası Keşfet
          </button>
          <p class="sv-scope-note">
            Bu bölümde yer alan istatistikler, Sivas Kültürel Miras Atlası çalışması kapsamında belirlenen ${stats.total} tarihî eserin türlerine ve bulundukları ilçelere göre dağılımını göstermektedir.
          </p>
        </footer>
      </div>
    `;

    this.renderDonutAndCats();
    this.renderDistrictBars();
    this.renderChoropleth();
    this.renderMatrix();
    this.renderFacts();

    document.getElementById("svMatrixToggle")?.addEventListener("click", () => {
      this.matrixOpen = !this.matrixOpen;
      const body = document.getElementById("svMatrixBody");
      const btn = document.getElementById("svMatrixToggle");
      if (body) body.style.display = this.matrixOpen ? "block" : "none";
      if (btn) {
        btn.setAttribute("aria-expanded", String(this.matrixOpen));
        const span = btn.querySelector("span");
        if (span) span.textContent = this.matrixOpen ? "Tabloyu Gizle ▲" : "Tabloyu Aç ▼";
      }
    });
    document.getElementById("svFactsPrev")?.addEventListener("click", () => {
      const f = this.buildFacts(this._stats);
      this.factOffset = (this.factOffset - 1 + f.length) % f.length;
      this.renderFacts();
    });
    document.getElementById("svFactsNext")?.addEventListener("click", () => {
      const f = this.buildFacts(this._stats);
      this.factOffset = (this.factOffset + 1) % f.length;
      this.renderFacts();
    });
    document.getElementById("svBtnExploreAtlas")?.addEventListener("click", () => {
      if (window.SivasApp?.switchTab) {
        window.SivasApp.switchTab("tab-map");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  },

  renderDonutAndCats() {
    const svg = document.getElementById("svDonutSvg");
    const listEl = document.getElementById("svCatList");
    const centerEl = document.getElementById("svDonutCenter");
    const detEl = document.getElementById("svCatDetail");
    if (!svg || !listEl || !detEl || !this._stats) return;

    const { total, catStats } = this._stats;
    const r = 74;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    svg.innerHTML = catStats.map((c) => {
      const frac = total ? c.count / total : 0;
      const dash = frac * circ;
      const isAct = c.id === this.selectedCatId;
      const html = `<circle class="sv-donut-slice${isAct ? " active" : ""}" cx="100" cy="100" r="${r}" stroke="${c.color}" stroke-dasharray="${dash} ${circ - dash}" stroke-dashoffset="${-offset}" data-cat-id="${c.id}"><title>${c.name}: ${c.count} eser (${c.pctText})</title></circle>`;
      offset += dash;
      return html;
    }).join("");

    listEl.innerHTML = catStats.map((c) => {
      const isAct = c.id === this.selectedCatId;
      return `<button type="button" class="sv-cat-row${isAct ? " active" : ""}" style="--cat-color:${c.color};" data-cat-id="${c.id}">
        <span class="sv-cat-ico"><svg viewBox="0 0 24 24">${c.svg}</svg></span>
        <span class="sv-cat-name">${c.name}</span>
        <span class="sv-cat-val"><strong>${c.count}</strong><small>${c.pctText}</small></span>
      </button>`;
    }).join("");

    const sel = catStats.find((c) => c.id === this.selectedCatId) || catStats[0];
    if (sel) {
      if (centerEl) centerEl.innerHTML = `<strong>${total}</strong><span>TARİHÎ ESER</span>`;
      detEl.style.setProperty("--det-color", sel.color);
      detEl.innerHTML = `
        <div class="sv-detail-head">
          <h4>${sel.name.toLocaleUpperCase("tr")}</h4>
          <span class="sv-detail-meta">${sel.count} tarihî eser • Toplam eserlerin ${sel.pctText}'i • ${sel.districtCount} farklı ilçede bulunuyor</span>
        </div>
        <p class="sv-detail-edu">${sel.description}</p>
        <ul class="sv-detail-items">${sel.items.map((m) => `<li>${m.name}</li>`).join("")}</ul>
        <button type="button" class="sv-action-btn" style="background:${sel.color};" id="svBtnCatFilter">
          <i class="fa-solid fa-filter"></i> Eserleri Atlas'ta Gör
        </button>
      `;
      document.getElementById("svBtnCatFilter")?.addEventListener("click", () => {
        this.jumpToAtlasFilter("all", sel.id);
      });
    }

    const bindSelect = (el) => {
      el.addEventListener("click", () => {
        this.selectedCatId = el.getAttribute("data-cat-id");
        this.renderDonutAndCats();
      });
      el.addEventListener("mouseenter", () => {
        const cid = el.getAttribute("data-cat-id");
        const c = catStats.find((x) => x.id === cid);
        if (c && centerEl) {
          centerEl.innerHTML = `<strong style="color:${c.color};">${c.count}</strong><span>${c.pctText} • ${c.name.slice(0, 14)}</span>`;
        }
      });
      el.addEventListener("mouseleave", () => {
        if (centerEl) centerEl.innerHTML = `<strong>${total}</strong><span>TARİHÎ ESER</span>`;
      });
    };
    svg.querySelectorAll(".sv-donut-slice").forEach(bindSelect);
    listEl.querySelectorAll(".sv-cat-row").forEach(bindSelect);
  },

  renderDistrictBars() {
    const barEl = document.getElementById("svDistBarList");
    const detEl = document.getElementById("svDistDetail");
    if (!barEl || !detEl || !this._stats) return;
    const { distStats } = this._stats;
    const maxCount = Math.max(...distStats.map((d) => d.count), 1);

    barEl.innerHTML = distStats.map((d) => {
      const isAct = d.id === this.selectedDistId;
      const wPct = Math.max(4, (d.count / maxCount) * 100);
      return `<button type="button" class="sv-bar-row${isAct ? " active" : ""}" data-dist-id="${d.id}">
        <div class="sv-bar-top">
          <span class="sv-bar-name"><i class="fa-solid fa-location-dot"></i> ${d.displayName}</span>
          <span class="sv-bar-stat">${d.count} eser • ${d.pctText}</span>
        </div>
        <div class="sv-bar-track"><div class="sv-bar-fill" style="width:${wPct}%;"></div></div>
      </button>`;
    }).join("");

    const sel = distStats.find((d) => d.id === this.selectedDistId) || distStats[0];
    if (sel) {
      const shown = sel.items.slice(0, 8);
      const more = sel.items.length > 8 ? `<li>+${sel.items.length - 8} eser daha</li>` : "";
      const suffix = sel.displayName.endsWith("i") || sel.displayName.endsWith("e") ? "'deki" : "'daki";
      const labelBtn = sel.id === "merkez" ? "Sivas Merkez'deki Eserleri Keşfet" : (sel.id === "divrigi" ? "Divriği'deki Eserleri Keşfet" : (sel.id === "kangal" ? "Kangal'daki Eserleri Keşfet" : (sel.id === "ulas" ? "Ulaş'taki Eserleri Keşfet" : (sel.id === "yildizeli" ? "Yıldızeli'ndeki Eserleri Keşfet" : `${sel.displayName}'daki Eserleri Keşfet`))));
      detEl.innerHTML = `
        <div class="sv-detail-head">
          <h4>${sel.displayName.toLocaleUpperCase("tr")}</h4>
          <span class="sv-detail-meta">${sel.count} Tarihî Eser • ${sel.categoryCount} Farklı Eser Türü • Toplam eserlerin ${sel.pctText}'i</span>
        </div>
        <ul class="sv-detail-items">${shown.map((m) => `<li>${m.name}</li>`).join("")}${more}</ul>
        <button type="button" class="sv-action-btn blue" id="svBtnDistFilter">
          <i class="fa-solid fa-map-location-dot"></i> ${labelBtn}
        </button>
      `;
      document.getElementById("svBtnDistFilter")?.addEventListener("click", () => {
        this.jumpToAtlasFilter(sel.id, "all");
      });
    }

    barEl.querySelectorAll(".sv-bar-row").forEach((el) => {
      el.addEventListener("click", () => {
        this.selectedDistId = el.getAttribute("data-dist-id");
        this.renderDistrictBars();
        this.renderChoropleth();
      });
    });
  },

  renderChoropleth() {
    const svg = document.getElementById("svChoroSvg");
    const tip = document.getElementById("svChoroTip");
    if (!svg || !tip || !this._stats) return;
    const fc = window.SIVAS_DISTRICTS_GEOJSON;
    if (!fc || !Array.isArray(fc.features)) {
      svg.innerHTML = `<text x="320" y="190" text-anchor="middle" fill="#64748b">GeoJSON ilçe sınırları yüklenemedi</text>`;
      return;
    }

    // Bounding box hesapla
    let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
    const scanRing = (ring) => ring.forEach(([lon, lat]) => {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    });
    fc.features.forEach((f) => {
      const g = f.geometry;
      if (g.type === "Polygon") g.coordinates.forEach(scanRing);
      else if (g.type === "MultiPolygon") g.coordinates.forEach((p) => p.forEach(scanRing));
    });

    const W = 640, H = 380, pad = 22;
    const cosLat = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
    const sx = (W - pad * 2) / ((maxLon - minLon) * cosLat);
    const sy = (H - pad * 2) / (maxLat - minLat);
    const sc = Math.min(sx, sy);
    const ox = (W - (maxLon - minLon) * cosLat * sc) / 2;
    const oy = (H - (maxLat - minLat) * sc) / 2;
    const proj = (lon, lat) => [ox + (lon - minLon) * cosLat * sc, oy + (maxLat - lat) * sc];

    const ringToD = (ring) => ring.map(([lon, lat], i) => {
      const [x, y] = proj(lon, lat);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ") + " Z";

    const geomToD = (g) => {
      if (g.type === "Polygon") return g.coordinates.map(ringToD).join(" ");
      if (g.type === "MultiPolygon") return g.coordinates.map((p) => p.map(ringToD).join(" ")).join(" ");
      return "";
    };

    const centroidOf = (g) => {
      const pts = g.type === "Polygon" ? g.coordinates[0] : g.coordinates[0][0];
      let sx0 = 0, sy0 = 0;
      pts.forEach(([lon, lat]) => {
        const [x, y] = proj(lon, lat);
        sx0 += x; sy0 += y;
      });
      return [sx0 / pts.length, sy0 / pts.length];
    };

    const fillFor = (count) => {
      if (!count) return "#e2e8f0";
      if (count === 1) return "#93c5fd";
      if (count <= 5) return "#3b82f6";
      return "#1e3a8a";
    };

    const { distStats } = this._stats;
    const byGeo = Object.fromEntries(distStats.map((d) => [this.normTr(d.geoName), d]));
    const activeGeo = this.selectedGeoName || distStats.find((d) => d.id === this.selectedDistId)?.geoName || "Merkez";

    const polys = [];
    const labels = [];
    fc.features.forEach((f) => {
      const name = f.properties?.name || "";
      const rec = byGeo[this.normTr(name)];
      const count = rec ? rec.count : 0;
      const isAct = this.normTr(name) === this.normTr(activeGeo);
      const d = geomToD(f.geometry);
      polys.push(`<path class="sv-choro-poly${isAct ? " active" : ""}" d="${d}" fill="${fillFor(count)}" data-geo-name="${name}"><title>${name}: ${count ? `${count} eser (${rec.pctText})` : "Henüz atlas kapsamında eser yok"}</title></path>`);
      const [cx, cy] = centroidOf(f.geometry);
      labels.push(`<text class="sv-choro-label" x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" fill="${count >= 6 ? "#ffffff" : "#0f172a"}" stroke="${count >= 6 ? "#1e3a8a" : "#ffffff"}">${name}${count ? ` (${count})` : ""}</text>`);
    });

    let outerPath = "";
    if (window.SIVAS_OUTER_GEOJSON?.geometry) {
      outerPath = `<path class="sv-choro-outline" d="${geomToD(window.SIVAS_OUTER_GEOJSON.geometry)}"/>`;
    }

    svg.innerHTML = polys.join("") + outerPath + labels.join("");

    const updateTip = (geoName) => {
      const rec = byGeo[this.normTr(geoName)];
      if (!rec) {
        tip.innerHTML = `
          <h4>${geoName}</h4>
          <p style="margin:0;color:#64748b;">Bu ilçeden henüz atlas kapsamına alınmış bir eser bulunmuyor.</p>
        `;
        return;
      }
      tip.innerHTML = `
        <h4>${rec.displayName}</h4>
        <p style="margin:0 0 6px;"><strong>${rec.count} tarihî eser</strong> • Toplam eserlerin <strong>${rec.pctText}'i</strong></p>
        <p style="margin:0 0 10px;font-size:12px;color:#475569;"><strong>Eser türleri:</strong> ${rec.categoryNames.join(", ")}</p>
        <button type="button" class="sv-action-btn blue" id="svBtnGeoJump"><i class="fa-solid fa-filter"></i> Atlas'ta Göster</button>
      `;
      document.getElementById("svBtnGeoJump")?.addEventListener("click", () => {
        this.jumpToAtlasFilter(rec.id, "all");
      });
    };

    updateTip(activeGeo);

    svg.querySelectorAll(".sv-choro-poly").forEach((el) => {
      const gn = el.getAttribute("data-geo-name");
      el.addEventListener("mouseenter", () => updateTip(gn));
      el.addEventListener("click", () => {
        this.selectedGeoName = gn;
        const rec = byGeo[this.normTr(gn)];
        if (rec) {
          this.selectedDistId = rec.id;
          this.renderDistrictBars();
          this.jumpToAtlasFilter(rec.id, "all");
        } else {
          updateTip(gn);
        }
      });
    });
  },

  renderMatrix() {
    const body = document.getElementById("svMatrixBody");
    if (!body || !this._stats) return;
    const { catStats, distStats, matrix, total } = this._stats;
    const colOrder = ["merkez", "divrigi", "kangal", "ulas", "yildizeli", "altinyayla"];
    const orderedDists = colOrder.map((id) => distStats.find((d) => d.id === id)).filter(Boolean);

    const headCols = orderedDists.map((d) => `<th>${d.id === "merkez" ? "Merkez" : d.displayName}</th>`).join("");
    const rowsHtml = catStats.map((c) => {
      const cells = orderedDists.map((d) => {
        const val = matrix[c.id]?.[d.id] || 0;
        if (val > 0) {
          return `<td><button type="button" class="sv-matrix-cell-btn has-val" data-dist="${d.id}" data-cat="${c.id}" title="${d.displayName} - ${c.name}: ${val} eser">${val}</button></td>`;
        }
        return `<td><span class="sv-matrix-cell-btn">0</span></td>`;
      }).join("");
      return `<tr>
        <td><span style="display:inline-flex;align-items:center;gap:7px;"><span class="sv-cat-ico" style="--cat-color:${c.color};width:20px;height:20px;"><svg viewBox="0 0 24 24" style="width:12px;height:12px;">${c.svg}</svg></span>${c.name}</span></td>
        ${cells}
        <td><strong>${c.count}</strong></td>
      </tr>`;
    }).join("");

    const totalCells = orderedDists.map((d) => `<td>${d.count}</td>`).join("");
    body.innerHTML = `
      <div class="sv-matrix-scroll">
        <table class="sv-matrix-table">
          <thead><tr><th>Tür</th>${headCols}<th>Toplam</th></tr></thead>
          <tbody>
            ${rowsHtml}
            <tr class="sv-matrix-total"><td>TOPLAM</td>${totalCells}<td>${total}</td></tr>
          </tbody>
        </table>
      </div>
    `;

    body.querySelectorAll(".sv-matrix-cell-btn.has-val").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.jumpToAtlasFilter(btn.getAttribute("data-dist"), btn.getAttribute("data-cat"));
      });
    });
  },

  renderFacts() {
    const grid = document.getElementById("svFactsGrid");
    if (!grid || !this._stats) return;
    const facts = this.buildFacts(this._stats);
    if (!facts.length) return;
    const perView = window.innerWidth <= 780 ? 1 : 3;
    const shown = [];
    for (let i = 0; i < Math.min(perView, facts.length); i++) {
      const idx = (this.factOffset + i) % facts.length;
      shown.push({ num: idx + 1, ...facts[idx] });
    }
    grid.innerHTML = shown.map((f) => `
      <div class="sv-fact-card" style="background:${f.bg};">
        <span class="sv-fact-num">${f.num}</span>
        <span>${f.text}</span>
      </div>
    `).join("");
  },

  animateKpisNow() {
    const nums = document.querySelectorAll(".sv-kpi-num[data-kpi-target]");
    if (!nums.length) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (this._kpiAnimated || reduced) {
      this._kpiAnimated = true;
      nums.forEach((el) => { el.textContent = el.getAttribute("data-kpi-target") || "0"; });
      return;
    }
    this._kpiAnimated = true;
    nums.forEach((el) => {
      const target = Number(el.getAttribute("data-kpi-target")) || 0;
      const dur = 600;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = String(Math.round(target * eased));
        if (t < 1) requestAnimationFrame(step);
        else el.textContent = String(target);
      };
      requestAnimationFrame(step);
    });
  },

  setupKpiObserver() {
    const nums = document.querySelectorAll(".sv-kpi-num[data-kpi-target]");
    if (!nums.length) return;
    if (this._kpiAnimated) {
      nums.forEach((el) => { el.textContent = el.getAttribute("data-kpi-target") || "0"; });
      return;
    }
    const sec = document.getElementById("tab-stats") || document.getElementById("sivasStatsSection");
    if (sec && getComputedStyle(sec).display === "none") return;
    this.animateKpisNow();
  },

  jumpToAtlasFilter(distId = "all", catId = "all") {
    if (window.SivasApp?.switchTab) {
      window.SivasApp.switchTab("tab-map");
    }
    if (window.SivasApp?.applyAtlasFilter) {
      window.SivasApp.applyAtlasFilter(distId, catId);
    } else {
      const dSel = document.getElementById("districtFilter");
      const tSel = document.getElementById("typeFilter");
      if (dSel) { dSel.value = distId; dSel.dispatchEvent(new Event("change")); }
      if (tSel) { tSel.value = catId; tSel.dispatchEvent(new Event("change")); }
    }
    if (window.SivasLeafletMap?.applyExternalFilter) {
      window.SivasLeafletMap.applyExternalFilter(distId, catId);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
};
