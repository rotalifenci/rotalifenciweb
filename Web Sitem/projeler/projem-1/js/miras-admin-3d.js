// ============================================================================
// YÖNETİM PANELİ — "3B KEŞİF YÖNETİMİ" MODÜLÜ
// Eren/Aybüke GLB, Çevre GLB, Eser Konumlandırma, Rota Sıralama,
// Etkileşim Noktası, Konuşma/Ses, Görev/İpucu Yönetimi (IndexedDB + localStorage)
// ============================================================================

window.MirasAdmin3D = {
  init() {
    const sel = document.getElementById("adm3dStopSelect");
    if (!sel) return;

    this.populateStops();
    this.bindCharacterUploads();
    this.bindStopEditor();
  },

  populateStops() {
    const sel = document.getElementById("adm3dStopSelect");
    if (!sel || !window.MirasWorldData) return;
    const cfg = window.MirasWorldData.loadConfig();
    sel.innerHTML = (cfg.stops || [])
      .map((s) => `<option value="${s.id}">[${s.zone}] #${s.order} — ${s.name}</option>`)
      .join("");
    this.loadStopForm(sel.value);
  },

  loadStopForm(stopId) {
    const cfg = window.MirasWorldData.loadConfig();
    const stop = (cfg.stops || []).find((s) => s.id === stopId);
    if (!stop) return;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ""; };
    set("adm3dZone", stop.zone || "merkez");
    set("adm3dOrder", stop.order || 1);
    set("adm3dX", stop.x || 0);
    set("adm3dY", stop.y || 0);
    set("adm3dZ", stop.z || 0);
    set("adm3dRot", Math.round(((stop.rotY || 0) * 180) / Math.PI));
    set("adm3dScale", stop.scale || 1);
    set("adm3dGlbUrl", stop.glbUrl || "");
    set("adm3dGuideLine", stop.guideLines?.approach || "");
  },

  bindCharacterUploads() {
    const bindFile = (inputId, dbKey, statusId, label) => {
      document.getElementById(inputId)?.addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        await window.MirasAssetDB.saveBlob(dbKey, f);
        const st = document.getElementById(statusId);
        if (st) st.textContent = `✓ ${label} kaydedildi: ${f.name}`;
      });
    };
    bindFile("adm3dErenFile", "char_glb_eren", "adm3dStatus", "Eren GLB");
    bindFile("adm3dAybukeFile", "char_glb_aybuke", "adm3dStatus", "Aybüke GLB");
    bindFile("adm3dEnvFile", "env_glb", "adm3dStatus", "Tarihî Çevre GLB");

    document.getElementById("adm3dStopGlbFile")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      const id = document.getElementById("adm3dStopSelect")?.value;
      if (!f || !id) return;
      await window.MirasAssetDB.saveBlob(`stop_glb_${id}`, f);
      const st = document.getElementById("adm3dStatus");
      if (st) st.textContent = `✓ Eser 3B modeli kaydedildi: ${f.name}`;
    });
  },

  bindStopEditor() {
    document.getElementById("adm3dStopSelect")?.addEventListener("change", (e) => this.loadStopForm(e.target.value));

    document.getElementById("adm3dSaveStopBtn")?.addEventListener("click", () => {
      const id = document.getElementById("adm3dStopSelect")?.value;
      const cfg = window.MirasWorldData.loadConfig();
      const stop = (cfg.stops || []).find((s) => s.id === id);
      if (!stop) return;
      const num = (eid, fb) => { const v = parseFloat(document.getElementById(eid)?.value); return isFinite(v) ? v : fb; };
      stop.zone = document.getElementById("adm3dZone")?.value || "merkez";
      stop.order = Math.max(1, Math.round(num("adm3dOrder", 1)));
      stop.x = num("adm3dX", stop.x);
      stop.y = num("adm3dY", stop.y);
      stop.z = num("adm3dZ", stop.z);
      stop.rotY = (num("adm3dRot", 0) * Math.PI) / 180;
      stop.scale = num("adm3dScale", 1);
      stop.glbUrl = (document.getElementById("adm3dGlbUrl")?.value || "").trim();
      stop.guideLines = stop.guideLines || {};
      stop.guideLines.approach = (document.getElementById("adm3dGuideLine")?.value || "").trim() || stop.guideLines.approach;
      window.MirasWorldData.saveConfig(cfg);
      const st = document.getElementById("adm3dStatus");
      if (st) st.textContent = `✓ ${stop.name} konum ve rota bilgileri kaydedildi & yayınlandı.`;
      if (window.MirasWorldEngine?.isInitialized) {
        window.MirasWorldEngine.config = cfg;
        window.MirasWorldEngine.buildZoneWorld(window.MirasWorldEngine.progress.zone);
      }
    });

    document.getElementById("adm3dAddHotspotBtn")?.addEventListener("click", () => {
      const id = document.getElementById("adm3dStopSelect")?.value;
      const name = (document.getElementById("adm3dHsName")?.value || "").trim();
      const desc = (document.getElementById("adm3dHsDesc")?.value || "").trim();
      if (!id || !name) return;
      const cfg = window.MirasWorldData.loadConfig();
      const stop = (cfg.stops || []).find((s) => s.id === id);
      if (!stop) return;
      stop.hotspots = stop.hotspots || [];
      stop.hotspots.push({
        id: `${id}-hs-${Date.now()}`,
        name,
        desc,
        normPos: [0, 0.5, 0.45],
        source: "Yönetim Paneli",
        atlasPage: "Tarihi Eserler Atlası"
      });
      window.MirasWorldData.saveConfig(cfg);
      const st = document.getElementById("adm3dStatus");
      if (st) st.textContent = `✓ '${name}' etkileşim noktası eklendi.`;
      document.getElementById("adm3dHsName").value = "";
      document.getElementById("adm3dHsDesc").value = "";
    });
  }
};
