---
trigger: model_decision
description: "Kod değişikliği, hata düzeltme, tarayıcı doğrulaması, regresyon kontrolü veya yayın öncesi kalite güvence çalıştırılırken uygula."
---

# Yazılım Testi ve Kalite Güvence Kuralı

- **Hata Çözme Sırası:** Hatayı yeniden oluştur → Log ve ağ kayıtlarını incele → Kök nedeni belirle → Alternatifleri değerlendir → En güvenli çözümü uygula → Birim/entegrasyon testlerini çalıştır → Tarayıcıda doğrula → Regresyon kontrolü yap. Yalnızca hata mesajını gizlemek çözüm sayılmaz.
- **Zorunlu Proje Testleri (Düzenleme Sonrası):** Kök dizinden `npm run guard` (`node scripts/pre_deploy_guard.js`) ve `npm test` (tüm koruma, senkronizasyon, soru/kapak/TÜBİTAK testleri) ile değiştirilen HTML/JS dosyalarda `node --check` çalıştırılır.
- **Çoklu Ekran Tarayıcı Doğrulaması:** Mobil (`360-390px`), tablet (`768px`), masaüstü (`1366-1440px`) ve akıllı tahta/geniş ekran (`1920px`) boyutlarında metin taşması, üst üste binme, yatay kaydırma, kırık görsel, konsol ve ağ hatası kontrol edilir (`BROWSER_HOST_FACTS` ile karşılaştırılarak).
- **Dürüst Raporlama:** Projede bulunmayan araçların çalıştırıldığı veya test edilmeyen ekranların doğrulandığı iddia edilmez; canlı sitede izinsiz veri değiştiren test yapılmaz.
