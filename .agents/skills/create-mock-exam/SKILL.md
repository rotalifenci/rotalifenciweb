---
name: create-mock-exam
description: Creates weekly, monthly, unit, term, or LGS-style science mock exams strictly within taught topics, enforcing balanced answer keys, anti-leakage checks, and optional A/B booklets. Use when designing cumulative mock exams.
---

# Deneme Sınavı Hazırlama (`create-mock-exam`)

1. **İşlenen Konu Sınırı:** Deneme tarihine kadar işlenen ünite/konuları öğretmen veya müfredat planıyla doğrula; kapsam dışına çıkma.
2. **Sınav Dengesi:** Konular arasında dengeli ağırlık kur; bilimsel muhakeme, grafik/tablo yorumlama ve deney düzeneği sorularına öncelik ver.
3. **Çapraz Kontrol (`academic-auditor` + `qa-engineer`):**
   - Yapay cevap örüntülerini (ör. art arda aynı şık dizilimi) engelle.
   - Bir sorunun başka sorunun cevabını vermediğini kontrol et.
   - Gerekiyorsa soru/şık sırası karıştırılmış eşdeğer **A ve B kitapçıkları** ile ayrı cevap anahtarları oluştur ve doğrula.
4. **Teslim ve Onay:** Dijital aktarım veya öğrenciye atama öncesi Murat KUNDAKCI'nın onayını al.
