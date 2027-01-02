// ============================================================================
// MİRASIN İZİNDE — Eser İncelemesi Sonrası Etkileşimli Test Sistemi
// Her eser için 3 soru: 1/3 Tanıyorum • 2/3 Değer Veriyorum • 3/3 Koruyorum
// Cezasız • İki aşamalı ipucu • Aynı Türkçe anlatıcı sesiyle MP3 seslendirme
// ============================================================================

window.EserTestSistemi = {
  _el: null,
  _monId: null,
  _entry: null,
  _qIdx: 0,
  _attempts: 0,
  _wrongSet: new Set(),
  _solved: false,
  _revealed: false,
  _finished: false,
  _audio: null,
  _audioTag: "",
  _completedCats: new Set(),
  _celebrated: false,

  init() {
    if (this._el) return;
    const back = document.createElement("div");
    back.id = "eserTestModal";
    back.className = "ets-backdrop";
    back.setAttribute("role", "dialog");
    back.setAttribute("aria-modal", "true");
    back.setAttribute("aria-labelledby", "etsTitle");
    back.addEventListener("click", (e) => {
      if (e.target === back) this.close();
    });
    document.body.appendChild(back);
    this._el = back;

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._el?.classList.contains("open")) {
        this.close();
      }
    });
  },

  _esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  },

  _getPhoto(monId) {
    if (monId === "divrigi-ulu-camii") return "models/sivas/01-divrigi-ulu-camii/preview.webp?v=3";
    if (monId === "cifte-minareli-medrese") return "assets/images/cifte_minareli_3d.jpg";
    if (monId === "sivas-ulu-camii") return "assets/images/sivas-ulu-camii.jpg";
    if (monId === "alacahan-kervansarayi") return "models/sivas/18-alacahan-kervansarayi/preview.webp";
    if (monId === "sivas-arkeoloji-muzesi") return "assets/images/sivas-arkeoloji-muzesi.jpg";
    const m = (window.SIVAS_ALL_MONUMENTS || window.SIVAS_MONUMENTS || []).find((x) => x.id === monId);
    if (m?.thumbnail && !String(m.thumbnail).startsWith("data:image/svg")) return m.thumbnail;
    return "";
  },

  _getNextMonumentId(currentId) {
    const zoneStops = window.MirasWorldEngine?.getZoneStops?.(window.MirasWorldEngine?.progress?.zone);
    if (Array.isArray(zoneStops) && zoneStops.length > 1) {
      const idx = zoneStops.findIndex((s) => s.id === currentId);
      if (idx >= 0) {
        return zoneStops[(idx + 1) % zoneStops.length].id;
      }
    }
    const all = (window.SIVAS_ALL_MONUMENTS || []).filter((m) => m.isActive !== false);
    if (all.length > 1) {
      const idx = all.findIndex((m) => m.id === currentId);
      if (idx >= 0) return all[(idx + 1) % all.length].id;
    }
    return null;
  },

  _getEntry(monId) {
    const bank = window.ESER_TEST_SORULARI || {};
    return bank[monId] || null;
  },

  stopAudio() {
    if (this._audio) {
      try {
        this._audio.pause();
        this._audio.currentTime = 0;
      } catch (_) {}
      this._audio.onended = null;
      this._audio.onerror = null;
      this._audio = null;
    }
    this._audioTag = "";
    this._el?.querySelectorAll(".playing").forEach((b) => b.classList.remove("playing"));
  },

  _playClip(url, tag, btnEl) {
    if (!url) return;
    // Önceki tüm sesleri durdur (bilgi paneli, kitabe veya eski test klibi)
    window.EserBilgiPaneli?.stopAudio?.();
    window.MirasPlaqueSystem?.stopAudio?.();
    const sameTag = this._audio && this._audioTag === tag;
    if (sameTag && !this._audio.paused) {
      this.stopAudio();
      return;
    }
    this.stopAudio();

    const a = new Audio(url);
    this._audio = a;
    this._audioTag = tag;
    if (btnEl) btnEl.classList.add("playing");

    const clear = () => {
      if (btnEl) btnEl.classList.remove("playing");
      if (this._audio === a) {
        this._audio = null;
        this._audioTag = "";
      }
    };
    a.onended = clear;
    a.onerror = () => {
      clear();
      const st = document.getElementById("etsAudioMsg");
      if (st) st.textContent = "Ses kaydı şu anda yüklenemedi.";
    };
    a.play().catch(() => {
      clear();
      const st = document.getElementById("etsAudioMsg");
      if (st) st.textContent = "Oynatmak için hoparlör simgesine tekrar dokunabilirsin.";
    });
  },

  open(monId) {
    this.init();
    const entry = this._getEntry(monId);
    if (!entry || !Array.isArray(entry.sorular) || !entry.sorular.length) {
      return false;
    }
    // Bilgi panelini/kitabeyi kapatıp sesi temizle
    window.EserBilgiPaneli?.stopAudio?.();
    window.MirasPlaqueSystem?.stopAudio?.();
    this.stopAudio();

    this._monId = monId;
    this._entry = entry;
    this._qIdx = 0;
    this._completedCats = new Set();
    this._finished = false;
    this._resetQuestionState();

    this.render();
    this._el.classList.add("open");
    return true;
  },

  _resetQuestionState() {
    this._attempts = 0;
    this._wrongSet = new Set();
    this._solved = false;
    this._revealed = false;
    this._celebrated = false;
  },

  close() {
    this.stopAudio();
    this._el?.classList.remove("open");
  },

  _markPassportCompleted(monId) {
    const eng = window.MirasWorldEngine;
    if (eng?.progress) {
      const prog = eng.progress;
      if (!Array.isArray(prog.visitedStops)) prog.visitedStops = [];
      if (!Array.isArray(prog.plaqueReadIds)) prog.plaqueReadIds = [];
      if (!Array.isArray(prog.quizCompletedIds)) prog.quizCompletedIds = [];
      if (!Array.isArray(prog.explorerBadges)) prog.explorerBadges = [];
      if (typeof prog.discoveryPoints !== "number") prog.discoveryPoints = 0;

      if (!prog.visitedStops.includes(monId)) prog.visitedStops.push(monId);
      if (!prog.plaqueReadIds.includes(monId)) prog.plaqueReadIds.push(monId);
      if (!prog.quizCompletedIds.includes(monId)) {
        prog.quizCompletedIds.push(monId);
        prog.discoveryPoints += 15;
      }
      if (!prog.explorerBadges.includes(monId)) {
        prog.explorerBadges.push(monId);
      }
      eng.saveProgress?.();
      eng.updateHUD?.();
    } else {
      // 3B dünya başlatılmadan açılırsa yine kalıcı kaydet
      try {
        const key = "miras_quiz_completed_v1";
        const arr = JSON.parse(localStorage.getItem(key) || "[]");
        if (!arr.includes(monId)) {
          arr.push(monId);
          localStorage.setItem(key, JSON.stringify(arr));
        }
      } catch (_) {}
    }
  },

  _handleSelect(optIdx) {
    if (this._solved || this._revealed) return;
    const q = this._entry.sorular[this._qIdx];
    if (!q) return;

    if (optIdx === q.dogruIndeks) {
      this._solved = true;
      this._completedCats.add(q.kategori);
      this._celebrated = false;
      this.stopAudio();
      this.render();
      this._triggerConfetti();
      return;
    }

    // Cezasız yanlış cevap akışı: puan/süre düşmez!
    if (!this._wrongSet.has(optIdx)) {
      this._wrongSet.add(optIdx);
      this._attempts += 1;
    }
    if (this._attempts >= 3) {
      this._revealed = true;
      this._completedCats.add(q.kategori);
    }
    this.stopAudio();
    this.render();
  },

  _triggerConfetti() {
    const card = this._el?.querySelector(".ets-card");
    if (!card || this._celebrated) return;
    this._celebrated = true;
    const old = card.querySelector(".ets-confetti");
    if (old) old.remove();
    const wrap = document.createElement("div");
    wrap.className = "ets-confetti";
    const colors = ["#16a34a", "#f59e0b", "#0284c7", "#dc2626", "#a855f7"];
    for (let i = 0; i < 18; i++) {
      const sp = document.createElement("span");
      sp.style.left = `${8 + Math.random() * 84}%`;
      sp.style.background = colors[i % colors.length];
      sp.style.animationDelay = `${Math.random() * 0.25}s`;
      wrap.appendChild(sp);
    }
    card.appendChild(wrap);
    setTimeout(() => wrap.remove(), 1450);
  },

  _revisitInfo(sectionKey) {
    const monId = this._monId;
    this.stopAudio();
    this._el.classList.remove("open");
    if (window.EserBilgiPaneli?.hasRichContent?.(monId)) {
      window.EserBilgiPaneli.open(monId, { section: sectionKey || "bolum1" });
    } else {
      const mon = (window.SIVAS_ALL_MONUMENTS || []).find((m) => m.id === monId);
      if (mon) window.MirasPlaqueSystem?.openModal?.(mon);
    }
  },

  _goNextMonument() {
    const nextId = this._getNextMonumentId(this._monId);
    this.stopAudio();
    this._el.classList.remove("open");
    window.EserBilgiPaneli?.close?.();
    window.MirasPlaqueSystem?.closeModal?.();
    if (!nextId) return;

    // Aynı bölgede 3B durak varsa orayı aç, yoksa bilgi panelini aç
    if (window.EserBilgiPaneli?.hasRichContent?.(nextId)) {
      window.EserBilgiPaneli.open(nextId, { section: "bolum1" });
    } else {
      const mon = (window.SIVAS_ALL_MONUMENTS || []).find((m) => m.id === nextId);
      if (mon) window.MirasPlaqueSystem?.openModal?.(mon);
    }
  },

  render() {
    const entry = this._entry;
    if (!entry || !this._el) return;
    const photo = this._getPhoto(entry.id);
    const monStrip = `
      <div class="ets-mon-strip">
        ${photo ? `<img class="ets-mon-thumb" src="${this._esc(photo)}" alt="${this._esc(entry.eserAdi)}" onerror="this.style.display='none'">` : ""}
        <div class="ets-mon-meta">
          <div class="ets-mon-name">${this._esc(entry.eserAdi)}</div>
          <div class="ets-mon-sub">📍 ${this._esc(entry.ilce)} • 🏛 ${this._esc(entry.eserTuru)}</div>
        </div>
      </div>
    `;

    if (this._finished) {
      this._markPassportCompleted(entry.id);
      const nextId = this._getNextMonumentId(entry.id);
      const nextMon = nextId ? (window.SIVAS_ALL_MONUMENTS || []).find((m) => m.id === nextId) : null;

      this._el.innerHTML = `
        <div class="ets-card" role="document">
          <div class="ets-head">
            <div class="ets-head-main">
              <div class="ets-kicker">TÜBİTAK 2204-B • Keşif Tamamlandı</div>
              <h3 class="ets-title" id="etsTitle">BU ESERİ KEŞFETTİN!</h3>
            </div>
            <button type="button" class="ets-close" id="etsBtnClose" aria-label="Kapat">&times;</button>
          </div>
          <div class="ets-body">
            ${monStrip}
            <div class="ets-finish">
              <div class="ets-badge-medal">
                <span class="ets-badge-icon" aria-hidden="true">🏅</span>
                <span class="ets-badge-label">Kültürel Miras Kaşifi</span>
                <span class="ets-badge-sub">${this._esc(entry.eserAdi)} incelemen dijital pasaportuna kaydedildi!</span>
              </div>
              <div class="ets-finish-grid">
                <div class="ets-finish-tile"><span class="ets-chk">✅</span>TANIYORUM</div>
                <div class="ets-finish-tile"><span class="ets-chk">✅</span>DEĞER VERİYORUM</div>
                <div class="ets-finish-tile"><span class="ets-chk">✅</span>KORUYORUM</div>
              </div>
              <p style="font-size:12.5px;color:#475569;margin:4px 0 10px;">
                Bu etkinlik öğrenmeni desteklemek için hazırlanmıştır; yanlış denemelerden puan kırılmaz.
              </p>
              <div class="ets-finish-actions">
                <button type="button" class="ets-btn" id="etsActRevisit">📖 Eseri Tekrar İncele</button>
                <button type="button" class="ets-btn amber" id="etsActRetry">🔁 Soruları Tekrar Çöz</button>
                ${nextId ? `<button type="button" class="ets-btn success" id="etsActNext">➡ Sıradaki Esere Geç${nextMon ? ` (${this._esc(nextMon.name)})` : ""}</button>` : ""}
              </div>
            </div>
          </div>
        </div>
      `;
      document.getElementById("etsBtnClose")?.addEventListener("click", () => this.close());
      document.getElementById("etsActRevisit")?.addEventListener("click", () => this._revisitInfo("bolum1"));
      document.getElementById("etsActRetry")?.addEventListener("click", () => {
        this._qIdx = 0;
        this._completedCats = new Set();
        this._finished = false;
        this._resetQuestionState();
        this.render();
      });
      document.getElementById("etsActNext")?.addEventListener("click", () => this._goNextMonument());
      return;
    }

    const q = entry.sorular[this._qIdx];
    const hasAudio = q.audioDurumu === "tamamlandi" && q.sesDosyalari;
    const knDs = window.KESIF_NOKTALARI && window.KESIF_NOKTALARI[entry.id];
    const richMon = window.EserBilgiPaneli?.getRecord?.(entry.id);
    let replayInfoAudioUrl = "";
    if (knDs?.noktalar?.length) {
      const targetNum = q.kategori === "taniyorum" ? "01" : "11";
      const matchPt = knDs.noktalar.find((x) => x.num === targetNum) || knDs.noktalar[0];
      replayInfoAudioUrl = matchPt?.audioPath || "";
    } else if (richMon) {
      replayInfoAudioUrl = q.sesBolumu === "detayli" ? richMon.detayliSesDosyasi : richMon.kisaSesDosyasi;
    }
    const letters = ["A", "B", "C", "D"];

    const stepsHtml = entry.sorular.map((item, i) => {
      const done = this._completedCats.has(item.kategori);
      const active = i === this._qIdx;
      const cls = done ? "done" : (active ? "active" : "");
      return `<div class="ets-step ${cls}">${done ? "✓" : `${i + 1}/3`} ${this._esc(item.baslik)}</div>`;
    }).join("");

    const optsHtml = q.secenekler.map((opt, idx) => {
      const isWrong = this._wrongSet.has(idx);
      const isCorrectShown = (this._solved || this._revealed) && idx === q.dogruIndeks;
      const cls = isCorrectShown ? "correct" : (isWrong ? "wrong" : "");
      const disabled = this._solved || this._revealed || isWrong;
      return `
        <button type="button" class="ets-opt ${cls}" data-opt="${idx}" ${disabled ? "disabled" : ""}>
          <span class="ets-opt-key">${letters[idx]}</span>
          <span>${this._esc(opt)}</span>
        </button>
      `;
    }).join("");

    let fbHtml = "";
    if (this._solved) {
      fbHtml = `
        <div class="ets-feedback success">
          <strong>🎉 ${this._esc(q.basariMesaji)}</strong><br>
          ${this._esc(q.aciklama)}
          <button type="button" class="ets-spk-mini" id="etsSpkExp" ${hasAudio ? "" : "disabled"} title="${hasAudio ? "Açıklamayı sesli dinle" : "Belge yüklendiğinde seslendirilecektir"}">🔊 Dinle</button>
        </div>
      `;
    } else if (this._revealed) {
      fbHtml = `
        <div class="ets-feedback info">
          <strong>Doğru Cevap: ${letters[q.dogruIndeks]} — ${this._esc(q.secenekler[q.dogruIndeks])}</strong><br>
          ${this._esc(q.aciklama)}
          <button type="button" class="ets-spk-mini" id="etsSpkExp" ${hasAudio ? "" : "disabled"} title="${hasAudio ? "Açıklamayı sesli dinle" : "Belge yüklendiğinde seslendirilecektir"}">🔊 Dinle</button>
        </div>
      `;
    } else if (this._attempts === 1) {
      fbHtml = `
        <div class="ets-feedback warn">
          <strong>Biraz daha düşünelim. Bu ipucu sana yardımcı olabilir!</strong>
          <div class="ets-hint-box">
            <strong>💡 1. İpucu:</strong> ${this._esc(q.ipuclari[0])}
            <button type="button" class="ets-spk-mini" id="etsSpkH1" ${hasAudio ? "" : "disabled"} title="${hasAudio ? "1. ipucunu dinle" : "Belge yüklendiğinde seslendirilecektir"}">🔊</button>
          </div>
        </div>
      `;
    } else if (this._attempts >= 2) {
      fbHtml = `
        <div class="ets-feedback warn">
          <strong>Çok yaklaştın! Bir ipucu daha açtım, istersen bilgiyi tekrar dinleyip deneyebilirsin.</strong>
          <div class="ets-hint-box">
            <strong>💡 1. İpucu:</strong> ${this._esc(q.ipuclari[0])}
            <button type="button" class="ets-spk-mini" id="etsSpkH1" ${hasAudio ? "" : "disabled"}>🔊</button>
          </div>
          <div class="ets-hint-box">
            <strong>🔎 2. İpucu:</strong> ${this._esc(q.ipuclari[1])}
            <button type="button" class="ets-spk-mini" id="etsSpkH2" ${hasAudio ? "" : "disabled"}>🔊</button>
          </div>
          <div class="ets-help-actions">
            ${replayInfoAudioUrl ? `<button type="button" class="ets-btn amber" id="etsReplayInfoAudio">🎧 Bilgiyi Tekrar Dinle</button>` : ""}
            <button type="button" class="ets-btn" id="etsBackToInfo">📖 Bilgi Noktasına Dön</button>
          </div>
        </div>
      `;
    }

    const canAdvance = this._solved || this._revealed;
    const isLast = this._qIdx === entry.sorular.length - 1;

    this._el.innerHTML = `
      <div class="ets-card" role="document">
        <div class="ets-head">
          <div class="ets-head-main">
            <div class="ets-kicker">TÜBİTAK 2204-B • Öğrenmeyi Destekleyen Mini Keşif</div>
            <h3 class="ets-title" id="etsTitle">KEŞFETTİKLERİMİZİ HATIRLAYALIM</h3>
          </div>
          <button type="button" class="ets-close" id="etsBtnClose" aria-label="Kapat">&times;</button>
        </div>
        <div class="ets-body">
          ${monStrip}
          <div class="ets-progress">${stepsHtml}</div>
          <div class="ets-q-wrap">
            <div>
              <span class="ets-q-badge">${this._esc(q.kategoriEtiketi)}</span>
              <p class="ets-q-text">${this._esc(q.soru)}</p>
            </div>
            <button type="button" class="ets-spk-btn" id="etsSpkQ" ${hasAudio ? "" : "disabled"} title="${hasAudio ? "Soruyu ve A-D seçeneklerini sesli dinle" : "Bu eserin soru seslendirmesi belge yüklendiğinde eklenecektir"}">
              🔊 <span style="font-size:12px;">Dinle</span>
            </button>
          </div>
          <div id="etsAudioMsg" style="font-size:11px;color:#64748b;margin-top:-8px;">
            ${hasAudio ? "Hoparlör simgesi soruyu ve A–D seçeneklerini sırayla seslendirir." : "Bu eserin soru seslendirmesi Word belgesi yüklendiğinde eklenecektir."}
          </div>
          <div class="ets-options">${optsHtml}</div>
          ${fbHtml}
          <div class="ets-footer">
            ${canAdvance ? `<button type="button" class="ets-btn primary" id="etsBtnNext">${isLast ? "Sonucu Gör 🏅" : "Sonraki Soru ➡"}</button>` : ""}
          </div>
        </div>
      </div>
    `;

    // Olaylar
    document.getElementById("etsBtnClose")?.addEventListener("click", () => this.close());
    this._el.querySelectorAll("[data-opt]").forEach((btn) => {
      btn.addEventListener("click", () => this._handleSelect(Number(btn.getAttribute("data-opt"))));
    });
    if (hasAudio) {
      document.getElementById("etsSpkQ")?.addEventListener("click", (e) => {
        this._playClip(q.sesDosyalari.soru, `${q.id}_soru`, e.currentTarget);
      });
      document.getElementById("etsSpkH1")?.addEventListener("click", (e) => {
        this._playClip(q.sesDosyalari.ipucu1, `${q.id}_h1`, e.currentTarget);
      });
      document.getElementById("etsSpkH2")?.addEventListener("click", (e) => {
        this._playClip(q.sesDosyalari.ipucu2, `${q.id}_h2`, e.currentTarget);
      });
      document.getElementById("etsSpkExp")?.addEventListener("click", (e) => {
        this._playClip(q.sesDosyalari.aciklama, `${q.id}_exp`, e.currentTarget);
      });
    }
    if (replayInfoAudioUrl) {
      document.getElementById("etsReplayInfoAudio")?.addEventListener("click", (e) => {
        this._playClip(replayInfoAudioUrl, `info_${entry.id}`, e.currentTarget);
      });
    }
    document.getElementById("etsBackToInfo")?.addEventListener("click", () => this._revisitInfo(q.bilgiBolumu));
    document.getElementById("etsBtnNext")?.addEventListener("click", () => {
      this.stopAudio();
      if (isLast) {
        this._finished = true;
      } else {
        this._qIdx += 1;
        this._resetQuestionState();
      }
      this.render();
    });
  },
};
