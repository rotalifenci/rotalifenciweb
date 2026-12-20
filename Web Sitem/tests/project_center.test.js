const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const WEB_DIR = path.resolve(__dirname, '..');
const ProjectCenter = require(path.join(WEB_DIR, 'js', 'project-center.js'));

function setupMockEnv(materialsList, isAdmin = false) {
  const store = {
    rotali_custom_materials: JSON.stringify(materialsList),
    rotali_is_admin: isAdmin ? 'true' : 'false'
  };
  global.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  global.APP_MATERIALS_CACHE = materialsList;
  global.getCustomMaterialsList = () => materialsList;
  global.saveCustomMaterialsSafe = (next) => {
    global.APP_MATERIALS_CACHE = next;
    store.rotali_custom_materials = JSON.stringify(next);
  };
  global.DEFAULT_CODEWEEK_ACTIVITIES = [
    { id: 'cw-5-1', title: 'Geri Dönüşüm Robotu', image: 'assets/codeweek/5-sinif-etkinlik-1-geri-donusum-robotu.jpg', description: 'Test 1' },
    { id: 'cw-5-2', title: 'Temiz Dünya Algoritması', image: 'assets/codeweek/5-sinif-etkinlik-2-temiz-dunya-algoritmasi.jpg', description: 'Test 2' },
    { id: 'cw-6-1', title: 'Akıllı Sulama Kararları', image: 'assets/codeweek/6-sinif-etkinlik-1-akilli-sulama-kararlari.jpg', description: 'Test 3' },
    { id: 'cw-6-2', title: 'Geri Dönüşüm Dedektifi', image: 'assets/codeweek/6-sinif-etkinlik-2-geri-donusum-dedektifi.jpg', description: 'Test 4' },
    { id: 'cw-7-1', title: 'Akıllı Sera Algoritmaları', image: 'assets/codeweek/7-sinif-etkinlik-1-akilli-sera-algoritmalari.jpg', description: 'Test 5' },
    { id: 'cw-7-2', title: 'Yeşil Okul Veri Görevi', image: 'assets/codeweek/7-sinif-etkinlik-2-yesil-okul-veri-gorevi.jpg', description: 'Test 6' }
  ];
  return store;
}

function teardownMockEnv() {
  delete global.localStorage;
  delete global.APP_MATERIALS_CACHE;
  delete global.getCustomMaterialsList;
  delete global.saveCustomMaterialsSafe;
  delete global.DEFAULT_CODEWEEK_ACTIVITIES;
}

test('1. Tam olarak 6 kilitli ana kategori ve her biri için doğru alt kategori listeleri tanımlı olmalı', () => {
  const cats = ProjectCenter.PROJECT_CATEGORIES;
  assert.equal(cats.length, 6);
  assert.deepEqual(cats.map((c) => c.id), [
    'tubitak-2204b',
    'tubitak-4006',
    'teknofest',
    'etwinning',
    'stem',
    'yapay-zeka'
  ]);
  assert.equal(cats[0].subcategories.length, 11);
  assert.equal(cats[1].subcategories.length, 10);
  assert.equal(cats[2].subcategories.length, 9);
  assert.equal(cats[3].subcategories.length, 9);
  assert.equal(cats[4].subcategories.length, 9);
  assert.equal(cats[5].subcategories.length, 10);
  assert.equal(ProjectCenter.isValidMainCategory('yeni-uydurma-kategori'), false);
});

test('2. data/materials.json içindeki proje materyalleri URLleri ile korunmalı; sınıflandırılanlar ve 1 belirsiz kayıt bekleyenlerde olmalı', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB_DIR, 'data', 'materials.json'), 'utf8'));
  const list = Array.isArray(raw) ? raw : raw.materials;
  assert.ok(list.length >= 176);
  const projRows = list.filter((m) => m.grade === 'projeler');
  assert.equal(projRows.length, 12);

  setupMockEnv(list, false);
  try {
    const pending = ProjectCenter.getUnclassifiedMaterials();
    assert.equal(pending.length, 1);
    assert.equal(pending[0].id, 'mat-7e59c2aa-8400-4401-bd76-b633096aaf3c');
    assert.equal(pending[0].cleanTitle, 'Su Tasarrufu Videosu');

    const stemItems = ProjectCenter.getMaterialsForCategory('stem');
    assert.ok(stemItems.some((m) => m.id === 'mat-e92bf2be-d134-43a0-bd3e-2106ab3ac003'));
    assert.ok(stemItems.some((m) => m.id === 'mat-c5435b10-1eed-4dd5-8884-975ddf940b7a'));

    const etwItems = ProjectCenter.getMaterialsForCategory('etwinning');
    assert.ok(etwItems.some((m) => m.id === 'mat-99772910-9828-42ee-b630-31381cce5cc3'));

    const tubitakItems = ProjectCenter.getMaterialsForCategory('tubitak-2204b');
    const guide = tubitakItems.find((m) => m.id === 'mat-d50fcd5d-da6a-4f96-bdfc-eb4edd310215');
    assert.ok(guide);
    assert.ok(!guide.cleanTitle.includes('_'));
  } finally {
    teardownMockEnv();
  }
});

test('3. Yerleşik 6 CodeWeek çalışma kağıdı ve 2204-B şablonu katalogda korunmalı', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB_DIR, 'data', 'materials.json'), 'utf8'));
  const list = Array.isArray(raw) ? raw : raw.materials;
  setupMockEnv(list, false);
  try {
    const allProj = ProjectCenter.getAllProjectMaterials({ includeHidden: false });
    const cw = allProj.filter((m) => m._builtinType === 'codeweek');
    const tpl = allProj.filter((m) => m._builtinType === 'template');
    assert.equal(cw.length, 6);
    assert.equal(tpl.length, 1);
  } finally {
    teardownMockEnv();
  }
});

test('4. Çoklu kategori ilişkilendirmesi tek dosyayı kopyalamadan birden fazla kategoride gösterebilmeli', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB_DIR, 'data', 'materials.json'), 'utf8'));
  const list = Array.isArray(raw) ? raw : raw.materials;
  setupMockEnv(list, false);
  try {
    const yzCoding = ProjectCenter.getMaterialsForCategory('yapay-zeka', 'Kodlama ve Uygulama Geliştirme');
    assert.ok(yzCoding.some((m) => m.id === 'mat-c5435b10-1eed-4dd5-8884-975ddf940b7a'));
    const stemPosters = ProjectCenter.getMaterialsForCategory('stem', 'Posterler ve Materyaller');
    assert.ok(stemPosters.some((m) => m.id === 'mat-14a6e20c-06ac-4f32-9efc-e7a0fd37363d'));
  } finally {
    teardownMockEnv();
  }
});

test('5. Ziyaretçi görünümünde boş alt kategoriler gizlenmeli; yönetici panelinde tümü ve özel alt kategoriler görünmeli', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB_DIR, 'data', 'materials.json'), 'utf8'));
  const list = Array.isArray(raw) ? raw : raw.materials;

  setupMockEnv(list, false);
  try {
    const visitorContainer = { innerHTML: '' };
    ProjectCenter.render(visitorContainer, 'projects/tubitak-2204b');
    assert.ok(!visitorContainer.innerHTML.includes('Anketler ve Ölçekler'));
    assert.ok(visitorContainer.innerHTML.includes('Yarışma Rehberleri'));
  } finally {
    teardownMockEnv();
  }

  setupMockEnv(list, true);
  try {
    const res = ProjectCenter.addCustomSubcategory('teknofest', 'İHA Test Uçuşları');
    assert.equal(res.ok, true);
    const adminContainer = { innerHTML: '' };
    ProjectCenter.render(adminContainer, 'projects/teknofest');
    assert.ok(adminContainer.innerHTML.includes('İHA Test Uçuşları'));
  } finally {
    teardownMockEnv();
  }
});

test('6. Ana sayfada en fazla 3 son materyal gösterilmeli ve PROJELER. SINIF etiketi olmamalı', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB_DIR, 'data', 'materials.json'), 'utf8'));
  const list = Array.isArray(raw) ? raw : raw.materials;
  setupMockEnv(list, false);
  try {
    const hubContainer = { innerHTML: '' };
    ProjectCenter.render(hubContainer, 'projects');
    const cardMatches = hubContainer.innerHTML.match(/class="rf-pc-mat-card"/g) || [];
    assert.ok(cardMatches.length <= 3 && cardMatches.length >= 1);
    assert.ok(!/PROJELER\.\s*SINIF/i.test(hubContainer.innerHTML));
    assert.ok(hubContainer.innerHTML.includes('ROTALI FENCİ PROJE MERKEZİ'));
  } finally {
    teardownMockEnv();
  }
});

test('7. Kök dizin ve Web Sitem proje merkezi dosyaları birebir senkron olmalı', () => {
  const pairs = [
    ['css/project-center.css', 'css/project-center.css'],
    ['js/project-center.js', 'js/project-center.js'],
    ['data/materials.json', 'data/materials.json'],
    ['index.html', 'index.html'],
    ['js/app.js', 'js/app.js']
  ];
  for (const [webRel, rootRel] of pairs) {
    const a = fs.readFileSync(path.join(WEB_DIR, webRel), 'utf8');
    const b = fs.readFileSync(path.join(ROOT_DIR, rootRel), 'utf8');
    assert.equal(a, b, `Ayna uyuşmazlığı: ${webRel}`);
  }
});

test('8. Yönetici görünümü bekleyen materyalleri, 6 kilitli kategori kuralını ve eTwinning proje sayfasını doğru çalıştırmalı', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB_DIR, 'data', 'materials.json'), 'utf8'));
  const list = Array.isArray(raw) ? raw.map((x) => ({ ...x })) : raw.materials.map((x) => ({ ...x }));
  setupMockEnv(list, true);
  try {
    const adminContainer = { innerHTML: '' };
    ProjectCenter.render(adminContainer, 'projects/admin');
    assert.ok(adminContainer.innerHTML.includes('Sınıflandırılmayı Bekleyen Materyaller'));
    assert.ok(adminContainer.innerHTML.includes('Su Tasarrufu Videosu'));
    assert.ok(!adminContainer.innerHTML.includes('Ana Kategori Ekle'));

    const etwRes = ProjectCenter.saveEtwinningProject({
      title: 'Yeni Örnek eTwinning Projesi',
      year: '2026',
      summary: 'Özel proje sayfası test özeti.'
    });
    assert.equal(etwRes.ok, true);
    const etwContainer = { innerHTML: '' };
    ProjectCenter.render(etwContainer, `projects/etwinning/proje/${etwRes.project.slug}`);
    assert.ok(etwContainer.innerHTML.includes('Yeni Örnek eTwinning Projesi'));
  } finally {
    teardownMockEnv();
  }
});

test('9. eTwinning alanında kaldırılan Sivas proje kartı görünmemeli ve Üç Ülke Bir Macera HTML5 oyunu doğrudan açılmalı', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB_DIR, 'data', 'materials.json'), 'utf8'));
  const list = Array.isArray(raw) ? raw.map((x) => ({ ...x })) : raw.materials.map((x) => ({ ...x }));
  const store = setupMockEnv(list, false);
  store.rotali_etwinning_projects_v1 = JSON.stringify([
    { slug: 'sivastan-mavi-gelecege-suyun-izinde', title: "Sivas'tan Mavi Geleceğe: Suyun İzinde", year: '2026' }
  ]);
  let openedGame = null;
  global.openInteractiveGameModal = (url, title) => {
    openedGame = { url, title };
  };
  try {
    const etwContainer = { innerHTML: '' };
    ProjectCenter.render(etwContainer, 'projects/etwinning');
    assert.ok(!etwContainer.innerHTML.includes('Proje Sayfasını Aç'));
    assert.ok(etwContainer.innerHTML.includes('Üç Ülke, Bir Macera!'));
    assert.ok(etwContainer.innerHTML.includes('Oyunu Aç'));

    ProjectCenter.viewMaterial('mat-etw-oyun-uc-ulke-bir-macera');
    assert.ok(openedGame);
    assert.equal(openedGame.url, 'oyunlar/uc-ulke-bir-macera.html');
  } finally {
    delete global.openInteractiveGameModal;
    teardownMockEnv();
  }
});
