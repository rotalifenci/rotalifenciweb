# Karar Kayıt Defteri (`DECISION_LOG.md`)

| Tarih | Karar | Gerekçe | Etki / Durum |
|---|---|---|---|
| `2026-12-17` | Yalnızca `https://rotalifenci.com/` canlı site olarak kabul edilecek; eski Vercel adresi kullanılmayacak | Eski Vercel dağıtımı durdurulmuş ve proje Cloudflare Worker (`rotalifenci-edge`) + D1/KV altyapısına taşınmıştır | **Etkin** |
| `2026-12-17` | 2026–2027 müfredatında 5–7. sınıflar TYMM, 8. sınıf yürürlükteki MEB LGS programı olarak kilitlendi | 8. sınıfın yürürlüğe girmemiş TYMM'ye göre yanlış dönüştürülmesini önlemek | **Etkin** |
| `2026-12-17` | `content-protection.md` YAML `trigger: always_on` ile güncellendi; diğer 9 uzmanlık kuralı `model_decision` yapıldı | Resmî Antigravity belgelerine göre frontmatter olmadan `.agents/rules/*.md` sessizce yok sayılıyor; ayrıca 20.000 token bütçesini verimli korumak | **Etkin** |
| `2026-12-17` | `academic-auditor`, `curriculum-expert`, `qa-engineer`, `security-expert`, `learning-analytics-expert`, `research-ethics-expert` salt okunur/yazma yetkisiz tutuldu | Bağımsız denetim ve en az yetki ilkesi | **Etkin** |
| `2026-12-17` | `AGENTS.md`, `GEMINI.md`, `Web Sitem/AGENTS.md`, `ANTIGRAVITY_RULES.md`, `.gemini/rules.md` korundu, üzerine yazılmadı | Mevcut içerik koruma zinciriyle tam uyumluluk | **Etkin** |
| `2026-12-17` | 7. sınıf sunum şablonu (`#grade/grade-7/ders-notu`) ve alt koyu lacivert bilgi şeridi kilitlendi | Kurumsal sunum bütünlüğünü korumak | **Etkin** |
