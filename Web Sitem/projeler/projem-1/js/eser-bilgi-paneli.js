// ============================================================================
// MİRASIN İZİNDE — 6 Ana Bölümlü Eser Bilgi Paneli & Gerçek HTML5 Sesli Rehber
// 3B modeli döndürürken ses kesilmeden okuma, sözlük popover'ları,
// Kitabe inceleme, 15 kaynak + 30 eşleştirme + 63 köprü bağlantısı!
// ============================================================================

window.EserBilgiPaneli = {
  _el: null,
  _activeId: null,
  _audio: null,
  _audioMode: "kisa", // "kisa" | "detayli"
  _showTranscript: false,
  _autoPlayOpt: false,
  _openSection: "bolum1",
  _rate: 1.0,
  _vol: 1.0,
  _muted: false,
  _prefetchedUrls: new Set(),

  init() {
    if (this._el) return;
    try {
      this._autoPlayOpt = localStorage.getItem("miras_audio_autoplay") === "1";
    } catch (_) {}
    const el = document.createElement("aside");
    el.id = "eserBilgiDrawer";
    el.className = "ebp-drawer";
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", "Tarihî Eser Bilgi Paneli ve Sesli Rehber");
    document.body.appendChild(el);
    this._el = el;

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._el?.classList.contains("open")) {
        this.close();
      }
    });
  },

  hasRichContent(monId) {
    return Boolean(window.ESERLER_ICERIK && window.ESERLER_ICERIK[monId]);
  },

  getRecord(monId) {
    return (window.ESERLER_ICERIK && window.ESERLER_ICERIK[monId]) || null;
  },

  _esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  },

  _fmt(sec) {
    if (!isFinite(sec) || sec < 0) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  },

  _linkGlossary(rawText) {
    let html = this._esc(rawText);
    const dict = window.ESER_SOZLUK || {};
    const keys = Object.keys(dict).sort((a, b) => b.length - a.length);
    const seen = new Set();
    for (const k of keys) {
      const re = new RegExp(`(?<![A-Za-zÇĞİÖŞÜçğıöşü])(${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?![A-Za-zÇĞİÖŞÜçğıöşü])`, "i");
      if (re.test(html) && !seen.has(k)) {
        seen.add(k);
        html = html.replace(re, `<span class="ebp-term" data-term="${this._esc(k)}" title="Sözlük anlamını gör">$1</span>`);
      }
    }
    return html;
  },

  _getPreferredAudioMode(routeMinutes) {
    const mins = Number(routeMinutes || window.MirasJourney?.state?.durationMinutes || 20);
    if (mins <= 30) return "kisa";
    if (mins >= 60) return "detayli";
    return "kisa";
  },

  _getPhoto(monId) {
    if (monId === "divrigi-ulu-camii") return "models/sivas/01-divrigi-ulu-camii/preview.webp?v=3";
    if (monId === "cifte-minareli-medrese") return "assets/images/cifte_minareli_3d.jpg";
    if (monId === "sivas-ulu-camii") return "assets/images/sivas-ulu-camii.jpg";
    if (monId === "alacahan-kervansarayi") return "models/sivas/18-alacahan-kervansarayi/preview.webp";
    if (monId === "sivas-arkeoloji-muzesi") return "assets/images/sivas-arkeoloji-muzesi.jpg";
    const m = (window.SIVAS_MONUMENTS || []).find((x) => x.id === monId);
    if (m?.thumbnail && !String(m.thumbnail).startsWith("data:image/svg")) return m.thumbnail;
    return "";
  },

  prefetchNext(monId) {
    const rec = this.getRecord(monId);
    if (!rec) return;
    const url = rec.kisaSesDosyasi;
    if (!url || this._prefetchedUrls.has(url)) return;
    this._prefetchedUrls.add(url);
    try {
      const a = new Audio();
      a.preload = "metadata";
      a.src = url;
    } catch (_) {}
  },

  stopAudio() {
    if (this._audio) {
      try {
        this._audio.pause();
        this._audio.currentTime = 0;
      } catch (_) {}
      this._audio.onended = null;
      this._audio.ontimeupdate = null;
      this._audio.onerror = null;
      this._audio = null;
    }
    window.MirasPlaqueSystem?.stopAudio?.();
  },

  open(monId, opts = {}) {
    this.init();
    const rec = this.getRecord(monId);
    if (!rec) return false;

    // Yeni esere geçildiğinde önceki eserin sesini kesinlikle durdur!
    if (this._activeId !== monId) {
      this.stopAudio();
      this._audioMode = opts.audioMode || this._getPreferredAudioMode();
      this._openSection = opts.section || "bolum1";
    } else if (opts.section) {
      this._openSection = opts.section;
    }
    this._activeId = monId;

    // Pasaport & keşif puanı entegrasyonu (+10 bir kez)
    let firstRead = false;
    const eng = window.MirasWorldEngine;
    if (eng?.progress) {
      const prog = eng.progress;
      if (!Array.isArray(prog.plaqueReadIds)) prog.plaqueReadIds = [];
      if (!Array.isArray(prog.visitedStops)) prog.visitedStops = [];
      if (typeof prog.discoveryPoints !== "number") prog.discoveryPoints = 0;
      if (!prog.visitedStops.includes(monId)) prog.visitedStops.push(monId);
      if (!prog.plaqueReadIds.includes(monId)) {
        prog.plaqueReadIds.push(monId);
        prog.discoveryPoints += 10;
        firstRead = true;
        eng.showGuideToast?.(`${rec.eserAdi} incelendi! +10 keşif puanı kazandın.`);
      }
      eng.saveProgress?.();
      eng.updateHUD?.();
    }

    this._firstRead = firstRead;
    this.render();
    this._el.classList.add("open");

    if (this._autoPlayOpt && opts.allowAutoPlay) {
      this.playAudio();
    }
    return true;
  },

  close() {
    this.stopAudio();
    this._el?.classList.remove("open");
    this._activeId = null;
  },

  render() {
    const rec = this.getRecord(this._activeId);
    if (!rec || !this._el) return;
    const photo = this._getPhoto(rec.id);
    const og = rec.ogrenciIcerigi || {};
    const hk = rec.hizliKesif || {};
    const kim = rec.kimlikKarti || {};
    const mim = rec.mimariOzellikler || {};
    const mal = rec.yapimMalzemeleri || {};
    const san = rec.sanatsalOzellikler || {};
    const kit = rec.kitabeler || {};
    const kor = rec.korumaStatusu || {};
    const res = rec.restorasyonlar || {};

    const isShort = this._audioMode === "kisa";
    const audioUrl = isShort ? rec.kisaSesDosyasi : rec.detayliSesDosyasi;
    const audioText = isShort ? rec.kisaSesMetni : rec.detayliSesMetni;
    const audioDur = isShort ? rec.kisaSesSuresi : rec.detayliSesSuresi;
    const hasMp3 = Boolean(audioUrl && (rec.sesUretimDurumu === "tamamlandi" || rec.sesUretimDurumu === "kismi"));

    const acc = (key, icon, title, innerHtml) => {
      const open = this._openSection === key;
      return `
        <div class="ebp-acc${open ? " open" : ""}" data-acc="${key}">
          <button type="button" class="ebp-acc-btn" data-acc-btn="${key}" aria-expanded="${open}">
            <span>${icon} ${title}</span>
            <span>${open ? "▲" : "▼"}</span>
          </button>
          <div class="ebp-acc-body">${innerHtml}</div>
        </div>
      `;
    };

    const b1Html = `
      <div class="ebp-kv">
        <strong>Eser Adı</strong><span>${this._esc(kim.tamAd || rec.eserAdi)}</span>
        <strong>Alternatif Adlar</strong><span>${this._esc((rec.alternatifAdlar || []).join(", ") || "—")}</span>
        <strong>Konum</strong><span>${this._esc(rec.il)} / ${this._esc(rec.ilce)}</span>
        <strong>Eser Türü</strong><span>${this._esc(rec.eserTuru)}</span>
        <strong>Dönem</strong><span>${this._esc(rec.donem)}</span>
        ${kim.beylik ? `<strong>Beylik / Devlet</strong><span>${this._esc(kim.beylik)}</span>` : ""}
        ${kim.yaptiranlar ? `<strong>Yaptıranlar</strong><span>${this._esc(kim.yaptiranlar)}</span>` : ""}
        ${kim.mimar ? `<strong>Mimarı</strong><span>${this._esc(kim.mimar)}</span>` : ""}
      </div>
      <p>${this._linkGlossary(og.bolum1_taniyalim?.metin || rec.kisaTanitim)}</p>
      ${rec.yapilisAmaci?.gecmisKullanimlar?.length ? `<ul>${rec.yapilisAmaci.gecmisKullanimlar.map((x) => `<li>${this._linkGlossary(x)}</li>`).join("")}</ul>` : ""}
      <div id="ebpGlossaryPop"></div>
    `;

    const b2Html = `
      <p>${this._linkGlossary(og.bolum2_mimari?.metin || "")}</p>
      <div class="ebp-kv">
        ${mim.plan ? `<strong>Plan</strong><span>${this._esc(mim.plan)}</span>` : ""}
        ${mim.katSayisi ? `<strong>Kat</strong><span>${this._esc(mim.katSayisi)}</span>` : ""}
        ${mim.olculer ? `<strong>Ölçüler</strong><span>${this._esc(mim.olculer)}</span>` : ""}
        ${mim.tackapiSayisi ? `<strong>Taç Kapı</strong><span>${mim.tackapiSayisi} adet (${this._esc((mim.tackapilar || []).join(", "))})</span>` : ""}
        ${mal.malzemeler?.length ? `<strong>Malzeme</strong><span>${this._linkGlossary(mal.malzemeler.join(", "))}</span>` : ""}
        ${mal.teknikler?.length ? `<strong>Teknik</strong><span>${this._linkGlossary(mal.teknikler.join(", "))}</span>` : ""}
      </div>
      ${san.yorumNotu ? `<div class="ebp-note-box"><strong>Araştırmacı yorumu:</strong> ${this._esc(san.yorumNotu)}</div>` : ""}
      ${kit.ozgunMetin ? `
        <div class="ebp-note-box" style="background:#f8fafc;border-color:#94a3b8;color:#0f172a;margin-top:8px;">
          <strong>📜 Kitabe İnceleme Alanı</strong><br>
          ${kit.bulunduguBolum ? `<b>Bölüm:</b> ${this._esc(kit.bulunduguBolum)}${(kit.yaziDili || kit.yaziTuru) ? " • " : "<br>"}` : ""}
          ${kit.yaziDili ? `<b>Dil:</b> ${this._esc(kit.yaziDili)}${kit.yaziTuru ? " • " : "<br>"}` : ""}
          ${kit.yaziTuru ? `<b>Yazı Türü:</b> ${this._linkGlossary(kit.yaziTuru)}<br>` : ""}
          ${kit.kitabeSayisi && !kit.toplamMetinSayisi ? `<b>Kitabe Sayısı:</b> ${kit.kitabeSayisi}<br>` : ""}
          ${kit.toplamMetinSayisi ? `<b>Metin Sayısı:</b> ${kit.toplamMetinSayisi} (${kit.kitabeSayisi} kitabe, ${kit.ayetSayisi} ayet, ${kit.hadisSayisi} hadis)<br>` : ""}
          ${kit.yazan ? `<b>Hattat:</b> ${this._esc(kit.yazan)}` : ""}${kit.yazan && kit.minberUstasi ? " • " : ""}${kit.minberUstasi ? `<b>Minber Ustası:</b> ${this._esc(kit.minberUstasi)}` : ""}${kit.yazan || kit.minberUstasi ? "<br>" : ""}
          <span style="color:#475569;font-size:11px;">${this._esc(kit.not || "Orijinal metin ve çeviri belgede yer almıyorsa eklenmemiştir.")}</span>
        </div>
      ` : ""}
    `;

    const b3Html = `
      <p>${this._linkGlossary(og.bolum3_gecmis?.metin || "")}</p>
      ${rec.alternatifYapimTarihleri?.length ? `
        <div class="ebp-note-box">
          <strong>Tarih Görüş Farklılıkları:</strong>
          <ul style="margin:4px 0 0;padding-left:16px;">${rec.alternatifYapimTarihleri.map((x) => `<li>${this._esc(x)}</li>`).join("")}</ul>
        </div>
      ` : ""}
      ${res.yenidenAcilisTarihi ? `<p style="margin-top:7px;"><strong>Restorasyon &amp; Açılış:</strong> ${this._esc(res.yenidenAcilisTarihi)} tarihinde yeniden ziyarete açılmıştır.</p>` : ""}
      ${res.devamEdenCalisma ? `<div class="ebp-note-box" style="margin-top:7px;"><strong>Güncel Restorasyon Notu:</strong> ${this._esc(res.devamEdenCalisma)}</div>` : ""}
    `;

    const b4Html = `
      <ul>${(og.bolum4_biliyorMuydun?.maddeler || rec.dikkatCekiciBilgiler || []).map((x) => `<li>${this._linkGlossary(x)}</li>`).join("")}</ul>
      <strong style="display:block;margin-top:6px;font-size:12.2px;color:#0f172a;">🎯 Gözlem ve Keşif Etkinlikleri</strong>
      ${(rec.gozlemGorevleri || []).map((g, i) => `
        <div class="ebp-task-card">
          <strong>${i + 1}. ${this._esc(g.baslik)}</strong> <span style="color:#0369a1;font-size:10.5px;">(${this._esc(g.tur)})</span><br>
          ${this._esc(g.gorev)}
        </div>
      `).join("")}
    `;

    const b5Html = `
      <p>${this._linkGlossary(og.bolum5_koruyalim?.metin || "")}</p>
      ${(kor.unescoYili || kor.tescilTarihi || kor.koruyucuKurumlar?.length) ? `
        <div class="ebp-kv">
          ${kor.unescoYili ? `<strong>UNESCO Durumu</strong><span>${this._esc(kor.unescoDurumu || "UNESCO")} (${kor.unescoYili}${kor.unescoKayitNo ? `, Kayıt No: ${this._esc(kor.unescoKayitNo)}` : ""})</span>` : ""}
          ${kor.tescilTarihi ? `<strong>Tescil</strong><span>${this._esc(kor.tescilTarihi)}${kor.tescilKararNo ? ` • Karar No: ${this._esc(kor.tescilKararNo)}` : ""}</span>` : ""}
          ${kor.koruyucuKurumlar?.length ? `<strong>Koruma Kurumları</strong><span>${this._esc(kor.koruyucuKurumlar.join(", "))}</span>` : ""}
          ${kor.riskler?.length ? `<strong>Riskler</strong><span>${this._esc(kor.riskler.join(", "))}</span>` : ""}
        </div>
      ` : ""}
      ${(rec.kulturelMirasMesajlari || []).map((msg) => `<div class="ebp-protect-box">🌱 ${this._esc(msg)}</div>`).join("")}
    `;

    const sourcesHtml = (rec.kaynakca || []).map((s) => `
      <div class="ebp-src-item">
        <strong>Kaynak ${s.kaynakNo}:</strong> ${this._esc(s.kunye)}
        ${s.not ? `<div style="color:#64748b;font-size:10.5px;margin-top:2px;">• ${this._esc(s.not)}</div>` : ""}
        <div class="ebp-src-links">
          ${s.url ? `<a href="${this._esc(s.url)}" target="_blank" rel="noopener noreferrer">Kaynağı aç</a>` : ""}
          ${s.pdfUrl ? `<a href="${this._esc(s.pdfUrl)}" target="_blank" rel="noopener noreferrer">Tam metin PDF</a>` : ""}
        </div>
        ${s.destekledigiBilgiler?.length ? `<div style="color:#475569;font-size:10.5px;margin-top:3px;">Desteklediği bilgi sayısı: <b>${s.destekledigiBilgiler.length}</b></div>` : ""}
      </div>
    `).join("");

    const mappingsHtml = (rec.kaynakEslestirmeleri || []).map((mp) => {
      const refs = (mp.kaynakReferanslari || []).map((r) => `
        <div style="margin-top:3px;">
          <b>Kaynak ${r.kaynakNo}</b> · ${this._esc(r.bolumSayfa)}
          ${r.url ? ` <a href="${this._esc(r.url)}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;font-weight:700;">[Aç]</a>` : ""}
          ${r.aramaIfadesi ? ` <button type="button" class="ebp-copy-btn" data-copy="${this._esc(r.aramaIfadesi)}">Bul: "${this._esc(r.aramaIfadesi)}" kopyala</button>` : ""}
        </div>
      `).join("");
      return `<div class="ebp-map-row"><strong>${this._esc(mp.anaBaslik)}</strong> — ${this._esc(mp.bilgi)}${refs}</div>`;
    }).join("");

    const academicSectionsHtml = Object.values(rec.akademikIcerik?.bolumler || {})
      .filter((s) => s.num !== "13")
      .map((s) => `<p style="font-size:11.6px;"><strong>${this._esc(s.num)}. ${this._esc(s.title)}:</strong><br>${this._esc(s.text)}</p>`)
      .join("");

    const b6Html = `
      <div style="font-size:11.5px;color:#475569;margin-bottom:6px;">
        Bu bölüm öğretmen ve araştırmacı erişimi içindir. <b>${(rec.kaynakca || []).length} kaynak</b> • <b>${(rec.kaynakEslestirmeleri || []).length} eşleştirme</b> • <b>${(rec.tumBaglantilar || []).length} köprü bağlantısı</b>.
      </div>
      <button type="button" class="ebp-sub-toggle" data-sub="ebpSubAcad">📄 Akademik Tam Metin (12 Bölüm) ▼</button>
      <div id="ebpSubAcad" style="display:none;padding:4px 2px;">${academicSectionsHtml}</div>
      <button type="button" class="ebp-sub-toggle" data-sub="ebpSubSrc">📚 Kaynakça (${(rec.kaynakca || []).length} Kaynak) ▼</button>
      <div id="ebpSubSrc" style="display:none;padding:4px 2px;">${sourcesHtml}</div>
      <button type="button" class="ebp-sub-toggle" data-sub="ebpSubMap">🔗 Kriter–Kaynak Eşleştirmeleri (${(rec.kaynakEslestirmeleri || []).length} Satır) ▼</button>
      <div id="ebpSubMap" style="display:none;padding:4px 2px;">${mappingsHtml}</div>
      ${(rec.kaynakKontrolNotlari || []).length ? `<div class="ebp-note-box"><strong>Kaynak Kontrol Notu:</strong><br>${rec.kaynakKontrolNotlari.map((n) => this._esc(n.text)).join("<br>")}</div>` : ""}
    `;

    this._el.innerHTML = `
      <div class="ebp-head">
        <div>
          <div class="ebp-kicker">TÜBİTAK 2204-B • Eser Bilgi &amp; Sesli Rehber</div>
          <h3 class="ebp-title">${this._esc(rec.eserAdi)}</h3>
          <div class="ebp-chips">
            <span class="ebp-chip">📍 ${this._esc(rec.ilce)}</span>
            <span class="ebp-chip">🏛 ${this._esc(rec.eserTuru)}</span>
            <span class="ebp-chip">🕰 ${this._esc(rec.donem)}</span>
          </div>
        </div>
        <button type="button" class="ebp-close" id="ebpBtnClose" aria-label="Paneli kapat">&times;</button>
      </div>

      <div class="ebp-scroll">
        <div class="ebp-hero-row">
          ${photo ? `<img class="ebp-thumb" src="${this._esc(photo)}" alt="${this._esc(rec.eserAdi)}" onerror="this.style.display='none'">` : ""}
          <div>
            <p class="ebp-short-intro">${this._esc(hk.tanitim || rec.kisaTanitim)}</p>
            <span class="ebp-score-pill">${this._firstRead ? "⭐ +10 keşif puanı kazanıldı" : "✓ Pasaport kaydı aktif"}</span>
          </div>
        </div>

        <!-- Gerçek HTML5 Sesli Rehber Oynatıcı -->
        <div class="ebp-audio-card">
          <div class="ebp-audio-top">
            <span class="ebp-audio-title">🎧 Sesli Rehberi Dinle</span>
            <div class="ebp-mode-switch" role="tablist">
              <button type="button" class="ebp-mode-btn${isShort ? " active" : ""}" data-amode="kisa">Kısa Anlatım${rec.kisaSesSuresi ? ` (${Math.round(rec.kisaSesSuresi)} sn)` : ""}</button>
              <button type="button" class="ebp-mode-btn${!isShort ? " active" : ""}" data-amode="detayli">Ayrıntılı Anlatım${rec.detayliSesSuresi ? ` (${Math.round(rec.detayliSesSuresi)} sn)` : ""}</button>
            </div>
          </div>

          <div class="ebp-audio-controls">
            <button type="button" class="ebp-abtn play" id="ebpAudioPlay" ${hasMp3 ? "" : "disabled"}>▶ Oynat</button>
            <button type="button" class="ebp-abtn" id="ebpAudioPause" ${hasMp3 ? "" : "disabled"} title="Duraklat">⏸</button>
            <button type="button" class="ebp-abtn" id="ebpAudioBack" ${hasMp3 ? "" : "disabled"} title="10 saniye geri">-10s</button>
            <button type="button" class="ebp-abtn" id="ebpAudioFwd" ${hasMp3 ? "" : "disabled"} title="10 saniye ileri">+10s</button>
            <button type="button" class="ebp-abtn" id="ebpAudioReplay" ${hasMp3 ? "" : "disabled"} title="Baştan dinle">↺</button>
            <select id="ebpSpeedSel" class="ebp-speed-sel" aria-label="Oynatma hızı">
              <option value="0.75"${this._rate === 0.75 ? " selected" : ""}>0.75x</option>
              <option value="1"${this._rate === 1 ? " selected" : ""}>1.00x</option>
              <option value="1.25"${this._rate === 1.25 ? " selected" : ""}>1.25x</option>
            </select>
          </div>

          <div class="ebp-seek-row">
            <input type="range" id="ebpSeek" min="0" max="100" step="0.5" value="0" aria-label="Ses ilerleme çubuğu">
            <span class="ebp-time" id="ebpTime">00:00 / ${this._fmt(audioDur || 0)}</span>
          </div>

          <div class="ebp-audio-opts">
            <span class="ebp-vol-wrap">
              <button type="button" class="ebp-abtn" id="ebpMuteBtn" style="min-height:24px;padding:0 6px;font-size:11px;">${this._muted ? "🔇" : "🔊"}</button>
              <input type="range" id="ebpVol" min="0" max="1" step="0.05" value="${this._vol}" aria-label="Ses seviyesi">
            </span>
            <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;">
              <input type="checkbox" id="ebpAutoOpt"${this._autoPlayOpt ? " checked" : ""}> Otomatik başlat
            </label>
            <button type="button" class="ebp-link-btn" id="ebpToggleTranscript">${this._showTranscript ? "Metni Gizle" : "Anlatım Metnini Göster"}</button>
          </div>

          <div class="ebp-audio-status" id="ebpAudioStatus">${hasMp3 ? "Gerçek Türkçe müze rehberi hazır (3B modeli döndürürken kesintisiz dinleyebilirsin)." : "Bu bölüm için MP3 ses dosyası henüz hazırlanmadı."}</div>
          ${this._showTranscript ? `<div class="ebp-transcript">${this._esc(audioText || "")}</div>` : ""}
        </div>

        <!-- 6 Ana Bölüm -->
        <div class="ebp-acc-list">
          ${acc("bolum1", "📖", "1. Eseri Tanıyalım", b1Html)}
          ${acc("bolum2", "🏛", "2. Mimarisini Keşfedelim", b2Html)}
          ${acc("bolum3", "⏳", "3. Geçmişe Yolculuk", b3Html)}
          ${acc("bolum4", "💡", "4. Bunları Biliyor musun?", b4Html)}
          ${acc("bolum5", "🌱", "5. Mirasımızı Koruyalım", b5Html)}
          ${acc("bolum6", "📚", "6. Daha Fazla Bilgi ve Kaynaklar", b6Html)}
        </div>
      </div>

      <div class="ebp-finish-bar">
        <span class="ebp-finish-hint">🎯 3 soruluk mini keşif ile pekiştir!</span>
        <button type="button" class="ebp-finish-btn" id="ebpBtnFinishReview">✓ İncelemeyi Bitir</button>
      </div>
    `;

    this._bindEvents(rec, audioUrl, hasMp3);
  },

  playAudio() {
    const rec = this.getRecord(this._activeId);
    if (!rec) return;
    const url = this._audioMode === "kisa" ? rec.kisaSesDosyasi : rec.detayliSesDosyasi;
    const statusEl = document.getElementById("ebpAudioStatus");
    if (!url) return;
    // Başka çalan ses varsa durdur
    window.MirasPlaqueSystem?.stopAudio?.();
    if (!this._audio || this._audio.getAttribute("data-src") !== url) {
      this.stopAudio();
      const a = new Audio(url);
      a.setAttribute("data-src", url);
      a.playbackRate = this._rate;
      a.volume = this._vol;
      a.muted = this._muted;
      a.ontimeupdate = () => {
        const seek = document.getElementById("ebpSeek");
        const time = document.getElementById("ebpTime");
        if (a.duration && seek) seek.value = String((a.currentTime / a.duration) * 100);
        if (time) time.textContent = `${this._fmt(a.currentTime)} / ${this._fmt(a.duration || 0)}`;
      };
      a.onended = () => {
        if (statusEl) statusEl.textContent = "Sesli rehber tamamlandı.";
        const prog = window.MirasWorldEngine?.progress;
        if (prog) {
          if (!Array.isArray(prog.plaqueAudioDoneIds)) prog.plaqueAudioDoneIds = [];
          if (!prog.plaqueAudioDoneIds.includes(rec.id)) {
            prog.plaqueAudioDoneIds.push(rec.id);
            window.MirasWorldEngine.saveProgress?.();
          }
        }
      };
      a.onerror = () => {
        if (statusEl) {
          statusEl.innerHTML = `Ses dosyası yüklenemedi. <button type="button" class="ebp-link-btn" id="ebpRetryAudio">Tekrar dene</button>`;
          document.getElementById("ebpRetryAudio")?.addEventListener("click", () => {
            this.stopAudio();
            this.playAudio();
          });
        }
      };
      this._audio = a;
    }
    this._audio.play()
      .then(() => { if (statusEl) statusEl.textContent = `${this._audioMode === "kisa" ? "Kısa" : "Ayrıntılı"} anlatım çalıyor...`; })
      .catch(() => { if (statusEl) statusEl.textContent = "Oynatmak için tekrar 'Oynat' butonuna dokunun."; });
  },

  _bindEvents(rec, audioUrl, hasMp3) {
    document.getElementById("ebpBtnClose")?.addEventListener("click", () => this.close());
    document.getElementById("ebpBtnFinishReview")?.addEventListener("click", () => {
      this.stopAudio();
      window.EserTestSistemi?.open?.(rec.id);
    });
    this._el.querySelectorAll("[data-amode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = btn.getAttribute("data-amode");
        if (m !== this._audioMode) {
          this.stopAudio();
          this._audioMode = m;
          this.render();
        }
      });
    });

    if (hasMp3) {
      document.getElementById("ebpAudioPlay")?.addEventListener("click", () => this.playAudio());
      document.getElementById("ebpAudioPause")?.addEventListener("click", () => {
        if (this._audio) {
          this._audio.pause();
          const st = document.getElementById("ebpAudioStatus");
          if (st) st.textContent = "Duraklatıldı.";
        }
      });
      document.getElementById("ebpAudioBack")?.addEventListener("click", () => {
        if (this._audio) this._audio.currentTime = Math.max(0, this._audio.currentTime - 10);
      });
      document.getElementById("ebpAudioFwd")?.addEventListener("click", () => {
        if (this._audio && this._audio.duration) this._audio.currentTime = Math.min(this._audio.duration, this._audio.currentTime + 10);
      });
      document.getElementById("ebpAudioReplay")?.addEventListener("click", () => {
        if (this._audio) { try { this._audio.currentTime = 0; } catch (_) {} }
        this.playAudio();
      });
      document.getElementById("ebpSeek")?.addEventListener("input", (e) => {
        if (this._audio && this._audio.duration) {
          this._audio.currentTime = (Number(e.target.value) / 100) * this._audio.duration;
        }
      });
    }

    document.getElementById("ebpSpeedSel")?.addEventListener("change", (e) => {
      this._rate = Number(e.target.value) || 1;
      if (this._audio) this._audio.playbackRate = this._rate;
    });
    document.getElementById("ebpVol")?.addEventListener("input", (e) => {
      this._vol = Number(e.target.value);
      if (this._audio) this._audio.volume = this._vol;
    });
    document.getElementById("ebpMuteBtn")?.addEventListener("click", (e) => {
      this._muted = !this._muted;
      if (this._audio) this._audio.muted = this._muted;
      e.target.textContent = this._muted ? "🔇" : "🔊";
    });
    document.getElementById("ebpAutoOpt")?.addEventListener("change", (e) => {
      this._autoPlayOpt = Boolean(e.target.checked);
      try { localStorage.setItem("miras_audio_autoplay", this._autoPlayOpt ? "1" : "0"); } catch (_) {}
    });
    document.getElementById("ebpToggleTranscript")?.addEventListener("click", () => {
      this._showTranscript = !this._showTranscript;
      this.render();
    });

    // Akordeon
    this._el.querySelectorAll("[data-acc-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-acc-btn");
        this._openSection = this._openSection === key ? "" : key;
        this._el.querySelectorAll(".ebp-acc").forEach((el) => {
          const isO = el.getAttribute("data-acc") === this._openSection;
          el.classList.toggle("open", isO);
          const b = el.querySelector("[data-acc-btn]");
          if (b) {
            b.setAttribute("aria-expanded", String(isO));
            b.querySelector("span:last-child").textContent = isO ? "▲" : "▼";
          }
        });
      });
    });

    // Alt bölüm aç/kapa (Akademik / Kaynakça / Eşleştirme)
    this._el.querySelectorAll("[data-sub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.getAttribute("data-sub"));
        if (!target) return;
        const open = target.style.display === "none";
        target.style.display = open ? "block" : "none";
        btn.textContent = btn.textContent.replace(/[▼▲]$/, open ? "▲" : "▼");
      });
    });

    // Arama ifadesini kopyala
    this._el.querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-copy") || "";
        navigator.clipboard?.writeText(val).then(() => {
          const old = btn.textContent;
          btn.textContent = "✓ Kopyalandı!";
          setTimeout(() => { btn.textContent = old; }, 1200);
        }).catch(() => {});
      });
    });

    // Etkileşimli 5. Sınıf Sözlük popover
    this._el.querySelectorAll(".ebp-term").forEach((el) => {
      el.addEventListener("click", () => {
        const k = el.getAttribute("data-term");
        const def = (window.ESER_SOZLUK || {})[k];
        const pop = document.getElementById("ebpGlossaryPop") || el.parentElement;
        if (!def || !pop) return;
        const existing = this._el.querySelector(".ebp-gloss-pop");
        if (existing) existing.remove();
        const box = document.createElement("div");
        box.className = "ebp-gloss-pop";
        box.innerHTML = `<span><strong>${this._esc(k.toLocaleUpperCase("tr"))}:</strong> ${this._esc(def)}</span><button type="button" style="background:none;border:none;color:#fde68a;font-weight:900;cursor:pointer;" aria-label="Sözlüğü kapat">×</button>`;
        box.querySelector("button").addEventListener("click", () => box.remove());
        el.closest(".ebp-acc-body")?.appendChild(box);
      });
    });
  }
};
