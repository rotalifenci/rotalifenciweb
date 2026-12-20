# Rotalı Fenci — Öncelikli Geliştirme Yol Haritası (P0–P4)

| Öncelik | Kimlik | Sorun / Hedef | Önerilen Çözüm | Doğrulama Yöntemi | Yetki Seviyesi |
|---|---|---|---|---|---|
| **P0** | `P0-1` | `x-rotali-admin: 1` başlığıyla yönetici yazma işlemlerinin korunması | Worker tarafında HMAC imzalı kısa ömürlü admin oturum belirteci doğrulaması + hız sınırı | Birim güvenlik testi + sahte başlıkla `401/403` reddi | **Kırmızı** (Onay gerekir) |
| **P0** | `P0-2` | `TUBITAK_AUTH_SECRET` sabit fallback kullanımı | Cloudflare Worker Gizli Anahtarına güçlü rastgele sır ekleme, güvensiz fallback'ı üretimde kapatma | `tubitak_worker_full_e2e.test.js` + Worker auth testi | **Kırmızı** |
| **P1** | `P1-1` | `yaprak-test.html` API rotalarının Worker'da 404 dönmesi (`/api/curriculum`, `generate-questions`, `export-docx`, `publish-test`) | İlgili uç noktaları `cloudflare/worker.js` modüllerine taşıma; ücretli AI API gerekiyorsa önce maliyet/güvenlik onayı alma | Yerel Worker/API entegrasyon testi + authenticated tarayıcı testi | **Kırmızı** |
| **P1** | `P1-2` | Statik proxy `?v=` sorgusunu GitHub Raw'a iletmiyor | `cloudflare/worker.js:2005` `primaryUrl` içine `?v=` parametresini güvenli şekilde ekleme | Canlı `?v=` önbellek atlama HTTP testi | **Kırmızı** (Worker yayını) |
| **P1** | `P1-3` | 8. sınıf (0 test/yazılı/simülasyon) ve 7. sınıf (Test/Deneme & Ünite 4–7) boşlukları | Aşamalı üretim: 8. sınıf LGS yazılı hazırlık & denemeleri + 7. sınıf Test/Deneme & Ünite 4–7 ders notları (`create-questions`, `create-presentation`) | Müfredat & 100-pt rubrik + öğretmen onayı | **Sarı** (Taslak) / **Kırmızı** (Yayın) |
| **P2** | `P2-1` | 7. Sınıf 1. Ünite `TEST NO: 7` mükerrer kaydı | Veri incelemesi + kullanıcı onayıyla çift kaydın ayıklanması | `data/materials.json` + canlı UI sayımı | **Kırmızı** (Veri temizliği) |
| **P2** | `P2-2` | PDF görüntüleyici üst çubuk çakışması (`1366×768`) | Flex/wrap düzeni ve responsive boşluklarla çubuğun temizlenmesi (`ui-ux-expert`) | `1366×768` ve `390×844` `browser-test` ekran görüntüsü | **Sarı** (Yerel) / **Kırmızı** (Yayın) |
| **P2** | `P2-3` | `#grade/.../test-deneme` ve `yaziliya-hazirlik` hash yönlendirme eksikliği | Router takma ad eşleştirmesi (`test-deneme` → `soru-bankasi`, `yaziliya-hazirlik` → `denemeler`) | Tarayıcı rota geçiş testi + birim testi | **Sarı** |
| **P2** | `P2-4` | Merkezi D1 Akıllı Soru Bankası ve dijital sınav altyapısı | Sürümlü soru şeması, benzerlik kontrolü, otomatik cevap kaydı, 13 aşamalı yayın kapısı | D1 şema tasarımı onayı + entegrasyon testleri | **Kırmızı** |
| **P3** | `P3-1` | `1366×768` nav'da `Yeni Eklenenler` sağ kenar kırpılması | Nav aralık ve responsive breakpoint iyileştirmesi | `1366×768` `browser-test` kontrolü | **Sarı** |
| **P3** | `P3-2` | Mobil (`390×844`) YouTube ikonu, `LABORATU...` ve yüzen buton çakışması | Üst duyuru metin/ikon ölçeği + `HATA & EKSİK BİLDİR` alt boşluk/kapanabilirlik | `390×844` `browser-test` kontrolü | **Sarı** |
| **P3** | `P3-3` | `Web Sitem/js/app.js` (~1,39 MB) modüler bölünmesi | Router, PDF modal ve grade renderer modüllerine kademeli ayırma | `guard` + `npm test` + regresyon testi | **Sarı** |
| **P4** | `P4-1` | Öğretmen İçerik Yönetim & Word/PDF Stüdyosu | Mevcut öğretmen paneline onaylı soru/yazılı/sunum üretim akışlarının bağlanması | Uçtan uca test + Word/PDF açılış doğrulaması | **Kırmızı** |
| **P4** | `P4-2` | Öğrenci & Sınıf Analitik Ekranı | Madde istatistikleri ve kişiselleştirilmiş tekrar önerileri (`learning-analytics-expert`) | Anonimleştirilmiş test verisiyle doğrulama | **Kırmızı** |
| **P4** | `P4-3` | Salt okunur haftalık bakım/kırık link denetimleri | Onay verilirse haftalık otomatik raporlama otomasyonu (`/schedule`) | Kullanıcı onayı sonrası deneme | **Kırmızı** |
