#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MİRASIN İZİNDE — 3B Etkileşimli Sesli Keşif Noktaları Üreticisi (Eser 01: Divriği)
13 bağımsız bilgi kategorisi için:
- Eksiksiz tam okuma metinleri (HİÇBİR cümle, tarih, kişi veya araştırmacı görüşü atlanmaz!)
- Bağımsız MP3 ses dosyaları (audio/01_divrigi_ulu_cami/01_kimlik_karti.mp3 ... 13_kaynakca.mp3)
- 15 kaynak için ayrı alt ses dosyaları (kaynak_01.mp3 ... kaynak_15.mp3)
- 01 Kimlik Kartı içinde A/B alt bölüm zaman damgaları + yaş hesabı (2027 referans yılı)
- Cümle düzeyinde vurgulama (auto-scroll highlight) için yaklaşık zaman çizelgesi
- DOCX kaynak metinle eksiksizlik denetimi ve çift-ayna kopyalama (Web Sitem/)
"""

import argparse
import asyncio
import datetime
import hashlib
import json
import re
import shutil
from pathlib import Path

from mutagen.mp3 import MP3

REPO_ROOT = Path(r"c:\Users\my pc\Desktop\Antgravity Rotalı Fenci")
PROJ_ROOT = REPO_ROOT / "projeler" / "projem-1"
MIRROR_ROOT = REPO_ROOT / "Web Sitem" / "projeler" / "projem-1"
CONTENT_JSON = PROJ_ROOT / "data" / "eserler-icerik.json"
OUT_ITEM_JSON = PROJ_ROOT / "data" / "kesif-noktalari" / "01-divrigi-ulu-camii.json"
OUT_JS = PROJ_ROOT / "js" / "kesif-noktalari-data.js"
OUT_REPORT_JSON = PROJ_ROOT / "data" / "kesif-eksiksizlik-raporu-01.json"
AUDIO_DIR = PROJ_ROOT / "audio" / "01_divrigi_ulu_cami"

TTS_VOICE = "tr-TR-AhmetNeural"
TTS_RATE = "-6%"
TTS_PITCH = "-2Hz"
REF_YEAR = 2027

def sha256_text(text: str) -> str:
    return hashlib.sha256((text or "").encode("utf-8")).hexdigest()

def split_sentences(text: str) -> list:
    cleaned = re.sub(r"\s+", " ", (text or "")).strip()
    if not cleaned:
        return []
    parts = re.split(r"(?<=[.!?])\s+", cleaned)
    return [p.strip() for p in parts if p.strip()]

def compute_sentence_timings(sentences: list, total_dur: float) -> list:
    if not sentences or total_dur <= 0:
        return []
    # Türkçe okuma hızına göre karakter + noktalama duraksaması ağırlığı
    weights = [max(10, len(s)) + 14 for s in sentences]
    wsum = sum(weights)
    timings = []
    cur = 0.0
    for s, w in zip(sentences, weights):
        seg = (w / wsum) * total_dur
        timings.append({
            "text": s,
            "start": round(cur, 2),
            "end": round(cur + seg, 2),
        })
        cur += seg
    if timings:
        timings[-1]["end"] = round(total_dur, 2)
    return timings

async def synthesize_mp3_bytes(text: str) -> bytes:
    import edge_tts
    chunks = []
    comm = edge_tts.Communicate(text=text, voice=TTS_VOICE, rate=TTS_RATE, pitch=TTS_PITCH)
    async for chunk in comm.stream():
        if chunk["type"] == "audio":
            chunks.append(chunk["data"])
    return b"".join(chunks)

async def synthesize_long_text(text: str, out_path: Path, max_chars: int = 1600):
    """Karakter sınırı nedeniyle hiçbir cümleyi silmeden parçalar ve sırayla birleştirir."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sents = split_sentences(text)
    if len(text) <= max_chars or len(sents) <= 1:
        data = await synthesize_mp3_bytes(text)
        out_path.write_bytes(data)
        return

    buckets = []
    cur = []
    cur_len = 0
    for s in sents:
        if cur and cur_len + len(s) + 1 > max_chars:
            buckets.append(" ".join(cur))
            cur = [s]
            cur_len = len(s)
        else:
            cur.append(s)
            cur_len += len(s) + 1
    if cur:
        buckets.append(" ".join(cur))

    all_bytes = []
    for b in buckets:
        all_bytes.append(await synthesize_mp3_bytes(b))
    out_path.write_bytes(b"".join(all_bytes))

def get_mp3_info(path: Path) -> dict:
    info = MP3(str(path)).info
    return {
        "bytes": path.stat().st_size,
        "durationSec": round(float(info.length), 2),
        "sampleRateHz": int(info.sample_rate),
        "bitrateKbps": int(round(info.bitrate / 1000)),
        "channels": int(info.channels),
    }

def clean_citation_for_tts(kunye: str) -> str:
    """URL'leri karakter karakter okumadan temiz kaynak künyesi üretir."""
    t = re.sub(r"https?://\S+", "", kunye or "")
    t = t.replace("(t.y.)", "tarihsiz")
    t = re.sub(r"\b(\d+)\((\d+)\)", r"cilt \1, sayı \2", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t

def build_divrigi_points(doc_rec: dict) -> list:
    sec_text = lambda num: doc_rec["akademikIcerik"]["bolumler"][num]["text"].strip()
    sec_paras = lambda num: [p["text"].strip() for p in doc_rec["akademikIcerik"]["bolumler"][num]["paragraphs"] if p["text"].strip()]
    sources = doc_rec["kaynakca"]

    # Referans yılına göre doğrulanmış yaş hesapları (2027)
    age_1228 = REF_YEAR - 1228
    age_1229 = REF_YEAR - 1229
    age_1243 = REF_YEAR - 1243

    # 01 — Eserin Kimlik Kartı (A ve B tek kayıtta, sırayla eksiksiz!)
    kimlik_part_a_display = (
        "A. Kitabe hakkında bildiklerimiz\n\n"
        "Mevcut üç boyutlu dış kabuk modelinde okunabilir tarihî yapım kitabesi gösterilmemektedir. "
        "Yüklenen araştırma belgesinde de ana yapım kitabesinin özgün metni ve doğrulanmış günümüz Türkçesi çevirisi yer almamaktadır; "
        "bu nedenle belgede bulunmayan bir kitabe çevirisi eklenmemiştir.\n\n"
        "Belgelenmiş yazıt bilgisi caminin minberinde yer alan yazıtlara ilişkindir: Minberde üç kitabe, on ayet ve yirmi dört hadis olmak üzere toplam 37 Arapça metin bulunmaktadır. "
        "Ayrıca minberdeki kitabede minber ustasının Tiflisli Ahmed olduğu belirtilmiştir. "
        "Yazıtların ayrıntılı incelemesi için 07 numaralı Kitabeler ve Tarihî Yazıtlar noktasına geçebilirsiniz."
    )
    kimlik_part_a_tts = (
        "Birinci bölüm: Eserin Kimlik Kartı. "
        "A başlığı: Kitabe hakkında bildiklerimiz. "
        "Mevcut üç boyutlu dış kabuk modelinde okunabilir tarihî yapım kitabesi gösterilmemektedir. "
        "Yüklenen araştırma belgesinde de ana yapım kitabesinin özgün metni ve doğrulanmış günümüz Türkçesi çevirisi yer almamaktadır. "
        "Bu nedenle belgede bulunmayan bir kitabe çevirisi eklenmemiştir. "
        "Belgelenmiş yazıt bilgisi caminin minberinde yer alan yazıtlara ilişkindir. "
        "Minberde üç kitabe, on ayet ve yirmi dört hadis olmak üzere toplam otuz yedi Arapça metin bulunmaktadır. "
        "Minberdeki kitabede minber ustasının Tiflisli Ahmed olduğu belirtilmiştir. "
        "Yazıtların ayrıntılı incelemesi için yedi numaralı Kitabeler ve Tarihî Yazıtlar noktasına geçebilirsiniz."
    )

    kimlik_part_b_display = (
        "B. Eseri tanıyalım\n\n"
        "Sivas’ın Divriği ilçesindeyiz. [Araştırmalardan]\n\n"
        "Divriği Ulu Cami ve Darüşşifası, cami, şifahane ve türbeden oluşan bir külliye olarak inşa edilmiştir. "
        "Buradaki külliye sözcüğü birlikte tasarlanmış yapılar topluluğunu, darüşşifa ve şifahane ise geçmişte hastaların tedavi edildiği sağlık yapısını ifade eder. "
        "Sanat tarihçileri tarafından Divriği Mucizesi ve Anadolu’nun Elhamrası olarak da adlandırılmıştır. [Araştırmalardan]\n\n"
        "Yapı, 13. yüzyılın ilk yarısında, Anadolu Selçuklu Devleti’ne bağlı Mengücek Beyliği döneminde inşa edilmiştir. "
        "Kaynaklarda yapım tarihi farklı biçimlerde verilmiştir. Bir kaynakta 1229 yılı belirtilmiştir. "
        "Bazı araştırmalarda ise caminin 1228 yılında tamamlandığı veya yapının 1228–1243 yılları arasında inşa edildiği belirtilmiştir. [Araştırmalardan]\n\n"
        f"Eserin yaklaşık yaşı farklı tarih görüşlerine göre ayrı hesaplanır ({REF_YEAR} yılı esas alındığında): "
        f"1228 yılı esas alınırsa yaklaşık {age_1228} yaşındadır; "
        f"1229 yılı esas alınırsa yaklaşık {age_1229} yaşındadır; "
        f"1228–1243 yılları arası esas alınırsa yaklaşık {age_1243} ile {age_1228} yaşları arasındadır. [Hesaplanan yaş — {REF_YEAR}]\n\n"
        "Cami Ahmed Şah, darüşşifa ise Turan Melek tarafından yaptırılmıştır. "
        "Bazı araştırmalarda vakfı kuran Fatma Hatun’un da yapının yaptırılmasında yer aldığı belirtilmiştir. "
        "Kaynaklarda Turan Melek’in Ahmed Şah ile yakınlığı kesinleştirilmemiştir. [Araştırmalardan]\n\n"
        "Yapının mimarı Ahlatlı Muğis oğlu Hürrem Şah olarak bilinmektedir. "
        "Ayrıca inşaatında taş ustası Ahlatlı Nakkaş Ahmet, ahşap ustası Tiflisli İbrahim oğlu Ahmet ve yazı ustası Hattat Mehmed görev almıştır. [Araştırmalardan / Kitabeden minber ustası]\n\n"
        "Yapılış amacı ve ilk işlevi bakımından cami ibadet yeri, darüşşifa ise hastaların tedavi edildiği hastane olarak inşa edilmiştir; iki bölümün arasında doğu tarafında türbe yer alır. [Araştırmalardan]\n\n"
        "Güncel kullanım ve koruma bilgisi (tarihî yazıtın parçası değildir): Külliye restorasyon çalışmalarının ardından 6 Mayıs 2024 tarihinde yeniden ziyarete açılmıştır. "
        "1985 yılında UNESCO Dünya Miras Listesi’ne kültürel varlık olarak dahil edilmiş (kayıt no: 358) ve 10 Haziran 1989 tarihinde 435 sayılı kararla tescil edilmiştir. [Araştırmalardan]"
    )
    kimlik_part_b_tts = (
        "B başlığı: Eseri tanıyalım. "
        "Sivas’ın Divriği ilçesindeyiz. "
        "Divriği Ulu Cami ve Darüşşifası, cami, şifahane ve türbeden oluşan bir külliye olarak inşa edilmiştir. "
        "Külliye sözcüğü birlikte tasarlanmış yapılar topluluğunu anlatır. "
        "Darüşşifa ve şifahane ise geçmişte hastaların tedavi edildiği yer demektir. "
        "Sanat tarihçileri tarafından Divriği Mucizesi ve Anadolu’nun Elhamrası olarak da adlandırılmıştır. "
        "On üçüncü yüzyılın ilk yarısında, Anadolu Selçuklu Devleti’ne bağlı Mengücek Beyliği döneminde inşa edilmiştir. "
        "Kaynaklarda yapım tarihi farklı biçimlerde verilmiştir. "
        "Bir kaynakta bin iki yüz yirmi dokuz yılı belirtilmiştir. "
        "Bazı araştırmalarda ise caminin bin iki yüz yirmi sekiz yılında tamamlandığı veya yapının bin iki yüz yirmi sekiz ile bin iki yüz kırk üç yılları arasında inşa edildiği belirtilmiştir. "
        f"İki bin yirmi yedi yılı esas alındığında yapının yaklaşık yaşı tarih görüşlerine göre şöyle hesaplanır: "
        f"bin iki yüz yirmi sekiz yılı esas alınırsa yaklaşık {age_1228} yaşındadır; "
        f"bin iki yüz yirmi dokuz yılı esas alınırsa yaklaşık {age_1229} yaşındadır; "
        f"bin iki yüz yirmi sekiz ile bin iki yüz kırk üç yılları arası esas alınırsa yaklaşık {age_1243} ile {age_1228} yaşları arasındadır. "
        "Cami Ahmed Şah, darüşşifa ise Turan Melek tarafından yaptırılmıştır. "
        "Bazı araştırmalarda vakfı kuran Fatma Hatun’un da yapının yaptırılmasında yer aldığı belirtilmiştir. "
        "Ancak kaynaklarda Turan Melek’in Ahmed Şah ile yakınlığı kesinleştirilmemiştir. "
        "Yapının mimarı Ahlatlı Muğis oğlu Hürrem Şah olarak bilinmektedir. "
        "Yapımın taş ustası Ahlatlı Nakkaş Ahmet, ahşap ustası Tiflisli İbrahim oğlu Ahmet ve yazı ustası Hattat Mehmed’dir. "
        "İlk işlevi bakımından cami ibadet yeri, darüşşifa ise hastane olarak kurulmuştur; doğu tarafında iki bölüm arasında türbe bulunur. "
        "Güncel kullanım ve koruma bilgilerine gelince: bu bilgiler tarihî yazıtın parçası değildir. "
        "Yapı, restorasyon çalışmalarının ardından altı Mayıs iki bin yirmi dört tarihinde yeniden ziyarete açılmıştır. "
        "Bin dokuz yüz seksen beş yılında UNESCO Dünya Miras Listesi’ne kültürel varlık olarak dahil edilmiş, "
        "on Haziran bin dokuz yüz seksen dokuz tarihinde dört yüz otuz beş sayılı kararla tescil edilmiştir."
    )

    # 13 — Kaynakça tam okuma metni (URL'ler okunmadan!)
    src_tts_items = []
    for s in sources:
        clean_k = clean_citation_for_tts(s["kunye"])
        if s.get("not"):
            clean_k += f" Not: {s['not']}"
        src_tts_items.append(f"Kaynak {s['kaynakNo']}: {clean_k}")

    points = [
        {
            "id": "divrigi-p01-kimlik",
            "monumentId": "divrigi-ulu-camii",
            "num": "01",
            "kategoriNo": 1,
            "baslik": "Eserin Kimlik Kartı",
            "renk": "#D97706",
            "simge": "🪪",
            "etiket": "Dijital Kimlik Kartı",
            "oncelikli": True,
            "istegeBagli": False,
            "audioFileName": "01_kimlik_karti.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/01_kimlik_karti.mp3",
            "akademikMetin": sec_text("01"),
            "ogrenciMetni": kimlik_part_a_display + "\n\n" + kimlik_part_b_display,
            "sesMetni": kimlik_part_a_tts + " " + kimlik_part_b_tts,
            "altBolumMetinleri": {
                "A": {"baslik": "A. Kitabe hakkında bildiklerimiz", "sesMetni": kimlik_part_a_tts},
                "B": {"baslik": "B. Eseri tanıyalım", "sesMetni": kimlik_part_b_tts},
            },
            # model.glb bbox: X[-38.23, 38.23] Y[0, 30.69] Z[-23.15, 23.15] -> North faces +Z
            "normPos": [0.14, 0.24, 0.43],
            "normal": [0, 0, 1],
            "bagliParca": "Cami Kuzey Taç Kapısı yanı — Dijital Kimlik Kartı levhası",
            "kameraHedef": [0.06, 0.24, 0.36],
            "kameraMesafe": 0.72,
            "kitabeDurumu": "modelde_gosterilmiyor",
            "kitabeTuru": "ana_yapim_kitabesi_metni_belgede_yok",
            "aitOlduguYapi": "Külliye (Cami + Darüşşifa + Türbe)",
            "ozgunYazit": None,
            "cevriyazi": None,
            "turkceKarsilik": None,
            "yorum": "Turan Melek'in Ahmed Şah ile yakınlığı kaynaklarda kesinleştirilmemiştir.",
            "yasHesabi": {
                "referansYili": REF_YEAR,
                "gorusler": [
                    {"yil": 1228, "tur": "caminin tamamlanması", "yaklasikYas": age_1228},
                    {"yil": 1229, "tur": "kaynakta belirtilen yıl", "yaklasikYas": age_1229},
                    {"yilAraligi": "1228–1243", "tur": "külliye inşa aralığı", "yaklasikYas": f"{age_1243}–{age_1228}"},
                ],
                "not": "Başlangıç, onarım veya tescil yılı yaş hesabında kullanılmamıştır.",
            },
            "kanitEtiketleri": ["Kitabeden (minber ustası)", "Araştırmalardan", f"Hesaplanan yaş ({REF_YEAR})"],
            "ilgiliKaynakNolar": [1, 2, 3, 5, 6, 13, 14, 15],
            "ilgiliGorseller": ["models/sivas/01-divrigi-ulu-camii/preview.webp?v=3"],
            "ozelTip": "kimlik_karti",
            "seslendirmeKontrolDurumu": "tam_metin_hazir_kitabe_cevirisi_belgede_yok",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p02-konum",
            "monumentId": "divrigi-ulu-camii",
            "num": "02",
            "kategoriNo": 2,
            "baslik": "Konumu ve Coğrafi Bilgileri",
            "renk": "#2563EB",
            "simge": "📍",
            "oncelikli": False,
            "istegeBagli": False,
            "audioFileName": "02_konum.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/02_konum.mp3",
            "akademikMetin": sec_text("02"),
            "ogrenciMetni": (
                "Divriği Ulu Cami ve Darüşşifası, Sivas ilinin Divriği ilçesinde bulunmaktadır.\n\n"
                "Yapı, eğimli bir arazi üzerinde yüksek kesme taş bir teras platformu üzerine konumlandırılmış tarihî bir külliye olarak eğitim amaçlı üç boyutlu modelde temsil edilmektedir. "
                "Belgede açık adres bilgisi doğrulanmadığı için yalnızca il ve ilçe bilgisi aktarılmıştır."
            ),
            "sesMetni": (
                "İkinci bölüm: Konumu ve Coğrafi Bilgileri. "
                "Divriği Ulu Cami ve Darüşşifası, Sivas ilinin Divriği ilçesinde bulunmaktadır. "
                "Yüklenen belgede açık adres ve mahalle bilgisi doğrulanmadığı için yalnızca il ve ilçe bilgisi aktarılmaktadır. "
                "Eğitim amaçlı üç boyutlu modelde yapı, yüksek kesme taş bir teras platformu üzerinde gösterilmektedir."
            ),
            "normPos": [0.36, 0.08, 0.48],
            "normal": [0.2, 0.4, 0.9],
            "bagliParca": "Terrace_Platform (zemin ve teras çevresi)",
            "kameraHedef": [0.24, 0.10, 0.30],
            "kameraMesafe": 1.05,
            "miniHarita": {"lat": 39.3712, "lon": 38.1236, "label": "Divriği / Sivas"},
            "ilgiliKaynakNolar": [13, 14],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p03-kullanim",
            "monumentId": "divrigi-ulu-camii",
            "num": "03",
            "kategoriNo": 3,
            "baslik": "Yapılış Amacı ve Kullanımı",
            "renk": "#EA580C",
            "simge": "🚪",
            "oncelikli": False,
            "istegeBagli": False,
            "audioFileName": "03_yapilis_amaci.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/03_yapilis_amaci.mp3",
            "akademikMetin": sec_text("03"),
            "ogrenciMetni": (
                "Cami ibadet amacıyla, darüşşifa ise hastane olarak kullanılmıştır.\n\n"
                "Cami, koruma altına alınmadan önce Divriği halkının değerli eşyalarını sakladığı bir yer olarak da kullanılmıştır.\n\n"
                "Araştırmalarda külliyede geçmişte aşhane (yemek dağıtılan bölüm), konuk evi, mahkeme, namazgâh (açık hava ibadet alanı), kuyu ve sebil (su dağıtılan hayır yapısı) gibi bölümlerin bulunduğu belirtilmiştir."
            ),
            "sesMetni": (
                "Üçüncü bölüm: Yapılış Amacı ve Kullanımı. "
                "Divriği Ulu Cami ve Darüşşifası’nda cami ibadet yeri, darüşşifa ise hastane olarak kullanılmıştır. "
                "Cami, koruma altına alınmadan önce Divriği halkının değerli eşyalarını sakladığı bir yer olarak da kullanılmıştır. "
                "Araştırmalarda külliyede geçmişte aşhane, yani yemek dağıtılan yer, konuk evi, mahkeme, namazgâh, yani açık hava ibadet alanı, kuyu ve sebil, yani su dağıtılan hayır yapısı gibi bölümlerin bulunduğu belirtilmiştir."
            ),
            "normPos": [0.46, 0.28, -0.02],
            "normal": [1, 0, 0],
            "bagliParca": "Darüşşifa Doğu Taç Kapısı",
            "kameraHedef": [0.40, 0.28, -0.02],
            "kameraMesafe": 0.78,
            "ilgiliKaynakNolar": [2, 5, 15],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p04-mimari",
            "monumentId": "divrigi-ulu-camii",
            "num": "04",
            "kategoriNo": 4,
            "baslik": "Mimari Özellikleri",
            "renk": "#1E3A8A",
            "simge": "🏛",
            "oncelikli": True,
            "istegeBagli": False,
            "audioFileName": "04_mimari_ozellikler.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/04_mimari_ozellikler.mp3",
            "akademikMetin": sec_text("04"),
            "ogrenciMetni": (
                "Yapı kuzey-güney yönünde dikdörtgen planlı olarak inşa edilmiştir. Kuzeyinde cami, güneyinde darüşşifa, doğu tarafında ise iki bölüm arasında türbe bulunmaktadır. Darüşşifa iki katlı olarak yapılmıştır.\n\n"
                "Caminin içi büyük sütunlarla 25 bölüme ayrılmıştır. Mihrap (kıble yönünü gösteren girinti) yönüne uzanan beş uzun bölümden, yani sahından oluşmaktadır. Darüşşifa, ortadaki açıklığın çevresinde yer alan dört sütun, üç eyvan (bir yüzü avluya açık tonozlu mekân), giriş bölümü ve köşe odalarından oluşmaktadır.\n\n"
                "Yapının dış görünümü sade tutulmuştur. Darüşşifa Taç Kapısı, Cami Kuzey Taç Kapısı, Cami Batı Taç Kapısı ve Şah Mahfili Taç Kapısı farklı süslemelerle bezenmiştir. Yapının üst örtüsünde birbirinden farklı taş tonozlar (kemer biçimli taş örtüler) kullanılmıştır."
            ),
            "sesMetni": (
                "Dördüncü bölüm: Mimari Özellikleri. "
                "Yapı kuzey-güney yönünde dikdörtgen planlı olarak inşa edilmiştir. "
                "Kuzeyinde cami, güneyinde darüşşifa, doğu tarafında ise iki bölüm arasında türbe bulunmaktadır. "
                "Darüşşifa iki katlı olarak yapılmıştır. "
                "Caminin içi büyük sütunlarla yirmi beş bölüme ayrılmıştır. "
                "Mihrap, yani kıble yönünü gösteren duvar girintisi yönüne uzanan beş uzun bölümden oluşmaktadır. "
                "Darüşşifa, ortadaki açıklığın çevresinde yer alan dört sütun, üç eyvan, yani bir yüzü avluya açık tonozlu mekân, giriş bölümü ve köşe odalarından oluşmaktadır. "
                "Yapının dış görünümü sade tutulmuştur. "
                "Darüşşifa Taç Kapısı, Cami Kuzey Taç Kapısı, Cami Batı Taç Kapısı ve Şah Mahfili Taç Kapısı farklı süslemelerle bezenmiştir. "
                "Yapının üst örtüsünde birbirinden farklı taş tonozlar, yani kemer biçimli taş örtüler kullanılmıştır."
            ),
            "normPos": [0.05, 0.72, 0.02],
            "normal": [0.0, 0.9, 0.45],
            "bagliParca": "Roofs_Lead_Tiered / Domes_Kulak_Cones (üst örtü)",
            "kameraHedef": [0.05, 0.56, 0.0],
            "kameraMesafe": 1.18,
            "ilgiliKaynakNolar": [2, 3, 5, 10, 11],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p05-malzeme",
            "monumentId": "divrigi-ulu-camii",
            "num": "05",
            "kategoriNo": 5,
            "baslik": "Yapım Malzemeleri ve Teknikleri",
            "renk": "#92400E",
            "simge": "🧱",
            "oncelikli": False,
            "istegeBagli": False,
            "audioFileName": "05_yapim_malzemeleri.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/05_yapim_malzemeleri.mp3",
            "akademikMetin": sec_text("05"),
            "ogrenciMetni": (
                "Yapının inşasında kesme taş (düzgün ölçülerde kesilip yontulmuş dayanıklı yapı taşı) kullanılmıştır.\n\n"
                "Üst örtüde taş tonoz yapım tekniği uygulanmıştır."
            ),
            "sesMetni": (
                "Beşinci bölüm: Yapım Malzemeleri ve Teknikleri. "
                "Yapının inşasında kesme taş, yani düzgün ölçülerde kesilip yontulmuş dayanıklı yapı taşı kullanılmıştır. "
                "Üst örtüde taş tonoz yapım tekniği uygulanmıştır."
            ),
            "normPos": [-0.24, 0.24, 0.36],
            "normal": [0, 0, 1],
            "bagliParca": "Main_Walls_Body (kesme taş duvar yüzeyi)",
            "kameraHedef": [-0.22, 0.24, 0.32],
            "kameraMesafe": 0.65,
            "ilgiliKaynakNolar": [5, 10, 11],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p06-sanat",
            "monumentId": "divrigi-ulu-camii",
            "num": "06",
            "kategoriNo": 6,
            "baslik": "Sanatsal Özellikleri ve Süslemeleri",
            "renk": "#7C3AED",
            "simge": "🎨",
            "oncelikli": False,
            "istegeBagli": False,
            "audioFileName": "06_sanatsal_ozellikler.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/06_sanatsal_ozellikler.mp3",
            "akademikMetin": sec_text("06"),
            "ogrenciMetni": (
                "Yapının taç kapılarında farklı taş süslemeleri bulunmaktadır. Minberde geometrik şekiller, çeşitli motifler ve yazılar kullanılmıştır.\n\n"
                "Batı kapısının girişinde çift başlı kartal ve pençesini kaldırmış şahin figürü yer almaktadır.\n\n"
                "Araştırmacı yorumu (tarihsel kesinlik değildir): Bir araştırmada çift başlı kartal devletin simgesi olarak açıklanmış, şahin figürü ise beyliğin adaletle ilgili tutumuyla ilişkilendirilmiştir."
            ),
            "sesMetni": (
                "Altıncı bölüm: Sanatsal Özellikleri ve Süslemeleri. "
                "Yapının taç kapılarında farklı taş süslemeleri bulunmaktadır. "
                "Minberde geometrik şekiller, çeşitli motifler ve yazılar kullanılmıştır. "
                "Batı kapısının girişinde çift başlı kartal ve pençesini kaldırmış şahin figürü yer almaktadır. "
                "Bir araştırmacı yorumuna göre ise durum şöyledir; bu yorum kesin bir tarihsel bilgi değil, bir araştırmacının değerlendirmesidir: "
                "çift başlı kartal devletin simgesi olarak açıklanmış, şahin figürü ise beyliğin adaletle ilgili tutumuyla ilişkilendirilmiştir."
            ),
            "normPos": [-0.45, 0.28, 0.04],
            "normal": [-1, 0, 0],
            "bagliParca": "Cami Batı Taç Kapısı (çift başlı kartal ve şahin)",
            "kameraHedef": [-0.40, 0.28, 0.04],
            "kameraMesafe": 0.72,
            "ilgiliKaynakNolar": [1, 3, 4, 8, 12],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p07-kitabeler",
            "monumentId": "divrigi-ulu-camii",
            "num": "07",
            "kategoriNo": 7,
            "baslik": "Kitabeleri ve Tarihî Yazıtları",
            "renk": "#0891B2",
            "simge": "📜",
            "oncelikli": False,
            "istegeBagli": False,
            "audioFileName": "07_kitabeler.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/07_kitabeler.mp3",
            "akademikMetin": sec_text("07"),
            "ogrenciMetni": (
                "Caminin minberinde üç kitabe, on ayet ve yirmi dört hadis (Hz. Muhammed’in söz, davranış ve onaylarını aktaran metinler) olmak üzere toplam 37 Arapça metin bulunmaktadır.\n\n"
                "Bu yazılar Selçuklu sülüsü adı verilen süslü Arapça yazı türüyle Hattat Mehmed tarafından yazılmıştır. Minberdeki kitabede minber ustasının Tiflisli Ahmed olduğu belirtilmiştir.\n\n"
                "Kaynak ve doğrulama notu: Minber iç mekânda yer aldığından dış kabuk üç boyutlu modelde görünmemektedir. "
                "Yüklenen belgede bu metinlerin özgün Arapça yazıtı, çevriyazısı ve günümüz Türkçesine tam çevirisi yer almadığı için eklenmemiştir ve eksik ses kaydı olarak yönetici incelemesine ayrılmıştır."
            ),
            "sesMetni": (
                "Yedinci bölüm: Kitabeleri ve Tarihî Yazıtları. "
                "Caminin minberinde üç kitabe, on ayet ve yirmi dört hadis, yani Hazreti Muhammed’in söz, davranış ve onaylarını aktaran metinler olmak üzere toplam otuz yedi Arapça metin bulunmaktadır. "
                "Bu yazılar Selçuklu sülüsü adı verilen yazı türüyle Hattat Mehmed tarafından yazılmıştır. "
                "Minberdeki kitabede minber ustasının Tiflisli Ahmed olduğu belirtilmiştir. "
                "Önemli bir doğrulama notu: Minber iç mekânda yer aldığından dış kabuk üç boyutlu modelde gösterilmemektedir. "
                "Ayrıca yüklenen belgede yazıtların özgün Arapça metni, çevriyazısı ve tam Türkçe çevirisi yer almadığı için eklenmemiştir; bu kısım yönetici incelemesi beklemektedir."
            ),
            "normPos": [-0.08, 0.36, 0.39],
            "normal": [0, 0, 1],
            "bagliParca": "Cami iç mekân minber yazıtları (dış modelde görünmez; 01'den ayrı nokta)",
            "kameraHedef": [-0.04, 0.32, 0.34],
            "kameraMesafe": 0.78,
            "kitabeDurumu": "ic_mekanda_modelde_yok",
            "ozgunYazit": None,
            "cevriyazi": None,
            "turkceKarsilik": None,
            "eksikIcerikNotu": "Özgün Arapça metin, çevriyazı ve tam Türkçe çeviri ile doğrulanmış Arapça sesli okunuş belgede bulunmamaktadır.",
            "ilgiliKaynakNolar": [6],
            "seslendirmeKontrolDurumu": "turkce_aciklama_hazir_ozgun_okunus_bekliyor",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p08-tarih",
            "monumentId": "divrigi-ulu-camii",
            "num": "08",
            "kategoriNo": 8,
            "baslik": "Tarihsel Olaylar ve Kişiler",
            "renk": "#881337",
            "simge": "⏳",
            "oncelikli": False,
            "istegeBagli": False,
            "audioFileName": "08_tarihsel_olaylar.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/08_tarihsel_olaylar.mp3",
            "akademikMetin": sec_text("08"),
            "ogrenciMetni": (
                "Yapının inşasında taş ustası Ahlatlı Nakkaş Ahmet, ahşap ustası Tiflisli İbrahim oğlu Ahmet ve yazı ustası Hattat Mehmed görev almıştır.\n\n"
                "Kanuni Sultan Süleyman döneminde sütunların ve kemerlerin Mimar Sinan’a tamir ettirildiği belirtilmiştir."
            ),
            "sesMetni": (
                "Sekizinci bölüm: Tarihsel Olaylar ve Kişiler. "
                "Yapının inşasında taş ustası Ahlatlı Nakkaş Ahmet, ahşap ustası Tiflisli İbrahim oğlu Ahmet ve yazı ustası Hattat Mehmed görev almıştır. "
                "Kanuni Sultan Süleyman döneminde sütunların ve kemerlerin Mimar Sinan’a tamir ettirildiği belirtilmiştir."
            ),
            "zamanSeridi": [
                {"yil": "13. yy ilk yarısı", "olay": "Mengücek Beyliği döneminde külliye inşa edildi (1228 / 1229 / 1228–1243 görüşleri)."},
                {"yil": "16. yy", "olay": "Kanuni Sultan Süleyman döneminde sütun ve kemerlerin Mimar Sinan'a tamir ettirildiği belirtilir."},
                {"yil": "1985", "olay": "UNESCO Dünya Miras Listesi'ne alındı (kayıt no: 358)."},
                {"yil": "10 Haziran 1989", "olay": "435 sayılı kararla tescil edildi."},
                {"yil": "6 Mayıs 2024", "olay": "Restorasyon tamamlanarak yeniden ziyarete açıldı."},
            ],
            "normPos": [0.28, 0.34, 0.38],
            "normal": [0, 0, 1],
            "bagliParca": "Cami kuzey-doğu cephe bölümü",
            "kameraHedef": [0.22, 0.30, 0.32],
            "kameraMesafe": 0.90,
            "ilgiliKaynakNolar": [5, 6, 15],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p09-kultur",
            "monumentId": "divrigi-ulu-camii",
            "num": "09",
            "kategoriNo": 9,
            "baslik": "Toplumsal ve Kültürel Önemi",
            "renk": "#DB2777",
            "simge": "✨",
            "oncelikli": False,
            "istegeBagli": False,
            "audioFileName": "09_kulturel_onem.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/09_kulturel_onem.mp3",
            "akademikMetin": sec_text("09"),
            "ogrenciMetni": (
                "Mengücek Beyliği döneminin önemli eserlerinden biri olarak kabul edilmiştir.\n\n"
                "Taş işçiliği, motifleri ve süslemeleriyle döneminin sanat anlayışını yansıtmaktadır."
            ),
            "sesMetni": (
                "Dokuzuncu bölüm: Toplumsal ve Kültürel Önemi. "
                "Divriği Ulu Cami ve Darüşşifası, Mengücek Beyliği döneminin önemli eserlerinden biri olarak kabul edilmiştir. "
                "Taş işçiliği, motifleri ve süslemeleriyle döneminin sanat anlayışını yansıtmaktadır."
            ),
            "normPos": [0.26, 0.38, -0.32],
            "normal": [0.3, 0.2, -0.9],
            "bagliParca": "Cami ve darüşşifa arası doğu/türbe bölümü",
            "kameraHedef": [0.20, 0.34, -0.22],
            "kameraMesafe": 0.95,
            "ilgiliKaynakNolar": [1, 4, 7, 9, 13],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p10-restorasyon",
            "monumentId": "divrigi-ulu-camii",
            "num": "10",
            "kategoriNo": 10,
            "baslik": "Tarihsel Değişimleri ve Restorasyonları",
            "renk": "#475569",
            "simge": "🛠️",
            "oncelikli": False,
            "istegeBagli": False,
            "audioFileName": "10_restorasyon.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/10_restorasyon.mp3",
            "akademikMetin": sec_text("10"),
            "ogrenciMetni": (
                "Araştırmalarda külliyenin bazı bölümlerinin günümüze ulaşmadığı belirtilmiştir.\n\n"
                "Restorasyon (tarihî bir yapının aslına uygun biçimde bilimsel olarak onarılması) çalışmaları tamamlanarak 6 Mayıs 2024 tarihinde yeniden ziyarete açılmıştır."
            ),
            "sesMetni": (
                "Onuncu bölüm: Tarihsel Değişimleri ve Restorasyonları. "
                "Araştırmalarda külliyenin bazı bölümlerinin günümüze ulaşmadığı belirtilmiştir. "
                "Restorasyon, yani tarihî bir yapının aslına uygun biçimde bilimsel olarak onarılması çalışmaları tamamlanarak altı Mayıs iki bin yirmi dört tarihinde yeniden ziyarete açılmıştır."
            ),
            "normPos": [-0.36, 0.24, -0.34],
            "normal": [-0.3, 0.1, -0.9],
            "bagliParca": "Güney/batı restorasyon gören kesme taş cephe",
            "kameraHedef": [-0.26, 0.24, -0.24],
            "kameraMesafe": 0.95,
            "ilgiliKaynakNolar": [2, 13, 14],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p11-koruma",
            "monumentId": "divrigi-ulu-camii",
            "num": "11",
            "kategoriNo": 11,
            "baslik": "Kültürel Miras Statüsü ve Korunması",
            "renk": "#16A34A",
            "simge": "🛡️",
            "oncelikli": True,
            "istegeBagli": False,
            "audioFileName": "11_kulturel_miras_koruma.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/11_kulturel_miras_koruma.mp3",
            "akademikMetin": sec_text("11"),
            "ogrenciMetni": (
                "1985 yılında UNESCO Dünya Miras Listesi’ne (tüm insanlık için ortak değer taşıyan doğal ve kültürel alanların uluslararası listesi) kültürel varlık olarak dahil edilmiştir. "
                "10 Haziran 1989 tarihinde 435 sayılı kararla tescil edilmiştir (resmî kurumlar tarafından koruma altına alınmıştır).\n\n"
                "UNESCO’nun değerlendirmesinde taş süslemelerin hava koşulları, nem ve tuzdan etkilenebildiği, yapının su tahliyesiyle ilgili sorunlara karşı hassas olduğu belirtilmiştir."
            ),
            "korumaMesaji": (
                "Divriği Ulu Cami ve Darüşşifası’nın ince taş süslemeleri yüzyıllar boyunca büyük emekle korunmuştur. "
                "Nem, tuz ve hava koşullarına karşı hassas olan bu eşsiz kabartmalara dokunmadan, yaslanmadan ve çevresini temiz tutarak bu ortak mirası gelecek nesillere aktarabiliriz."
            ),
            "sesMetni": (
                "On birinci bölüm: Kültürel Miras Statüsü ve Korunması. "
                "Divriği Ulu Cami ve Darüşşifası, bin dokuz yüz seksen beş yılında UNESCO Dünya Miras Listesi’ne kültürel varlık olarak dahil edilmiştir. "
                "On Haziran bin dokuz yüz seksen dokuz tarihinde dört yüz otuz beş sayılı kararla tescil edilmiştir, yani resmî olarak koruma altına alınmıştır. "
                "UNESCO’nun değerlendirmesinde taş süslemelerin hava koşulları, nem ve tuzdan etkilenebildiği, yapının su tahliyesiyle ilgili sorunlara karşı hassas olduğu belirtilmiştir. "
                "Kültürel miras koruma mesajı: Bu ince taş süslemeler yüzyıllar önce büyük emekle işlendi. "
                "Nem, tuz ve hava koşullarına karşı hassas olan kabartmalara dokunmadan, yaslanmadan ve çevresini temiz tutarak bu ortak mirası gelecek nesillere aktarabiliriz."
            ),
            "normPos": [0.02, 0.42, 0.44],
            "normal": [0, 0, 1],
            "bagliParca": "Cami Kuzey Taç Kapısı (Cennet Kapısı) taş süslemeleri",
            "kameraHedef": [0.02, 0.36, 0.38],
            "kameraMesafe": 0.66,
            "ilgiliKaynakNolar": [13, 14],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p12-ozgun",
            "monumentId": "divrigi-ulu-camii",
            "num": "12",
            "kategoriNo": 12,
            "baslik": "Eserin Özgün ve Dikkat Çekici Özellikleri",
            "renk": "#B45309",
            "simge": "⭐",
            "oncelikli": True,
            "istegeBagli": False,
            "audioFileName": "12_ozgun_ozellikler.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/12_ozgun_ozellikler.mp3",
            "akademikMetin": sec_text("12"),
            "ogrenciMetni": (
                "Yapının taş tonozlarının birbirinden farklı biçimlerde yapılması, dikkat çekici mimari özelliklerinden biridir. Araştırmalarda bu tonozların Anadolu’daki erken örnekler arasında bulunduğu belirtilmiştir.\n\n"
                "Bazı araştırmalarda yılın belirli dönemlerinde gün ışığının etkisiyle kapılarda namaz kılan insanlara benzeyen gölgelerin oluştuğu belirtilmiştir. "
                "(Not: Bu durum bir gözlem olarak aktarılmıştır; özellikle tasarlandığı kesin bilgi değildir.)"
            ),
            "sesMetni": (
                "On ikinci bölüm: Eserin Özgün ve Dikkat Çekici Özellikleri. "
                "Yapının taş tonozlarının birbirinden farklı biçimlerde yapılması, dikkat çekici mimari özelliklerinden biridir. "
                "Araştırmalarda bu tonozların Anadolu’daki erken örnekler arasında bulunduğu belirtilmiştir. "
                "Bazı araştırmalarda yılın belirli dönemlerinde gün ışığının etkisiyle kapılarda namaz kılan insanlara benzeyen gölgelerin oluştuğu belirtilmiştir. "
                "Bu bilginin bir gözlem olarak aktarıldığını, özellikle tasarlandığının kesin bir tarihsel bilgi olmadığını unutmamalıyız."
            ),
            "normPos": [0.16, 0.88, -0.06],
            "normal": [0.2, 0.9, -0.2],
            "bagliParca": "Domes_Kulak_Cones (Mihrap ve Türbe taş külahları / tonoz sistemi)",
            "kameraHedef": [0.10, 0.68, -0.05],
            "kameraMesafe": 1.02,
            "ilgiliKaynakNolar": [10, 11, 12],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
        {
            "id": "divrigi-p13-kaynakca",
            "monumentId": "divrigi-ulu-camii",
            "num": "13",
            "kategoriNo": 13,
            "baslik": "Kaynakça ve Tarihsel Kanıtlar",
            "renk": "#0F172A",
            "simge": "📚",
            "oncelikli": False,
            "istegeBagli": True,
            "audioFileName": "13_kaynakca.mp3",
            "audioPath": "audio/01_divrigi_ulu_cami/13_kaynakca.mp3",
            "akademikMetin": "\n".join(f"{s['kaynakNo']}. {s['kunye']}" for s in sources),
            "ogrenciMetni": f"Bu bölümde Divriği Ulu Cami ve Darüşşifası için kullanılan {len(sources)} akademik/resmî kaynak ve {len(doc_rec['kaynakEslestirmeleri'])} kriter-kaynak eşleştirmesi yer almaktadır. İnternet adresleri tıklanabilir olarak korunmuş, seslendirmede okunmamıştır.",
            "sesMetni": "On üçüncü bölüm: Kaynakça ve Tarihsel Kanıtlar. İnternet adresleri seslendirmede harf harf okunmamaktadır. " + " ".join(src_tts_items),
            "kaynaklar": [
                {
                    "kaynakNo": s["kaynakNo"],
                    "kunye": s["kunye"],
                    "not": s.get("not", ""),
                    "url": s.get("url", ""),
                    "pdfUrl": s.get("pdfUrl", ""),
                    "sesMetni": f"Kaynak {s['kaynakNo']}: {clean_citation_for_tts(s['kunye'])}",
                    "audioPath": f"audio/01_divrigi_ulu_cami/kaynak_{s['kaynakNo']:02d}.mp3",
                    "destekSayisi": len(s.get("destekledigiBilgiler") or []),
                }
                for s in sources
            ],
            "kontrolNotlari": [n["text"] for n in doc_rec.get("kaynakKontrolNotlari") or []],
            "normPos": [-0.46, 0.14, 0.44],
            "normal": [-0.5, 0.2, 0.8],
            "bagliParca": "Kuzeybatı teras kenarı — Kaynakça kitap noktası",
            "kameraHedef": [-0.36, 0.16, 0.34],
            "kameraMesafe": 0.96,
            "ilgiliKaynakNolar": [s["kaynakNo"] for s in sources],
            "seslendirmeKontrolDurumu": "tam_metin_hazir",
            "sesSurumu": "v1.0",
        },
    ]
    return points

async def run_all_audio(jobs: list):
    sem = asyncio.Semaphore(4)
    async def one(text, out_p):
        async with sem:
            await synthesize_long_text(text, out_p)
    await asyncio.gather(*(one(t, p) for t, p in jobs))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-audio", action="store_true")
    ap.add_argument("--force-audio", action="store_true")
    args = ap.parse_args()

    doc_db = json.loads(CONTENT_JSON.read_text(encoding="utf-8"))
    doc_rec = doc_db["divrigi-ulu-camii"]
    points = build_divrigi_points(doc_rec)

    prev = json.loads(OUT_ITEM_JSON.read_text(encoding="utf-8")) if OUT_ITEM_JSON.exists() else {}
    prev_map = {p["id"]: p for p in prev.get("noktalar", [])}

    jobs = []
    # A/B bölüm süresini tam ölçmek için 01 için küçük geçici A dosyası
    part_a_tmp = AUDIO_DIR / "_tmp_01_partA.mp3"

    for pt in points:
        out_p = PROJ_ROOT / pt["audioPath"]
        h = sha256_text(pt["sesMetni"])
        pt["sesHash"] = h
        old_h = (prev_map.get(pt["id"]) or {}).get("sesHash")
        if (not args.skip_audio) and (args.force_audio or (not out_p.exists()) or old_h != h):
            jobs.append((pt["sesMetni"], out_p))
            if pt["num"] == "01":
                jobs.append((pt["altBolumMetinleri"]["A"]["sesMetni"], part_a_tmp))
        # 13 numaralı kaynakçanın alt sesleri
        if pt["num"] == "13":
            for s in pt["kaynaklar"]:
                sp = PROJ_ROOT / s["audioPath"]
                sh = sha256_text(s["sesMetni"])
                s["sesHash"] = sh
                if (not args.skip_audio) and (args.force_audio or (not sp.exists())):
                    jobs.append((s["sesMetni"], sp))

    if jobs:
        print(f"Synthesizing {len(jobs)} full MP3 audio files for Divriği 13-point system...")
        asyncio.run(run_all_audio(jobs))

    # Süre ve cümle zaman damgalarını hesapla
    part_a_dur = get_mp3_info(part_a_tmp)["durationSec"] if part_a_tmp.exists() else None
    if part_a_tmp.exists():
        part_a_tmp.unlink()

    completeness = []
    for pt in points:
        out_p = PROJ_ROOT / pt["audioPath"]
        if out_p.exists() and out_p.stat().st_size > 1000:
            info = get_mp3_info(out_p)
            pt["sesSuresi"] = info["durationSec"]
            pt["sesTech"] = info
            pt["cumleZamanlari"] = compute_sentence_timings(split_sentences(pt["sesMetni"]), info["durationSec"])
            if pt["num"] == "01":
                a_dur = part_a_dur or round(info["durationSec"] * 0.28, 2)
                pt["altBolumler"] = [
                    {"kod": "A", "baslik": "A. Kitabe hakkında bildiklerimiz", "baslangic": 0.0, "bitis": a_dur},
                    {"kod": "B", "baslik": "B. Eseri tanıyalım", "baslangic": a_dur, "bitis": info["durationSec"]},
                ]
        else:
            pt["sesSuresi"] = None
            pt["cumleZamanlari"] = []

        if pt["num"] == "13":
            for s in pt["kaynaklar"]:
                sp = PROJ_ROOT / s["audioPath"]
                if sp.exists() and sp.stat().st_size > 500:
                    s["sesSuresi"] = get_mp3_info(sp)["durationSec"]

        # Eksiksizlik kontrolü (DOCX kaynak paragrafları vs seslendirilen metin)
        sec_num = pt["num"]
        src_p_count = len(doc_rec["akademikIcerik"]["bolumler"][sec_num]["paragraphs"]) if sec_num in doc_rec["akademikIcerik"]["bolumler"] else 0
        key_tokens = []
        if sec_num == "01":
            key_tokens = ["Divriği", "Mengücek", "1228", "1229", "1243", "Ahmed Şah", "Turan Melek", "Fatma Hatun", "Hürrem Şah"]
        elif sec_num == "03":
            key_tokens = ["hastane", "değerli eşya", "aşhane", "konuk evi", "mahkeme", "namazgâh", "kuyu", "sebil"]
        elif sec_num == "04":
            key_tokens = ["dikdörtgen", "iki katlı", "25", "dört sütun", "üç eyvan", "dört", "tonoz"]
        elif sec_num == "06":
            key_tokens = ["çift başlı kartal", "şahin", "devlet", "adalet", "minber"]
        elif sec_num == "07":
            key_tokens = ["üç kitabe", "on ayet", "yirmi dört", "37", "Selçuklu sülüsü", "Hattat Mehmed", "Tiflisli Ahmed"]
        elif sec_num == "08":
            key_tokens = ["Nakkaş Ahmet", "İbrahim oğlu Ahmet", "Hattat Mehmed", "Kanuni", "Mimar Sinan"]
        elif sec_num == "10":
            key_tokens = ["günümüze ulaşmadığı", "6 Mayıs 2024"]
        elif sec_num == "11":
            key_tokens = ["1985", "UNESCO", "10 Haziran 1989", "435", "nem", "tuz", "su tahliyesi"]
        elif sec_num == "12":
            key_tokens = ["tonoz", "gün ışığı", "gölge"]

        combined_display = (pt["ogrenciMetni"] + " " + pt["sesMetni"]).lower()
        missing = [t for t in key_tokens if t.lower() not in combined_display]
        completeness.append({
            "num": sec_num,
            "baslik": pt["baslik"],
            "kaynakParagraf": src_p_count,
            "sesDosyasi": pt["audioPath"],
            "sesSuresiSn": pt.get("sesSuresi"),
            "kelimeSayisi": len(pt["sesMetni"].split()),
            "eksikAnahtarIfade": missing,
            "durum": pt["seslendirmeKontrolDurumu"],
        })

    payload = {
        "monumentId": "divrigi-ulu-camii",
        "eserNo": "01",
        "eserAdi": "Divriği Ulu Camii ve Darüşşifası",
        "referansYili": REF_YEAR,
        "updatedAt": datetime.datetime.now().isoformat(timespec="seconds"),
        "sesMotoru": {"engine": "edge-tts", "voice": TTS_VOICE, "rate": TTS_RATE, "pitch": TTS_PITCH},
        "toplamNokta": len(points),
        "zorunluNoktaSayisi": sum(1 for p in points if not p.get("istegeBagli")),
        "noktalar": points,
    }

    OUT_ITEM_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_ITEM_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Tüm 38 eser için genişletilebilir JS kaydı
    registry = {"divrigi-ulu-camii": payload}
    js_text = (
        "// Otomatik üretildi: scripts/build_kesif_noktalari_01.py\n"
        "// 3B tarihî eserler üzerinde 13 bağımsız sesli keşif noktası kaydı\n\n"
        f"window.KESIF_NOKTALARI = {json.dumps(registry, ensure_ascii=False, indent=2)};\n"
    )
    OUT_JS.write_text(js_text, encoding="utf-8")

    report = {
        "monumentId": "divrigi-ulu-camii",
        "updatedAt": payload["updatedAt"],
        "checks": completeness,
        "uygulanamayanVeyaEksik": [
            "01: Modelde okunabilir yapım kitabesi yok; belgede ana kitabe çevirisi yok — Dijital Kimlik Kartı kullanıldı.",
            "02: Belgede açık adres/mahalle yok — yalnızca Sivas / Divriği aktarıldı.",
            "07: Minber iç mekânda olduğundan dış modelde yok; özgün Arapça metin, çevriyazı, tam çeviri ve Arapça okunuş belgede bulunmadığından 07 'inceleme bekliyor' olarak ayrıldı.",
        ],
    }
    OUT_REPORT_JSON.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    # Çift-ayna kopyalama (Web Sitem/projeler/projem-1/)
    for src in (OUT_ITEM_JSON, OUT_JS, OUT_REPORT_JSON):
        dst = MIRROR_ROOT / src.relative_to(PROJ_ROOT)
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
    if AUDIO_DIR.exists():
        for mp3_p in AUDIO_DIR.glob("*.mp3"):
            dst = MIRROR_ROOT / mp3_p.relative_to(PROJ_ROOT)
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(mp3_p, dst)

    print(json.dumps({
        "monumentId": payload["monumentId"],
        "points": len(points),
        "generatedJobs": len(jobs),
        "durations": {c["num"]: c["sesSuresiSn"] for c in completeness},
        "missingTokens": {c["num"]: c["eksikAnahtarIfade"] for c in completeness if c["eksikAnahtarIfade"]},
    }, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
