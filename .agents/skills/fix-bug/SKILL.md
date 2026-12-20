---
name: fix-bug
description: Applies the 8-step root-cause bug-fixing protocol (reproduce, inspect logs, isolate root cause, minimal dual-mirror fix, run guard/tests, browser verification, regression check). Use when resolving software defects.
---

# Kök Neden Odaklı Hata Düzeltme (`fix-bug`)

1. **Yeniden Oluştur ve İncele:** Hatayı gözle ve ilgili log/ağ/kod kayıtlarını oku (yalnızca hata mesajını gizleme).
2. **Kök Neden ve Geri Dönüş Planı:** Kök nedeni belirle, çözüm alternatiflerini değerlendir ve önemli değişikliklerde yedek (`npm --prefix .. run guard`) al.
3. **Minimal Çift-Ayna Düzeltme:** Yalnızca kapsam içindeki dosyalarda düzenleme yap; hem `Web Sitem/` hem kök (`../`) aynasını eşit tut.
4. **Doğrulama:** `node --check`, `npm --prefix .. run guard`, `npm --prefix .. test`, tarayıcı testi (`browser-test`) ve ilgili modüllerde regresyon kontrolü yap; yayım gerekiyorsa Murat KUNDAKCI onayı al.
