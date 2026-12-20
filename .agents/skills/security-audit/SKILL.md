---
name: security-audit
description: Conducts an authorized read-only audit of Cloudflare D1/KV bindings, API authorization, secret hygiene, KVKK child-privacy safeguards, and bulk-overwrite protections. Use when reviewing backend security or data integrity.
---

# Güvenlik ve Veri Bütünlüğü Denetimi (`security-audit`)

1. **Yetkilendirme ve Gizli Anahtar Taraması:** `cloudflare/worker.js`, `cloudflare/tubitak.js`, `api/*.js` ve `Web Sitem/js/` üzerinde istemci-taraflı header/sır zafiyeti, sabit kodlanmış fallback secret veya kaynak koda sızmış API anahtarı ara.
2. **Veri Koruma ve Senkronizasyon:** `api/sync.js` / Worker üzerindeki `PROTECTED_IDS`, `deleted_materials`, `PERMANENTLY_REMOVED_IDS` ve `replace: true` engellerinin sağlam olduğunu doğrula.
3. **KVKK ve Sınırlar:** Öğrenci kişisel verilerinin haricî servislere, loglara veya dokümantasyona sızmadığını kontrol et; canlı veriye dokunmadan bulguları `P0–P4` öncelikleriyle raporla.
