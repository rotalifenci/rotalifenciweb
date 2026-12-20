---
name: site-audit
description: Audits the live https://rotalifenci.com/ platform and source repository in strictly read-only mode to detect broken routes, layout defects, missing curriculum materials, and console/network errors. Use when asked to inspect site health or audit live content.
---

# Site Denetimi (`site-audit`)

1. **Kaynak Kod Taraması (Salt Okunur):** `Web Sitem/`, `cloudflare/`, `data/materials.json` ve `data/curriculum.json` dosyalarını okuyarak aktif rotaları, bileşenleri, materyal dağılımını ve olası teknik borçları çıkar.
2. **Canlı Site İncelemesi (`browser` alt ajanı, `flash`):**
   - Yalnızca `https://rotalifenci.com/` üzerinde çalış (asla form gönderme, veri değiştirme veya yetkisiz hesaba girme).
   - 5, 6, 7 ve 8. sınıf portalları, Test/Deneme, Yazılıya Hazırlık, Ders Notu/Sunum, 3B Simülasyonlar (özellikle 7. sınıf 3. ünite), Proje Merkezi ve `#tubitak` ekranlarını desktop (`1366×768`) ve mobil (`390×844`) boyutlarında kontrol et.
3. **Kanıt ve Önceliklendirme:** Konsol/ağ hatalarını, taşan veya eksik öğeleri ve boş üniteleri topla; `BROWSER_HOST_FACTS` ve ekran görüntüleriyle doğrulayarak bulguları `P0–P4` öncelikleriyle Türkçe raporla.
