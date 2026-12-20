# Değişiklik Günlüğü (`CHANGELOG.md`)

## [V3.0 Kurulum ve Denetim] — 2026-12-17
### Eklenenler (Yalnızca Ajan Altyapısı ve Dokümantasyon — Üretim Kodu Değiştirilmedi)
- `.agents/rules/`: Mevcut `content-protection.md` resmi YAML `trigger: always_on` şemasına geçirildi; 11 yeni modüler kural (`project-scope`, `security-and-privacy`, `curriculum-standards`, `scientific-accuracy`, `question-writing`, `assessment-standards`, `presentation-design`, `simulation-standards`, `visual-standards`, `testing-and-verification`, `copyright-and-ethics`) eklendi.
- `.agents/agents/`: 15 uzman ajan tanımı (`rotali-orchestrator`, `software-architect`, `curriculum-expert`, `science-content-expert`, `question-author`, `assessment-expert`, `presentation-expert`, `simulation-expert`, `scientific-visual-expert`, `ui-ux-expert`, `academic-auditor`, `qa-engineer`, `security-expert`, `learning-analytics-expert`, `research-ethics-expert`) en az yetki ilkesiyle oluşturuldu.
- `.agents/skills/`: 17 iş akışı becerisi (`site-audit`, `curriculum-audit`, `create-questions`, `create-test`, `create-mock-exam`, `create-written-exam-prep`, `create-presentation`, `create-science-content`, `create-simulation`, `create-scientific-visual`, `quality-audit`, `fix-bug`, `browser-test`, `security-audit`, `release-check`, `improve-content`, `learn-from-feedback`) tanımlandı.
- `docs/memory/`: 13 kalıcı proje hafıza dokümanı ve canlı `https://rotalifenci.com/` denetiminden elde edilen `P0–P4` yol haritası kaydedildi.
