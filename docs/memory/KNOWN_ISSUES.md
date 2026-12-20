# Bilinen Sorunlar ve Denetim Bulguları (`2026-12-17`)

Bu liste `cloudflare/worker.js`, `Web Sitem/`, `data/materials.json` ve canlı `https://rotalifenci.com/` salt okunur denetiminden elde edilen doğrulanmış bulguları özetler.

## P0 — Veri Bütünlüğü / Güvenlik
1. **`P0-1` Yanıltılabilir Admin Başlığı (`cloudflare/worker.js`):** Yönetici işlemleri (`sync`, `delete`, `fixedKey` dosya yükleme) sunucu imzalı oturum yerine istemci tarafından gönderilebilen `x-rotali-admin: 1` başlığına güvenmektedir.
2. **`P0-2` Sabit Fallback İmza Anahtarı (`cloudflare/worker.js`):** `env.TUBITAK_AUTH_SECRET` tanımlı olmadığında kod içinde sabit `"rotali-tubitak-auth-secret-key-2026"` fallback anahtarı kullanılmaktadır (`rotalifenci-edge` üzerinde gizli değişken bağlı değildir).

## P1 — Çalışmayan Temel Özellik / Kapsam Boşluğu
3. **`P1-1` Yaprak Test API Eksikliği (`js/yaprak-test.js`):** `/api/curriculum`, `/api/celestial-assets`, `/api/generate-questions`, `/api/export-docx`, `/api/publish-test` uç noktaları eski Vercel `api/` altında kalmıştır; canlı Cloudflare Worker `rotalifenci-edge` bu rotalarda `404` dönmektedir. Ayrıca giriş yapmamış kullanıcılar doğrudan `/index.html#home`'a yönlendirilmektedir.
4. **`P1-2` Worker Statik Proxy `?v=` Eksikliği (`cloudflare/worker.js:2005`):** `primaryUrl` `raw.githubusercontent.com` isteğinde `?v=...` sorgusunu iletmediği için push sonrası elle Cloudflare Cache Purge gerekebilmektedir.
5. **`P1-3` Müfredat İçerik Boşlukları:** Canlı katalogda **8. Sınıf** yalnızca 10 içerik barındırmaktadır (`Test / Deneme`: 0, `Yazılıya Hazırlık`: 0, `Simülasyonlar`: 0). **7. Sınıf** `Test / Deneme` (`soru-bankasi`) 0, Ünite 4–7 `Ders Notu` & `Simülasyonlar` boş ve Ünite 3–7 `Yazılıya Hazırlık` boştur. (5 ve 6. sınıflarda da kısmi boşluklar mevcuttur.)

## P2 — Müfredat, İçerik ve Kullanıcı Deneyimi
6. **`P2-1` Çift Kayıt Hatası:** 7. Sınıf 1. Ünite `Yazılıya Hazırlık` listesinde `TEST NO: 7 - AÇIK UÇLU (KLASİK)` iki kez listelenmektedir.
7. **`P2-2` PDF Görüntüleyici Üst Çubuk Çakışması:** Masaüstü `1366×768`'de sayfalama kapsülü sol etiketle (`7. SINIF MEB Tam Doküman`), kırmızı kapat (`X`) düğmesi ise yeşil `İndir` ve sağdaki kontrol butonlarıyla çakışmaktadır.
8. **`P2-3` Hash Takma Ad Eksikliği:** `#grade/grade-7/test-deneme` ve `#grade/grade-8/yaziliya-hazirlik` bağlantıları doğrudan ilgili sekmeyi (`soru-bankasi` / `denemeler`) açmak yerine varsayılan `Ders Kitabı` görünümüne düşmektedir.
9. **`P2-4` Merkezi Akıllı Soru Bankası & Dijital Sınav Eksikleri:** D1 üzerinde sürümlü merkezi soru bankası, benzerlik kontrolü, 13 aşamalı onay akışı, bağlantı kesintisine dayanıklı dijital sınav oturumu ve sınıf analitik ekranı henüz yoktur.

## P3 — Görsel İyileştirme ve Performans
10. **`P3-1` Masaüstü Üst Menü Taşması (`1366×768`):** Turuncu `Yeni Eklenenler` hapı sağ kenardan Arama düğmesinin arkasında kısmen kırpılmaktadır.
11. **`P3-2` Mobil Düzen Kırpılmaları (`390×844`):** En üst lacivert duyuru şeridinde YouTube ikonu sağ kenardan hafifçe taşmakta; 7. Sınıf Simülasyonlar ızgarasında `LABORATUVAR` başlığı `LABORATU...` olarak kısalmakta; yüzen `HATA & EKSİK BİLDİR` düğmesi kaydırılan kart/filtre içeriklerinin üzerine binmektedir.
12. **`P3-3` Monolitik Frontend Dosyası:** `Web Sitem/js/app.js` (~1,39 MB) tek dosya olarak büyümüştür ve modüler bölünmeye ihtiyaç duymaktadır.
