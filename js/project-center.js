/**
 * ROTALI FENCİ — PROJE MERKEZİ MODÜLÜ
 * Sadece 6 kilitli ana kategori, alt kategoriler, sınıflandırma kuyruğu,
 * çoklu kategori ilişkilendirme, eTwinning proje sayfaları ve yönetici paneli.
 */
(function (global) {
  'use strict';

  var CUSTOM_SUBCATEGORIES_KEY = 'rotali_project_subcategories_v1';
  var ETWINNING_PROJECTS_KEY = 'rotali_etwinning_projects_v1';

  var PROJECT_CATEGORIES = [
    {
      id: 'tubitak-2204b',
      name: 'TÜBİTAK 2204-B – Ortaokul Öğrencileri Araştırma Projeleri',
      shortName: 'TÜBİTAK 2204-B',
      desc: 'Ortaokul öğrencileri için araştırma yöntemleri, rapor rehberleri, örnek projeler ve yarışma belgeleri.',
      accent: '#dc2626',
      soft: '#fef2f2',
      border: '#fecaca',
      iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 3h6M10 3v6l-4.5 7.5A2 2 0 0 0 7.2 19.5h9.6a2 2 0 0 0 1.7-3L14 9V3"/><path d="M8.5 14h7"/></svg>',
      subcategories: [
        'Güncel Duyurular',
        'Yarışma Rehberleri',
        'Başvuru Belgeleri',
        'Proje Fikirleri',
        'Araştırma Yöntemleri',
        'Proje Raporu Hazırlama',
        'Örnek Projeler',
        'Anketler ve Ölçekler',
        'Araştırma İzinleri',
        'Poster ve Sunumlar',
        'Formlar ve Şablonlar'
      ]
    },
    {
      id: 'tubitak-4006',
      name: 'TÜBİTAK 4006 – Bilim Fuarları',
      shortName: 'TÜBİTAK 4006',
      desc: 'Bilim fuarları için araştırma, tasarım ve inceleme projeleri, deneyler ve poster şablonları.',
      accent: '#0284c7',
      soft: '#f0f9ff',
      border: '#bae6fd',
      iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M3 12h3M18 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/></svg>',
      subcategories: [
        'Güncel Duyurular',
        'Başvuru Rehberleri',
        'Araştırma Projeleri',
        'Tasarım Projeleri',
        'İnceleme Projeleri',
        'Proje Fikirleri',
        'Örnek Projeler',
        'Deney ve Etkinlikler',
        'Poster ve Şablonlar',
        'Formlar ve Belgeler'
      ]
    },
    {
      id: 'teknofest',
      name: 'TEKNOFEST',
      shortName: 'TEKNOFEST',
      desc: 'Yarışma kategorileri, şartnameler, prototip tasarımı, örnek raporlar ve sunum belgeleri.',
      accent: '#ea580c',
      soft: '#fff7ed',
      border: '#fed7aa',
      iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2c3.5 3.2 5 6.8 5 10.5L12 17l-5-4.5C7 8.8 8.5 5.2 12 2Z"/><path d="M7 12.5 4 15v3l3.5-1.5M17 12.5 20 15v3l-3.5-1.5"/><circle cx="12" cy="9.5" r="1.5"/></svg>',
      subcategories: [
        'Güncel Duyurular',
        'Yarışma Kategorileri',
        'Yarışma Şartnameleri',
        'Başvuru Rehberleri',
        'Proje Fikirleri',
        'Örnek Projeler',
        'Proje Raporları',
        'Prototip ve Tasarım',
        'Sunumlar ve Belgeler'
      ]
    },
    {
      id: 'etwinning',
      name: 'eTwinning',
      shortName: 'eTwinning',
      desc: 'Ulusal ve uluslararası ortak projeler, etkinlikler, ortak ürünler, TwinSpace ve kalite etiketi rehberleri.',
      accent: '#2563eb',
      soft: '#eff6ff',
      border: '#bfdbfe',
      iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
      subcategories: [
        'eTwinning Rehberleri',
        'Projelerimiz',
        'Proje Etkinlikleri',
        'Ortak Ürünler',
        'Web 2.0 Araçları',
        'TwinSpace Rehberleri',
        'Kalite Etiketleri',
        'eTwinning Okulu',
        'Posterler ve Materyaller'
      ]
    },
    {
      id: 'stem',
      name: 'STEM',
      shortName: 'STEM',
      desc: 'Fen, teknoloji, mühendislik ve matematik odaklı ders planları, etkinlikler, deneyler ve prototipler.',
      accent: '#059669',
      soft: '#ecfdf5',
      border: '#a7f3d0',
      iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/></svg>',
      subcategories: [
        'STEM Rehberleri',
        'STEM Projeleri',
        'STEM Etkinlikleri',
        'Mühendislik Tasarım Süreci',
        'STEM Ders Planları',
        'Deneyler',
        'Prototipler',
        'STEM School Label',
        'Posterler ve Materyaller'
      ]
    },
    {
      id: 'yapay-zeka',
      name: 'Yapay Zekâ',
      shortName: 'Yapay Zekâ',
      desc: 'Eğitimde yapay zekâ araçları, prompt kütüphanesi, kodlama uygulamaları ve güvenli kullanım rehberleri.',
      accent: '#7c3aed',
      soft: '#f5f3ff',
      border: '#ddd6fe',
      iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/><circle cx="12" cy="12" r="2"/></svg>',
      subcategories: [
        'Eğitimde Yapay Zekâ',
        'Yapay Zekâ Araçları',
        'Yapay Zekâ Yarışmaları',
        'Öğrenci Projeleri',
        'Örnek Yapay Zekâ Uygulamaları',
        'Prompt Kütüphanesi',
        'Görsel ve Video Üretimi',
        'Kodlama ve Uygulama Geliştirme',
        'Etik ve Güvenli Kullanım',
        'Rehberler ve Materyaller'
      ]
    }
  ];

  var DEFAULT_ETWINNING_PROJECTS = [];

  var REMOVED_ETWINNING_SLUGS = {
    'sivastan-mavi-gelecege-suyun-izinde': true
  };

  var ETWINNING_BUILTIN_GAME = {
    id: 'mat-etw-oyun-uc-ulke-bir-macera',
    grade: 'projeler',
    category: 'projeler',
    targetSection: 'projeler',
    title: 'Üç Ülke, Bir Macera! (Three Countries, One Adventure!)',
    unit: 'eTwinning > Proje Etkinlikleri',
    desc: 'Yeşil Bir Geleceğe Giden Yol: Türkiye, Portekiz ve Yunanistan kültür, tarih, bilim ve spor sorularından oluşan 4 dilli (Türkçe, Portekizce, Yunanca, İngilizce) 45 soruluk etkileşimli eTwinning STEM oyunu.',
    fileName: 'uc-ulke-bir-macera.html',
    fileUrl: 'oyunlar/uc-ulke-bir-macera.html',
    imageUrl: 'assets/uc-ulke-bir-macera-kapak.svg',
    kapakResmi: 'assets/uc-ulke-bir-macera-kapak.svg',
    cover: 'assets/uc-ulke-bir-macera-kapak.svg',
    format: 'HTML5 OYUN',
    tags: ['etwinning', 'stem', 'üç ülke bir macera', 'three countries one adventure', 'oyun', 'html5'],
    projectCategory: 'etwinning',
    projectSubcategory: 'Proje Etkinlikleri',
    secondaryCategories: [
      { category: 'etwinning', subcategory: 'Ortak Ürünler' }
    ],
    projectYear: '2026',
    sortOrder: 1,
    allowDownload: false,
    visibility: 'public',
    featured: true,
    createdAt: '2026-12-20T20:30:00.000Z',
    updatedAt: '2026-12-20T20:30:00.000Z'
  };

  var LEGACY_CLASSIFICATION_DEFAULTS = {
    'mat-e92bf2be-d134-43a0-bd3e-2106ab3ac003': {
      title: 'STEM Eğitimi Görsel Sunumu',
      desc: 'STEM eğitimi yaklaşımı ve uygulamalarına yönelik 8 sayfalık görsel sunum.',
      projectCategory: 'stem',
      projectSubcategory: 'STEM Rehberleri',
      secondaryCategories: [],
      projectYear: '2026',
      allowDownload: true,
      featured: true
    },
    'mat-99772910-9828-42ee-b630-31381cce5cc3': {
      title: 'eTwinning Tanıtım ve Rehber Sunumu',
      desc: 'eTwinning proje süreci, iş birliği ve kalite adımlarını anlatan kapsamlı sunum.',
      projectCategory: 'etwinning',
      projectSubcategory: 'eTwinning Rehberleri',
      secondaryCategories: [],
      projectYear: '2026',
      allowDownload: true,
      featured: true
    },
    'mat-d50fcd5d-da6a-4f96-bdfc-eb4edd310215': {
      title: 'TÜBİTAK 2204-B Ortaokul Öğrencileri Araştırma Projeleri Yarışma Rehberi',
      desc: 'TÜBİTAK 2204-B yarışma kuralları, proje alanları, etik kurallar ve rapor hazırlama esasları.',
      projectCategory: 'tubitak-2204b',
      projectSubcategory: 'Yarışma Rehberleri',
      secondaryCategories: [],
      projectYear: '2026',
      allowDownload: true,
      featured: true
    },
    'mat-c5435b10-1eed-4dd5-8884-975ddf940b7a': {
      title: 'Yeşil Okul Veri Görevi Etkinliği',
      desc: 'Okulda elektrik tüketimi grafiği, su ve enerji israfı analizi ve tasarım etkinliği.',
      projectCategory: 'stem',
      projectSubcategory: 'STEM Etkinlikleri',
      secondaryCategories: [{ category: 'yapay-zeka', subcategory: 'Kodlama ve Uygulama Geliştirme' }],
      projectYear: '2026',
      allowDownload: true,
      featured: false
    },
    'mat-14a6e20c-06ac-4f32-9efc-e7a0fd37363d': {
      title: 'Mavi Okul: Denizler ve Su Bilinci Kartları',
      desc: 'Sivas\'tan Mavi Geleceğe: Suyun İzinde projesi kapsamında hazırlanan 30 maddelik deniz ve su farkındalık kartları.',
      projectCategory: 'etwinning',
      projectSubcategory: 'Posterler ve Materyaller',
      secondaryCategories: [{ category: 'stem', subcategory: 'Posterler ve Materyaller' }],
      etwinningProjectSlug: 'sivastan-mavi-gelecege-suyun-izinde',
      projectYear: '2026',
      allowDownload: true,
      featured: false
    },
    'mat-7ae7c4f6-3491-4b98-a266-195ef4459552': {
      title: 'Sivas\'ta Suyu Koru, Geleceği Koru Afişi',
      desc: 'Sivas\'tan Mavi Geleceğe: Suyun İzinde eTwinning projesi su tasarrufu bilgilendirme afişi.',
      projectCategory: 'etwinning',
      projectSubcategory: 'Posterler ve Materyaller',
      secondaryCategories: [],
      etwinningProjectSlug: 'sivastan-mavi-gelecege-suyun-izinde',
      projectYear: '2026',
      allowDownload: true,
      featured: false
    },
    'mat-9104f70d-315a-4200-a738-eef786e3cbda': {
      title: 'Her Damla Değerli – Su Tasarrufu Afişi',
      desc: 'Sivas\'tan Mavi Geleceğe: Suyun İzinde projesi günlük su tasarrufu alışkanlıkları afişi.',
      projectCategory: 'etwinning',
      projectSubcategory: 'Posterler ve Materyaller',
      secondaryCategories: [],
      etwinningProjectSlug: 'sivastan-mavi-gelecege-suyun-izinde',
      projectYear: '2026',
      allowDownload: true,
      featured: false
    },
    'mat-069b26c5-4751-4b4d-8f51-e4864c91b846': {
      title: 'Suyumuzu Akıllıca Yönetelim Afişi',
      desc: 'Sivas\'tan Mavi Geleceğe: Suyun İzinde projesi sürdürülebilir su yönetimi ve kaçak önleme afişi.',
      projectCategory: 'etwinning',
      projectSubcategory: 'Posterler ve Materyaller',
      secondaryCategories: [],
      etwinningProjectSlug: 'sivastan-mavi-gelecege-suyun-izinde',
      projectYear: '2026',
      allowDownload: true,
      featured: false
    },
    'mat-73dbcc71-b0c3-45bc-becf-932b9cf36b9f': {
      title: 'Bozkırın Mavi Hazineleri: Sivas Su Kaynakları Haritası',
      desc: 'Sivas akarsuları, gölleri ve barajlarını tanıtan Sivas\'tan Mavi Geleceğe: Suyun İzinde eğitim afişi.',
      projectCategory: 'etwinning',
      projectSubcategory: 'Posterler ve Materyaller',
      secondaryCategories: [],
      etwinningProjectSlug: 'sivastan-mavi-gelecege-suyun-izinde',
      projectYear: '2026',
      allowDownload: true,
      featured: false
    },
    'mat-c176158b-3ecb-45f6-b3d5-1e0e337fa5fe': {
      title: 'Suyu Koru, Yaşamı Koru Afişi',
      desc: 'Sivas\'tan Mavi Geleceğe: Suyun İzinde projesi akarsu ve göl temizliği farkındalık afişi.',
      projectCategory: 'etwinning',
      projectSubcategory: 'Posterler ve Materyaller',
      secondaryCategories: [],
      etwinningProjectSlug: 'sivastan-mavi-gelecege-suyun-izinde',
      projectYear: '2026',
      allowDownload: true,
      featured: false
    },
    'mat-7e59c2aa-8400-4401-bd76-b633096aaf3c': {
      title: 'Su Tasarrufu Videosu',
      desc: 'Su tasarrufu konulu eğitim videosu (sınıflandırma bekliyor).',
      projectCategory: '',
      projectSubcategory: '',
      secondaryCategories: [],
      projectYear: '2026',
      allowDownload: false,
      featured: false
    }
  };

  var state = {
    searchQuery: '',
    formatFilter: 'all',
    sortBy: 'featured',
    selectedIds: {},
    adminTab: 'pending',
    adminCategoryFilter: 'all'
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function slugify(str) {
    return String(str || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
      .replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function cleanMaterialTitle(rawTitle, fileName) {
    var src = String(rawTitle || fileName || 'Proje Materyali').trim();
    src = src.replace(/\.(pdf|docx?|pptx?|xlsx?|png|jpe?g|webp|mp4|svg)$/i, '');
    src = src.replace(/[_]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (/^\d{10,}/.test(src)) {
      src = src.replace(/^\d+[\s-]*/, '').trim();
    }
    return src || 'Proje Materyali';
  }

  function getCategoryById(catId) {
    for (var i = 0; i < PROJECT_CATEGORIES.length; i++) {
      if (PROJECT_CATEGORIES[i].id === catId) return PROJECT_CATEGORIES[i];
    }
    return null;
  }

  function isValidMainCategory(catId) {
    return Boolean(getCategoryById(catId));
  }

  function getCustomSubcategoriesMap() {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(CUSTOM_SUBCATEGORIES_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      }
    } catch (e) {}
    return {};
  }

  function saveCustomSubcategoriesMap(map) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CUSTOM_SUBCATEGORIES_KEY, JSON.stringify(map || {}));
      }
    } catch (e) {}
  }

  function getSubcategoriesForCategory(catId) {
    var cat = getCategoryById(catId);
    if (!cat) return [];
    var customMap = getCustomSubcategoriesMap();
    var extras = Array.isArray(customMap[catId]) ? customMap[catId] : [];
    var seen = {};
    var merged = [];
    cat.subcategories.concat(extras).forEach(function (name) {
      var clean = String(name || '').trim();
      if (clean && !seen[clean.toLocaleLowerCase('tr-TR')]) {
        seen[clean.toLocaleLowerCase('tr-TR')] = true;
        merged.push(clean);
      }
    });
    return merged;
  }

  function addCustomSubcategory(catId, name) {
    if (!isValidMainCategory(catId)) return { ok: false, error: 'Geçersiz ana kategori.' };
    var clean = String(name || '').trim();
    if (!clean) return { ok: false, error: 'Alt kategori adı boş olamaz.' };
    var existing = getSubcategoriesForCategory(catId);
    if (existing.some(function (s) { return s.toLocaleLowerCase('tr-TR') === clean.toLocaleLowerCase('tr-TR'); })) {
      return { ok: false, error: 'Bu alt kategori zaten mevcut.' };
    }
    var map = getCustomSubcategoriesMap();
    if (!Array.isArray(map[catId])) map[catId] = [];
    map[catId].push(clean);
    saveCustomSubcategoriesMap(map);
    return { ok: true, name: clean };
  }

  function removeCustomSubcategory(catId, name) {
    var map = getCustomSubcategoriesMap();
    if (!Array.isArray(map[catId])) return false;
    map[catId] = map[catId].filter(function (s) { return s !== name; });
    saveCustomSubcategoriesMap(map);
    return true;
  }

  function getEtwinningProjects() {
    var custom = [];
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(ETWINNING_PROJECTS_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) custom = parsed;
        }
      }
    } catch (e) {}
    var bySlug = {};
    DEFAULT_ETWINNING_PROJECTS.concat(custom).forEach(function (p) {
      if (p && p.slug && !REMOVED_ETWINNING_SLUGS[p.slug]) bySlug[p.slug] = p;
    });
    return Object.keys(bySlug).map(function (k) { return bySlug[k]; });
  }

  function saveEtwinningProject(projectObj) {
    var list = getEtwinningProjects();
    var slug = slugify(projectObj.slug || projectObj.title);
    if (!slug) return { ok: false, error: 'Proje başlığı zorunludur.' };
    var record = {
      slug: slug,
      title: String(projectObj.title || '').trim(),
      subtitle: String(projectObj.subtitle || '').trim(),
      year: String(projectObj.year || '2026').trim(),
      summary: String(projectObj.summary || '').trim(),
      coverUrl: String(projectObj.coverUrl || '').trim()
    };
    var custom = list.filter(function (p) {
      return !DEFAULT_ETWINNING_PROJECTS.some(function (d) { return d.slug === p.slug; }) || p.slug === slug;
    });
    var idx = custom.findIndex(function (p) { return p.slug === slug; });
    if (idx >= 0) custom[idx] = record;
    else custom.push(record);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ETWINNING_PROJECTS_KEY, JSON.stringify(custom));
      }
    } catch (e) {}
    return { ok: true, project: record };
  }

  function isAdminUser() {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem('rotali_is_admin') === 'true';
    } catch (e) {
      return false;
    }
  }

  function getRawCustomMaterials() {
    if (typeof global.getCustomMaterialsList === 'function') {
      return global.getCustomMaterialsList() || [];
    }
    if (Array.isArray(global.APP_MATERIALS_CACHE) && global.APP_MATERIALS_CACHE.length > 0) {
      return global.APP_MATERIALS_CACHE;
    }
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem('rotali_custom_materials');
        if (raw) {
          var parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        }
      }
    } catch (e) {}
    return [];
  }

  function normalizeProjectMaterial(rawItem) {
    var m = Object.assign({}, rawItem || {});
    var fallback = LEGACY_CLASSIFICATION_DEFAULTS[m.id] || null;
    if (fallback) {
      if (typeof m.projectCategory === 'undefined') m.projectCategory = fallback.projectCategory;
      if (typeof m.projectSubcategory === 'undefined') m.projectSubcategory = fallback.projectSubcategory;
      if (!Array.isArray(m.secondaryCategories)) m.secondaryCategories = fallback.secondaryCategories || [];
      if (!m.projectYear) m.projectYear = fallback.projectYear;
      if (typeof m.allowDownload === 'undefined') m.allowDownload = fallback.allowDownload;
      if (typeof m.featured === 'undefined') m.featured = fallback.featured;
      if (!m.etwinningProjectSlug && fallback.etwinningProjectSlug) m.etwinningProjectSlug = fallback.etwinningProjectSlug;
      if (m.title === '7-2' || m.title === 'SU' || m.title === 'SunTasarrufu' || m.title === 'STEM' || m.title === 'eTwinning' || (m.title && m.title.indexOf('_') >= 0)) {
        m.title = fallback.title;
      }
      if (!m.desc || m.desc === 'Rotalı Fenci özel eğitim materyali.') {
        m.desc = fallback.desc;
      }
    }

    var primaryCat = isValidMainCategory(m.projectCategory) ? m.projectCategory : '';
    var secondary = Array.isArray(m.secondaryCategories)
      ? m.secondaryCategories.filter(function (s) { return s && isValidMainCategory(s.category); })
      : [];

    m.projectCategory = primaryCat;
    m.projectSubcategory = primaryCat ? String(m.projectSubcategory || '').trim() : '';
    m.secondaryCategories = secondary;
    m.cleanTitle = cleanMaterialTitle(m.title, m.fileName);
    m.allowDownload = m.allowDownload !== false;
    m.featured = Boolean(m.featured);
    m.visibility = m.visibility || 'public';
    return m;
  }

  function getBuiltinProjectEntries() {
    var items = [];
    if (typeof global.getCodeWeekActivitiesWithCustom === 'function' || Array.isArray(global.DEFAULT_CODEWEEK_ACTIVITIES)) {
      var cwList = typeof global.getCodeWeekActivitiesWithCustom === 'function'
        ? global.getCodeWeekActivitiesWithCustom()
        : global.DEFAULT_CODEWEEK_ACTIVITIES;
      (cwList || []).forEach(function (act, idx) {
        if (!act || !act.id) return;
        items.push({
          id: 'builtin-cw-' + act.id,
          _builtinType: 'codeweek',
          _codeweekId: act.id,
          grade: 'projeler',
          category: 'projeler',
          title: act.title,
          cleanTitle: cleanMaterialTitle(act.title),
          desc: act.description || act.subtitle || '',
          format: 'JPG',
          fileUrl: act.image,
          imageUrl: act.image,
          cover: act.image,
          projectCategory: 'stem',
          projectSubcategory: 'STEM Etkinlikleri',
          secondaryCategories: [{ category: 'yapay-zeka', subcategory: 'Kodlama ve Uygulama Geliştirme' }],
          projectYear: '2026',
          allowDownload: true,
          featured: idx === 0,
          visibility: 'public',
          sortOrder: 500 + idx,
          createdAt: '2026-10-10T10:00:00.000Z',
          isBuiltin: true
        });
      });
    }

    items.push({
      id: 'builtin-tpl-2204b-doc',
      _builtinType: 'template',
      _templateId: 'tubitak-2204b',
      grade: 'projeler',
      category: 'projeler',
      title: 'TÜBİTAK 2204-B Resmî Proje Rapor Şablonu',
      cleanTitle: 'TÜBİTAK 2204-B Resmî Proje Rapor Şablonu',
      desc: 'Özet, Giriş, Yöntem, Bulgular, Sonuç ve Kaynakça formatında hazırlanmış doldurulabilir Word (.doc) şablonu.',
      format: 'DOC',
      fileUrl: '#template-2204b',
      imageUrl: 'assets/materials/2204-b-proje-rehberi_cover.jpg',
      cover: 'assets/materials/2204-b-proje-rehberi_cover.jpg',
      projectCategory: 'tubitak-2204b',
      projectSubcategory: 'Formlar ve Şablonlar',
      secondaryCategories: [{ category: 'tubitak-2204b', subcategory: 'Proje Raporu Hazırlama' }],
      projectYear: '2026',
      allowDownload: true,
      featured: false,
      visibility: 'public',
      sortOrder: 400,
      createdAt: '2026-10-01T10:00:00.000Z',
      isBuiltin: true
    });

    return items;
  }

  function getAllProjectMaterials(options) {
    var includeHidden = options && options.includeHidden;
    var raw = getRawCustomMaterials();
    var projList = raw.filter(function (m) {
      if (!m || !m.id) return false;
      var g = String(m.grade || '').trim().toLowerCase();
      var c = String(m.category || '').trim().toLowerCase();
      var t = String(m.targetSection || '').trim().toLowerCase();
      return g === 'projeler' || c === 'projeler' || t === 'projeler' || isValidMainCategory(m.projectCategory);
    }).map(normalizeProjectMaterial);

    if (!projList.some(function (m) { return m.id === ETWINNING_BUILTIN_GAME.id; })) {
      projList.unshift(normalizeProjectMaterial(ETWINNING_BUILTIN_GAME));
    }

    var combined = projList.concat(getBuiltinProjectEntries());
    if (!includeHidden) {
      combined = combined.filter(function (m) { return String(m.visibility || 'public').toLowerCase() !== 'draft'; });
    }
    return combined;
  }

  function materialMatchesCategory(mat, catId, subName) {
    if (!mat || !catId) return false;
    var matchPrimary = mat.projectCategory === catId && (!subName || mat.projectSubcategory === subName);
    if (matchPrimary) return true;
    if (Array.isArray(mat.secondaryCategories)) {
      return mat.secondaryCategories.some(function (sec) {
        return sec && sec.category === catId && (!subName || sec.subcategory === subName);
      });
    }
    return false;
  }

  function getMaterialsForCategory(catId, subName, options) {
    return getAllProjectMaterials(options).filter(function (m) {
      return materialMatchesCategory(m, catId, subName);
    });
  }

  function getUnclassifiedMaterials() {
    return getAllProjectMaterials({ includeHidden: true }).filter(function (m) {
      return !m.isBuiltin && !isValidMainCategory(m.projectCategory);
    });
  }

  function detectFormatGroup(mat) {
    var fmt = String((mat && mat.format) || '').toUpperCase();
    var url = String((mat && mat.fileUrl) || '').toLowerCase();
    if (fmt.indexOf('OYUN') >= 0 || fmt.indexOf('HTML') >= 0 || /\.html(\?|$)/i.test(url)) return 'GAME';
    if (fmt.indexOf('PDF') >= 0 || url.indexOf('.pdf') >= 0) return 'PDF';
    if (fmt.indexOf('DOC') >= 0 || fmt.indexOf('WORD') >= 0 || /\.(docx?|rtf)$/.test(url)) return 'WORD';
    if (fmt.indexOf('PPT') >= 0 || fmt.indexOf('SLAYT') >= 0 || fmt.indexOf('SUNUM') >= 0 || /\.pptx?$/.test(url)) return 'PPT';
    if (fmt.indexOf('XLS') >= 0 || fmt.indexOf('EXCEL') >= 0 || /\.xlsx?$/.test(url)) return 'EXCEL';
    if (fmt.indexOf('VİDEO') >= 0 || fmt.indexOf('VIDEO') >= 0 || fmt === 'MP4' || url.indexOf('youtu') >= 0 || url.indexOf('.mp4') >= 0) return 'VIDEO';
    if (fmt === 'WEB' || fmt === 'LINK' || (url.indexOf('http') === 0 && !/\.(png|jpe?g|webp|svg|pdf|docx?|pptx?|xlsx?)$/i.test(url))) return 'WEB';
    return 'IMAGE';
  }

  function resolveCoverSrc(mat) {
    if (!mat) return 'assets/kapak-5.jpg';
    var url = mat.imageUrl || mat.kapakResmi || mat.cover || '';
    if (url && url !== '#' && url !== 'null') return url;
    var fUrl = mat.fileUrl || '';
    if (/\.(png|jpe?g|webp|svg)(\?|$)/i.test(fUrl)) return fUrl;
    return 'assets/kapak-5.jpg';
  }

  function sortMaterials(list, sortBy) {
    var arr = list.slice();
    if (sortBy === 'az') {
      arr.sort(function (a, b) { return (a.cleanTitle || '').localeCompare(b.cleanTitle || '', 'tr'); });
    } else if (sortBy === 'year') {
      arr.sort(function (a, b) { return String(b.projectYear || '0').localeCompare(String(a.projectYear || '0')); });
    } else if (sortBy === 'newest') {
      arr.sort(function (a, b) { return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')); });
    } else {
      arr.sort(function (a, b) {
        if (Boolean(b.featured) !== Boolean(a.featured)) return b.featured ? 1 : -1;
        var oa = Number(a.sortOrder != null ? a.sortOrder : 999);
        var ob = Number(b.sortOrder != null ? b.sortOrder : 999);
        if (oa !== ob) return oa - ob;
        return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
      });
    }
    return arr;
  }

  function renderMaterialCardHtml(mat, catContextId) {
    var catObj = getCategoryById(catContextId || mat.projectCategory);
    var catName = catObj ? catObj.shortName : 'Proje Merkezi';
    var subLabel = mat.projectSubcategory || '';
    if (catContextId && mat.projectCategory !== catContextId && Array.isArray(mat.secondaryCategories)) {
      var foundSec = mat.secondaryCategories.find(function (s) { return s && s.category === catContextId; });
      if (foundSec && foundSec.subcategory) subLabel = foundSec.subcategory;
    }
    var cover = resolveCoverSrc(mat);
    var fmtLabel = escapeHtml((mat.format || 'DOKÜMAN').toUpperCase());
    var url = String(mat.fileUrl || '');
    var isHtmlGame = /\.html(\?|$)/i.test(url) || fmtLabel.indexOf('OYUN') >= 0;
    var canDownload = !isHtmlGame && mat.allowDownload !== false && url && url !== '#' && url !== '#template-2204b' && url.indexOf('youtu') < 0;

    return '' +
      '<article class="rf-pc-mat-card" data-mat-id="' + escapeHtml(mat.id) + '">' +
        '<div>' +
          '<div class="rf-pc-badge-row">' +
            '<span class="rf-pc-badge rf-pc-badge-cat">' + escapeHtml(catName) + '</span>' +
            (subLabel ? '<span class="rf-pc-badge rf-pc-badge-sub">' + escapeHtml(subLabel) + '</span>' : '') +
            '<span class="rf-pc-badge rf-pc-badge-fmt">' + fmtLabel + '</span>' +
            (mat.projectYear ? '<span class="rf-pc-badge rf-pc-badge-year">' + escapeHtml(mat.projectYear) + '</span>' : '') +
            (mat.featured ? '<span class="rf-pc-badge rf-pc-badge-feat">Öne Çıkan</span>' : '') +
          '</div>' +
          '<h4 class="rf-pc-mat-title">' + escapeHtml(mat.cleanTitle) + '</h4>' +
          '<div class="rf-pc-mat-cover" onclick="window.RotaliProjectCenter.viewMaterial(\'' + escapeHtml(mat.id) + '\')">' +
            '<img class="rf-pc-mat-cover-blur" src="' + escapeHtml(cover) + '" alt="" aria-hidden="true">' +
            '<img class="rf-pc-mat-cover-img rf-preserve-media" src="' + escapeHtml(cover) + '" alt="' + escapeHtml(mat.cleanTitle) + '" loading="lazy">' +
          '</div>' +
          '<p class="rf-pc-mat-desc">' + escapeHtml(mat.desc || 'Proje Merkezi eğitim materyali.') + '</p>' +
        '</div>' +
        '<div class="rf-pc-mat-actions">' +
          '<button type="button" class="rf-pc-btn rf-pc-btn-emerald" onclick="window.RotaliProjectCenter.viewMaterial(\'' + escapeHtml(mat.id) + '\')">' +
            (isHtmlGame
              ? '<i class="fa-solid fa-gamepad" aria-hidden="true"></i> <span>Oyunu Aç</span>'
              : '<i class="fa-solid fa-eye" aria-hidden="true"></i> <span>Görüntüle</span>') +
          '</button>' +
          (isHtmlGame && url && url !== '#'
            ? '<a class="rf-pc-btn rf-pc-btn-secondary" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' +
                '<i class="fa-solid fa-up-right-from-square" aria-hidden="true"></i> <span>Tam Ekran</span>' +
              '</a>'
            : (canDownload
                ? '<a class="rf-pc-btn rf-pc-btn-secondary" href="' + escapeHtml(url) + '" download="' + escapeHtml((mat.cleanTitle || 'materyal') + '') + '" target="_blank" rel="noopener noreferrer">' +
                    '<i class="fa-solid fa-download" aria-hidden="true"></i> <span>İndir</span>' +
                  '</a>'
                : (mat._builtinType === 'template'
                    ? '<button type="button" class="rf-pc-btn rf-pc-btn-amber" onclick="window.RotaliProjectCenter.viewMaterial(\'' + escapeHtml(mat.id) + '\')">' +
                        '<i class="fa-solid fa-file-word" aria-hidden="true"></i> <span>Şablon</span>' +
                      '</button>'
                    : ''))) +
        '</div>' +
        (isAdminUser()
          ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin-top:0.5rem;padding-top:0.5rem;border-top:1px solid var(--rf-border,#e2e8f0);">' +
              '<button type="button" onclick="event.stopPropagation(); window.RotaliProjectCenter.openMaterialModal(\'' + escapeHtml(mat.id) + '\')" style="min-height:38px;padding:0.45rem 0.75rem;border:none;border-radius:0.75rem;background:#2563eb;color:#ffffff;font-weight:800;font-size:0.75rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:0.375rem;">' +
                '<i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> <span>Düzenle</span>' +
              '</button>' +
              '<button type="button" onclick="event.stopPropagation(); (window.RotaliAdminActions ? window.RotaliAdminActions.openDeleteConfirm(\'' + escapeHtml(mat.id) + '\') : deleteCustomMaterial(\'' + escapeHtml(mat.id) + '\'))" style="min-height:38px;padding:0.45rem 0.75rem;border:none;border-radius:0.75rem;background:#dc2626;color:#ffffff;font-weight:800;font-size:0.75rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:0.375rem;">' +
                '<i class="fa-solid fa-trash-can" aria-hidden="true"></i> <span>Sil</span>' +
              '</button>' +
            '</div>'
          : '') +
      '</article>';
  }

  function renderHub(container) {
    var isAdmin = isAdminUser();
    var allPublic = getAllProjectMaterials({ includeHidden: false });
    var classifiedPublic = allPublic.filter(function (m) { return isValidMainCategory(m.projectCategory); });
    var recentTop3 = sortMaterials(classifiedPublic, 'newest').slice(0, 3);
    var pendingCount = getUnclassifiedMaterials().length;

    var cardsHtml = PROJECT_CATEGORIES.map(function (cat) {
      var count = getMaterialsForCategory(cat.id, null, { includeHidden: false }).length;
      return '' +
        '<article class="rf-pc-cat-card" style="--rf-cat-accent:' + cat.accent + ';--rf-cat-soft:' + cat.soft + ';--rf-cat-border:' + cat.border + ';">' +
          '<div>' +
            '<div class="rf-pc-cat-head">' +
              '<div class="rf-pc-cat-icon">' + cat.iconSvg + '</div>' +
              '<div>' +
                '<h2 class="rf-pc-cat-title">' + escapeHtml(cat.name) + '</h2>' +
              '</div>' +
            '</div>' +
            '<p class="rf-pc-cat-desc">' + escapeHtml(cat.desc) + '</p>' +
          '</div>' +
          '<div class="rf-pc-cat-foot">' +
            '<span class="rf-pc-count-pill">' + count + ' Materyal</span>' +
            '<a href="#projects/' + cat.id + '" class="rf-pc-btn rf-pc-btn-primary">' +
              '<span>İncele</span> <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>' +
            '</a>' +
          '</div>' +
        '</article>';
    }).join('');

    container.innerHTML = '' +
      '<div class="rf-pc-wrap">' +
        '<section class="rf-pc-hero">' +
          '<div class="rf-pc-hero-top">' +
            '<div>' +
              '<span class="rf-pc-kicker"><i class="fa-solid fa-compass" aria-hidden="true"></i> 6 Ana Kategori • Düzenli Proje Arşivi</span>' +
              '<h1 class="rf-pc-title">ROTALI FENCİ PROJE MERKEZİ</h1>' +
              '<p class="rf-pc-subtitle">Araştır, Tasarla, Geliştir ve Geleceğe Yön Ver!</p>' +
            '</div>' +
            '<div class="rf-pc-hero-actions">' +
              '<a href="#tubitak" class="rf-pc-btn rf-pc-btn-secondary">' +
                '<i class="fa-solid fa-microscope" aria-hidden="true"></i> <span>TÜBİTAK Öğrenci Sistemi</span>' +
              '</a>' +
              (isAdmin
                ? '<a href="#projects/admin" class="rf-pc-btn rf-pc-btn-amber">' +
                    '<i class="fa-solid fa-sliders" aria-hidden="true"></i> <span>Proje Yönetimi' + (pendingCount > 0 ? ' (' + pendingCount + ' Bekleyen)' : '') + '</span>' +
                  '</a>'
                : '') +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section aria-label="Proje Ana Kategorileri">' +
          '<div class="rf-pc-cat-grid">' + cardsHtml + '</div>' +
        '</section>' +

        '<section aria-label="Özel Projelerim" style="margin-top:2rem;">' +
          '<div class="rf-pc-section-head" style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:1rem;">' +
            '<h2 class="rf-pc-section-title" style="display:flex;align-items:center;gap:8px;margin:0;font-size:1.3rem;font-weight:900;color:#0f172a;">' +
              '<i class="fa-solid fa-lock" style="color:#c8102e;" aria-hidden="true"></i> ÖZEL PROJELERİM' +
            '</h2>' +
            '<span style="font-size:12px;font-weight:700;color:#64748b;background:#f1f5f9;border:1px solid #cbd5e1;padding:4px 10px;border-radius:999px;">Yetkili Öğrenci Girişi</span>' +
          '</div>' +
          '<div class="rf-pc-cat-grid">' +
            '<article class="rf-pc-cat-card" onclick="window.location.href=\'/projeler/projem-1\'" role="link" tabindex="0" style="cursor:pointer;--rf-cat-accent:#c8102e;--rf-cat-soft:#fef2f2;--rf-cat-border:#fecaca;position:relative;overflow:hidden;">' +
              '<div style="height:132px;margin:-1.1rem -1.1rem 0.9rem;overflow:hidden;position:relative;background:linear-gradient(135deg,#0f172a,#c8102e);">' +
                '<img src="/projeler/projem-1/assets/images/cifte_minareli_3d.jpg" alt="Sivas Kültürel Mirası" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="this.style.display=\'none\'">' +
                '<span style="position:absolute;top:10px;left:10px;background:rgba(15,23,42,0.85);color:#fcd34d;font-size:11px;font-weight:800;padding:4px 9px;border-radius:999px;">TÜBİTAK 2204-B</span>' +
                '<span style="position:absolute;top:10px;right:10px;background:#c8102e;color:#fff;width:30px;height:30px;border-radius:999px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,0.3);" title="Şifre Korumalı Alan"><i class="fa-solid fa-lock" aria-hidden="true"></i></span>' +
              '</div>' +
              '<div>' +
                '<h2 class="rf-pc-cat-title" style="margin:0 0 2px;">PROJEM 1</h2>' +
                '<div style="font-size:13px;font-weight:800;color:#c8102e;margin-bottom:6px;">Sivas Kültürel Mirası</div>' +
                '<p class="rf-pc-cat-desc">Dijital Tarih Atlası ve 3B Etkileşimli Keşif Platformu</p>' +
              '</div>' +
              '<div class="rf-pc-cat-foot">' +
                '<span class="rf-pc-count-pill"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> Korumalı Giriş</span>' +
                '<a href="/projeler/projem-1" class="rf-pc-btn rf-pc-btn-primary" onclick="event.stopPropagation();">' +
                  '<span>Projeye Giriş Yap</span> <i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i>' +
                '</a>' +
              '</div>' +
            '</article>' +
          '</div>' +
        '</section>' +

        (recentTop3.length > 0
          ? '<section aria-label="Son Eklenen Proje Materyalleri">' +
              '<div class="rf-pc-section-head">' +
                '<h2 class="rf-pc-section-title">Son Eklenen Proje Materyalleri</h2>' +
              '</div>' +
              '<div class="rf-pc-mat-grid">' +
                recentTop3.map(function (m) { return renderMaterialCardHtml(m, m.projectCategory); }).join('') +
              '</div>' +
            '</section>'
          : '') +
      '</div>';
  }

  function renderCategoryPage(container, catId, subSlug) {
    var cat = getCategoryById(catId);
    if (!cat) {
      renderHub(container);
      return;
    }
    var isAdmin = isAdminUser();
    var allSubs = getSubcategoriesForCategory(catId);
    var activeSub = '';
    if (subSlug) {
      var matchSub = allSubs.find(function (s) { return slugify(s) === slugify(subSlug); });
      if (matchSub) activeSub = matchSub;
    }

    var allCatMats = getMaterialsForCategory(catId, null, { includeHidden: isAdmin });
    var subCounts = {};
    allSubs.forEach(function (s) {
      subCounts[s] = allCatMats.filter(function (m) { return materialMatchesCategory(m, catId, s); }).length;
    });

    var visibleSubs = isAdmin
      ? allSubs
      : allSubs.filter(function (s) { return (subCounts[s] || 0) > 0; });

    var filtered = allCatMats.filter(function (m) {
      if (activeSub && !materialMatchesCategory(m, catId, activeSub)) return false;
      if (state.formatFilter !== 'all' && detectFormatGroup(m) !== state.formatFilter) return false;
      if (state.searchQuery.trim()) {
        var q = state.searchQuery.trim().toLocaleLowerCase('tr-TR');
        var hay = [m.cleanTitle, m.desc, m.projectSubcategory, m.projectYear].concat(m.tags || []).join(' ').toLocaleLowerCase('tr-TR');
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });

    filtered = sortMaterials(filtered, state.sortBy);

    var etwinningSection = '';
    if (catId === 'etwinning') {
      var etwProjects = getEtwinningProjects();
      if (etwProjects.length > 0) {
        etwinningSection = '' +
          '<section class="rf-pc-etw-banner" aria-label="eTwinning Projelerimiz">' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">' +
              '<div>' +
                '<h2 class="rf-pc-section-title" style="margin:0;">eTwinning Projelerimiz</h2>' +
                '<p class="rf-pc-cat-desc" style="margin-top:0.25rem;">Her eTwinning projesi için özel proje sayfası ve ortak materyal arşivi.</p>' +
              '</div>' +
              (isAdmin ? '<a href="#projects/admin" class="rf-pc-btn rf-pc-btn-secondary">Proje Sayfalarını Yönet</a>' : '') +
            '</div>' +
            '<div class="rf-pc-etw-grid">' +
              etwProjects.map(function (p) {
                var pCount = allCatMats.filter(function (m) { return m.etwinningProjectSlug === p.slug; }).length;
                return '' +
                  '<div class="rf-pc-etw-card">' +
                    '<div>' +
                      '<div class="rf-pc-badge-row"><span class="rf-pc-badge rf-pc-badge-year">' + escapeHtml(p.year || '2026') + '</span><span class="rf-pc-badge">' + pCount + ' Materyal</span></div>' +
                      '<h3 class="rf-pc-mat-title">' + escapeHtml(p.title) + '</h3>' +
                      '<p class="rf-pc-mat-desc">' + escapeHtml(p.summary || p.subtitle || '') + '</p>' +
                    '</div>' +
                    '<a href="#projects/etwinning/proje/' + escapeHtml(p.slug) + '" class="rf-pc-btn rf-pc-btn-primary">Proje Sayfasını Aç</a>' +
                  '</div>';
              }).join('') +
            '</div>' +
          '</section>';
      }
    }

    container.innerHTML = '' +
      '<div class="rf-pc-wrap">' +
        '<nav class="rf-pc-breadcrumb" aria-label="Sayfa yolu">' +
          '<a href="#home">Ana Sayfa</a> <span>›</span> ' +
          '<a href="#projects">Projeler</a> <span>›</span> ' +
          (activeSub
            ? '<a href="#projects/' + cat.id + '">' + escapeHtml(cat.shortName) + '</a> <span>›</span> <span>' + escapeHtml(activeSub) + '</span>'
            : '<span>' + escapeHtml(cat.name) + '</span>') +
        '</nav>' +

        '<section class="rf-pc-hero">' +
          '<div class="rf-pc-hero-top">' +
            '<div style="display:flex;align-items:flex-start;gap:0.9rem;">' +
              '<div class="rf-pc-cat-icon" style="--rf-cat-accent:' + cat.accent + ';--rf-cat-soft:' + cat.soft + ';--rf-cat-border:' + cat.border + ';">' + cat.iconSvg + '</div>' +
              '<div>' +
                '<h1 class="rf-pc-title">' + escapeHtml(cat.name) + '</h1>' +
                '<p class="rf-pc-subtitle">' + escapeHtml(cat.desc) + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="rf-pc-hero-actions">' +
              '<a href="#projects" class="rf-pc-btn rf-pc-btn-secondary"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Tüm Kategoriler</a>' +
              (isAdmin
                ? '<button type="button" class="rf-pc-btn rf-pc-btn-primary" onclick="window.RotaliProjectCenter.openMaterialModal(null, \'' + cat.id + '\', \'' + escapeHtml(activeSub || '') + '\')">➕ Materyal Ekle</button>'
                : '') +
            '</div>' +
          '</div>' +
        '</section>' +

        etwinningSection +

        '<section class="rf-pc-filter-bar" aria-label="Alt kategori ve arama filtreleri">' +
          '<div class="rf-pc-sub-pills">' +
            '<button type="button" class="rf-pc-pill ' + (!activeSub ? 'active' : '') + '" onclick="window.location.hash=\'projects/' + cat.id + '\'">Tümü (' + allCatMats.length + ')</button>' +
            visibleSubs.map(function (sub) {
              var isAct = activeSub === sub;
              return '<button type="button" class="rf-pc-pill ' + (isAct ? 'active' : '') + '" onclick="window.location.hash=\'projects/' + cat.id + '/' + slugify(sub) + '\'">' + escapeHtml(sub) + ' (' + (subCounts[sub] || 0) + ')</button>';
            }).join('') +
            (isAdmin
              ? '<button type="button" class="rf-pc-pill" onclick="window.RotaliProjectCenter.promptAddSubcategory(\'' + cat.id + '\')">➕ Alt Kategori Ekle</button>'
              : '') +
          '</div>' +
          '<div class="rf-pc-controls-row">' +
            '<input id="rf-pc-search" class="rf-pc-input" type="search" placeholder="Bu kategoride başlık, açıklama veya etiket ara..." value="' + escapeHtml(state.searchQuery) + '" oninput="window.RotaliProjectCenter.setSearch(this.value)">' +
            '<select id="rf-pc-format" class="rf-pc-select" aria-label="Dosya türü filtresi" onchange="window.RotaliProjectCenter.setFormat(this.value)">' +
              '<option value="all"' + (state.formatFilter === 'all' ? ' selected' : '') + '>Tüm Dosya Türleri</option>' +
              '<option value="GAME"' + (state.formatFilter === 'GAME' ? ' selected' : '') + '>Etkileşimli Oyun (HTML5)</option>' +
              '<option value="PDF"' + (state.formatFilter === 'PDF' ? ' selected' : '') + '>PDF</option>' +
              '<option value="WORD"' + (state.formatFilter === 'WORD' ? ' selected' : '') + '>Word</option>' +
              '<option value="PPT"' + (state.formatFilter === 'PPT' ? ' selected' : '') + '>PowerPoint</option>' +
              '<option value="EXCEL"' + (state.formatFilter === 'EXCEL' ? ' selected' : '') + '>Excel</option>' +
              '<option value="IMAGE"' + (state.formatFilter === 'IMAGE' ? ' selected' : '') + '>Görsel (PNG/JPG)</option>' +
              '<option value="VIDEO"' + (state.formatFilter === 'VIDEO' ? ' selected' : '') + '>Video</option>' +
              '<option value="WEB"' + (state.formatFilter === 'WEB' ? ' selected' : '') + '>Web Bağlantısı</option>' +
            '</select>' +
            '<select id="rf-pc-sort" class="rf-pc-select" aria-label="Sıralama" onchange="window.RotaliProjectCenter.setSort(this.value)">' +
              '<option value="featured"' + (state.sortBy === 'featured' ? ' selected' : '') + '>Öne Çıkan ve Sıra</option>' +
              '<option value="newest"' + (state.sortBy === 'newest' ? ' selected' : '') + '>En Yeni</option>' +
              '<option value="year"' + (state.sortBy === 'year' ? ' selected' : '') + '>Yıla Göre</option>' +
              '<option value="az"' + (state.sortBy === 'az' ? ' selected' : '') + '>A–Z Sıralı</option>' +
            '</select>' +
          '</div>' +
        '</section>' +

        '<section id="rf-pc-results">' +
          renderCategoryResultsInner(filtered, cat.id) +
        '</section>' +
      '</div>';
  }

  function renderCategoryResultsInner(list, catId) {
    if (!list || list.length === 0) {
      return '' +
        '<div class="rf-pc-admin-card" style="text-align:center;padding:2.5rem 1rem;">' +
          '<h3 class="rf-pc-mat-title">Bu filtreye uygun materyal bulunamadı</h3>' +
          '<p class="rf-pc-cat-desc">Arama terimini temizleyebilir veya farklı bir alt kategori seçebilirsiniz.</p>' +
        '</div>';
    }
    return '<div class="rf-pc-mat-grid">' + list.map(function (m) { return renderMaterialCardHtml(m, catId); }).join('') + '</div>';
  }

  function renderEtwinningProjectPage(container, slug) {
    var projects = getEtwinningProjects();
    var project = projects.find(function (p) { return p.slug === slug; }) || projects[0];
    if (!project) {
      renderCategoryPage(container, 'etwinning');
      return;
    }
    var isAdmin = isAdminUser();
    var mats = getMaterialsForCategory('etwinning', null, { includeHidden: isAdmin }).filter(function (m) {
      return m.etwinningProjectSlug === project.slug;
    });

    container.innerHTML = '' +
      '<div class="rf-pc-wrap">' +
        '<nav class="rf-pc-breadcrumb" aria-label="Sayfa yolu">' +
          '<a href="#home">Ana Sayfa</a> <span>›</span> ' +
          '<a href="#projects">Projeler</a> <span>›</span> ' +
          '<a href="#projects/etwinning">eTwinning</a> <span>›</span> ' +
          '<span>' + escapeHtml(project.title) + '</span>' +
        '</nav>' +
        '<section class="rf-pc-hero">' +
          '<div class="rf-pc-hero-top">' +
            '<div>' +
              '<span class="rf-pc-kicker">eTwinning Projesi • ' + escapeHtml(project.year || '2026') + '</span>' +
              '<h1 class="rf-pc-title">' + escapeHtml(project.title) + '</h1>' +
              '<p class="rf-pc-subtitle">' + escapeHtml(project.summary || project.subtitle || '') + '</p>' +
            '</div>' +
            '<div class="rf-pc-hero-actions">' +
              '<a href="#projects/etwinning" class="rf-pc-btn rf-pc-btn-secondary">← eTwinning Kategorisi</a>' +
              (isAdmin
                ? '<button type="button" class="rf-pc-btn rf-pc-btn-primary" onclick="window.RotaliProjectCenter.openMaterialModal(null, \'etwinning\', \'Posterler ve Materyaller\', \'' + escapeHtml(project.slug) + '\')">➕ Projeye Materyal Ekle</button>'
                : '') +
            '</div>' +
          '</div>' +
        '</section>' +
        '<div class="rf-pc-section-head">' +
          '<h2 class="rf-pc-section-title">Proje Materyalleri ve Ortak Ürünler (' + mats.length + ')</h2>' +
        '</div>' +
        renderCategoryResultsInner(sortMaterials(mats, 'featured'), 'etwinning') +
      '</div>';
  }

  function renderAdminPage(container) {
    if (!isAdminUser()) {
      container.innerHTML = '' +
        '<div class="rf-pc-wrap">' +
          '<div class="rf-pc-admin-card" style="max-width:520px;margin:2rem auto;text-align:center;">' +
            '<h1 class="rf-pc-title" style="font-size:1.4rem;">Yönetici Yetkisi Gerekli</h1>' +
            '<p class="rf-pc-cat-desc" style="margin-bottom:1.25rem;">Proje Merkezi yönetim panelini açmak için öğretmen/yönetici girişi yapın.</p>' +
            '<div style="display:flex;justify-content:center;gap:0.6rem;flex-wrap:wrap;">' +
              '<button type="button" class="rf-pc-btn rf-pc-btn-primary" onclick="window.openAdminLoginModal && window.openAdminLoginModal(function(){ window.handleRouteChange && window.handleRouteChange(); })">Yönetici Girişi</button>' +
              '<a href="#projects" class="rf-pc-btn rf-pc-btn-secondary">Proje Merkezine Dön</a>' +
            '</div>' +
          '</div>' +
        '</div>';
      return;
    }

    var allCustomProj = getAllProjectMaterials({ includeHidden: true }).filter(function (m) { return !m.isBuiltin; });
    var pending = allCustomProj.filter(function (m) { return !isValidMainCategory(m.projectCategory); });
    var etwProjects = getEtwinningProjects();

    var bodyHtml = '';
    if (state.adminTab === 'pending') {
      bodyHtml = '' +
        '<div class="rf-pc-admin-card">' +
          '<h2 class="rf-pc-section-title" style="margin-bottom:0.4rem;">Sınıflandırılmayı Bekleyen Materyaller (' + pending.length + ')</h2>' +
          '<p class="rf-pc-cat-desc" style="margin-bottom:1rem;">Kategorisi belirsiz içerikler rastgele dağıtılmaz. Buradan uygun ana kategoriye ve alt kategoriye atayabilirsiniz.</p>' +
          (pending.length === 0
            ? '<p class="rf-pc-cat-desc">Tüm proje materyalleri sınıflandırılmış durumda.</p>'
            : '<div class="rf-pc-admin-table-wrap"><table class="rf-pc-admin-table"><thead><tr><th>Materyal</th><th>Tür</th><th>Ana Kategori</th><th>Alt Kategori</th><th>İşlem</th></tr></thead><tbody>' +
              pending.map(function (m) {
                return '' +
                  '<tr>' +
                    '<td><strong>' + escapeHtml(m.cleanTitle) + '</strong><div style="font-size:0.75rem;color:var(--rf-text-muted);">' + escapeHtml(m.fileUrl || '') + '</div></td>' +
                    '<td>' + escapeHtml(m.format || 'DOKÜMAN') + '</td>' +
                    '<td>' +
                      '<select class="rf-pc-select" id="pend-cat-' + escapeHtml(m.id) + '" onchange="window.RotaliProjectCenter.syncSubSelect(\'' + escapeHtml(m.id) + '\')">' +
                        '<option value="">Kategori Seçin...</option>' +
                        PROJECT_CATEGORIES.map(function (c) { return '<option value="' + c.id + '">' + escapeHtml(c.shortName) + '</option>'; }).join('') +
                      '</select>' +
                    '</td>' +
                    '<td>' +
                      '<select class="rf-pc-select" id="pend-sub-' + escapeHtml(m.id) + '"><option value="">Önce kategori seçin</option></select>' +
                    '</td>' +
                    '<td style="white-space:nowrap;">' +
                      '<button type="button" class="rf-pc-btn rf-pc-btn-emerald" onclick="window.RotaliProjectCenter.assignPending(\'' + escapeHtml(m.id) + '\')">Kaydet</button>' +
                    '</td>' +
                  '</tr>';
              }).join('') +
              '</tbody></table></div>') +
        '</div>';
    } else if (state.adminTab === 'subcategories') {
      bodyHtml = '' +
        '<div class="rf-pc-admin-card">' +
          '<h2 class="rf-pc-section-title" style="margin-bottom:0.4rem;">Alt Kategori Yönetimi</h2>' +
          '<p class="rf-pc-cat-desc" style="margin-bottom:1rem;">6 ana kategori sistem bütünlüğü için kilitlidir; buradan mevcut 6 ana kategori altına yeni alt kategoriler ekleyebilirsiniz.</p>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:1rem;">' +
            PROJECT_CATEGORIES.map(function (cat) {
              var subs = getSubcategoriesForCategory(cat.id);
              var customSubs = getCustomSubcategoriesMap()[cat.id] || [];
              return '' +
                '<div class="rf-pc-etw-card">' +
                  '<div>' +
                    '<h3 class="rf-pc-mat-title" style="margin-top:0;">' + escapeHtml(cat.shortName) + '</h3>' +
                    '<div class="rf-pc-sub-pills" style="margin-bottom:0.75rem;">' +
                      subs.map(function (s) {
                        var isCustom = customSubs.indexOf(s) >= 0;
                        return '<span class="rf-pc-badge">' + escapeHtml(s) +
                          (isCustom ? ' <button type="button" style="border:none;background:none;cursor:pointer;color:#dc2626;font-weight:900;" onclick="window.RotaliProjectCenter.deleteSubcategory(\'' + cat.id + '\',\'' + escapeHtml(s) + '\')" title="Özel alt kategoriyi sil">×</button>' : '') +
                        '</span>';
                      }).join('') +
                    '</div>' +
                  '</div>' +
                  '<div style="display:flex;gap:0.45rem;">' +
                    '<input type="text" class="rf-pc-input" id="new-sub-' + cat.id + '" placeholder="Yeni alt kategori adı...">' +
                    '<button type="button" class="rf-pc-btn rf-pc-btn-primary" onclick="window.RotaliProjectCenter.submitNewSubcategory(\'' + cat.id + '\')">Ekle</button>' +
                  '</div>' +
                '</div>';
            }).join('') +
          '</div>' +
        '</div>';
    } else if (state.adminTab === 'etwinning-projects') {
      bodyHtml = '' +
        '<div class="rf-pc-admin-card">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;margin-bottom:1rem;">' +
            '<div><h2 class="rf-pc-section-title" style="margin:0;">eTwinning Proje Sayfaları</h2><p class="rf-pc-cat-desc">Her eTwinning projesi için ayrı sayfa ve materyal grubu tanımlayın.</p></div>' +
          '</div>' +
          '<div class="rf-pc-etw-grid" style="margin-bottom:1.25rem;">' +
            etwProjects.map(function (p) {
              return '<div class="rf-pc-etw-card"><div><h3 class="rf-pc-mat-title">' + escapeHtml(p.title) + '</h3><p class="rf-pc-mat-desc">' + escapeHtml(p.summary || '') + '</p></div><a href="#projects/etwinning/proje/' + escapeHtml(p.slug) + '" class="rf-pc-btn rf-pc-btn-secondary">Sayfayı Görüntüle</a></div>';
            }).join('') +
          '</div>' +
          '<div style="border-top:1px solid var(--rf-border);padding-top:1rem;">' +
            '<h3 class="rf-pc-mat-title">Yeni eTwinning Proje Sayfası Oluştur</h3>' +
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.65rem;margin-top:0.6rem;">' +
              '<input id="etw-new-title" class="rf-pc-input" placeholder="Proje Adı">' +
              '<input id="etw-new-year" class="rf-pc-input" placeholder="Yıl (örn. 2026)" value="2026">' +
              '<input id="etw-new-summary" class="rf-pc-input" placeholder="Kısa proje özeti">' +
              '<button type="button" class="rf-pc-btn rf-pc-btn-primary" onclick="window.RotaliProjectCenter.submitNewEtwinningProject()">Proje Sayfası Oluştur</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    } else {
      var listMats = sortMaterials(allCustomProj, 'featured').filter(function (m) {
        if (state.adminCategoryFilter !== 'all') {
          if (state.adminCategoryFilter === 'unclassified') return !isValidMainCategory(m.projectCategory);
          return materialMatchesCategory(m, state.adminCategoryFilter, null);
        }
        return true;
      });
      bodyHtml = '' +
        '<div class="rf-pc-admin-card">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:1rem;">' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;">' +
              '<select id="rf-pc-admin-cat-filter" class="rf-pc-select" style="width:auto;" onchange="window.RotaliProjectCenter.setAdminCatFilter(this.value)">' +
                '<option value="all"' + (state.adminCategoryFilter === 'all' ? ' selected' : '') + '>Tüm Kategoriler</option>' +
                '<option value="unclassified"' + (state.adminCategoryFilter === 'unclassified' ? ' selected' : '') + '>Sınıflandırılmayı Bekleyen</option>' +
                PROJECT_CATEGORIES.map(function (c) {
                  return '<option value="' + c.id + '"' + (state.adminCategoryFilter === c.id ? ' selected' : '') + '>' + escapeHtml(c.shortName) + '</option>';
                }).join('') +
              '</select>' +
              '<button type="button" class="rf-pc-btn rf-pc-btn-primary" onclick="window.RotaliProjectCenter.openMaterialModal()">➕ Yeni Materyal Ekle</button>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.45rem;">' +
              '<select id="bulk-move-cat" class="rf-pc-select" style="width:auto;" onchange="window.RotaliProjectCenter.syncBulkSubSelect()">' +
                '<option value="">Toplu Taşı: Ana Kategori...</option>' +
                PROJECT_CATEGORIES.map(function (c) { return '<option value="' + c.id + '">' + escapeHtml(c.shortName) + '</option>'; }).join('') +
              '</select>' +
              '<select id="bulk-move-sub" class="rf-pc-select" style="width:auto;"><option value="">Alt Kategori...</option></select>' +
              '<button type="button" class="rf-pc-btn rf-pc-btn-amber" onclick="window.RotaliProjectCenter.applyBulkMove()">Seçilenleri Taşı</button>' +
            '</div>' +
          '</div>' +

          '<div class="rf-pc-admin-table-wrap">' +
            '<table class="rf-pc-admin-table">' +
              '<thead><tr><th><input type="checkbox" aria-label="Tümünü seç" onchange="window.RotaliProjectCenter.toggleAllSelect(this.checked)"></th><th>Başlık & Dosya</th><th>Kategori</th><th>Durum / İzinler</th><th>İşlemler</th></tr></thead>' +
              '<tbody>' +
                listMats.map(function (m) {
                  var cObj = getCategoryById(m.projectCategory);
                  var isPub = String(m.visibility || 'public').toLowerCase() !== 'draft';
                  return '' +
                    '<tr>' +
                      '<td><input type="checkbox" class="rf-pc-row-chk" value="' + escapeHtml(m.id) + '" ' + (state.selectedIds[m.id] ? 'checked' : '') + ' onchange="window.RotaliProjectCenter.toggleRowSelect(\'' + escapeHtml(m.id) + '\', this.checked)"></td>' +
                      '<td><strong>' + escapeHtml(m.cleanTitle) + '</strong><div style="font-size:0.75rem;color:var(--rf-text-muted);">' + escapeHtml(m.format || '') + (m.projectYear ? ' • ' + escapeHtml(m.projectYear) : '') + '</div></td>' +
                      '<td>' + (cObj ? escapeHtml(cObj.shortName) + (m.projectSubcategory ? ' › ' + escapeHtml(m.projectSubcategory) : '') : '<em>Bekliyor</em>') + '</td>' +
                      '<td style="white-space:nowrap;">' +
                        '<button type="button" class="rf-pc-badge" onclick="window.RotaliProjectCenter.toggleField(\'' + escapeHtml(m.id) + '\', \'visibility\')">' + (isPub ? 'Yayında' : 'Gizli') + '</button> ' +
                        '<button type="button" class="rf-pc-badge" onclick="window.RotaliProjectCenter.toggleField(\'' + escapeHtml(m.id) + '\', \'featured\')">' + (m.featured ? '★ Öne Çıkan' : '☆ Normal') + '</button> ' +
                        '<button type="button" class="rf-pc-badge" onclick="window.RotaliProjectCenter.toggleField(\'' + escapeHtml(m.id) + '\', \'allowDownload\')">' + (m.allowDownload ? '⬇ İndirme Açık' : '🚫 İndirme Kapalı') + '</button>' +
                      '</td>' +
                      '<td style="white-space:nowrap;">' +
                        '<button type="button" class="rf-pc-btn rf-pc-btn-secondary" style="min-height:36px;padding:0.25rem 0.5rem;" onclick="window.RotaliProjectCenter.moveOrder(\'' + escapeHtml(m.id) + '\', -1)" title="Yukarı Taşı">↑</button> ' +
                        '<button type="button" class="rf-pc-btn rf-pc-btn-secondary" style="min-height:36px;padding:0.25rem 0.5rem;" onclick="window.RotaliProjectCenter.moveOrder(\'' + escapeHtml(m.id) + '\', 1)" title="Aşağı Taşı">↓</button> ' +
                        '<button type="button" class="rf-pc-btn rf-pc-btn-primary" style="min-height:36px;padding:0.25rem 0.65rem;background:#2563eb;border-color:#2563eb;" onclick="window.RotaliProjectCenter.openMaterialModal(\'' + escapeHtml(m.id) + '\')">Düzenle</button> ' +
                        '<button type="button" class="rf-pc-btn" style="min-height:36px;padding:0.25rem 0.65rem;background:#dc2626;color:#fff;border:1px solid #dc2626;" onclick="(window.RotaliAdminActions ? window.RotaliAdminActions.openDeleteConfirm(\'' + escapeHtml(m.id) + '\') : deleteCustomMaterial(\'' + escapeHtml(m.id) + '\'))">Sil</button>' +
                      '</td>' +
                    '</tr>';
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>';
    }

    container.innerHTML = '' +
      '<div class="rf-pc-wrap">' +
        '<nav class="rf-pc-breadcrumb" aria-label="Sayfa yolu"><a href="#home">Ana Sayfa</a> <span>›</span> <a href="#projects">Projeler</a> <span>›</span> <span>Yönetici Paneli</span></nav>' +
        '<section class="rf-pc-hero">' +
          '<div class="rf-pc-hero-top">' +
            '<div>' +
              '<h1 class="rf-pc-title">Proje Merkezi Yönetici Paneli</h1>' +
              '<p class="rf-pc-subtitle">Materyal ekleme, düzenleme, toplu taşıma ve alt kategori yönetimi (6 ana kategori kilitlidir).</p>' +
            '</div>' +
            '<div class="rf-pc-hero-actions">' +
              '<a href="#projects" class="rf-pc-btn rf-pc-btn-secondary">← Proje Merkezine Dön</a>' +
              '<button type="button" class="rf-pc-btn rf-pc-btn-primary" onclick="window.RotaliProjectCenter.openMaterialModal()">➕ Yeni Materyal Ekle</button>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<div class="rf-pc-admin-tabs">' +
          '<button type="button" class="rf-pc-pill ' + (state.adminTab === 'pending' ? 'active' : '') + '" onclick="window.RotaliProjectCenter.setAdminTab(\'pending\')">⏳ Sınıflandırılmayı Bekleyen (' + pending.length + ')</button>' +
          '<button type="button" class="rf-pc-pill ' + (state.adminTab === 'materials' ? 'active' : '') + '" onclick="window.RotaliProjectCenter.setAdminTab(\'materials\')">📦 Materyaller & Toplu Taşıma (' + allCustomProj.length + ')</button>' +
          '<button type="button" class="rf-pc-pill ' + (state.adminTab === 'subcategories' ? 'active' : '') + '" onclick="window.RotaliProjectCenter.setAdminTab(\'subcategories\')">🗂️ Alt Kategoriler</button>' +
          '<button type="button" class="rf-pc-pill ' + (state.adminTab === 'etwinning-projects' ? 'active' : '') + '" onclick="window.RotaliProjectCenter.setAdminTab(\'etwinning-projects\')">🌍 eTwinning Proje Sayfaları</button>' +
        '</div>' +
        bodyHtml +
      '</div>';
  }

  function persistUpdatedMaterial(updatedRecord, isEdit) {
    var allList = getRawCustomMaterials().slice();
    var idx = allList.findIndex(function (x) { return x && x.id === updatedRecord.id; });
    if (idx >= 0) {
      allList[idx] = updatedRecord;
    } else {
      allList.unshift(updatedRecord);
    }
    if (typeof global.saveCustomMaterialsSafe === 'function') {
      global.saveCustomMaterialsSafe(allList);
    } else if (typeof localStorage !== 'undefined') {
      localStorage.setItem('rotali_custom_materials', JSON.stringify(allList));
    }
    if (global.CloudManager && typeof global.CloudManager.upsertMaterials === 'function') {
      global.CloudManager.upsertMaterials([updatedRecord], { isEdit: Boolean(isEdit) }).catch(function () {});
    }
  }

  function openMaterialModal(editId, defaultCat, defaultSub, defaultEtwSlug) {
    if (!isAdminUser()) return;
    var existing = editId ? getAllProjectMaterials({ includeHidden: true }).find(function (m) { return m.id === editId; }) : null;
    var isEdit = Boolean(existing && !existing.isBuiltin);
    var catVal = (existing && existing.projectCategory) || defaultCat || 'tubitak-2204b';
    var subs = getSubcategoriesForCategory(catVal);
    var subVal = (existing && existing.projectSubcategory) || defaultSub || subs[0] || '';
    var secList = (existing && Array.isArray(existing.secondaryCategories)) ? existing.secondaryCategories : [];
    var etwProjects = getEtwinningProjects();

    var backdrop = document.getElementById('rf-pc-modal-root');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'rf-pc-modal-root';
      document.body.appendChild(backdrop);
    }

    backdrop.className = 'rf-pc-modal-backdrop';
    backdrop.innerHTML = '' +
      '<div class="rf-pc-modal-box" role="dialog" aria-modal="true" aria-labelledby="rf-pc-modal-heading">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:1rem;padding-bottom:0.75rem;border-bottom:1px solid var(--rf-border);">' +
          '<h2 id="rf-pc-modal-heading" class="rf-pc-section-title" style="margin:0;">' + (isEdit ? 'Proje Materyalini Düzenle' : 'Yeni Proje Materyali Ekle') + '</h2>' +
          '<button type="button" class="rf-pc-btn rf-pc-btn-secondary" style="min-height:38px;" onclick="window.RotaliProjectCenter.closeModal()">✕ Kapat</button>' +
        '</div>' +
        '<form id="rf-pc-material-form" style="display:grid;gap:0.85rem;">' +
          '<input type="hidden" id="rf-pc-f-id" value="' + escapeHtml((existing && existing.id) || '') + '">' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.75rem;">' +
            '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Ana Kategori (6 Kilitli)</label>' +
              '<select id="rf-pc-f-cat" class="rf-pc-select" onchange="window.RotaliProjectCenter.onModalCatChange()">' +
                PROJECT_CATEGORIES.map(function (c) { return '<option value="' + c.id + '"' + (c.id === catVal ? ' selected' : '') + '>' + escapeHtml(c.shortName) + '</option>'; }).join('') +
              '</select></div>' +
            '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Alt Kategori</label>' +
              '<select id="rf-pc-f-sub" class="rf-pc-select">' +
                subs.map(function (s) { return '<option value="' + escapeHtml(s) + '"' + (s === subVal ? ' selected' : '') + '>' + escapeHtml(s) + '</option>'; }).join('') +
              '</select></div>' +
          '</div>' +
          '<div>' +
            '<label class="rf-pc-badge" style="margin-bottom:0.3rem;">İkincil Kategoriler (Tekrar Dosya Yüklemeden Çoklu İlişkilendirme)</label>' +
            '<div style="display:flex;flex-wrap:wrap;gap:0.5rem;">' +
              PROJECT_CATEGORIES.map(function (c) {
                var checked = secList.some(function (s) { return s.category === c.id; });
                return '<label class="rf-pc-pill" style="min-height:36px;"><input type="checkbox" name="rf_pc_sec_cat" value="' + c.id + '"' + (checked ? ' checked' : '') + '> ' + escapeHtml(c.shortName) + '</label>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Materyal Başlığı</label>' +
            '<input id="rf-pc-f-title" class="rf-pc-input" required value="' + escapeHtml((existing && existing.cleanTitle) || '') + '" placeholder="Örn: TÜBİTAK 2204-B Örnek Rapor"></div>' +
          '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Kısa Açıklama</label>' +
            '<textarea id="rf-pc-f-desc" class="rf-pc-textarea" placeholder="Materyalin amacı ve içeriği...">' + escapeHtml((existing && existing.desc) || '') + '</textarea></div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.75rem;">' +
            '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Dosya Türü</label>' +
              '<select id="rf-pc-f-format" class="rf-pc-select">' +
                ['PDF', 'DOCX', 'PPTX', 'XLSX', 'PNG', 'JPG', 'MP4', 'YouTube Video', 'Web'].map(function (f) {
                  return '<option value="' + f + '"' + ((existing && existing.format === f) ? ' selected' : '') + '>' + f + '</option>';
                }).join('') +
              '</select></div>' +
            '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Proje / Yarışma Yılı</label>' +
              '<input id="rf-pc-f-year" class="rf-pc-input" value="' + escapeHtml((existing && existing.projectYear) || '2026') + '" placeholder="2026"></div>' +
            '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Sıra No</label>' +
              '<input id="rf-pc-f-order" type="number" class="rf-pc-input" value="' + escapeHtml((existing && existing.sortOrder != null) ? existing.sortOrder : 10) + '"></div>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.75rem;">' +
            '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Dosya Yükle (PDF, Word, PPTX, Excel, Görsel, Video)</label>' +
              '<input id="rf-pc-f-file" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.mp4" class="rf-pc-input"></div>' +
            '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">veya Dosya / Web Bağlantısı URL</label>' +
              '<input id="rf-pc-f-url" class="rf-pc-input" value="' + escapeHtml((existing && existing.fileUrl) || '') + '" placeholder="https://..."></div>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.75rem;">' +
            '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Kapak Görseli URL</label>' +
              '<input id="rf-pc-f-cover" class="rf-pc-input" value="' + escapeHtml((existing && (existing.imageUrl || existing.cover)) || '') + '" placeholder="Boş bırakılabilir"></div>' +
            '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">Etiketler (virgülle)</label>' +
              '<input id="rf-pc-f-tags" class="rf-pc-input" value="' + escapeHtml((existing && Array.isArray(existing.tags)) ? existing.tags.join(', ') : 'proje, fen') + '"></div>' +
          '</div>' +
          '<div><label class="rf-pc-badge" style="margin-bottom:0.3rem;">eTwinning Proje Sayfası (İsteğe bağlı)</label>' +
            '<select id="rf-pc-f-etw" class="rf-pc-select">' +
              '<option value="">Bağlı Proje Yok</option>' +
              etwProjects.map(function (p) {
                var sel = ((existing && existing.etwinningProjectSlug) || defaultEtwSlug || '') === p.slug;
                return '<option value="' + escapeHtml(p.slug) + '"' + (sel ? ' selected' : '') + '>' + escapeHtml(p.title) + '</option>';
              }).join('') +
            '</select></div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:0.75rem;">' +
            '<label class="rf-pc-pill" style="min-height:38px;"><input type="checkbox" id="rf-pc-f-download"' + ((!existing || existing.allowDownload !== false) ? ' checked' : '') + '> İndirme İzni Açık</label>' +
            '<label class="rf-pc-pill" style="min-height:38px;"><input type="checkbox" id="rf-pc-f-public"' + ((!existing || String(existing.visibility || 'public') !== 'draft') ? ' checked' : '') + '> Yayında (Gizli değil)</label>' +
            '<label class="rf-pc-pill" style="min-height:38px;"><input type="checkbox" id="rf-pc-f-feat"' + ((existing && existing.featured) ? ' checked' : '') + '> Öne Çıkan Materyal</label>' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:0.6rem;padding-top:0.5rem;">' +
            '<button type="button" class="rf-pc-btn rf-pc-btn-secondary" onclick="window.RotaliProjectCenter.closeModal()">İptal</button>' +
            '<button type="submit" class="rf-pc-btn rf-pc-btn-emerald">Kaydet</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    var form = document.getElementById('rf-pc-material-form');
    if (form) {
      form.onsubmit = function (e) {
        e.preventDefault();
        submitMaterialForm(existing);
      };
    }
  }

  async function submitMaterialForm(existing) {
    var catId = document.getElementById('rf-pc-f-cat').value;
    if (!isValidMainCategory(catId)) return;
    var subName = document.getElementById('rf-pc-f-sub').value;
    var titleVal = cleanMaterialTitle(document.getElementById('rf-pc-f-title').value);
    var descVal = document.getElementById('rf-pc-f-desc').value.trim();
    var formatVal = document.getElementById('rf-pc-f-format').value;
    var yearVal = document.getElementById('rf-pc-f-year').value.trim();
    var orderVal = parseInt(document.getElementById('rf-pc-f-order').value || '10', 10);
    var fileUrlVal = document.getElementById('rf-pc-f-url').value.trim();
    var coverVal = document.getElementById('rf-pc-f-cover').value.trim();
    var tagsRaw = document.getElementById('rf-pc-f-tags').value;
    var etwSlug = document.getElementById('rf-pc-f-etw').value;
    var allowDl = document.getElementById('rf-pc-f-download').checked;
    var isPublic = document.getElementById('rf-pc-f-public').checked;
    var isFeat = document.getElementById('rf-pc-f-feat').checked;

    var secChecked = [];
    document.querySelectorAll('input[name="rf_pc_sec_cat"]:checked').forEach(function (chk) {
      if (chk.value !== catId && isValidMainCategory(chk.value)) {
        var subs = getSubcategoriesForCategory(chk.value);
        secChecked.push({ category: chk.value, subcategory: subs[0] || '' });
      }
    });

    var fileInput = document.getElementById('rf-pc-f-file');
    var uploadedFile = fileInput && fileInput.files && fileInput.files[0];
    var fileNameVal = (existing && existing.fileName) || '';

    if (uploadedFile) {
      fileNameVal = uploadedFile.name;
      if (global.RotaliCloud && typeof global.RotaliCloud.uploadFile === 'function') {
        try {
          var upRes = await global.RotaliCloud.uploadFile(uploadedFile, 'materials');
          if (upRes && upRes.url) fileUrlVal = upRes.url;
        } catch (err) {}
      }
      if (!fileUrlVal && typeof global.autoExtractCoverFromFile === 'function') {
        try {
          var ext = (uploadedFile.name.split('.').pop() || '').toLowerCase();
          var extracted = await global.autoExtractCoverFromFile(uploadedFile, ext);
          if (extracted && !coverVal) coverVal = extracted;
        } catch (e) {}
      }
    }

    var nowIso = new Date().toISOString();
    var idVal = (existing && existing.id) || ('mat-proj-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6));
    var record = Object.assign({}, existing || {}, {
      id: idVal,
      grade: 'projeler',
      category: 'projeler',
      targetSection: 'projeler',
      unit: (getCategoryById(catId) ? getCategoryById(catId).shortName : 'Proje Merkezi') + (subName ? ' > ' + subName : ''),
      title: titleVal,
      desc: descVal || 'Rotalı Fenci Proje Merkezi materyali.',
      format: formatVal || 'PDF',
      fileName: fileNameVal || titleVal,
      fileUrl: fileUrlVal || (existing && existing.fileUrl) || '#',
      imageUrl: coverVal || (existing && existing.imageUrl) || '',
      kapakResmi: coverVal || (existing && existing.kapakResmi) || '',
      cover: coverVal || (existing && existing.cover) || '',
      tags: tagsRaw.split(',').map(function (t) { return t.trim(); }).filter(Boolean),
      projectCategory: catId,
      projectSubcategory: subName,
      secondaryCategories: secChecked,
      etwinningProjectSlug: etwSlug || '',
      projectYear: yearVal,
      sortOrder: Number.isNaN(orderVal) ? 10 : orderVal,
      allowDownload: allowDl,
      visibility: isPublic ? 'public' : 'draft',
      featured: isFeat,
      createdAt: (existing && existing.createdAt) || nowIso,
      updatedAt: nowIso
    });

    persistUpdatedMaterial(record, Boolean(existing));
    closeModal();
    if (typeof global.showToast === 'function') {
      global.showToast('Proje materyali kaydedildi.', 'success');
    }
    rerenderCurrent();
  }

  function closeModal() {
    var el = document.getElementById('rf-pc-modal-root');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function viewMaterial(matId) {
    var mat = getAllProjectMaterials({ includeHidden: true }).find(function (m) { return m.id === matId; });
    if (!mat) return;
    if (mat.fileUrl && (/\.html(\?|$)/i.test(mat.fileUrl) || String(mat.format || '').toUpperCase().indexOf('OYUN') >= 0)) {
      if (typeof global.openInteractiveGameModal === 'function') {
        global.openInteractiveGameModal(mat.fileUrl, mat.cleanTitle);
        return;
      }
      if (typeof global.open === 'function') {
        global.open(mat.fileUrl, '_blank', 'noopener,noreferrer');
        return;
      }
    }
    if (mat._builtinType === 'codeweek' && typeof global.openCodeWeekImageModal === 'function') {
      var cwList = typeof global.getCodeWeekActivitiesWithCustom === 'function'
        ? global.getCodeWeekActivitiesWithCustom()
        : (global.DEFAULT_CODEWEEK_ACTIVITIES || []);
      var act = cwList.find(function (a) { return a.id === mat._codeweekId; });
      if (act) {
        global.openCodeWeekImageModal(act);
        return;
      }
    }
    if (mat._builtinType === 'template' && typeof global.openProjectTemplateModal === 'function') {
      global.openProjectTemplateModal(mat._templateId || 'tubitak-2204b');
      return;
    }
    if (typeof global.openOrDownloadMaterial === 'function') {
      global.openOrDownloadMaterial(mat.id, mat.fileUrl || '#', mat.fileName || mat.cleanTitle, 'projeler', mat.cleanTitle, mat.format);
      return;
    }
    if (mat.fileUrl && mat.fileUrl !== '#') {
      global.open(mat.fileUrl, '_blank', 'noopener,noreferrer');
    }
  }

  var lastContainer = null;
  var lastHash = 'projects';

  function rerenderCurrent() {
    if (lastContainer) render(lastContainer, lastHash);
  }

  function updateCategoryResultsInPlace() {
    if (typeof document === 'undefined') return false;
    var resultsEl = document.getElementById('rf-pc-results');
    if (!resultsEl) return false;
    var parts = String(lastHash || '').replace(/^#/, '').split('/');
    var catId = parts[1];
    if (!catId || !isValidMainCategory(catId)) return false;
    var isAdmin = isAdminUser();
    var allSubs = getSubcategoriesForCategory(catId);
    var subSlug = parts[2] ? decodeURIComponent(parts[2]) : '';
    var activeSub = subSlug ? (allSubs.find(function (s) { return slugify(s) === slugify(subSlug); }) || '') : '';
    var allCatMats = getMaterialsForCategory(catId, null, { includeHidden: isAdmin });
    var filtered = allCatMats.filter(function (m) {
      if (activeSub && !materialMatchesCategory(m, catId, activeSub)) return false;
      if (state.formatFilter !== 'all' && detectFormatGroup(m) !== state.formatFilter) return false;
      if (state.searchQuery.trim()) {
        var q = state.searchQuery.trim().toLocaleLowerCase('tr-TR');
        var hay = [m.cleanTitle, m.desc, m.projectSubcategory, m.projectYear].concat(m.tags || []).join(' ').toLocaleLowerCase('tr-TR');
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    resultsEl.innerHTML = renderCategoryResultsInner(sortMaterials(filtered, state.sortBy), catId);
    return true;
  }

  function render(container, activeHash) {
    if (!container) return;
    lastContainer = container;
    lastHash = String(activeHash || 'projects').replace(/^#/, '');

    if (lastHash === 'projects/guides') {
      renderCategoryPage(container, 'tubitak-2204b');
      return;
    }
    if (lastHash === 'projects/admin') {
      renderAdminPage(container);
      return;
    }
    var etwMatch = lastHash.match(/^projects\/etwinning\/proje\/([^/?#]+)/);
    if (etwMatch && etwMatch[1]) {
      renderEtwinningProjectPage(container, decodeURIComponent(etwMatch[1]));
      return;
    }
    var parts = lastHash.split('/');
    if (parts[0] === 'projects' && parts[1] && isValidMainCategory(parts[1])) {
      renderCategoryPage(container, parts[1], parts[2] ? decodeURIComponent(parts[2]) : '');
      return;
    }
    renderHub(container);
  }

  var api = {
    PROJECT_CATEGORIES: PROJECT_CATEGORIES,
    DEFAULT_ETWINNING_PROJECTS: DEFAULT_ETWINNING_PROJECTS,
    CUSTOM_SUBCATEGORIES_KEY: CUSTOM_SUBCATEGORIES_KEY,
    ETWINNING_PROJECTS_KEY: ETWINNING_PROJECTS_KEY,
    slugify: slugify,
    cleanMaterialTitle: cleanMaterialTitle,
    isValidMainCategory: isValidMainCategory,
    getCategoryById: getCategoryById,
    getSubcategoriesForCategory: getSubcategoriesForCategory,
    addCustomSubcategory: addCustomSubcategory,
    removeCustomSubcategory: removeCustomSubcategory,
    getEtwinningProjects: getEtwinningProjects,
    saveEtwinningProject: saveEtwinningProject,
    getAllProjectMaterials: getAllProjectMaterials,
    getMaterialsForCategory: getMaterialsForCategory,
    getUnclassifiedMaterials: getUnclassifiedMaterials,
    materialMatchesCategory: materialMatchesCategory,
    render: render,
    viewMaterial: viewMaterial,
    openMaterialModal: openMaterialModal,
    closeModal: closeModal,
    onModalCatChange: function () {
      var catEl = document.getElementById('rf-pc-f-cat');
      var subEl = document.getElementById('rf-pc-f-sub');
      if (!catEl || !subEl) return;
      var subs = getSubcategoriesForCategory(catEl.value);
      subEl.innerHTML = subs.map(function (s) { return '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + '</option>'; }).join('');
    },
    setSearch: function (val) {
      state.searchQuery = String(val || '');
      if (!updateCategoryResultsInPlace()) rerenderCurrent();
    },
    setFormat: function (val) {
      state.formatFilter = val || 'all';
      if (!updateCategoryResultsInPlace()) rerenderCurrent();
    },
    setSort: function (val) {
      state.sortBy = val || 'featured';
      if (!updateCategoryResultsInPlace()) rerenderCurrent();
    },
    setAdminTab: function (tab) { state.adminTab = tab || 'pending'; rerenderCurrent(); },
    setAdminCatFilter: function (cat) { state.adminCategoryFilter = cat || 'all'; rerenderCurrent(); },
    toggleRowSelect: function (id, checked) { state.selectedIds[id] = Boolean(checked); },
    toggleAllSelect: function (checked) {
      document.querySelectorAll('.rf-pc-row-chk').forEach(function (chk) {
        chk.checked = Boolean(checked);
        state.selectedIds[chk.value] = Boolean(checked);
      });
    },
    syncSubSelect: function (matId) {
      var catEl = document.getElementById('pend-cat-' + matId);
      var subEl = document.getElementById('pend-sub-' + matId);
      if (!catEl || !subEl) return;
      var subs = getSubcategoriesForCategory(catEl.value);
      subEl.innerHTML = subs.length
        ? subs.map(function (s) { return '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + '</option>'; }).join('')
        : '<option value="">Alt kategori yok</option>';
    },
    syncBulkSubSelect: function () {
      var catEl = document.getElementById('bulk-move-cat');
      var subEl = document.getElementById('bulk-move-sub');
      if (!catEl || !subEl) return;
      var subs = getSubcategoriesForCategory(catEl.value);
      subEl.innerHTML = subs.length
        ? subs.map(function (s) { return '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + '</option>'; }).join('')
        : '<option value="">Alt Kategori...</option>';
    },
    assignPending: function (matId) {
      var catEl = document.getElementById('pend-cat-' + matId);
      var subEl = document.getElementById('pend-sub-' + matId);
      var catId = catEl ? catEl.value : '';
      if (!isValidMainCategory(catId)) return;
      var existing = getAllProjectMaterials({ includeHidden: true }).find(function (m) { return m.id === matId; });
      if (!existing) return;
      existing.projectCategory = catId;
      existing.projectSubcategory = (subEl && subEl.value) || getSubcategoriesForCategory(catId)[0] || '';
      existing.unit = getCategoryById(catId).shortName + ' > ' + existing.projectSubcategory;
      existing.updatedAt = new Date().toISOString();
      persistUpdatedMaterial(existing, true);
      rerenderCurrent();
    },
    applyBulkMove: function () {
      var catEl = document.getElementById('bulk-move-cat');
      var subEl = document.getElementById('bulk-move-sub');
      var catId = catEl ? catEl.value : '';
      if (!isValidMainCategory(catId)) return;
      var subName = (subEl && subEl.value) || getSubcategoriesForCategory(catId)[0] || '';
      var ids = Object.keys(state.selectedIds).filter(function (id) { return state.selectedIds[id]; });
      if (ids.length === 0) return;
      var allList = getRawCustomMaterials().slice();
      var movedRecords = [];
      ids.forEach(function (id) {
        var idx = allList.findIndex(function (x) { return x && x.id === id; });
        if (idx >= 0) {
          var updated = Object.assign({}, normalizeProjectMaterial(allList[idx]), {
            projectCategory: catId,
            projectSubcategory: subName,
            unit: getCategoryById(catId).shortName + ' > ' + subName,
            updatedAt: new Date().toISOString()
          });
          allList[idx] = updated;
          movedRecords.push(updated);
        }
      });
      if (typeof global.saveCustomMaterialsSafe === 'function') global.saveCustomMaterialsSafe(allList);
      if (movedRecords.length > 0 && global.CloudManager && typeof global.CloudManager.upsertMaterials === 'function') {
        global.CloudManager.upsertMaterials(movedRecords, { isEdit: true }).catch(function () {});
      }
      state.selectedIds = {};
      rerenderCurrent();
    },
    toggleField: function (matId, field) {
      var existing = getAllProjectMaterials({ includeHidden: true }).find(function (m) { return m.id === matId; });
      if (!existing || existing.isBuiltin) return;
      if (field === 'visibility') {
        existing.visibility = String(existing.visibility || 'public') === 'draft' ? 'public' : 'draft';
      } else {
        existing[field] = !Boolean(existing[field]);
      }
      existing.updatedAt = new Date().toISOString();
      persistUpdatedMaterial(existing, true);
      rerenderCurrent();
    },
    moveOrder: function (matId, delta) {
      var existing = getAllProjectMaterials({ includeHidden: true }).find(function (m) { return m.id === matId; });
      if (!existing || existing.isBuiltin) return;
      existing.sortOrder = Math.max(0, Number(existing.sortOrder != null ? existing.sortOrder : 10) + delta);
      existing.updatedAt = new Date().toISOString();
      persistUpdatedMaterial(existing, true);
      rerenderCurrent();
    },
    promptAddSubcategory: function (catId) {
      var name = global.prompt ? global.prompt('Yeni alt kategori adını yazın:') : '';
      if (!name) return;
      var res = addCustomSubcategory(catId, name);
      if (res.ok) rerenderCurrent();
    },
    submitNewSubcategory: function (catId) {
      var inp = document.getElementById('new-sub-' + catId);
      if (!inp) return;
      var res = addCustomSubcategory(catId, inp.value);
      if (res.ok) rerenderCurrent();
    },
    deleteSubcategory: function (catId, name) {
      if (removeCustomSubcategory(catId, name)) rerenderCurrent();
    },
    submitNewEtwinningProject: function () {
      var titleEl = document.getElementById('etw-new-title');
      var yearEl = document.getElementById('etw-new-year');
      var sumEl = document.getElementById('etw-new-summary');
      if (!titleEl || !titleEl.value.trim()) return;
      var res = saveEtwinningProject({
        title: titleEl.value,
        year: yearEl ? yearEl.value : '2026',
        summary: sumEl ? sumEl.value : ''
      });
      if (res.ok) rerenderCurrent();
    }
  };

  global.RotaliProjectCenter = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
