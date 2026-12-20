# Rotalı Fenci — Yazılım Mimarisi

- **Frontend:** Vanilla HTML/CSS/Tailwind/JavaScript SPA (`Web Sitem/index.html`, `Web Sitem/yaprak-test.html`, `Web Sitem/js/app.js`, `appearance-system.js`, `project-center.js`, `yaprak-test.js`, `tubitak-*.js`) + statik oyun/sunum/test HTML dosyaları (`oyunlar/`, `sunumlar/`, `testler/`, `Eğitsel Oyun/`).
- **Çift-Ayna Kuralı:** `Web Sitem/` klasörü ile depo kökü (`../`) eş tutulur (`scripts/pre_deploy_guard.js` ile doğrulanır).
- **Edge & Backend (Canlı Production):** Cloudflare Worker `rotalifenci-edge` (`cloudflare/worker.js`, `cloudflare/tubitak.js`, `wrangler.jsonc`) `rotalifenci.com/*` ve `www.rotalifenci.com/*` rotalarını karşılar:
  - **Veri Tabanı:** Cloudflare D1 (`rotali-fenci-db`) — gözlemlenen tablolar: `materials`, `deleted_materials`, `material_backups`, `material_versions`, `material_trash`, `sync_meta`, `sync_audit_log`, `quota_usage_daily`, `uploaded_files`, `tubitak_store`, `tubitak_records`, `tubitak_revisions`, `tubitak_items_meta`, `tubitak_audit_log`, `tubitak_sources`, `tubitak_feedbacks`, `tubitak_student_state`, `tubitak_comparisons`.
  - **Dosya Depolama:** Cloudflare KV (`ROTALI_FILES_KV`) + `/api/files/*` sunumu.
  - **Statik Köken:** `raw.githubusercontent.com/rotalifenci/rotalifenciweb/main/Web%20Sitem/...` proxy + D1 tabanlı `/data/materials.json` (`Cache-Control: no-store`).
- **Eski `api/` Klasörü (Vercel Mirası):** 9 aktif üst-düzey `.js` + `_` yardımcıları (`generate-questions.js`, `publish-test.js`, `curriculum.js`, `sync.js` vb.). `yaprak-test.js` içindeki `/api/curriculum`, `/api/celestial-assets`, `/api/generate-questions`, `/api/export-docx`, `/api/publish-test` uç noktaları Cloudflare Worker'da henüz tanımlı değildir (404 döner).
- **Bağımlılıklar ve Testler (`package.json`):** `docx` (`^9.15.3`), `jszip` (`^3.10.2`); `npm run guard` ve `npm test` (63+ Node testi + `test_tubitak_system.js` + guard).
