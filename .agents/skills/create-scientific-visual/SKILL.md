---
name: create-scientific-visual
description: Creates and verifies scientific diagrams, experimental setups, charts, circuits, force diagrams, and illustrations using SVG/Canvas for numerical precision or image-generator for anatomical/educational art. Use whenever producing or checking visual assets.
---

# Bilimsel Görsel ve İnfografik Üretimi (`create-scientific-visual`)

1. **Üretim Öncesi Belirtim:** Öğrenme amacı, nesne sayıları, etiketler, renk kodları, ok yönleri, birimler, grafik ölçeği ve ekran boyutunu listele.
2. **Yöntem Seçimi:**
   - Deney düzeneği, eksenli grafik, elektrik devresi, kuvvet diyagramı gibi sayısal/geometrik doğruluk isteyen görselleri **SVG/Canvas/kod tabanlı** üret.
   - Gerçekçi eğitim illüstrasyonu veya kapak görseli için brifle `image-generator` alt ajanını kullan.
3. **Sıkı Görsel Denetim:** Çıktıyı `read_file` ile görsel olarak incele; Türkçe yazım, ok yönü, birim, nesne sayısı, soru metni uyumu ve lisans doğrulanmadan kabul etme (hatalıysa yeniden üret).
