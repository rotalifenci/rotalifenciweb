---
name: browser-test
description: Runs multi-viewport browser verification across Mobile (390px), Tablet (768px), Desktop (1366px), and Smartboard (1920px) on Rotalı Fenci, inspecting console errors, network status, overflow, and screenshots verified against BROWSER_HOST_FACTS. Use for UI and live verification.
---

# Çoklu Ekran Tarayıcı Testi (`browser-test`)

1. **Hedef Ortam:** Yerel önizleme veya salt okunur canlı `https://rotalifenci.com/` (`browser` alt ajanı, varsayılan `Model: "flash"`). Canlıda izinsiz veri yazma/form gönderme testi yapma.
2. **Çoklu Ekran Kontrolleri:** `390×844` (Mobil), `768×1024` (Tablet), `1366×768` (Masaüstü) ve gerekirse `1920×1080` (Akıllı Tahta) boyutlarında yatay kaydırma, metin taşması, üst üste binen düğme/menü ve kırık görsel kontrolü yap.
3. **Kanıt Doğrulama:** Konsol/sayfa hatalarını (`0` hedefi) ve HTTP `>= 400` ağ yanıtlarını topla; alt ajan dönüşünü mutlaka `BROWSER_HOST_FACTS` (`visited_origins`, `latest_screenshot`) ile çapraz doğrula ve ekran görüntülerini `read_file` ile incele.
