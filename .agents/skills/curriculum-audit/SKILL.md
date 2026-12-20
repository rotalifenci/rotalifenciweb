---
name: curriculum-audit
description: Verifies alignment of science lessons, questions, tests, presentations, and simulations with the 2026-2027 MEB curriculum split (Grades 5-7 TYMM, Grade 8 legacy LGS). Use before producing or approving any educational content.
---

# Müfredat Uygunluk Denetimi (`curriculum-audit`)

1. **Program Ayrımını Doğrula:**
   - **5, 6 ve 7. Sınıf:** Türkiye Yüzyılı Maarif Modeli (`https://tymm.meb.gov.tr/`).
   - **8. Sınıf:** Yürürlükteki önceki MEB Fen Bilimleri Öğretim Programı (`https://ttkb.meb.gov.tr/`, `https://odsgm.meb.gov.tr/`).
   - Proje içi `data/curriculum.json` ile resmî kaynakları karşılaştır.
2. **Kapsam ve Sınırlılık Kontrolü:** İçeriğin ünite/konu/alt konu sırasına uyduğunu, üst sınıfa ait kavramların alt sınıfa sızmadığını ve 8. sınıfın yürürlüğe girmemiş TYMM'ye kaydırılmadığını denetle.
3. **Metadata Çıktısı:** Eğitim öğretim yılı, program sürümü, sınıf, ünite, konu, alt konu, resmî öğrenme çıktısı/kazanım kodu, açıklama, süreç/alan/kavramsal beceriler, kaynak URL ve doğrulama tarihini çıkar. Kodu doğrulanamayan eşleştirmeleri reddet.
