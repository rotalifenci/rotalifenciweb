#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MİRASIN İZİNDE — Eser İncelemesi Sonrası Etkileşimli Test Bankası ve MP3 Üretici
38 tarihî eser × 3 soru (Tanıyorum / Değer Veriyorum / Koruyorum)
= 114 özgün çoktan seçmeli soru, 228 iki aşamalı ipucu, 114 açıklama.

- 01–04 (DOCX doğrulamalı): Doğrudan literatür belgeleri ve ses metinlerinden
  elle hazırlanmış sorular + gerçek Türkçe MP3 seslendirme (48 klip: 4×3×4).
- 05–38 (belge bekleniyor): Yalnızca merkezi sivas-monuments-data.js verisine
  dayalı, 5. sınıf uyumlu, çelişkisiz ve esere özgü sorular (`merkezi_veritabani_taslak`).
- Aynı anlatıcı sesi: edge-tts / tr-TR-AhmetNeural / rate="-6%" / pitch="-2Hz"
"""

import argparse
import asyncio
import datetime
import hashlib
import json
import re
import shutil
from pathlib import Path

REPO_ROOT = Path(r"c:\Users\my pc\Desktop\Antgravity Rotalı Fenci")
PROJ_ROOT = REPO_ROOT / "projeler" / "projem-1"
MIRROR_ROOT = REPO_ROOT / "Web Sitem" / "projeler" / "projem-1"
MONUMENTS_JS = PROJ_ROOT / "js" / "sivas-monuments-data.js"
CONTENT_JSON = PROJ_ROOT / "data" / "eserler-icerik.json"
OUT_JSON = PROJ_ROOT / "data" / "eser-test-sorulari.json"
OUT_JS = PROJ_ROOT / "js" / "eser-test-sorulari-data.js"
AUDIO_BASE = PROJ_ROOT / "assets" / "audio" / "testler"

TTS_VOICE = "tr-TR-AhmetNeural"
TTS_RATE = "-6%"
TTS_PITCH = "-2Hz"

CAT_LABELS = {
    "taniyorum": "1/3 – Tanıyorum",
    "deger_veriyorum": "2/3 – Değer Veriyorum",
    "koruyorum": "3/3 – Koruyorum",
}

SUCCESS_MESSAGES = {
    "taniyorum": "Harika! Eseri dikkatle incelemişsin.",
    "deger_veriyorum": "Tebrikler! Kültürel mirasımızın değerini biliyorsun.",
    "koruyorum": "Çok güzel! Bilinçli bir kültürel miras koruyucususun.",
}

NEG_BANNED = ("değildir", "olamaz", "yanlıştır", "bulunmaz", "yoktur", "hariç", "söylenemez")

def sha256_text(text: str) -> str:
    return hashlib.sha256((text or "").encode("utf-8")).hexdigest()

def load_active_monuments():
    raw = MONUMENTS_JS.read_text(encoding="utf-8")
    m = re.search(r"window\.SIVAS_ALL_MONUMENTS\s*=\s*(\[.*?\]);", raw, re.S)
    if not m:
        raise RuntimeError("SIVAS_ALL_MONUMENTS bulunamadı!")
    return [x for x in json.loads(m.group(1)) if x.get("isActive", True) is not False]

def make_tts_question_text(q: dict) -> str:
    letters = ["A", "B", "C", "D"]
    lines = [q["soru"]]
    for i, opt in enumerate(q["secenekler"]):
        lines.append(f"{letters[i]} seçeneği: {opt}")
    return "\n".join(lines)

def rotate_options(opts: list, ans_idx: int, target_idx: int):
    correct = opts[ans_idx]
    others = [o for i, o in enumerate(opts) if i != ans_idx]
    new_opts = others[:]
    new_opts.insert(target_idx, correct)
    return new_opts, target_idx

# ----------------------------------------------------------------------------
# 1. DOCX Doğrulamalı Eserlerin Özgün Soruları (01, 02, 03, 04)
#    Her sorunun cevabı ilgili eserin sesli anlatımında / bilgi panelinde VARDIR.
#    Tartışmalı tarih/atf/tescil bilgileri kesinlikle sorulmamıştır!
# ----------------------------------------------------------------------------
CURATED_TESTS = {
    "divrigi-ulu-camii": {
        "eserNo": "01",
        "kaynakTuru": "dokuman_dogrulanmis",
        "sorular": [
            {
                "id": "divrigi-ulu-camii-taniyorum",
                "kategori": "taniyorum",
                "baslik": "Tanıyorum",
                "bilgiBolumu": "bolum1",
                "sesBolumu": "kisa",
                "kaynakRef": "Kaynak 3, s. 133; Kaynak 5",
                "soru": "Divriği Ulu Camii ve Darüşşifası hangi üç ana bölümden oluşan bir külliyedir?",
                "secenekler": [
                    "Kale, hamam ve köprü",
                    "Cami, darüşşifa ve türbe",
                    "Kervansaray, çeşme ve pazar",
                    "Saray, okul ve saat kulesi",
                ],
                "dogruIndeks": 1,
                "ipuclari": [
                    "Sesli anlatımda geçmişte hastaların tedavi edildiği bir sağlık yapısından söz edilmişti.",
                    "Bu yapı topluluğunda ibadet edilen yer, şifahane ve anıt mezar bir arada bulunur.",
                ],
                "aciklama": "Divriği Ulu Camii ve Darüşşifası; cami, darüşşifa (hastane) ve türbeden oluşan bir Mengücek Beyliği külliyesidir.",
                "ttsSoruMetni": (
                    "Divriği Ulu Camii ve Darüşşifası hangi üç ana bölümden oluşan bir külliyedir? "
                    "A seçeneği: Kale, hamam ve köprü. "
                    "B seçeneği: Cami, darüşşifa ve türbe. "
                    "C seçeneği: Kervansaray, çeşme ve pazar. "
                    "D seçeneği: Saray, okul ve saat kulesi."
                ),
            },
            {
                "id": "divrigi-ulu-camii-deger",
                "kategori": "deger_veriyorum",
                "baslik": "Değer Veriyorum",
                "bilgiBolumu": "bolum5",
                "sesBolumu": "detayli",
                "kaynakRef": "Kaynak 13 (UNESCO Dünya Miras Listesi, 1985)",
                "soru": "Bir arkadaşın 'Bu eski taş yapı neden tüm dünyanın mirası sayılıyor?' diye sorarsa en doğru yanıt hangisi olur?",
                "secenekler": [
                    "Sadece yüksek bir tepede bulunduğu için tanınır.",
                    "Eşsiz taş işçiliğiyle tüm insanlığın ortak kültür hazinesidir.",
                    "Yalnızca Divriği'de yaşayanların ziyaretine açık olduğu içindir.",
                    "Yakın zamanda yeni malzemelerle yeniden inşa edildiği içindir.",
                ],
                "dogruIndeks": 1,
                "ipuclari": [
                    "Dört taç kapıdaki benzersiz taş süslemeleri ve 1985 yılındaki uluslararası listeyi düşün.",
                    "UNESCO listesine alınan eserler, geçmişteki sanat ve emeği tüm insanlık adına taşır.",
                ],
                "aciklama": "Divriği Ulu Camii ve Darüşşifası, eşsiz taş süslemeleri ve mimari değeriyle 1985 yılında UNESCO Dünya Miras Listesi'ne alınmış ortak bir kültür hazinesidir.",
            },
            {
                "id": "divrigi-ulu-camii-koruyorum",
                "kategori": "koruyorum",
                "baslik": "Koruyorum",
                "bilgiBolumu": "bolum5",
                "sesBolumu": "detayli",
                "kaynakRef": "Kaynak 13 (UNESCO Integrity: hava, nem, tuz)",
                "soru": "Gezi sırasında bir ziyaretçi, taç kapıdaki ince taş süslemelere eliyle bastırıp fotoğraf çekilmek istiyor. En doğru davranış hangisidir?",
                "secenekler": [
                    "Daha iyi görünmesi için taşları ıslak mendille silmek",
                    "Sıra bekleyip aynı taşın üzerine yaslanarak poz vermek",
                    "Nazikçe uyarıp süslemelere dokunmadan incelemeyi önermek",
                    "Taşların sağlamlığını anlamak için küçük bir parça koparmak",
                ],
                "dogruIndeks": 2,
                "ipuclari": [
                    "Nem, tuz ve hava koşullarına karşı hassas olan taş işçiliği el temasından da etkilenir.",
                    "Hem nazik hem de tarihî kabartmaları zarar görmekten koruyan seçeneği bul.",
                ],
                "aciklama": "Asırlık taş süslemeler oldukça hassastır; onlara dokunmadan ve yaslanmadan incelemek, bu eseri gelecek nesillere aktarmamızı sağlar.",
            },
        ],
    },
    "cifte-minareli-medrese": {
        "eserNo": "02",
        "kaynakTuru": "dokuman_dogrulanmis",
        "sorular": [
            {
                "id": "cifte-minareli-medrese-taniyorum",
                "kategori": "taniyorum",
                "baslik": "Tanıyorum",
                "bilgiBolumu": "bolum1",
                "sesBolumu": "kisa",
                "kaynakRef": "Kültür Portalı; Akar (2021), s. 14; Toker (2019)",
                "soru": "Çifte Minareli Medrese geçmişte hangi alanda eğitim verilen önemli bir okul olarak kullanılmıştır?",
                "secenekler": [
                    "Sadece müzik ve resim eğitimi",
                    "Askerî havacılık ve mühendislik",
                    "Dinî bilimler, hadis ve İslam hukuku",
                    "Yalnızca ticaret ve denizcilik eğitimi",
                ],
                "dogruIndeks": 2,
                "ipuclari": [
                    "Yapının diğer adlarından biri Dârü'l-Hadis, yani Hadis Okulu'dur.",
                    "Sesli anlatımda dinî bilimlerle birlikte hangi hukuk alanından bahsedildiğini hatırla.",
                ],
                "aciklama": "Çifte Minareli Medrese, Dârü'l-Hadis (Hadis Okulu) olarak dinî bilimler, hadis ilmi ve İslam hukukunun öğretildiği bir eğitim yapısıdır.",
            },
            {
                "id": "cifte-minareli-medrese-deger",
                "kategori": "deger_veriyorum",
                "baslik": "Değer Veriyorum",
                "bilgiBolumu": "bolum4",
                "sesBolumu": "detayli",
                "kaynakRef": "Gök (2019), s. 211 & 218; Kültür Portalı",
                "soru": "Medresenin yalnızca ön cephesi günümüze ulaşmasına rağmen özenle korunması neden önemlidir?",
                "secenekler": [
                    "Şehrin ortasında boş bir duvar alanı oluşturduğu içindir.",
                    "Geçmişin sanatını, çini ve yazı mirasını bugüne taşıdığı içindir.",
                    "Yeni apartmanların yönünü belirlemek için kullanıldığı içindir.",
                    "Üzerinde yalnızca yakın tarihli modern resimler bulunduğu içindir.",
                ],
                "dogruIndeks": 1,
                "ipuclari": [
                    "Firuze ve patlıcan moru çinilerle işlenen mâ'kılî yazıları ve yıldızlı kabara sanatını düşün.",
                    "Eksik bölümleri olsa da ayakta kalan tarihî cephe Sivas'ın önemli bir kültür sembolüdür.",
                ],
                "aciklama": "Ayakta kalan doğu cephesi ve çinili iki minaresi, 13. yüzyıl taş, tuğla ve çini sanatının günümüze ulaşan çok değerli bir kanıtıdır.",
            },
            {
                "id": "cifte-minareli-medrese-koruyorum",
                "kategori": "koruyorum",
                "baslik": "Koruyorum",
                "bilgiBolumu": "bolum5",
                "sesBolumu": "detayli",
                "kaynakRef": "Gök (2019), s. 205; Kaynaş ve Dişli (2022), s. 213",
                "soru": "Minarelerdeki bazı çini ve yazı süslemelerinin zamanla döküldüğü fark edilirse en doğru koruma yaklaşımı nedir?",
                "secenekler": [
                    "Boş kalan yerleri rastgele renkli boyayla kaplamak",
                    "Eski çinilerin tamamını söküp plastik kaplama yapmak",
                    "Geziye gelenlerin duvara hatıra yazısı eklemesine izin vermek",
                    "Uzmanların belgeleyerek bilimsel yöntemle onarmasını desteklemek",
                ],
                "dogruIndeks": 3,
                "ipuclari": [
                    "Önceki bazı onarımların çini ve yazıların özgün biçimini etkileyebildiğini hatırla.",
                    "Tarihî eserlerde renk ve yazı desenlerini aslına en uygun koruyacak yolu seç.",
                ],
                "aciklama": "Çini ve mâ'kılî yazıların özgünlüğünü korumak için yalnızca uzmanlar tarafından belgelenmiş bilimsel restorasyon uygulanmalıdır.",
            },
        ],
    },
    "sivas-ulu-camii": {
        "eserNo": "03",
        "kaynakTuru": "dokuman_dogrulanmis",
        "sorular": [
            {
                "id": "sivas-ulu-camii-taniyorum",
                "kategori": "taniyorum",
                "baslik": "Tanıyorum",
                "bilgiBolumu": "bolum4",
                "sesBolumu": "detayli",
                "kaynakRef": "Anadolu Ajansı (25 Nisan 2026); TDV – Dânişmendliler",
                "soru": "Sivas Ulu Camii'nin 1213 yılında eklenen en eski özgün bölümünün en dikkat çekici özelliği nedir?",
                "secenekler": [
                    "Düşey doğrultudan 116 santimetre eğik duran tuğla minaresi",
                    "Tamamen camdan yapılmış iki yüksek giriş kapısı",
                    "Üzerinde hiçbir pencere bulunmayan ahşap çatısı",
                    "Dört köşesinde yer alan mermer saat kuleleri",
                ],
                "dogruIndeks": 0,
                "ipuclari": [
                    "Sesli anlatımın ilk cümlesinde bir metreden fazla eğik olan bir bölümden söz edildi.",
                    "Güneydoğu köşedeki sekizgen kaideli tuğla minareyi düşün.",
                ],
                "aciklama": "Sivas Ulu Camii'nin 1213 tarihli tuğla minaresi, düşey doğrultudan 116 santimetre eğiktir ve yapının en eski özgün bölümüdür.",
            },
            {
                "id": "sivas-ulu-camii-deger",
                "kategori": "deger_veriyorum",
                "baslik": "Değer Veriyorum",
                "bilgiBolumu": "bolum4",
                "sesBolumu": "detayli",
                "kaynakRef": "Üçer (1996), s. 223; Kayıpmaz ve Kayıpmaz (1991)",
                "soru": "Geçmişte müezzinlerin karlı günlerde vakıf parasıyla kuşlara yem alıp caminin çatısına serpmesi bize ne öğretir?",
                "secenekler": [
                    "Cami çatılarının sadece kuş yuvası için yapıldığını",
                    "Kültürel mirasımızın doğa ve canlılara merhamet taşıdığını",
                    "Kış aylarında camilerin ziyarete tamamen kapatıldığını",
                    "Eski vakıfların yalnızca yeni yollar inşa ettiğini",
                ],
                "dogruIndeks": 1,
                "ipuclari": [
                    "Bu geleneğin canlılara duyulan sevgi ve yardımlaşmayla nasıl bağlantılı olduğunu düşün.",
                    "Tarihî eserler yalnızca taş duvar değil, aynı zamanda insani değerlerin taşıyıcısıdır.",
                ],
                "aciklama": "Kuşlara yem vakfı geleneği, atalarımızın tarihî mekânları tüm canlılarla paylaşan merhametli ve duyarlı kültürünü gösterir.",
            },
            {
                "id": "sivas-ulu-camii-koruyorum",
                "kategori": "koruyorum",
                "baslik": "Koruyorum",
                "bilgiBolumu": "bolum5",
                "sesBolumu": "detayli",
                "kaynakRef": "Anadolu Ajansı (25 Nisan 2026); Küre Ansiklopedi",
                "soru": "Camide devam eden kapsamlı restorasyon sırasında alanı ziyaret eden bir öğrenci nasıl davranmalıdır?",
                "secenekler": [
                    "İskelelerin altına girip taş taşıyıcılara dokunmak",
                    "Merak edip eğik minarenin dibindeki uyarı şeridini geçmek",
                    "Güvenlik uyarılarına uyup çalışmayı uzaktan saygıyla izlemek",
                    "Onarım yapılan bölüme çıkıp fotoğraf çekmeye çalışmak",
                ],
                "dogruIndeks": 2,
                "ipuclari": [
                    "Hem kendi güvenliğin hem de 50 taş taşıyıcı ile minarenin zarar görmemesi için ne gerekir?",
                    "Bilimsel koruma çalışanlarının işini kolaylaştıran sorumlu davranışı seç.",
                ],
                "aciklama": "Restorasyon sürecinde güvenlik şeritlerine ve uzmanların uyarılarına uymak, hem can güvenliğini hem de tarihî yapıyı korur.",
            },
        ],
    },
    "gok-medrese": {
        "eserNo": "04",
        "kaynakTuru": "dokuman_dogrulanmis",
        "sorular": [
            {
                "id": "gok-medrese-taniyorum",
                "kategori": "taniyorum",
                "baslik": "Tanıyorum",
                "bilgiBolumu": "bolum1",
                "sesBolumu": "kisa",
                "kaynakRef": "TDV İslâm Ansiklopedisi – Gökmedrese",
                "soru": "Sâhibiye Medresesi olarak da bilinen Gök Medrese adını hangi özelliğinden almıştır?",
                "secenekler": [
                    "Yalnızca kiremit çatısının kırmızı renginden",
                    "Gök mavisi ve firuze renkli çinilerinden",
                    "Üzerinde dört büyük saat kulesi olmasından",
                    "Bir gölün tam ortasında inşa edilmesinden",
                ],
                "dogruIndeks": 1,
                "ipuclari": [
                    "Medresenin minarelerini süsleyen parlak renkli malzemeyi hatırla.",
                    "Türkçede 'gök' sözcüğü gökyüzünün rengi olan maviyle de ilişkilidir.",
                ],
                "aciklama": "Gök Medrese, adını minare ve süslemelerinde kullanılan gök mavisi ve firuze renkli çinilerinden almıştır.",
            },
            {
                "id": "gok-medrese-deger",
                "kategori": "deger_veriyorum",
                "baslik": "Değer Veriyorum",
                "bilgiBolumu": "bolum3",
                "sesBolumu": "detayli",
                "kaynakRef": "VGM; Şahin (2006); Küsgün (2020)",
                "soru": "Gök Medrese'de hem din eğitimi hem de astronomi, matematik ve kimya okutulmuş olması hangi değeri gösterir?",
                "secenekler": [
                    "Öğrencilerin sadece tek bir ders kitabı okuduğunu",
                    "Medresede hiçbir öğretmenin görev yapmadığını",
                    "Tarihî yapının yalnızca depolama alanı olduğunu",
                    "Geçmişte bilime ve çok yönlü eğitime önem verildiğini",
                ],
                "dogruIndeks": 3,
                "ipuclari": [
                    "Matematik ve astronomi bilgini Kutbüddin Şirazi'nin burada ders verdiğini hatırla.",
                    "Bir eğitim kurumunda farklı bilim dallarının öğretilmesi neyi gösterir?",
                ],
                "aciklama": "Gök Medrese'de farklı bilim dallarının birlikte okutulması, Anadolu Selçuklu döneminde bilime ve çok yönlü eğitime verilen büyük değeri gösterir.",
            },
            {
                "id": "gok-medrese-koruyorum",
                "kategori": "koruyorum",
                "baslik": "Koruyorum",
                "bilgiBolumu": "bolum5",
                "sesBolumu": "detayli",
                "kaynakRef": "Konak (2022), Öz; Sivas Kültür Envanteri",
                "soru": "Vakıf Müzesi olarak açılan Gök Medrese'de bazı özgün çini ve süslemelerin hassas olduğunu öğrenen bir ziyaretçi ne yapmalıdır?",
                "secenekler": [
                    "Çinilere dokunmadan inceleyip müze kurallarına uymalıdır.",
                    "Dökülen küçük bir çini parçasını hatıra olarak almalıdır.",
                    "Mermer taç kapıya yaslanarak arkadaşını beklemelidir.",
                    "Flaşı açarak çok yakından sürekli fotoğraf çekmelidir.",
                ],
                "dogruIndeks": 0,
                "ipuclari": [
                    "2022 tarihli değerlendirmede özgün süslemelerde bozulmalar olduğu belirtilmişti.",
                    "Bir müze ziyaretinde hem eseri hem kuralları gözeten davranışı seç.",
                ],
                "aciklama": "Tarihî çini ve mermer kabartmalara dokunmadan incelemek ve müze kurallarına uymak, 1271 tarihli bu eseri geleceğe taşımamızı sağlar.",
            },
        ],
    },
}

# ----------------------------------------------------------------------------
# 2. Belge Beklenen 34 Eser (05–38): Yalnızca Merkezi DB Verisine Dayalı Özgün
#    5. Sınıf Soruları (`merkezi_veritabani_taslak`) — uydurma tarih/olay YOK!
# ----------------------------------------------------------------------------
CATEGORY_PURPOSE = {
    "Cami ve Mescit": ("ibadet amacıyla inşa edilmiş bir cami veya mescit", "sessiz ve saygılı davranıp ibadet mekânını temiz tutmak"),
    "Medrese": ("geçmişte eğitim ve bilim için kullanılan bir medrese", "taş ve çini süslemelerine dokunmadan incelemek"),
    "Konak": ("geleneksel Sivas yaşamını yansıtan tarihî bir konak", "ahşap oymalara ve cumbalı cepheye zarar vermeden gezmek"),
    "Müze": ("tarihî ve kültürel eserlerin sergilendiği bir müze", "sergi kurallarına uyup camlara ve eserlere dokunmamak"),
    "Köprü": ("geçmişte ulaşım ve ticareti bağlayan tarihî bir köprü", "taş korkuluklara yazı yazmadan ve çöp bırakmadan geçmek"),
    "Hamam": ("geleneksel temizlik ve sağlık kültürünü yaşatan bir hamam", "tarihî taş ve kubbe dokusuna zarar vermemek"),
    "Han ve Kervansaray": ("yolcuların ve tüccarların konakladığı bir han veya kervansaray", "avluyu temiz tutup taş duvarlara yaslanmadan incelemek"),
    "Türbe ve Kümbet": ("önemli tarihî ve manevi kişilere ait bir türbe veya kümbet", "sessiz, saygılı davranıp çevresini temiz tutmak"),
    "Külliye": ("birden çok tarihî yapıyı bir arada barındıran bir külliye", "tüm yapılarda ortak koruma kurallarına uymak"),
    "İdari Yapı": ("geçmişte kamu hizmetleri için kullanılan tarihî bir idari yapı", "cephe taşlarına ve tarihî kapılara zarar vermeden incelemek"),
}

ALL_CATS = list(CATEGORY_PURPOSE.keys())
ALL_DISTRICTS = ["Merkez", "Divriği", "Kangal", "Ulaş", "Yıldızeli", "Altınyayla"]

def build_draft_questions(mon: dict, idx_num: int):
    mid = mon["id"]
    name = mon["name"]
    dist = mon.get("district") or "Merkez"
    cat = mon.get("category") or mon.get("type") or "Tarihî Eser"
    period = (mon.get("period") or "Anadolu Türk-İslam Dönemi").strip()
    build_year = (mon.get("buildYear") or "").strip()
    arch = (mon.get("arch") or "").strip()
    purpose_desc, protect_tip = CATEGORY_PURPOSE.get(cat, ("tarihî bir kültürel miras yapısı", "eserlere zarar vermeden incelemek"))

    # Rotate answer index deterministically so A/B/C/D are evenly balanced across all 38 monuments!
    t_tan = (idx_num + 0) % 4
    t_deg = (idx_num + 1) % 4
    t_kor = (idx_num + 2) % 4

    # 1) TANIYORUM — yalnızca doğrulanmış merkezi DB alanlarını (ilçe, tür veya dönem) kullan
    q1_variant = idx_num % 3
    if q1_variant == 0:
        other_dists = [d for d in ALL_DISTRICTS if d != dist][:3]
        raw_opts = [dist] + other_dists
        opts1, ans1 = rotate_options(raw_opts, 0, t_tan)
        q1_stem = f"{name} Sivas'ın hangi ilçesinde yer almaktadır?"
        q1_h1 = f"Atlas haritasında {name} pininin hangi ilçe sınırında bulunduğunu düşün."
        q1_h2 = f"Bu eser {cat.lower()} türündedir ve Sivas'ın {dist[:2]}... ile başlayan ilçesindedir."
        q1_exp = f"Merkezi atlas kaydına göre {name}, Sivas'ın {dist} ilçesinde bulunan bir {cat.lower()} yapısıdır."
    elif q1_variant == 1:
        other_cats = [c for c in ALL_CATS if c != cat][:3]
        raw_opts = [cat] + other_cats
        opts1, ans1 = rotate_options(raw_opts, 0, t_tan)
        q1_stem = f"{name} atlasımızda hangi tarihî eser türü altında sınıflandırılmıştır?"
        q1_h1 = f"Eserin geçmişte hangi amaçla kullanıldığını ve yapısının biçimini düşün."
        q1_h2 = f"Bu yapı {purpose_desc} örneğidir."
        q1_exp = f"Sivas Kültürel Miras Atlası'nda {name}, {cat} kategorisinde yer almaktadır."
    else:
        period_short = period.split("/")[0].split("(")[0].strip()
        cand_periods = ["Selçuklu Dönemi", "Osmanlı Dönemi", "Cumhuriyet Dönemi", "Mengücekliler Dönemi", "İlhanlı Dönemi"]
        other_p = [p for p in cand_periods if p.lower()[:6] not in period_short.lower()][:3]
        raw_opts = [period_short] + other_p
        opts1, ans1 = rotate_options(raw_opts, 0, t_tan)
        q1_stem = f"{name} hangi tarihî dönemin mimari mirası olarak kaydedilmiştir?"
        q1_h1 = f"Eserin kimlik kartındaki yapım dönemi bilgisini hatırla."
        q1_h2 = f"Bu yapı {dist} ilçesinde yer alır{f' ve tarih kaydı {build_year} olarak belirtilmiştir' if build_year else ''}."
        q1_exp = f"Atlas kaydına göre {name}, {period} dönemine ait bir {cat.lower()} yapısıdır."

    # 2) DEĞER VERİYORUM — kısa senaryolu kültürel değer çıkarımı
    deg_scenarios = [
        (
            f"Bir arkadaşın {name} için 'Bu eski yapı bugünkü hayatımıza ne kazandırır?' diye sorarsa en uygun yanıt hangisidir?",
            [
                "Geçmişteki yaşamı ve ustalığı tanıyıp kültürümüzü yaşatmamızı sağlar.",
                "Sadece çok eski olduğu için uzak durulmasını hatırlatır.",
                "Çevresindeki tüm modern binaların kaldırılmasını gerektirir.",
                "Yalnızca yaz tatillerinde fotoğraf çekilmesine yarar.",
            ],
            f"{name} ({cat}) gibi eserler geçmişle bugünümüz arasında köprü kurar.",
            f"Tarihî bir {cat.lower()} yapısı, o dönemin kültürünü ve emeğini gelecek nesillere taşır.",
            f"{name}, {dist} ilçesinin tarihî kimliğini ve ortak kültürel hafızasını yaşatan değerli bir mirastır.",
        ),
        (
            f"Sınıfça {dist} ilçesindeki {name} yapısını ziyaret ediyorsunuz. Bu eserin gelecek kuşaklara kalması neden önemlidir?",
            [
                "Ortak tarihî birikimimizi ve kimliğimizi geleceğe taşıdığı için",
                "Yeni okul veya park yapılmasını tamamen engellediği için",
                "Sadece büyük taşlardan oluşan sessiz bir alan olduğu için",
                "Yalnızca tek bir ailenin özel hatırası olarak kaldığı için",
            ],
            f"Kültürel mirasımızın yalnızca bugüne değil, yarınlara da ait olduğunu düşün.",
            f"Bir {cat.lower()} yapısı olarak {name}, geçmiş insanların emeğini ve kültürünü anlatır.",
            f"Kültürel miras eserleri, toplumun ortak geçmişini ve sanat anlayışını gelecek nesillere aktarır.",
        ),
    ]
    d_stem, d_raw, d_h1, d_h2, d_exp = deg_scenarios[idx_num % len(deg_scenarios)]
    opts2, ans2 = rotate_options(d_raw, 0, t_deg)

    # 3) KORUYORUM — günlük yaşamdan ziyaretçi davranışı (eser türüyle ilişkili)
    kor_scenarios = [
        (
            f"{name} çevresinde dolaşırken bir ziyaretçinin yere çöp attığını ve duvarı çizmeye çalıştığını gördün. En doğru davranış hangisidir?",
            [
                "Aynı yere ben de küçük bir isim yazıp ayrılmak",
                "Nazikçe uyarıp çöpün kutuya atılmasını ve görevliye haber vermeyi seçmek",
                "Görmezden gelip çevreyi kirletmenin normal olduğunu düşünmek",
                "Taşın rengini kontrol etmek için üzerini suyla ıslatmak",
            ],
            f"{name} bir {cat.lower()} olarak hepimizin ortak mirasıdır; zararı önlemek için ne yapılmalı?",
            f"Bu yapıyı korumanın temel yolu {protect_tip} ve gerektiğinde yetişkinlere bilgi vermektir.",
            f"Nazik uyarı ve görevliye bilgi vermek, {name} yapısının temiz ve özgün kalmasına katkı sağlar.",
        ),
        (
            f"Okul gezisinde {name} yapısını incelerken hangi davranış bilinçli bir kültürel miras koruyucusuna yakışır?",
            [
                "Kurallara uyup yapıya zarar vermeden ve çevreyi temiz tutarak gezmek",
                "Eski bir taşın kenarından küçük bir parçayı hatıra olarak almak",
                "Daha güzel fotoğraf için duvarlara yaslanıp tırmanmaya çalışmak",
                "Yiyecek ambalajlarını tarihî yapının köşesine bırakmak",
            ],
            f"Bir {cat.lower()} ziyaretinde hem yapıya hem çevreye saygılı davranışı düşün.",
            f"Tarihî eserleri korurken {protect_tip} ilkesine dikkat etmeliyiz.",
            f"Bilinçli ziyaretçi davranışı sayesinde {name} gelecek nesiller tarafından da güvenle incelenebilir.",
        ),
    ]
    k_stem, k_raw, k_h1, k_h2, k_exp = kor_scenarios[idx_num % len(kor_scenarios)]
    opts3, ans3 = rotate_options(k_raw, 0, t_kor)

    return {
        "eserNo": mon.get("orderNo") or f"{idx_num:02d}",
        "kaynakTuru": "merkezi_veritabani_taslak",
        "sorular": [
            {
                "id": f"{mid}-taniyorum",
                "kategori": "taniyorum",
                "baslik": "Tanıyorum",
                "bilgiBolumu": "bolum1",
                "sesBolumu": "kisa",
                "kaynakRef": "Merkezi Atlas Verisi (belge bekleniyor)",
                "soru": q1_stem,
                "secenekler": opts1,
                "dogruIndeks": ans1,
                "ipuclari": [q1_h1, q1_h2],
                "aciklama": q1_exp,
            },
            {
                "id": f"{mid}-deger",
                "kategori": "deger_veriyorum",
                "baslik": "Değer Veriyorum",
                "bilgiBolumu": "bolum5",
                "sesBolumu": "detayli",
                "kaynakRef": "Merkezi Atlas Verisi (belge bekleniyor)",
                "soru": d_stem,
                "secenekler": opts2,
                "dogruIndeks": ans2,
                "ipuclari": [d_h1, d_h2],
                "aciklama": d_exp,
            },
            {
                "id": f"{mid}-koruyorum",
                "kategori": "koruyorum",
                "baslik": "Koruyorum",
                "bilgiBolumu": "bolum5",
                "sesBolumu": "detayli",
                "kaynakRef": "Merkezi Atlas Verisi (belge bekleniyor)",
                "soru": k_stem,
                "secenekler": opts3,
                "dogruIndeks": ans3,
                "ipuclari": [k_h1, k_h2],
                "aciklama": k_exp,
            },
        ],
    }

# ----------------------------------------------------------------------------
# 3. Kalite Kontrol & Ses Üretimi
# ----------------------------------------------------------------------------
def validate_bank(bank: dict):
    total_q = 0
    total_h = 0
    dist = {0: 0, 1: 0, 2: 0, 3: 0}
    seen_stems = set()
    issues = []

    for mid, entry in bank.items():
        qs = entry["sorular"]
        if len(qs) != 3:
            issues.append(f"{mid}: 3 soru olmalı, bulundu={len(qs)}")
        cats = [q["kategori"] for q in qs]
        if cats != ["taniyorum", "deger_veriyorum", "koruyorum"]:
            issues.append(f"{mid}: kategori sırası hatalı: {cats}")
        for q in qs:
            total_q += 1
            if len(q["secenekler"]) != 4:
                issues.append(f"{q['id']}: 4 seçenek olmalı")
            if len(set(q["secenekler"])) != 4:
                issues.append(f"{q['id']}: tekrarlayan seçenek var")
            ai = q["dogruIndeks"]
            if ai not in (0, 1, 2, 3):
                issues.append(f"{q['id']}: geçersiz dogruIndeks={ai}")
            else:
                dist[ai] += 1
            if len(q["ipuclari"]) != 2 or q["ipuclari"][0] == q["ipuclari"][1]:
                issues.append(f"{q['id']}: 2 farklı ipucu olmalı")
            total_h += len(q["ipuclari"])
            if not q.get("aciklama"):
                issues.append(f"{q['id']}: açıklama eksik")
            sl = q["soru"].lower()
            for bw in NEG_BANNED:
                if bw in sl:
                    issues.append(f"{q['id']}: olumsuz/karmaşık ifade bulundu ({bw})")
            if q["soru"] in seen_stems:
                issues.append(f"{q['id']}: aynı soru kökü tekrarlandı")
            seen_stems.add(q["soru"])

    return {
        "monumentCount": len(bank),
        "questionCount": total_q,
        "hintCount": total_h,
        "explanationCount": total_q,
        "answerDistribution": {"A": dist[0], "B": dist[1], "C": dist[2], "D": dist[3]},
        "issues": issues,
    }

async def synthesize_batch(jobs: list):
    import edge_tts
    sem = asyncio.Semaphore(3)
    async def run_one(text, out_path):
        async with sem:
            out_path.parent.mkdir(parents=True, exist_ok=True)
            comm = edge_tts.Communicate(text=text, voice=TTS_VOICE, rate=TTS_RATE, pitch=TTS_PITCH)
            await comm.save(str(out_path))
    await asyncio.gather(*(run_one(t, p) for t, p in jobs))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--audio-for", default="01,02,03,04", help="Gerçek MP3 üretilecek eser numaraları (ör: 01,02,03,04)")
    ap.add_argument("--skip-audio", action="store_true")
    ap.add_argument("--force-audio", action="store_true")
    args = ap.parse_args()

    audio_set = {x.strip().zfill(2) for x in args.audio_for.split(",") if x.strip()}
    active_mons = load_active_monuments()
    prev_bank = json.loads(OUT_JSON.read_text(encoding="utf-8")) if OUT_JSON.exists() else {}

    bank = {}
    audio_jobs = []

    for idx, mon in enumerate(active_mons, start=1):
        mid = mon["id"]
        if mid in CURATED_TESTS:
            src = CURATED_TESTS[mid]
        else:
            src = build_draft_questions(mon, idx)

        eser_no = src["eserNo"]
        want_audio = (not args.skip_audio) and (eser_no in audio_set)
        prev_entry = prev_bank.get(mid) or {}
        prev_qs = {q["id"]: q for q in (prev_entry.get("sorular") or [])}

        qs_out = []
        for q in src["sorular"]:
            q_copy = dict(q)
            q_copy["kategoriEtiketi"] = CAT_LABELS[q["kategori"]]
            q_copy["basariMesaji"] = SUCCESS_MESSAGES[q["kategori"]]
            q_copy["ttsSoruMetni"] = q.get("ttsSoruMetni") or make_tts_question_text(q)

            if want_audio:
                pq = prev_qs.get(q["id"]) or {}
                prev_hashes = pq.get("sesHashler") or {}
                out_dir = AUDIO_BASE / eser_no
                parts = {
                    "soru": (q_copy["ttsSoruMetni"], f"{q['id']}_soru.mp3"),
                    "ipucu1": (q["ipuclari"][0], f"{q['id']}_ipucu1.mp3"),
                    "ipucu2": (q["ipuclari"][1], f"{q['id']}_ipucu2.mp3"),
                    "aciklama": (q["aciklama"], f"{q['id']}_aciklama.mp3"),
                }
                ses_dosyalari = {}
                ses_hashler = {}
                for pkey, (ptxt, fname) in parts.items():
                    rel_p = f"assets/audio/testler/{eser_no}/{fname}"
                    abs_p = PROJ_ROOT / rel_p
                    h = sha256_text(ptxt)
                    ses_dosyalari[pkey] = rel_p
                    ses_hashler[pkey] = h
                    if args.force_audio or (not abs_p.exists()) or (prev_hashes.get(pkey) != h):
                        audio_jobs.append((ptxt, abs_p))
                q_copy["sesDosyalari"] = ses_dosyalari
                q_copy["sesHashler"] = ses_hashler
                q_copy["audioDurumu"] = "tamamlandi"
            else:
                q_copy["sesDosyalari"] = None
                q_copy["audioDurumu"] = "belge_bekleniyor"

            qs_out.append(q_copy)

        bank[mid] = {
            "id": mid,
            "eserNo": eser_no,
            "eserAdi": mon["name"],
            "ilce": mon.get("district", ""),
            "eserTuru": mon.get("category", mon.get("type", "")),
            "kaynakTuru": src["kaynakTuru"],
            "audioDurumu": "tamamlandi" if want_audio else "belge_bekleniyor",
            "sorular": qs_out,
        }

    report = validate_bank(bank)
    if report["issues"]:
        print("VALIDATION FAILED:", json.dumps(report, ensure_ascii=False, indent=2))
        raise SystemExit(1)

    if audio_jobs:
        print(f"Synthesizing {len(audio_jobs)} Turkish MP3 clips with {TTS_VOICE}...")
        asyncio.run(synthesize_batch(audio_jobs))

    # Dosyaları yaz + Web Sitem/ aynasına kopyala
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(bank, ensure_ascii=False, indent=2), encoding="utf-8")

    summary = {
        "updatedAt": datetime.datetime.now().isoformat(timespec="seconds"),
        "voice": TTS_VOICE,
        "rate": TTS_RATE,
        "pitch": TTS_PITCH,
        "monumentCount": report["monumentCount"],
        "questionCount": report["questionCount"],
        "hintCount": report["hintCount"],
        "explanationCount": report["explanationCount"],
        "docVerifiedCount": sum(1 for v in bank.values() if v["kaynakTuru"] == "dokuman_dogrulanmis"),
        "audioReadyMonuments": sum(1 for v in bank.values() if v["audioDurumu"] == "tamamlandi"),
        "answerDistribution": report["answerDistribution"],
    }

    js_content = (
        "// Otomatik üretildi: scripts/build_eser_test_bank.py\n"
        "// 38 tarihî eser × 3 soru = 114 soru, 228 ipucu, 114 açıklama\n\n"
        f"window.ESER_TEST_OZET = {json.dumps(summary, ensure_ascii=False, indent=2)};\n\n"
        f"window.ESER_TEST_SORULARI = {json.dumps(bank, ensure_ascii=False, indent=2)};\n"
    )
    OUT_JS.write_text(js_content, encoding="utf-8")

    for src_p in (OUT_JSON, OUT_JS):
        dst_p = MIRROR_ROOT / src_p.relative_to(PROJ_ROOT)
        dst_p.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src_p, dst_p)

    # Yeni MP3 dosyalarını Web Sitem/ aynasına kopyala
    if AUDIO_BASE.exists():
        for mp3_p in AUDIO_BASE.rglob("*.mp3"):
            dst_p = MIRROR_ROOT / mp3_p.relative_to(PROJ_ROOT)
            dst_p.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(mp3_p, dst_p)

    print(json.dumps({**summary, "generatedMp3Count": len(audio_jobs)}, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
