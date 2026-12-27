// ============================================================================
// TÜBİTAK 2204-B – SİVAS KÜLTÜREL MİRAS ATLASI
// Gerçek Coğrafi Harita (Leaflet + MarkerCluster) Kontrolörü
// 39 Türk-İslam Tarihî Eseri • Gerçek Enlem/Boylam Koordinatları
// ============================================================================

window.SivasLeafletMap = {
  map: null,
  clusterGroup: null,
  streetLayer: null,
  satelliteLayer: null,
  satelliteLabelsLayer: null,
  maskLayer: null,
  outerBorderLayer: null,
  districtsBorderLayer: null,
  turkeyBackdropLayer: null,
  turkeySivasBaseLayer: null,
  turkeyProvincesLayer: null,
  turkeySivasPolyLayer: null,
  turkeySivasLabel: null,
  sivasBounds: null,
  turkeyBounds: null,
  viewMode: "sivas",
  activeBaseLayer: "street",
  initialized: false,
  markersById: {},
  filters: {
    district: "all",
    type: "all",
    monumentId: "all"
  },

  ALL_DISTRICTS: [
    "Akıncılar", "Altınyayla", "Divriği", "Doğanşar", "Gemerek",
    "Gölova", "Gürün", "Hafik", "İmranlı", "Kangal", "Koyulhisar",
    "Merkez", "Suşehri", "Şarkışla", "Ulaş", "Yıldızeli", "Zara"
  ],

  TYPE_LABELS: {
    cami: "Camii & Mescit",
    darussifa: "Darüşşifa",
    diger: "Diğer",
    hamam: "Hamam",
    han: "Han / Kervansaray",
    idari: "İdari Yapı",
    kale: "Kale & Mescit",
    konak: "Tarihî Konak",
    kopru: "Tarihî Köprü",
    medrese: "Medrese",
    muze: "Müze Binası",
    turbe: "Türbe / Kümbet"
  },

  DEFAULT_CENTER: [39.48, 37.32],
  DEFAULT_ZOOM: 8,

  FALLBACK_SVG: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="320" viewBox="0 0 600 320">
      <rect width="600" height="320" fill="#f1f5f9"/>
      <g fill="#94a3b8" transform="translate(300,145)">
        <rect x="-40" y="-10" width="80" height="48" rx="4"/>
        <polygon points="-50,-10 0,-46 50,-10"/>
      </g>
      <text x="300" y="232" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#475569">Sivas Kültürel Miras Eseri</text>
    </svg>`
  ),

  PASTEL_PALETTE: [
    "#ECE7DA", "#E3ECE4", "#E9E6F0", "#F0E5DA",
    "#E0EAEF", "#EDE9DF", "#E6E4DC", "#E4ECE8"
  ],

  init() {
    if (this.initialized) return;
    const container = document.getElementById("sivasLeafletMap");
    if (!container || typeof L === "undefined") return;

    this.initialized = true;

    // 1. Harita Başlat (Varsayılan: Sivas İl Görünümü; Türkiye için minZoom: 4)
    this.map = L.map("sivasLeafletMap", {
      center: this.DEFAULT_CENTER,
      zoom: this.DEFAULT_ZOOM,
      minZoom: 4,
      maxZoom: 18,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
      maxBoundsViscosity: 1.0,
      zoomControl: false, // Özel sade zoom kontrollerimizi sol üstte kullanıyoruz
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
      dragging: true
    });

    // Özel Katman Sıralaması
    this.map.createPane("turkeyBackdropPane");
    this.map.getPane("turkeyBackdropPane").style.zIndex = 335;
    this.map.getPane("turkeyBackdropPane").style.pointerEvents = "none";

    this.map.createPane("sivasMaskPane");
    this.map.getPane("sivasMaskPane").style.zIndex = 340;
    this.map.getPane("sivasMaskPane").style.pointerEvents = "none";

    this.map.createPane("turkeySivasBasePane");
    this.map.getPane("turkeySivasBasePane").style.zIndex = 342;
    this.map.getPane("turkeySivasBasePane").style.pointerEvents = "none";

    this.map.createPane("turkeyProvincesPane");
    this.map.getPane("turkeyProvincesPane").style.zIndex = 345;

    this.map.createPane("sivasBorderPane");
    this.map.getPane("sivasBorderPane").style.zIndex = 350;

    this.map.createPane("turkeyLabelPane");
    this.map.getPane("turkeyLabelPane").style.zIndex = 460;
    this.map.getPane("turkeyLabelPane").style.pointerEvents = "none";

    // 2. API Anahtarsız Ücretsiz Harita Katmanları: OpenStreetMap & Esri Uydu + Etiketler
    this.streetLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap katkıda bulunanlar",
      maxZoom: 19
    }).addTo(this.map);

    this.satelliteLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      attribution: "Tiles &copy; Esri",
      maxZoom: 18
    });

    this.satelliteLabelsLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 18
    });

    // 2b. "Sadece Sivas Görünümü" — Ters Maske + İl & 17 İlçe Sınırları + Kamera Kilidi
    this.buildSivasMaskAndBorders();

    // 2c. Türkiye 81 İl Görünümü Katmanları (Ön hazırlıklı, yalnızca butona basıldığında aktif)
    this.buildTurkeyLayers();

    // 3. Sol Üst Sade Zoom + Sıfırla Kontrolleri
    L.control.zoom({ position: "topleft" }).addTo(this.map);

    // 4. Akıllı Kümeleme (MarkerClusterGroup)
    if (typeof L.markerClusterGroup === "function") {
      this.clusterGroup = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 48,
        spiderfyOnMaxZoom: true,
        zoomToBoundsOnClick: true,
        iconCreateFunction: (cluster) => {
          const count = cluster.getChildCount();
          const size = count >= 15 ? 48 : count >= 5 ? 42 : 36;
          return L.divIcon({
            html: `<div class="lf-cluster-bubble ${count >= 15 ? "lg" : ""}"><span>${count}</span></div>`,
            className: "lf-cluster-wrapper",
            iconSize: L.point(size, size)
          });
        }
      });
      this.map.addLayer(this.clusterGroup);
    } else {
      this.clusterGroup = L.layerGroup().addTo(this.map);
    }

    this.populateFilterOptions(true);
    this.bindControls();
    this.renderMarkersAndGrid();

    // Eğer sayfa yenilemesinde kayıtlı bir eser seçiliyse odaklan
    if (this.filters.monumentId !== "all") {
      setTimeout(() => this.focusMonument(this.filters.monumentId), 260);
    }

    // Sekme açıldığında boyutu tazele
    setTimeout(() => this.invalidate(), 200);
  },

  buildSivasMaskAndBorders() {
    if (!this.map || !window.SIVAS_OUTER_GEOJSON) return;

    const geom = window.SIVAS_OUTER_GEOJSON.geometry;
    // GeoJSON [lon, lat] -> Leaflet [lat, lon]
    let outerRingLonLat = [];
    if (geom.type === "Polygon") {
      outerRingLonLat = geom.coordinates[0];
    } else if (geom.type === "MultiPolygon") {
      outerRingLonLat = geom.coordinates[0][0];
    }
    const sivasHole = outerRingLonLat.map(([lon, lat]) => [lat, lon]);

    // Dış dünya halkası + Sivas iç boşluğu (Inverse Mask)
    const worldRing = [[-90, -180], [-90, 180], [90, 180], [90, -180], [-90, -180]];
    this.maskLayer = L.polygon([worldRing, sivasHole], {
      pane: "sivasMaskPane",
      stroke: false,
      fillColor: "#F8FAFC",
      fillOpacity: 1,
      interactive: false
    }).addTo(this.map);

    // 17 İlçe İç Sınırları (zarif kesikli çizgiler, hafif hover vurgusu, filtre senkronizasyonu)
    if (window.SIVAS_DISTRICTS_GEOJSON) {
      this.districtsBorderLayer = L.geoJSON(window.SIVAS_DISTRICTS_GEOJSON, {
        pane: "sivasBorderPane",
        style: () => this.getDistrictBorderStyle(),
        onEachFeature: (feature, layer) => {
          layer.on("mouseover", () => {
            layer.setStyle({
              weight: 2.2,
              opacity: 0.95,
              fillOpacity: 0.08,
              fillColor: this.activeBaseLayer === "satellite" ? "#FDE68A" : "#C8102E"
            });
          });
          layer.on("mouseout", () => {
            this.districtsBorderLayer?.resetStyle(layer);
          });
          layer.on("click", () => {
            const distName = feature.properties?.name;
            const distSel = document.getElementById("lfFilterDistrict");
            if (distSel && distName) {
              const hasOption = Array.from(distSel.options).some((o) => o.value === distName);
              if (hasOption) {
                this.filters.district = distName;
                this.populateFilterOptions();
                this.renderMarkersAndGrid();
                this.fitFilteredBounds();
              }
            }
          });
        }
      }).addTo(this.map);
    }

    // Sivas İl Dış Sınırı (Net Kesintisiz Kırmızı Çizgi)
    this.outerBorderLayer = L.geoJSON(window.SIVAS_OUTER_GEOJSON, {
      pane: "sivasBorderPane",
      interactive: false,
      style: {
        color: "#C8102E",
        weight: 2.5,
        opacity: 0.95,
        fillOpacity: 0
      }
    }).addTo(this.map);

    // Kamerayı Sivas Sınırlarına Kilitle
    this.sivasBounds = this.outerBorderLayer.getBounds();
    this.map.fitBounds(this.sivasBounds, { padding: [20, 20] });
    this.map.setMaxBounds(this.sivasBounds.pad(0.12));
  },

  getDistrictBorderStyle() {
    if (this.activeBaseLayer === "satellite") {
      return {
        color: "#FDE68A",
        weight: 1.2,
        opacity: 0.75,
        dashArray: "4 4",
        fillOpacity: 0
      };
    }
    return {
      color: "#991B1B",
      weight: 1.2,
      opacity: 0.55,
      dashArray: "4 4",
      fillOpacity: 0
    };
  },

  isSivasFeature(feature) {
    const num = Number(feature?.properties?.number);
    const name = String(feature?.properties?.name || "").toLocaleLowerCase("tr");
    return num === 58 || name === "sivas";
  },

  getTurkeyBackdropStyle() {
    if (this.activeBaseLayer === "satellite") {
      return {
        stroke: false,
        fillColor: "#7DD3FC",
        fillOpacity: 0.42
      };
    }
    return {
      stroke: false,
      fillColor: "#C9E7F7",
      fillOpacity: 1
    };
  },

  getTurkeyProvinceStyle(feature) {
    const isSat = this.activeBaseLayer === "satellite";
    if (this.isSivasFeature(feature)) {
      return {
        color: "#C8102E",
        weight: isSat ? 3.0 : 2.6,
        opacity: 1,
        fillColor: "#C8102E",
        fillOpacity: isSat ? 0.36 : 0.34,
        className: "lf-turkey-sivas-poly"
      };
    }
    const idx = Math.abs(Number(feature?.properties?.number) || 0) % this.PASTEL_PALETTE.length;
    return {
      color: isSat ? "#CBD5E1" : "#94A3B8",
      weight: isSat ? 0.9 : 0.85,
      opacity: isSat ? 0.85 : 0.92,
      fillColor: this.PASTEL_PALETTE[idx],
      fillOpacity: isSat ? 0.50 : 1
    };
  },

  buildTurkeyLayers() {
    if (!this.map || !window.TURKEY_PROVINCES_GEOJSON) return;

    // Açık mavi deniz arka planı (Harita modunda komşu ülke/deniz yazılarını gizler, Uydu modunda deniz tonunu açar)
    this.turkeyBackdropLayer = L.rectangle([[-90, -180], [90, 180]], {
      pane: "turkeyBackdropPane",
      interactive: false,
      ...this.getTurkeyBackdropStyle()
    });

    // Harita modunda Sivas'ın yarı saydam kırmızı dolgusunun maviye dönmemesi için temiz açık taban
    const sivasFeature = (window.TURKEY_PROVINCES_GEOJSON.features || []).find((f) => this.isSivasFeature(f));
    if (sivasFeature) {
      this.turkeySivasBaseLayer = L.geoJSON(sivasFeature, {
        pane: "turkeySivasBasePane",
        interactive: false,
        style: {
          stroke: false,
          fillColor: "#FFF5F5",
          fillOpacity: 1
        }
      });
    }

    // 81 İl Gerçek Coğrafi Sınırları (Yalnızca Sivas vurgulu ve tıklanabilir)
    this.turkeyProvincesLayer = L.geoJSON(window.TURKEY_PROVINCES_GEOJSON, {
      pane: "turkeyProvincesPane",
      style: (feature) => this.getTurkeyProvinceStyle(feature),
      onEachFeature: (feature, layer) => {
        if (!this.isSivasFeature(feature)) return;
        this.turkeySivasPolyLayer = layer;
        layer.on("mouseover", () => {
          layer.setStyle({ fillOpacity: this.activeBaseLayer === "satellite" ? 0.50 : 0.48, weight: 3.2 });
        });
        layer.on("mouseout", () => {
          layer.setStyle(this.getTurkeyProvinceStyle(feature));
        });
        layer.on("click", () => {
          this.showSivasView(false);
        });
      }
    });

    this.turkeyBounds = this.turkeyProvincesLayer.getBounds();

    // Yalnızca Sivas üzerinde net "SİVAS" etiketi (diğer 80 ilde hiçbir etiket yok!)
    const sivasCenter = this.turkeySivasPolyLayer
      ? this.turkeySivasPolyLayer.getBounds().getCenter()
      : L.latLng(39.72, 37.05);
    this.turkeySivasLabel = L.marker(sivasCenter, {
      pane: "turkeyLabelPane",
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: "lf-turkey-sivas-label-wrap",
        html: `<span class="lf-turkey-sivas-label">SİVAS</span>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      })
    });
  },

  updateViewToggleUI() {
    document.getElementById("lfBtnResetView")?.classList.toggle("active", this.viewMode === "sivas");
    document.getElementById("lfBtnTurkeyView")?.classList.toggle("active", this.viewMode === "turkey");
  },

  showTurkeyView() {
    if (!this.map || !this.turkeyProvincesLayer) return;
    this.viewMode = "turkey";
    this.updateViewToggleUI();

    // Açık popup'ı kapat, eser pinlerini (filtreleri bozmadan) gizle
    this.map.closePopup();
    if (this.clusterGroup && this.map.hasLayer(this.clusterGroup)) {
      this.map.removeLayer(this.clusterGroup);
    }

    // Sivas'a özel maske ve ilçe katmanlarını gizle
    if (this.maskLayer && this.map.hasLayer(this.maskLayer)) this.map.removeLayer(this.maskLayer);
    if (this.districtsBorderLayer && this.map.hasLayer(this.districtsBorderLayer)) this.map.removeLayer(this.districtsBorderLayer);
    if (this.outerBorderLayer && this.map.hasLayer(this.outerBorderLayer)) this.map.removeLayer(this.outerBorderLayer);
    if (this.satelliteLabelsLayer && this.map.hasLayer(this.satelliteLabelsLayer)) this.map.removeLayer(this.satelliteLabelsLayer);

    // Türkiye katmanlarını ekle ve aktif altlığa göre stillendir
    if (this.turkeyBackdropLayer) {
      this.turkeyBackdropLayer.setStyle(this.getTurkeyBackdropStyle());
      if (!this.map.hasLayer(this.turkeyBackdropLayer)) this.turkeyBackdropLayer.addTo(this.map);
    }
    if (this.turkeySivasBaseLayer) {
      if (this.activeBaseLayer === "street") {
        if (!this.map.hasLayer(this.turkeySivasBaseLayer)) this.turkeySivasBaseLayer.addTo(this.map);
      } else if (this.map.hasLayer(this.turkeySivasBaseLayer)) {
        this.map.removeLayer(this.turkeySivasBaseLayer);
      }
    }
    this.turkeyProvincesLayer.setStyle((feature) => this.getTurkeyProvinceStyle(feature));
    if (!this.map.hasLayer(this.turkeyProvincesLayer)) this.turkeyProvincesLayer.addTo(this.map);
    this.turkeySivasPolyLayer?.bringToFront();
    if (this.turkeySivasLabel && !this.map.hasLayer(this.turkeySivasLabel)) {
      this.turkeySivasLabel.addTo(this.map);
    }

    // Kilidi kaldır, tüm Türkiye'ye yumuşak yakınlaştırma ile sığdır
    this.map.setMaxBounds(null);
    this.map.setMinZoom(4);
    this.map.flyToBounds(this.turkeyBounds, { padding: [24, 24], duration: 0.85 });
    this.map.once("moveend", () => {
      if (this.viewMode === "turkey" && this.turkeyBounds) {
        this.map.setMaxBounds(this.turkeyBounds.pad(0.25));
      }
    });
  },

  showSivasView(skipFly = false) {
    if (!this.map) return;
    this.viewMode = "sivas";
    this.updateViewToggleUI();

    // Türkiye katmanlarını kaldır
    if (this.turkeyBackdropLayer && this.map.hasLayer(this.turkeyBackdropLayer)) this.map.removeLayer(this.turkeyBackdropLayer);
    if (this.turkeySivasBaseLayer && this.map.hasLayer(this.turkeySivasBaseLayer)) this.map.removeLayer(this.turkeySivasBaseLayer);
    if (this.turkeyProvincesLayer && this.map.hasLayer(this.turkeyProvincesLayer)) this.map.removeLayer(this.turkeyProvincesLayer);
    if (this.turkeySivasLabel && this.map.hasLayer(this.turkeySivasLabel)) this.map.removeLayer(this.turkeySivasLabel);

    // Sivas katmanlarını ve (filtreleri koruyarak) eser işaretlerini geri getir
    if (this.maskLayer && !this.map.hasLayer(this.maskLayer)) this.maskLayer.addTo(this.map);
    if (this.districtsBorderLayer && !this.map.hasLayer(this.districtsBorderLayer)) this.districtsBorderLayer.addTo(this.map);
    if (this.outerBorderLayer && !this.map.hasLayer(this.outerBorderLayer)) this.outerBorderLayer.addTo(this.map);
    if (this.activeBaseLayer === "satellite" && this.satelliteLabelsLayer && !this.map.hasLayer(this.satelliteLabelsLayer)) {
      this.satelliteLabelsLayer.addTo(this.map);
    }
    if (this.clusterGroup && !this.map.hasLayer(this.clusterGroup)) {
      this.clusterGroup.addTo(this.map);
    }

    if (skipFly) {
      if (this.sivasBounds) this.map.setMaxBounds(this.sivasBounds.pad(0.12));
      return;
    }

    this.map.setMaxBounds(null);
    if (this.sivasBounds) {
      this.map.flyToBounds(this.sivasBounds, { padding: [20, 20], duration: 0.85 });
      this.map.once("moveend", () => {
        if (this.viewMode === "sivas" && this.sivasBounds) {
          this.map.setMaxBounds(this.sivasBounds.pad(0.12));
        }
      });
    } else {
      this.map.setView(this.DEFAULT_CENTER, this.DEFAULT_ZOOM, { animate: true });
    }
  },

  invalidate() {
    if (!this.map) return;
    this.map.invalidateSize(true);
    if (this.viewMode === "turkey" && this.turkeyBounds) {
      this.map.setMaxBounds(null);
      this.map.fitBounds(this.turkeyBounds, { padding: [24, 24] });
      this.map.setMaxBounds(this.turkeyBounds.pad(0.25));
    } else if (this.sivasBounds && this.filters.district === "all") {
      this.map.fitBounds(this.sivasBounds, { padding: [20, 20] });
    }
  },

  resetView() {
    this.showSivasView(false);
  },

  setLayer(mode) {
    if (!this.map) return;
    this.activeBaseLayer = mode;
    if (mode === "satellite") {
      if (this.map.hasLayer(this.streetLayer)) this.map.removeLayer(this.streetLayer);
      if (!this.map.hasLayer(this.satelliteLayer)) this.satelliteLayer.addTo(this.map);
      if (this.viewMode === "sivas") {
        if (!this.map.hasLayer(this.satelliteLabelsLayer)) this.satelliteLabelsLayer.addTo(this.map);
      } else if (this.map.hasLayer(this.satelliteLabelsLayer)) {
        this.map.removeLayer(this.satelliteLabelsLayer);
      }
      this.maskLayer?.setStyle({ fillColor: "#0F172A" });
    } else {
      if (this.map.hasLayer(this.satelliteLayer)) this.map.removeLayer(this.satelliteLayer);
      if (this.map.hasLayer(this.satelliteLabelsLayer)) this.map.removeLayer(this.satelliteLabelsLayer);
      if (!this.map.hasLayer(this.streetLayer)) this.streetLayer.addTo(this.map);
      this.maskLayer?.setStyle({ fillColor: "#F8FAFC" });
    }

    if (this.viewMode === "turkey") {
      this.turkeyBackdropLayer?.setStyle(this.getTurkeyBackdropStyle());
      if (this.turkeySivasBaseLayer) {
        if (mode === "street") {
          if (!this.map.hasLayer(this.turkeySivasBaseLayer)) this.turkeySivasBaseLayer.addTo(this.map);
        } else if (this.map.hasLayer(this.turkeySivasBaseLayer)) {
          this.map.removeLayer(this.turkeySivasBaseLayer);
        }
      }
      this.turkeyProvincesLayer?.setStyle((feature) => this.getTurkeyProvinceStyle(feature));
      this.turkeySivasPolyLayer?.bringToFront();
    }

    this.districtsBorderLayer?.setStyle(() => this.getDistrictBorderStyle());
    document.getElementById("lfBtnMapLayer")?.classList.toggle("active", mode === "street");
    document.getElementById("lfBtnSatLayer")?.classList.toggle("active", mode === "satellite");
  },

  getDistrictList() {
    const mons = window.SIVAS_MONUMENTS || [];
    const set = new Set(this.ALL_DISTRICTS);
    mons.forEach((m) => { if (m.district) set.add(m.district); });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  },

  populateFilterOptions(readFromDom = false) {
    const mons = window.SIVAS_MONUMENTS || [];
    const distSel = document.getElementById("lfFilterDistrict");
    const typeSel = document.getElementById("lfFilterType");
    const monSel = document.getElementById("lfFilterMonument");

    // Sayfa yenilemesinden (localStorage) gelen kayıtlı seçimleri ilk yüklemede oku
    if (readFromDom) {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem("sivas_ui_filters_v1") || "{}"); } catch (_) {}
      if (saved.lfFilterDistrict) this.filters.district = saved.lfFilterDistrict;
      if (saved.lfFilterType) this.filters.type = saved.lfFilterType;
      if (saved.lfFilterMonument) this.filters.monumentId = saved.lfFilterMonument;
    }

    // 1. İlçe Seçimi (17 ilçe Türkçe alfabetik)
    if (distSel) {
      const districts = this.getDistrictList();
      if (this.filters.district !== "all" && !districts.includes(this.filters.district)) {
        this.filters.district = "all";
      }
      distSel.innerHTML = `<option value="all">Tümü (${districts.length} İlçe)</option>` +
        districts.map((d) => `<option value="${d}">${d}</option>`).join("");
      distSel.value = this.filters.district;
    }

    // Seçili ilçeye göre eser türlerinin anlık sayıları
    const distMatches = mons.filter((m) =>
      this.filters.district === "all" ||
      (m.district || "").toLocaleLowerCase("tr") === this.filters.district.toLocaleLowerCase("tr")
    );

    // 2. Eser Türü Seçimi (tüm kayıtlı türler + anlık eser sayıları)
    if (typeSel) {
      const typeMap = new Map();
      mons.forEach((m) => {
        const key = m.typeGroup || "diger";
        if (!typeMap.has(key)) {
          typeMap.set(key, { key, label: this.TYPE_LABELS[key] || m.type || key, count: 0 });
        }
      });
      distMatches.forEach((m) => {
        const key = m.typeGroup || "diger";
        if (typeMap.has(key)) typeMap.get(key).count++;
      });
      const types = Array.from(typeMap.values()).sort((a, b) => a.label.localeCompare(b.label, "tr"));
      if (this.filters.type !== "all" && !typeMap.has(this.filters.type)) {
        this.filters.type = "all";
      }
      typeSel.innerHTML = `<option value="all">Tüm Eser Türleri (${distMatches.length})</option>` +
        types.map((t) => `<option value="${t.key}">${t.label} (${t.count})</option>`).join("");
      typeSel.value = this.filters.type;
    }

    // 3. Tarihî Eser Seçimi (aktif ilçe+tür filtresine uyanlar, Türkçe alfabetik, "(İlçe)")
    const filtered = this.getFilteredMonuments().slice().sort((a, b) =>
      (a.name || "").localeCompare(b.name || "", "tr")
    );
    if (this.filters.monumentId !== "all" && !filtered.some((m) => m.id === this.filters.monumentId)) {
      this.filters.monumentId = "all";
    }
    if (monSel) {
      monSel.innerHTML = `<option value="all">Tüm Eserler (${filtered.length})</option>` +
        filtered.map((m) => `<option value="${m.id}">${m.name} (${m.district || "Sivas"})</option>`).join("");
      monSel.value = this.filters.monumentId;
    }
  },

  persistFilters() {
    try {
      const key = "sivas_ui_filters_v1";
      const snap = JSON.parse(localStorage.getItem(key) || "{}");
      snap.lfFilterDistrict = this.filters.district;
      snap.lfFilterType = this.filters.type;
      snap.lfFilterMonument = this.filters.monumentId;
      localStorage.setItem(key, JSON.stringify(snap));
    } catch (_) {}
  },

  clearFilters() {
    this.filters.district = "all";
    this.filters.type = "all";
    this.filters.monumentId = "all";
    this.map?.closePopup();
    this.populateFilterOptions();
    this.persistFilters();
    this.renderMarkersAndGrid();
    this.showSivasView(false);
  },

  updateSelectedMarkerVisual(selectedId) {
    Object.entries(this.markersById).forEach(([id, entry]) => {
      const isSel = selectedId !== "all" && id === selectedId;
      entry.marker.setIcon(this.createPinIcon(entry.mon, isSel));
    });
  },

  focusMonument(monId) {
    const entry = this.markersById[monId];
    if (!entry || !this.map) return;
    const { marker, mon } = entry;
    const lat = Number(mon.lat) || 39.7483;
    const lng = Number(mon.lng ?? mon.lon) || 37.0142;

    if (this.viewMode === "turkey") {
      this.showSivasView(true);
    }

    this.updateSelectedMarkerVisual(monId);

    const openPop = () => {
      if (this.clusterGroup && typeof this.clusterGroup.zoomToShowLayer === "function") {
        this.clusterGroup.zoomToShowLayer(marker, () => {
          this.map.panTo([lat, lng], { animate: true });
          marker.openPopup();
        });
      } else {
        this.map.panTo([lat, lng], { animate: true });
        marker.openPopup();
      }
    };

    if (this.map.getZoom() < 12) {
      this.map.flyTo([lat, lng], 15, { duration: 0.75 });
      this.map.once("moveend", () => openPop());
    } else {
      openPop();
    }
  },

  bindControls() {
    document.getElementById("lfBtnResetView")?.addEventListener("click", () => this.showSivasView(false));
    document.getElementById("lfBtnTurkeyView")?.addEventListener("click", () => this.showTurkeyView());
    document.getElementById("lfBtnMapLayer")?.addEventListener("click", () => this.setLayer("street"));
    document.getElementById("lfBtnSatLayer")?.addEventListener("click", () => this.setLayer("satellite"));
    document.getElementById("lfBtnClearFilters")?.addEventListener("click", () => this.clearFilters());

    const distSel = document.getElementById("lfFilterDistrict");
    const typeSel = document.getElementById("lfFilterType");
    const monSel = document.getElementById("lfFilterMonument");

    distSel?.addEventListener("change", (e) => {
      this.filters.district = e.target.value;
      this.populateFilterOptions();
      this.persistFilters();
      this.map?.closePopup();
      this.renderMarkersAndGrid();
      if (this.viewMode === "turkey" && e.target.value !== "all") {
        this.showSivasView(true);
      }
      if (this.viewMode === "sivas") {
        if (this.filters.monumentId !== "all") this.focusMonument(this.filters.monumentId);
        else this.fitFilteredBounds();
      }
    });

    typeSel?.addEventListener("change", (e) => {
      this.filters.type = e.target.value;
      this.populateFilterOptions();
      this.persistFilters();
      this.map?.closePopup();
      this.renderMarkersAndGrid();
      if (this.viewMode === "sivas" && this.filters.monumentId !== "all") {
        this.focusMonument(this.filters.monumentId);
      }
    });

    monSel?.addEventListener("change", (e) => {
      const val = e.target.value || "all";
      this.filters.monumentId = val;
      this.persistFilters();
      this.renderCatalogGrid(this.getFilteredMonuments());
      if (val === "all") {
        this.updateSelectedMarkerVisual("all");
        this.map?.closePopup();
        if (this.viewMode === "sivas") this.fitFilteredBounds();
      } else {
        this.focusMonument(val);
      }
    });
  },

  getFilteredMonuments() {
    const mons = window.SIVAS_MONUMENTS || [];
    return mons.filter((m) => {
      const matchDist =
        this.filters.district === "all" ||
        (m.district || "").toLocaleLowerCase("tr") === this.filters.district.toLocaleLowerCase("tr");
      const matchType =
        this.filters.type === "all" ||
        (m.typeGroup || "diger") === this.filters.type;
      return matchDist && matchType;
    });
  },

  createPinIcon(mon, isSelected = false) {
    return L.divIcon({
      className: "lf-pin-icon",
      html: `<div class="lf-pin-drop${isSelected ? " is-selected" : ""}" title="${mon.name}"><span></span></div>`,
      iconSize: [28, 36],
      iconAnchor: [14, 36],
      popupAnchor: [0, -34]
    });
  },

  buildPopupHtml(mon) {
    const imgSrc = mon.id === "cifte-minareli-medrese"
      ? "assets/images/cifte_minareli_3d.jpg"
      : (mon.thumbnail || this.FALLBACK_SVG);
    const summary =
      mon.digitalTablet?.architecturalFeatures ||
      (mon.writtenHistory ? mon.writtenHistory.slice(0, 115) + "..." : "Sivas tarihî ve kültürel miras yapısı.");

    return `
      <div class="lf-popup-card">
        <div class="lf-popup-img-wrap">
          <img src="${imgSrc}" alt="${mon.name}" onerror="this.onerror=null;this.src='${this.FALLBACK_SVG}'" />
          <span class="lf-popup-period">${mon.period || "1900 Öncesi"}</span>
        </div>
        <div class="lf-popup-body">
          <h4>${mon.name}</h4>
          <p class="lf-popup-meta"><i class="fa-solid fa-location-dot"></i> ${mon.district || "Sivas"} • ${mon.buildYear || "1900 Öncesi"}</p>
          <p class="lf-popup-desc">${summary}</p>
          <div class="lf-popup-actions">
            <button type="button" class="lf-btn-primary" onclick="SivasApp.openMonumentDetail('${mon.id}')">
              <i class="fa-solid fa-book-open"></i> Esere Git / Detayı İncele
            </button>
            <button type="button" class="lf-btn-secondary" onclick="SivasApp.open3DForMonument('${mon.id}')">
              <i class="fa-solid fa-cube"></i> 3B Modelini İncele
            </button>
          </div>
        </div>
      </div>
    `;
  },

  renderMarkersAndGrid() {
    const list = this.getFilteredMonuments();

    // Sayaç güncelle
    const countBadge = document.getElementById("lfResultCount");
    if (countBadge) countBadge.textContent = `${list.length} eser`;

    // Harita pinlerini yenile ve ID eşlemesini güncelle
    this.markersById = {};
    if (this.clusterGroup) {
      this.clusterGroup.clearLayers();
      const markers = list.map((mon) => {
        const lat = Number(mon.lat) || 39.7483;
        const lng = Number(mon.lng ?? mon.lon) || 37.0142;
        const isSelected = this.filters.monumentId !== "all" && this.filters.monumentId === mon.id;
        const marker = L.marker([lat, lng], { icon: this.createPinIcon(mon, isSelected) });
        this.markersById[mon.id] = { marker, mon };

        // Hover'da hafif tooltip (yalnızca ad + ilçe)
        marker.bindTooltip(`<strong>${mon.name}</strong><br><span style="color:#475569;">${mon.district || "Sivas"}</span>`, {
          direction: "top",
          offset: [0, -32],
          className: "lf-hover-tooltip"
        });

        // Tıklandığında 2 net aksiyonlu temiz Popup
        marker.bindPopup(this.buildPopupHtml(mon), {
          maxWidth: 320,
          minWidth: 280,
          closeButton: true,
          autoPanPaddingTopLeft: [24, 132],
          autoPanPaddingBottomRight: [24, 24],
          className: "lf-custom-popup"
        });

        marker.on("click", () => {
          this.filters.monumentId = mon.id;
          const monSel = document.getElementById("lfFilterMonument");
          if (monSel) monSel.value = mon.id;
          this.updateSelectedMarkerVisual(mon.id);
          this.persistFilters();
          this.renderCatalogGrid(this.getFilteredMonuments());
        });

        return marker;
      });

      if (typeof this.clusterGroup.addLayers === "function") {
        this.clusterGroup.addLayers(markers);
      } else {
        markers.forEach((m) => this.clusterGroup.addLayer(m));
      }
    }

    // Alt 39 Eser Kataloğu Gridini senkronize yenile
    this.renderCatalogGrid(list);
  },

  fitFilteredBounds() {
    if (!this.map) return;
    const list = this.getFilteredMonuments();
    if (list.length === 0) return;
    if (this.filters.district === "all") {
      this.resetView();
      return;
    }
    const coords = list.map((m) => [Number(m.lat) || 39.7483, Number(m.lng ?? m.lon) || 37.0142]);
    const bounds = L.latLngBounds(coords);
    this.map.fitBounds(bounds, { padding: [60, 60], maxZoom: 15, animate: true });
  },

  renderCatalogGrid(list) {
    const grid = document.getElementById("monumentsGrid");
    if (!grid) return;

    if (list.length === 0) {
      grid.innerHTML = `<div class="lf-grid-empty"><i class="fa-solid fa-magnifying-glass"></i><p>Seçilen filtrelere uygun tarihi eser bulunamadı.</p></div>`;
      return;
    }

    grid.innerHTML = list
      .map((m) => {
        const imgSrc = m.id === "cifte-minareli-medrese"
          ? "assets/images/cifte_minareli_3d.jpg"
          : (m.thumbnail || this.FALLBACK_SVG);
        const summary = m.digitalTablet?.architecturalFeatures || "Sivas tarihî ve kültürel miras yapısı.";
        const isSel = this.filters.monumentId !== "all" && this.filters.monumentId === m.id;
        return `
          <article class="monument-card lf-catalog-card${isSel ? " is-selected" : ""}">
            <div class="card-img-wrap">
              <img src="${imgSrc}" alt="${m.name}" loading="lazy" onerror="this.onerror=null;this.src='${this.FALLBACK_SVG}'" />
              <span class="card-period-tag">${m.district || "Sivas"}</span>
            </div>
            <div class="card-body">
              <h4>${m.name}</h4>
              <div class="card-meta">
                <span><i class="fa-solid fa-calendar-days"></i> ${m.buildYear || "1900 Öncesi"}</span>
                <span><i class="fa-solid fa-landmark"></i> ${m.type || "Tarihî Yapı"}</span>
              </div>
              <p class="card-desc">${summary}</p>
              <div class="card-actions">
                <button type="button" class="btn-action-primary" onclick="SivasApp.openMonumentDetail('${m.id}')">
                  <i class="fa-solid fa-book-open"></i> Detayı İncele
                </button>
                <button type="button" class="btn-action-secondary" onclick="SivasApp.open3DForMonument('${m.id}')">
                  <i class="fa-solid fa-cube"></i> 3B Keşif
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }
};
