const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const WEB_DIR = path.resolve(__dirname, '..');
const Appearance = require(path.join(WEB_DIR, 'js', 'appearance-system.js'));

test('1. Görünüm & Erişilebilirlik modülü varsayılanları ve ölçek katsayılarını doğru hesaplamalı', () => {
  assert.equal(Appearance.STORAGE_KEY, 'rotali_appearance_prefs_v1');
  assert.equal(Appearance.DEFAULTS.scale, 'auto');
  assert.equal(Appearance.DEFAULTS.theme, 'system');
  assert.equal(Appearance.computeScale({ scale: 'normal', smartboard: false }, 'desktop'), 1.0);
  assert.equal(Appearance.computeScale({ scale: 'large', smartboard: false }, 'desktop'), 1.15);
  assert.equal(Appearance.computeScale({ scale: 'xlarge', smartboard: false }, 'desktop'), 1.30);
});

test('2. Cihaz sınıflandırması fareli büyük masaüstü (1920x1080, 3840x2160) ekranları akıllı tahta olarak sınıflandırmamalı', () => {
  assert.equal(
    Appearance.detectDeviceProfile({ width: 1920, height: 1080, coarsePointer: false, finePointer: true, maxTouchPoints: 0 }),
    'desktop'
  );
  assert.equal(
    Appearance.detectDeviceProfile({ width: 3840, height: 2160, coarsePointer: false, finePointer: true, maxTouchPoints: 0 }),
    'desktop'
  );
  assert.equal(
    Appearance.detectDeviceProfile({ width: 360, height: 800, coarsePointer: true, finePointer: false, maxTouchPoints: 5 }),
    'mobile'
  );
  assert.equal(
    Appearance.detectDeviceProfile({ width: 768, height: 1024, coarsePointer: true, finePointer: false, maxTouchPoints: 5 }),
    'tablet'
  );
  assert.equal(
    Appearance.detectDeviceProfile({ width: 1920, height: 1080, coarsePointer: true, finePointer: false, maxTouchPoints: 10 }),
    'smartboard'
  );
  assert.equal(
    Appearance.detectDeviceProfile({ width: 1366, height: 768, coarsePointer: false, finePointer: true, maxTouchPoints: 0, manualSmartboard: true }),
    'smartboard'
  );
});

test('3. localStorage tercihi yazma, okuma ve varsayılana sıfırlama kalıcı olmalı', () => {
  const mem = {};
  global.localStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; }
  };

  Appearance.setPref('scale', 'xlarge');
  Appearance.setPref('theme', 'dark');
  Appearance.setPref('highContrast', true);
  Appearance.setPref('reducedMotion', true);
  Appearance.setSmartboard(true);

  const saved = Appearance.getPrefs();
  assert.equal(saved.scale, 'xlarge');
  assert.equal(saved.theme, 'dark');
  assert.equal(saved.highContrast, true);
  assert.equal(saved.reducedMotion, true);
  assert.equal(saved.smartboard, true);

  const reset = Appearance.resetDefaults();
  assert.deepEqual(reset, Appearance.DEFAULTS);
  assert.deepEqual(Appearance.getPrefs(), Appearance.DEFAULTS);

  delete global.localStorage;
});

test('4. Koyu tema görselleri/3B sahneleri ters çevirmemeli ve CSS tam sayfaya zoom/transform:scale uygulamamalı', () => {
  const css = fs.readFileSync(path.join(WEB_DIR, 'css', 'appearance-system.css'), 'utf8');
  assert.ok(css.includes('filter: none !important;'), 'Bilimsel görsel/canvas renk koruma kuralı bulunmalı');
  assert.ok(!/filter\s*:\s*invert/i.test(css), 'CSS içinde asla filter: invert kullanılmamalı');
  assert.ok(!/\bzoom\s*:/i.test(css), 'Tam sayfaya CSS zoom uygulanmamalı');
  assert.ok(css.includes('calc(16px * var(--rf-scale, 1))'), 'Kontrollü rem ölçeklendirme kullanılmalı');
  assert.ok(!/html\s*\{[^}]*transform\s*:\s*scale/i.test(css), 'Kök elemana transform: scale uygulanmamalı');
});

test('5. Ayar paneli Türkçe metinleri, WCAG odak/ESC kuralları ve tüm simülasyon HTML dosyalarında user-scalable=no olmamalı', () => {
  const jsSrc = fs.readFileSync(path.join(WEB_DIR, 'js', 'appearance-system.js'), 'utf8');
  assert.ok(jsSrc.includes('Akıllı tahtalarda Büyük veya Çok büyük ekran ölçeğini tercih edebilirsiniz. Görünüm ayarlarınız bu cihazda hatırlanır.'));
  assert.ok(jsSrc.includes('Varsayılan ayarlara dön'));
  assert.ok(jsSrc.includes("e.key === 'Escape'"));

  const gamesDir = path.join(WEB_DIR, 'oyunlar');
  const htmlFiles = fs.readdirSync(gamesDir).filter((f) => f.endsWith('.html'));
  assert.ok(htmlFiles.length >= 25, 'Tüm simülasyon HTML dosyaları kontrol edilmeli');
  for (const f of htmlFiles) {
    const content = fs.readFileSync(path.join(gamesDir, f), 'utf8');
    assert.ok(!/user-scalable\s*=\s*no/i.test(content), `user-scalable=no kalmış: ${f}`);
    assert.ok(content.includes('appearance-system.css'), `appearance-system.css eksik: ${f}`);
    assert.ok(content.includes('appearance-system.js'), `appearance-system.js eksik: ${f}`);
  }
});

test('6. Kök ve Web Sitem görünüm dosyaları birebir senkron olmalı', () => {
  const mirrored = [
    'css/appearance-system.css',
    'js/appearance-system.js',
    'index.html',
    'yaprak-test.html',
    'js/app.js',
    'oyunlar/anatomy-3d/anatomy-viewer-core.js'
  ];
  for (const rel of mirrored) {
    const a = fs.readFileSync(path.join(ROOT_DIR, rel));
    const b = fs.readFileSync(path.join(WEB_DIR, rel));
    assert.ok(a.equals(b), `Kök ve Web Sitem uyuşmazlığı: ${rel}`);
  }
});
