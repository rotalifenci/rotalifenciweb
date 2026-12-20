const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.resolve(__dirname, '../..');
const webDir = path.join(rootDir, 'Web Sitem');

const MIRROR_FILES = [
  'oyunlar/yasam-laboratuvari-3d.html',
  'oyunlar/yasam-3d/yasam-lab.css',
  'oyunlar/yasam-3d/yasam-viewer-core.js',
  'oyunlar/yasam-3d/mod1-ureme-cesitleri.js',
  'oyunlar/yasam-3d/mod2-bitkilerde-ureme.js',
  'oyunlar/yasam-3d/mod3-cimlenme-lab.js',
  'oyunlar/yasam-3d/mod4-hayvanlarda-gelisme.js',
  'oyunlar/yasam-3d/mod5-insanda-ureme.js',
  'oyunlar/yasam-3d/yasam-assessment-modes.js',
  'oyunlar/yasam-3d/yasam-app.js',
  'assets/yasam-laboratuvari-3d-kapak.svg'
];

function loadYasamSandbox() {
  const ctx = {
    window: null,
    console,
    Math,
    Date,
    localStorage: { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } },
    document: { createElement: () => ({ getContext: () => null, style: {}, appendChild() {}, addEventListener() {} }) },
    THREE: {}
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const rel of [
    'oyunlar/yasam-3d/yasam-viewer-core.js',
    'oyunlar/yasam-3d/mod1-ureme-cesitleri.js',
    'oyunlar/yasam-3d/mod2-bitkilerde-ureme.js',
    'oyunlar/yasam-3d/mod3-cimlenme-lab.js',
    'oyunlar/yasam-3d/mod4-hayvanlarda-gelisme.js',
    'oyunlar/yasam-3d/mod5-insanda-ureme.js',
    'oyunlar/yasam-3d/yasam-assessment-modes.js'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(webDir, rel), 'utf8'), ctx, { filename: rel });
  }
  return ctx;
}

test('1. Tüm 3B Yaşam Laboratuvarı dosyaları kök ve Web Sitem aynalarında birebir eşit olmalı', () => {
  for (const rel of MIRROR_FILES) {
    const r = path.join(rootDir, rel);
    const w = path.join(webDir, rel);
    assert.ok(fs.existsSync(r), `Kök eksik: ${rel}`);
    assert.ok(fs.existsSync(w), `Web Sitem eksik: ${rel}`);
    assert.ok(fs.readFileSync(r).equals(fs.readFileSync(w)), `Ayna farkı: ${rel}`);
  }
});

test('2. 5 modülün tamamı FB.6.3.1–FB.6.3.5 öğrenme çıktılarını kapsamalı', () => {
  const ctx = loadYasamSandbox();
  const mods = ctx.YasamViewerCore.getModules();
  assert.equal(mods.length, 5);
  assert.deepEqual(Array.from(mods.map(m => m.code)), ['FB.6.3.1', 'FB.6.3.2', 'FB.6.3.3', 'FB.6.3.4', 'FB.6.3.5']);
});

test('3. Modül 1 bilimsel yanılgı korumaları (Bakteri çekirdeksiz, denizyıldızı merkez disk, kertenkele onarım, 6 vejetatif, 7 Venn)', () => {
  const ctx = loadYasamSandbox();
  const m1 = ctx.YasamViewerCore.getModule('mod1');
  const ids = m1.submodels.map(s => s.id);
  for (const req of ['sexual', 'amoeba', 'euglena', 'paramecium', 'bacteria', 'hydra', 'yeast', 'planaria', 'starfish', 'lizard', 'strawberry', 'potato', 'onion', 'rose', 'violet', 'ginger']) {
    assert.ok(ids.includes(req), `Eksik alt model: ${req}`);
  }
  assert.equal(m1.vennItems.length, 7);
  const src = fs.readFileSync(path.join(webDir, 'oyunlar/yasam-3d/mod1-ureme-cesitleri.js'), 'utf8');
  assert.ok(src.includes('Çekirdek BULUNMAZ'), 'Bakteri çekirdeksiz uyarısı bulunmalı');
  assert.ok(src.includes('Merkez disk'), 'Denizyıldızı merkez disk kuralı bulunmalı');
  assert.ok(src.includes('ÜREME DEĞİLDİR'), 'Kertenkele onarım uyarısı bulunmalı');
});

test('4. Modül 2 çiçek 7 mod + Tozlaşma ≠ Döllenme + Sanal Sera dinamik büyüme', () => {
  const ctx = loadYasamSandbox();
  const m2 = ctx.YasamViewerCore.getModule('mod2');
  assert.equal(m2.flowerModes.length, 7);
  assert.ok(m2.getLearnHtml().includes('aynı olay değildir'));
  const ok = m2.computePlantHealth({ water: 'yeterli', light: 'yeterli', temp: 'uygun', mineral: 'yeterli', co2: 'normal', soil: 'verimli' }, 20);
  const dry = m2.computePlantHealth({ water: 'az', light: 'yeterli', temp: 'uygun', mineral: 'yeterli', co2: 'normal', soil: 'verimli' }, 20);
  assert.ok(ok.heightCm > dry.heightCm, 'Yeterli su verilen bitki az su verilenden uzun olmalı');
});

test('5. Modül 3 Çimlenme bilimsel kuralları ve çoklu değişken uyarısı', () => {
  const ctx = loadYasamSandbox();
  const m3 = ctx.YasamViewerCore.getModule('mod3');
  const dark = m3.simulateSetupAtDay({ seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'karanlik', medium: 'pamuk' }, 7);
  const dry = m3.simulateSetupAtDay({ seed: 'fasulye', count: 10, water: 'susuz', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' }, 7);
  const flood = m3.simulateSetupAtDay({ seed: 'fasulye', count: 10, water: 'asiri', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' }, 7);
  const noO2 = m3.simulateSetupAtDay({ seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yetersiz', light: 'aydinlik', medium: 'pamuk' }, 7);

  assert.ok(dark.germ >= 7, 'Karanlıkta nemli pamukta çimlenme gerçekleşmeli');
  assert.equal(dry.germ, 0, 'Susuz ortamda çimlenme 0 olmalı');
  assert.equal(noO2.germ, 0, 'Yetersiz oksijen (sanal) durumunda çimlenme 0 olmalı');
  assert.ok(flood.germ < dark.germ, 'Aşırı su O2 erişimini azaltarak çimlenmeyi düşürmeli');

  // Çoklu değişken uyarısı testi
  m3.state.activeCount = 2;
  m3.state.setups[0] = { id: 'A', name: 'A', seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' };
  m3.state.setups[1] = { id: 'B', name: 'B', seed: 'fasulye', count: 10, water: 'susuz', temp: 'dusuk', oxygen: 'yeterli', light: 'aydinlik', medium: 'pamuk' };
  const warn = m3.detectMultiVariableWarning();
  assert.ok(warn && warn.includes('birden fazla bağımsız değişken'), 'Çoklu değişken uyarısı tetiklenmeli');
  const svg = m3.renderChartsSvg();
  assert.ok(svg.includes('<svg'), 'Grafik SVG üretilmeli');
});

test('6. Modül 4 ve Modül 5 kapsam ve değerlendirme bankası', () => {
  const ctx = loadYasamSandbox();
  const m4 = ctx.YasamViewerCore.getModule('mod4');
  const m5 = ctx.YasamViewerCore.getModule('mod5');
  assert.ok(m4.submodels.length >= 7);
  const devSub = m5.submodels.find(s => s.id === 'development');
  assert.equal(devSub.stages.length, 10, 'İnsanda gelişim 10 aşama olmalı');

  const qa = ctx.YasamAssessments;
  for (const k of ['mod1', 'mod2', 'mod3', 'mod4', 'mod5']) {
    assert.ok(Array.isArray(qa.QUIZ_BANK[k]) && qa.QUIZ_BANK[k].length >= 4, `${k} soru bankası eksik`);
  }
  assert.ok(qa.MATCH_ACTIVITIES.mod2 && qa.MATCH_ACTIVITIES.mod5);
  assert.ok(qa.ORDER_ACTIVITIES.mod4 && qa.ORDER_ACTIVITIES.mod5);
});

test('7. Rotalı Fenci 6. Sınıf 3. Ünite materyal & koruma entegrasyonu', () => {
  const mats = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/materials.json'), 'utf8'));
  const found = mats.find(m => m.id === 'mat-6-3-sim-yasam-laboratuvari-3d');
  assert.ok(found, 'Materyal kaydı bulunmalı');
  assert.equal(String(found.grade), '6');
  assert.equal(String(found.targetSection), '3');
  const appJs = fs.readFileSync(path.join(webDir, 'js/app.js'), 'utf8');
  assert.ok(appJs.includes('oyunlar/yasam-laboratuvari-3d.html'), 'app.js içinde modal bağlantısı olmalı');
});

test('8. Akademik denetim düzeltmeleri (polen tüpü, disksiz kol, tek değişkenli presetler, Türkçe rapor, dinamik lejant, imbibisyon)', () => {
  const ctx = loadYasamSandbox();
  const m1Src = fs.readFileSync(path.join(webDir, 'oyunlar/yasam-3d/mod1-ureme-cesitleri.js'), 'utf8');
  assert.ok(m1Src.includes('Disksiz Kol → Yeni Birey Oluşturmaz'), 'Disksiz kol etiketi düzeltilmiş olmalı');

  const m2Src = fs.readFileSync(path.join(webDir, 'oyunlar/yasam-3d/mod2-bitkilerde-ureme.js'), 'utf8');
  assert.ok(m2Src.includes('Polen tüpünün uzayarak polen içindeki erkek üreme hücresini'), 'Dişicik borusu bilimsel tanımı doğru olmalı');
  assert.ok(!m2Src.includes('12 Parça') && m2Src.includes('10 Parça'), 'Çiçek parça sayısı tutarlı (10 Parça) olmalı');

  const m3 = ctx.YasamViewerCore.getModule('mod3');
  assert.ok(m3.presets.asiri_su && m3.presets.oksijen, 'asiri_su ve oksijen ayrı tek değişkenli preset olmalı');
  m3.applyPreset('asiri_su');
  assert.equal(m3.detectMultiVariableWarning(), null, 'asiri_su çoklu değişken uyarısı vermemeli');
  m3.applyPreset('oksijen');
  assert.equal(m3.detectMultiVariableWarning(), null, 'oksijen çoklu değişken uyarısı vermemeli');
  m3.applyPreset('isik');
  assert.equal(m3.state.report.independent, 'Işık varlığı', 'Rapor bağımsız değişkeni Türkçe olmalı');
  assert.ok(!m3.state.report.controlled.toLowerCase().includes('ışık'), 'Işık deneyinde ışık kontrol edilen değişkenlerde olmamalı');
  m3.applyPreset('sicaklik');
  const tempSvg = m3.renderChartsSvg();
  assert.ok(tempSvg.includes('23 °C') && tempSvg.includes('4 °C') && tempSvg.includes('45 °C'), 'Grafik lejantı sıcaklıkları ayırt etmeli');
  const noO2 = m3.simulateSetupAtDay({ seed: 'fasulye', count: 10, water: 'yeterli', temp: 'uygun', oxygen: 'yetersiz', light: 'aydinlik', medium: 'pamuk' }, 4);
  assert.equal(noO2.germ, 0);
  assert.ok(noO2.seeds[0].swell > 1.0, 'Yeterli su + yetersiz O2 durumunda tohum fiziksel olarak su emip şişmeli');
});
