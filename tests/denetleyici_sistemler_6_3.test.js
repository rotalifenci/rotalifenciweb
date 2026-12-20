const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.resolve(__dirname, '../..');
const webDir = path.join(rootDir, 'Web Sitem');

const PROJECT_FILES = [
  'oyunlar/denetleyici-sistemler-3d/index.html',
  'oyunlar/denetleyici-sistemler-3d/assets/logo.jpg',
  'oyunlar/denetleyici-sistemler-3d/css/denetleyici-lab.css',
  'oyunlar/denetleyici-sistemler-3d/js/denetleyici-viewer-core.js',
  'oyunlar/denetleyici-sistemler-3d/js/mod1-sinir-sistemi.js',
  'oyunlar/denetleyici-sistemler-3d/js/mod2-refleks-lab.js',
  'oyunlar/denetleyici-sistemler-3d/js/mod3-ic-salgi-bezleri.js',
  'oyunlar/denetleyici-sistemler-3d/js/mod4-hormon-simulasyon.js',
  'oyunlar/denetleyici-sistemler-3d/js/mod5-sistemler-birlikte.js',
  'oyunlar/denetleyici-sistemler-3d/js/denetleyici-assessments.js',
  'oyunlar/denetleyici-sistemler-3d/js/denetleyici-app.js'
];

function loadSandbox() {
  function Vec3(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  const ctx = {
    window: null,
    console,
    Math,
    Date,
    setTimeout,
    clearTimeout,
    performance: { now: () => 0 },
    localStorage: { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } },
    document: { createElement: () => ({ getContext: () => null, style: {}, appendChild() {}, addEventListener() {} }) },
    THREE: { Vector3: Vec3 }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const rel of [
    'oyunlar/denetleyici-sistemler-3d/js/denetleyici-viewer-core.js',
    'oyunlar/denetleyici-sistemler-3d/js/mod1-sinir-sistemi.js',
    'oyunlar/denetleyici-sistemler-3d/js/mod2-refleks-lab.js',
    'oyunlar/denetleyici-sistemler-3d/js/mod3-ic-salgi-bezleri.js',
    'oyunlar/denetleyici-sistemler-3d/js/mod4-hormon-simulasyon.js',
    'oyunlar/denetleyici-sistemler-3d/js/mod5-sistemler-birlikte.js',
    'oyunlar/denetleyici-sistemler-3d/js/denetleyici-assessments.js'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(webDir, rel), 'utf8'), ctx, { filename: rel });
  }
  return ctx;
}

test('1. Tüm bağımsız proje dosyaları kök ve Web Sitem aynalarında birebir eşit ve logo değişmemiş olmalı', () => {
  for (const rel of PROJECT_FILES) {
    const r = path.join(rootDir, rel);
    const w = path.join(webDir, rel);
    assert.ok(fs.existsSync(r), `Kök eksik: ${rel}`);
    assert.ok(fs.existsSync(w), `Web Sitem eksik: ${rel}`);
    assert.ok(fs.readFileSync(r).equals(fs.readFileSync(w)), `Ayna farkı: ${rel}`);
  }
  assert.ok(
    fs.readFileSync(path.join(webDir, 'assets/logo.jpg')).equals(fs.readFileSync(path.join(webDir, 'oyunlar/denetleyici-sistemler-3d/assets/logo.jpg'))),
    'Kopyalanan logo orijinaliyle birebir aynı olmalı'
  );
});

test('2. Tam izolasyon: mevcut portal veya önceki üreme/gelişme projesine bağlantı/değişiklik eklenmemiş olmalı', () => {
  for (const rel of [
    'index.html',
    'js/app.js',
    'data/materials.json',
    'api/sync.js',
    'cloudflare/worker.js',
    'oyunlar/yasam-laboratuvari-3d.html',
    'oyunlar/yasam-3d/yasam-app.js'
  ]) {
    const base = rel === 'cloudflare/worker.js' ? rootDir : webDir;
    const content = fs.readFileSync(path.join(base, rel), 'utf8');
    assert.ok(!content.includes('denetleyici-sistemler-3d'), `Mevcut dosyada istenmeyen değişiklik tespit edildi: ${rel}`);
  }
});

test('3. 5 modülün tamamı FB.6.3.6–FB.6.3.7 kapsamında kayıtlı olmalı ve innerHTML += kullanılmamalı', () => {
  const ctx = loadSandbox();
  const mods = Array.from(ctx.DenetleyiciViewerCore.getModules());
  assert.equal(mods.length, 5);
  assert.deepEqual(mods.map((m) => m.id), ['mod1', 'mod2', 'mod3', 'mod4', 'mod5']);
  assert.equal(mods[0].code, 'FB.6.3.6');
  assert.equal(mods[1].code, 'FB.6.3.6');
  assert.equal(mods[2].code, 'FB.6.3.7');
  assert.equal(mods[3].code, 'FB.6.3.7');

  const appSrc = fs.readFileSync(path.join(webDir, 'oyunlar/denetleyici-sistemler-3d/js/denetleyici-app.js'), 'utf8');
  assert.ok(!appSrc.includes('innerHTML +='), 'Event listener silinmesini önlemek için innerHTML += kullanılmamalı');
});

test('4. Bilimsel doğruluk ve kavram yanılgısı korumaları eksiksiz olmalı', () => {
  const allJs = PROJECT_FILES
    .filter((p) => p.endsWith('.js'))
    .map((p) => fs.readFileSync(path.join(webDir, p), 'utf8'))
    .join('\n');
  assert.ok(allJs.includes('yalnızca eğitim amacıyla'), 'Renklerin eğitim amaçlı olduğu belirtilmeli');
  assert.ok(allJs.includes('tek başına başlatmaz'), 'Beyincik yanılgı uyarısı olmalı');
  assert.ok(allJs.includes('kendi ritmini oluşturabilir'), 'Kalp kendi ritmi uyarısı olmalı');
  assert.ok(allJs.includes('Omurilik ve omurga aynı yapı değildir'), 'Omurilik/omurga ayrımı olmalı');
  assert.ok(allJs.includes('OMURİLİK tarafından değil, BEYİN SAPI'), 'Göz bebeği beyin sapı uyarısı olmalı');
  assert.ok(allJs.includes('istemli tepki süresini'), 'Tepki süresi istemli uyarısı olmalı');
  assert.ok(allJs.includes('gerçek kişilere vurarak deney yapmayınız'), 'Diz kapağı güvenlik uyarısı olmalı');
  assert.ok(allJs.includes('aynı organ değildir'), 'Böbrek üstü bezleri böbreklerden ayrı uyarısı olmalı');
  assert.ok(allJs.includes('yalnızca büyüme hormonuna bağlı değildir'), 'Büyüme yanılgı uyarısı olmalı');
  assert.ok(allJs.includes('bütün hücreleri aynı şekilde etkilemez'), 'Hormon hedef hücre seçiciliği uyarısı olmalı');
  assert.ok(allJs.includes('Temsili Simülasyon Verileri'), 'Temsili veri uyarısı olmalı');
  assert.ok(allJs.includes('mutlak kurallar değildir'), 'Hız/süre mutlak kural değildir uyarısı olmalı');
});

test('5. İnsülin/Glukagon simülasyonu ve 3 değişkenli SVG grafik tutarlılığı', () => {
  const ctx = loadSandbox();
  const m4 = ctx.DenetleyiciViewerCore.getModule('mod4');
  assert.equal(m4.hormoneList.length, 6);
  const after = m4.computeGlucoseSeries('after_meal', 0.5);
  const between = m4.computeGlucoseSeries('between_meals', 0.5);
  assert.ok(after.current.ins > after.current.glu, 'Yemek sonrası insülin glukagondan yüksek olmalı');
  assert.ok(between.current.glu > between.current.ins, 'Öğünler arası glukagon insülinden yüksek olmalı');
  const svg = m4.renderGlucoseChartSvg('after_meal', 0.5);
  assert.ok(svg.includes('<svg') && svg.includes('Kan Şekeri') && svg.includes('İnsülin') && svg.includes('Glukagon'));
});

test('6. Değerlendirme bankası: 3B hedef, eşleştirme, sıralama, bez yerleştirme ve tam dengeli ÇS anahtarı (3/3/3/3)', () => {
  const ctx = loadSandbox();
  const qa = ctx.DenetleyiciAssessments;
  assert.equal(qa.FIND_3D_TARGETS.length, 8);
  assert.equal(qa.SLOT_GLANDS.length, 5);
  assert.equal(qa.REFLEX_ORDER.correct.length, 6);
  assert.ok(qa.MATCH_SETS.nervous && qa.MATCH_SETS.glandHormone && qa.MATCH_SETS.hormoneRole);
  const mc = Array.from(qa.QUIZ_BANK).filter((q) => q.type === 'mc');
  assert.equal(mc.length, 12);
  const dist = [0, 0, 0, 0];
  mc.forEach((q) => { dist[q.ans]++; });
  assert.deepEqual(dist, [3, 3, 3, 3], 'ÇS cevap dağılımı tam dengeli (A:3, B:3, C:3, D:3) olmalı');
});

test('7. Akademik denetim düzeltmeleri (görünür göz bebeği, büyümede başa bağlı hipofiz, Q9 grafiği, SVG bez konumları)', () => {
  const m2Src = fs.readFileSync(path.join(webDir, 'oyunlar/denetleyici-sistemler-3d/js/mod2-refleks-lab.js'), 'utf8');
  assert.ok(m2Src.includes('iris.position.z = 1.165') && m2Src.includes('pupil.position.z = 1.185'), 'Göz bebeği/iris sklera önünde görünür olmalı');
  assert.ok(m2Src.includes('iris.position.z = 1.015') && m2Src.includes('pupil.position.z = 1.032'), 'Göz kırpma sahnesinde göz bebeği görünür olmalı');

  const m3Src = fs.readFileSync(path.join(webDir, 'oyunlar/denetleyici-sistemler-3d/js/mod3-ic-salgi-bezleri.js'), 'utf8');
  assert.ok(m3Src.includes('rig.add(body, g.pituitary, brainHint, bone, vessel, pulse.group)'), 'Büyüme animasyonunda hipofiz/beyin ayrı rig grubunda vücutla birlikte ölçeklenmeli');

  const ctx = loadSandbox();
  const qa = ctx.DenetleyiciAssessments;
  const q9 = Array.from(qa.QUIZ_BANK)[8];
  assert.equal(q9.chartScenario, 'after_meal', 'Q9 grafik bağlantısı tanımlı olmalı');
  const gon = Array.from(qa.SLOT_GLANDS).find((s) => s.id === 'gonads');
  const adr = Array.from(qa.SLOT_GLANDS).find((s) => s.id === 'adrenals');
  assert.ok(gon.y <= 180, 'Eşeysel bez yuvası gövde silueti içinde olmalı');
  assert.ok(adr.y <= 135 && adr.x >= 72, 'Böbrek üstü bezi yuvası pankreas üstünde ve gövde içinde olmalı');
});
