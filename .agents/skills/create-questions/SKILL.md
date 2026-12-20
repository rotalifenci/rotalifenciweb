---
name: create-questions
description: Runs the 11-step original science question production and independent verification pipeline with difficulty distribution, blind solver, 100-point rubric, and max 3 refinement loops. Use when creating single or batch science questions.
---

# Özgün Soru Üretim ve Doğrulama Hattı (`create-questions`)

1. **Müfredat Kilidi (`curriculum-expert`):** Sınıf (5–7 TYMM, 8 LGS), ünite, konu, öğrenme çıktısı/kazanım kodu ve ölçülecek beceriyi belirle.
2. **Soru Tasarımı (`question-author`):**
   - Standart 25 soruda **8 Kolay (%32), 12 Orta (%48), 5 Zor (%20)** dağılımını (farklı sayılarda orantılı) uygula.
   - Anlamlı gerçek bağlam, tek net doğru cevap, bilişsel düzeye dayalı zorluk ve kavram yanılgısına dayalı çeldiriciler üret.
3. **Görsel Gerekiyorsa (`scientific-visual-expert`):** Grafik/tablo/deney şemalarını eksen, birim ve ölçekleriyle SVG/Canvas veya onaylı görsel olarak hazırla.
4. **Bağımsız Çözüm & Akademik Denetim (`academic-auditor`, ayrı bağlamda):** Cevap anahtarını görmeden soruyu çöz, cevap anahtarıyla karşılaştır, telif/özgünlük kontrolü (`research-ethics-expert`) ve **100 puanlık rubrik** (`25+20+15+10+10+10+5+5`) uygula.
5. **Karar ve Döngü:** Otomatik ret kriteri varsa veya puan `< 95` ise revizyona gönder (**en fazla 3 döngü**; çözülemezse işaretleyip öğretmene bildir). Toplu soru üretiminde `run_workflow` ile paralel gruplar kullan; **öğretmen onayı olmadan canlıya yayınlama**.
