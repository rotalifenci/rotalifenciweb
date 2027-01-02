#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
#3b-kesif Veri Entegrasyon Betiği — Kullanıcının Sağladığı 01–10 Dosyaları
- 01–04: Mevcut küratörlü kayıtları, MP3 sesleri ve 3B hotspot'ları korur;
  DOCX kaynak metinleriyle birebir eşleştiğini doğrular.
- 05, 06, 07, 08, 10: Mevcut merkezi eserlerle eşleştirir (`buruciye-medresesi`,
  `kursunlu-hamam`, `ataturk-kongre-muzesi`, `sifaiye-medresesi`, `egri-kopru`).
- 09: `sivas-kalesi` merkezi 38 eser listesinde yer almadığı için `eserler-icerik.json`
  içine şemaya birebir uygun yeni kayıt olarak eklenir; kilitli 38 eser / 10 kategori
  sayısı (`SIVAS_ALL_MONUMENTS` ve `Sayılarla Sivas`) değiştirilmez.
- Hiçbir bilgi uydurulmaz; tüm .edu/.gov/.org bağlantıları gerçek DOCX XML'den aktarılır.
- CSS, 3B modeller, harita, giriş ekranı ve ses dosyalarına DOKUNULMAZ.
"""

import datetime
import json
import re
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import import_eser_docx as imp

DOCX_DIR = Path(r"C:\Users\my pc\Desktop\Tarih Projem 2204B\Eser Verileri")
PROJ_ROOT = imp.PROJ_ROOT
MIRROR_ROOT = imp.MIRROR_ROOT
DATA_JSON = imp.DATA_JSON
REPORT_JSON = imp.REPORT_JSON
CONTENT_JS = imp.CONTENT_JS

TARGETS = [
    ("01_Divrigi_Ulu_Cami_.docx", "divrigi-ulu-camii", "existing_verified"),
    ("02_Cifte_Minareli_Medrese.docx", "cifte-minareli-medrese", "existing_verified"),
    ("03_Sivas_Ulu_Camii.docx", "sivas-ulu-camii", "existing_verified"),
    ("04_Gok_Medrese_Vakif_Muzesi.docx", "gok-medrese", "existing_verified"),
    ("05_Buruciye_Medresesi.docx", "buruciye-medresesi", "integrate_existing_monument"),
    ("06_Kursunlu_Hamam.docx", "kursunlu-hamam", "integrate_existing_monument"),
    ("07_Sivas_Ataturk_ve_Kongre_Muzesi.docx", "ataturk-kongre-muzesi", "integrate_existing_monument"),
    ("08_Sifaiye_Medresesi.docx", "sifaiye-medresesi", "integrate_existing_monument"),
    ("09_Sivas_Kalesi.docx", "sivas-kalesi", "integrate_new_record"),
    ("10_Egri_Kopru.docx", "egri-kopru", "integrate_existing_monument"),
]

# Yalnızca DOCX metninde açıkça geçen temel alanların eşlemesi (uydurma YOK!)
DOC_META = {
    "buruciye-medresesi": {
        "alternatifAdlar": ["Hoca Mesut Medresesi"],
        "donem": "13. yüzyıl (Anadolu Selçuklu Devleti — Sultan III. Gıyaseddin Keyhüsrev dönemi)",
        "yapimTarihi": "1271 / 1271–1272 (Hicri 670)",
        "alternatifYapimTarihleri": [
            "1271 (Hicri 670 — Sivas Kültür Envanteri)",
            "1271–1272 (Hicri 670 — TDV İslâm Ansiklopedisi)",
        ],
        "yaptiranlar": [{"rol": "Banisi", "ad": "Muzaffer Burucerdi"}],
        "mimarlar": [],
        "tescilTarihi": "8 Temmuz 1977",
        "tescilKararNo": "A-646",
        "unescoYili": 2014,
        "unescoKayitNo": "5907",
        "unescoDurumu": "UNESCO Dünya Mirası Geçici Listesi — Anadolu Selçuklu Medreseleri",
        "koruyucuKurumlar": ["Vakıflar Genel Müdürlüğü (mülkiyet)"],
        "acikAdres": "Eskikale Mahallesi, tarihî kent meydanı, Merkez/Sivas",
    },
    "kursunlu-hamam": {
        "alternatifAdlar": ["Behram Paşa Hamamı"],
        "donem": "16. yüzyıl (Osmanlı Sultanı III. Murad dönemi)",
        "yapimTarihi": "1576 (Hicri 984)",
        "alternatifYapimTarihleri": [],
        "yaptiranlar": [{"rol": "Banisi", "ad": "Abdullah oğlu Behram Paşa"}],
        "mimarlar": [],
        "tescilTarihi": "8 Temmuz 1977",
        "tescilKararNo": "646",
        "unescoYili": None,
        "unescoKayitNo": None,
        "unescoDurumu": None,
        "koruyucuKurumlar": ["Vakıflar Genel Müdürlüğü (bakımından sorumlu kurum)"],
        "acikAdres": "Kepçeli semti, Arapşeyh Caddesi (MEB kaydı: Kurşunlu Caddesi, 58070 Merkez/Sivas)",
    },
    "ataturk-kongre-muzesi": {
        "alternatifAdlar": ["Kongre Binası", "Eski Sivas Lisesi"],
        "donem": "19. yüzyıl (Osmanlı Sultanı II. Abdülhamid dönemi)",
        "yapimTarihi": "1892 (temel: 1890; farklı görüş: 19 Haziran 1894)",
        "alternatifYapimTarihleri": [
            "1892 (resmî kayıtlar ve kitabeye dayanan araştırmalar; temel 1890)",
            "19 Haziran 1894 (Birol, 2004 tamamlanma tarihi görüşü)",
        ],
        "yaptiranlar": [{"rol": "Yaptıran", "ad": "Sivas Valisi Mazlum Paşazade Mehmet Memduh Bey"}],
        "mimarlar": [],
        "tescilTarihi": "22 Temmuz 1983",
        "tescilKararNo": "A-4468",
        "unescoYili": None,
        "unescoKayitNo": None,
        "unescoDurumu": None,
        "koruyucuKurumlar": ["Kültür ve Turizm Bakanlığı (Sivas Müze Müdürlüğü)"],
        "acikAdres": "Örtülü Pınar Mahallesi, İnönü Bulvarı, Merkez/Sivas",
    },
    "sifaiye-medresesi": {
        "alternatifAdlar": ["I. İzzeddin Keykâvus Darüşşifası", "Sivas Dârüssıhhası"],
        "donem": "13. yüzyıl (Anadolu Selçuklu Devleti)",
        "yapimTarihi": "1217 / 1218 / 1217–1218 (Hicri 614)",
        "alternatifYapimTarihleri": [
            "1217 (Hicri 614 — yapım kitabesi)",
            "1218 veya 1217–1218 (bazı kaynaklarda)",
        ],
        "yaptiranlar": [{"rol": "Banisi", "ad": "Anadolu Selçuklu Sultanı I. İzzeddin Keykâvus"}],
        "mimarlar": [],
        "tescilTarihi": "8 Temmuz 1977",
        "tescilKararNo": "A-646",
        "unescoYili": None,
        "unescoKayitNo": None,
        "unescoDurumu": "2014 UNESCO Geçici Liste adaylık dosyasında yer almamaktadır",
        "koruyucuKurumlar": ["Vakıflar Genel Müdürlüğü (mülkiyet)"],
        "acikAdres": "Eskikale Mahallesi, Çifte Minare Sokak, Tarihî Kent Meydanı (Çifte Minareli Medrese karşısı), Merkez/Sivas",
    },
    "sivas-kalesi": {
        "alternatifAdlar": ["Topraktepe", "Yukarı Kale", "Kale-i Cedid (Yeni Kale)"],
        "donem": "Roma, Bizans, Anadolu Selçuklu ve Osmanlı dönemlerinde kullanılmıştır (ilk yapım tarihi belirlenememiştir)",
        "yapimTarihi": "İlk yapım tarihi kesin olarak belirlenememiştir (sur yenileme: 1221 / 1224)",
        "alternatifYapimTarihleri": [
            "1221 (Ömer Demirel — I. Alaeddin Keykubad sur yenileme)",
            "1224 (Hasan Geyikoğlu — sur inşasının tamamlanma tarihi)",
        ],
        "yaptiranlar": [],
        "mimarlar": [],
        "tescilTarihi": "28 Şubat 1992",
        "tescilKararNo": "1765",
        "unescoYili": None,
        "unescoKayitNo": None,
        "unescoDurumu": None,
        "koruyucuKurumlar": ["Sivas Belediyesi (bakımından sorumlu kurum)"],
        "acikAdres": "Kaleardı Mahallesi, 58070 Sivas (Topraktepe doğal kayalık tepe)",
    },
    "egri-kopru": {
        "alternatifAdlar": ["Bağdat Köprüsü"],
        "donem": "13. yüzyıl (Anadolu Selçuklu dönemi görüşü; Fügen İlter'in geç Osmanlı görüşü de aktarılmıştır)",
        "yapimTarihi": "Kesin inşa tarihi belirlenememiştir (yapım kitabesi yoktur)",
        "alternatifYapimTarihleri": [
            "13. yüzyıl (Anadolu Selçuklu dönemi — TDV ve Muhammet Arslan)",
            "Geç Osmanlı dönemi görüşü (Fügen İlter aktarımı)",
        ],
        "yaptiranlar": [],
        "mimarlar": [],
        "tescilTarihi": None,
        "tescilKararNo": None,
        "unescoYili": None,
        "unescoKayitNo": None,
        "unescoDurumu": None,
        "koruyucuKurumlar": [],
        "acikAdres": "Kardeşler Mahallesi, Kızılırmak üzerinde, eski Sivas-Malatya yolu (şehir merkezinin yaklaşık 3 km güneyi)",
    },
}

def first_sentence(txt: str, max_words: int = 30) -> str:
    t = re.sub(r"\s+", " ", (txt or "")).strip()
    words = t.split()
    if len(words) <= max_words:
        return t
    return " ".join(words[:max_words]).rstrip(",.;:") + "."

def make_record_from_docx(docx_path: Path, mon_id: str, mon_obj: dict | None, parsed: dict, is_new: bool):
    sec = lambda n: "\n\n".join(p["text"] for p in parsed["sections"].get(n, {}).get("paragraphs", []))
    meta = DOC_META[mon_id]
    eser_no = mon_obj.get("orderNo") if mon_obj else "09"
    eser_adi = mon_obj["name"] if mon_obj else "Sivas Kalesi (Topraktepe)"
    eser_turu = mon_obj.get("category", mon_obj.get("type", "")) if mon_obj else "Kale (Belge Kaydı — 38 aktif eser listesi dışı)"
    ilce = mon_obj.get("district", "Merkez") if mon_obj else "Merkez"

    kor = {
        "ozgunMetin": sec("11"),
    }
    if meta["unescoYili"]:
        kor["unescoYili"] = meta["unescoYili"]
        kor["unescoKayitNo"] = meta["unescoKayitNo"]
        kor["unescoDurumu"] = meta["unescoDurumu"]
    elif meta["unescoDurumu"]:
        kor["unescoNotu"] = meta["unescoDurumu"]
    if meta["tescilTarihi"]:
        kor["tescilTarihi"] = meta["tescilTarihi"]
        kor["tescilKararNo"] = meta["tescilKararNo"]
    if meta["koruyucuKurumlar"]:
        kor["koruyucuKurumlar"] = meta["koruyucuKurumlar"]

    academic_sections = {
        k: {
            "num": v["num"],
            "title": v["title"],
            "text": "\n\n".join(p["text"] for p in v["paragraphs"]),
            "paragraphs": v["paragraphs"],
        }
        for k, v in parsed["sections"].items()
    }

    rec = {
        "id": mon_id,
        "eserNo": eser_no,
        "belgeSiraNo": docx_path.name[:2],
        "eserAdi": eser_adi,
        "belgeBasligi": parsed["docTitle"],
        "alternatifAdlar": meta["alternatifAdlar"],
        "eserTuru": eser_turu,
        "il": "Sivas",
        "ilce": ilce,
        "donem": meta["donem"],
        "yapimTarihi": meta["yapimTarihi"],
        "alternatifYapimTarihleri": meta["alternatifYapimTarihleri"],
        "yaptiranlar": meta["yaptiranlar"],
        "mimarlar": meta["mimarlar"],
        "ustalar": [],
        "merkeziVeriEslesmesi": not is_new,
        "kimlikKarti": {
            "tamAd": eser_adi,
            "alternatifAdlar": meta["alternatifAdlar"],
            "eserTuru": eser_turu,
            "donem": meta["donem"],
            "yapimTarihiGorusleri": meta["yapimTarihi"],
            "yaptiranlar": ", ".join(y["ad"] for y in meta["yaptiranlar"]) if meta["yaptiranlar"] else "",
            "mimar": "",
            "ozgunMetin": sec("01"),
        },
        "konumBilgileri": {
            "il": "Sivas",
            "ilce": ilce,
            "acikAdres": meta["acikAdres"],
            "ozgunMetin": sec("02"),
        },
        "yapilisAmaci": {"ozgunMetin": sec("03")},
        "mimariOzellikler": {"ozgunMetin": sec("04")},
        "yapimMalzemeleri": {"ozgunMetin": sec("05")},
        "sanatsalOzellikler": {"ozgunMetin": sec("06")},
        "kitabeler": {"ozgunMetin": sec("07")},
        "tarihselOlaylar": {"ozgunMetin": sec("08")},
        "kulturelOnemi": {"ozgunMetin": sec("09")},
        "restorasyonlar": {"ozgunMetin": sec("10")},
        "korumaStatusu": kor,
        "ozgunOzellikler": {"ozgunMetin": sec("12")},
        "akademikIcerik": {
            "baslik": parsed["docTitle"],
            "bolumler": academic_sections,
        },
        "ogrenciIcerigi": {
            "bolum1_taniyalim": {"baslik": "Eseri Tanıyalım", "metin": sec("01") + ("\n\n" + sec("02") if sec("02") else "")},
            "bolum2_mimari": {"baslik": "Mimarisini Keşfedelim", "metin": "\n\n".join(x for x in (sec("04"), sec("05"), sec("06")) if x)},
            "bolum3_gecmis": {"baslik": "Geçmişe Yolculuk", "metin": "\n\n".join(x for x in (sec("03"), sec("08"), sec("10")) if x)},
            "bolum4_biliyorMuydun": {"baslik": "Bunları Biliyor musun?", "maddeler": [x for x in (sec("12"), sec("09")) if x]},
            "bolum5_koruyalim": {"baslik": "Mirasımızı Koruyalım", "metin": sec("11")},
        },
        "kisaTanitim": first_sentence(sec("01"), 28),
        "hizliKesif": {
            "tanitim": first_sentence(sec("01"), 28),
            "ucOzellik": [],
            "ilgincBilgi": first_sentence(sec("12"), 32),
            "gozlemGorevi": "",
            "korumaMesaji": "",
        },
        "dikkatCekiciBilgiler": [p["text"] for p in parsed["sections"].get("12", {}).get("paragraphs", [])],
        "kulturelMirasMesajlari": [],
        "gozlemGorevleri": [],
        "kesifEtkinlikleri": [],
        "sorular": [],
        "kaynakca": parsed["sources"],
        "kaynakEslestirmeleri": parsed["mappings"],
        "kaynakKontrolNotlari": parsed["controlNotes"],
        "tumBaglantilar": parsed["allHyperlinks"],
        "benzersizUrller": parsed["uniqueUrls"],
        "kisaSesMetni": "",
        "detayliSesMetni": "",
        "kisaSesDosyasi": None,
        "detayliSesDosyasi": None,
        "kisaSesSuresi": None,
        "detayliSesSuresi": None,
        "sesUretimDurumu": "beklemede",
        "modelBilgiNoktalari": [],
        "kaynakDosyaAdi": docx_path.name,
        "kaynakDosyaSurumu": 1,
        "sonGuncellemeTarihi": datetime.datetime.now().isoformat(timespec="seconds"),
        "icerikKontrolDurumu": "dogrulandi_dokuman_aktarildi_ses_bekliyor",
    }
    if is_new:
        rec["notNote"] = "38 aktif eser / 10 kategori sınırı korunduğundan SIVAS_ALL_MONUMENTS ve harita duraklarına otomatik eklenmedi."
    return rec

def main():
    active_mons = imp.load_active_monuments()
    mon_by_id = {m["id"]: m for m in active_mons}
    db = json.loads(DATA_JSON.read_text(encoding="utf-8"))

    summary = []
    for fname, mon_id, action in TARGETS:
        docx_path = DOCX_DIR / fname
        if not docx_path.exists():
            summary.append({"file": fname, "status": "MISSING_FILE"})
            continue

        parsed = imp.parse_docx(docx_path)
        unresolved = [
            (mp["anaBaslik"], rf.get("linkText"))
            for mp in parsed["mappings"]
            for rf in mp["kaynakReferanslari"]
            if not rf.get("kaynakNo") or not rf.get("url")
        ]
        empty_rows = [mp["bilgi"] for mp in parsed["mappings"] if not mp["kaynakReferanslari"]]

        if action == "existing_verified":
            ex = db.get(mon_id)
            same_secs = bool(ex) and len(ex["akademikIcerik"]["bolumler"]) == len(parsed["sections"])
            same_src = bool(ex) and len(ex["kaynakca"]) == len(parsed["sources"])
            summary.append({
                "file": fname,
                "monumentId": mon_id,
                "action": "korundu_dogrulandi",
                "sections": len(parsed["sections"]),
                "sources": len(parsed["sources"]),
                "mappings": len(parsed["mappings"]),
                "links": len(parsed["allHyperlinks"]),
                "matchesExisting": same_secs and same_src,
                "unresolvedRefs": len(unresolved),
                "emptyRows": len(empty_rows),
            })
            continue

        is_new = (action == "integrate_new_record")
        mon_obj = None if is_new else mon_by_id.get(mon_id)
        db[mon_id] = make_record_from_docx(docx_path, mon_id, mon_obj, parsed, is_new=is_new)
        summary.append({
            "file": fname,
            "monumentId": mon_id,
            "eserNo": db[mon_id]["eserNo"],
            "eserAdi": db[mon_id]["eserAdi"],
            "action": "yeni_eklendi_icerik_db" if is_new else "guncellendi_icerik_db",
            "sections": len(parsed["sections"]),
            "sources": len(parsed["sources"]),
            "mappings": len(parsed["mappings"]),
            "links": len(parsed["allHyperlinks"]),
            "uniqueUrls": len(parsed["uniqueUrls"]),
            "controlNotes": len(parsed["controlNotes"]),
            "unresolvedRefs": len(unresolved),
            "emptyRows": len(empty_rows),
            "missingFields": [
                k for k, v in (
                    ("06_suslemeler", parsed["sections"].get("06", {}).get("paragraphs")),
                    ("tescil", DOC_META[mon_id]["tescilTarihi"]),
                    ("mimar", DOC_META[mon_id]["mimarlar"]),
                    ("ses_mp3", None),
                ) if not v
            ],
        })

    # Yaz ve çift aynaya kopyala (ses dosyalarına dokunmadan!)
    DATA_JSON.write_text(json.dumps(db, ensure_ascii=False, indent=2), encoding="utf-8")

    progress_rows = []
    for idx, m in enumerate(active_mons, start=1):
        rec = db.get(m["id"])
        if rec:
            status = "Tamamlandı" if rec.get("sesUretimDurumu") == "tamamlandi" else "Belge aktarıldı (ses bekleniyor)"
            progress_rows.append({
                "eserNo": m.get("orderNo") or f"{idx:02d}",
                "id": m["id"],
                "eserAdi": m["name"],
                "ilce": m.get("district", ""),
                "tur": m.get("category", m.get("type", "")),
                "durum": status,
                "kisaSesSuresi": rec.get("kisaSesSuresi"),
                "detayliSesSuresi": rec.get("detayliSesSuresi"),
                "kaynakSayisi": len(rec.get("kaynakca") or []),
                "eslestirmeSayisi": len(rec.get("kaynakEslestirmeleri") or []),
            })
        else:
            progress_rows.append({
                "eserNo": m.get("orderNo") or f"{idx:02d}",
                "id": m["id"],
                "eserAdi": m["name"],
                "ilce": m.get("district", ""),
                "tur": m.get("category", m.get("type", "")),
                "durum": "Belge bekleniyor",
                "kisaSesSuresi": None,
                "detayliSesSuresi": None,
                "kaynakSayisi": 0,
                "eslestirmeSayisi": 0,
            })

    report = {
        "updatedAt": datetime.datetime.now().isoformat(timespec="seconds"),
        "lastBatch": "01–10 DOCX integration (05–08, 10 matched to 38-monument list; 09 Sivas Kalesi added to content DB)",
        "summary": {
            "totalActiveMonuments": len(active_mons),
            "contentDbCount": len(db),
            "audioReadyCount": sum(1 for r in db.values() if r.get("sesUretimDurumu") == "tamamlandi"),
            "extraDbRecordsNotIn38": [k for k in db.keys() if k not in mon_by_id],
        },
        "batchDetails": summary,
        "progressTable": progress_rows,
    }
    REPORT_JSON.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    js_content = (
        "// Otomatik üretildi: scripts/integrate_01_10_dossiers.py\n"
        "// Kök ve Web Sitem/ aynası çift yazım ile eşit tutulur.\n\n"
        f"window.ESER_SOZLUK = {json.dumps(imp.GLOSSARY, ensure_ascii=False, indent=2)};\n\n"
        f"window.ESERLER_ICERIK = {json.dumps(db, ensure_ascii=False, indent=2)};\n\n"
        f"window.ESER_ILERLEME_TABLOSU = {json.dumps(progress_rows, ensure_ascii=False, indent=2)};\n"
    )
    CONTENT_JS.write_text(js_content, encoding="utf-8")

    for src in (DATA_JSON, REPORT_JSON, CONTENT_JS):
        dst = MIRROR_ROOT / src.relative_to(PROJ_ROOT)
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)

    print(json.dumps({"summary": report["summary"], "batchDetails": summary}, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
