---
name: release-check
description: Runs pre-release verification including dual-mirror parity, `npm run guard`, `npm test`, cache-bust query verification, and mandatory Murat KUNDAKCI red-level approval before any production publish. Use before deploying changes.
---

# Yayın Öncesi Kontrol Kapısı (`release-check`)

1. **Çift-Ayna ve Sözdizimi Kontrolü:** `Web Sitem/` ile kök dizinin (`../`) eşitlediğini ve değişen dosyalarda `node --check` geçtiğini doğrula.
2. **Koruma ve Tam Test Süiti:** Kök dizinde `npm run guard` ve `npm test` çalıştır; sıfır hata ve sıfır istenmeyen materyal eksilmesi (`174` taban çizgisi korunmuş) şartını ara.
3. **Önbellek ve Kırmızı Onay Kapısı:** `index.html` `?v=` sürüm parametrelerini kontrol et. **Canlı siteye yayın (`Kırmızı Seviye`) için mutlaka Murat KUNDAKCI'nın açık onayını al**; yayın sonrası canlı `https://rotalifenci.com/` tarayıcı doğrulamasıyla kapat.
