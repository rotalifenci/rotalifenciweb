// ============================================================================
// TÜBİTAK 2204-B – SİVAS KÜLTÜREL MİRAS ATLASI
// Gerçek Coğrafi Harita (Leaflet + MarkerCluster) Kontrolörü
// 39 Türk-İslam Tarihî Eseri • Gerçek Enlem/Boylam Koordinatları
// Renkli Damla SVG Pinler • Çok Renkli Donut Kümeler • Etkileşimli Lejant
// ============================================================================

window.SivasLeafletMap = {
  map: null,
  clusterGroup: null,
  streetLayer: null,
  satelliteLayer: null,
  satelliteLabelsLayer: null,
  maskLayer: null,
  outerHaloLayer: null,
  outerBorderLayer: null,
  districtsBorderLayer: null,
  districtLayersByName: {},
  districtLabelGroup: null,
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
  legendOpen: true,
  legendUserToggled: false,
  renderers: {},
  markersById: {},
  selectedTypes: new Set(),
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

  // 12 Kategori: Kesin renk paleti + beyaz vektörel SVG simgeler (24x24 viewBox)
  CATEGORY_ORDER: [
    "cami", "medrese", "konak", "muze", "kopru", "kale",
    "turbe", "kumbet", "hamam", "han", "darussifa", "diger"
  ],

  CATEGORY_META: {
    cami: {
      label: "Cami ve Mescit",
      color: "#15803D",
      svg: `<path d="M12 2.4c.7.9 1.6 1.5 2.4 1.6-.9.7-2.2.7-3.1-.1-.6-.5-.7-1.2-.2-1.8-.4.2-.6.7-.5 1.2M12 6.2c-3 1.4-5 3.9-5 6.8h10c0-2.9-2-5.4-5-6.8zM4.5 9.2h2v10.3h-2V9.2zm1 0l1-2.6 1 2.6M7 13h10v6.5h-3.2v-3a1.8 1.8 0 0 0-3.6 0v3H7V13zm11.2-1.2h1.6v7.7h-1.6z" fill="currentColor"/>`
    },
    medrese: {
      label: "Medrese",
      color: "#2563EB",
      svg: `<path d="M12 6.2c-2.2-1.4-5.2-1.8-8.2-.9A1 1 0 0 0 3 6.3v11a1 1 0 0 0 1.3.95c2.6-.8 5.2-.45 7.2.9a.9.9 0 0 0 1 0c2-1.35 4.6-1.7 7.2-.9A1 1 0 0 0 21 17.3v-11a1 1 0 0 0-.8-1c-3-.9-6-.5-8.2.9zm-1 10.6c-1.8-.9-3.9-1.1-6-.6V7.1c2.1-.6 4.2-.3 6 .8v8.9zm8-.6c-2.1-.5-4.2-.3-6 .6V7.9c1.8-1.1 3.9-1.4 6-.8v9.1z" fill="currentColor"/>`
    },
    konak: {
      label: "Tarihî Konak",
      color: "#EA580C",
      svg: `<path d="M12 3L3 9.2h1.8V19.5h14.4V9.2H21L12 3zm-1.4 14.5H7.2v-4.2h3.4v4.2zm6.2 0h-3.4v-4.2h3.4v4.2zm-1-6.5H8.2V8.9h7.6V11z" fill="currentColor"/>`
    },
    muze: {
      label: "Müze",
      color: "#9333EA",
      svg: `<path d="M12 3L3 7.8v1.7h18V7.8L12 3zM5.2 11v6.2h2.2V11H5.2zm5.7 0v6.2h2.2V11h-2.2zm5.7 0v6.2h2.2V11h-2.2zM3 18.6V20.5h18v-1.9H3z" fill="currentColor"/>`
    },
    kopru: {
      label: "Köprü",
      color: "#0891B2",
      svg: `<path d="M2.5 9.2h19v2.3h-1.2v6.2h-2.3v-1.5a2.4 2.4 0 0 0-4.8 0v1.5h-2.4v-1.5a2.4 2.4 0 0 0-4.8 0v1.5H3.7v-6.2H2.5V9.2zm3.2-2.2h12.6v1.4H5.7V7z" fill="currentColor"/>`
    },
    kale: {
      label: "Kale",
      color: "#DC2626",
      svg: `<path d="M4 4h3v2.5h2.2V4h2.6v2.5h2.2V4h3v5.4l-1.5 1.3V19.5h-3v-3.8a1.5 1.5 0 0 0-3 0v3.8h-3V10.7L4 9.4V4zm4.8 7.5v2h1.6v-2H8.8zm4.8 0v2h1.6v-2h-1.6z" fill="currentColor"/>`
    },
    turbe: {
      label: "Türbe",
      color: "#92400E",
      svg: `<path d="M12 3.2l.8 1.6h-1.6L12 3.2zM12 5.4c-3.5 1-5.8 3.6-5.8 6.4h11.6c0-2.8-2.3-5.4-5.8-6.4zM5.6 13h12.8v6.5h-4.6v-3a1.8 1.8 0 0 0-3.6 0v3H5.6V13z" fill="currentColor"/>`
    },
    kumbet: {
      label: "Kümbet",
      color: "#CA8A04",
      svg: `<path d="M12 2.4l6.2 8.2H5.8L12 2.4zM6.8 11.7h10.4v7.8h-3.4v-3.2a1.8 1.8 0 0 0-3.6 0v3.2H6.8v-7.8z" fill="currentColor"/>`
    },
    hamam: {
      label: "Hamam",
      color: "#DB2777",
      svg: `<path d="M9 4.8c-.5.6-.5 1.3 0 1.9M12 3.4c-.5.7-.5 1.5 0 2.2M15 4.8c-.5.6-.5 1.3 0 1.9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="M12 7.5c-3.2.6-5.7 3-6.1 6h12.2c-.4-3-2.9-5.4-6.1-6zM4.2 14.8h15.6v4.7H4.2v-4.7z" fill="currentColor"/>`
    },
    han: {
      label: "Han ve Kervansaray",
      color: "#C2410C",
      svg: `<path d="M3.2 5.5h17.6v14h-5.8v-4.6c0-1.9-1.3-3.4-3-3.9-1.7.5-3 2-3 3.9v4.6H3.2v-14zm2.6 2.8v2.4h2.4V8.3H5.8zm10 0v2.4h2.4V8.3h-2.4zm-5.2 0v2.1h2.8V8.3h-2.8z" fill="currentColor"/>`
    },
    darussifa: {
      label: "Darüşşifa",
      color: "#059669",
      svg: `<path d="M12 3L4.5 6.8V19.5h15V6.8L12 3zm-1.4 6.2h2.8v2.4h2.4v2.8h-2.4v2.4h-2.8v-2.4H8.2v-2.8h2.4V9.2z" fill="currentColor"/>`
    },
    diger: {
      label: "Diğer Kültürel Miras",
      color: "#334155",
      svg: `<path d="M12 2.8l2.5 5.6 6.1.6-4.6 4.1 1.3 6-5.3-3.1-5.3 3.1 1.3-6-4.6-4.1 6.1-.6L12 2.8z" fill="currentColor"/>`
    }
  },

  // Geriye dönük uyumluluk için etiket eşlemesi
  TYPE_LABELS: {
    cami: "Cami ve Mescit",
    medrese: "Medrese",
    konak: "Tarihî Konak",
    muze: "Müze",
    kopru: "Köprü",
    kale: "Kale",
    turbe: "Türbe",
    kumbet: "Kümbet",
    hamam: "Hamam",
    han: "Han ve Kervansaray",
    darussifa: "Darüşşifa",
    diger: "Diğer Kültürel Miras"
  },

  // Çoklu kategoriye sahip / alt türe ayrılan eser eşlemeleri (veritabanı değiştirilmez)
  SECONDARY_CATEGORIES_BY_ID: {
    "divrigi-ulu-camii": ["Darüşşifa"],
    "gok-medrese": ["Müze"],
    "sifaiye-medresesi": ["Medrese"],
    "divrigi-kalesi-mescidi": ["Cami ve Mescit"],
    "sivas-hukumet-konagi": ["Tarihî İdari Yapı"],
    "somuncu-baba-degirmeni": ["Tarihî Değirmen"]
  },

  KUMBET_IDS: new Set(["guduk-minare", "ahi-emir-ahmed-kumbeti"]),

  DEFAULT_CENTER: [39.55, 37.32],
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

  getPrimaryCategory(mon) {
    if (!mon) return "diger";
    if (this.KUMBET_IDS.has(mon.id)) return "kumbet";
    const tg = String(mon.typeGroup || "diger").toLowerCase();
    if (tg === "idari") return "diger";
    if (this.CATEGORY_META[tg]) return tg;
    const t = String(mon.type || "").toLocaleLowerCase("tr");
    if (t.includes("kümbet")) return "kumbet";
    if (t.includes("darüşşifa")) return "darussifa";
    if (t.includes("medrese")) return "medrese";
    if (t.includes("cami") || t.includes("mescit")) return "cami";
    if (t.includes("konak")) return "konak";
    if (t.includes("müze")) return "muze";
    if (t.includes("köprü")) return "kopru";
    if (t.includes("kale")) return "kale";
    if (t.includes("türbe")) return "turbe";
    if (t.includes("hamam")) return "hamam";
    if (t.includes("han") || t.includes("kervansaray")) return "han";
    return "diger";
  },

  getCategoryMeta(catKey) {
    return this.CATEGORY_META[catKey] || this.CATEGORY_META.diger;
  },

  getSecondaryLabels(mon) {
    if (!mon) return [];
    return this.SECONDARY_CATEGORIES_BY_ID[mon.id] || [];
  },

  getSvgIcon(catKey, size = 16) {
    const meta = this.getCategoryMeta(catKey);
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${meta.svg}</svg>`;
  },

  init() {
    if (this.initialized) return;
    const container = document.getElementById("sivasLeafletMap");
    if (!container || typeof L === "undefined") return;
    // Gizli sekmede (0x0) Leaflet SVG panelleri boş boyutta kalmasın; sekme görünür olunca başlat
    if (container.offsetWidth === 0 || container.offsetHeight === 0) return;

    this.initialized = true;
    this.legendOpen = window.innerWidth >= 900;

    // 1. Harita Başlat (Sivas sınırı tam sığacak; Türkiye için minZoom: 4)
    this.map = L.map("sivasLeafletMap", {
      center: this.DEFAULT_CENTER,
      zoom: this.DEFAULT_ZOOM,
      minZoom: 4,
      maxZoom: 18,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
      maxBoundsViscosity: 0.9,
      zoomControl: false,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
      dragging: true
    });

    // 2. Kesin Katman (Pane) Sıralaması (Alttan Üste) + Özel SVG Renderer'lar
    const paneDefs = [
      ["satelliteLabelsPane", 250, true],
      ["sivasMaskPane", 330, true],
      ["turkeyBackdropPane", 335, true],
      ["turkeySivasBasePane", 338, true],
      ["turkeyProvincesPane", 342, false],
      ["sivasDistrictPane", 345, false],
      ["sivasOuterHaloPane", 351, true],
      ["sivasOuterPane", 354, true],
      ["districtLabelPane", 420, true],
      ["turkeyLabelPane", 460, true]
    ];
    paneDefs.forEach(([name, zIndex, noPointer]) => {
      const p = this.map.createPane(name);
      p.style.zIndex = String(zIndex);
      if (noPointer) p.style.pointerEvents = "none";
    });

    this.renderers = {
      sivasMask: L.svg({ pane: "sivasMaskPane", padding: 0.5 }),
      turkeyBackdrop: L.svg({ pane: "turkeyBackdropPane", padding: 0.5 }),
      turkeySivasBase: L.svg({ pane: "turkeySivasBasePane", padding: 0.5 }),
      turkeyProvinces: L.svg({ pane: "turkeyProvincesPane", padding: 0.5 }),
      sivasDistrict: L.svg({ pane: "sivasDistrictPane", padding: 0.5 }),
      sivasOuterHalo: L.svg({ pane: "sivasOuterHaloPane", padding: 0.5 }),
      sivasOuter: L.svg({ pane: "sivasOuterPane", padding: 0.5 })
    };

    // 3. API Anahtarsız Ücretsiz Harita Altlıkları
    this.streetLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap katkıda bulunanlar",
      maxZoom: 19
    }).addTo(this.map);

    this.satelliteLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      attribution: "Tiles &copy; Esri",
      maxZoom: 18
    });

    this.satelliteLabelsLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", {
      pane: "satelliteLabelsPane",
      maxZoom: 18
    });

    // 4. Sivas dışı yumuşak maske, 17 ilçe sınırı, kalın bordo dış sınır & ilçe adları
    this.buildSivasMaskAndBorders();

    // 5. Türkiye 81 İl Katmanları (sadece Türkiye butonuna basınca açılır)
    this.buildTurkeyLayers();

    // 6. Sol Üst Zoom Kontrolleri
    L.control.zoom({ position: "topleft" }).addTo(this.map);

    // 7. Çok Renkli Donut Halka Kümeleme (MarkerClusterGroup)
    if (typeof L.markerClusterGroup === "function") {
      this.clusterGroup = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 46,
        spiderfyOnMaxZoom: true,
        spiderfyDistanceMultiplier: 1.5,
        zoomToBoundsOnClick: true,
        iconCreateFunction: (cluster) => this.createClusterIcon(cluster)
      });
      this.map.addLayer(this.clusterGroup);
    } else {
      this.clusterGroup = L.layerGroup().addTo(this.map);
    }

    // 8. Etkileşimli Lejant ve Boş İlçe Bildirimi
    this.ensureLegendAndNoticeDom();

    // 9. Filtreleri yükle, olayları bağla, pinleri ve lejantı çiz
    this.populateFilterOptions(true);
    this.bindControls();
    this.renderLegend();
    this.renderMarkersAndGrid();

    // Kaydedilmiş harita konumu, yakınlaştırma, altlık katman ve görünüm modunu geri yükle
    this._restoringView = true;
    const restored = this.restoreMapView();
    this.updateZoomLabelClass();

    this.map.on("zoomend", () => {
      this.updateZoomLabelClass();
      this.saveMapView();
    });
    this.map.on("moveend", () => this.saveMapView());

    window.addEventListener("resize", () => {
      if (!this.legendUserToggled) {
        this.legendOpen = window.innerWidth >= 900;
        this.applyLegendOpenState();
      }
      if (this.map && this.viewMode === "sivas") {
        this.map.invalidateSize(false);
      }
    });

    if (!restored && this.filters.monumentId !== "all") {
      setTimeout(() => this.focusMonument(this.filters.monumentId), 260);
    }

    setTimeout(() => {
      this._restoringView = false;
      this.invalidate();
    }, 220);
  },

  saveMapView() {
    if (!this.map || this._restoringView) return;
    try {
      const c = this.map.getCenter();
      const payload = {
        lat: Number(c.lat.toFixed(5)),
        lng: Number(c.lng.toFixed(5)),
        zoom: Number(this.map.getZoom().toFixed(2)),
        viewMode: this.viewMode,
        activeBaseLayer: this.activeBaseLayer
      };
      sessionStorage.setItem("sivas_leaflet_view", JSON.stringify(payload));
    } catch (_) {}
  },

  restoreMapView() {
    try {
      const raw = sessionStorage.getItem("sivas_leaflet_view");
      if (!raw) return false;
      const v = JSON.parse(raw);
      if (!v || !Number.isFinite(v.lat) || !Number.isFinite(v.lng) || !Number.isFinite(v.zoom)) return false;
      if (v.activeBaseLayer === "satellite" || v.activeBaseLayer === "street") {
        this.setLayer(v.activeBaseLayer);
      }
      if (v.viewMode === "turkey" && this.turkeyProvincesLayer) {
        this.showTurkeyView(true);
        this.map.setView([v.lat, v.lng], v.zoom, { animate: false });
      } else {
        this.map.setMaxBounds(this.sivasBounds ? this.sivasBounds.pad(0.16) : null);
        this.map.setView([v.lat, v.lng], v.zoom, { animate: false });
      }
      this.hasRestoredView = true;
      this.refreshVectorRenderers();
      return true;
    } catch (_) {
      return false;
    }
  },

  createClusterIcon(cluster) {
    const children = cluster.getAllChildMarkers();
    const count = children.length;
    const catCounts = {};
    children.forEach((marker) => {
      const cat = marker.options?.lfCategory || "diger";
      catCounts[cat] = (catCounts[cat] || 0) + 1;
    });

    const entries = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
    const size = count >= 20 ? 54 : count >= 10 ? 48 : 44;
    const cx = size / 2;
    const cy = size / 2;
    const breakdownTitle = entries
      .map(([cat, c]) => `${this.getCategoryMeta(cat).label}: ${c}`)
      .join(" • ");

    // Tek türden oluşan küme -> o türün düz renginde net küme balonu
    if (entries.length === 1) {
      const color = this.getCategoryMeta(entries[0][0]).color;
      return L.divIcon({
        html: `<div class="lf-cluster-single" style="background:${color};" title="${count} eser (${breakdownTitle})"><span>${count}</span></div>`,
        className: "lf-cluster-wrapper",
        iconSize: L.point(size, size)
      });
    }

    // Birden fazla eser türünden oluşan küme -> Orantılı çok renkli SVG donut halkası
    const strokeW = size >= 54 ? 7.2 : 6.4;
    const r = (size - strokeW - 3) / 2;
    const C = 2 * Math.PI * r;
    const gap = entries.length > 1 ? Math.min(1.6, C * 0.012) : 0;
    let offset = 0;

    const segments = entries.map(([cat, c]) => {
      const rawLen = (c / count) * C;
      const segLen = Math.max(2, rawLen - gap);
      const color = this.getCategoryMeta(cat).color;
      const circle = `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${strokeW}" stroke-dasharray="${segLen.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />`;
      offset += rawLen;
      return circle;
    }).join("");

    const innerR = Math.max(10, r - strokeW / 2 + 0.4);
    const fontSize = count >= 20 ? 15 : 13.5;

    const svg = `
      <div class="lf-cluster-donut" title="${count} eser (${breakdownTitle})">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="${count} eserlik küme">
          <circle cx="${cx}" cy="${cy}" r="${(r + strokeW / 2).toFixed(2)}" fill="#FFFFFF" />
          ${segments}
          <circle cx="${cx}" cy="${cy}" r="${innerR.toFixed(2)}" fill="#FFFFFF" />
          <text x="${cx}" y="${cy}" dy="0.35em" text-anchor="middle" font-size="${fontSize}" font-weight="800" fill="#0F172A" font-family="'Plus Jakarta Sans', sans-serif">${count}</text>
        </svg>
      </div>
    `;

    return L.divIcon({
      html: svg,
      className: "lf-cluster-wrapper",
      iconSize: L.point(size, size)
    });
  },

  computeFeatureCentroid(feature) {
    const geom = feature?.geometry;
    if (!geom) return [39.72, 37.05];
    let ring = [];
    if (geom.type === "Polygon") {
      ring = geom.coordinates[0] || [];
    } else if (geom.type === "MultiPolygon") {
      // En geniş poligonu seç
      let bestLen = 0;
      geom.coordinates.forEach((poly) => {
        if ((poly[0] || []).length > bestLen) {
          bestLen = poly[0].length;
          ring = poly[0];
        }
      });
    }
    if (!ring.length) return [39.72, 37.05];

    // Shoelace formülü ile ağırlık merkezi (daha dengeli etiket yerleşimi)
    let area2 = 0, cx = 0, cy = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const x0 = ring[j][0], y0 = ring[j][1];
      const x1 = ring[i][0], y1 = ring[i][1];
      const cross = x0 * y1 - x1 * y0;
      area2 += cross;
      cx += (x0 + x1) * cross;
      cy += (y0 + y1) * cross;
    }
    if (Math.abs(area2) > 1e-9) {
      return [cy / (3 * area2), cx / (3 * area2)];
    }

    // Yedek: sınır kutusu merkezi
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    ring.forEach(([lon, lat]) => {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
    });
    return [(minLat + maxLat) / 2, (minLon + maxLon) / 2];
  },

  buildSivasMaskAndBorders() {
    if (!this.map || !window.SIVAS_OUTER_GEOJSON) return;

    const geom = window.SIVAS_OUTER_GEOJSON.geometry;
    let outerRingLonLat = [];
    if (geom.type === "Polygon") {
      outerRingLonLat = geom.coordinates[0];
    } else if (geom.type === "MultiPolygon") {
      outerRingLonLat = geom.coordinates[0][0];
    }
    const sivasHole = outerRingLonLat.map(([lon, lat]) => [lat, lon]);

    // (2) Sivas dışı yumuşak soluklaştırılmış ters maske (Türkiye bağlamı hafifçe hissedilir)
    const worldRing = [[-85, -180], [-85, 180], [85, 180], [85, -180], [-85, -180]];
    this.maskLayer = L.polygon([worldRing, sivasHole], {
      pane: "sivasMaskPane",
      renderer: this.renderers.sivasMask,
      stroke: false,
      fillColor: "#E2E8F0",
      fillOpacity: 0.72,
      fillRule: "evenodd",
      interactive: false
    }).addTo(this.map);

    // (3) 17 İlçe Sınırları (#64748B, 1.2px, opaklık 0.8, kesintisiz ince çizgi, şeffaf dolgu)
    this.districtLayersByName = {};
    if (window.SIVAS_DISTRICTS_GEOJSON) {
      this.districtsBorderLayer = L.geoJSON(window.SIVAS_DISTRICTS_GEOJSON, {
        pane: "sivasDistrictPane",
        renderer: this.renderers.sivasDistrict,
        style: (feature) => this.getDistrictBorderStyle(feature),
        onEachFeature: (feature, layer) => {
          const distName = feature.properties?.name || "";
          if (distName) this.districtLayersByName[distName] = layer;

          layer.on("mouseover", () => {
            if (this.viewMode !== "sivas") return;
            const isSel = this.filters.district === distName;
            layer.setStyle({
              color: "#B51232",
              weight: isSel ? 2.4 : 1.9,
              opacity: 0.95,
              fillColor: "#B51232",
              fillOpacity: isSel ? 0.14 : 0.08
            });
          });
          layer.on("mouseout", () => {
            if (this.viewMode !== "sivas") return;
            layer.setStyle(this.getDistrictBorderStyle(feature));
          });
          layer.on("click", (ev) => {
            if (this.viewMode !== "sivas") return;
            L.DomEvent.stopPropagation(ev);
            if (!distName) return;
            this.selectDistrictFromMap(distName, layer);
          });
        }
      }).addTo(this.map);

      // (5) 17 İlçe Adı Etiketleri (Üstte okunaklı, koyu lacivert + beyaz hale)
      this.buildDistrictLabels();
    }

    // (4) Sivas İl Dış Sınırı — Beyaz dış kontur + kalın bordo çizgi (#B51232, 4px)
    this.outerHaloLayer = L.geoJSON(window.SIVAS_OUTER_GEOJSON, {
      pane: "sivasOuterHaloPane",
      renderer: this.renderers.sivasOuterHalo,
      interactive: false,
      style: {
        color: "#FFFFFF",
        weight: 8,
        opacity: 0.9,
        lineJoin: "round",
        lineCap: "round",
        fillOpacity: 0
      }
    }).addTo(this.map);

    this.outerBorderLayer = L.geoJSON(window.SIVAS_OUTER_GEOJSON, {
      pane: "sivasOuterPane",
      renderer: this.renderers.sivasOuter,
      interactive: false,
      style: {
        color: "#B51232",
        weight: 4,
        opacity: 1,
        lineJoin: "round",
        lineCap: "round",
        fillColor: "#B51232",
        fillOpacity: 0.04
      }
    }).addTo(this.map);

    // İlk açılışta Sivas sınırını maksimum ferahlıkla ekrana oturt
    this.sivasBounds = this.outerBorderLayer.getBounds();
    this.map.fitBounds(this.sivasBounds, { padding: [14, 14] });
    this.map.setMaxBounds(this.sivasBounds.pad(0.16));
    this.refreshVectorRenderers();
  },

  refreshVectorRenderers() {
    if (!this.renderers) return;
    Object.values(this.renderers).forEach((r) => {
      try {
        if (r && r._map && typeof r._update === "function") {
          if (typeof r._reset === "function") r._reset();
          r._update();
        }
      } catch (_) {}
    });
  },

  buildDistrictLabels() {
    if (!this.map || !window.SIVAS_DISTRICTS_GEOJSON) return;
    if (this.districtLabelGroup) {
      this.map.removeLayer(this.districtLabelGroup);
    }
    this.districtLabelGroup = L.layerGroup();

    // Küçük komşu ilçelerin ve küme balonlarının çakışmasını önlemek için mikro konum düzeltmeleri
    const labelOffsets = {
      "Merkez": [0.16, -0.09],
      "Divriği": [0.09, -0.11],
      "Kangal": [-0.02, -0.12],
      "Gürün": [0.03, -0.14],
      "Akıncılar": [-0.03, -0.01],
      "Gölova": [0.02, 0.03],
      "Suşehri": [0.03, -0.02],
      "Ulaş": [-0.03, 0.04],
      "Altınyayla": [-0.05, 0.02]
    };
    const minorAtPhoneZoom = new Set(["Akıncılar", "Gölova", "Doğanşar", "Ulaş", "Altınyayla", "İmranlı", "Hafik"]);

    const mons = window.SIVAS_MONUMENTS || [];
    const distCounts = {};
    mons.forEach((m) => {
      const d = m.district || "";
      distCounts[d] = (distCounts[d] || 0) + 1;
    });

    (window.SIVAS_DISTRICTS_GEOJSON.features || []).forEach((feature) => {
      const name = feature.properties?.name || "";
      if (!name) return;
      const base = this.computeFeatureCentroid(feature);
      const off = labelOffsets[name] || [0, 0];
      const count = distCounts[name] || 0;
      const isMinor = minorAtPhoneZoom.has(name);
      const labelHtml = `<span class="lf-district-label${count === 0 ? " is-empty" : ""}${name === "Merkez" ? " is-merkez" : ""}${isMinor ? " is-minor-dist" : ""}">${name}</span>`;
      const marker = L.marker([base[0] + off[0], base[1] + off[1]], {
        pane: "districtLabelPane",
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: "lf-district-label-wrap",
          html: labelHtml,
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        })
      });
      this.districtLabelGroup.addLayer(marker);
    });

    this.districtLabelGroup.addTo(this.map);
  },

  selectDistrictFromMap(distName, layer) {
    this.filters.district = distName;
    this.filters.monumentId = "all";
    this.map?.closePopup();
    this.populateFilterOptions();
    this.persistFilters();
    this.refreshDistrictStyles();
    this.renderLegend();
    this.renderMarkersAndGrid();

    if (layer && typeof layer.getBounds === "function") {
      this.map.flyToBounds(layer.getBounds(), { padding: [46, 46], maxZoom: 12.5, duration: 0.65 });
    }
    this.updateEmptyDistrictNotice();
  },

  refreshDistrictStyles() {
    if (!this.districtsBorderLayer) return;
    this.districtsBorderLayer.setStyle((feature) => this.getDistrictBorderStyle(feature));
  },

  getDistrictBorderStyle(feature) {
    const name = feature?.properties?.name || "";
    const isSel = this.filters.district !== "all" &&
      name.toLocaleLowerCase("tr") === this.filters.district.toLocaleLowerCase("tr");
    const isSat = this.activeBaseLayer === "satellite";

    if (isSel) {
      return {
        color: isSat ? "#FDE68A" : "#B51232",
        weight: 2.3,
        opacity: 1,
        dashArray: null,
        fillColor: isSat ? "#FDE68A" : "#B51232",
        fillOpacity: isSat ? 0.14 : 0.1
      };
    }

    if (isSat) {
      return {
        color: "#E2E8F0",
        weight: 1.2,
        opacity: 0.78,
        dashArray: null,
        fillOpacity: 0
      };
    }

    return {
      color: "#64748B",
      weight: 1.2,
      opacity: 0.8,
      dashArray: null,
      fillOpacity: 0
    };
  },

  updateZoomLabelClass() {
    const el = document.getElementById("sivasLeafletMap");
    if (!el || !this.map) return;
    const z = this.map.getZoom();
    el.classList.toggle("lf-zoom-tiny", z < 7.6);
    el.classList.toggle("lf-zoom-low", z < 8.5);
    el.classList.toggle("lf-zoom-mid", z >= 8.5 && z < 11.2);
    el.classList.toggle("lf-zoom-high", z >= 11.2 && z < 13.5);
    el.classList.toggle("lf-zoom-close", z >= 13.5);
    el.classList.toggle("lf-mode-sat", this.activeBaseLayer === "satellite");
  },

  isSivasFeature(feature) {
    const num = Number(feature?.properties?.number);
    const name = String(feature?.properties?.name || "").toLocaleLowerCase("tr");
    return num === 58 || name === "sivas";
  },

  getTurkeyBackdropStyle() {
    if (this.activeBaseLayer === "satellite") {
      return { stroke: false, fillColor: "#7DD3FC", fillOpacity: 0.42 };
    }
    return { stroke: false, fillColor: "#C9E7F7", fillOpacity: 1 };
  },

  getTurkeyProvinceStyle(feature) {
    const isSat = this.activeBaseLayer === "satellite";
    if (this.isSivasFeature(feature)) {
      return {
        color: "#B51232",
        weight: isSat ? 3.2 : 2.8,
        opacity: 1,
        fillColor: "#B51232",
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
      fillOpacity: isSat ? 0.5 : 1
    };
  },

  buildTurkeyLayers() {
    if (!this.map || !window.TURKEY_PROVINCES_GEOJSON) return;

    this.turkeyBackdropLayer = L.rectangle([[-85, -180], [85, 180]], {
      pane: "turkeyBackdropPane",
      renderer: this.renderers.turkeyBackdrop,
      interactive: false,
      ...this.getTurkeyBackdropStyle()
    });

    const sivasFeature = (window.TURKEY_PROVINCES_GEOJSON.features || []).find((f) => this.isSivasFeature(f));
    if (sivasFeature) {
      this.turkeySivasBaseLayer = L.geoJSON(sivasFeature, {
        pane: "turkeySivasBasePane",
        renderer: this.renderers.turkeySivasBase,
        interactive: false,
        style: { stroke: false, fillColor: "#FFF5F5", fillOpacity: 1 }
      });
    }

    this.turkeyProvincesLayer = L.geoJSON(window.TURKEY_PROVINCES_GEOJSON, {
      pane: "turkeyProvincesPane",
      renderer: this.renderers.turkeyProvinces,
      style: (feature) => this.getTurkeyProvinceStyle(feature),
      onEachFeature: (feature, layer) => {
        if (!this.isSivasFeature(feature)) return;
        this.turkeySivasPolyLayer = layer;
        layer.on("mouseover", () => {
          layer.setStyle({ fillOpacity: this.activeBaseLayer === "satellite" ? 0.5 : 0.48, weight: 3.4 });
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
    const legendEl = document.getElementById("lfLegendPanel");
    if (legendEl) legendEl.style.display = this.viewMode === "turkey" ? "none" : "";
    const noticeEl = document.getElementById("lfDistrictEmptyNotice");
    if (noticeEl && this.viewMode === "turkey") noticeEl.hidden = true;
  },

  showTurkeyView(skipFly = false) {
    if (!this.map || !this.turkeyProvincesLayer) return;
    this.viewMode = "turkey";
    this.updateViewToggleUI();

    this.map.closePopup();
    if (this.clusterGroup && this.map.hasLayer(this.clusterGroup)) this.map.removeLayer(this.clusterGroup);
    if (this.maskLayer && this.map.hasLayer(this.maskLayer)) this.map.removeLayer(this.maskLayer);
    if (this.districtsBorderLayer && this.map.hasLayer(this.districtsBorderLayer)) this.map.removeLayer(this.districtsBorderLayer);
    if (this.outerHaloLayer && this.map.hasLayer(this.outerHaloLayer)) this.map.removeLayer(this.outerHaloLayer);
    if (this.outerBorderLayer && this.map.hasLayer(this.outerBorderLayer)) this.map.removeLayer(this.outerBorderLayer);
    if (this.districtLabelGroup && this.map.hasLayer(this.districtLabelGroup)) this.map.removeLayer(this.districtLabelGroup);
    if (this.satelliteLabelsLayer && this.map.hasLayer(this.satelliteLabelsLayer)) this.map.removeLayer(this.satelliteLabelsLayer);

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
    if (this.turkeySivasLabel && !this.map.hasLayer(this.turkeySivasLabel)) this.turkeySivasLabel.addTo(this.map);

    this.map.setMaxBounds(null);
    this.map.setMinZoom(4);
    this.refreshVectorRenderers();
    if (skipFly) {
      if (this.turkeyBounds) this.map.setMaxBounds(this.turkeyBounds.pad(0.25));
      return;
    }
    this.map.flyToBounds(this.turkeyBounds, { padding: [24, 24], duration: 0.7 });
    this.map.once("moveend", () => {
      if (this.viewMode === "turkey" && this.turkeyBounds) {
        this.map.setMaxBounds(this.turkeyBounds.pad(0.25));
        this.refreshVectorRenderers();
        this.saveMapView();
      }
    });
  },

  showSivasView(skipFly = false) {
    if (!this.map) return;
    this.viewMode = "sivas";
    this.updateViewToggleUI();

    if (this.turkeyBackdropLayer && this.map.hasLayer(this.turkeyBackdropLayer)) this.map.removeLayer(this.turkeyBackdropLayer);
    if (this.turkeySivasBaseLayer && this.map.hasLayer(this.turkeySivasBaseLayer)) this.map.removeLayer(this.turkeySivasBaseLayer);
    if (this.turkeyProvincesLayer && this.map.hasLayer(this.turkeyProvincesLayer)) this.map.removeLayer(this.turkeyProvincesLayer);
    if (this.turkeySivasLabel && this.map.hasLayer(this.turkeySivasLabel)) this.map.removeLayer(this.turkeySivasLabel);

    if (this.maskLayer && !this.map.hasLayer(this.maskLayer)) this.maskLayer.addTo(this.map);
    if (this.districtsBorderLayer && !this.map.hasLayer(this.districtsBorderLayer)) this.districtsBorderLayer.addTo(this.map);
    if (this.outerHaloLayer && !this.map.hasLayer(this.outerHaloLayer)) this.outerHaloLayer.addTo(this.map);
    if (this.outerBorderLayer && !this.map.hasLayer(this.outerBorderLayer)) this.outerBorderLayer.addTo(this.map);
    if (this.districtLabelGroup && !this.map.hasLayer(this.districtLabelGroup)) this.districtLabelGroup.addTo(this.map);
    if (this.activeBaseLayer === "satellite" && this.satelliteLabelsLayer && !this.map.hasLayer(this.satelliteLabelsLayer)) {
      this.satelliteLabelsLayer.addTo(this.map);
    }
    if (this.clusterGroup && !this.map.hasLayer(this.clusterGroup)) this.clusterGroup.addTo(this.map);

    this.refreshDistrictStyles();
    this.updateEmptyDistrictNotice();

    if (skipFly) {
      if (this.sivasBounds) this.map.setMaxBounds(this.sivasBounds.pad(0.16));
      this.refreshVectorRenderers();
      return;
    }

    this.map.setMaxBounds(null);
    this.refreshVectorRenderers();
    if (this.sivasBounds) {
      this.map.flyToBounds(this.sivasBounds, { padding: [14, 14], duration: 0.7 });
      this.map.once("moveend", () => {
        if (this.viewMode === "sivas" && this.sivasBounds) {
          this.map.setMaxBounds(this.sivasBounds.pad(0.16));
          this.refreshVectorRenderers();
          this.saveMapView();
        }
      });
    } else {
      this.map.setView(this.DEFAULT_CENTER, this.DEFAULT_ZOOM, { animate: true });
    }
  },

  invalidate() {
    if (!this.initialized) {
      this.init();
      return;
    }
    if (!this.map) return;
    this.map.invalidateSize(true);
    if (this.hasRestoredView) {
      this.hasRestoredView = false;
      this.refreshVectorRenderers();
      this.updateZoomLabelClass();
      return;
    }
    if (this.viewMode === "turkey" && this.turkeyBounds) {
      this.map.setMaxBounds(null);
      this.map.fitBounds(this.turkeyBounds, { padding: [24, 24] });
      this.map.setMaxBounds(this.turkeyBounds.pad(0.25));
    } else if (this.sivasBounds && this.filters.district === "all") {
      this.map.fitBounds(this.sivasBounds, { padding: [14, 14] });
    }
    this.refreshVectorRenderers();
    this.updateZoomLabelClass();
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
      this.maskLayer?.setStyle({ fillColor: "#0F172A", fillOpacity: 0.76 });
    } else {
      if (this.map.hasLayer(this.satelliteLayer)) this.map.removeLayer(this.satelliteLayer);
      if (this.map.hasLayer(this.satelliteLabelsLayer)) this.map.removeLayer(this.satelliteLabelsLayer);
      if (!this.map.hasLayer(this.streetLayer)) this.streetLayer.addTo(this.map);
      this.maskLayer?.setStyle({ fillColor: "#E2E8F0", fillOpacity: 0.74 });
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

    this.refreshDistrictStyles();
    this.updateZoomLabelClass();
    document.getElementById("lfBtnMapLayer")?.classList.toggle("active", mode === "street");
    document.getElementById("lfBtnSatLayer")?.classList.toggle("active", mode === "satellite");
    this.saveMapView();
  },

  ensureLegendAndNoticeDom() {
    const shell = document.querySelector(".lf-map-shell");
    if (!shell) return;

    if (!document.getElementById("lfDistrictEmptyNotice")) {
      const notice = document.createElement("div");
      notice.id = "lfDistrictEmptyNotice";
      notice.className = "lf-district-empty-notice";
      notice.hidden = true;
      notice.setAttribute("role", "status");
      notice.innerHTML = `
        <div class="lf-den-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="2"/><path d="M12 8v5M12 16.5h.01" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
        </div>
        <div class="lf-den-text">
          <strong id="lfDistrictEmptyTitle">İlçe Bilgisi</strong>
          <span>Bu ilçede atlas kapsamına alınmış tarihî eser bulunmamaktadır.</span>
        </div>
        <button type="button" class="lf-den-reset" id="lfDistrictEmptyResetBtn">Tüm Sivas</button>
      `;
      shell.appendChild(notice);
      notice.querySelector("#lfDistrictEmptyResetBtn")?.addEventListener("click", () => {
        this.clearDistrictOnly();
      });
    }

    if (!document.getElementById("lfLegendPanel")) {
      const legend = document.createElement("aside");
      legend.id = "lfLegendPanel";
      legend.className = "lf-legend-panel";
      legend.setAttribute("aria-label", "Eser Türleri Lejantı ve Filtresi");
      legend.innerHTML = `
        <button type="button" class="lf-legend-toggle" id="lfLegendToggleBtn" aria-expanded="true">
          <span class="lf-legend-title">Eser Türleri</span>
          <span class="lf-legend-badge" id="lfLegendActiveBadge" hidden>0</span>
          <svg class="lf-legend-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <div class="lf-legend-body" id="lfLegendBody">
          <div class="lf-legend-list" id="lfLegendList"></div>
          <div class="lf-legend-actions">
            <button type="button" class="lf-legend-all-btn" id="lfLegendShowAllBtn">Tümünü Göster</button>
          </div>
          <div class="lf-legend-lines">
            <div class="lf-legend-line-row">
              <span class="lf-line-sample lf-line-province"></span>
              <span>Kalın bordo çizgi → Sivas İl Sınırı</span>
            </div>
            <div class="lf-legend-line-row">
              <span class="lf-line-sample lf-line-district"></span>
              <span>İnce gri çizgi → İlçe Sınırı</span>
            </div>
          </div>
        </div>
      `;
      shell.appendChild(legend);

      legend.querySelector("#lfLegendToggleBtn")?.addEventListener("click", () => {
        this.legendUserToggled = true;
        this.legendOpen = !this.legendOpen;
        this.applyLegendOpenState();
      });

      legend.querySelector("#lfLegendShowAllBtn")?.addEventListener("click", () => {
        this.selectedTypes.clear();
        this.filters.type = "all";
        this.filters.monumentId = "all";
        this.populateFilterOptions();
        this.persistFilters();
        this.renderLegend();
        this.renderMarkersAndGrid();
      });
    }

    this.applyLegendOpenState();
  },

  applyLegendOpenState() {
    const panel = document.getElementById("lfLegendPanel");
    const btn = document.getElementById("lfLegendToggleBtn");
    if (!panel || !btn) return;
    panel.classList.toggle("is-collapsed", !this.legendOpen);
    btn.setAttribute("aria-expanded", String(this.legendOpen));
  },

  renderLegend() {
    const listEl = document.getElementById("lfLegendList");
    const badgeEl = document.getElementById("lfLegendActiveBadge");
    const allBtn = document.getElementById("lfLegendShowAllBtn");
    if (!listEl) return;

    const mons = window.SIVAS_MONUMENTS || [];
    const distMatches = mons.filter((m) =>
      this.filters.district === "all" ||
      (m.district || "").toLocaleLowerCase("tr") === this.filters.district.toLocaleLowerCase("tr")
    );

    const counts = {};
    distMatches.forEach((m) => {
      const key = this.getPrimaryCategory(m);
      counts[key] = (counts[key] || 0) + 1;
    });

    const activeCount = this.selectedTypes.size;
    if (badgeEl) {
      badgeEl.hidden = activeCount === 0;
      badgeEl.textContent = `${activeCount} seçili`;
    }
    if (allBtn) {
      allBtn.classList.toggle("is-active", activeCount === 0);
      allBtn.textContent = `Tümünü Göster (${distMatches.length})`;
    }

    listEl.innerHTML = this.CATEGORY_ORDER.map((catKey) => {
      const meta = this.getCategoryMeta(catKey);
      const count = counts[catKey] || 0;
      const isActive = this.selectedTypes.has(catKey);
      const isDim = activeCount > 0 && !isActive;
      return `
        <button type="button"
          class="lf-legend-item${isActive ? " is-selected" : ""}${isDim ? " is-dim" : ""}${count === 0 ? " is-zero" : ""}"
          data-cat="${catKey}"
          aria-pressed="${isActive ? "true" : "false"}">
          <span class="lf-legend-chip" style="background:${meta.color};">${this.getSvgIcon(catKey, 13)}</span>
          <span class="lf-legend-label">${meta.label}</span>
          <span class="lf-legend-count">${count}</span>
        </button>
      `;
    }).join("");

    listEl.querySelectorAll(".lf-legend-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = btn.getAttribute("data-cat");
        if (!cat) return;
        if (this.selectedTypes.has(cat)) {
          this.selectedTypes.delete(cat);
        } else {
          this.selectedTypes.add(cat);
        }
        this.syncTypeFilterFromSelection();
        this.filters.monumentId = "all";
        this.map?.closePopup();
        this.populateFilterOptions();
        this.persistFilters();
        this.renderLegend();
        this.renderMarkersAndGrid();
      });
    });
  },

  syncTypeFilterFromSelection() {
    if (this.selectedTypes.size === 0) {
      this.filters.type = "all";
    } else if (this.selectedTypes.size === 1) {
      this.filters.type = Array.from(this.selectedTypes)[0];
    } else {
      this.filters.type = "__multi__";
    }
  },

  clearDistrictOnly() {
    this.filters.district = "all";
    this.filters.monumentId = "all";
    this.populateFilterOptions();
    this.persistFilters();
    this.refreshDistrictStyles();
    this.renderLegend();
    this.renderMarkersAndGrid();
    this.updateEmptyDistrictNotice();
    this.showSivasView(false);
  },

  updateEmptyDistrictNotice() {
    const notice = document.getElementById("lfDistrictEmptyNotice");
    const titleEl = document.getElementById("lfDistrictEmptyTitle");
    if (!notice) return;

    if (this.viewMode === "turkey" || this.filters.district === "all") {
      notice.hidden = true;
      return;
    }

    const mons = window.SIVAS_MONUMENTS || [];
    const distCount = mons.filter((m) =>
      (m.district || "").toLocaleLowerCase("tr") === this.filters.district.toLocaleLowerCase("tr")
    ).length;

    if (distCount === 0) {
      if (titleEl) titleEl.textContent = `${this.filters.district} İlçesi`;
      notice.hidden = false;
    } else {
      notice.hidden = true;
    }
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

    if (readFromDom) {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem("sivas_ui_filters_v1") || "{}"); } catch (_) {}
      if (saved.lfFilterDistrict) this.filters.district = saved.lfFilterDistrict;
      if (Array.isArray(saved.lfSelectedTypes) && saved.lfSelectedTypes.length) {
        this.selectedTypes = new Set(saved.lfSelectedTypes.filter((k) => this.CATEGORY_META[k]));
        this.syncTypeFilterFromSelection();
      } else if (saved.lfFilterType && saved.lfFilterType !== "all") {
        const mapped = saved.lfFilterType === "idari" ? "diger" : saved.lfFilterType;
        if (this.CATEGORY_META[mapped]) {
          this.selectedTypes = new Set([mapped]);
          this.filters.type = mapped;
        }
      }
      if (saved.lfFilterMonument) this.filters.monumentId = saved.lfFilterMonument;
    }

    // 1. İlçe Seçimi
    if (distSel) {
      const districts = this.getDistrictList();
      if (this.filters.district !== "all" && !districts.includes(this.filters.district)) {
        this.filters.district = "all";
      }
      distSel.innerHTML = `<option value="all">Tümü (${districts.length} İlçe)</option>` +
        districts.map((d) => `<option value="${d}">${d}</option>`).join("");
      distSel.value = this.filters.district;
    }

    // Seçili ilçeye göre kategori sayıları
    const distMatches = mons.filter((m) =>
      this.filters.district === "all" ||
      (m.district || "").toLocaleLowerCase("tr") === this.filters.district.toLocaleLowerCase("tr")
    );

    // 2. Eser Türü Seçimi (12 kategori + çoklu seçim senkronu)
    if (typeSel) {
      const counts = {};
      distMatches.forEach((m) => {
        const key = this.getPrimaryCategory(m);
        counts[key] = (counts[key] || 0) + 1;
      });
      const multiOpt = this.selectedTypes.size >= 2
        ? `<option value="__multi__">Çoklu Seçim (${this.selectedTypes.size} tür)</option>`
        : "";
      const options = this.CATEGORY_ORDER.map((key) => {
        const meta = this.getCategoryMeta(key);
        return `<option value="${key}">${meta.label} (${counts[key] || 0})</option>`;
      }).join("");
      typeSel.innerHTML = `<option value="all">Tüm Eser Türleri (${distMatches.length})</option>${multiOpt}${options}`;
      if (this.selectedTypes.size >= 2) {
        typeSel.value = "__multi__";
      } else if (this.selectedTypes.size === 1) {
        typeSel.value = Array.from(this.selectedTypes)[0];
      } else {
        typeSel.value = "all";
      }
    }

    // 3. Tarihî Eser Seçimi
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
      snap.lfFilterType = this.selectedTypes.size === 1 ? Array.from(this.selectedTypes)[0] : "all";
      snap.lfSelectedTypes = Array.from(this.selectedTypes);
      snap.lfFilterMonument = this.filters.monumentId;
      localStorage.setItem(key, JSON.stringify(snap));
    } catch (_) {}
  },

  clearFilters() {
    this.filters.district = "all";
    this.filters.type = "all";
    this.filters.monumentId = "all";
    this.selectedTypes.clear();
    this.map?.closePopup();
    this.populateFilterOptions();
    this.persistFilters();
    this.refreshDistrictStyles();
    this.renderLegend();
    this.renderMarkersAndGrid();
    this.updateEmptyDistrictNotice();
    this.showSivasView(false);
  },

  updateSelectedMarkerVisual(selectedId) {
    Object.entries(this.markersById).forEach(([id, entry]) => {
      const isSel = selectedId !== "all" && id === selectedId;
      entry.marker.setIcon(this.createPinIcon(entry.mon, isSel));
      if (typeof entry.marker.setZIndexOffset === "function") {
        entry.marker.setZIndexOffset(isSel ? 1000 : 0);
      }
    });
  },

  focusMonument(monId) {
    const entry = this.markersById[monId];
    if (!entry || !this.map) return;
    const { marker, mon } = entry;
    const lat = Number(mon.lat) || 39.7483;
    const lng = Number(mon.lng ?? mon.lon) || 37.0142;

    if (this.viewMode === "turkey") this.showSivasView(true);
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
      this.map.flyTo([lat, lng], 15, { duration: 0.72 });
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
      this.filters.monumentId = "all";
      this.populateFilterOptions();
      this.persistFilters();
      this.map?.closePopup();
      this.refreshDistrictStyles();
      this.renderLegend();
      this.renderMarkersAndGrid();
      this.updateEmptyDistrictNotice();

      if (this.viewMode === "turkey" && e.target.value !== "all") {
        this.showSivasView(true);
      }
      if (this.viewMode === "sivas") {
        if (this.filters.district === "all") {
          this.showSivasView(false);
        } else {
          const distLayer = this.districtLayersByName[this.filters.district];
          if (distLayer && typeof distLayer.getBounds === "function") {
            this.map.flyToBounds(distLayer.getBounds(), { padding: [46, 46], maxZoom: 12.5, duration: 0.65 });
          } else {
            this.fitFilteredBounds();
          }
        }
      }
    });

    typeSel?.addEventListener("change", (e) => {
      const val = e.target.value;
      if (val === "all") {
        this.selectedTypes.clear();
        this.filters.type = "all";
      } else if (val !== "__multi__") {
        this.selectedTypes = new Set([val]);
        this.filters.type = val;
      }
      this.filters.monumentId = "all";
      this.populateFilterOptions();
      this.persistFilters();
      this.map?.closePopup();
      this.renderLegend();
      this.renderMarkersAndGrid();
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
      const cat = this.getPrimaryCategory(m);
      const matchType =
        this.selectedTypes.size === 0 ||
        this.selectedTypes.has(cat);
      return matchDist && matchType;
    });
  },

  createPinIcon(mon, isSelected = false) {
    const cat = this.getPrimaryCategory(mon);
    const meta = this.getCategoryMeta(cat);
    const stroke = isSelected ? "#FDE68A" : "#FFFFFF";
    const strokeW = isSelected ? "2.8" : "2.1";
    const html = `
      <div class="lf-pin-inner${isSelected ? " is-selected" : ""}" style="--pin-color:${meta.color};">
        <svg class="lf-pin-svg" width="34" height="44" viewBox="0 0 34 44" aria-hidden="true">
          <path d="M17 1.5C8.44 1.5 1.5 8.44 1.5 17c0 10.65 13.05 22.85 14.55 24.22a1.4 1.4 0 0 0 1.9 0C19.45 39.85 32.5 27.65 32.5 17 32.5 8.44 25.56 1.5 17 1.5z" fill="${meta.color}" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"/>
          <g transform="translate(8, 7.5) scale(0.75)" color="#FFFFFF">${meta.svg}</g>
        </svg>
      </div>
    `;
    return L.divIcon({
      className: "lf-pin-icon",
      html,
      iconSize: [34, 44],
      iconAnchor: [17, 43],
      popupAnchor: [0, -38]
    });
  },

  buildPopupHtml(mon) {
    const imgSrc = mon.id === "cifte-minareli-medrese"
      ? "assets/images/cifte_minareli_3d.jpg"
      : (mon.thumbnail || this.FALLBACK_SVG);
    const cat = this.getPrimaryCategory(mon);
    const meta = this.getCategoryMeta(cat);
    const secondary = this.getSecondaryLabels(mon);
    const summary =
      mon.digitalTablet?.architecturalFeatures ||
      (mon.writtenHistory ? mon.writtenHistory.slice(0, 115) + "..." : "Sivas tarihî ve kültürel miras yapısı.");

    const secondaryHtml = secondary.map((lbl) =>
      `<span class="lf-cat-badge is-secondary">${lbl}</span>`
    ).join("");

    return `
      <div class="lf-popup-card">
        <div class="lf-popup-img-wrap">
          <img src="${imgSrc}" alt="${mon.name}" onerror="this.onerror=null;this.src='${this.FALLBACK_SVG}'" />
          <span class="lf-popup-period">${mon.period || "1900 Öncesi"}</span>
        </div>
        <div class="lf-popup-body">
          <div class="lf-popup-badges">
            <span class="lf-cat-badge" style="background:${meta.color};">${this.getSvgIcon(cat, 11)} ${meta.label}</span>
            ${secondaryHtml}
          </div>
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

    const countBadge = document.getElementById("lfResultCount");
    if (countBadge) countBadge.textContent = `${list.length} eser`;

    this.markersById = {};
    if (this.clusterGroup) {
      this.clusterGroup.clearLayers();
      const markers = list.map((mon) => {
        const lat = Number(mon.lat) || 39.7483;
        const lng = Number(mon.lng ?? mon.lon) || 37.0142;
        const cat = this.getPrimaryCategory(mon);
        const meta = this.getCategoryMeta(cat);
        const isSelected = this.filters.monumentId !== "all" && this.filters.monumentId === mon.id;
        const marker = L.marker([lat, lng], {
          icon: this.createPinIcon(mon, isSelected),
          lfCategory: cat,
          zIndexOffset: isSelected ? 1000 : 0
        });
        this.markersById[mon.id] = { marker, mon };

        marker.bindTooltip(
          `<strong>${mon.name}</strong><br><span style="color:${meta.color};font-weight:700;">${meta.label}</span> <span style="color:#64748B;">• ${mon.district || "Sivas"}</span>`,
          {
            direction: "top",
            offset: [0, -39],
            className: "lf-hover-tooltip"
          }
        );

        marker.bindPopup(this.buildPopupHtml(mon), {
          maxWidth: 320,
          minWidth: 280,
          closeButton: true,
          autoPanPaddingTopLeft: [24, 132],
          autoPanPaddingBottomRight: [24, 48],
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

    this.updateEmptyDistrictNotice();
    this.renderCatalogGrid(list);
  },

  fitFilteredBounds() {
    if (!this.map) return;
    const list = this.getFilteredMonuments();
    if (this.filters.district === "all") {
      this.resetView();
      return;
    }
    if (list.length === 0) {
      const distLayer = this.districtLayersByName[this.filters.district];
      if (distLayer && typeof distLayer.getBounds === "function") {
        this.map.flyToBounds(distLayer.getBounds(), { padding: [46, 46], maxZoom: 12.5, duration: 0.65 });
      }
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
      const emptyMsg = this.filters.district !== "all" && this.selectedTypes.size === 0
        ? "Bu ilçede atlas kapsamına alınmış tarihî eser bulunmamaktadır."
        : "Seçilen filtrelere uygun tarihî eser bulunamadı.";
      grid.innerHTML = `<div class="lf-grid-empty"><i class="fa-solid fa-magnifying-glass"></i><p>${emptyMsg}</p></div>`;
      return;
    }

    grid.innerHTML = list
      .map((m) => {
        const imgSrc = m.id === "cifte-minareli-medrese"
          ? "assets/images/cifte_minareli_3d.jpg"
          : (m.thumbnail || this.FALLBACK_SVG);
        const cat = this.getPrimaryCategory(m);
        const meta = this.getCategoryMeta(cat);
        const summary = m.digitalTablet?.architecturalFeatures || "Sivas tarihî ve kültürel miras yapısı.";
        const isSel = this.filters.monumentId !== "all" && this.filters.monumentId === m.id;
        return `
          <article class="monument-card lf-catalog-card${isSel ? " is-selected" : ""}">
            <div class="card-img-wrap">
              <img src="${imgSrc}" alt="${m.name}" loading="lazy" onerror="this.onerror=null;this.src='${this.FALLBACK_SVG}'" />
              <span class="card-period-tag">${m.district || "Sivas"}</span>
              <span class="card-type-dot" style="background:${meta.color};" title="${meta.label}">${this.getSvgIcon(cat, 13)}</span>
            </div>
            <div class="card-body">
              <h4>${m.name}</h4>
              <div class="card-meta">
                <span><i class="fa-solid fa-calendar-days"></i> ${m.buildYear || "1900 Öncesi"}</span>
                <span><i class="fa-solid fa-landmark"></i> ${m.type || meta.label}</span>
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
